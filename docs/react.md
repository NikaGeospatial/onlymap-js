# React

OnlyMapJS ships a first-party React adapter: **`@nika-js/onlymap/react`**. It gives you real components and a typed hook — no HTML strings, no `<om-*>` elements. Accessors are plain functions (the same expression strings as the HTML attributes are accepted too, for porting a map written in HTML):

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
| Draw order | the order of the `<om-layer>` elements, the first at the bottom | the order of the `<OmLayer>`s in JSX, the first at the bottom — also for one rendered conditionally later, or a reordered keyed list |
| Toggle / filter a layer | `toggle-layer` / `filter-layer` actions | state → `visible` / `filterRange` props |
| Built-in widgets | `<om-widget type="legend" interactive>` | `<OmWidget type="legend" interactive onToggleLayer={…} />` — the same widget; what it changes comes back as a callback |
| Basemap picker (open it from a button, embed its grid) | `data-emit="open-basemap-picker"`, `map.emit(…)`, `om-basemap-picker-open` / `-close` events; `OmMap.mountBasemapGallery(el, map)` or `<om-widget type="basemap-switcher" look="grid">` | `useBasemapPicker()` → `{ open, close, toggle, isOpen, basemap, setBasemap, options }`, `controller.openBasemapPicker()`, `<OmWidget onOpenChange>`; `<OmBasemapGallery />` |
| Your own widgets | `<script type="om/widget">` | `<OmWidget>` + your JSX + `useOmMap()` |
| A nonce for a strict Content-Security-Policy | `OmMap.configureCsp({ nonce })` | `configureCsp({ nonce })` from `@nika-js/onlymap/react`, once in client code before the first `<OmMap>` renders |
| License key and its status | `license-key` on `<om-map>` or `OmMap.configureLicense(key)`; `OmMap.getLicenseStatus()`, `OmMap.subscribeLicense(fn)`, the `om-license-changed` event | `configureLicense(key)` once at start-up (no `licenseKey` prop: the license belongs to the page); `useOmLicense()` → `{ key, reason, exempt, plan, limited, keyId, expiresAt, expiresSoon }`, re-rendering when it changes |
| Popups/tooltips | `<om-overlay>` + `show-overlay` | `<OmOverlay>` (projection, rAF tracking, culling managed) |
| Highlight a feature | `highlight-feature` action | `highlightedObjectIndex` prop (deck.gl-idiomatic) |
| Your own edit tools (drag handles) | `map.handles.add({ at, drag })` | `<OmHandle at={…} onDrag={…} />`, or `ref.current.handles` |
| Two maps that move together | `sync-camera="<id>"` on one of them | `<OmMap syncCamera={otherController} />`, or `syncCameras(a, b, …)` |
| A swipe between two layers in one map | `swipe="left"` / `swipe="right"` on two `<om-layer>`s | `<OmLayer swipe="left" />` + `<OmMap swipePosition={…} onSwipe={…} />` |
| Imagery cut to a rectangle | `clip-bounds="[west, south, east, north]"` on an imagery `<om-layer>` | `<OmLayer clipBounds={[west, south, east, north]} />` |
| Snapping for a drawing tool | `snap="vertex edge midpoint"` on `<om-map>` | `<OmMap snap="vertex edge midpoint" onMapPoint={…} onSnap={…} />`, or `controller.setSnap()` / `snapAt(pixel)` |
| Draw widget | `<om-widget type="draw">` | `<OmDrawToolbar />` with `<OmDraw />`, or `useOmDraw()` / `controller.draw`. Both toolbars show and lock corner angles, and both toolbars' Edit reshapes, moves and deletes the drawn shapes (on a map with `editable` layers, those layers' features instead). |
| Text pins | `<om-pin>` children; the reader's edits change the document (one undo step each) | `<OmPin>` children, controlled: the reader's edits come back through `onChange` / `onDelete` / `<OmMap onPinAdd>` and your state draws them |
| Placing pins (Text tool) | `<om-widget type="draw" modes="… text">` | `<OmDrawToolbar modes={[…, "text"]} />`, or `controller.draw.setMode("text")` |
| Edit a layer's loaded features | `<om-layer editable id-field="…">` + the draw widget's Edit and Save | `<OmLayer editable idField="…" onEdit={(next) => setFeatures(next)} />` + `useOmEdit()` (your own Edit / Undo / Save buttons), or `controller.edit` |
| Save edited layers | the draw widget's Save, `map.saveEdits()` | `useOmEdit().saveEdits()` / `controller.saveEdits()` — or, with `onEdit`, your own state is the edited data |
| Measure widget (distance, area, volume, profile) | `<om-widget type="measure">` + the `om-measure` event | `<OmMeasureToolbar onMeasure={…} />`, `<OmMeasure mode units onMeasure />`, or `useOmMeasure()` / `controller.measure` |
| Stories | `<om-story>` + `<om-step>`s, `<om-widget type="player">` | `<OmStory story={{ id, steps: [...] }} />` + `useOmStory()` + `<OmStoryPlayer />`, or `controller.story(descriptor)` — a step is an `<om-step>`'s attributes as a camelCase object |
| Print layouts | `<om-cartograph>` with an inline `<om-map>` in each `<om-frame>` | `<OmCartograph>` with an `<OmMap>` in each `<OmFrame>` (`@nika-js/onlymap/react/cartograph`) |

Actions that mutate manifest attributes (`toggle-layer`, `show-overlay`, `fade`, `set-crs`…), are deliberately **not dispatched** on the React path: each logs a console warning that names what to do instead, usually a prop. The draw actions (`draw-mode`, `draw-commit`, `draw-delete`, `draw-clear`, `draw-save`) and `undo` / `redo` work: `controller.draw` answers them, and on a map with an `editable` layer `draw-mode` `{ mode: "edit" }`, `draw-delete` and `save-edits` mean what they mean on `<om-map>` — Edit mode for the editable layers, delete the selected feature, save the edits (`controller.edit`, `controller.saveEdits()`); `undo` / `redo` walk the one history the sketch and the edits share. `add-annotation` works too: the new pin reaches `<OmMap onPinAdd>` (`onAnnotationChange` on a bare `MapController`). The measure actions (`measure-mode`, `measure-clear`, `measure-units`, `measure-config`, `measure-flat-target-plane`) work too: `controller.measure` answers them. `save-session` saves through `controller.state`, `reload-layer` calls `controller.reloadLayer()`, `set-time` and `load-more` work, `story-play` / `story-pause` / `story-seek` / `warm-tiles` reach the controller's stories (`controller.story()`), as do camera actions (`fly-to`, `zoom-in`/`-out`, `zoom-to-feature`), `pulse`, `trace` (a whole layer, or one feature drawn on with its outline, as on `<om-map>`) and your own `OmMap.registerAction` handlers.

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
| `onViewChange` | The camera came to rest or was moved by code: `(view, origin)`, `origin` `"user"` or `"programmatic"`. The `om-view-changed` event's twin; unlike `onViewStateChange` it does not fire on every frame of a gesture. |
| `onStateChange` `onTilesetLoad` `onLayerError` `onRouteResolved` `onGeoreference` | The `om-state-changed`, `om-tileset-load`, `om-layer-error`, `om-route-resolved` and `om-georeference` events' twins, with the same details. |
| `terrain` | The `terrain` / `terrain-*` attributes' and `<om-terrain>` children's twin: a preset or DEM URL (`"mapterrain"`), or `{ source, decoder, exaggeration, tint, sources: [{ id, src, extent, minZoom, … }] }` — the `terrain-*` names without the prefix, camelCased. Resolved by the same parser as the attributes. Compared by value; omit it for no terrain. `ref.current.setTerrain(…)` takes the same. |
| `lighting` | The `lighting` / `lighting-*` attributes' twin: `{ preset, ambient, sun, sunAzimuth, sunElevation, camera, sunDate }`. Compared by value. |
| `effects` | The `<om-effect>` children's twin: `[{ preset: "night" }]`, `[{ preset: "riso", "grain-amount": 0.4 }, { op: "vignette", amount: 0.6 }]` (overrides keep their `"<op>-<param>"` names), or `{ module, uniforms }`. Compared by value. `ref.current.setEffectChain(…)` takes the same and `getEffectChain()` reads it back (a story's `set-effect` step replaces only the preset entry); `setEffects()` takes raw deck.gl Effects. |
| `clipBox` `clipBoxEditing` `onClipBoxChange` | The 3D clip box, the `clip-box-min` / `clip-box-max` / `clip-box-invert` / `clip-box-highlight` attributes' twin: `{ min: [lng, lat, elevation], max: […], invert?, highlight? }` cuts every layer to what is inside (a layer opts out with `clip="off"`). `clipBoxEditing` shows its six face handles; a drag applies at once and calls `onClipBoxChange(box)` — keep the box in your state. Compared by value. `ref.current.setClipBox` / `getClipBox` / `setClipBoxEditing` / `watchClipBox`, and the `set-clip-box` / `clip-box-edit` actions, do the same. |
| `cameraTarget` `cameraClearance` `seaSurface` | The `camera-target`, `camera-clearance` and `sea-surface` attributes' twins: orbit the ground instead of sea level, the least height above the ground in metres, and a water surface colour over terrain below sea level. Live. |
| `opacityCurve` | `"linear"` or `"perceptual"` (default), the `opacity-curve` attribute's twin: how every layer's `opacity` is drawn. deck.gl draws opacity on a curve, so `<OmLayer opacity={0.5}>` shows the layer at about 73%; with `opacityCurve="linear"` 0.5 is an equal mix of the layer and what is under it, the way CSS and OpenLayers blend. For every layer of the map (images, raster tiles, COG and Zarr rasters, vector layers, 3D models) and for opacity that a story step or your own animation moves. Live, without reloading anything; omit it and the map draws as every earlier release did. The `opacity` you pass stays what `getLayers()` reports, so drop any `opacity ** 2.2` of your own when you turn it on. Also `controller.setOpacityCurve()` / `getOpacityCurve()`. |
| `onPinAdd` | `(pin, change)`: the reader placed a text pin (Text mode, Add here, `emit("add-annotation")`, or an undo bringing a deleted one back). Add it to your pins state; see [`<OmPin>`](#text-pins-ompin). |
| `validate` `onValidation` | Live validation, the `validate` attribute's twin: `true` shows the same error panel `<om-map validate>` shows (a badge that opens the problems, each with its fix); `"silent"` only reports. Your `<OmLayer>` props are checked as `OmMap.validate` checks a manifest — `OmMap.validateDescriptors(descriptors)` runs the same validator on them — and merged with what the map reported while running; each run reaches `onValidation({ valid, errors, warnings })`. `ref.current.validate()` returns the report on demand. A function accessor is not checked (it is what draws); an expression string is, and one that does not compile is reported and left out, as on `<om-layer>`. |
| `mapId` `telemetry` | The `map-id` and `telemetry` attributes' twins. A React map sends the same anonymous map-ready usage beacon an `<om-map>` sends (marked `frontend: "react"`; a headless map never does); `telemetry="off"` stops it for this map, `OmMap.configureTelemetry({ disabled: true })` everywhere. What it contains: docs/telemetry.md. |
| `hoverPick` `pickCursor` `widgetsDim` | The `hover-pick`, `pick-cursor` and `widgets-dim` attributes' twins: hover-pick cadence (`"rest"` default, `"continuous"`, `"off"`, or a throttle in ms), the cursor over a pickable feature (default `"pointer"`), and `"off"` to stop a widget slot dimming while an open `<OmOverlay>` covers it. Live. |
| `referenceScale` | The `reference-scale` attribute's twin: the scale millimetre-authored geometry transforms resolve against, `"1:50000"` or `50` (ground metres per paper millimetre). Read when the map mounts. |
| `ref` | The imperative handle — a `MapController`: `flyTo`, `setView`, `emit`, `getLayers`, `injectPick`, `injectMapPoint`, `injectDragPick`, `getDiagnostics()`, `renderInfo()` (how the map draws right now: the renderer and each layer's path — Mercator, GPU or CPU on a projected map — as on `<om-map>`), `getBasemap()` (what the map draws as its basemap, a story step's included), `watchState`, `exportRegion3D`, `inspectTerrain()` (the terrain tiles' steps and no-data heights, as on `<om-map>`), `validate()`, `reloadLayer`, `attributions()`, `ready` (a promise) and `isReady()`, `setMinZoom`/`setMaxPitch`/`setMaxBounds`/`setDoubleClickZoom`, `handles`, `suspend`/`resume`. |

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
- `clipBounds` — `[west, south, east, north]` in degrees, the `clip-bounds` attribute's twin, on the imagery types (`TileLayer`, `BitmapLayer`, `ImageOverlay`, `COGLayer`, `ZarrLayer`): the layer is drawn inside that rectangle only, and `onClick` / `onHover` do not fire for it outside. A `TileLayer` with no `extent` prop of its own also requests no tile wholly outside it. West greater than east is a rectangle across the antimeridian. The cut follows the map when tilted or rotated, with or without a basemap, on a globe and on terrain, and works with `swipe` and `opacity`. Keep the rectangle in state and change it freely: on a `TileLayer` setting, changing or dropping the prop reloads no tile (on the other types a change reloads nothing; setting or dropping it rebuilds that layer once). A rectangle only, not a polygon; not applied on a projected map (`crs`), where a console warning says so. `validateDescriptors()` reports a value that is not a rectangle.

  ```tsx
  <OmLayer id="ortho" type="TileLayer" data="https://tiles.example.org/ortho/{z}/{x}/{y}.png" clipBounds={[103.6, 1.2, 104.1, 1.5]} />
  ```
- `maxFeatures`, `transforms`, `anchor` — the `max-features` attribute, the `<om-transform>` children (in order) and `anchor="surface"`.
- `highlightedId` — highlight the row with this feature id, the `highlighted-id` attribute's twin (what `highlight-feature` sets); `highlightedObjectIndex` is the index form.
- Where deck names a prop differently from the attribute, either name works: COGLayer `src` or `geotiff`, `min`/`max` or `rescaleMin`/`rescaleMax`, `nodata` or `nodataOverride`, `maxCacheBytes` or `maxCacheByteSize`; ImageOverlay `depthTest`; Tile3DLayer `tileset` or `data` (the root URL goes to deck unfetched), `maximumScreenSpaceError`. Deck's name wins if both are given.
- `filterField` / `filterRange` (+ soft range, category) — GPU filtering, same wiring as the HTML attributes.
- `onClick` / `onHover` — picks on this layer, object already flattened/materialized. `onHover(null)` = pointer left.
- `onDrag` — continuous picks on this layer while the pointer drags across it (`<om-behavior on="drag">`); the selection does not change.
- `color` — the layer's colour: fills it (`getFillColor`, or `getColor` on line and icon types) unless you set that accessor, and is its legend swatch, as on `<om-layer>`; `radius` likewise sizes a ScatterplotLayer.

### `<OmWidget>`

With a `type`, a built-in widget (next section). Without one, a positioning shell: one of the eight logical, RTL-aware managed slots (`top-start`, `top-center`, `top-end`, `center-start`, `center-end`, `bottom-start`, `bottom-center`, `bottom-end`), a legacy corner alias, or `manual`, plus your JSX. Same-slot widgets stack with flush edges and a shared gap. At map widths ≤640px, managed widgets move into accessible per-side drawers; set `fold="never"` on essential controls, `widgetsFold={false}` on `<OmMap>` to opt out, or customize `--om-widget-fold-breakpoint`. Provider attribution is an in-flow member of `bottom-end`; the license badge is an in-flow member of `bottom-start`, so required chrome and your JSX never cover each other. The shell re-enables pointer events over the map.

### Built-in widgets: `<OmWidget type="…">`

The widgets `<om-widget type="…">` offers, in React: give `<OmWidget>` a `type` and it renders that widget — the same implementation, so the same DOM, look and theming (`--om-widget-*`) as the HTML page. Its attributes are props, camelCase (`dateStyle`, `seriesField`) or in their HTML spelling (`date-style="date"`); `true` is a bare attribute, a list is space-separated. Placement is the shell's: slots, `order`, `fold`, hide-all, and the button clustering `<om-map>` does (adjacent `zoom-controls`, `undo-redo` and `widgets-toggle` in one slot share one control group; `cluster={false}` opts one out). `attribution` and `widgets-toggle` stay visible under `widgetsHidden`.

```tsx
const [visible, setVisible] = useState({ quakes: true, faults: true });
const [basemap, setBasemap] = useState("positron");

<OmMap basemap={basemap}>
  <OmLayer id="quakes" type="ScatterplotLayer" data={quakes} label="Quakes" color="#e74c3c" visible={visible.quakes} />
  <OmLayer id="faults" type="GeoJsonLayer" data={faults} label="Faults" visible={visible.faults} />
  <OmWidget type="legend" title="Layers" interactive position="top-start"
            onToggleLayer={(id, next) => setVisible((v) => ({ ...v, [id]: next }))} />
  <OmWidget type="zoom-controls" position="top-end" />
  <OmWidget type="basemap-switcher" options={["positron", "dark-matter"]} position="top-end" onBasemapChange={setBasemap} />
  <OmWidget type="scale-bar" units="imperial" position="bottom-start" />
</OmMap>
```

**What a widget changes is your state.** On `<om-map>` the interactive legend writes `visible="false"` onto the `<om-layer>`; a React map has no such element — the layer's visibility is your prop. So the actions that edit the document come back to you, each as a typed callback handed the next value to render:

| Widget | Callback | Render it with |
|---|---|---|
| `legend` (`interactive`), `layer-switcher` | `onToggleLayer(layerId, visible)` | `<OmLayer visible>` |
| `filter`, `time-slider` (with `layer` + `field`) | `onFilterChange(layerId, { field, range?, categories? })` | `<OmLayer filterRange>` / `filterCategories` |
| `basemap-switcher` (the picture picker; `options`, `basemaps`, `look`, `title` props; `onOpenChange(open)` hears its popover) | `onBasemapChange(basemap)` | `<OmMap basemap>` |
| `lighting` | `onLightingChange(lighting \| null)` — merged as `set-lighting` merges attributes | `<OmMap lighting>` |
| `effects` | `onEffectsChange(effects)` — the one preset entry swapped, the rest of the chain kept | `<OmMap effects>` |
| `widgets-toggle` | `onWidgetsHiddenChange(hidden)` | `<OmMap widgetsHidden>` |

`onAction(event, payload)` hears every action a widget emits (the `data-emit` / `ctx.emit` name and payload), before anything else. A state action with neither its callback nor `onAction` logs one console warning naming the prop to add, and changes nothing. The other actions the map performs itself, as `controller.emit` does: `zoom-in`/`zoom-out`, `undo`/`redo` (on the sketch, which `ctx.history` reports), `set-time`, camera actions, your registered actions.

Each widget reads the map's current state as on `<om-map>`: layers, legends and visibility from your `<OmLayer>`s, the basemap, lighting and effects from `<OmMap>`'s props (it re-renders when they change), the selection, the viewport, the clock.

- **Widgets that come with a child element in HTML:** `vega-lite` takes its spec as `spec={{ mark: "bar", … }}` (the `<script type="application/json">`); `dynamic-chart` takes `spec` and plots `data={series}` on every change (or listens for `on="<event>"` dispatched on the `<OmMap>` element, reading `detail[seriesField]`). Vega loads from its CDN on first use, as in HTML.
- **`feature-inspector`** shows `selection.properties` — what a `pick-features` 3D-tiles layer (a BIM model, CityJSON, photogrammetry) resolves on pick; on other layers it keeps its placeholder, as in HTML.
- **`time-slider`** works through `type`, all three modes; `<OmTimeSlider>` below is the React-native clock control.
- **Your own registered widgets** (`registerWidget("my-panel", impl)`) render through `<OmWidget type="my-panel">` too, as long as they read `ctx` and their own attributes — `host.closest("om-map")` reaches a stand-in that answers `basemap`, `lighting*`, `widgets-hidden` and `:scope > om-effect[preset]`, not a live `<om-map>`.
- `clip-box` shows `<OmMap clipBox>` and reports through `onClipBoxChange(box | null)` (Clear is `null`) and `onClipBoxEditingChange(editing)` — feed them to `clipBox` / `clipBoxEditing`.
- **The BIM panels** `ifc-browser` / `ifc-legend`, `ifc-loader` and `ifc-clash` work through `<OmWidget type>` too. They read and write `<om-layer>` elements (isolate, hide and ghost are attributes; a loaded model is new elements), so on a React map they run on the controller's layer stage — stand-ins of your `<OmLayer>`s, the same stage a story's steps write to: what they change is laid over your props (your state is never written), and a model the loader adds is drawn after your layers. `feature-inspector` / `ifc-inspector` work as they are.
- **Not available through `type`** (a console warning names the route): `draw` (use `<OmDrawToolbar>`), `measure` (use `<OmMeasureToolbar>`), `player` (use `<OmStoryPlayer>`).

### The basemap picker: `<OmWidget type="basemap-switcher">`, `useBasemapPicker()`, `<OmBasemapGallery>`

`<OmWidget type="basemap-switcher">` is the same picture picker `<om-widget type="basemap-switcher">` is — a square showing the basemap in use that opens a gallery (a bottom sheet on a narrow map) — with `options`, `basemaps` (an array of `{ value, label?, thumbnail?, tiles?, needsKey? }`), `look` (`gallery` default, `grid`, `list`), `title`, `position` and the usual layout props. A pick comes back as `onBasemapChange(basemap)`; `onOpenChange(open)` hears the popover open and close. See [docs/basemaps.md](basemaps.md) for the look, the pictures and the keyboard.

Open it from your own UI, and read and set the basemap, with the hook:

```tsx
function BasemapButton() {
  const { toggle, isOpen, basemap } = useBasemapPicker();   // inside <OmMap>
  return <button onClick={toggle} aria-expanded={isOpen}>Basemap: {basemap}</button>;
}
```

`useBasemapPicker({ controller?, options?, basemaps? })` returns `{ open, close, toggle, isOpen, basemap, setBasemap, options }`. Outside `<OmMap>` (an app sidebar), pass the controller from `<OmMap ref>` — the hook is inert until it is not `null`. `open()` returns `false` (and warns once) when the map has no `basemap-switcher` widget to open; with several pickers it opens the first to mount, or the one whose `<OmWidget id="…">` you pass (`open("settings-picker")`); `onOpenChange` on a widget hears only that widget's popover. In React, put key URLs straight in the `basemaps` prop — the `"@basemap-style-1"` attribute references in the HTML `basemaps` attribute are for HTML a hosting platform rewrites ([docs/basemaps.md](basemaps.md), "Hosted maps and keyed URLs"). `setBasemap(name)` is `controller.setBasemap(name)`; keep your `basemap` state in step with `<OmMap onBasemapChange>`. `options` lists the basemaps the picker offers, each `{ value, label, thumbnail?, tiles?, needsKey }`.

The same grid inline, in a panel of your own — always shown, following the map's basemap, switching it on a pick:

```tsx
<aside><OmBasemapGallery controller={map} options={["positron", "liberty", "satellite"]} title="Style" /></aside>
```

On the controller: `openBasemapPicker()`, `closeBasemapPicker()`, `toggleBasemapPicker()`, `isBasemapPickerOpen()`, `onBasemapPickerChange(listener)` and `getBasemapOptions({ options?, basemaps? })`; `controller.emit("open-basemap-picker")` (and `close-` / `toggle-`) reach the same state. The popover's state is the map's UI state, not its document: it is not undoable and not part of the saved session.

### Time: `<OmMap time>`, `<OmTimeSlider>`

One clock for several layers (full reference: [time.md](time.md)). `<OmWidget type="time-slider">` hosts the HTML widget; React also has its own pieces:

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
- `<OmMap onBasemapChange={(basemap) => …}>` — fires when what the map draws as its basemap changes: your `basemap` prop, or a story's `set-basemap` step laying its own over yours (and the rewind back). Read what a story shows from here; `<om-map>`'s `basemap` attribute is the HTML twin.
- `<OmMap onTimeChange={(time, timeline) => …}>` — fires when the clock moves or a layer is given its own time, once the layers have been resolved against it. `time` is an ISO string or `null`.
- On `<OmLayer>`: `timeField` (+ `timeWindow`, `timeUnit`) for rows with a timestamp; `scenes={[{ time, src }]}` or `src` with `{time}` plus `times` for a COG series; `times` (+ `timeDimension`) for a Zarr cube; `time` to pin one layer.
- `<OmTimeSlider>` — play, pause and scrub. Props: `layers` (ids to move instead of the map's clock), `step` (an ISO duration, `"P1D"`), `duration` (milliseconds for one play-through), `loop`, `title`, `formatTime(time)`, `className`, `style`. It renders nothing until a layer is on the clock.
- `controller.setTime(time, { layers? })`, `controller.getTime()`, `controller.getTimeline()`.
- `useOmMap(["time"]).timeline` re-renders with the clock; `clockView`, `timeStops`, `stopIndex` and `TimePlayer` from `@nika-js/onlymap` are what the slider is built from (`clockView(timeline, ids, step)` returns its stops, the time it reads, where its thumb sits and the text beside it).

A stepped layer shows its latest instant at or before the clock and nothing before its first. When a COG series steps, the scene on screen stays until the next has loaded.

### `<OmOverlay>`

Anchored HTML at a projected coordinate, culled off-screen/behind-globe, tracked per frame outside React renders:

- `anchor={[lng, lat]}` — static, or `anchorFrom="selection"` (+ `layer="id"` to scope which picks move it; an empty pick — the pointer leaving, a click on empty map — closes it whatever its layer), or `anchorLayer="regions"` + `anchorFeatureId="mission"` to sit on a feature (a polygon's box centre, a point itself) and follow the data — a function child then gets that feature as `selection.object` (the `anchor-layer` / `anchor-feature-id` attributes).
- `clipToMap` — hide when the overlay's own box would spill past the map, not only when its anchor leaves it (the `clip-to-map` attribute).
- Children: static JSX, or `(selection) => JSX` to render the picked feature.
- `anchorOffset` — attachment point (default `bottom-center`).
- `interactive={false}` for hover-following tooltips (lets the pointer reach the canvas underneath).

### `useOmMap(watch?)`

Returns the typed `RuntimeContext`: `layers`, `viewport` (bounds/zoom/center/project), `selection`, `emit`, `data()`, `dataInViewport()`, `stats()`. The watch list re-renders the component when a token fires: `"viewport"`, `"selection"`, `"layers"`, `"time"`, `"features"`, `"data:<layerId>"`, `"state:<key>"`. No list = read-once.

**Sessions.** `controller.state` is the same object as an `<om-map>`'s `map.state`: `get()` returns the whole session (on this front-end, the camera, the sketch once the draw tools are used, the edits the library holds for `editable` layers without `onEdit`, and any parts you `register`), `set(session)` restores one, and `load(url?)` / `save({ mode? })` read and write it as a file through `OmMap.configureData` / `OmMap.configureSave` (`kind: "session"` requests). Once a story with an `id` is added, the `story` part (each story's position; restore seeks there, paused) is in the session too. `<OmSession>` is the `<om-state>` element's twin, running the same code: `<OmSession storage="browser" />` keeps the session in this browser and saves it a moment after each change; `<OmSession src="./today.json" autosave />` reads a file on mount and saves through `configureSave`; `onLoad`, `onSave`, and `ref.current.save()` / `load()` for a Save button. `controller.watchState(fn)` hears every part change. The `overrides` document part are HTML-only — in React, your own state already owns layer visibility and filters.

**Exporting features.** `<OmDrawToolbar exportFormats={[…]}>` and `draw.export()` download the sketch; `<OmDrawToolbar save>` and `draw.save(mode)` save it as the draw widget's Save does (a save dialog where the browser has one). `<OmDrawToolbar export3d>` (or `"b3dm"`) adds "Export 3D": the 3D Tiles content inside the last drawn polygon, as GLB — `ref.current.exportRegion3D({ format, ring? })` without the button. Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) undo and redo the sketch while focus is on the map. For features your own state holds: `OmMap.exportFeatures(features, "geojson", { name: "sketch" })` downloads it, and `OmMap.encodeFeatures(...)` returns `{ blob, filename }` for your own upload or save dialog (`OmMap` here is the object from `@nika-js/onlymap`, not the component). KML and Shapefile are optional drivers, registered once at startup: `import { kmlFormat, shapefileFormat } from "@nika-js/onlymap/export-formats"`, then `OmMap.registerExportFormat(kmlFormat)` and `OmMap.registerExportFormat(shapefileFormat)`. After that `"kml"` and `"shapefile"` work as the second argument. A Shapefile download is a ZIP with one layer per kind of geometry.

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

- Props: `at` (`[lng, lat]` or `[lng, lat, height]`; `null` hides it; or a function `({ feature }) => position`, re-run on every drag frame, commit, undo and redo — with a `target`, `feature` is the shape as the drag previews it, so a corner handle stays on its corner), `axis` (`"ground"`, `"up"`, or a direction `[east, north, up]`), `step` (metres), `snap`, `look` (`shape`, `size`, `color`, `label`, `cursor`, `className`), `name` (its accessible name), `guide` (shapes drawn with it: a ring, a stem), `group`, and `onStart` / `onDrag` / `onEnd` / `onCancel`.
- The event carries `position` and `startPosition` (`[lng, lat, height]`), `delta` in metres, `value` (metres along the axis), `pixel`, `keys` and `snapped`.
- The map does not pan while a handle is dragged. Handles are real buttons: Tab reaches them and the arrow keys move them.
- **Escape cancels a drag** and calls `onCancel`. Put your state back there (the event's `startPosition` is where the drag began): the application owns the data, so the library cannot undo it for you.
- A `label` may change on every render (it usually shows the value being dragged). Changing `axis`, `step`, `snap`, `name`, `group` or the rest of `look` replaces the handle, which ends a drag in progress, so keep those constant during one.
- Without JSX, the `ref` has the same engine an `<om-map>` has: `ref.current.handles.add({ at: () => position, drag: (e) => … })`, with `clear()`, `refresh()` and `list()`.
- **A handle that changes a feature.** With an `<OmLayer editable>` on the map, `target={{ layer, index }}` points a handle at one of its features, and `onDrag` returns the feature as it should now be (`e.start` is the feature when the drag began): the drag previews on the layer, is one undo step on release, and an `onEdit` layer is handed the result. A handle mounted before the layer's rows arrive waits for them. On the ref, `handles.commit([{ layer, index, feature }])` makes one change without a drag, and `handles.record(undo, redo)` puts a step of your own on the map's history.

### The license: `configureLicense()`, `useOmLicense()`

The license belongs to the page, not to one map, so there is no `licenseKey` prop. Configure the key once when the app starts, and read what became of it anywhere, inside or outside `<OmMap>`:

```tsx
import { configureLicense, useOmLicense } from "@nika-js/onlymap/react";

void configureLicense(process.env.NEXT_PUBLIC_ONLYMAP_KEY!);   // once, in client code

function LicenseGate({ children }: { children: React.ReactNode }) {
  const license = useOmLicense();
  if (license.key === "verifying") return null;
  if (license.key !== "valid") return <p role="alert">Map license problem: {license.reason ?? "no key configured"}</p>;
  return <>{children}</>;
}
```

`useOmLicense()` returns `{ key, reason, exempt, plan, limited, keyId, expiresAt, expiresSoon }` and re-renders the component when the license changes. A refused key never breaks the map: it runs on the free plan, where a layer past the fifth is not drawn. So an app that must not run that way checks `key` and says so itself, as above.

- `key` is `none`, `verifying`, `valid`, `expired`, `wrong-domain`, `wrong-app`, `invalid` or `unverifiable` (the page is not a secure context); `reason` says why in words.
- `plan` is the plan in effect. On localhost it is `"dev"` and the free limits are lifted, so test `key`, not `plan`.
- `exempt: true` means the key names another site and is honored only because the page is on localhost; it will be `wrong-domain` once hosted.
- `expiresAt` is the instant the key stops working, as an ISO 8601 string in UTC. `expiresSoon` is `true` in a valid key's last 7 days.
- The map itself is not silent either: `<OmMap>` shows the same dismissible notices `<om-map>` shows (a key in its last week, an expired key, a key that was not accepted), and a key that was not accepted also arrives on `onRuntimeError`.

Outside React, `getLicenseStatus()` returns the same object and `subscribeLicense(fn)` calls back when it changes; `await configureLicense(key)` resolves to the status. The README's "License" section has the full table.

### Content Security Policy: `configureCsp()`

`<OmMap>`, the built-in widgets, the toolbars, `<OmOverlay>`, `<OmHandle>` and `<OmPin>` run under `style-src 'self'; style-src-attr 'none'` with nothing refused and styled as with no policy: the components' `style={{…}}` props are applied by React through the CSS object model, and the widgets' stylesheets are constructed in script. Import `@nika-js/onlymap/onlymapjs.css` so your bundler emits it as a file.

```tsx
import { configureCsp } from "@nika-js/onlymap/react";

configureCsp({ nonce });   // once, in client code, before the first <OmMap> renders
```

The nonce is only used in a browser without constructable stylesheets (Safari before 16.4, Firefox before 101), where the widgets' stylesheets become `<style>` elements. Without the call, the library uses the nonce already on a stylesheet or script tag of the page, which is where Next.js puts it.

Two things to know:

- **Server rendering.** Keep server rendering enabled in Next.js. `<OmMap>` sends only its outer box, with your `className` and any `style` you supply. The map adds its own styles during hydration, so they cause no policy reports. Size the box in a stylesheet for a strict policy. A `style` prop sizes it before hydration on pages that allow it. If the browser refuses that attribute it can report it, and the map restores the style on hydration.
- **Accessors.** Functions (`getFillColor={d => …}`), constants (`getRadius={5}`) and expression strings (`getFillColor="scale($mag, …)"`) all work without `'unsafe-eval'`. Only pages that block code generation use the fallback for expression strings. Function accessors run at full speed. In Node 22 the fallback took 4–6 ns per row for fields and positions, 10 ns for a nested colour rule and about 180 ns for a sequential colour scale. Layers pay that cost when building attributes, not on every frame. This also covers built-in expressions such as cluster labels. Call `configureCsp({ unsafeEval: false })` before the first `<OmMap>` to avoid the one reported attempt to generate code.

The tested policies and what a policy must still allow (workers, connections): [offline.md](offline.md#content-security-policy).

### Drawing: `<OmDraw>`, `<OmDrawToolbar>`, `useOmDraw()`

The tools the HTML draw widget has, as React components: points, lines and polygons drawn with clicks, Edit mode to reshape, move and delete them, undo and redo, and export.

```tsx
const [features, setFeatures] = useState<readonly DrawFeature[]>([]);

<OmMap snap="vertex edge midpoint" doubleClickZoom={false}>
  <OmDraw features={features} onChange={setFeatures} />
  <OmDrawToolbar exportFormats={["geojson"]} />
</OmMap>
```

- **Several sketches.** `target` on `<OmDraw>` and `<OmDrawToolbar>` (and `useOmDraw(target)`, `controller.drawFor(target)`) names a sketch, as the draw widget's `target` does: its own shapes (layer data at `draw:<target>`), Edit mode and selection. The map has one active tool — picking one in a sketch puts the others' down — and one undo history.
- The library holds the sketch, one per map. `onChange` hands you the shapes as GeoJSON Features (`{ type, id, geometry, properties }`; Point, LineString or Polygon) whenever the reader draws, edits, deletes or undoes. Pass them back as `features`, or pass a different array to load a saved sketch. Without `features` you read the sketch from `onChange` or `useOmDraw()`.
- **Tools.** `"point"` places one per click. `"line"` and `"polygon"` add a vertex per click and finish on a double-click, a double-tap, Enter or the Finish button; Escape discards the shape being drawn. `"edit"`: click a shape to select it, drag a round handle to move a vertex or the square handle to move the whole shape, press Delete to remove it, Escape to deselect. Handles are buttons, so Tab and the arrow keys work. Set `doubleClickZoom={false}` so a closing double-click does not also zoom.
- While a tool is active, clicks belong to it: `<OmLayer onClick>` handlers and the selection do not fire.
- **Corner angles.** After two vertices, the Angle field follows the pointer and shows the smaller angle at the last vertex. Press **Lock** to keep that angle, or type any angle from 0° to 180° and press Enter. Scroll over the field to adjust and lock the angle in 1° steps. Hold Shift for 0.1° steps. Click **Unlock** to draw freely. A geometry snap takes priority, and **Finish** uses only placed vertices while locked. For a custom toolbar, `useOmDraw(target).angle` gives `{ active, degrees, locked }` and `setAngleLock(degrees)` locks an angle or releases it with `null`. In plain JavaScript, use the same angle and setter on `controller.draw` or `controller.drawFor(target)`, with `draw.watchAngle(fn)` for updates.
- **Snapping.** With `snap` on `<OmMap>`, a new vertex and a dragged vertex land on nearby corners, edges and midpoints of `pickable` layers and of the sketch's own shapes. Hold Space to place one point without snapping.
- **Undo.** Each shape drawn, each drag, each delete and a Clear is one step (`undo()`, `redo()`, `canUndo`, `canRedo`). The history covers the sketch only; the rest of your state is yours.
- **`<OmDrawToolbar>`** props: `modes` (default `["point", "line", "polygon", "edit"]`), `position` (a widget slot, default `top-start`), `exportFormats` (`["geojson"]`, or with the optional drivers registered `["geojson", "kml", "shapefile"]`), `exportName`, `save` (a Save button, the draw widget's: `true` saves the sketch as GeoJSON through the browser's save dialog where it has one, else a download; `"download"` or `"file-system"` for one only; while editing it saves the layer's edits, and beside an `<OmSession>` the session, with an Export button for the sketch), `history` (`false` hides Undo and Redo), `labels` (replace any button's text), `className`, `style`.
- **`<OmDraw>`** props: `mode` and `onModeChange` (control the tool yourself instead of using the toolbar), `features`, `onChange`, `onSelect`, `fillColor`, `lineColor`, and `show={false}` to draw the shapes yourself with `<OmLayer data="draw:sketch" … />`.
- **`useOmDraw()`** returns the sketch as state (`mode`, `features`, `pending`, `selected`, `canUndo`, `canRedo`) and the controls (`setMode`, `finish`, `cancel`, `deleteLast`, `clear`, `select`, `deleteSelected`, `undo`, `redo`, and `draw` for the rest), for a toolbar of your own. It also re-renders when the live corner angle changes.
- Outside React the same thing is `controller.draw` (`draw.setMode("polygon")`, `draw.features`, `draw.setFeatures(list)`, `draw.watch(fn)`, `draw.export("kml")`). The `draw-mode`, `draw-commit`, `draw-cancel`, `draw-delete`, `draw-clear`, `draw-save`, `undo` and `redo` actions are answered by it, and the sketch is the `"draw"` part of `controller.state`.
- **Text mode** (`modes={[…, "text"]}`, off by default as on the HTML widget) places and edits text pins: see [`<OmPin>`](#text-pins-ompin). While it is on, the toolbar adds Add here, Edit text and Move, and Delete removes the selected pin. Edit mode also moves, edits and deletes `editable` pins. `useOmDraw()` adds `selectedPin`, `addPinHere()`, `editPinText()` and `movePin()`.
- Not available in React: nothing the HTML draw widget has: text pins are `<OmPin>`, and a layer's own features are edited through `<OmLayer editable>`. A shape with more than 200 vertices gets handles on the vertices in view (up to 200, nearest the centre), chosen again when the camera settles: zoom in on the part to reshape. Neither front-end inserts a vertex on an edge yet. To edit a layer's own features (not the sketch), see the next section.

### Editing a layer's features: `<OmLayer editable>`, `useOmEdit()`

What `<om-layer editable>` and the draw widget's Edit mode give an HTML page: the reader presses a feature of the layer to select it, drags a vertex to reshape it, drags the shape to move it, and presses Delete to remove it, with undo and redo. In React the application usually owns its data, so the layer is **controlled**: `onEdit` hands you every feature of the layer after each change, and you pass them back as `data`.

```tsx
import { useState } from "react";
import { OmMap, OmLayer, OmWidget, useOmEdit, type FeatureRow } from "@nika-js/onlymap/react";

function EditButtons() {
  const edit = useOmEdit();
  return (
    <OmWidget position="top-end">
      <button aria-pressed={edit.active} onClick={() => edit.setActive(!edit.active)}>Edit</button>
      <button disabled={!edit.selected} onClick={edit.deleteSelected}>Delete</button>
      <button disabled={!edit.canUndo} onClick={edit.undo}>Undo</button>
      <button disabled={!edit.canRedo} onClick={edit.redo}>Redo</button>
    </OmWidget>
  );
}

const [parcels, setParcels] = useState<FeatureRow[]>(initialParcels);

<OmMap center={[103.82, 1.35]} zoom={15} snap="vertex edge">
  <OmLayer id="parcels" type="GeoJsonLayer" data={parcels} editable idField="parcel_id"
           onEdit={(next, change) => setParcels(next)} getFillColor={[30, 90, 220, 120]} />
  <EditButtons />
</OmMap>
```

- **Edit mode** is a switch: `useOmEdit().setActive(true)` (or `controller.edit.setActive(true)`). While it is on, a press on a feature of an `editable` layer selects it and is not an `onClick`; one handle per vertex appears; a drag on a handle reshapes the feature, a drag on the shape moves it, and the map does not pan. Delete or Backspace removes the selected feature, Escape deselects, a click on open map deselects. Mouse, touch and pen. Drags follow `<OmMap snap>`. Turning Edit mode on puts a sketch tool (`<OmDraw>`) down, and picking a sketch tool turns it off: a press is either a vertex or a selection.
- **`onEdit(next, change)`** runs once per committed change — a drag when it is released, a delete, an undo, a redo. `next` is every feature of the layer as it should now be; untouched features are the same objects you passed. `change` is `{ layer, cause: "edit" | "undo" | "redo", modified: [{ index, feature, before }], added: [{ index, feature }], removed: [{ index, feature }] }` — enough to send one feature to a server instead of the whole layer. Treat `next` as immutable.
- **What the map shows** is `data`. Between an edit and the render that passes `next` back, the map keeps showing `next`, so nothing flickers; whatever `data` you pass next wins (to refuse an edit, pass a different array). The selection follows its feature through the round trip.
- **Undo and redo** are the map's: `useOmEdit()` → `undo`, `redo`, `canUndo`, `canRedo`, one history with the sketch's steps. A step is replayed onto your rows as they are when it runs, finding each feature by `idField`, else its own `id`, else its content — so a feature your app added meanwhile stays. Give the layer an `idField` (or feature ids) when your app also changes the features itself.
- **`useOmEdit()`** returns `{ active, selected, dirty, canUndo, canRedo, setActive, select, deleteSelected, undo, redo, saveEdits, reloadLayer, edit }` and re-renders when those change, not on pointer moves. `selected` is `{ layer, index, feature }`; `select(layer, index)` selects from code (a list beside the map).
- **Without `onEdit`** the library keeps the layer's edits, exactly as `<om-layer editable>` does: the map shows them, `dirty` lists the layer, `useOmEdit().saveEdits({ mode })` saves them — `"overwrite"` calls the handler you registered with `OmMap.configureSave` (the `LayerSaveRequest` has the edited `features`, `sourceUrl`, `etag`, `toBlob()`), `"copy"` downloads GeoJSON, `"ask"` (default) offers both in a dialog on the map. A successful save folds the edits in and ends their undo. `reloadLayer(id)` fetches a URL layer again and re-applies unsaved edits to the new rows (an edit whose feature the file changed is dropped and reported: the file wins); `reloadLayer(id, { discardEdits: true })` drops them. While there are edits neither saved nor downloaded, leaving the page asks first. The edits are the `"edits"` part of `controller.state`, so a saved session restores them. Use this form when the library should write the file; use `onEdit` when your state is the data.
- **Large layers.** Without `onEdit`, a layer above about 250,000 vertices is drawn as its loaded rows plus a small layer of the edited features, so an edit does not rebuild the whole layer on the GPU (companion mode, as on `<om-map>`). A controlled layer hands you a new array per edit, which deck.gl draws afresh; for a very large layer, leave `onEdit` off and save with `saveEdits()`.
- **What can be editable:** GeoJSON features loaded whole — inline, or a file URL (GeoJSON, shapefile, KML, FlatGeobuf, GeoParquet…). Not tiles, a `ws://` stream, `refresh` polling, a URL filled with the view's extent, `draw:` data or `transforms`; such a layer is reported once and drawn as it is. Coordinates handed over are longitude/latitude, so a controlled layer's `data` should be too (no `crs`).
- Outside React: `controller.edit` (`setActive`, `select`, `deleteSelected`, `undo`, `redo`, `watch`, `getSnapshot`), `controller.saveEdits()`, `controller.reloadLayer(id, { discardEdits })`, and `editable` / `idField` / `onEdit` on a layer descriptor.
- **New features.** Once Edit mode has been used, the draw tools (`<OmDrawToolbar>`, `useOmDraw()`, `controller.draw`) draw INTO the editable layer — the layer of the last feature selected, or the map's only editable one — as the HTML draw widget does: each shape becomes a feature of that layer (one undo step, reported through `onEdit` when you pass it), and Delete / Clear remove only what was drawn. `draw.drawingInto` names the layer. A map that never entered Edit mode keeps sketching.

### Measuring: `<OmMeasureToolbar>`, `<OmMeasure>`, `useOmMeasure()`

The tools `<om-widget type="measure">` has, for `<OmMap>`: geodesic distance and area, cut/fill volume against the terrain, and the elevation profile, with the same badges on the map and the same numbers.

```tsx
const [result, setResult] = useState<MeasureReadout | null>(null);

<OmMap snap="vertex edge midpoint" doubleClickZoom={false}>
  <OmMeasureToolbar modes={["distance", "area"]} onMeasure={setResult} />
</OmMap>
// result?.totalMeters, result?.areaMeters2, result?.perimeterMeters …
```

- **Tools.** `"distance"` adds a vertex per click along a line; `"area"` and `"volume"` outline a polygon. A double-click, a double-tap, Enter or `finish()` closes the shape; Escape discards it. The shape and its badges stay on the map until Clear or another tool. Pressing the active tool's button again puts it down.
- **Results.** `onMeasure` gets the same object `<om-map>` dispatches as the `om-measure` event: `mode`, `units`, `totalMeters` and `segments` (distance), `areaMeters2` and `perimeterMeters` (area and volume), `cutMeters3` / `fillMeters3` / `netMeters3` and `profileSeries` (volume). It fires as the pointer moves while a shape is drawn, once when it closes, on a units switch and on a clear.
- **Units.** `"metric"`, `"imperial"` or `"nautical"`; the badges and the result switch at once.
- **Volume and profile** need terrain: set it with `ref.current.setTerrain(…)`. Outline a footprint, close it, then drag the arrow on the map up or down to set the target level. `profile` adds the elevation profile chart under the result (Vega-Lite, loaded from the CDN the first time). `density`, `swell`, `shrink`, `deadband` and `baseSurface` are the widget's attributes as props. Without terrain heights are 0 m.
- While a tool is active, clicks belong to it: `<OmLayer onClick>` and the selection do not fire. Vertices follow `<OmMap snap>`. The map has one active tool: picking a measure tool puts a draw tool down, and the other way round.
- **`<OmMeasureToolbar>`** props: `modes` (default `["distance", "area"]`; add `"volume"` on a map with terrain), `unitSystems` (default metric and imperial, `[]` hides the switch), `units` (the starting system), `position` (default `top-start`), `onMeasure`, `profile` and the volume settings, `labels`, `className`, `style`.
- **`<OmMeasure>`** renders nothing: `mode` and `onModeChange` (control the tool from your own UI), `units`, `onMeasure`, and the volume settings as props. The tool goes down when it unmounts.
- **`useOmMeasure()`** returns `{ mode, units, readout, profile }` and the controls `setMode`, `setUnits`, `finish`, `cancel`, `clear`, `configure`, `setFlatTargetPlane`, and `measure` for the rest. It re-renders on every pointer move while a shape is drawn, so keep the component that calls it small. For the result text and the volume grid as the widget words them: `measureReadoutText(readout)` and `measureVolumeSummary(readout)` from `@nika-js/onlymap`.
- Outside React the same thing is `controller.measure` (`setMode`, `setUnits`, `clear`, `configure`, `readout`, `watch(fn)`, `getSnapshot()`), and the `measure-*` actions land on it.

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

**Text pins** have their own component: [`<OmPin>`](#text-pins-ompin).

Reads ride React's `useSyncExternalStore` over the controller's per-token stores, so they are concurrent-rendering-safe: two components watching the same token can never observe different values in one committed frame, and the returned `ctx` keeps a stable identity until a watched token actually fires (safe to use in dependency arrays). The same stores are public — `controller.getStore(token)` — for syncing map state into Redux, MobX, Zustand, or Jotai: see [external-stores.md](external-stores.md).

### Text pins: `<OmPin>`

`<OmPin>` is the `<om-pin>` element as a component: a short label at a point, drawn on the map canvas, so it is in `snapshot()`, the SVG export and print, stands on terrain and waits for web fonts. Its props are the element's attributes in camelCase (`position`, `text`, `size`, `color`, `background`, `borderColor`, `fontFamily`, `fontWeight`, `align`, `offset`, `marker`, `maxWidth`, `visibleZoomRange`, `terrain`, `visible`, `editable`, `id`).

It is CONTROLLED, like `<OmHandle>`: your state says where each pin is and what it says. With `editable` and an `id`, the reader can change it, and each change comes back to you to apply:

```tsx
import { OmMap, OmPin, OmDrawToolbar, type AnnotationDescriptor } from "@nika-js/onlymap/react";

const [pins, setPins] = useState<AnnotationDescriptor[]>([
  { id: "gate", position: [103.85, 1.29], text: "Main gate", editable: true },
]);

<OmMap center={[103.85, 1.29]} zoom={16} onPinAdd={(pin) => setPins((all) => [...all, pin])}>
  {pins.map((p) => (
    <OmPin key={p.id} {...p}
      onChange={(next) => setPins((all) => all.map((q) => (q.id === next.id ? next : q)))}
      onDelete={() => setPins((all) => all.filter((q) => q.id !== p.id))} />
  ))}
  <OmDrawToolbar modes={["text", "edit"]} />
</OmMap>
```

- **Placing.** In the toolbar's Text mode (or `controller.draw.setMode("text")`), a click on the map opens a text box right there, focused (no dialog); Enter or a click elsewhere adds the pin, Escape adds nothing. It reaches `<OmMap onPinAdd>` with a fresh `id`, `editable: true` and a `visibleZoomRange` from three zooms below the placing zoom (the Edit text dialog's "Hide when zoomed out" clears it). The map shows a crosshair while Text or a drawing tool is on. "Add here" places one at the map's centre (the keyboard way). `emit("add-annotation", { position, text, … })` adds one from code, through the same callback.
- **Editing.** In Text or Edit mode, an editable pin is a button sized to its label: drag it (mouse or finger), or focus it and use the arrow keys; double-click it or press Enter to edit its text; press Delete to remove it. "Move" then a click moves the selected pin without dragging (WCAG 2.5.7). A drag is one `onChange`, at the drop; Escape during a drag puts it back and reports nothing.
- **Callbacks.** `onChange(next, change)` gets the pin as it should now be (`change.type` is `"move"` or `"edit"`); `onDelete(pin, change)`; `onPinAdd(pin, change)`. `change.origin` is `"user"`, `"action"`, `"undo"` or `"redo"`, `change.previous` is the pin before a move or edit, and `change.annotations` is the whole list after the change.
- **A change shows at once.** If your state does not take it, the pin goes back half a second later, as a controlled input does. Update your state in the callback itself, not after a request.
- **Undo.** Each change is one step of the toolbar's Undo and Redo (the draw tools' history), shared with the sketch. Undoing reports the inverse through the same callbacks: an undone move is an `onChange` with the old position, an undone delete an `onPinAdd`.
- Pins draw in mount order, above your layers and the sketch. A pin without an `id` is drawn but cannot be edited; two pins with one id: only the first can be.
- Without JSX it is `controller.setAnnotations(list)` (camelCase entries, as above) and the `onAnnotationChange(change)` option or `controller.watchAnnotationChanges(fn)`; pass `change.annotations` back to `setAnnotations`. `controller.getAnnotations()` is the list as drawn now.

### Stories: `<OmStory>`, `useOmStory()`, `<OmStoryPlayer>`

What `<om-story>`, `<om-step>` and the `player` widget are on `<om-map>`, run by the same story engine — the same clock, scrub model, paced playback and story-time effects, so the same story renders the same frame through either front-end.

```tsx
const tour: StoryDescriptor = {
  id: "tour",
  steps: [
    { action: "fly-to", center: [-122.5, 37.8], zoom: 13, duration: "2s" },
    { action: "show-overlay", target: "intro", duration: "1s" },
    { fade: true, layer: "glow", to: 0.6, duration: "800ms" },
    { action: "filter-layer", layer: "quakes", range: [4, 10], parallel: true },
    { action: "toggle-layer", layer: "quakes", delay: "500ms" },
  ],
};

function Intro() {
  const story = useOmStory("tour"); // { t, total, state, step, playing, overlays, widgetsHidden, play, pause, seek, story }
  return <OmOverlay anchor={[-122.42, 37.77]} visible={story.overlays.intro ?? false}>Welcome</OmOverlay>;
}

<OmMap center={[-122.42, 37.77]} zoom={11}>
  <OmLayer id="quakes" type="ScatterplotLayer" data={rows} getPosition={p} filterField="mag" filterRange={[0, 10]} />
  <OmLayer id="glow" type="ScatterplotLayer" data={rows} getPosition={p} opacity={0} />
  <OmStory story={tour} />
  <Intro />
  <OmStoryPlayer story="tour" />
</OmMap>
```

- **A step** is an `<om-step>`'s attributes as a camelCase object: `action` (or a verb key, `{ trace: true, layer }`), `duration` / `delay` (`2000`, `"2s"`, `"800ms"`), `parallel`, and the action's payload (`layer`, `target`, `center`, `zoom`, `to`, `range`, `basemap`, `lighting`, …). Values can be typed (`center: [1, 2]`) or the attribute's text (`"[1, 2]"`). The story's own keys mirror `<om-story>`'s attributes: `id`, `loop`, `paced` (`true` or a frame rate), `pacedMaxHold`, `interrupt: "ignore"`, `autoplay`, `warmTiles`.
- **Your props stay yours.** A step that toggles, fades, filters or highlights a layer, sets a layer attribute, or changes the basemap, clock, projection, CRS, lighting or terrain is laid over what you render while the story says so; your state is never written. `seek(0)` gives the map back exactly as you render it, and a layer prop you change meanwhile is what a rewind returns to.
- **What you render yourself**: overlays and widgets. `useOmStory().overlays` says which overlays the `show-overlay` / `hide-overlay` steps have shown, by `target` (absent until a step says); `widgetsHidden` is true while a `set-widgets-visible` step hides them — pass it to `<OmMap widgetsHidden>` (read it from `onTick` in the component that renders `<OmMap>`).
- **`<OmStory>`** props: `story`, `playing` (play while true, pause when it turns false; `true` on mount is autoplay), `onTick` (every tick, the `om-story-tick` twin), `onPacedTick`, `onTilesWarmed`, `onStory` (the `MapStory` handle). A new descriptor with the same `id` updates the story at its next play or seek; unmounting removes it.
- **`controller.story(descriptor)`** returns that handle: `play()`, `pause()`, `seek(ms, { interpolateCamera })`, `advance(ms)`, `state`, `currentTime`, `duration`, `step`, `getTimeline()`, `watch(tick => …)`, `watchPacedTicks`, `setPacedCapture(cb)` (the paced recorder seam), `warmTiles()` (pre-load 3D tiles along the camera route), `update(descriptor)`, `remove()`, and `subscribe` / `getSnapshot` for any external store. `controller.getStory(id)`, `getStories()` and `watchStories()` find them; `emit("story-play" | "story-pause" | "story-seek" | "warm-tiles", { story })` reaches them as the actions reach `<om-story>`.
- **One story plays at a time** per map, and a pointer or wheel gesture on the map pauses it (not with `interrupt: "ignore"`, a paced story, or `setDeterministic(true)`); presses on `<OmStoryPlayer>` are commands, not gestures — give your own controls `data-om-story-control` for the same.
- **Frame by frame** (a video renderer such as onlymap-remotion): `controller.setDeterministic(true)`, then per frame `story.seek(ms, { interpolateCamera: true })`, `await controller.whenSettled()`, `await controller.snapshot()`. The same `ms` renders the same pixels whatever was rendered before — and the same pixels as the `<om-story>` version of the story.
- **`<OmStoryPlayer>`** props: `story` (an id; default the first story), `position` (default `bottom-start`), `order`, `labels` (`{ play, pause, seek }`), `className`, `style`. For a player of your own design, read `useOmStory()`.

### STAC catalogs: `stacImage()`

A STAC catalog loads in React exactly as in HTML: `<OmLayer type="GeoJsonLayer" data="./stac/catalog.json" pickable />` draws every item's footprint (also an Item, a saved ItemCollection, a stac-geoparquet file, or a STAC API search URL). The HTML `show-stac-asset` action writes attributes on an `<om-layer>`, so it does nothing here; open a clicked item's image with `stacImage()` and a `COGLayer` you render:

```tsx
import { stacImage, type StacImage } from "@nika-js/onlymap";

const [image, setImage] = useState<StacImage | null>(null);

<OmMap center={[-112.17, 36.2]} zoom={9}>
  {image && <OmLayer id="image" type="COGLayer" {...image.layerProps} />}
  <OmLayer id="scenes" type="GeoJsonLayer" data="./stac/catalog.json" pickable
           onClick={(s) => {
             const found = stacImage(s.object);
             if ("error" in found) console.warn(found.error);
             else setImage(found);
           }} />
</OmMap>
```

- `stacImage(object, { asset? })` takes a selection's `object` and finds the item behind it, also when two collections share an id. It chooses the asset as the action does (an `overview`/`visual` COG, then a `data` COG, then any GeoTIFF), or the one `asset` names.
- `layerProps` is `{ geotiff, bandScale?, bandOffset? }`: the scale and offset the item states (Sentinel-2 L2A: `0.0001` / `-0.1`, which its files do not carry). Spread it whole, so a scene that states none drops the previous one's.
- Also returned: `href`, `asset`, `id`, `collection`, and `warnings`. With nothing a browser can draw (JPEG 2000, `s3://`), it returns `{ error }`, worded for the author.
- A catalog on your own machine needs an HTTP server that answers Range requests: see [stac.md](stac.md#serving-a-catalog-from-your-own-machine).

### Print layouts: `@nika-js/onlymap/react/cartograph`

A print sheet of React maps. Put your `<OmMap>`, with its `<OmLayer>` children and your state, inside an `<OmFrame>` on an `<OmCartograph>`. The sheet is laid out, legended and exported by the same engine as an HTML `<om-cartograph>`: the same layer state gives the same legend rows, the same scale and the same pixels.

```tsx
import { OmMap, OmLayer } from "@nika-js/onlymap/react";
import { OmCartograph, OmFrame, OmText, OmLegend, OmScalebar, OmNorth, type OmCartographHandle } from "@nika-js/onlymap/react/cartograph";

const sheet = useRef<OmCartographHandle>(null);

<OmCartograph ref={sheet} size="A3" orientation="landscape" theme="minimal" title="Site survey">
  <OmText kind="title" x={10} y={8} w={200} h={12}>{"{{title}}"}</OmText>
  <OmFrame id="main" x={10} y={24} w={300} h={240} center={[103.81, 1.31]} zoom={14}>
    <OmMap basemap="positron">
      {showPoints && <OmLayer id="pts" type="ScatterplotLayer" label="Sample points" color="#eba941" data={rows} getPosition={(d) => [d.lng, d.lat]} />}
    </OmMap>
  </OmFrame>
  <OmLegend for="main" x={320} y={24} w={90} h={60} title="Legend" />
  <OmScalebar for="main" x={10} y={270} w={80} h={9} kind="double" />
  <OmNorth for="main" x={300} y={268} w={14} h={18} />
</OmCartograph>

const { blob } = await sheet.current!.export({ dpi: 300 }); // PNG at print resolution
```

- **The frame's camera wins**, as on an HTML sheet: `center`/`zoom`/`bearing`/`pitch` on `<OmFrame>` drive the map, and the `<OmMap>`'s own camera props are ignored. The map needs no size; the frame sizes it to its millimetre box.
- **The legend follows your state.** `<OmLegend>` derives its rows from the map's layers (`label`, `color`, classification), and re-derives when your state adds, removes or restyles a layer. `<OmLegendRow layer match label hide order>` children override rows.
- **Every element has a component** with the element's attributes as camelCase props: `OmText` (its children are the text, with `{{tokens}}`), `OmLegend`, `OmLegendRow`, `OmScalebar`, `OmNorth`, `OmGraticule`, `OmShape`, `OmImage`, `OmSource` and `OmAtlas` (`onPage`). A static frame is `<OmFrame mode="static" crs corners><img …/></OmFrame>`, and `overviewOf="main"` makes a locator inset.
- **The sheet's ref** has `ready()`, `export({ dpi, format })` (PNG or JPEG), `exportAtlas({ dpi })` (one ZIP of every page; `page: i`, counted from 0, renders one), `print({ dpi })` (a PDF at true page size in Chromium), `validate()`, `frame(id)`, `atlas` and `element`. **A frame's ref** is the `<om-frame>` element: `snapshot({ format: "svg" })` is the frame's vector linework, and `georef` and `captureAt(scale)` are there too. `freeze()` turns a live frame into a static picture of its map (`{ format: "raster" }` for an image), placed where the map was, with the basemap's credit kept; later renders of your component leave it frozen.
- A `MapController` you built yourself goes in with `<OmFrame map={{ controller, element }}>`, where `element` is the box its canvas sits in, inside the frame.
- Inside a frame the map shows no badge or attribution control of its own. The sheet credits the page once.

The full element reference, tokens, atlas and print rules are in [cartograph.md](cartograph.md#react).

## Testing

The headless mode works under React exactly like the HTML harness (no WebGL, real projection):

```tsx
const ref = createRef<OmMapHandle>();
render(<OmMap ref={ref} headless><OmLayer id="pts" type="ScatterplotLayer" data={rows} getPosition={p} /></OmMap>);
await ref.current!.ready;
expect(ref.current!.getLayers()).toHaveLength(1);
ref.current!.injectPick({ layerId: "pts", object: rows[0], index: 0, coordinate: [0, 0], pixel: [0, 0], type: "click" });
```

A story runs on a manual clock in tests — `advance(ms)` moves story time exactly, and no animation frame drives it from then on:

```tsx
const story = ref.current!.getStory("tour")!;
story.advance(2100);              // starts playback; t = 2100 ms
await Promise.resolve();          // the layer commit is a microtask
expect(story.getSnapshot().overlays.intro).toBe(true);
story.seek(0);                    // back to the map as rendered
```

`injectPick` rides the same selection path as real deck.gl picks — `onClick`, `useOmMap(["selection"])`, and `<OmOverlay anchorFrom="selection">` all react to it. `ref.current!.injectMapPoint([lng, lat])` does the same for a click on empty map: `onMapPoint` and the draw tools see it, so a sketch or an area picker can be tested without a GPU. For an editing page: turn Edit mode on, select with a click `injectPick` on the layer, then `ref.current!.edit.injectDrag(fromLngLat, toLngLat)` drags as a pointer would (a vertex, or the shape), and your `onEdit` receives the result.

## Install

```bash
npm install @nika-js/onlymap react react-dom
```

React ≥ 18 is an optional peer dependency — it's only loaded if you import `@nika-js/onlymap/react`. The adapter is a few KB of glue; the core is shared with the HTML entry, so using both surfaces on one page costs one core.

## Not in the adapter

Nothing: every `<om-map>` capability has a React form above, checked by tests that compare the two front-ends. Three that work differently because your state is the source of truth:

- **Pins in a saved session.** The `"annotations"` part of `controller.state` (and `<OmSession>`) saves the pins list; a restore shows it and hands it to `<OmMap onPinsRestore={setPins}>` (`onAnnotationsRestore` / `watchAnnotationsRestore` without JSX) to put back in your state.
- **Undo.** The map keeps one history, as `<om-map>` does: the sketch, edits to `editable` layers, text pins, a clip box dragged, and what a built-in widget changes through its callbacks (undo calls the callback with the value before). Add your own changes with `useOmHistory().record({ undo, redo, label })` (`controller.history.record`), and one Undo — the undo-redo widget, Ctrl/Cmd+Z on the map or one of its widgets, `emit("undo")` — walks them all. `useOmHistory().steps` (`controller.history.steps()`) lists every step, oldest first, as `{ label, done }` — what `ctx.history.steps` is on `<om-map>` — for a history panel (example `undo-and-redo`).
- **`scale()` and `colorRamp()` in JavaScript.** `import { scale, colorRamp } from "@nika-js/onlymap/react"`: `scale("sequential", ["#fee2e2", "#b91c1c"], { domain: [0, 8] })` returns a function, built by the same code as the expression language's `scale($mag, sequential, […], domain=[0, 8])`, so a function accessor gives the same colours.
