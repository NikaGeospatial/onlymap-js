# Session state, feature editing, save and reload — design

> **Status: Parts 1–4 IMPLEMENTED** (2026-12-10, unreleased). Architecture doc
> entries 240 (Part 1), 241 (Part 2), 242 (Parts 3–4) and 243 (adding features). 1C's native migration waits for a core
> release `onlymap-native` can pin. Versions are assigned at release, not here.
>
> Driven by a client request: click a polygon to edit it, with undo and redo, on
> files held in the client's own cloud storage. Shaped so that drawing lands
> first and a general state manager can follow later without renaming or
> redesigning anything that ships now.
>
> Files this would touch: `src/draw-controller.ts`, `src/draw.ts`,
> `src/data-layer.ts`, `src/history.ts`, `src/external-store.ts`,
> `src/elements/om-map.ts`, `src/programmatic.ts`, `src/actions.ts`, plus new
> modules for the state registry and the edit list.

## Summary

Four pieces, in the order they would ship:

1. **State parts.** One small contract (snapshot, restore, announce a change)
   for any piece of the library that holds data the HTML document does not.
   Drawing is the first and, at first, only implementer. The public names are
   generic from day one.
2. **Editing loaded features.** Click a feature from a loaded file to move,
   reshape or delete it, with undo and redo. Edits are a list of changes kept
   beside the loaded rows, which are never modified.
3. **Save.** The library downloads a copy. Overwriting the original is the app
   developer's job, done through a handler the library calls.
4. **Reload.** One method that re-fetches a layer's file and swaps the new rows
   in without reloading the page. How the app learns a file changed is the
   app's business.

A general state manager (a sidecar file that restores a whole session) is
Part 5, the `@nika-js/onlymap/state` extension. It needed one core change
beyond pieces 1 to 4: edits that find their rows again in a changed file.

## Decisions already made

These were settled in the design conversation and are recorded so they are not
reopened without a reason.

| Decision | Consequence |
|---|---|
| The HTML document stays the authored artefact. State it does not hold is **session state**. | Session state gets its own contract instead of being written into attributes. |
| Drawing comes first; the state manager is eventual. | The contract ships with one implementer and generic public names. |
| Losing edits on reload is acceptable. | A feature is identified by its row position for the life of the page. No id field, no fingerprints, no persisted edit list. **Superseded by Part 5 (2026-12-11):** edits persist in the sidecar and find their rows by id or fingerprint. |
| The sidecar is an extension at a subpath, `@nika-js/onlymap/state`, and carries edits in its first release. | Rows are found by id when the layer has one, else by fingerprint; when the file and the sidecar both changed a row, the file wins and the change is reported. Reload re-applies edits the same way. (Decided 2026-12-11.) |
| Editing should not depend on file format. | Editing works on loaded features, so it covers every file format the library reads. |
| The library downloads; overwriting in place belongs to the app. | The library exposes a save handler and never holds storage credentials. |
| Hot reload is a reload interface; signalling is the app's. | No push channel and no change to polling in this design. |
| New features are drawn into an editable layer with the ordinary drawing tools (option A). | Once Edit mode has been used, Point/Line/Polygon add to the layer of the last feature selected in Edit mode (or the map's only editable layer). No extra markup; the new feature is undone and saved with the layer's other edits. (Decided 2026-12-10.) |
| Editing is turned on per layer with an `editable` attribute. | The draw widget gains an Edit mode that only touches `editable` layers. Validation refuses `editable` on sources that cannot be edited. Nothing is editable by accident. (Decided 2026-12-10.) |
| The save handler is page-wide: `OmMap.configureSave(handler)`. | Like `configureData`. The handler receives the map and layer id, so one handler serves every map on the page. (Decided 2026-12-10.) |
| The public name is `map.state`. | The story element's own `.state` (playing or paused) is a different object on a different element; the docs say so where both appear. |
| Undo does not cross a save. | A successful save makes the saved data the new baseline and drops that layer's edit history, so an app's overwrite-then-reload pipeline never meets edits the user could still undo. |
| A 3D GeoJSON draws in 3D. | Edits keep whatever height values a feature already has. |

## Background: where state lives today

Read from the code on 2026-12-10, and checked independently by a second reader.

On the HTML front-end the document is the state for everything authored:
actions such as `toggle-layer` and `set-basemap` write attributes
(`src/actions.ts:150`), the map re-renders from them, and undo replays those
attribute changes (`src/history.ts`). The following live outside the document
and are lost on reload.

| State | Owner | Notes |
|---|---|---|
| Camera | Runtime core | `center`/`zoom` attributes are starting values, never written back. |
| Selection, hover | A private field on the map | No DOM event on the HTML side. |
| Loaded rows | A page-wide cache (`src/data-layer.ts:648`) | Refetched on load. |
| Sketches | A page-wide store keyed by name (`src/data-layer.ts:1040`) | Three readers: draw, measure, region export. Their own comments note the cross-map hazard (`src/draw.ts:194`, `src/measure-controller.ts:527`). |
| Story position | The story element | Seekable. |
| Undo history | In memory, 100 steps | Sketch steps copy the whole feature list each time (`src/draw-controller.ts:417`). |
| License, badge preference, custom actions, request headers | Module level | Shared by every map on the page. |

The two front-ends expose different halves. The HTML element has undo, the draw
widget, stories and about fifteen watch tokens, but `ctx` is reachable only
inside a widget. `MapController` (and React) has `getStore`, `watch` and
`buildCtx`, but four tokens, no draw widget, no undo, and it refuses the
attribute-writing actions (`src/programmatic.ts:472`).

### What a host can already do with no library change

Run in Chromium against the 0.13.7 build:

- **Read sketches and hear changes:** a hidden `<om-widget>` with a script that
  watches `data:sketch` and calls `ctx.data("sketch")`.
- **Restore sketches:** write GeoJSON to `localStorage`, then
  `map.emit("draw-config", { target: "sketch", autosave: "<key>" })`.
- **Camera:** save from `om-view-changed`, restore with the `fly-to` action and
  `duration: 0`.

It works, with limits this design removes: restore depends on `localStorage`
(about 5 MB, silently skipped when storage is blocked), the widget script needs
`new Function` (blocked by a strict content security policy), `draw-config` is
not a documented restore API, and React has no draw widget at all.

## Part 1 — State parts

### The contract

```ts
type StateOrigin = "user" | "restore" | "history" | "save";

interface StatePart<T> {
  /** Its name in a saved state object, e.g. "draw". */
  key: string;
  /** Current state as plain JSON. Carries its own version field. */
  snapshot(): T;
  /** Put a saved state back. Replaces; never throws. */
  restore(saved: T, opts?: { undoable?: boolean }): void;
  /** Announce a committed change and say what caused it. Returns unsubscribe. */
  subscribe(onChange: (origin: StateOrigin) => void): () => void;
}
```

Each map owns a registry of parts. It lives in the layer both front-ends share,
beside `TokenStoreRegistry` and `ViewSettleTracker`, so the HTML element and
`MapController` expose the same thing.

### Drawing as the first part

The three functions exist already under other names: `toFeatureCollection()`
(`src/draw.ts:188`), `seed()` (`src/draw.ts:180`, internal today) and the
session's `onChange`.

```ts
const drawPart: StatePart<DrawState> = {
  key: "draw",
  snapshot: () => ({ v: 1, targets: { sketch: session.toFeatureCollection() } }),
  restore: (saved) => session.seed(saved.targets.sketch),
  subscribe: (cb) => controller.onCommit(cb),
};
```

Three existing features move onto the contract. This is the test that the
contract is sufficient before any host depends on it.

| Today | Becomes |
|---|---|
| `autosave="key"` writing to `localStorage` | A small built-in adapter: subscribe and write; on boot, restore. |
| Undo and redo of sketches | An entry made from the part's own before and after, replayed through `restore`. |
| The save-to-file button | A download of `snapshot()`. |

The sketch store also becomes per map. Today it is keyed only by name, so two
maps using `draw:sketch` share one sketch.

### Public surface

```js
map.state.get("draw");            // { v: 1, targets: { sketch: { type: "FeatureCollection", … } } }
map.state.set("draw", saved);     // restore

map.addEventListener("om-state-changed", (e) => {
  if (e.detail.key === "draw" && e.detail.origin === "user") {
    saveSomewhere(map.state.get("draw"));
  }
});
```

- `MapController` gets the same `state` object, and a store token:
  `controller.getStore("state:draw")`, usable with `useSyncExternalStore`.
- Widgets get a `state:draw` watch token.
- The event carries the key and the origin (and, for a part scoped to layers
  such as `"edits"`, the `layerId`), not the data. This matches the
  existing `data:<id>` store, which exposes a version stamp and not the rows.
- Origins: `"user"` (an edit), `"restore"` (`state.set`), `"history"` (undo or
  redo) and `"save"` (a save succeeded and the layer is clean again).
- The origin tag works as the camera's does (`docs/external-stores.md`): a host
  ignores changes it caused, so two-way sync cannot loop.

### Rules to lock in now

They are hard to change once hosts hold saved data.

1. **Each part versions its own data** (`v: 1`). One part can migrate without
   touching the others.
2. **Restore replaces, never throws, and reports bad entries** through the
   validation stream.
3. **Restore is not an undo step by default,** as autosave restore is not
   today. `undoable: true` is for an import the user triggered.
4. **Changes fire on commit only.** A half-drawn shape is a draft.
5. **Generated feature ids are globally unique.** Today a feature with no id
   gets `draw-1`, which collides when two saved sketches are combined. A feature
   that arrives with an id keeps it.

## Part 2 — Editing loaded features

### The model: a change list beside untouched rows

The loaded rows are already in memory, because the layer is drawing them. An
edit never modifies them. It adds an entry to a per-layer change list.

| Edit | Stored | Undo |
|---|---|---|
| Delete | A marker: hide row N | Remove the marker. The original is still there. |
| Modify | The new version of that one feature | Drop it. The original shows again. |
| Add | The new feature | Remove it. |

Memory cost is the edits, not the dataset. Undo never fetches anything, so it
is instant and works offline. An undo step stores one feature at most, which
also replaces today's whole-list copies for sketches.

A feature is identified by its **row position** in the loaded data. That is
exact for the life of the page and needs no id in the file.

### Which sources can be edited

| Source | Editable | Why |
|---|---|---|
| Any file the library loads whole (GeoJSON, shapefile, KML, GPX, FlatGeobuf, GeoParquet, CSV) | Yes | They load to a stable list of rows. Most become GeoJSON features (see the format table in `skills/onlymapjs/references/syntax.md`). |
| Draw stores | Yes | A sketch is a layer with no source and only added features. |
| Tiles (`TileLayer`, `MVTLayer`), streams, polled feeds, view-filled feature services | No | There is no stable row list. Validation says so. |

All-point files that stay columnar (some GeoParquet, Arrow, CSV) are editable
through the same list, since a modified feature is held as a GeoJSON feature
and the columns are not touched. This path needs a test of its own.

### How it is drawn

**As built:** the reconcile swaps an edited layer's rows for a new array with
deleted rows dropped and modified rows replaced (`applyEdits`, memoized on the
source array and a change counter). That is one O(rows) copy per committed
change, never per drag frame: during a drag only the edit overlay (the working
copy and its vertex handles, two runtime-internal layers on the per-frame
channel) repaints. The selected feature stays in its layer while it is edited,
so `ctx.data` and `ctx.stats` always see every feature and selecting costs
nothing. The GPU-hide plus companion-layer idea was not needed at this size;
revisit if a client edits layers in the hundreds of thousands of rows.

### Interaction

Select a feature, move it, drag its vertices, delete it. An `edit` mode on the
draw widget (`draw-mode` with `mode: "edit"`), not a second tool.

**As built, and why:** dragging is handled in plain DOM pointer events on the
map element, capture phase, not through deck's drag callbacks that the
clip-box and volume gizmos use. Measured in Chromium on the MapLibre basemap
path: deck's drag events there are MapLibre's drag-pan events forwarded, so
turning the pan off before a press removes the drag, and turning it off after
(the gizmos' deferred `setDragPan`) is too late: deck delivered one move, ended
the drag, and the camera panned. A press on a handle or the selected shape
(hit-tested in screen space, so any projection works) is stopped before deck,
MapLibre or mjolnir see it; touch is blocked the same way at `touchstart`. A
press on another feature of an editable layer selects it at once through
`pickAt` and can drag it in the same gesture, because standalone deck holds a
click back about 300 ms to rule out a double-click. Snapping is not applied to
edit drags yet. The clip-box gizmo was never tested on the basemap path and
likely has the same problem.

### The `"edits"` part

```json
{
  "v": 1,
  "layers": {
    "parcels": {
      "deleted":  [17, 42],
      "modified": { "108": { "type": "Feature", "geometry": { "type": "Polygon", "coordinates": [] }, "properties": {} } },
      "added":    []
    }
  }
}
```

Keys are row positions. This part implements `snapshot` and `subscribe` for
undo, save and host notification. Restoring it after a page reload is out of
scope, by decision, because row positions are only trustworthy against the rows
that were loaded when the edits were made.

### Interactions to get right

- **Filters and stats.** `ctx.data()` and `ctx.stats()` should describe the
  edited layer, so widgets agree with the map.
- **Selection.** A `Selection` carries a row index (`src/selection.ts:17`).
  Deleting the selected feature clears the selection.
- **Free plan.** Rows past the 25,000-row cap are never loaded, so they cannot
  be edited. An added feature counts as a row.
- **Local grids.** Data in SVY21 or British National Grid is converted to
  longitude and latitude in a separate array; the source array is kept
  (`src/source-crs.ts`, the `converted` cache). Edits happen in longitude and
  latitude. See "Save" for what that means when writing back.

## Part 3 — Save

### What the library does

- **Download a copy,** always available, as GeoJSON: the loaded rows with the
  change list applied.
- **Call the app's save handler,** if one is registered, for anything else.
- **Warn before the page is left** with unsaved edits, since a reload discards
  them.

The library never writes to remote storage and never holds credentials for it.

### The handler

```js
OmMap.configureSave(async ({ map, layerId, sourceUrl, sourceFormat, etag, features, toBlob }) => {
  const blob = toBlob("geojson");
  const { uploadUrl } = await fetch(`/api/upload-link?layer=${layerId}`).then((r) => r.json());
  const res = await fetch(uploadUrl, {
    method: "PUT",
    body: blob,
    headers: { "Content-Type": blob.type, "If-Match": etag },
  });
  if (!res.ok) throw new Error(`Save failed: ${res.status}`);
});
```

| Field | Meaning |
|---|---|
| `layerId` | The layer being saved. Identify the file by this, not by `sourceUrl`, which may be a temporary signed link. |
| `sourceFormat` | The format the file was read as, so the app can decide whether to write that format itself. |
| `etag` | The version tag the server sent when the file loaded, if any. Lets the app refuse a write when someone else changed the file first. |
| `features` | The edited data as GeoJSON features. |
| `toBlob(format)` | Serialises to a format the library can write. GeoJSON at first. |

**As built:** `configureSave` is page-wide and serves `<om-map>` and, since
0.16.11, `MapController` / React (`controller.saveEdits()`, `useOmEdit().saveEdits()`)
through the same routine (`EditSaver`); a controller's request has its
container as `map`. A CONTROLLED layer (`onEdit`, docs/react.md) has no unsaved
edits of its own: its rows are the application's, and naming it in
`saveEdits({ layer })` hands them to the handler without folding anything.

**As built:** the handler receives `{ map, layerId, sourceUrl, sourceFormat,
etag, features, toBlob }` (`map` rather than a per-map registration, per the
page-wide decision). `sourceFormat` is the URL's extension, else the content
type's subtype. The ETag and content type are recorded on the data cache entry
when the rows land, so a failed reload keeps the tag that matches the rows on
the map. `map.saveEdits({ layer?, mode? })` is the script entry point; the
`save-edits` action is what the widget emits.

### The save dialog

"Save a copy" is always offered. "Overwrite the original" appears only when a
handler is registered. With no handler, the dialog is just the download.

### After a save

- **Success:** the saved data becomes the layer's new baseline. The change
  list is folded into the rows and emptied, and that layer's edit entries are
  dropped from the undo and redo stacks. Undo steps for other layers and for
  attribute changes stay. The library does not reload on its own, because the
  map already shows what was saved.
- **Why undo stops at a save.** An app that overwrites the file and then calls
  `reloadLayer` would otherwise be reloading under edits the user could still
  undo, against rows that no longer match. With the history dropped, the layer
  is clean when the handler resolves, so the app's reload goes straight
  through with no prompt:

  ```js
  OmMap.configureSave(async ({ map, layerId, toBlob }) => {
    await uploadToMyStorage(layerId, toBlob("geojson"));
  });

  map.addEventListener("om-state-changed", async (e) => {
    if (e.detail.key === "edits" && e.detail.origin === "save") {
      await map.reloadLayer(e.detail.layerId);   // clean layer: no prompt
    }
  });
  ```
- **Failure** (the handler throws or rejects): the edits stay, and the error is
  reported through the validation stream and shown in the dialog.

### Formats

Reading a format and writing it are different amounts of work. The library
writes GeoJSON. An app that must overwrite a shapefile or a GeoParquet file
converts `features` itself, or the library gains a writer for that format when
a client needs it. Known constraints for later writers:

| Format | Constraint |
|---|---|
| CSV | Polygons need a geometry text column. |
| KML | Styles and folders are lost unless carried separately. |
| GPX | Cannot hold polygons. |
| Shapefile | Several files; 10-character field names; no writer among current dependencies. |
| GeoParquet | The reader in use (hyparquet) is read-only. |
| Any local-grid file | Converting edited coordinates back loses up to a few metres with the built-in datum shifts. Untouched features should be written from the kept source array, not converted twice. |

## Part 4 — Reload

```js
await map.reloadLayer("parcels");                 // resolves when the new rows are on the map
map.emit("reload-layer", { layer: "parcels" });   // the same, from a widget or behaviour
```

It reuses the path that `refresh="5s"` polling already takes
(`src/data-layer.ts:1349`): fetch, parse, swap the rows in. Camera, filters and
styling are untouched, and a failed fetch leaves the last good rows on the map.
It therefore works for every file format the library reads.

Three things are new:

1. **The trigger.** Today only a timer can start a re-fetch.
2. **Cache bypass.** The re-fetch must revalidate with the server. Today's
   refresh uses the browser's default caching, so a browser or CDN could return
   the file as it was before an overwrite.
3. **A rule for unsaved edits.**

| Situation | Behaviour |
|---|---|
| No unsaved edits | Reload. |
| Unsaved edits, default | Ask: discard the edits and reload, or keep editing. The promise resolves with which happened. |
| Unsaved edits, `{ discardEdits: true }` | Reload without asking. For apps that show their own prompt. |

**Changed in Part 5 (2026-12-11):** reload no longer asks. Unsaved edits are
re-applied to the new rows by id or fingerprint, and the file wins where it
changed the same feature. `{ discardEdits: true }` still drops them.

**As built:** `CacheEntry.reload` re-runs the entry's own fetch-parse-swap
with `cache: "no-cache"` and rejects on failure (a timed refresh keeps
polling instead). `reloadData(url, owner)` reloads every cache entry for that
URL the map owns. The layer's edits are taken out before the fetch and put
back if it fails (`holdForReload`), so a failed reload loses nothing.

After a reload, that layer's edit list and its undo entries are cleared,
because they refer to rows that may no longer exist. A layer that was just
saved is already clean (see "After a save"), so a reload that follows a save
never prompts. A selection on that layer
is cleared for the same reason.

How the app learns a file changed (a websocket message, a save in another tab,
its own timer) is outside the library.

**As built:** on both front-ends — `MapController.reloadLayer(id, { discardEdits })`
(0.16.11) re-applies or drops an uncontrolled editable layer's unsaved edits
exactly as `<om-map>` does. A controlled layer's rows are the application's
`data`, so it has nothing to re-apply.

## Part 5 — The session sidecar (the `state` extension)

Decided 2026-12-11: it ships as a subpath, `@nika-js/onlymap/state`; edits to
loaded features are in the first release; a saved edit finds its row by id
when the layer has one and by fingerprint otherwise ("C"); when the file
changed a row the sidecar also changed, **the file wins** and the sidecar's
change is reported, not applied.

### The split

The core keeps every primitive; the extension adds only the declarative,
opt-in part. A page that never loads the extension never reads or writes a
sidecar, so the HTML-first, stateless default is unchanged.

| Core (`@nika-js/onlymap`) | Extension (`@nika-js/onlymap/state`) |
|---|---|
| `map.state.get()` with no key: the whole session object | `<om-state src="./site-plan.state.json">`: load on open, save on request |
| `map.state.set(session)`: restore every part it names | The default location: next to the page, named after it |
| `map.state.register(part)`: custom parts join | Optional autosave (`autosave` attribute) through the same handler |
| Parts: `draw`, `edits` (v2, durable), `view`, `story`, `overrides` | The `save-session` action, for a widget button |
| `map.state.load(url)` and `map.state.save(opts)`: the I/O, through `configureData` and `configureSave` | |

The extension file has **no runtime import of the core**. It finds its map
with `closest("om-map")` and uses only the element's public `state`, so one
file works from a bundler and from a CDN `<script>` tag beside the
standalone bundle, without a second copy of the runtime.

### The session object

```json
{
  "onlymap": "session",
  "version": 1,
  "saved": "2026-12-11T09:30:00Z",
  "parts": {
    "draw":      { "v": 1, "targets": { "sketch": { "type": "FeatureCollection", "features": [] } } },
    "edits":     { "v": 2, "layers": { "parcels": { … } } },
    "view":      { "v": 1, "longitude": 103.8, "latitude": 1.35, "zoom": 14, "pitch": 0, "bearing": 0 },
    "story":     { "v": 1, "stories": { "tour": { "time": 12000 } } },
    "overrides": { "v": 1, "layers": { "parcels": { "visible": { "from": null, "to": "false" } } } }
  }
}
```

- `set(session)` restores the parts it names and leaves the rest alone, so a
  sidecar written before a part existed still loads.
- Parts are restored in a fixed order: `overrides`, `draw`, `edits`,
  `view`, `story`. The story last, because seeking moves the camera and
  re-applies its steps.
- A part this build does not know is kept and written back unchanged, so an
  older page does not destroy a newer page's data.

### Parts

- **`view`.** The camera. Announced when it settles (the `om-view-changed`
  moment), never per frame. Restore jumps; it does not fly.
- **`story`.** Each `<om-story>`'s position, by id. Announced on pause, seek
  and end. Restore seeks and leaves the story paused.
- **`overrides`.** Attribute changes the viewer made to the document since it
  loaded: layer toggles, filter values, `set-layer-attribute`, basemap.
  Each is `{ from, to }`, and is re-applied only while the attribute still
  holds `from` (the file wins here too). Attributes a story manages are left
  to the story part.
- **`edits` v2.** Below.
- **Custom parts.** `map.state.register({ key, snapshot, restore, subscribe })`,
  returning the unregister function. A widget registers when it mounts.
  It throws for a key already taken, and for a reserved name: built-in
  parts a later release adds (`annotations`, 0.16.2), so a host never
  starts throwing on upgrade.

### Edits that survive the file changing

Version 1 named rows by position in the rows loaded in that page. Version 2
names each changed row with a reference that still finds it in a later copy
of the file:

```json
{ "v": 2, "layers": { "parcels": {
  "identity": "id-field:parcel_id",
  "deleted":  [ { "id": "P-0042", "row": 41, "fp": "9f3c…" } ],
  "modified": [ { "id": "P-0007", "row": 6, "fp": "1ab0…", "feature": { … } } ],
  "added":    [ { "type": "Feature", "id": "draw-4f1e…", "geometry": { … } } ]
} } }
```

- **`identity`** is chosen when the snapshot is taken: the layer's
  `id-field="…"` property (new attribute) when set; else the features' own
  `id` when every row has a distinct one; else `"fingerprint"`.
- **`fp`** is a fingerprint (a hash of the geometry, properties and id) of the
  row as it was before the edit. Every reference carries one, so a conflict
  can be detected whichever identity found the row.
- **`row`** is a hint: where the row was.

Matching one reference against the rows now loaded:

| Found by | The row now | Result |
|---|---|---|
| id, or fingerprint at the hinted row, or fingerprint elsewhere | unchanged (`fp` matches) | applied |
| id | changed (`fp` differs) | **conflict**, the file wins |
| id | already equals the edited feature | already saved; nothing to do |
| id | absent: a deleted row | already deleted; nothing to do |
| id | absent: a modified row | **conflict** (the file deleted it) |
| fingerprint | absent | **conflict**: changed or removed by the file |
| fingerprint | several identical rows | the nearest to the hint not already used; identical rows are interchangeable |

An added feature whose id is already in the file is already saved and is
skipped. A conflict is never applied. It is reported once through the
diagnostics stream, naming the layer, the reference and why, and the restore
carries on.

Hashing costs one pass over a layer's rows, and only for fingerprint layers,
only when a restore or reload needs it.

### Reload keeps edits

Matching is what reload needed. `reloadLayer` and any new copy of a layer's
rows (the shared cache reloading for another map, a changed `data` URL with
the same layer id) now re-apply the layer's unsaved edits to the new rows
instead of discarding them. Conflicts are reported the same way. The reload
dialog goes; `{ discardEdits: true }` stays, for an app that wants a clean
layer. The layer's undo steps are forgotten, as at a save: they refer to the
old rows.

### Where the sidecar lives, and how it is written

| | |
|---|---|
| Default URL | The page's own folder, named after the page: `plans/site-plan.html` → `plans/site-plan.state.json` (`index.state.json` for a folder URL). `src` overrides it. |
| Reading | `map.state.load(url)`: fetched like layer data, so `configureData` headers apply. A 404 is a fresh session, not an error. |
| Writing | `map.state.save()`: the page-wide `configureSave` handler, with `kind: "session"`, `target` (the URL above) and `toBlob()`. Layer saves now carry `kind: "layer"`. |
| No handler | Chrome and Edge open a save picker with the file name filled in; other browsers download it. |
| Native and Tauri hosts | Their handler writes to `target` directly. |

The page cannot write next to itself on its own; the app does it with one
`PUT` to `target`.

### As built (2026-12-11)

- Core: `state.ts` (whole-session get/set, `registerPublic`), `state-parts.ts`
  (`view`), `document-state.ts` (`overrides`, `story`), `session-io.ts`
  (`load`, `save`, `sessionUrlFor`), `feature-edit.ts` (`chooseIdentity`,
  `fingerprint`, `editsToRefs`, `matchEdits`), `edit-controller.ts`
  (`rowsReplaced`).
- Extension: `src/state-ext/index.ts` → `dist/state.js`, 3 KB, no imports
  (the CDN gate enforces it).
- A save handler may return `{ etag }`. Without it, a second save sends the
  version tag the file was loaded with; this applies to layer saves too.
- `<om-map>` warns when it holds an `<om-state>` and the extension was not
  loaded.

### Not in this release

- A merge UI for conflicts. They are reported, and the file wins.
- Writing formats other than GeoJSON for layer saves.
- `MapController` parity for `story` and `overrides` (it has no document).
  It gets `view`, `draw`, `edits` (since 0.16.11, for editable layers without
  `onEdit`), whole-session get and set, and `load`/`save`.

## Non-goals

- A backend, a push channel, or any storage credentials in the library.
- Writing formats other than GeoJSON in the first release.
- Edits that persist across a page reload without the sidecar extension (Part 5).
- Changes to `refresh` polling. A version-checked poll would be useful on its
  own and is independent of this design.
- Editing tiles, streams or polled feeds.
- A draw widget for React. *(Superseded: React has `<OmDraw>`/`<OmDrawToolbar>`
  since 0.16.8, and editing `editable` layers — `<OmLayer editable onEdit>`,
  `useOmEdit()`, controlled or library-held — since 0.16.11; docs/react.md.)*
- Annotations. Text pins, callouts and arrows are scoped separately. Authored
  annotations belong in the document; viewer-made ones would be one more part.

## Phasing

Rough sizes for one engineer who knows the runtime, tests included.

| Step | Work | Size |
|---|---|---|
| 1A | Contract, per-map registry, drawing implements it, autosave/undo/save moved onto it. No visible change. | 3–4 days |
| 1B | `map.state`, `om-state-changed`, the `state:<key>` store and watch tokens, `MapController` parity. | 2–3 days |
| 1C | Docs, tests, `onlymap-native` moved from its private `drawchange` hook to the public event. | 1–2 days |
| 2 | Change list, undo entries, select / move / vertex-drag / delete, the drawing approach for large layers, touch. | 2–3 weeks |
| 3 | `configureSave`, the dialog, GeoJSON serialiser, version tag capture, folding edits into the baseline and dropping that layer's undo entries on success, leave-page warning. | 3–4 days |
| 4 | `reloadLayer`, the action, cache revalidation, the unsaved-edits rule. | About 2 days |

Step 1 is useful alone: it gives hosts a supported way to save and restore
sketches on both front-ends.

## Open questions

1. ~~**How much relies on the page-wide sketch store.**~~ Settled in 1A:
   measure, region export and save now read the map's own session; four
   tests moved to the per-map store. No production caller needed the shared
   key.
2. ~~**Drawing edited features on large layers.**~~ Settled 2026-12-11. The
   first build handed deck a new row array per edit, and deck rebuilds a layer
   whose data changes: measured on Metal, ~0.2 s per million vertices per
   edit (0.81 s at 100k 40-corner parcels, 1.27 s at 25k 200-corner ones),
   all one frozen frame, nearly all of it earcut, double-precision buffers and
   buffer uploads. Now built as designed: above 250,000 vertices a layer is
   drawn in **companion mode** (`edit-controller.ts`). deck keeps the loaded
   rows (`ir.renderData`, the same array across edits), edited rows are
   hidden by one more slot of the always-mounted DataFilterExtension (the
   edit mask, keyed by row position so projected-CRS copies keep it), and an
   internal companion layer, a copy of the layer's IR (same accessors, same
   computed colour scale), draws the modified and added features. `ir.data`
   stays the edited rows; picks on either layer are translated back to the
   layer and its edited-row index. Measured after: 63–77 ms per edit at 100k
   × 40 and 43–46 ms at 25k × 200. Below the threshold the simple path stays.
   A layer with all four filter slots in use falls back to it, with a
   warning.
3. **Columnar layers.** Whether editing a row of a columnar layer needs
   anything beyond the companion layer.
4. **Server version tags.** Whether the storage the client uses returns an
   ETag to the browser and honours `If-Match` on upload. If not, concurrent
   overwrites cannot be detected by the app.

## When this is implemented

Per the repo's documentation-sync rule, the same commits update: README
(programmatic surface), the skill (`SKILL.md` decision table and
`references/syntax.md`: new actions, tokens, events, the draw widget's edit
mode), `llms.txt`, the architecture doc (status table, design section, dated
entry), `docs/external-stores.md` (the new store token), `docs/react.md`,
`src/html-data.ts` and `npm run gen:html-data` for any new attributes, and
CHANGELOG at release.
