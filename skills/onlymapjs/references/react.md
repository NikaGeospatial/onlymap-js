# React adapter — `@nika-js/onlymap/react`

Real components over the same engine as the HTML manifest. React never renders `om-*` elements — components feed a typed programmatic front-end, so there is no DOM contention with the library's reconciler. React ≥ 18 (`npm install @nika-js/onlymap react react-dom`).

## Rules that INVERT the HTML-manifest rules

- Props are **camelCase deck.gl props** (`getFillColor`, `radiusMinPixels`), not kebab-case attributes.
- Accessors are **plain JS functions**: `getFillColor={d => d.mag > 6 ? [214,40,40] : [252,191,73]}`. Never use `$field` expressions or `scale()` strings here; never add a `js` attribute (there is none).
- Interactions are **event handlers + state**, not `<om-behavior>`. Toggle a layer by rendering `visible={false}`; filter by changing `filterRange`. The state-mutating actions (`toggle-layer`, `show-overlay`, `fade`, story actions) are not dispatched on this path — a console warning points back to props. The draw actions (`draw-mode`, `draw-commit`, `draw-delete`, `draw-clear`, `draw-save`) and `undo` / `redo` work: `controller.draw` answers them. Camera actions (`fly-to`, `zoom-to-feature`, `zoom-in`/`-out`), `pulse`, `populate`, and custom `OmMap.registerAction` handlers work via `emit`.
- Keep inline `data` references **stable across renders** (`useMemo`/`useState`) — data reactivity diffs by reference. deck.gl ignores accessor function identity; pass `updateTriggers={{ getFillColor: theme }}` when an accessor's *output* changes.
- Stories are HTML-manifest-only for now. Drawing has its own components: `<OmDraw>`, `<OmDrawToolbar>` and `useOmDraw()` (below); never render `<om-widget type="draw">` from JSX.

## Complete example

```tsx
import { useState } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap } from "@nika-js/onlymap/react";

function QuakeMap() {
  const [visible, setVisible] = useState(true);
  return (
    <OmMap center={[-119, 36]} zoom={5} basemap="maplibre" style={{ height: "100vh" }}>
      <OmLayer id="quakes" type="ScatterplotLayer" data="/quakes.csv" label="Earthquakes"
               visible={visible} pickable
               getPosition={(d) => [d.longitude, d.latitude]}
               getFillColor={(d) => (d.mag >= 6 ? [214, 40, 40] : [252, 191, 73])}
               radiusMinPixels={3}
               onClick={(sel) => console.log(sel.object)} />
      <OmWidget position="top-left"><StatsPanel onToggle={() => setVisible(!visible)} /></OmWidget>
      <OmOverlay anchorFrom="selection" layer="quakes">
        {(sel) => sel && <div className="card">M{sel.object.mag} — {sel.object.place}</div>}
      </OmOverlay>
    </OmMap>
  );
}

function StatsPanel({ onToggle }) {
  const ctx = useOmMap(["viewport", "data:quakes"]); // watch tokens re-render the component
  return (
    <div className="panel">
      {ctx.stats("quakes", "mag").count} quakes at z{ctx.viewport.zoom.toFixed(1)}
      <button onClick={onToggle}>Toggle</button>
      <button onClick={() => ctx.emit("fly-to", { center: [140, 38], zoom: 4, duration: 1200 })}>Japan</button>
    </div>
  );
}
```

## Component surface

- **`<OmMap>`** — `center`/`zoom`/`pitch`/`bearing` (initial; later changes move the camera, unchanged props never fight user panning), `minZoom`/`maxPitch` (camera limits on the controls; live), `maxBounds={[west, south, east, north]}` (the view centre cannot leave the box, by gesture or by `flyTo`/`setView`; compared by value so an inline array is fine; drop it or pass `null` to lift it), `syncCamera={otherController}` (two maps side by side that move together, both ways, every frame; this map opens on the other's camera; pass the other map's `MapController` held in STATE via a callback ref — `const [left, setLeft] = useState(null)`, `<OmMap ref={setLeft} />` — never a `useRef` object, which is still empty on first render; three or more maps or outside JSX: `const unsync = syncCameras(a, b, c)`, exported from `@nika-js/onlymap/react`), `swipePosition={0.5}` + `onSwipe={(position, origin) => …}` (the swipe-comparison divider, which appears once an `<OmLayer>` has `swipe="left"` or `"right"`: `swipePosition` is a fraction of the map's width from the left, applied when its VALUE changes so a reader's drag is not pulled back by a re-render; `onSwipe` fires on every move with `origin` `"user"` or `"programmatic"` — keep the position in state from it if you render from it; also `controller.setSwipePosition()` / `getSwipePosition()` / `watchSwipe(fn)`), `doubleClickZoom={false}` (stop double-click zoom while your own tool uses the gesture), `basemap`, `headless`, `widgetStyle` (layout-token sugar, the `widget-style` attribute's twin: `"gap:10 opacity:0.9"` → `--om-widget-*` custom properties), `widgetsHidden` (hide-all: hides authored managed widget wrappers without removal, so widget state survives; provider attribution and the license badge stay visible in their slots), `widgetsFold` (default true; map-width responsive side drawers, set false to opt out), `onReady`, `onViewStateChange`, `onRuntimeError`, `onMapPoint` (every click/hover map coordinate, empty map included — what a drawing tool of your own reads), `snap` + `snapTolerance` (the `snap` / `snap-tolerance` attributes' twins: `snap="vertex edge midpoint"` or an array; with it `onMapPoint` coordinates arrive snapped to the nearest corner/edge/midpoint of a `pickable` layer's feature — make the `<OmLayer>` that shows your own drawn features `pickable` and they snap to each other) and `onSnap` (`{ position, agent, layerId }` or `null` — draw your own snap marker). Give it a size via `style`/`className`. `ref` exposes the imperative `MapController` handle: `flyTo`, `setView`, `emit`, `getLayers`, `getSelection`, `injectPick`, `ready` (promise), `project`, `setSnap`/`getSnap`/`snapAt(pixel)`/`setSnapSuspended` (snapping from code; `snapAt` is a query for a pixel you already hold), `watchMapPoints`/`watchSnaps` (the live forms of `onMapPoint`/`onSnap`, for a tool mounted under the map), `suspend`/`resume` (release live fetch/poll/socket handles on app background, reacquire on foreground — native/WebView hosts; the layer repaints its last rows on resume while the first response is in flight).
- **`<OmLayer>`** — `id` + `type` (any registered deck.gl layer type) + deck props. `swipe="left"` / `swipe="right"` draws the layer on that side of the map's swipe divider only (a before/after comparison in one map; absent = both sides). `data`: stable inline reference or URL string (full Data Layer: CSV/Arrow/Shapefile/KML formats, `ws(s)://` streams via `source`/`streamKey`/`flush`, `refresh` polling). `dash`/`dashJustified` mirror the HTML path-style attributes. `label`/`color` feed `ctx.layers`; `filterField`/`filterRange` = GPU filter; `onClick`/`onHover` receive the flattened picked object (`onHover(null)` = pointer left). Conditional unmount/removal releases that layer's live-transport ownership; the final owner closes it.
- **Clustering on `<OmLayer>`** — `cluster` + `clusterRadius`/`clusterMaxZoom`/`clusterMinPoints`/`clusterProperties`/`clusterClick`/`clusterLabel` and the `getClusterRadius`/`getClusterFillColor`/`getClusterLineColor`/`getClusterLabel` expression props (camelCase twins of the HTML `cluster-*` attributes; `ScatterplotLayer`, `GeoJsonLayer` with Point features, `IconLayer`). Bubble picks reach `onClick` with `cluster: true`, `count` and the aggregates; `controller.clusterLeaves(layerId, clusterId)` returns the rows inside one. Clicking a bubble zooms to where it splits unless `clusterClick="none"`.
- **`<OmWidget>`** — positioning shell: `position` takes one of 8 managed slots (logical, RTL-aware: `top-start|top-center|top-end|center-start|center-end|bottom-start|bottom-center|bottom-end`; legacy corners `top-left` etc. alias) + arbitrary JSX. Same-slot widgets stack with flush edges and a shared gap; at map widths ≤640px they auto-fold into per-side drawers (`fold="never"` exempts an essential control); provider attribution joins `bottom-end` and the license badge joins `bottom-start` as in-flow members; `order={1}` sets deterministic in-slot ordering. `position="manual"` renders a plain block at the JSX site — note it sits inside OmMap's overflow-hidden box, so for UI OUTSIDE the map render your own element next to `<OmMap>` and drive the map via `useOmMap()`/the ref instead. (Automatic button-clustering of adjacent compact widgets, and collision-dim of slots under an open overlay, are HTML-lane only — in React, compose your own control group in JSX and dim via your own state.)
- **Time (one clock for several layers)** — `<OmMap time={t} onTimeChange={(time, timeline) => …}>` is the map's clock (an ISO date or datetime string, a Date, or epoch ms). A layer follows it when it says how it takes a time: `<OmLayer timeField="detected">` (rows at or before the time; `timeWindow="P7D"`, `timeUnit="ms"|"s"|"year"`), `<OmLayer type="COGLayer" scenes={[{ time, src }, …]}>` or `src="…{time}….tif" times="…"` (a dated COG series — the scene on screen stays until the next has loaded), `<OmLayer type="ZarrLayer" times="…" timeDimension="…">`, `{time}` tiles. A stepped layer shows its latest instant at or before the clock, nothing before its first; an `<OmLayer time="…">` of its own pins that layer. `<OmWidget>` cannot host the built-in time-slider, so React has **`<OmTimeSlider layers step duration loop title formatTime />`** (play/pause/scrub; put it in an `<OmWidget>`; `duration` in ms). If you pass `time`, it is controlled: update your state in `onTimeChange`, or leave `time` out and let the slider own the clock. Imperative: `controller.setTime(t)`, `setTime(t, { layers: ["a"] })`, `getTime()`, `getTimeline()`; `useOmMap(["time"]).timeline` for your own control (`timeStops`, `stopIndex`, `TimePlayer` are exported from `@nika-js/onlymap`). Never step a COG by changing `src` per render — it blanks while the file opens; use `scenes`.
- **`<OmOverlay>`** — geo-anchored HTML with managed projection/tracking/culling. `anchor={[lng, lat]}` or `anchorFrom="selection"` (+ `layer` to scope which picks move it, + `selectionType="click"|"hover"` to scope which pick TYPE — a click-opened popup wants `selectionType="click"`, else hovering any pickable feature drags and re-renders it; a click on empty space still dismisses); children may be `(selection) => JSX`; `anchorOffset` (default `bottom-center`); `interactive={false}` for hover-following tooltips.
- **`<OmDraw>` / `<OmDrawToolbar>` / `useOmDraw()`** — drawing. `<OmDraw features={features} onChange={setFeatures} />` binds the sketch to your state (GeoJSON Features: Point, LineString, Polygon; `onChange` fires on every draw, edit, delete and undo; a different `features` array replaces the sketch); other props `mode` + `onModeChange` (drive the tool yourself), `onSelect`, `fillColor`, `lineColor`, `show={false}` (then draw it yourself: `<OmLayer data="draw:sketch" …>`). `<OmDrawToolbar modes={["point","line","polygon","edit"]} position="top-start" exportFormats={["geojson","kml"]} />` is the ready-made toolbar (tools, Finish, Delete, Clear, Undo, Redo, exports; `labels`, `history={false}`). Tools: `point` = one per click; `line` / `polygon` = a vertex per click, finish with a double-click, double-tap, Enter or Finish, Escape discards; `edit` = click a shape, drag a round handle to move a vertex or the square one to move the shape, Delete removes it. Set `doubleClickZoom={false}` on `<OmMap>`. Drawing follows `<OmMap snap>` (other `pickable` layers and the sketch's own shapes). While a tool is active, layer `onClick`/`onHover` do not fire. `useOmDraw()` → `{ mode, features, pending, selected, canUndo, canRedo, setMode, finish, cancel, deleteLast, clear, select, deleteSelected, undo, redo, draw }` for your own toolbar (re-renders on those values, not on pointer moves). Outside React: `controller.draw` (`setMode`, `features`, `setFeatures`, `watch`, `export`, `encode`, `configure`). Not in React: reader-placed text pins, edits to `editable` layers, inserting a vertex on an edge.
- **`<OmHandle>`** — a handle on the map the reader drags (move a marker, resize a radius, lift a height). CONTROLLED like an input: `at={[lng, lat]}` (or `[lng, lat, height]`; `null` hides it) says where it sits, `onDrag={(e) => setAt([e.position[0], e.position[1]])}` moves your state, and the same state feeds your `<OmLayer>`. Also `axis` (`"ground"` | `"up"` | `[east, north, up]`), `step` (metres), `snap`, `look` (`shape`/`size`/`color`/`label`), `name` (accessible name), `guide`, `onStart`/`onEnd`/`onCancel`. Escape cancels: restore your state in `onCancel` from `e.startPosition` — the app owns the data, there is no library undo here. Keep `axis`/`step`/`name`/`look` (other than `label`) constant during a drag: changing them replaces the handle. Never build a drag from raw pointer events on the map; never use `target` or return a feature from a React handle (those are `<om-map>` only). Without JSX: `ref.current.handles.add({ at: () => pos, drag })`.
- **`useOmMap(watch?)`** — the same `ctx` contract HTML widget scripts get, typed: `layers`, `viewport`, `selection`, `emit`, `data()`, `dataInViewport()`, `stats()`. Watch tokens: `"viewport"`, `"selection"`, `"layers"`, `"time"`, `"data:<layerId>"`. Rides `useSyncExternalStore` (tearing-safe; `ctx` identity stable until a watched token fires).
- **`controller.getStore(token)`** — framework-free `{subscribe, getSnapshot}` per watch token (cached plain-data snapshots; viewport snapshots carry `origin: "user"|"programmatic"` for echo-free two-way binding). Use it to sync map state into Redux/MobX/Zustand/Jotai — recipes in docs/external-stores.md; never mirror row arrays into a store (use the `data:<id>` version stamp + `ctx.data()`).

## Testing (no browser, no GPU)

`<OmMap headless>` runs real projection math under jsdom/happy-dom:

```tsx
const ref = createRef<OmMapHandle>();
render(<OmMap ref={ref} headless><OmLayer id="pts" type="ScatterplotLayer" data={rows} getPosition={p} /></OmMap>);
await ref.current!.ready;
ref.current!.injectPick({ layerId: "pts", object: rows[0], index: 0, coordinate: [0, 0], pixel: [0, 0], type: "click" });
```

`injectPick` rides the same selection path as real GPU picks — `onClick`, `useOmMap(["selection"])`, and selection-anchored overlays all react. For browser e2e, expose the `ref` handle (e.g. on `window`) as the readiness/projection probe — a React page has no `<om-map>` element to await.
