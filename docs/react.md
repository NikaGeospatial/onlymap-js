# React

OnlyMapJS ships a first-party React adapter: **`@nika-js/onlymap/react`**. It gives you real components and a typed hook — no HTML strings, no `<om-*>` elements, no expression language:

```tsx
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap } from "@nika-js/onlymap/react";

function Quakes() {
  const [visible, setVisible] = useState(true);
  return (
    <OmMap center={[-119, 36]} zoom={5} basemap="maplibre">
      <OmLayer id="quakes" type="ScatterplotLayer" data={features} visible={visible} pickable
               getPosition={d => [d.lon, d.lat]}
               getFillColor={d => (d.mag >= 6 ? [214, 40, 40] : [252, 191, 73])}
               onClick={sel => console.log(sel.object)} />
      <OmWidget position="top-left"><StatsPanel /></OmWidget>
      <OmOverlay anchorFrom="selection" layer="quakes">
        {sel => sel && <QuakeCard feature={sel.object} />}
      </OmOverlay>
    </OmMap>
  );
}

function StatsPanel() {
  const { stats, viewport, emit } = useOmMap(["viewport", "data:quakes"]);
  return <div>{stats("quakes", "mag").count} quakes at z{viewport.zoom.toFixed(1)}</div>;
}
```

## How it works (and why it can't fight React)

The core is one IR-centered reconcile engine with two front-ends. The HTML manifest (`<om-map>` + MutationObserver) is one; the React adapter rides the other — a **programmatic front-end** that turns typed descriptors into the same layer IR with no DOM manifest in between. React components never render `om-*` elements, so React's virtual-DOM ownership and the library's MutationObserver never meet. `<OmMap>` renders a wrapper `div` and hands the renderer a dedicated leaf `div` React never puts children in.

The same architecture means the two authoring surfaces share every contract: layer semantics, the action payload contract (`emit`), and the `ctx` shape (`useOmMap()` returns exactly what an HTML widget script receives as `ctx` — typed).

## The React way vs. the HTML way

| Intent | HTML manifest | React |
|---|---|---|
| Accessors | `get-fill-color="scale($mag, …)"` | `getFillColor={d => …}` — plain functions, no trust step |
| Interactions | `<om-behavior on="click" …>` | `onClick={…}` on `<OmLayer>` |
| Toggle / filter a layer | `toggle-layer` / `filter-layer` actions | state → `visible` / `filterRange` props |
| Widgets | `<om-widget type="legend">` / `<script type="om/widget">` | `<OmWidget>` + your JSX + `useOmMap()` |
| Popups/tooltips | `<om-overlay>` + `show-overlay` | `<OmOverlay>` (projection, rAF tracking, culling managed) |
| Highlight a feature | `highlight-feature` action | `highlightedObjectIndex` prop (deck.gl-idiomatic) |
| Your own edit tools (drag handles) | `map.handles.add({ at, drag })` | `<OmHandle at={…} onDrag={…} />`, or `ref.current.handles` |
| Two maps that move together | `sync-camera="<id>"` on one of them | `<OmMap syncCamera={otherController} />`, or `syncCameras(a, b, …)` |
| A swipe between two layers in one map | `swipe="left"` / `swipe="right"` on two `<om-layer>`s | `<OmLayer swipe="left" />` + `<OmMap swipePosition={…} onSwipe={…} />` |
| Snapping for a drawing tool | `snap="vertex edge midpoint"` on `<om-map>` | `<OmMap snap="vertex edge midpoint" onMapPoint={…} onSnap={…} />`, or `controller.setSnap()` / `snapAt(pixel)` |
| Draw widget | `<om-widget type="draw">` | `<OmDrawToolbar />` with `<OmDraw />`, or `useOmDraw()` / `controller.draw` |
| Stories | `<om-story>` | HTML-manifest only for now |

Actions that mutate manifest attributes (`toggle-layer`, `show-overlay`, `fade`, story actions…) are deliberately **not dispatched** on the React path — you'll get a console warning pointing you at props/state instead. The draw actions (`draw-mode`, `draw-commit`, `draw-delete`, `draw-clear`, `draw-save`) and `undo` / `redo` do work: `controller.draw` answers them. Camera actions (`fly-to`, `zoom-in`/`-out`, `zoom-to-feature`), channel effects (`pulse`, `populate`), and your own `OmMap.registerAction` handlers all work.

## Component reference

### `<OmMap>`

| Prop | Notes |
|---|---|
| `center` `zoom` `pitch` `bearing` | Initial camera; later prop changes move the camera (instant). While they're unchanged, user panning is never fought. |
| `minZoom` `maxPitch` | Camera limits, the `min-zoom` and `max-pitch` attributes' twins: how far out the reader can zoom, and how far they can tilt (degrees). Applied to the controls, so a gesture past the limit is refused rather than snapped back. Changing or dropping the prop applies live. |
| `maxBounds` | `[west, south, east, north]` in degrees, the `max-bounds` attribute's twin: a box the view centre cannot leave. Gestures stop at the edge, and `flyTo`/`setView` aimed outside land on the nearest point inside. It limits the centre, not what is visible, so the reader still sees up to half a viewport past each edge and the zoom range is unchanged. Compared by value, so an inline array does not re-apply on every render; a new box applies at once, and dropping the prop (or `null`) lifts the limit. A value that is not a box is reported through `onRuntimeError` and ignored. |
| `syncCamera` | Another map's controller: keeps the two cameras in step, in both directions — the `sync-camera` attribute's twin, for two maps side by side. Moving either (a drag, a wheel zoom, `flyTo`) moves the other to the same centre, zoom, bearing and pitch on every frame of the gesture. This map takes the other's camera when the link is made, and each map keeps its own `minZoom` / `maxPitch` / `maxBounds`. Pass the controller held in state — see [Two maps side by side](#two-maps-side-by-side). `null` or absent: not linked. |
| `swipePosition` `onSwipe` | The swipe-comparison divider, the `swipe-position` attribute's and the `om-swipe-changed` event's twins. The divider appears once an `<OmLayer>` has `swipe="left"` or `swipe="right"`. `swipePosition` is a fraction of the map's width from the left, 0 to 1 (default 0.5); it is applied when its value changes, so a reader's drag is not pulled back by an unrelated re-render. `onSwipe(position, origin)` fires on every move, during a drag too; `origin` is `"user"` for a drag or a key on the divider and `"programmatic"` for the prop or `setSwipePosition`. See [Swipe comparison](#swipe-comparison). |
| `doubleClickZoom` | `false` stops a double-click (and double-tap) zooming the map, the `double-click-zoom` attribute's twin. Set it while your own tool uses the gesture, such as closing a shape being drawn. |
| `snap` `snapTolerance` | Snapping for points your own tool captures, the `snap` and `snap-tolerance` attributes' twins. `snap` is `"vertex edge midpoint"` or an array of those names; `snapTolerance` is in screen pixels (default 12). With it, `onMapPoint` reports the nearest corner, edge or edge midpoint of a `pickable` layer's feature instead of the raw pointer position. Compared by value, so an inline array is fine. See "Snapping for your own drawing tool" below. |
| `onMapPoint` `onSnap` | `onMapPoint(coordinate, kind)`: every click and hover's `[lng, lat]`, empty map included. `onSnap(snap)`: what the pointer is snapped to (`{ position, agent, layerId }`), or `null`. The latest function is always the one called, so inline arrows are fine. |
| `basemap` | Same contract as the attribute — a preset name (`"positron"`, `"dark-matter"`, `"osm"`, …), a style URL, or omit for standalone deck.gl. Changing the prop switches live (camera + layers survive); `basemapKey` supplies the MapTiler key. See [docs/basemaps.md](basemaps.md). |
| `headless` | `true` or `{ width, height }` — no renderer, real projection math (tests under jsdom/happy-dom). |
| `widgetStyle` / `widgetsHidden` | Layout-token sugar and hide-all. Hide-all preserves component state and hides authored managed widgets; provider attribution and the license badge remain visible. |
| `onReady` | Renderer up + first commit + no data URL still loading. |
| `onViewStateChange` | Every camera change, with the current `CameraState`. |
| `onRuntimeError` | deck.gl-level failures in the structured validation shape. |
| `ref` | The imperative handle — a `MapController`: `flyTo`, `setView`, `emit`, `getLayers`, `injectPick`, `ready` (a promise) and `isReady()`, `setMinZoom`/`setMaxPitch`/`setMaxBounds`/`setDoubleClickZoom`, `handles`, `suspend`/`resume`. |

`suspend()` releases the map's live fetch/poll/socket handles without discarding
its layers or camera — the app-background hook for a WebView or native shell.
`resume()` reacquires them and repaints the last rows straight away, so a
foregrounded map is never blank while the first response is in flight. Unmounting
`<OmMap>` releases everything permanently; unmounting a single `<OmLayer>`
releases just that layer's handle, and the transport stops once its last owner
lets go. See [live-data.md](live-data.md).

Give it a size (`style`/`className`) — it renders a `position: relative` div.

#### Two maps side by side

```tsx
import { useState } from "react";
import { OmMap, type MapController } from "@nika-js/onlymap/react";

function Compare() {
  const [before, setBefore] = useState<MapController | null>(null);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", height: "100vh" }}>
      <OmMap ref={setBefore} center={[103.82, 1.35]} zoom={12} basemap="positron">…</OmMap>
      <OmMap syncCamera={before} basemap="positron">…</OmMap>
    </div>
  );
}
```

The first map's controller is held in state through a callback ref (`ref={setBefore}`), so the second map re-renders when it exists. A `useRef` object would not work here: its `.current` is still empty when the second map first renders, and filling it does not re-render anything.

For three or more maps, or when the controllers are not in the same component, use the helper. It takes the controllers themselves and returns a function that removes the link:

```tsx
import { syncCameras } from "@nika-js/onlymap/react";

useEffect(() => {
  if (a && b && c) return syncCameras(a, b, c);
}, [a, b, c]);
```

The others take the first controller's camera when the link is made. Unmounting a map removes its links; the remaining maps stay linked. A map receiving a synced move reports it to `onViewStateChange` like any other camera change, and to the controller's `onViewChange` option with origin `"programmatic"`.

#### Swipe comparison

One map, two layers over the same place, and a divider the reader drags: the layer tagged `swipe="left"` draws left of it only, the one tagged `swipe="right"` right of it only. A layer with no `swipe`, and the basemap, show on both sides.

```tsx
import { useState } from "react";
import { OmMap, OmLayer } from "@nika-js/onlymap/react";

function BeforeAfter() {
  const [position, setPosition] = useState(0.5);
  return (
    <OmMap center={[-112.15, 36.18]} zoom={11} style={{ height: "100vh" }} swipePosition={position} onSwipe={(next) => setPosition(next)}>
      <OmLayer id="y2020" type="COGLayer" geotiff="./scene-2020.tif" swipe="left" />
      <OmLayer id="y2024" type="COGLayer" geotiff="./scene-2024.tif" swipe="right" />
    </OmMap>
  );
}
```

The divider appears by itself once a layer is tagged, in the middle unless `swipePosition` says otherwise. The reader drags it with a mouse or a finger, or moves it with the arrow keys once it has focus (Shift, PageUp and PageDown take larger steps; Home and End go to the ends). Dragging it never pans the map.

`swipePosition` and `onSwipe` are both optional. Without them the divider still works; with `onSwipe` you learn where it is (to label the two sides, say); with both, as above, the position lives in your state. The controller has the same thing as methods: `ref.current.setSwipePosition(0.3)`, `getSwipePosition()` and `watchSwipe(fn)`.

A move costs one redraw: no layer is rebuilt and no data is reloaded. Switching a layer between `"left"` and `"right"` is equally cheap; adding or removing `swipe` rebuilds that one layer.

The cut is a straight vertical line on screen at any pitch or bearing, with or without a basemap, and `onClick` / `onHover` do not fire for a layer where it is not drawn. It is not applied to `HeatmapLayer`, `HexagonLayer`, `GridLayer` or `ScreenGridLayer`, or to a layer draped on terrain (pass `terrain="offset"` or `terrain="off"`); those draw on both sides and a console warning says so.

To use a control of your own instead of the built-in divider, hide it with CSS (`[data-om-swipe] { display: none !important }`) and drive `swipePosition` from your control.

### `<OmLayer>`

`id` and `type` (any registered deck.gl layer type), plus:

- `data` — inline rows / GeoJSON / columnar **by stable reference** (memoize it — `data:<id>` reactivity diffs by reference), or a URL string. URLs get the full Data Layer: format detection (CSV, Arrow, Shapefile, KML…), `ws(s)://` streams (`source`, `streamKey`, `flush`), `refresh` polling.
- Any deck.gl prop in camelCase — accessors as plain functions. deck.gl ignores accessor *identity*, so pass `updateTriggers={{ getFillColor: theme }}` when an accessor's output changes.
- `label` / `color` — legend metadata (`ctx.layers`).
- `swipe` — `"left"` or `"right"`: draw this layer on that side of the map's swipe divider only. See [Swipe comparison](#swipe-comparison).
- `filterField` / `filterRange` (+ soft range, category) — GPU filtering, same wiring as the HTML attributes.
- `onClick` / `onHover` — picks on this layer, object already flattened/materialized. `onHover(null)` = pointer left.

### `<OmWidget>`

A positioning shell: one of the eight logical, RTL-aware managed slots (`top-start`, `top-center`, `top-end`, `center-start`, `center-end`, `bottom-start`, `bottom-center`, `bottom-end`), a legacy corner alias, or `manual`, plus your JSX. Same-slot widgets stack with flush edges and a shared gap. At map widths ≤640px, managed widgets move into accessible per-side drawers; set `fold="never"` on essential controls, `widgetsFold={false}` on `<OmMap>` to opt out, or customize `--om-widget-fold-breakpoint`. Provider attribution is an in-flow member of `bottom-end`; the license badge is an in-flow member of `bottom-start`, so required chrome and your JSX never cover each other. The shell re-enables pointer events over the map.

### Time: `<OmMap time>`, `<OmTimeSlider>`

One clock for several layers (full reference: [time.md](time.md)). `<OmWidget>` places your own JSX and cannot host the HTML `time-slider` widget, so React has its own pieces:

```tsx
import { OmMap, OmLayer, OmWidget, OmTimeSlider } from "@nika-js/onlymap/react";

const SCENES = [
  { time: "2024-04-01", src: "/scenes/a.tif" },
  { time: "2024-05-01", src: "/scenes/b.tif" },
];

<OmMap center={[10.3, 49.7]} zoom={9} onTimeChange={(time, timeline) => setLabel(time)}>
  <OmLayer id="ndvi" type="COGLayer" scenes={SCENES} />
  <OmLayer id="fires" type="ScatterplotLayer" data={fires} timeField="detected" getPosition={(d) => [d.lng, d.lat]} />
  <OmWidget position="bottom-start">
    <OmTimeSlider loop />
  </OmWidget>
</OmMap>
```

- `<OmMap time>` — the clock: an ISO 8601 date or datetime string, a `Date`, or epoch milliseconds. Applied when its value changes, as `swipePosition` is: the slider or `controller.setTime` can move the clock away from it, and a re-render with the same value does not pull it back, so keep it in state from `onTimeChange` if you render from it. Leave it out and `<OmTimeSlider>` or `controller.setTime` owns the clock.
- `<OmMap onTimeChange={(time, timeline) => …}>` — fires when the clock moves or a layer is given its own time, once the layers have been resolved against it. `time` is an ISO string or `null`.
- On `<OmLayer>`: `timeField` (+ `timeWindow`, `timeUnit`) for rows with a timestamp; `scenes={[{ time, src }]}` or `src` with `{time}` plus `times` for a COG series; `times` (+ `timeDimension`) for a Zarr cube; `time` to pin one layer.
- `<OmTimeSlider>` — play, pause and scrub. Props: `layers` (ids to move instead of the map's clock), `step` (an ISO duration, `"P1D"`), `duration` (milliseconds for one play-through), `loop`, `title`, `formatTime(time)`, `className`, `style`. It renders nothing until a layer is on the clock.
- `controller.setTime(time, { layers? })`, `controller.getTime()`, `controller.getTimeline()`.
- `useOmMap(["time"]).timeline` re-renders with the clock; `clockView`, `timeStops`, `stopIndex` and `TimePlayer` from `@nika-js/onlymap` are what the slider is built from (`clockView(timeline, ids, step)` returns its stops, the time it reads, where its thumb sits and the text beside it).

A stepped layer shows its latest instant at or before the clock and nothing before its first. When a COG series steps, the scene on screen stays until the next has loaded.

### `<OmOverlay>`

Anchored HTML at a projected coordinate, culled off-screen/behind-globe, tracked per frame outside React renders:

- `anchor={[lng, lat]}` — static, or `anchorFrom="selection"` (+ `layer="id"` to scope which picks move it).
- Children: static JSX, or `(selection) => JSX` to render the picked feature.
- `anchorOffset` — attachment point (default `bottom-center`).
- `interactive={false}` for hover-following tooltips (lets the pointer reach the canvas underneath).

### `useOmMap(watch?)`

Returns the typed `RuntimeContext`: `layers`, `viewport` (bounds/zoom/center/project), `selection`, `emit`, `data()`, `dataInViewport()`, `stats()`. The watch list re-renders the component when a token fires: `"viewport"`, `"selection"`, `"layers"`, `"time"`, `"data:<layerId>"`, `"state:<key>"`. No list = read-once.

**Sessions.** `controller.state` is the same object as an `<om-map>`'s `map.state`: `get()` returns the whole session (on this front-end, the camera and any parts you `register`), `set(session)` restores one, and `load(url?)` / `save({ mode? })` read and write it as a file through `OmMap.configureData` / `OmMap.configureSave` (`kind: "session"` requests). The `<om-state>` element and the document parts (`overrides`, `story`) are HTML-only — in React, your own state already owns layer visibility and filters.

**Exporting features.** `<OmDrawToolbar exportFormats={[…]}>` and `draw.export()` download the sketch. For features your own state holds: `OmMap.exportFeatures(features, "geojson", { name: "sketch" })` downloads it, and `OmMap.encodeFeatures(...)` returns `{ blob, filename }` for your own upload or save dialog (`OmMap` here is the object from `@nika-js/onlymap`, not the component). KML and Shapefile are optional drivers, registered once at startup: `import { kmlFormat, shapefileFormat } from "@nika-js/onlymap/export-formats"`, then `OmMap.registerExportFormat(kmlFormat)` and `OmMap.registerExportFormat(shapefileFormat)`. After that `"kml"` and `"shapefile"` work as the second argument. A Shapefile download is a ZIP with one layer per kind of geometry.

**Drag handles.** `<OmHandle>` puts a handle on the map that a reader drags: move a marker, resize a radius, lift a height. It is controlled, like an input: `at` says where it sits, `onDrag` says where it was dragged, and you move it by updating your own state. The same state usually feeds an `<OmLayer>`, so the shape follows the handle.

```tsx
const [centre, setCentre] = useState<[number, number]>([103.82, 1.35]);
const site = useMemo(() => [{ at: centre }], [centre]);

<OmMap center={[103.82, 1.35]} zoom={14}>
  <OmLayer id="site" type="ScatterplotLayer" data={site} getPosition={(d) => d.at} getRadius={400} />
  <OmHandle
    at={centre}
    name="Move the site"
    onDrag={(e) => setCentre([e.position[0], e.position[1]])}
    onCancel={(e) => setCentre([e.startPosition[0], e.startPosition[1]])}
  />
</OmMap>
```

- Props: `at` (`[lng, lat]` or `[lng, lat, height]`; `null` hides it), `axis` (`"ground"`, `"up"`, or a direction `[east, north, up]`), `step` (metres), `snap`, `look` (`shape`, `size`, `color`, `label`, `cursor`, `className`), `name` (its accessible name), `guide` (shapes drawn with it: a ring, a stem), `group`, and `onStart` / `onDrag` / `onEnd` / `onCancel`.
- The event carries `position` and `startPosition` (`[lng, lat, height]`), `delta` in metres, `value` (metres along the axis), `pixel`, `keys` and `snapped`.
- The map does not pan while a handle is dragged. Handles are real buttons: Tab reaches them and the arrow keys move them.
- **Escape cancels a drag** and calls `onCancel`. Put your state back there (the event's `startPosition` is where the drag began): the application owns the data, so the library cannot undo it for you.
- A `label` may change on every render (it usually shows the value being dragged). Changing `axis`, `step`, `snap`, `name`, `group` or the rest of `look` replaces the handle, which ends a drag in progress, so keep those constant during one.
- Without JSX, the `ref` has the same engine an `<om-map>` has: `ref.current.handles.add({ at: () => position, drag: (e) => … })`, with `clear()`, `refresh()` and `list()`.
- Not available on this front-end, because they belong to `<om-map>`'s editable layers and its undo history: `target`, returning a feature from `drag`, `handles.commit()` and `handles.record()`.

### Drawing: `<OmDraw>`, `<OmDrawToolbar>`, `useOmDraw()`

The tools the HTML draw widget has, as React components: points, lines and polygons drawn with clicks, Edit mode to reshape, move and delete them, undo and redo, and export.

```tsx
const [features, setFeatures] = useState<readonly DrawFeature[]>([]);

<OmMap snap="vertex edge midpoint" doubleClickZoom={false}>
  <OmDraw features={features} onChange={setFeatures} />
  <OmDrawToolbar exportFormats={["geojson"]} />
</OmMap>
```

- The library holds the sketch, one per map. `onChange` hands you the shapes as GeoJSON Features (`{ type, id, geometry, properties }`; Point, LineString or Polygon) whenever the reader draws, edits, deletes or undoes. Pass them back as `features`, or pass a different array to load a saved sketch. Without `features` you read the sketch from `onChange` or `useOmDraw()`.
- **Tools.** `"point"` places one per click. `"line"` and `"polygon"` add a vertex per click and finish on a double-click, a double-tap, Enter or the Finish button; Escape discards the shape being drawn. `"edit"`: click a shape to select it, drag a round handle to move a vertex or the square handle to move the whole shape, press Delete to remove it, Escape to deselect. Handles are buttons, so Tab and the arrow keys work. Set `doubleClickZoom={false}` so a closing double-click does not also zoom.
- While a tool is active, clicks belong to it: `<OmLayer onClick>` handlers and the selection do not fire.
- **Snapping.** With `snap` on `<OmMap>`, a new vertex and a dragged vertex land on nearby corners, edges and midpoints of `pickable` layers and of the sketch's own shapes. Hold Space to place one point without snapping.
- **Undo.** Each shape drawn, each drag, each delete and a Clear is one step (`undo()`, `redo()`, `canUndo`, `canRedo`). The history covers the sketch only; the rest of your state is yours.
- **`<OmDrawToolbar>`** props: `modes` (default `["point", "line", "polygon", "edit"]`), `position` (a widget slot, default `top-start`), `exportFormats` (`["geojson"]`, or with the optional drivers registered `["geojson", "kml", "shapefile"]`), `exportName`, `history` (`false` hides Undo and Redo), `labels` (replace any button's text), `className`, `style`.
- **`<OmDraw>`** props: `mode` and `onModeChange` (control the tool yourself instead of using the toolbar), `features`, `onChange`, `onSelect`, `fillColor`, `lineColor`, and `show={false}` to draw the shapes yourself with `<OmLayer data="draw:sketch" … />`.
- **`useOmDraw()`** returns the sketch as state (`mode`, `features`, `pending`, `selected`, `canUndo`, `canRedo`) and the controls (`setMode`, `finish`, `cancel`, `deleteLast`, `clear`, `select`, `deleteSelected`, `undo`, `redo`, and `draw` for the rest), for a toolbar of your own. It re-renders when those values change, not on pointer moves.
- Outside React the same thing is `controller.draw` (`draw.setMode("polygon")`, `draw.features`, `draw.setFeatures(list)`, `draw.watch(fn)`, `draw.export("kml")`). The `draw-mode`, `draw-commit`, `draw-cancel`, `draw-delete`, `draw-clear`, `draw-save`, `undo` and `redo` actions are answered by it, and the sketch is the `"draw"` part of `controller.state`.
- Not available in React: text pins placed by the reader (the HTML draw widget's Text mode), edits to an `editable` layer's loaded features, and inserting a vertex on an edge. A shape with more than 200 vertices gets the move handle only.

**Snapping for your own drawing tool.** `<OmDraw>` follows the map's `snap` on its own. An application that draws with a tool of its own instead reads clicks from `onMapPoint`, keeps the shapes in its own state and shows them in an `<OmLayer>`; `snap` makes the points it reads land exactly on existing geometry.

```tsx
const [points, setPoints] = useState<[number, number][]>([]);
const [marker, setMarker] = useState<SnapPoint | null>(null);

<OmMap
  snap="vertex edge midpoint"   // or ["vertex", "edge"]; omit for no snapping
  snapTolerance={12}             // screen pixels, default 12
  doubleClickZoom={false}
  onMapPoint={(coordinate, kind) => {
    if (kind === "click" && coordinate) setPoints((all) => [...all, coordinate]);
  }}
  onSnap={setMarker}             // { position, agent, layerId } or null
>
  <OmLayer id="parcels" type="GeoJsonLayer" data={parcels} pickable />
  <OmLayer id="drawn" type="GeoJsonLayer" data={toFeatures(points)} pickable />
  {marker && <OmOverlay anchor={marker.position}>Snapped: {marker.agent}</OmOverlay>}
</OmMap>
```

- `onMapPoint(coordinate, kind)` fires for every click and hover, on empty map too (`coordinate` is `null` off a globe). With `snap` set, the coordinate is the snapped one: a click within the tolerance of a corner reports that corner's exact coordinates.
- A layer is snapped to when it is `pickable`. Make the layer that shows your own shapes `pickable` and new points snap to the ones already drawn; `snap="off"` on a layer leaves it out.
- A corner beats an edge's midpoint, which beats the edge, when more than one is in reach.
- From code: `controller.setSnap("vertex edge", { tolerance: 16 })` and `setSnap(null)`, `getSnap()`, and `controller.snapAt([x, y])`, which answers for a screen pixel without firing `onSnap` (for a drag or a pointer handler of your own). `controller.watchMapPoints(fn)` and `watchSnaps(fn)` are the same streams for a component under the map (`useOmMap()`); each returns its unsubscribe.
- `<om-map>` lets the reader hold Space to place one point without snapping. The controller binds no keys: call `controller.setSnapSuspended(true)` and `(false)` from your own key handler.

**Text pins.** The `ref` is the `MapController`, so `ref.current.setAnnotations(list)` draws text pins: each entry is an `<om-pin>`'s attributes as a camelCase object (`{ position: [lng, lat], text: "Main gate", size: "9pt", background: "#fff", align: "center-left" }`). They look exactly as `<om-pin>` pins do, appear in `snapshot()` and the SVG export, stand on terrain and wait for web fonts. Display only: reading and editing pins with the Text tool is the HTML front-end's. Memoize the list (unchanged entries are not re-read).

Reads ride React's `useSyncExternalStore` over the controller's per-token stores, so they are concurrent-rendering-safe: two components watching the same token can never observe different values in one committed frame, and the returned `ctx` keeps a stable identity until a watched token actually fires (safe to use in dependency arrays). The same stores are public — `controller.getStore(token)` — for syncing map state into Redux, MobX, Zustand, or Jotai: see [external-stores.md](external-stores.md).

## Testing

The headless mode works under React exactly like the HTML harness (no WebGL, real projection):

```tsx
const ref = createRef<OmMapHandle>();
render(<OmMap ref={ref} headless><OmLayer id="pts" type="ScatterplotLayer" data={rows} getPosition={p} /></OmMap>);
await ref.current!.ready;
expect(ref.current!.getLayers()).toHaveLength(1);
ref.current!.injectPick({ layerId: "pts", object: rows[0], index: 0, coordinate: [0, 0], pixel: [0, 0], type: "click" });
```

`injectPick` rides the same selection path as real deck.gl picks — `onClick`, `useOmMap(["selection"])`, and `<OmOverlay anchorFrom="selection">` all react to it.

## Install

```bash
npm install @nika-js/onlymap react react-dom
```

React ≥ 18 is an optional peer dependency — it's only loaded if you import `@nika-js/onlymap/react`. The adapter is a few KB of glue; the core is shared with the HTML entry, so using both surfaces on one page costs one core.

## Not in the adapter (yet)

- **Stories** as React components (a `<Story>`/timeline hook is on the roadmap) — an HTML `<om-story>` needs the HTML front-end.
- **The draw widget** — HTML front-end only for now. The session-state contract it reports through is here already (`controller.state`, `onStateChange`, the `state:<key>` token), but no part is registered on this front-end until one exists for it.
- **Undo/redo** — manifest history is a DOM-front-end feature; in React your state (and its undo) belongs to the app. `ctx.history` reads `{ canUndo: false, canRedo: false }` here.
- Per-feature `trace` (it animates via runtime manifest elements) — whole-layer `trace` on a TripsLayer works.
- A `scale()` helper mirroring the expression language — use `d3-scale` or plain functions.
