# Map annotations (text pins), phase 1 — design

> **Status (2026-12-14).** Released in 0.16.2. Built on `feature/annotations`,
> phases 1–6, from the decisions below (D1–D13, the prior-art review and the handle
> engine re-read). The phase notes in this document are the design as it was
> decided; `agent-map-library-architecture.md` (dated entries 252–258) records
> what was built and measured. Downstream: onlymap-native (protocol 1.6) and
> onlymap-remotion on their own `feature/annotations` branches.

## Summary

A text pin is an `<om-pin>` element, a direct child of `<om-map>`, with a
position and its text in attributes:

```html
<om-pin id="gate" position="[103.8504, 1.2897]" text="Main gate"></om-pin>
```

An author writes pins in the file. A reader adds, moves, edits and deletes
them with a new **Text** tool on the draw widget. The library then creates,
changes and removes the same elements in the live document, as the layer
switcher and filter widgets already do. Undo and redo come from the existing
DOM history with no new code. A new session part, `"annotations"`, records
what the reader changed against the file, and restores it with the
file-wins rule the other parts use.

Pins are **drawn by deck**, not by the DOM. Each map gets runtime-internal
`TextLayer` and `ScatterplotLayer` layers built from its `<om-pin>` elements.
This is the only path that reaches every required output:

- `snapshot()`, print and the SVG export only capture what deck draws.
- Both renderers already composite deck layers.
- deck's terrain extension can sit a label on the ground and keep it upright.

A DOM pin would be missing from three of the six outputs.

Nothing in this design changes an existing API, element, attribute, state
part or event (see the next section). It can ship as a patch.

## Blockers to "additive"

**None found.** These are the places that came closest, with the evidence,
and how the design avoids each.

| Near-miss | Evidence | How the design stays additive |
|---|---|---|
| `map.state.keys()` and `state.get()` would list a sixth part on **every** map, pins or not. | The five built-in parts register unconditionally at connect (`src/elements/om-map.ts:634-655`). | The contract was built for this. A session without a part leaves it alone, and an unknown part is kept and written back (`src/state.ts:225`; `state-and-editing.md` Part 5). The README lists the parts, so it gains one name. D12 settled this: the part always registers. |
| `getLayers()` and `snapshotIR()` would gain entries. | `getLayers()` returns every IR, internal ones included (`om-map.ts:1745-1747`). The edit companions enter that list because they are added before `this.layerIRs = next` (`om-map.ts:2489`, `:2503`). | Pin IRs are handed to the core only: `core.reconcile([...irs, ...pinIrs])`, with `layerIRs` built from `irs`. `getLayers`, `snapshotIR`, the `layers` token and `data:<id>` diffs stay as they are. |
| Registering a layer type would change IntelliSense and the guarded layer count. | `html-data.ts` enumerates `getAllLayerSchemas()` (`src/html-data.ts:206`, `:217`, `:225`), and `doc-surfaces.md` says the count is guarded by `src/doc-claims.test.ts`. `buildLayers` needs a registered schema for every IR (`src/runtime-core.ts:3017-3018`). | The internal IRs use the existing `TextLayer` and `ScatterplotLayer` types, as the edit overlay uses `GeoJsonLayer` (`src/edit-controller.ts:1140-1154`). No registration is needed. |
| Runtime marks on pins would become undo steps. | History records every attribute on an `om-*` element except `style` and `class` (`src/history.ts:39`), `data-om-*` included. | Selection and hover state stay in controller memory, never as attributes on a pin. |
| `om-state-changed` gains a new `key` value. | The native bridge filters on `key === "draw"` (`onlymap-native/web-host/src/browser-host.ts:197`), and the state extension's autosave reacts to every key (`src/state-ext/index.ts`, `onChange`). | Consumers that filter are unaffected, and autosave saving pin changes is the intended behaviour. |
| The SVG export of an authored `TextLayer` with `background` would change if its emitter is extended. | `emitTextLayer` emits no background box (`src/serialize/emit.ts:226-330`). | That is a fix: the file starts matching the screen. D10 settled it: one emitter for every `TextLayer`, which also fixes line breaks, weight and heights there. |

## Decisions already made (restated)

| Decision | Consequence here |
|---|---|
| Scope is full phase 1: place, select, move, edit text, delete, undo/redo, save and reopen. Each must render on screen (both renderers), in SVG export, on cartograph sheets (live and frozen), in video (onlymap-remotion), on mobile (onlymap-native) and on terrain. | Every output has a section below, and a test in the matrix. |
| Annotations are elements in the document, whether the author or the reader made them. | `<om-pin>`. The library writes into the live DOM, like the widgets. It never writes the HTML file back. |
| Undo goes through the DOM history (`src/history.ts`). | The history observer watches the map's whole subtree for `om-*` children and attribute changes (`history.ts:121-126`, `:351-364`). Adding, removing and changing a pin are undo steps with no new code. |
| The session file stores the reader's annotation changes. | A new part, `"annotations"`, v1. The `overrides` part cannot hold them: its observer watches only the map and its `<om-layer id>` children (`src/document-state.ts:80`, `:96`). |
| Everything is additive. | See the previous section. Ships as a patch; which one is open. |
| Moving a pin is a handle drag on the engine built in 0.16.0 (`drawing-0.16.md` Part 4, `src/handle-controller.ts`). | "How pins use the handle engine" maps each need to what was built. |
| Out of scope: arrows, leader lines and notes attached to features (phase 2); automatic placement (phase 3). | See Non-goals. Two attribute names are reserved for phase 2. |

## Decisions made

Settled with Adam on 2026-12-13, one at a time, each checked against the code
first. Recorded so they are not reopened without a reason.

| # | Decision | Consequence |
|---|---|---|
| D1 | The element is **`<om-pin>`**. | No element of that name exists today (the `defineElement` calls in `src/`). "Pin" already means a dot with a label in the library: `PopupLayer`'s `layout="pin-label"` (`src/layers/popup-layer.ts:22`, `:32`) and the route waypoint marker (`src/layers/marker-icons.ts:23`). The cartograph's `<om-text>` (`src/cartograph/elements/om-text.ts`) is page-placed text in mm and is unrelated; the docs say which is which. The session part stays `"annotations"`, so later kinds need no rename. (Decided 2026-12-13.) |
| D2 | The text lives in a **`text` attribute**. Newlines break lines (`&#10;` in markup). | Undo works with no history change: the observer records attributes and child lists, has no `characterData` (`src/history.ts:121-126`), and keeps only `om-*` element nodes (`:296-297`, `:351-364`), so element content could never be undone. Correction to the earlier reasoning: content would not show inside a running map (`<om-pin>` can hide itself), but it would show as loose words wherever the library is not running, including older builds. The attribute leaks nothing. This differs from `<om-text>`, which keeps its body as content (`om-text.ts:3-6`). (Decided 2026-12-13.) |
| D3 | A reader may change **only pins carrying `editable`**. Pins made by the Text tool or `add-annotation` get it automatically. | Matches the layer rule, "nothing is editable by accident" (`state-and-editing.md:53`). `editable="false"` means off, through the same `wantsEditable` test layers use (`src/editable-source.ts:26`). An author's labels stay fixed unless the author opts in. (Decided 2026-12-13.) |
| D4 | Text size is in **screen pixels**, with `pt` and `mm` accepted as exact aliases. A bare number means px. No metre-sized text. **Pins hide below a zoom so they do not crowd when zoomed out**, through `visible-zoom-range="[min, max]"` on each pin. A pin made by the Text tool defaults to `[z − 3, 30]`, where `z` is the zoom it was placed at, rounded down (the attribute needs both numbers, `src/attribute-resolution.ts:196`, and 30 is above any zoom either renderer reaches). | Pixel text prints at a fixed size: the sheet is CSS mm (`src/cartograph/layout.ts:1-10`), and captures raise the pixel ratio without changing the CSS box (`om-frame.ts:927`, `:982`, `:1097`), so 13 px is 3.44 mm at any dpi. Map-side text layers all size in pixels (e.g. `popup-layer.ts:132`). The bare-number rule differs from `<om-text font-size>`, where a bare number is pt (`om-text.ts:29`); keeping the pin attribute named `size`, not `font-size`, avoids two meanings for one name. `visible-zoom-range` **replaces the earlier `min-zoom`**, which clashes with `<om-map min-zoom>` ("how far the user may zoom out", `src/html-data.ts:260`). It means what it means on a layer (`html-data.ts:148`): min inclusive, max exclusive, a hard show/hide with no fade (`zoomInVisibleRange`, `src/zoom-gates.ts:17-20`). The per-row GPU gate holds a minimum only (`zoom-gates.ts:1-13`), so the pin controller filters pin rows by zoom on the CPU instead; pins are few, and the filter reruns only when the zoom crosses a pin's edge. Print and SVG show exactly the pins visible at the frame's zoom. Collision-based hiding stays phase 3. (Decided 2026-12-13.) **Refined the same day after the prior-art review:** the text dialog shows the default as a checked "Hide when zoomed out (below zoom N)" box the reader can clear, so a note never disappears without the reader having seen why. |
| D5 | Text is typed in an **on-map dialog**: a new `promptOnMap` in `src/map-dialog.ts`, with a labelled `<textarea>`. Enter confirms, Shift+Enter adds a line, Escape cancels, and the text is capped at 2,000 characters. | It reuses `askOnMap`: `role="dialog"`, `aria-modal`, labelled by its title (`src/map-dialog.ts:53-55`); Escape (`:102`); focus moved in and returned (`:123`, `:136`); mounted in the renderer's container, outside the document and history (`:1-6`); centred in the map box (`:29-31`). Three gaps in it must close for a text box: the focus trap cycles `<button>`s only (`:100`), so the textarea joins it; a backdrop click cancels (`:132-133`), which would discard typed text, so the prompt ignores backdrop clicks; and the backdrop stops pointer, click, wheel and dblclick events (`:129-130`) but not touch events, so whether a phone can pan the map under it is **unverified**, and the prompt also stops `touchstart` and `touchmove`. An input placed over the pin can follow later without changing the markup. (Decided 2026-12-13.) |
| D6 | The **Text tool adds and edits pins, and Edit mode also selects, moves and deletes `editable` pins** beside features (option B). | Edit mode takes presses through its own capture-phase listeners (`src/edit-controller.ts:299-300`), hit-testing vertices and then picking features (`:596-612`), and owns Delete, Backspace and Escape (`src/elements/om-map.ts:858-871`). The 0.16.1 handle engine takes over only the clip-box gizmo, not Edit mode (`drawing-0.16.md` Part 4, "Additive check"), so Edit mode's press handler asks the pin controller first: pins draw on top. That is handle-engine item 7 and risk R11. The draw widget keeps only mode names it knows (`src/widgets/built-in.ts:981`), so an older build given `modes="edit text"` drops Text silently. About 2 days more than option A. **Re-read against the engine as built (2026-12-14):** the engine shipped in 0.16.0, still without moving Edit mode or the clip-box gizmo onto it. Pin handles are buttons, though, and Edit mode's press handler ignores buttons, so pins win with no change to Edit mode's handler. What remains for B is showing the pin handles while Edit mode is on and the Delete routing. B now costs about 1 day over A, not 2. (Decided 2026-12-13.) |
| D7 | **`controller.setAnnotations(list)`** on `MapController`, display only, plus a matching native bridge method. | It fits the controller's one-setter-per-scene-piece shape (`setLayers`, `setBasemap`, `setEffects`, `setTerrain`, …, `src/programmatic.ts:718-1207`). The native descriptor lane has no document and drives the controller through `setLayers` on each `commit` (`onlymap-native/web-host/src/server.ts:192-198`). Correction to the earlier reasoning: without this, those users were not left with nothing, since a hand-built `TextLayer` descriptor draws labels. But a `TextLayer` drapes onto terrain unless told otherwise (`src/terrain.ts:577-585`), and it lacks the pin defaults and the font readiness gate that keeps video frames identical. The same pure builder serves both, so a pin looks identical everywhere. Editing stays HTML-only, as drawing does. About 2–3 days. (Decided 2026-12-13.) **Superseded in part (v0.16.11 candidate):** editing reached `MapController` and React, controlled — see "Editing on the programmatic front-end" below. |
| D8 | Pins **count toward neither free-plan cap**. Validation warns above 1,000 pins and points to `TextLayer`. | The free plan allows 5 layers and 25,000 rows per layer (`FREE_TIER`, `src/license.ts:66-73`). The gate skips every IR whose id starts with `__onlymapjs-` (`:497-501`; the prefix is in `src/internal-ids.ts:8`), as it does for the draw preview, so the pin IRs need no new code. Counting them would have cost a free page with 5 layers its 5th layer the moment a reader added a note. (Decided 2026-12-13.) |
| D9 | Pins are **not drawn on `projection="globe"`**. Validation warns, and the Text tool is disabled there with a tooltip saying why. Pins come back when the map returns to flat. | `TextLayer` is in the `NOT_ON_GLOBE` table, "text is not drawn on a globe yet (deck.gl's globe culls its glyphs)" (`src/layer-registry.ts:186`, `:195`), guarded by `src/globe.test.ts:69-72`, and the README already says text can't draw on a globe (`README.md:410`, `:466`). Adds "pins on a globe" to "Not implemented yet". (Decided 2026-12-13.) |
| D10 | **`emitTextLayer` is fixed for every `TextLayer`**: a `<rect>` background box, one `<tspan>` per line, `font-weight`, and 3D positions. Pin IRs add an internal no-declutter flag. | Today it writes bare `<text>` with family, size, anchor, baseline and fill (`src/serialize/emit.ts:318-326`): no box, no weight, newlines collapse, positions in 2D (`:272`), decluttered unless `collisionEnabled === false` (`:314-316`). It already honours `getPixelOffset`. An authored `TextLayer` with `background`, line breaks, a weight or heights under pitch therefore exports differently after this. Each is the file starting to match the screen: one CHANGELOG "Fixed" line, not a breaking change. (Decided 2026-12-13.) **Kept by Adam after the prior-art review**, which recommended pins only because boxes and line breaks make existing labels paint larger, so labels in sheets that export cleanly today could newly overlap. Consequences: rotation (`getAngle`, also ignored today) joins the fix; declutter boxes are computed exactly as now, so the set of surviving labels does not change; 3D height applies to pin IRs only, because authored `TextLayer`s drape by default and raw z would be wrong; the tests add overlap fixtures for authored `TextLayer`s with a background, and the CHANGELOG line says exported text may look different. |
| D11 | Pins **always draw on top**: `depthTest: false`, never hidden by terrain or buildings. | SVG and print have no depth, so only this looks the same in every output. Every tool overlay already draws this way: edit (`src/edit-controller.ts:1154`), draw preview (`src/draw-controller.ts:340`), clip box (`src/clip-box-controller.ts:233`, `:244`), measure (`src/measure-controller.ts:1439`). A rooftop note uses `terrain="off"` and an absolute height. Whether the flag reaches `TextLayer`'s background sub-layer is still **unverified** (R9, Phase 0). (Decided 2026-12-13.) |
| D12 | The `"annotations"` part **always registers**, like its siblings (option A). | `map.state.keys()` lists it on every map, pins or not. The contract allows new parts (`src/state.ts:225`); the README's list of parts gains one name. No hook is needed for a session that holds pins arriving on a map that has none. (Decided before 2026-12-13, recorded here.) **Name reserved in 0.16.0** (Adam, 2026-12-13): public custom parts first ship in 0.16.0, and `registerPublic` refuses only keys already taken (`src/state.ts:175-181`), so a host part named `"annotations"` would throw once annotations register the built-in. 0.16.0 refuses the name up front: `RESERVED_PART_KEYS` in `src/state.ts`, checked by `registerPublic` (commit `2a35445` on `feature/raster-algebra`, in the 0.16.0 release). Annotations register the built-in through the internal `register()`, as `om-map.ts:634-655` does, and leaves the name in the set. |

## Markup

### The element

```html
<om-map basemap="none" center="[103.851, 1.290]" zoom="16">
  <om-layer id="parcels" type="GeoJsonLayer" data="parcels.geojson" editable></om-layer>

  <om-pin id="gate" position="[103.8504, 1.2897]" text="Main gate"></om-pin>
  <om-pin id="crane" position="[103.8521, 1.2903, 40]" text="Tower crane&#10;40 m"
          size="9pt" color="#fff" background="#b42318" align="center-left" editable></om-pin>

  <om-widget type="draw" modes="edit text"></om-widget>
  <om-state></om-state>
</om-map>
```

A pin the reader adds is the same element, with a generated id and
`editable`:

```html
<om-pin id="pin-9c41e0a2b7d35f18" position="[103.85213, 1.29044]" text="Check drainage" editable></om-pin>
```

| Attribute | Values | Default |
|---|---|---|
| `position` | `[lng, lat]`, or `[lng, lat, h]` with `h` in metres above the ground | required |
| `text` | any string; newlines break lines | required (a warning when empty) |
| `size` | `13`, `13px`, `9pt`, `3.4mm` (D4) | `13` |
| `color` | CSS colour or `[r, g, b, a]`, the same forms `color` accepts on a layer | `#1f2933` |
| `background` | colour, or `none` | `rgba(255, 255, 255, 0.92)` |
| `border-color` | colour, or `none` | `none` |
| `font-family` | CSS family list | `system-ui, sans-serif` (the `PopupLayer` default, `src/layers/popup-layer.ts`) |
| `font-weight` | `normal`, `bold`, `100`–`900` | `600` |
| `align` | where the label box sits on its point. The nine keywords of `<om-overlay anchor-offset>` (`src/elements/om-overlay.ts:27-37`), with the same meaning. | `bottom-center` (the label above its point) |
| `offset` | `[x, y]` extra screen pixels | `[0, 0]` |
| `marker` | `dot`, `none` | `dot` |
| `max-width` | pixels. Longer lines wrap at spaces. | `240` |
| `visible-zoom-range` | `[min, max]`: the pin shows while min ≤ zoom < max, as on a layer (D4) | none on authored pins; `[z − 3, 30]` on tool-made ones |
| `terrain` | `offset`: `h` is above the ground. `off`: `h` is above sea level. | `offset` |
| `visible` | `false` hides it | shown |
| `editable` | boolean: readers may move, edit and delete it (D3) | absent on authored pins; present on tool-made ones |

`for` and `leader` are reserved for phase 2 (a note attached to a feature,
and its leader line). Validation reports them as "not yet supported", not
as typos, so phase 2 needs no rename.

### Where it lives, and why

As a **direct child of `<om-map>`**, beside `<om-overlay>`, `<om-effect>` and
`<om-state>`:

- **Not inside a layer.** A layer's children are its data and transforms
  (`src/parse-manifest.ts:104`, the `om-layer` parse). A pin is not data. A
  pin tied to a layer's visibility is phase 2 (`for=`).
- **History already covers this subtree** (`history.ts:121-126`), while
  `<om-map>`'s own observer reconciles on it (`om-map.ts:827-834`).
- **The validator has no unknown-element rule** (no match for one in
  `src/validation.ts`), so older builds ignore `<om-pin>` silently rather than
  reporting it. A document with pins degrades to a map without them.

### Relationship to `<om-overlay>` and `<om-arrow>`

| | `<om-overlay>` | `<om-pin>` | `<om-arrow>` (`arrows.md`) |
|---|---|---|---|
| Lives in | `<om-map>` | `<om-map>` | `<om-cartograph>` |
| Drawn by | DOM, in a shadow root, moved per frame (`om-overlay.ts:87-123`, `:345`) | deck (canvas) | inline SVG, plus a canvas painter |
| Content | any HTML, `{{field}}` templates, buttons | plain text | a routed path and an optional label |
| In `snapshot()`, print and SVG | **no** (README, "On a `<om-map>` element": "DOM widgets/overlays … are NOT captured") | yes | yes, in sheet export |
| In video | yes (page screenshots) | yes | n/a |
| Readers can change it | no | yes | no |

Overlays stay as they are: rich, interactive popups that belong on screen.
Pins are the print-grade sibling, for text that must survive every export.
The docs say which to use when.

An `<om-arrow>` can already point at a pin through its frame's geographic
anchor (`to="#frame@lng,lat"`). Pointing by pin id is phase 2. The phase 2
map-space arrow cannot be called `<om-arrow>` without making that name valid
in two contexts with different units (page mm and map metres). Decide that
in phase 2, not here.

### Programmatic surface (all new)

- **Elements are the API.** A script creates, changes and removes
  `<om-pin>` elements. These are document pins, owned by the host (see
  Persistence).
- **`add-annotation` action** (`{ position, text, …attrs }`): adds a pin as
  the Text tool does: tool-made, `editable`, saved in the session. This gives
  widgets and native apps an "add a note here" button.
- **`draw-mode` with `mode: "text"`** turns the Text tool on, as `mode: "edit"` does.
- **`om-state-changed`** with `key: "annotations"`.
- **`controller.setAnnotations(list)`** on `MapController` (D7); entries with an `id` and `editable` are edited by the reader, each change reported through `onAnnotationChange` (see "Editing on the programmatic front-end").
- **`OmMap.snapshotAnnotations(html)`**: resolved pins (position, lines,
  style, problems), for headless tests of pages built with OnlyMap. Testing
  those pages comes first in this repo's priorities.

## Rendering per output

### The path

`src/annotations.ts` (pure) turns the map's `<om-pin>` elements into at most
two pairs of internal IRs, one pair per terrain mode actually used:

- **`__onlymapjs-pins-text`**: `TextLayer`. One row per pin, with its lines
  already broken. Props:
  - `sizeUnits: "pixels"`, `billboard: true`
  - `background: true`, with the pin's `getBackgroundColor`, a padding of `[6, 4]` and a radius of `4`
  - `getTextAnchor` and `getAlignmentBaseline` from `align`
  - `getPixelOffset` from `offset` plus the marker gap
  - `characterSet: "auto"`
  - `parameters: { depthTest: false }` (D11)
  - `terrain: "off"` on the IR, with each row's z = ground × exaggeration + h (D13)
  - no zoom gate on the layer: the controller leaves out rows whose `visible-zoom-range` excludes the current zoom (D4)
- **`__onlymapjs-pins-marker`**: `ScatterplotLayer`, one dot per pin with
  `marker="dot"`. It uses the same terrain mode and depth setting.

`om-map.ts` hands them to the core after building `layerIRs`, never into it
(see Blockers). A mutation that touches only `<om-pin>` elements skips
`parseManifest`: the map re-sends the last authored IRs plus new pin IRs.
Without that, every pin change re-parses every layer: the reconcile observer
treats any non-plumbing mutation as a manifest change (`om-map.ts:827-833`).

Why not the existing layers:

- **`PopupLayer`** has a background and a pin-label layout, but the
  serializer does not know it. It would become a raster band with an
  "unknown layer type" notice (`src/serialize/strategy.ts:23-87`; it is in
  no list).
- **`TextOnPathLayer`** follows lines, not points.
- **A DOM element** is not captured by `snapshot()`, print or SVG.

### Screen: both renderers

Standalone deck and the MapLibre overlay take the same layer list:
`applyLayers` → `buildLayers` → `basemap.setLayers(layers)` or deck
(`runtime-core.ts:3626-3660`). The MapLibre path is `MapboxOverlay` with
`interleaved: false` (`src/basemap.ts:164`), so pins draw over the basemap
on a canvas above it.

Internal layers:

- are not pick targets unless named (`runtime-core.ts:1918`);
- are left out of `ctx.layers`, the legend and the layer switcher (`src/ctx.ts:113`);
- are not counted by telemetry (`src/telemetry.ts:85`).

Projected (`crs=`) maps work by construction: `getPosition` is one of the
positional accessors the plane wraps (`src/plane-layers.ts`,
`POSITIONAL_ACCESSORS`).

### Text size and print

Pixels are the right unit for annotations, and on a cartograph sheet they
are already exact millimetres:

- The sheet is laid out in CSS millimetres, and CSS fixes 1 mm at 96/25.4 px
  (`src/cartograph/layout.ts:1-10`).
- A live frame's map is a CSS box of `w` mm.
- Export and print capture it with `snapshot({ scale: dpi / 96 })`
  (`src/cartograph/elements/om-frame.ts:925-933`, `:1095-1105`), which
  raises deck's pixel ratio. A 13 px label stays 13 CSS px, which is
  **13 × 25.4 / 96 = 3.44 mm on paper, at any dpi**.
- `size="9pt"` is 12 px exactly, because a point is 96/72 px.

No search of `cartograph.css` turned up a CSS scale transform on the sheet
(the matches were scale-bar colours).

How each sheet path gets pins:

| Path | Code | Pins |
|---|---|---|
| Live frame, PNG export | `prepareCartograph` → `captureAt(env.scale)` (`om-frame.ts:1074-1077`) | in the capture |
| Live frame, browser print | `enterPrintMode(dpi)` swaps in a capture (`om-frame.ts:1095-1105`) | in the capture |
| Freeze, raster | `captureAt(300 / 96)` (`om-frame.ts:982`) | baked into the `<img>` |
| Freeze, SVG | `snapshot({ format: "svg" })` (`om-frame.ts:971-977`) | real `<text>` and `<rect>` in the inline SVG |
| A frame whose map is fetched by `src=` | `sanitizeAdoptedMap` copies every element with its attributes and text (`src/cartograph/live-frame.ts:32-63`) | document pins, yes. Reader pins: see Risks R7. |

**Risk to measure (R3, unverified).** deck rasterises glyphs into an atlas at
64 px (`node_modules/@deck.gl/layers/dist/text-layer/font-atlas-manager.js`,
`DEFAULT_FONT_SETTINGS`, `fontSize: 64`). A 13 px label captured at 600 dpi
is 81 device pixels, which upsamples the glyphs. The SVG path is sharp
regardless. Measure in Phase 0 before choosing a fix, for example a larger
atlas `fontSize` only inside `withCapturePixelRatio`.

### SVG export

`snapshot({ format: "svg" })` already sends every `TextLayer` in
`core.lastIRs` through `emitTextLayer` (`src/serialize/index.ts`,
`runtime-core.ts:3893`). The internal pin IRs are in `lastIRs`, so they are
picked up. Four gaps in that emitter matter for pins (D10):

1. **No background box.** The emitter writes `<text>` only
   (`emit.ts:316-326`). Add a `<rect>` sized from the same measured lines,
   with the same padding and radius.
2. **No line breaks.** A newline in one `<text>` collapses to a space. Emit
   one `<tspan x dy>` per line. The lines come from the builder, so screen
   and file break in the same places: the rule `textlayout.ts` states for
   the cartograph.
3. **No height.** Positions are projected at z = 0
   (`emit.ts:272`; `serializeSvg`'s `project` takes `[lng, lat]`,
   `runtime-core.ts:3879-3882`). That is wrong for a pin on terrain under
   pitch. The pin rows carry their resolved height, and the serializer gets
   a `project3`.
4. **Decluttering.** It runs unless `collisionEnabled === false`
   (`emit.ts:314`). Pins are never decluttered: an author or reader put each
   one there on purpose. The pin IR carries an internal flag the emitter
   reads, not `collisionEnabled`, which `TextLayer` would warn about without
   the extension.

The marker layer exports through `emitVectorLayer` as `<circle>`, which
already handles `ScatterplotLayer` (`strategy.ts:23-35`).

The serializer is also handed no `measureText` today (`runtime-core.ts:3893`
passes none), so label boxes are estimated at 0.6 em per character
(`src/serialize/declutter.ts`, `estimateLabelBox`). Pins pass the builder's
measured lines instead, so the box in the file is the box on screen.

The SVG export still refuses MapLibre basemaps (`runtime-core.ts:3868-3874`).
Pins change nothing there.

### Terrain and 3D

- **On the ground (revised by D13, see "Phase 0 results").** Pins are drawn
  at `ground × exaggeration + h` from the CPU ground cache, with
  `terrain: "off"` on the IR. The paragraph below is the earlier design,
  kept for its reasoning about drape. The pin IRs set `terrain: "offset"` explicitly.
  Runtime-internal layers default to `off` (`src/terrain.ts:629`), and a
  plain `TextLayer` would default to `drape` (`terrain.ts:577-585`). Drape
  paints text onto the ground, skewed with the slope, which is the
  `PopupLayer` bug that file records. In offset mode deck adds the ground
  height to each anchor's z
  (`@deck.gl/extensions/dist/terrain/shader-module.js`,
  `geometry.position.z += terrainZ`), so `h` is height above the ground.
- **Upright.** `TextLayer` defaults to `billboard: true` (`text-layer.js:22`):
  text faces the camera at any pitch or bearing. SVG text is always upright.
- **Behind the camera.** Hit-testing and the accessible list cull pins as
  `<om-overlay>` does (`isBehindCamera`, `om-overlay.ts:15`).
- **Where the CPU needs the ground** (hit-testing, the SVG height), the
  height comes from the runtime's ground cache, `groundAt`
  (`runtime-core.ts:704`, `src/terrain-ground.ts` `GroundCache.at`), times
  the terrain exaggeration. That cache answers null while a tile loads.
  The pin controller requests each pin's ground up front, and the readiness
  gate waits for those heights while terrain is active. Whether the CPU
  height and the GPU height map agree on steep ground is **unverified** (R4).
- **3D tiles and models.** With D11's no depth test, a pin inside a
  building still shows. `terrain="off"` with an absolute `h` puts a pin on a
  roof.

### Video (onlymap-remotion and `onlymapjs record`)

Both capture **page screenshots**. `record` takes one per story frame
(`bin/onlymapjs.mjs:458`). Remotion renders stills after the map's
`whenSettled()` (`onlymap-remotion/src/frame-gate.ts:107`). So pins appear in
video by being on the page. Determinism is what needs work:

- **Fonts.** deck builds its atlas when the layer initialises, with whatever
  fonts are loaded, and never rebuilds when a web font arrives: nothing in
  `@deck.gl/layers/dist/text-layer/` listens for `document.fonts`. A pin
  drawn before its font loaded would keep the fallback for good. Two renders
  could then differ, depending on when the font won. The controller awaits
  `document.fonts.load()` for each distinct font before handing deck the
  layer.
- **Settling.** `whenSettled()` waits for the basemap, deck's layers, the
  ground camera and tilesets (`runtime-core.ts:2046-2068`). Its own comment
  says DOM overlays are not awaited (`:2043-2044`). Add one predicate,
  `pinsReady()`: fonts loaded, lines measured and, on terrain, ground
  heights in. It is true at once on maps without pins.
- **Layout.** Lines are broken once, by canvas `measureText` after the fonts
  load. On one machine that is a pure function of text, font and size.
- **Collision.** There is none. Pins are never decluttered on screen or in
  SVG, so no output depends on resolution. `extensions.md` S2 shows that
  deck's GPU collision does.
- **No animation.** Pins have no transitions, so
  `data-om-recording` (`om-map.ts:732-734`) has nothing to freeze.
- **No chrome.** Selection rings exist only while a tool is on, and a
  recording never turns one on.
- **What a video cannot show.** Remotion strips `<script>` tags from the
  manifest (`onlymap-remotion/src/prepare-manifest.ts`, step 2), so the
  `@nika-js/onlymap/state` extension never runs there, and `<om-state>` does
  nothing. Document pins render; a reader's session pins only render if the
  host restores the session with `map.state.set(...)` before rendering.
  That is the right default, because a network read is not deterministic.
  Say so in remotion's docs.

Release proof per `onlymap-remotion/docs/RELEASING.md`: add pins, including
one on a web font and one with two lines, to the example story fixture. Then
dispatch `render.yml` with the candidate version (the byte-identical stills
in `test/integration/render.test.ts`), and run `test:parity` (SSIM against
`onlymapjs record`).

### Mobile (onlymap-native)

The native app has two lanes:

- **`html` (manifest) lane.** A real `<om-map>` in the WebView, so pins render
  and edit as on the web. Pointer capture and the touch block are the
  editing path's (`edit-controller.ts:596-631`).
- **Descriptor lane.** A `MapController` with no document, behind the React
  Native components (`web-host/src/server.ts:192-198`, `commit` →
  `setLayers`). Pins reach it only through D7.

Change notification follows the draw pattern. The bridge listens to core
events in `web-host/src/browser-host.ts`: `om-view-changed` (`:168`),
`om-map-point` (`:172`), `om-measure`, and `om-state-changed` filtered to
`"draw"` (`:179-206`). Add one more listener for `key === "annotations"`
that sends an `annotationchange` event with the map's current pins, and add
the name to `BridgeEventName` (`protocol/src/types.ts:117-131`). This is
protocol minor 1.5 → 1.6 (`types.ts:1`) and an `onAnnotationChange` prop in
React Native. D7 adds a `setAnnotations` method.

The pins sent are all of them, document and session alike, not the session
part's diff: the app wants what is on the map.

### Editing on the programmatic front-end (v0.16.11 candidate)

React's `<OmPin>` and `MapController` edit pins with the HTML editor itself
(`AnnotationEditor`: handles, label-box target, ground walk, dialogs, keys,
live region, Move-then-tap), run against pins the application owns
(`src/controlled-pins.ts`). The editor reaches pins through an `EditablePin`
interface and the host's `write` / `remove` / `create`: on `<om-map>` those
are attribute and element changes (so nothing changed there), on the
controller they are `AnnotationChange` reports (`add` / `move` / `edit` /
`delete`, with the next full list). Nothing is applied for the application,
as React holds an input's value.

- **Identity is the `id`.** One `ControlledPin` per id for as long as the list
  has it, so a handle (and its keyboard focus) survives the application
  replacing the entry on every change. No id, or a repeated one: drawn, not
  editable (warned once).
- **Echo.** A change is drawn at once from the list it describes; if the
  application does not pass a list back within 500 ms the pins revert.
- **Taps** come from the controller's map clicks (`draw.point`), not the
  editor's own pointer listeners, so `injectMapPoint` drives Text mode and
  Move-then-tap in a headless test.
- **Undo.** Each change is a custom entry in the sketch's history (the one
  `controller.draw` owns), recorded inside the handle engine's gesture for a
  drag; undo reports the inverse change. The toolbar's Undo therefore walks
  pins and shapes in one order.
- **No `"annotations"` session part** on the controller: the application
  holds the pins, so there is nothing for the library to record or restore
  (docs/react.md, "Not in the adapter").

## Persistence

### The model

A pin is either a **document pin** or a **session pin**:

- **Document pins:** everything in the document that the Text tool or a
  session restore did not create. That covers the author's pins and any a
  host script adds; the host owns those and adds them again itself.
- **Session pins:** created by the Text tool, by `add-annotation`, or by
  restoring a session. The controller tracks them in a `WeakSet`, never in an
  attribute (see Blockers).

The part records, against the document as loaded:

- every session pin, in full;
- every document pin the reader removed;
- every attribute the reader changed on a document pin.

Each document pin's attributes are captured the first time the controller
sees it. That is the same "as loaded" rule `DocumentState` uses
(`document-state.ts:101-118`).

### The `"annotations"` part, v1

```json
{
  "v": 1,
  "added": [
    { "id": "pin-9c41e0a2b7d35f18",
      "attrs": { "position": "[103.85213, 1.29044]", "text": "Check drainage", "editable": "" } }
  ],
  "removed": [
    { "id": "gate", "fp": "a1b2c3d4e5f60718" }
  ],
  "changed": [
    { "id": "crane", "fp": "77aa01c2d3e4f5a6",
      "attrs": { "text": { "from": "Tower crane\n40 m", "to": "Tower crane\n45 m" },
                 "position": { "from": "[103.8521, 1.2903, 40]", "to": "[103.8521, 1.2903, 45]" } } }
  ]
}
```

- **`id`** names a pin. Every entry has one: a reader can change only
  `editable` pins (D3), and validation requires a unique `id` on an
  `editable` authored pin (prior-art review, item 4). The earlier
  index-plus-fingerprint matching is dropped, because two identical
  anonymous pins cannot be told apart after reordering. `fp` is `hash64`
  over a stable JSON of the attributes, reusing `src/feature-edit.ts:365`.
  A restore honours the pin's current `editable`: if the author has since
  removed it, the entry is a conflict and the file wins.
- **`fp`** is the fingerprint of the pin's attributes as loaded. Every
  removed or changed entry carries one, so a conflict is detected whichever
  key found the pin.
- **`attrs`** holds attributes only from the `<om-pin>` schema. Restoring an
  arbitrary attribute from a file someone else wrote would be an injection
  route, for example `on*` handlers. Unknown attributes are skipped and
  reported.
- Generated ids work like `uniqueDrawId` (`src/draw.ts:241-247`): 64 random
  bits with a `pin-` prefix, unique across sessions (`state-and-editing.md`
  rule 5).
- **Restore order.** `RESTORE_ORDER` becomes
  `["overrides", "annotations", "draw", "edits", "view", "story"]`
  (`src/state.ts:85`). Pins go in place before the camera and story move.
- A restore runs inside `suppressHistory`, as `restoreOverrides` does
  (`document-state.ts:198`), so it is not an undo step. It announces
  `"restore"`.
- `storage="browser"` (built in `674d980`) saves this part with the rest of
  the session, with no extra work.

### The file wins

When the HTML has changed since the session was saved:

| Entry | The document now | Result |
|---|---|---|
| added `id` X | no pin X | created, as a session pin |
| added `id` X | pin X with the same attributes | already in the file; skipped silently |
| added `id` X | pin X with different attributes | **conflict**: the file's pin stays; reported |
| removed (by `id`) | found, `fp` matches | removed |
| removed | found, `fp` differs | **conflict**: the file changed it; it stays; reported |
| removed | not found | already gone; nothing to do |
| changed attr `{from, to}` | found, attr still equals `from` | set to `to` |
| changed attr | found, attr differs from `from` | **conflict** for that attribute; the file's value stays |
| changed | not found | **conflict**: no longer in the document; reported |

Conflicts are reported once, in one message through the map's diagnostics,
in the wording `restoreOverrides` uses ("… the file wins: …",
`document-state.ts:233`). A conflict is never applied.

### What it costs

The part's snapshot reads only session pins and the stored baselines. A
document with a few hundred pins snapshots in well under a millisecond
(**unverified**; a benchmark is in the test list).

## Editing UX

### Adding

- The draw widget gains a **Text** mode: `modes="… text"`, a button labelled
  "Text" with the title "Add a text pin: click the map, type, press Enter".
  The default `modes` stays `point line polygon` (`src/widgets/built-in.ts`,
  draw widget), so no existing toolbar changes.
- With Text on, a click or tap on empty map opens the text dialog at that
  ground point. **OK** adds the pin as one undo step. **Cancel** adds
  nothing.
- The ground point comes from the pin controller's ground point (see "How
  pins use the handle engine", item 2). `core.unproject` is a z = 0 plane
  (`runtime-core.ts:1884-1888`), which misses by a long way on terrain under
  pitch, and the engine has no terrain query.

### Selecting, moving, editing, deleting

| Gesture | Mouse | Touch | Keyboard |
|---|---|---|---|
| Select | click the pin | tap | Tab to the pin's handle |
| Move | drag | drag, or **Move** then tap the destination | arrow keys: 8 px, or 80 px with Shift (the engine's nudge) |
| Edit text | double-click, or the toolbar's **Edit text** | double-tap, or **Edit text** | Enter |
| Delete | Delete, Backspace, or **Delete** | **Delete** | Delete |
| Deselect | Escape, or click empty map | tap empty map | Escape |

- **Which pins.** Only `editable` pins are selectable (D3). Others keep the
  default cursor and let the press through to the map.
- **Hit-testing is the handle buttons.** While the Text tool or Edit mode
  is on, each visible `editable` pin has one handle whose button covers its
  label box and dot. A press on a pin is a press on its button, which the
  engine takes before either renderer or Edit mode sees it. No deck
  picking, and no pin hit-test code of our own.
- **A move** is one handle drag. During it the controller patches the pin
  layer's row on the per-frame channel, with no DOM write and no reconcile,
  as the edit overlay does (`edit-controller.ts:1130-1137`). In `end` it
  writes `position` once. `end` runs inside the drag's history gesture
  (`handle-controller.ts:849-858`), so that write is the drag's one undo
  step, and Escape drops it.
- **Arrow-key moves** are the engine's: each press is a whole gesture and
  one undo step (`handle-controller.ts:737-756`). A held key makes one step
  per press, because a closed gesture is pushed without the 500 ms
  coalescing (`history.ts:219-220`, `:403-408`).
- **The text dialog** is a new `promptOnMap` beside `askOnMap`
  (`src/map-dialog.ts`). It is a labelled `<textarea>`: Enter confirms,
  Shift+Enter adds a line, Escape cancels, focus is trapped and then
  returned. There is a length cap of 2,000 characters. It mounts in the
  renderer's container, so it is never part of the document, history or a
  reconcile. Unlike `askOnMap`, the textarea is in the focus trap, a
  backdrop click does not cancel, and touch events are stopped too (D5).
- **The selection ring is the button's focus outline**, which is DOM, so it
  is never in `snapshot()`, print or SVG. No third internal layer.
- **Deleting** removes the element, which is one undo step. Undo puts the
  same element back at its place (`history.ts`, the nodes op's `next`
  anchor).
- **Edit mode (D6 B).** The existing Edit tool also selects, moves and
  deletes `editable` pins. The Delete key routing in `om-map.ts:858-871`
  gains the pin case beside the feature case.

### Accessibility

deck's text is pixels, invisible to assistive technology. The controller
keeps a **visually hidden list of the map's pins** in the renderer's
container (outside the document and history: `excludeContainer` is the
mount, `om-map.ts:839-842`). It is labelled "Annotations on this map", and
each item's name is the pin's text, so a screen-reader user can read the
annotations with no tool on. With a tool on, the editable pins' handle
buttons, named with the pin's text, are the keyboard path in the table
above. Changes are announced through a polite live
region ("Pin added", "Pin moved", "Pin deleted"). The default colours, dark
`#1f2933` on a 92% white box, pass WCAG AA contrast for 13 px text.

## How pins use the handle engine (built in 0.16.0)

Re-read on 2026-12-14 against `src/handle-controller.ts` at `cd94a20`.
Annotations use **target-less** handles: a pin is an element, not a feature
of an editable layer. One handle per visible `editable` pin, in a group of
its own, only while the Text tool or Edit mode is on. `at` is a function
returning the pin's resolved `[lng, lat, z]` (D13), or null while the pin
is hidden by `visible-zoom-range`, which hides the handle.

| What pins need | The engine as built | What remains for pins |
|---|---|---|
| 1. A grab area covering the label box and dot; a press on an unselected pin selects it and drags it in one gesture | Handles are `<button>`s, square, at least 28 px, centred on the anchor (`handle-controller.ts:520-529`, `:615`). There is no client hit function. A drag-to-create `grab(event)` was removed. | **One small internal engine option**: a button box with a width, height and offset from the anchor, and no dot. The engine sets the size once at add (`:400`) and centres with `translate(-50%, -50%)` every frame (`:615`), so pins sizing the element from outside would depend on those internals. Internal only, not public API; about half a day with a test. With it, a press anywhere on a label is a press on its handle, so select-and-drag is one gesture. |
| 2. The point under the cursor on the drawn ground, terrain included | `"ground"` is the horizontal plane at the handle's height (syntax.md, "Drag handles"). No terrain: `map.elevationAt` and handles on terrain were not built. | The pin controller ignores `e.position` and finds the ground point from `e.pixel` itself: ray-march `viewport.unproject(pixel, { targetZ })` against the CPU ground cache (`groundAt`, `runtime-core.ts:704`), a few iterations. Internal, so no public `elevationAt` is needed. Text-tool placement uses the same function. On a flat map it is one unproject. `snap: false`, since a note should not jump to feature vertices. |
| 3. Preview without commit; one write at release; a still press is a click | `drag` may do anything; a press under 3 px is a click and calls nothing; `handle.element` takes `click` and `dblclick`. `end` runs inside the history gesture. | Preview on the per-frame channel in `drag`; write `position` in `end`. A click selects; a double-click opens the text dialog. |
| 4. Cancel | Escape and a pointer the browser cancels call `cancel`, and the gesture records nothing. | Drop the per-frame patch in `cancel`. |
| 5. Input discipline: no pan, touch, pointer capture, presses on widgets ignored | Built and tested on both renderers and on touch (`e2e/handles.spec.ts`). | Nothing. |
| 6. Double-click without zooming the map | `click` and `dblclick` on a handle are stopped (`handle-controller.ts:405`). `double-click-zoom="false"` exists for the author. | Nothing: a double-click on a pin never reaches the map. The runtime switch is not needed. |
| 7. Priority between clients | Edit mode's press handler ignores buttons, so a handle wins over Edit mode's own vertex and feature presses (drawing-0.16.md Part 4, "The drag"). | Nothing. Risk R11 is resolved by the buttons. |
| Keyboard focus and moves | A focused handle moves by arrow keys, 8 px or one `step`, Shift ×10, each press one undo step; its accessible name is `name`. | `name` is the pin's text. The focus outline is the visible focus ring and the selection ring. |

Still the pin controller's own work:

- the single-pointer **Move** alternative (select, **Move**, tap the
  destination);
- keyboard placement (a new pin at the map centre);
- Delete and Backspace routing beside Edit mode's (`om-map.ts:858-871`);
- the hidden list for reading pins with no tool on.

Not used: `target`, the `"up"` axis, `guide` (drawn on the canvas, so it
would appear in clean exports), `look.label`, `handles.commit` and
`handles.record`.

**The button-box option: ownership and conditions** (agreed with the
coordinating thread, 2026-12-14). The annotations work owns this change to
`src/handle-controller.ts`, on `feature/annotations`, when building starts.
- **Internal only.** It is not in the exported `HandleOptions` type, and not
  in the README, the skill, `llms.txt` or the syntax reference.
- **No behaviour change for existing handles.** `src/handles.test.ts` and
  `e2e/handles.spec.ts` pass without edits. A new test shows that the hit
  area covers the box, and that the anchor offset holds while the camera
  moves.
- **A small diff,** local to sizing (`styleItem`) and placement (`place`).
  Handle fixes may land on `main` meanwhile; on a collision, rebase onto
  `main`, never merge.

**Cost to watch, measured at Phase 3's exit.** The engine re-runs every
function `at` and moves every button after each drag frame of any handle.
With hundreds of editable pins and a tool on, that is hundreds of
`transform` writes per frame. Phase 3 is not done until it has a number:
frame time during a pin drag at 100 and at 500 editable pins, on Metal and
SwiftShader, recorded in this document. A judgement ("feels fine") does not
count.

**Measured 2026-12-14** (`e2e/gpu-annotations-drag-perf.spec.ts`, Text mode on, dragging one pin):

| Editable pins | Backend | JS per drag step | Frame interval during a mouse drag: median | p95 |
|---|---|---|---|---|
| 100 | Metal | 0.32 ms | 16.7 ms | 16.8 ms |
| 500 | Metal | 1.24 ms | 16.7 ms | 17.0 ms |
| 100 | SwiftShader | 0.29 ms | 16.7 ms | 17.4 ms |
| 500 | SwiftShader | 1.20 ms | 17.1 ms | 50.1 ms |

Turning Text mode on (one handle per editable pin, added in one batch since
the independent review): 2.5 / 6.9 ms on Metal and 2.3 / 9.7 ms on
SwiftShader at 100 / 500 pins.

16.7 ms is the display's own pace. On a real GPU a drag holds it at 500 pins.
On SwiftShader (software GL, as in CI and onlymap-remotion) one frame in
twenty takes about three at 500 pins: each drag frame rebuilds and re-lays out
every pin's text. If that matters, the dragged pin can be drawn in a layer of
its own during the drag.

## Implementation outline

| File | Change |
|---|---|
| `src/annotations.ts` (new, pure) | Parse and validate pin attributes; size units; `align` to anchor, baseline and offset; line breaking with an injected measurer; build the text, marker and selection IRs and the resolved list for `snapshotAnnotations`; fingerprints. |
| `src/annotation-controller.ts` (new) | One per map, like the edit controller. Watches `<om-pin>` children; the document and session pin bookkeeping; the font and ground readiness; hit-testing; Text tool; selection; handle client; dialog; hidden list; the `"annotations"` part (snapshot, restore, file wins, subscribe). |
| `src/elements/om-pin.ts` (new) | `defineElement("om-pin")`. Inert: no shadow root, nothing rendered. Typed in `HTMLElementTagNameMap`. |
| `src/elements/om-map.ts` | Create the controller at connect; register the part (`:634-655`); inject pin IRs after `layerIRs` (`:2489-2503`); the pin-only fast path in the observer (`:827-834`); key routing (`:858-871`). |
| `src/runtime-core.ts` | `pinsReady()` in the `whenSettled` predicate (`:2046-2068`); `serializeSvg` passes `project3` and the measured boxes (`:3879-3900`); a ground-aware unproject for the handle engine if it does not bring one. |
| `src/serialize/emit.ts` | `emitTextLayer`: background `<rect>`, `<tspan>` lines, `font-weight`, 3D positions, no declutter for pin IRs (D10). |
| `src/state.ts` | `RESTORE_ORDER` gains `"annotations"` (`:85`). |
| `src/map-dialog.ts` | `promptOnMap`. |
| `src/draw-controller.ts` | `draw-mode` routes `mode: "text"` before `validMode`, beside `"edit"` (`:721-749`). |
| `src/widgets/built-in.ts` | `DRAW_MODE_LABELS` and titles gain `text`; in Text mode the toolbar shows **Edit text** and **Delete**. |
| `src/actions.ts` | `add-annotation`. |
| `src/validation.ts` | The `<om-pin>` rules below. |
| `src/html-data.ts` | The `om-pin` element and its value lists; then `npm run gen:html-data` (also regenerates `onlymapjs.html-data.json`). |
| `src/programmatic.ts` | `setAnnotations` (D7). |
| `src/index.ts`, `src/testing.ts` | Export the types and `snapshotAnnotations`. |
| `src/terrain.ts`, `src/license.ts` | No change: the IR's explicit `terrain` and the internal-id rules already cover pins (`terrain.ts:629`, `license.ts:498-501`). |

### Validation (`src/validation.ts`)

Every entry is an error or warning with a fix, in the existing idiom:

- `<om-pin>` that is not a direct child of `<om-map>`: error (the
  `<om-state>` rule at `validation.ts:3273-3282` is the template).
- `position` missing, not JSON, wrong length, or out of range: error.
- `text` missing or empty: warning (only the dot draws).
- an unknown `align`, `marker` or `terrain` value: error listing the values.
- `size` that is not a positive length in px, pt or mm, or is outside
  6–72 px: error.
- an unparseable colour: error.
- two pins with the same `id`: error, since session matching needs unique ids.
- pins on `projection="globe"`: warning (D9).
- more than 1,000 pins: warning (D8), with "use a `TextLayer`" as the fix.
- `for`, `leader`: "not yet supported" (reserved for phase 2).
- any other unknown attribute: the usual typo warning.

### Docs (CLAUDE.md "Documentation sync")

1. **README.md:**
   - a feature row for `<om-pin>` beside `<om-overlay>`;
   - the Text mode in the draw widget paragraph;
   - `add-annotation` in the actions list;
   - the `"annotations"` part in the `state` bullet;
   - `snapshotAnnotations` and `setAnnotations` in the programmatic surface;
   - "pins on a globe" in "Not implemented yet".
2. **Skill and `llms.txt`:**
   - `SKILL.md`: a decision-table row, "overlay or pin";
   - `references/syntax.md`: the element, its attributes, the action and the mode;
   - `llms.txt` gets the same facts, because it is what downstream hosts vendor;
   - the frontmatter `description` gains "annotate a map with text pins".
3. **Architecture doc:** the traceability row, a design section marked
   IMPLEMENTED, and the dated changelog line.
4. **`docs/`:**
   - `docs/cartography.md`: pins on sheets, and the pixels-to-mm rule;
   - `docs/react.md`: `setAnnotations`;
   - `docs/external-stores.md`: if a `state:annotations` token ships.
5. **Generators:** `npm run gen:html-data`, and a new public example in
   `dev/build-public.ts` (see Testing), verified with `npm run test:public`.
6. **CHANGELOG and the version homes** at release.
7. **Downstream:**
   - remotion: the fixture and render proof;
   - native: the bridge event, protocol 1.6, the pin bump and the parity suite;
   - **nika-agent: none.** It is held at core 0.14.0 (CLAUDE.md, decided
     2026-12-10).

## Testing

Unit tests (vitest), each next to its module:

- `annotations.test.ts`:
  - attribute parsing, units (`9pt` → 12 px exactly), and the `align` table;
  - line breaking with a fake measurer;
  - IR props: `characterSet: "auto"`, `depthTest: false`, `terrain: "off"` with the row z from the ground cache (D13), `billboard`;
  - ids and fingerprints.
- **The additive guard.** For a document with pins, `getLayers()`,
  `snapshotIR()` and the `layers` token match the same document without pins.
  `OmMap.validate` reports nothing new for documents without pins.
- **History:** adding, moving, editing the text and deleting are one undo
  step each; held arrow keys merge; a restore is not an undo step. Assert
  against a real history, as `004604b` does for overrides.
- **The session part:** a round trip; **one test per row of the file-wins
  table**; the attribute allowlist; an unknown version; restore order; a
  snapshot benchmark at 500 pins.
- **Serializer:** golden SVG for a pin with a background, two lines, a
  `visible-zoom-range` that excludes the frame's zoom, a height on a flat ground function, and no declutter; plus an
  authored `TextLayer` with `background` (the D10 fix).
- **Validation:** every rule above, plus the generated html-data entry.

End-to-end tests (Playwright, the release tier `npm run test:e2e:release`,
with Firefox for the projected spec). Fixtures go in `e2e/fixtures/`:

| Spec | Fixture | Asserts |
|---|---|---|
| `annotations-render.spec.ts` | `pins.html` (standalone), `pins-basemap.html` | pixel probes at each pin's projected box, on both renderers |
| `annotations-terrain.spec.ts` | `pins-terrain.html` (the DEM fixture, pitch 60, bearing 30) | the pin sits at its CPU-projected ground position within 2 px; text upright |
| `annotations-outputs.spec.ts` | `pins.html` | `snapshot()` holds the pin and an `<om-overlay>` at the same point does not; the SVG has `<rect>`, `<text>` and two `<tspan>` at the projected position within 1 px |
| `annotations-cartograph.spec.ts` | `cartograph-pins.html` | 300 dpi export: the glyph height in mm matches `size`; SVG freeze holds the text; raster freeze holds the pixels |
| `annotations-edit.spec.ts` | `pins-edit.html` | add, drag (mouse and touch emulation), edit text, delete, undo and redo, on both renderers; the keyboard path; a `crs=` map in Firefox |
| `annotations-session.spec.ts` | `pins-session.html` | save, reload, pins back; change the file, the conflict is reported and the file wins; `storage="browser"` |
| `deterministic-frames.spec.ts` (extend) | `pins-webfont.html` | two captures under `data-om-recording` are byte-identical with a web font |

Downstream:

- **onlymap-remotion:** pins in the example story; the `render.yml` battery
  and `test:parity`.
- **onlymap-native:** a manifest-lane fixture with pins; an `annotationchange`
  protocol test; `npm run test:parity`.

Public example: `examples/features/widgets/annotate-a-site-plan.html`,
with authored pins, the Text tool and a pin on terrain. It is a playground:
it keeps no session, so a reload starts clean (the comment shows the one
line that keeps a reader's pins).

## Risks

| # | Risk | Status | Mitigation |
|---|---|---|---|
| R1 | Glyphs drawn before a web font loads keep the fallback for the layer's life, so video frames differ. | **Verified**: nothing in deck's text layer listens for font loads. | Await `document.fonts.load()` per font; `pinsReady()` gates `whenSettled`. |
| R2 | Non-ASCII text (é, 中, emoji) renders as blanks. | **Verified**: deck's default character set is ASCII 32–127 (`font-atlas-manager.js`, `getDefaultCharacterSet`). | `characterSet: "auto"` on the pin layer. deck keeps 3 atlases in its cache (`CACHE_LIMIT = 3`), so many fonts on one map rebuild atlases; measure. |
| R3 | Soft glyphs in high-dpi raster prints. | **Measured, not a problem** (Phase 0). At 600 dpi a 13 px label's glyphs are as sharp as with a 128 px atlas: edge share 0.21 against 0.20 on Metal, 0.21 against 0.19 on SwiftShader. | None. The 64 px atlas stays. |
| R4 | The CPU ground height (hit-tests, SVG) disagrees with the GPU height map on steep terrain. | **Measured** (Phase 0). The CPU height is exact. On a 35° slope the GPU draws a point within 1.6–2.1 px of the CPU position, depth off; on an extreme ridge field it is 1.3–9.9 px off, because the drawn ground mesh itself is off the surface by that much. | See "Phase 0 results": draw pins at the CPU height. |
| R5 | Dragging on terrain under pitch puts the pin off the cursor. | **Verified**: `core.unproject` is the z = 0 plane (`runtime-core.ts:1884`), and the engine's `"ground"` axis is the plane at the handle's height, with no terrain. | The pin controller's own ground point from `e.pixel` (handle engine table, item 2). e2e on the DEM fixture under pitch. |
| R6 | A drag on a `crs=` map lands in the wrong place. | **Measured, not a problem** (Phase 0). On EPSG:5070 a dragged vertex lands 0.00 px from the cursor in Chromium and 0.82 px in Firefox, the same as the Mercator control. | None. |
| R7 | A cartograph frame that fetches its map by `src=` never shows that map's reader pins. | **Verified** in code: the default session URL is built from the cartograph page's own URL (`src/session-io.ts:54-56`, `:78`), not the map's. | Document it: give `<om-state>` an explicit `src`. A frame-level fix is phase 2. |
| R8 | Reader pins are missing from remotion videos. | **Verified**: `prepareManifest` strips scripts, so the state extension never loads. | Deliberate; the host restores with `map.state.set`. Documented. |
| R9 | `depthTest: false` may not reach `TextLayer`'s background sublayer. | **Measured, not a problem** (Phase 0). Behind a 5 km wall the box and the glyphs both show with depth off (about 2,780 and 1,020 px) and both hide with depth on (0 and 0), on Metal and SwiftShader. | None. |
| R10 | Two quick drags of the same pin within 500 ms merge into one undo step. | **No longer applies** (2026-12-14): a drag is a history gesture, pushed without coalescing (`history.ts:219-220`, `:403-408`). | None. |
| R11 | The edit controller and the pin client both add capture listeners; registration order decides who gets a press. | **Resolved by the engine as built**: handles are buttons, and Edit mode ignores presses on buttons. | None. |
| R12 | Handle boxes from our measurement and deck's glyph layout differ at the margins. deck uses fixed ascent 0.9 and descent 0.3 (`font-atlas-manager.js`). | **Unverified.** | Use the same metrics in the builder; pad the button 3 px each side. |
| R13 | Draw-widget, validation and state-extension files were changing while this was designed. | **Done** (2026-12-14): `feature/annotations` is rebased onto the 0.16.0 release commit `cd94a20`. | Ask the coordinating thread for the base branch at build time. |
| R14 | Pins do not draw on the globe. | **Verified** (`layer-registry.ts:195`). | D9: a validation warning. |

## Phase 0 results (2026-12-13)

Measured on Metal and SwiftShader, before any pin code existed. They use plain
`TextLayer` and `ScatterplotLayer` layers with the props a pin would get.
Re-run with `npx playwright test e2e/gpu-annotations-phase0.spec.ts
--project=gpu-metal` (or `gpu-swiftshader`), and `npx playwright test
e2e/annotations-phase0-crs-drag.spec.ts --project=chromium --project=firefox`.
Set `PHASE0_OUT=<dir>` to save the crops and captures. The two backends
agreed to within 0.3 px on every number.

| # | Question | Result | Consequence |
|---|---|---|---|
| R6 | Does an Edit-mode drag land under the cursor on a `crs=` map? | Yes. EPSG:5070: 0.00 px in Chromium, 0.82 px in Firefox (integer mouse positions). The Mercator control gave the same. | No plane conversion is needed in the handle engine. No bug in shipped editing. |
| R4 | Does the CPU ground height agree with where the GPU draws? | The CPU height (`GroundCache.at`) equals the DEM exactly at every point. On a 35° slope, a point drawn with depth off sits 1.6–2.1 px from the CPU position; a draped point gives the same, so most of that is the measurement. With depth on it is about 4 px, because the slope hides part of the dot. On the extreme ridge field (2.8 km of relief over 4 km), depth off is 1.3–9.9 px, and the draped point is 3.5–15 px off: the drawn ground mesh itself is off the true surface there. | 2 px is a fair tolerance on real terrain. Because the GPU, not the CPU, is the one that drifts on extreme relief, the design is revised to draw pins at the CPU height (see below). |
| R9 | Does `depthTest: false` reach the background box? | Yes, both box and glyphs, through the per-frame channel. With depth on, a wall hides both completely, so the setup really occludes. | D11 needs no extra work. |
| R3 | Are glyphs soft in a 600 dpi capture? | No. The edge share (partly covered glyph pixels over all glyph pixels) falls 0.85 → 0.35 → 0.21 from 96 to 300 to 600 dpi, as a sharp render's does. A 128 px atlas gives 0.20. By eye, the two 600 dpi crops are the same. | No atlas change. |

**Proposed design change from R4: pins draw at the CPU height.** The earlier
design set `terrain: "offset"` and let deck's GPU height map lift each pin.
That height is up to 10 px away from the CPU height on extreme relief, so the
label on screen and the hit box (and the SVG position, which uses the CPU
height) would disagree there. Instead, the builder sets `terrain: "off"` and
gives each row `z = ground × exaggeration + h`, from the ground cache the
readiness gate already waits on. Screen, hit-test, SVG, print and video then
use one number. The cost is that on extreme relief a pin can float or sink
against the drawn mesh by the mesh's own error. On a 35° slope that is about
2 px. A pin whose ground tile has not loaded is not drawn until it has,
which the readiness gate covers.

**Decided 2026-12-13 (D13): pins draw at the CPU height.** Adam's condition
was that it must not burden the CPU. Measured on Metal: one full pass over
1,000 pins (the D8 warning threshold) takes 0.50 ms, and one lookup takes
0.4 µs, which is the per-frame cost of a drag. Nothing runs per camera frame,
because the height is fixed in world space. Lookups rerun only when a ground
tile arrives, a pin moves, or the exaggeration changes. Hit-testing needed
the same lookups in the earlier design. Consequences: the "Terrain and 3D"
section's `terrain: "offset"` becomes `terrain: "off"` with an absolute z,
`terrain="off"` on a pin means `h` above sea level, the implementation
outline's pin IRs carry z per row, and the e2e tolerance stays 2 px.

## Prior-art review (2026-12-13)

Two reviewers researched prior art independently, then agreed on one list:
Claude, and codex-sol (GPT-6.2 Sol). Sources were primary docs and source for
MapLibre GL JS, Mapbox GL JS, Mapbox GL Draw, Terra Draw, Leaflet,
Leaflet.draw and Geoman, OpenLayers, ArcGIS Maps SDK and Map Viewer, Google
Maps and My Maps, CesiumJS, QGIS, Felt, deck.gl, and Google Earth and KML.
Every code claim either reviewer relied on was checked against the tree.

### What prior art confirms

- **Notes as first-class objects saved with the map.** Felt saves
  freestanding annotations with the map, ArcGIS Map Viewer saves sketch
  layers in the web map, and QGIS keeps annotation layers in the project.
  `<om-pin>` plus the session file is the same model.
- **Fixed-size text for print.** QGIS's text annotations printed tiny until
  their sizes moved to millimetres (QGIS issues #18373, #20300). D4's
  px/pt/mm rule avoids that class of bug by construction. A reference scale
  (ArcGIS, QGIS) is the standard alternative and stays deferred.
- **Zoom visibility.** ArcGIS min/max scale and MapLibre minzoom/maxzoom
  are the same idea as `visible-zoom-range`.
- **Always on top.** Cesium's usual fix for labels sinking into terrain is
  `disableDepthTestDistance = ∞`, the same choice as D11.
- **Anchor separate from occlusion.** Cesium and KML separate ground-relative
  from absolute height, the `terrain` attribute's two modes.
- **Accessibility.** None of the products reviewed keep a semantic list of
  their canvas-drawn notes. The hidden pin list is ahead of them.

### Release conditions before release (agreed)

1. **Reserve the key in 0.16.0** (see D12). Done in `2a35445`.
2. **One bounded readiness gate for every capture.** It covers both public
   `snapshot()` APIs, `<om-map>` (`src/elements/om-map.ts:2154-2170`) and
   `MapController` (`src/programmatic.ts:1128`), in every format, PNG
   scaled or not and SVG. Neither waits on `whenSettled` today, and the
   default cartograph freeze calls the SVG path directly
   (`om-frame.ts:971`). The gate waits for fonts, line layout and ground
   heights, then renders the resolved layout before capturing. Heights:
   - Terrain sources resolve in source order, using `status()`, which tells
     "loading" from "missing" (`src/terrain-ground.ts:44-60`). `at()`
     returns null for both.
   - A pin over missing data draws at `h` above 0 m, with one diagnostic,
     and is never waited on.
   - A failed tile fetch wakes waiters too. Today a failure never calls
     the arrival callback (`terrain-ground.ts:76-78`), so a waiter would
     time out.
   - Samples are cached by position and terrain revision. Effective z is
     recomputed when `h` or the exaggeration changes. A later successful
     retry replaces a fallback height.
   - A font that fails to load falls back with one diagnostic.
3. **The dot and the label share one 3D anchor in SVG.** The point emitter
   projects 2D today (`src/serialize/emit.ts:159-175`). Both use the
   resolved anchor; the label then adds its pixel offset.
4. **Stable identity.** An `editable` authored pin needs a unique `id`
   (a validation error). Index matching is dropped (see Persistence).
5. **Accessible editing.**
   - A single-pointer alternative to dragging (WCAG 2.2, 2.5.7 Dragging
     Movements): select, **Move**, tap the destination.
   - Keyboard placement: a new pin at the map centre, then nudged with the
     arrow keys.
   - A visible focus ring on the selected pin.
   - Enter is ignored while `isComposing`, so IME users can type.
6. **Handle-engine checks**, re-read against the engine as built
   (2026-12-14):
   - Pins win overlapping presses: **settled by the design**. Handles are
     buttons, and Edit mode ignores buttons.
   - Placing and moving land under the pointer on pitched terrain: **the pin
     controller's job**, because the engine's `"ground"` axis has no terrain.
     An e2e on the DEM fixture is the release check.
   - The internal button-box option (handle engine table, item 1) lands
     with annotations, under the conditions in "How pins use the handle
     engine".

### Later (not in the first annotations release), ranked

| # | Gain | Seen in | Notes |
|---|---|---|---|
| 1 | GeoJSON export and import of pins | Felt (annotations are GeoJSON with `felt:` properties), ArcGIS feature collections, My Maps KML/KMZ | Text, id and style as properties. `h` and its vertical reference go in properties, since RFC 7946 z is ellipsoidal height. |
| 2 | Hide or show all pins: an action and a layer-switcher row | ArcGIS sketch layer, QGIS annotation layer, Felt groups | Each pin's own `visible` is kept. |
| 3 | Leaders: a geographic anchor with an adjustable label offset, and a stem for pins lifted by `h` | ArcGIS `LineCallout3D`, QGIS callouts, KML extrude | Phase 2; `leader` is reserved. |
| 4 | A halo text style | MapLibre `text-halo`, OpenLayers stroke, ArcGIS halo, Cesium outline | Needs `fontSettings.sdf: true` (deck warns otherwise, `multi-icon-layer.js:89`), which changes glyph rendering. Re-measure 600 dpi sharpness; SVG uses stroke and `paint-order`. |
| 5 | Collision with priority and an always-show override | MapLibre `symbol-sort-key`, OpenLayers `declutterMode: "obstacle"`, Google advanced markers, deck.gl CollisionFilter | Phase 3. Layout must match across screen, SVG and print. |
| 6 | An optional depth policy for spatially faithful 3D notes | Cesium, Mapbox marker occlusion | Only once flat exports have a defined behaviour for it. |

## Phasing

Sizes are for one engineer who knows the runtime, tests included. The
handle engine shipped in 0.16.0. Phase 3 is re-estimated for the engine as
built (2026-12-14): its buttons give hit-testing, touch, focus, arrow keys,
cancel and gesture history for free. The button-box option, the terrain
ground point and the Move alternative are added.

| Phase | Work | Size |
|---|---|---|
| 0 | Measure R3, R4, R6 and R9 on a real GPU (Metal and SwiftShader), and pin the numbers in this document. | 1 day |
| 1 | `<om-pin>`, the builder, both renderers, terrain offset, fonts and readiness gate, line breaking, validation, html-data, `snapshotAnnotations`, the additive guard tests. | 5–6 days |
| 2 | Outputs: the `emitTextLayer` work (D10), `project3`, cartograph live, frozen and print checks, the determinism test. | 3–4 days |
| 3 | Editing: Text mode, the internal button-box option, the terrain ground point, `promptOnMap`, the handle client, Edit-mode integration (D6 B), the Move alternative, keyboard placement, live region. Exit: drag frame time at 100 and 500 editable pins, on Metal and SwiftShader, recorded here. | 4.5–5.5 days |
| 4 | The `"annotations"` part: bookkeeping, file wins, restore order, conflict reporting, `storage="browser"` coverage. | 3 days |
| 5 | `setAnnotations` (D7), the native bridge event and protocol 1.6, the remotion fixture and render proof. | 3–4 days |
| 6 | Docs, the example, the e2e release tier, release and the downstream ritual. | 3 days |
| | **Total** | **22.5–26.5 working days, about 4.5–5 weeks** |

**This is longer than the 3–4 weeks you expected.** On 2026-12-13 Adam kept
both D6 B and D7 B, so the two biggest cuts listed earlier (−3 days for
deferring `setAnnotations`, −2 days for Edit mode ignoring pins) are off the
table. D4's per-pin `visible-zoom-range` adds about half a day to phase 1.
One cut remains, and it changes neither the markup nor the session format:

- Drop `max-width` wrapping and break lines only where the author or reader
  typed them: −1 day.

## Non-goals

- Arrows, leader lines, and notes attached to features, including `for=`
  and `leader=` (phase 2). The map-space arrow's element name is decided
  then.
- Automatic placement and collision between pins (phase 3).
- Pins on the globe (D9).
- Text sized in metres (D4).
- Rich content: links, images, markdown. That is what `<om-overlay>` is for.
- Pins in story steps (`show-annotation`). It is a small follow-up through
  the story's capture rules (`src/elements/om-story.ts:44-49`).
- Editing pins on the native descriptor lane (the bridge event above); `MapController` and React edit pins since the v0.16.11 candidate.
- A merge UI for session conflicts (reported; the file wins, as elsewhere).
- Telemetry for pins.
- nika-agent support while it is held at core 0.14.0.
