# Drawing in 0.16 — design and decisions

> **Status (2026-12-14).** Parts 1–4 are built for 0.16.0. Part 4 (drag
> handles) was planned for 0.16.1 and was brought into 0.16.0 on 2026-12-14.
> Annotations follow in a patch; their design is `annotations.md`. Decisions
> are Adam's, made 2026-12-11 and 2026-12-14.

0.16.0 is a breaking release (the session file, durable edits, band math), so
every breaking change to drawing goes into it. Annotations add API without
changing any, so they follow in a patch release; the annotation design
checks that. Drag handles are additive too, and were first planned as a
patch, but ship in 0.16.0 (Part 4).

## Decisions

| Decision | Consequence |
|---|---|
| The draw widget's `autosave="key"` is removed. | Validation reports it as an error that names the replacement. At runtime the widget and the `draw-config` action warn that nothing is saved. |
| `<om-state storage="browser">` replaces it. | The whole session (sketches, edits, view, toggles, story position) lives in the browser's storage. No server and no save handler. It saves after each change by default. |
| Save and Export are split on pages with a session file. | With an `<om-state>` on the map, the draw widget's Save saves the session and a new Export button writes the sketch's GeoJSON. Without one, Save writes the GeoJSON, unchanged. In Edit mode, Save still saves the edited layers. |
| Edit drags snap. | They follow the map's existing `snap` setting, so authors have nothing new to learn. |
| Drag handles: a JavaScript API only, on `<om-map>`, built to the two-agent audit's findings, in 0.16.0. | No declarative element and no `MapController` twin yet. The clip-box gizmo stays on its own drag for now (Part 4). |
| Annotations: full phase 1, as elements in the document, with reader changes kept in the session file. | Designed in `annotations.md`. |

## Part 1 — Browser storage for the session (built)

`<om-state storage="browser">` in `src/state-ext/index.ts`:

- **Key.** `onlymap-session:` plus the session file's URL: `src` when given,
  else the page's own address without query or fragment. Two pages never
  share a key.
- **Load.** Reads and restores on connect. An entry that is missing, or
  storage that is blocked (private mode), is a fresh session. An unreadable
  entry is reported as `failed`, and the next save replaces it. A file is
  different: autosave never overwrites a file that failed to load.
- **Save.** Writes `map.state.get()` without asking. A full quota warns once
  and leaves the map unaffected. Autosave is on by default with a 1.5 s
  debounce. `autosave="false"` turns it off, and `autosave="3s"` changes the
  delay.
- **Validation.** `storage` must be `browser` or `file`.

**Why the extension, not the core.** The session file is opt-in by design.
A page without the extension still reads and saves nothing, so "the HTML
stays stateless" holds. The cost is one extra script on a page that used to
need only the draw widget. The example `features/widgets/draw-manually.html`
shows it, and the public mirror rewrites `/src/state-ext/index.ts` to the
CDN's `dist/state.js` (`dev/build-public.ts`).

## Part 2 — Save and Export (built)

`src/widgets/built-in.ts`, draw widget:

- **Deciding the mode.** The widget checks whether the page has a session:
  `host.closest("om-map")?.querySelector(":scope > om-state")`. It shows the
  Export button only then, and Save's tooltip says what it will do.
- **Save** emits `draw-save` with `session: true` when a session exists and
  Edit mode is off. `draw-save` keeps its order: a layer save first (Edit
  mode, or drawing into an editable layer), then the session
  (`save-session`), then GeoJSON.
- **Export** emits `draw-save` with `export: true`, which always writes the
  sketch as GeoJSON, even in Edit mode.

## Part 3 — Snapping edit drags (built)

- **Core.** `RuntimeCore.snapPointAt(pixel, { extraLayers, skip })` runs the
  same resolver drawing and measuring use (`geometryFromPick` plus
  `resolveSnap`). It works at any pixel and on both renderers' pickers,
  through `pickMultipleObjects` at the snap tolerance, depth 6, and returns
  lng/lat on projected maps too. It reports to the snap indicator through
  `onSnapPoint`. `clearSnapPoint()` ends the indicator on release.
- **Vertex drag.** The vertex goes to `snapAt(pixel)`, or the raw point.
- **Body drag.** When the grab starts, the hit test records the shape's
  vertex nearest the press (the anchor). On each move the anchor is moved by
  the raw delta, snapped, and the snapped delta moves the whole shape.
- **Never itself.** `skip` passes over the edit overlay's layers and over any
  pick that `translatePick` maps to the selected feature's key. That works
  in both drawing modes, including companion mode, whose layer is searched
  through `extraLayers`.
- **Space** suppresses it, as for drawing, because the core's
  `snapSuppressed` gate covers it.

e2e (`e2e/feature-edit.spec.ts`): vertex snap, body snap, no self-snap and no
snap without the setting, in plain and companion mode, plus vertex snap on
the MapLibre path.

## Part 4 — Drag handles (built, in 0.16.0)

A programmatic way to put a draggable handle on the map and decide what a
drag does: the primitive a page builds its own drawing and editing tools
from. Code: `src/handle-controller.ts`. Reference for authors:
`skills/onlymapjs/references/syntax.md`, "Drag handles".

### How it got here

The first sketch of this part (2026-12-11) was the extrude example
generalised: one point handle that edits one feature, shipping in 0.16.1.
On 2026-12-14 it was audited by two agents working independently. The first
listed the tools such a primitive should make possible, without seeing the
sketch: 25 use cases, six of them must-haves. The second checked the sketch
against that list and against the code. Result: 2 worked, 14 needed
workarounds, 5 were blocked, 4 the sketch did not specify; of the six
must-haves only one worked cleanly. Nothing needed a breaking change. Adam
then asked for the engine to be built to the audit's findings and to ship
in 0.16.0.

The audit also found the sketch's "verified" table overstated. Corrected:

| Claimed | What the code showed |
|---|---|
| Axis-constrained dragging is unit- and e2e-tested | The clip-box gizmo has no tests at all; the unit tests named were the measure tool's separate 1-D version. |
| It works "including vertical under pitch" | Only under pitch. Looking straight down the axis, the clip-box drag refuses the grab (`src/clip-box-controller.ts:274`). |
| The same trick works over a MapLibre basemap | The basemap adapter's viewport drops height (`src/basemap.ts` `getViewport`), so a vertical axis has no screen length there. |
| The capture-phase drag is tested on touch | The touch code existed; no test drove it. |
| A drag is "previewed live, drawn with the layer's own styling" | No such mechanism existed: Edit mode previews with a flat orange overlay. |

Each of these is now built and tested as part of the engine (below).

### The shape gaps, and what was built for each

| Gap the audit found | Built |
|---|---|
| A handle could only follow its target feature, and code could not move it | `at` is a position or a function of `{ feature, position, dragging }`. A function is re-run for every handle after each drag frame of any handle, after each commit, undo and redo, and on `refresh()`. |
| A drag could change one feature only | `drag` and `end` return the target feature, or a change list: modify, add and remove, across any editable layers. `map.handles.commit(changes)` does the same without a drag. |
| A drag that wrote attributes made several undo steps, or two | From the first move to release, every recordable change — feature edits, attribute writes, element adds and removes, `record()` — is collected into one undo step (`ManifestHistory.beginGesture`). `history: false` keeps a tool out of undo. |
| No cancel | Escape, or a pointer the browser cancels, puts back everything the drag changed and records nothing. |
| `drag` was told almost nothing | The event carries the phase, the feature at the start and now, the position on the axis, the delta in metres, the value along the axis, the pixel, the modifier keys and whether it snapped. |
| Vertical drags failed from above and over MapLibre | The pointer's ray is intersected with the axis; when the ray runs along it, the drag falls back to "up the screen is further along". Heights over a MapLibre basemap come from the deck overlay's own viewport (`RuntimeCore.getViewport3d`). |
| Only the dot could be drawn | `guide` returns GeoJSON drawn with the handle: a ring, a box, a rubber band. `look` sets shape, size, colour, a live label and the cursor. |
| A target was named by an index that shifts | A target is resolved to a row key when the handle is added. A save re-keys it; a reload or a delete removes the handle. |

### API

```js
const handle = map.handles.add({
  at: ({ feature }) => [...centre(feature), feature.properties.height],  // or a plain [lng, lat, height?]
  axis: "up",                    // "ground" (default) | "up" | [east, north, up]
  step: 3,                       // metres: whole steps on "up"/direction axes; one arrow-key press
  snap: true,                    // "ground" only: follow the map's `snap` setting
  target: map.pickAt(pixel),     // a feature of an `editable` layer, or { layer, index }
  look: { shape: "circle", size: 14, color: "#ffb020", label: ({ feature }) => `${feature.properties.height} m` },
  guide: ({ feature, dragging }) => ring(feature),   // GeoJSON feature(s)
  name: "Building height",       // accessible name
  start: (e) => {}, end: (e) => {}, cancel: (e) => {},
  drag: ({ start, value }) => ({ ...start, properties: { ...start.properties, height: start.properties.height + value } }),
  history: true,
  group: "tool",
});
handle.remove(); handle.refresh(); handle.dragTo(pixel);
map.handles.clear("tool"); map.handles.refresh(); map.handles.list("tool");
map.handles.commit([{ layer, index, feature }, { layer, add: feature }, { layer, remove: index }]);
map.handles.record(undo, redo);
```

### How it works

- **Handles are DOM buttons, not deck layers.** They live in one container
  inside the renderer's mount, above the canvas and under the widgets. That
  gives a real hit target on touch (never under 28 px), focus and arrow
  keys, text labels, and it keeps them out of `snapshot()` (guide shapes
  are drawn on the canvas, so those do appear). Neither the
  reconcile observer nor the history observer looks inside the mount, so
  moving a handle costs nothing but a `transform`.
- **The drag** is the edit tools' pattern: `pointerdown` on the button is
  stopped and captured, and moves are followed on the window in the capture
  phase. The map never sees the press, so it does not pan on either
  renderer. Edit mode's own press handler already ignores buttons, so a
  handle on a feature that Edit mode has selected still wins. A press that
  moves less than 3 px is a click and calls nothing.
- **Motion.** Two points of the pointer's ray are found with
  `viewport.unproject(pixel, { targetZ })`. `"ground"` takes the point at
  the handle's height (then the map's snapping, never onto the handle's own
  target). `"up"` and direction axes take the point of the axis line
  closest to the ray, in local east-north-up metres, so the answer is right
  under perspective. Within about 11° of parallel there is nothing to
  intersect: the drag then follows the axis as drawn on screen when that has
  a length, else screen-vertical at the ground scale, so the same drag up
  and back down returns exactly.
- **Preview.** Each frame's result goes through
  `EditController.openGesture().apply(changes)`: the layers' change lists
  become what they were when the gesture began plus the changes, with no
  history. The feature is therefore drawn by its own layer, with its own
  styling, and large layers get companion mode for free.
- **Commit and cancel.** `ManifestHistory.beginGesture()` opens at the first
  move. Until it closes, attribute and node mutations and `record()` calls
  are collected instead of pushed (an attribute written many times is one
  change: first before, last after), and undo and redo do nothing. Release
  commits the edit gesture (one `recordGroup` entry per layer) and then the
  history gesture: one undo step. Cancel replays the collected changes
  backwards and restores the change lists.
- **Keyboard.** A focused handle moves one `step` per arrow key (Shift ×10;
  8 px without a step), each press a whole gesture and one undo step.
- **Lifecycle.** `EditController.onRowsMoved` tells the engine when a
  layer's row keys change: a save maps old keys to new, a reload or a
  dropped layer voids them. On every refresh a handle whose target feature
  no longer exists is removed.
- **Triggers belong to the author.** `om-map-point` plus `map.pickAt` covers
  click and tap. `<om-map double-click-zoom="false">` frees the double-click
  (`RuntimeCore.setDoubleClickZoom`, on both renderers).

### What the 25 use cases come to now

Tested end to end in the example and the e2e spec: extrude (1), rotate (3),
radius (5), slide along a line (10). Expressible with what is built, not
each separately tested: base and top levels (2), resize box (4), sector
(6), push-pull edge (7), vertex heights on flat maps (8), shared vertex
(9), array placement (11), traverse by pointer (12), arrows (13), image
corners (15), level slider (16), sun dial (19), camera keyframes (20),
transect ends (22), time scrub (24).

Still not possible, and why:

| Use case | Missing |
|---|---|
| Place a 3D model on terrain (14), line of sight (23), terrain-relative limits (8) | A public terrain height query (`map.elevationAt`). Additive. |
| Place a 3D model without a reload (14) | Live `site-*` attributes on the model layers. A layer change, not a handle change. |
| Oriented section plane (17) | Clipping is axis-aligned. A clipping change. |
| Swipe curtain (18) | A screen-anchored divider is better as a DOM element, and there is no per-layer screen split. |
| Route waypoints with a hover handle (21) | Dragging existing waypoints works. A handle that appears under the pointer and is dragged in the same press (drag-to-create) needs the press handed over from the renderer; a `grab(event)` was sketched and left out because it did not take the press away from deck or MapLibre. |
| Issue pin on a 3D surface (25) | Works through `pickAt` inside `drag`; terrain is not pickable. Not tested. |

### Not done, on purpose

- The clip-box gizmo still runs its own drag. Moving it onto the engine
  changes no attribute, action or event, so it can follow in a patch.
- No twin on `MapController`, and no declarative handle element. (Since 0.16.4: `controller.handles` and React's `<OmHandle>` — architecture entry 261. Still no declarative HTML element.)
- Handles are not kept in the session: the page re-adds them. The state key
  `"handles"` is reserved in case that changes.

### Review (2026-12-14)

An independent read of the engine before release found twelve defects and
several tests that did not test what they named. All were fixed the same
day; the ones that shaped the contract:

- `end` runs after the drag is over, so a tool that removes or rebuilds its
  handles in `end` is still committed (it used to be read as a cancel).
- How an `"up"` or direction axis is followed (by ray, or on screen) is
  decided once per drag. Deciding it per pointer sample made the value jump
  where the two methods met, at any pitch under about 30°.
- A save or reload of a layer during a drag on it ends the drag first
  (`EditController.abortGestures`), so a preview is never saved, carried
  over a reload, or undone against rows it was not made on.
- `map.handles.commit` and the end of a drag always close their history
  gesture, even when a change throws; an orphaned one would have swallowed
  every later undo step.
- Feature changes are always an undo step. `history: false` covers
  attribute writes and `record()` only, because a layer's undo entries are
  whole-layer snapshots and would silently wipe an unrecorded change.
- `null` from `drag` means the same as nothing; keyboard moves do not snap;
  a pointer above the horizon holds the handle instead of teleporting it;
  a sibling handle hidden by a preview comes back on Escape; a drag that
  changes nothing records nothing.
- `handle.grab(event)` was removed: it did not take the press away from the
  renderer.

### Tests

- `src/handles.test.ts` (18, headless): the geometry, history gestures, and
  the whole surface through `handle.dragTo`.
- `e2e/handles.spec.ts` (7): a page-built height handle with the real mouse
  standalone and over a MapLibre basemap, from straight above, by keyboard
  and by touch; a ground handle with the map's snapping while Edit mode is
  on; the example's four tools with four undos.

## Not in 0.16

- A declarative handle element, and handles on `MapController` (the latter added in 0.16.4, with React's `<OmHandle>`).
- Moving the clip-box gizmo and the measure tool's height gizmo onto the
  handle engine.
- A terrain height query for placing handles on terrain.
