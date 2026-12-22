# Changelog

All notable changes to `@nika-js/onlymap`, newest first. The full rationale for
each entry lives in the architecture doc's dated changelog; this is the concise,
version-by-version record.

Note: npm collapsed a few closely-spaced releases — the GPX/FlatGeobuf (0.5.4)
and GeoParquet (0.5.5) work shipped to npm together as **0.5.6**, so npm's
version list jumps 0.5.3 → 0.5.6. Each logical version is listed here regardless.

## 0.17.1 — 2026-12-22

### Added
- **Ask what became of your license key.** `getLicenseStatus()` (`OmMap.getLicenseStatus()`; React: `useOmLicense()`) says whether the key is valid, expired, issued for another site or app, or not a key at all, with the reason, the plan the page runs on and the moment the key ends. `configureLicense()` now resolves to it, `subscribeLicense()` tells you when it changes, and `<om-map>` dispatches `om-license-changed`.
- **A week's notice before a key ends.** In a key's last 7 days the map shows a dismissible notice ("Your API key expires in 5 days…"), the console warns once, and the status says `expiresSoon`. Nothing is taken away early. A page left open gets the notice when the last week begins, and falls back to the free plan when the key ends.
- **Linear layer opacity.** Add `opacity-curve="linear"` to `<om-map>` (React: `<OmMap opacityCurve="linear">`, or `controller.setOpacityCurve("linear")`) and a layer at `opacity="0.5"` is an equal blend of the layer and what is under it, the way CSS and OpenLayers blend. It applies to every layer on that map and can be switched live. The default is unchanged: existing maps keep deck.gl's curve, where 0.5 shows a layer at about 73%. If you compensated by hand with `opacity ** 2.2`, remove that when you turn it on.
- **Cut imagery to a rectangle.** `clip-bounds="[west, south, east, north]"` (React: `<OmLayer clipBounds={[w, s, e, n]} />`) stops tiles on the edge of your imagery's footprint from being drawn past it: nothing outside can be clicked, and tiles wholly outside are not requested. Works on `TileLayer`, `BitmapLayer`, `ImageOverlay`, `COGLayer` and `ZarrLayer`, tilted or rotated, over a basemap, on a globe and with swipe; changing it on a running map reloads no tiles. A rectangle only, and not applied on projected (`crs`) maps.
- **Works under a strict Content-Security-Policy.** Widgets, the basemap picker, the drawing and measuring tools, dialogs, the swipe divider, drag handles, overlays, the badge and the notices no longer need `'unsafe-inline'` styles or inline style attributes, in HTML and in React. Accessors also work without `'unsafe-eval'`, whether they are functions, constants or expression strings. On a page that blocks code generation, function accessors run at full speed and expression strings stay fast: about 5 billionths of a second per row for a field or a position, and a colour scale costs the same as on any other page. That cost is paid when a layer's data loads, not on every frame. `OmMap.configureCsp({ nonce })` passes your nonce for older browsers, and `configureCsp({ unsafeEval: false })` tells the library your policy up front so the browser has nothing to report.
- **A list of what is bundled, for vulnerability scanners.** The package now ships `sbom.cdx.json` (CycloneDX) beside `THIRD-PARTY-LICENSES.md`, listing every bundled package and version, and `SECURITY.md`, which says how to report a problem and where advisories are published.

### Changed
- **A license key that is not accepted is no longer quiet.** The map still draws, on the free plan, but now says so: a dismissible notice on the map, a console error, and a structured error every map on the page reports once (`onRuntimeError` in React). Before, it was a single console warning.
- **The agent skill is no longer inside the npm package.** Install it when you want it with `npx -y skills add NikaGeospatial/onlymapjs --skill onlymapjs`. `llms.txt` still ships.
- **`THIRD-PARTY-LICENSES.md` is complete.** It now lists both versions of a package that is bundled twice, and two packages it had missed.

### Fixed
- **React maps on pages without `'unsafe-eval'`.** A map whose accessors were all functions could still fail there, because every point layer's built-in defaults were compiled; and a constant such as `getRadius: 5` failed validation.
- **Next.js and webpack builds no longer trip over a `data:` reference in the bundle.** A line of ours was built into a 33 KB `data:` address that Next.js refused; with it gone, the workaround of turning off URL parsing for the package is no longer needed.
- **Server-rendered React maps no longer trigger inline style reports.** Under a strict policy, size `<OmMap>` from a stylesheet. Your own `style` prop still appears in the HTML and can trigger a report. The map restores it on hydration in Chromium and Firefox.

### Security
- **MapLibre GL JS is updated to 5.24.1** (CVE-2026-85061: attribution text from a basemap style could carry a script). Update if your maps load a basemap style or attribution text you do not control.
- **Updated the XML parsers behind KML, GPX and WMS** (`@xmldom/xmldom` 0.8.15, `fast-xml-parser` 5.12.1) and `fflate` 0.7.5: a hostile file could make the parser hang the tab.

## 0.17.0 — 2026-12-22

### Added
- **Pick the basemap from pictures.** The `basemap-switcher` widget is now a picture picker: a square showing the basemap in use, which opens a grid with a picture and a name for each basemap. On a phone-sized map it opens as a bottom sheet instead. Up to nine basemaps show at once and a longer list scrolls. It works with the keyboard and with screen readers. Six built-in presets (`liberty`, `bright`, `positron`, `dark-matter`, `voyager`, `osm`) come with their own pictures, which cost no request and work offline.
- **Your own basemaps in the picker.** The new `basemaps` attribute (React: the `basemaps` prop) lists entries with a `label`, a `thumbnail` picture, a `tiles` template to take the picture from, and a `needsKey` flag that shows a "Needs key" badge. `OmMap.registerBasemap()` takes a `thumbnail` too.
- **Open the picker from a button of your own.** Use the `open-basemap-picker`, `close-basemap-picker` and `toggle-basemap-picker` actions, `controller.openBasemapPicker()` and its `close` / `toggle` twins, or React's `useBasemapPicker()`. The map says when it opens and closes: `om-basemap-picker-open` / `om-basemap-picker-close` events, or `<OmWidget onOpenChange>` in React.
- **Put the grid in a panel of your own.** `look="grid"`, `OmMap.mountBasemapGallery(el, map)` and React's `<OmBasemapGallery>` draw the grid alone, always shown, for a settings sidebar or a dialog.
- **`<om-map>` announces a basemap change.** The `om-basemap-changed` event fires however the basemap changed (a pick, an action, a hand edit, undo), as React's `onBasemapChange` already did.
- **Two new examples:** "Pick a basemap" and "Basemap grid in a panel".

### Changed
- **Every `basemap-switcher` already on a page looks different.** The small panel with a radio per basemap becomes the picture square and its popover. The same `options` are offered, a pick does the same thing, and `position`, `order`, `fold` and `title` work as before (`title` is now the popover's heading). Add `look="list"` to keep the radio list.

## 0.16.15 — 2026-12-21

### Added
- **Tools that write OnlyMap pages can name themselves.** An exporter or plugin adds `<meta name="onlymap-generator" content="my-tool/1.2.0">` to the pages it writes, or calls `OmMap.configureTelemetry({ generator: "my-tool/1.2.0" })`, and usage reports carry that label. It names the tool, never the page or its visitors.

### Changed
- **Usage reports can now count developers.** On a local dev server (`http://localhost:<port>`), a report carries a random ID kept in that browser, so we can tell how many people build with the library. It is never created on a published page, so the people who view your maps are never given one, and turning telemetry off globally deletes it. `docs/telemetry.md` has the full rules, and LICENSE.md §11 is updated to match.
- **Reports say which license plan is in use and whether a test tool is driving the page.** The plan was always reported as free before, and test runs could not be told from real use.
- **Links back to nikaplanet.com say where they were clicked.** The badge, the row-limit and expired-key notices and the license-limit messages add fixed `utm_` tags naming that surface and the library version. Nothing about your page goes into the link.

### Fixed
- **Packaged apps are no longer reported as development pages.** A mobile or desktop app serves its pages from `localhost`, so its users were counted as developers, and a country was looked up for their reports, which is meant for development pages only.

## 0.16.14 — 2026-12-18

### Added
- **Edit drawn shapes on `<om-map>`.** On a map with no `editable` layer, the draw widget's Edit button now selects a drawn shape, reshapes it by its corners, moves it and deletes it, each change one undo step, as React's `<OmDrawToolbar>` already did.
- **A history panel of your own.** Every undo step now says what it did ("Hide Coal power stations", "Basemap: positron", "Draw a polygon"). Widget scripts read the list as `ctx.history.steps`, React as `useOmHistory().steps`, each step marked done or undone. Give your own steps a name with `record({ undo, redo, label })`.
- **Hover-style actions that are not undo steps.** `emit(action, payload, { transient: true })` runs an action without adding it to the undo history, e.g. a list row that highlights its feature while the pointer is on it.
- **A crosshair while a tool adds something.** The cursor turns into a crosshair over the map while a drawing tool, a measuring tool or the Text tool is on.

### Changed
- **Placing a text pin no longer opens a dialog.** A text box appears where you click, already focused: press Enter or click elsewhere to add the pin, or Escape to add nothing. "Edit text" still opens the dialog, with its "Hide when zoomed out" option.
- **The draw toolbars show only the buttons their tools can use.** With only Edit and Text there is no Finish or Clear, and Delete removes the selected pin or feature. Save appears when there is something to save.
- **React layers draw in JSX order,** as `<om-layer>` elements draw in document order. A layer rendered conditionally before another now draws beneath it; before, it landed on top.

### Fixed
- **Hiding features with a category filter no longer blanks the layer.** Adding `filter-category` / `filterCategories` to a layer already on the map made the whole layer disappear.
- **`ctx.dataInViewport` and in-view statistics include a polygon you have zoomed into,** even when none of its corners is on screen.
- **Zoom and undo buttons sharing a corner are full size again.** They had shrunk to about 21 px, with undo and redo squeezed side by side; they now stack in one column at the widget size.
- **In React, Ctrl/Cmd+Z works right after clicking one of the map's widgets,** such as a toolbar button.

## 0.16.13 — 2026-12-18

### Fixed
- **LERC-compressed COGs display from the published package.** Their tiles failed to decode outside the development server, because the decoder could not find its WebAssembly file from the background worker.
- **Volume measurement no longer reads 0 m³ when the page is busy.** Elevation tiles that arrived after their timeout were dropped, so the footprint read as having no ground data. A tile that times out is now requested once more.

### Added
- docs/offline.md lists the Content Security Policy a page with COG layers needs.

## 0.16.12 — 2026-12-17

### Added
- **See and lock corner angles while drawing.** The HTML and React toolbars show the angle as you draw. Type any angle from 0° to 180° or adjust it with the scroll wheel, holding Shift for 0.1° steps. Snapping to existing geometry takes priority. Custom toolbars can use the same readout and lock through the drawing API.

## 0.16.11 — 2026-12-17

### Added
- **Everything the HTML map does, React does too.** `@nika-js/onlymap/react` now covers every `<om-map>` capability, and tests compare the two front-ends:
  - **Text pins**: `<OmPin>` children readers can drag, re-word and delete; the Text tool in `<OmDrawToolbar modes={[…, "text"]}>` places new ones (`<OmMap onPinAdd>`).
  - **Editing a layer's own features**: `<OmLayer editable idField onEdit>` and `useOmEdit()` — select, reshape, move, delete, undo, and save through `OmMap.configureSave`. After Edit mode, the draw tools draw new features straight into the layer.
  - **Measuring**: `<OmMeasureToolbar>`, `<OmMeasure>` and `useOmMeasure()` — distance, area, cut/fill volume and elevation profile.
  - **Stories**: `<OmStory story={{ id, steps }}>`, `<OmStoryPlayer>` and `useOmStory()`, on the same engine as `<om-story>` — a seeked frame is pixel-identical.
  - **Every built-in widget**: `<OmWidget type="legend" | "layer-switcher" | "filter" | "basemap-switcher" | "lighting" | "effects" | "clip-box" | "undo-redo" | "ifc-browser" | …>`, the same widgets `<om-widget>` renders; what they change comes back as callbacks (`onToggleLayer`, `onFilterChange`, `onBasemapChange`, …).
  - **Print layouts**: `@nika-js/onlymap/react/cartograph` puts a React map on a print sheet (`<OmCartograph>`, `<OmFrame>`, legend, scale bar, north arrow, atlas, export).
  - **Scene props on `<OmMap>`**: `terrain`, `lighting`, `effects`, `clipBox`, `cameraTarget`, `cameraClearance`, `seaSurface`, `hoverPick`, `pickCursor`, `widgetsDim`, `referenceScale`, `validate`, and the map's events (`onViewChange`, `onLayerError`, `onTilesetLoad`, …).
  - **Sessions**: `<OmSession>` keeps the session in a file or this browser, pins included (`<OmMap onPinsRestore>`).
  - **One undo history**: `useOmHistory()` — the sketch, edits, pins, a clip-box drag and what built-in widgets change, plus `record({ undo, redo })` for your own changes; Ctrl/Cmd+Z on the map walks it.
  - **Validation**: `<OmMap validate>` shows the same error panel as `<om-map validate>`; `OmMap.validateDescriptors()` checks React layers with the HTML validator.
  - **More**: several named sketches (`<OmDraw target>`), feature-anchored overlays (`<OmOverlay anchorLayer anchorFeatureId>`), `<OmLayer onDrag highlightedId>`, `scale()` and `colorRamp()` for function accessors, a Save button on `<OmDrawToolbar save>` (a save dialog where the browser has one; the session beside `<OmSession>`), handles that follow the feature they drag (`<OmHandle at={({ feature }) => …}>`), `<OmMap onBasemapChange>` and `getBasemap()` (what a story step shows, too), and test hooks (`injectMapPoint`, `injectDragPick`).
- **The examples site shows a React version of every example** beside the HTML.
- `<om-widget type="ifc-loader" label="…">` sets the text of its file button.
- **`renderInfo()` on `<om-map>` and in React** says how the map is drawing right now: the renderer and, on a projected map, whether each layer is reprojected on the GPU or the CPU.
- **Zarr v2 stores open**, consolidated or not, including grids stored longitude-first or south-up.
- **Custom widgets read the scene from `ctx.scene`** — basemap, lighting, finish, clip box and hidden widgets, the same on `<om-map>` and in React. The built-in widgets now follow a story step or a reader's clip-box drag on a React map, not only its props.
- `OmMap.registerAction(name, handler, { anyFrontEnd: true })` marks a custom action that needs only the core, so `emit` on a React map runs it too. `controller.getEffectChain()` reads the effect chain back.
- `map.state.load(url, { signal })` takes an `AbortSignal`: a session read the page no longer wants restores nothing. `<OmSession>` uses it, so changing its `src` never lets the older file replace the newer one.

### Changed
- **React and `MapController` maps send the anonymous map-ready usage beacon** that `<om-map>` sends, marked as React or programmatic. `<OmMap telemetry="off">` turns it off for a map and `OmMap.configureTelemetry({ disabled: true })` everywhere; a headless map never sends one. See docs/telemetry.md and LICENSE §11.
- **A React layer expression that does not compile is reported and left out**, as on `<om-layer>`. It used to throw and stop the whole map from drawing.
- `<OmLayer color>` now fills the layer, as `color` does on `<om-layer>`; it used to set only the legend swatch.

### Fixed
- **LZW, ZSTD and LERC GeoTIFFs draw from the published package.** Their decoders failed to load in the built bundle, so those files stayed blank.
- `whenSettled()` waits for a COG whose image is set after the map loads (a STAC click), instead of resolving seconds early.
- A custom fetch set with `OmMap.configureData({ fetch })` receives a text URL for COG requests, as it does for every other request.
- Pixel values read on plain 8-bit RGB COGs; a GeoTIFF positioned by ground control points says so.
- In React: `maxFeatures`, `transforms` and `anchor` on `<OmLayer>` took effect only on `<om-layer>`; a layer-scoped `<OmOverlay>` never closed; image overlays drew with depth testing on; raster legends and flat-colour swatches were missing; a 3D tileset URL was fetched as a document. All now behave as on `<om-layer>`.

## 0.16.10 — 2026-12-16

### Added
- **Open a STAC item's image from React.** `stacImage(selection.object)` gives the clicked item's image as props for a `COGLayer`: `<OmLayer type="COGLayer" {...image.layerProps} />`. It chooses the same asset as the HTML `show-stac-asset` action, opens the item that was clicked even when two collections share its id, and carries the scale and offset the item states (Sentinel-2's files do not hold them). Catalog footprints already loaded in React; now a click can open the picture. See docs/stac.md.

### Changed
- In React, `emit("show-stac-asset")` now says to use `stacImage()` instead of giving a general warning.

## 0.16.9 — 2026-12-15

### Fixed
- **Shapefile export of a large sketch no longer fails.** A layer of more than about 100,000 features threw an error instead of downloading.
- **Pixel inspection on two maps side by side reads each map's own raster.** Two maps built from one page, with the same layer ids, could report the other map's value on a click, and closing one map could stop inspection on the other.
- **Zarr dates select the right slice when they are not written in time order.** The Nth date in `times` is now always the Nth slice, even when the dates run backwards or one cannot be read.
- **Pressing Play on the time slider starts on the first date.** With no time set yet, or a time before the first date, it skipped straight to the second.
- **Playing the time slider no longer fills the undo history.** One step per date pushed earlier edits out; now playback is not an undo step, and moving the slider by hand still is.
- **A new scene whose tiles all fail to load keeps the previous scene on screen** instead of blanking the map.
- **While a scene is switching, clicking it reports the scene you see** on top, not the one being replaced.
- **A failing export is reported.** If a KML, Shapefile or custom export failed, the Export button did nothing and said nothing; now the map's error report and the console say why.
- **In React, a slider that names layers can move a layer that has its own `time`**, as it already could on `<om-map>`.
- **Edit handles follow a shape that is replaced.** In React's Edit mode, replacing the selected shape with a different shape under the same id left handles for the old shape.
- **`snapAt()` and a click at the same pixel now agree** when a layer with `snap="off"` covers another.
- **The swipe divider hides when the only layer it compares is outside its zoom range.**
- **`setTime()` and `setSwipePosition()` called before the map has mounted are kept** instead of lost.
- **A `Date` near 1970 passed as the time is read as that date**, not as a year.
- Shapefile export leaves out shapes the format forbids (a ring with no area, a line of one repeated point); KML export marks points, lines and polygons that carry heights so viewers show them at that height; very long file names are shortened.
- On `MapController`, `emit("undo")` and the other draw actions no longer start the drawing tools on a map that has never drawn.
- Validation warns when a layer's `time-field` cannot fit beside four `filter-fields`, and such a layer is left off the timeline instead of looking as if it followed it.

### Changed
- **A Zarr layer or tile layer with `times` and no map time shows its latest date**, as a COG series already did and where the time slider's thumb sits. It used to show the slice its `select` named, or ask for an empty `{time}`.
- `<OmMap time>` is documented as applied when its value changes (a slider can move the clock away from it), which is how it behaved.
- `<OmDrawToolbar>` export buttons show a registered format's own label.
- `swipe-position`, `max-bounds` and `sync-camera` changes no longer re-read every layer on the page.

## 0.16.8 — 2026-12-15

### Added
- **Drawing in React.** `<OmDraw features={features} onChange={setFeatures} />` and `<OmDrawToolbar />` inside `<OmMap>` give readers the draw tools: points, lines and polygons; Edit mode, where a click selects a shape, its handles reshape or move it and Delete removes it; undo and redo; and export. `useOmDraw()` gives the same state and controls for a toolbar of your own, and `controller.draw` is the form without React. Drawing follows the map's `snap`, including to shapes already drawn.
- **Swipe comparison.** Put `swipe="left"` on one layer and `swipe="right"` on another and readers drag a divider across the map to compare them — two dates of one satellite image, before and after — in a single map. It works with mouse, touch and the keyboard, on tilted or rotated maps, with or without a basemap. Set or read the divider with `swipe-position`, `setSwipePosition()` and the `om-swipe-changed` event; in React, `<OmLayer swipe>` and `<OmMap swipePosition onSwipe>`. Heatmap, hexagon and grid aggregation layers, and layers draped on terrain, are not split; validation says so.
- **One time control for several layers.** Set `time` on the map and every layer that takes a time follows it: rows with a timestamp (`time-field`), a dated series of COG files, a Zarr cube's time dimension and `{time}` tiles. Layers with different dates stay in step. See [docs/time.md](docs/time.md).
- **COG scene series.** Give a `COGLayer` its dated files (`scenes`, or `{time}` in `src` with `times`) and the timeline switches scenes. The scene on screen stays until the next one has loaded.
- **The time slider can drive the whole map.** With no `layer` it moves the map's time, or just the layers listed in `layers`.
- **Time in React.** `time` and `onTimeChange` on `<OmMap>`, a ready-made `<OmTimeSlider>`, and `setTime` / `getTime` / `getTimeline` on the controller. On `<om-map>` the same clock is `map.time`, `map.setTime()` and the `om-time-change` event. Undo and story steps follow the map's time.

### Changed
- A `{time}` tile layer with no `time` of its own now takes the map's time when one is set.
- On `MapController`, the draw actions (`emit("draw-mode", { mode })` and the rest) and `undo` / `redo` now act on the map's sketch. They used to log a warning and do nothing.

## 0.16.7 — 2026-12-15

### Added
- **Drawing snaps to what you have already drawn.** With `snap` on the map, a vertex placed with the draw or measure tool now lands exactly on a corner, edge or midpoint of a shape drawn earlier in the same sketch, and on a vertex already placed in the shape being drawn. A new polygon can share a border with its neighbour, and a line can end on its own first point. It needs no extra layer.
- **Snapping in React.** `<OmMap snap="vertex edge midpoint" snapTolerance={12}>` snaps the points your own drawing tool captures. `onMapPoint` reports every click and hover coordinate, already snapped, and `onSnap` says what the pointer snapped to, so you can draw your own marker. From code: `controller.setSnap()`, `getSnap()` and `setSnapSuspended()`.
- **Ask where a point would snap.** `map.snapAt([x, y])` on `<om-map>`, and `controller.snapAt([x, y])` in React, return the snapped position, what it snapped to and the layer, or `null`, for a drag or pointer handler of your own.

### Fixed
- **Holding Space to place a point without snapping now works while drawing.** It was ignored once the map had been clicked, because the map's canvas then held the keyboard focus.

## 0.16.6 — 2026-12-15

### Added
- **Export drawings as KML or Shapefile.** GeoJSON export is built in; KML and Shapefile are optional drivers, so a page that never exports them never downloads their code. Register them once: `import { kmlFormat, shapefileFormat } from "@nika-js/onlymap/export-formats"`, then `OmMap.registerExportFormat(kmlFormat)` and `OmMap.registerExportFormat(shapefileFormat)`. After that `<om-widget type="draw" export-formats="kml shapefile">` adds a button for each, the `draw-save` action takes `as: "kml"`, and `OmMap.exportFeatures(features, "shapefile", { name })` downloads any GeoJSON features your code holds, which is the route in React. A Shapefile download is a ZIP with one layer per kind of geometry. The format's own limits apply: no heights, attribute names cut to 10 characters, text cut at 254 bytes. KML carries shapes, heights and properties, without styling. Neither driver adds a library.
- **Your own export formats.** `OmMap.registerExportFormat({ name, extension, mime, encode })` adds any other format, with whatever library you choose; `OmMap.encodeFeatures(...)` returns the file without downloading it.
- **Pixel inspection on Zarr layers.** A click, a hover and `pickAt` on a `ZarrLayer` now report the stored value under the pointer for the slice on screen, as they do on a `COGLayer`, on `<om-map>` and on `MapController`. A float64 or integer store reports its exact number. A value counts as NoData when it equals the layer's `nodata` or is NaN; the store's fill value is not used, because it defaults to 0. `identify="off"` turns inspection off.
- **Keep the camera inside an area.** `<om-map max-bounds="west,south,east,north">`, and in React `<OmMap maxBounds={[w, s, e, n]}>` or `controller.setMaxBounds()`. The centre of the view cannot leave the box by drag, wheel, pinch, keyboard or double-click, and `flyTo` and the other programmatic moves land on the nearest point inside. It limits the centre, not the edges of the view, so the reader can still see a little past the box. Works with or without a basemap and on projected maps, and changes apply at once.
- **Two maps that move together.** `sync-camera="<id of another map>"` on one `<om-map>` links the pair for a side-by-side comparison: moving either moves the other, on every frame of the gesture. In React, `<OmMap syncCamera={otherController}>` or `syncCameras(a, b, ...)`, which also links three or more. Each map keeps its own zoom, tilt and area limits.

### Changed
- **Zarr layers keep each loaded tile's values in memory**, which is what inspection reads. This is the same trade `COGLayer` makes, and the tile cache budget counts it. Set `identify="off"` on a Zarr layer to keep memory as it was.

## 0.16.5 — 2026-12-14

### Added
- **Camera limits and double-click zoom from React.** `<OmMap minZoom={12} maxPitch={45} doubleClickZoom={false}>` does what `min-zoom`, `max-pitch` and `double-click-zoom` do on `<om-map>`, and changing a prop applies at once. Without JSX: `controller.setMinZoom()`, `setMaxPitch()` and `setDoubleClickZoom()`, or the same names as `MapController` options. With `controller.ready` and `controller.isReady()` for readiness, an application has no reason to reach into the library's internals for these.

### Fixed
- **`double-click-zoom="false"` now holds when the map also has `min-zoom` or `max-pitch`.** On a map without a basemap, two clicks in the same instant (which a test script produces, not a person) could still zoom.

## 0.16.4 — 2026-12-14

### Added
- **Drag handles in React.** `<OmHandle at={position} onDrag={(e) => setPosition([e.position[0], e.position[1]])} />` puts a handle on the map that a reader drags: move a marker, resize a radius, lift a height. It works like an input: `at` says where the handle sits, `onDrag` says where it was dragged, and your own state moves it, usually the same state that feeds an `<OmLayer>`. The map does not pan under a drag, Escape cancels it (restore your state in `onCancel`, from the event's `startPosition`), and handles are real buttons, so Tab and the arrow keys work. It takes `axis`, `step`, `snap`, `look`, `name` and `guide` as on `<om-map>`.
- **`controller.handles` on `MapController`**, the same handles without JSX: `controller.handles.add({ at: () => position, drag: (e) => … })`. On React and `MapController` a handle reports the drag and the application moves its own data; changing a feature of an editable layer from a handle (`target`, `commit()`) and the undo history remain `<om-map>` features.

### Fixed
- **A handle added while the map is still loading now sits in the right place.** A handle added before the map had taken its size on the page stayed where the small default canvas put it until the camera next moved. Handles now move into place when the map changes size, on `<om-map>` too.

## 0.16.3 — 2026-12-14

### Added
- **Rasters behind a login.** The headers, credentials and custom `fetch` given to `OmMap.configureData` now go with every request a `ZarrLayer` makes for its store, as they already did for data files. A custom `fetch` now carries a `COGLayer`'s range requests too, so signing, a proxy or a token refresh written once covers images as well.
- **Rasters on a closed network.** `OmMap.configureCrs({ online: false })` now also stops a `COGLayer` or `ZarrLayer` asking epsg.io what its file's coordinate system is. A raster in a bundled system (every UTM zone, British National Grid, SVY21 and the other national grids) or one you registered with `OmMap.registerCrs` opens with no request; any other is an error that names the fix.
- **A memory and request budget for each raster layer.** `max-cache-size` sets how many tiles a `COGLayer` or `ZarrLayer` keeps after they leave the view, `max-cache-bytes` sets the same limit in bytes, and `max-requests` sets how many tile requests run at once. On a map with many overlapping rasters, a small `max-cache-size` keeps graphics memory down: 20 overlapping images held 236 MB by default and 82 MB with `max-cache-size="4"` and `identify="off"`.
- **Point a layer at a STAC API search.** `data="https://…/search?collections=…&bbox=…&limit=500"` (or one collection's `…/collections/<id>/items`) draws the items the API answers with. The map follows the API's own "next" links until the layer holds `max-features` items, and the `load-more` action or `map.loadMore()` loads the next page, as for a catalog. Put `limit=` in the URL: many APIs send 10 items at a time unless asked. Pointing `data` at an API's root address still draws nothing, and the warning now names the search address to use. Not supported: an API that only gives its next page to a POST request.
- A new guide, "Restricted and offline networks" (`docs/offline.md`), lists every request the library makes on its own and the switch for each.

### Changed
- **If your page gives `OmMap.configureData` a custom `fetch`, it is now called for `COGLayer` and `ZarrLayer` requests as well.** It receives `(url, init)` with the reader's own headers in `init` (a `Range` header, for an image), so pass `init` through. `headers` and `credentials` now apply to `ZarrLayer` stores under the same rules as images: a plain `headers` object goes to the page's own origin only, and a request that carries a login does not follow a redirect. A page that configures none of these is unaffected.
- **A coordinate system you registered with `OmMap.registerCrs` is now used for rasters too.** Before, a `COGLayer` or `ZarrLayer` in that system looked the code up online and ignored your definition.
- **A STAC API search URL now loads past the API's first answer**, up to `max-features` items. It makes more requests than before, and the map counts as ready after the first page.

## 0.16.2 — 2026-12-14

### Added
- **Text pins: short labels at points that go everywhere the map goes.** `<om-pin position="[lng, lat]" text="Main gate">`, written inside `<om-map>`, draws a label with a dot on its point. Unlike an `<om-overlay>`, it is part of the picture: it appears in `snapshot()`, the SVG export (as real text with its box), printed and exported cartograph sheets, and recorded video. Style it with `size` (pixels, `pt` or `mm`, so it prints at a fixed size), `color`, `background` (or `none`), `border-color`, `font-family`, `font-weight`, `align` and `offset`; a newline in `text` (`&#10;`) starts a new line, and long lines wrap. `visible-zoom-range` hides a pin when zoomed out. On terrain a pin stands on the ground, upright and always on top; `position="[lng, lat, 40]"` lifts it 40 m. Pins work on projected (`crs=`) maps too, but not on a globe. A pin in a web font waits for the font, so recordings never show a stand-in font.
- **Readers can annotate the map.** Add `text` to the draw widget's `modes` (`modes="edit text"`): click the map, type, press Enter, and a pin lands there. Drag a pin to move it (by mouse, finger, or the arrow keys on a selected pin), double-click it or press Enter to change its text, and press Delete to remove it. Clearing a pin's text deletes the pin. "Add here" places a pin at the centre of the map, and "Move" then a tap moves the selected pin without dragging. Edit mode moves, edits and deletes pins too. Every change is one undo step. Readers can change only pins marked `editable`; the pins they add are, and by default they hide when zoomed out three levels past where they were placed (the text dialog shows this, and the reader can turn it off). Screen readers can read every pin, and changes are announced.
- **A reader's pins are saved with the rest of the session.** With `<om-state>` on the map, pins a reader added, moved, edited or deleted come back when the page is opened again, from the session file or from the browser. If the page's author has changed a pin since, the author's version is kept and the map says so.
- **Pins for React and apps without HTML markup.** `controller.setAnnotations([{ position, text, … }])` draws the same pins from plain objects (an `<om-pin>`'s attributes in camelCase); in React, call it on the `<OmMap>` ref. These pins are for display only.
- **Add a pin from your own code** with the `add-annotation` action: `ctx.emit("add-annotation", { position: [lng, lat], text: "Check drainage" })` adds an editable pin, as the Text tool does.
- `OmMap.snapshotAnnotations(html)` lists a page's pins with their text, the lines they break into, their style and any problems, for tests that check pages built with OnlyMap.
- New example: "Annotate a site plan".

### Changed
- **`map.state.keys()` and `map.state.get()` now include the built-in `"annotations"` part**, on every map, with or without pins. `om-state-changed` fires with `key: "annotations"` when a reader changes a pin.
- On a map with pins, `whenSettled()` and `snapshot()` also wait, for up to 10 seconds, for the pins' fonts and their ground on terrain. Maps without pins capture exactly as before.

### Fixed
- **Exported `TextLayer` labels now match the screen.** The SVG export now includes a label's background box, its line breaks and wrapping, its font weight and its rotation. Which labels appear is unchanged, but an exported file can look different from one exported before.

## 0.16.1 — 2026-12-14

### Added
- **Point a layer at a STAC catalog.** `<om-layer type="GeoJsonLayer" data="./catalog.json">` draws the footprint of every item the catalog links to; nothing else in the markup says "STAC". A single item, a saved search result (an ItemCollection) and a stac-geoparquet file load the same way. It works for a catalog that is not on the internet: one served from a laptop, a network drive or an office server. STAC API search endpoints are not supported.
- **A click opens an item's image.** The new `show-stac-asset` action points a `COGLayer` at the image of the item that was clicked: `<om-behavior on="click" layer="scenes" action="show-stac-asset" target="image">`. It takes the item's overview or visual image, or the one you name with `asset="red"`, and copies the scale and offset the item states into `band-scale` / `band-offset`, which band math needs for imagery such as Sentinel-2. A hidden `COGLayer` may now be written without `src`, to wait for that click.
- **STAC fields with a colon can be styled and labelled.** `eo:cloud_cover` is also available as `$eo_cloud_cover` and `{{eo_cloud_cover}}`, and `$collection` is the item's collection. The original names are kept, and a layer saved after editing does not write the copies to the file.
- **Large catalogs load a page at a time.** A catalog loads 2,000 items (`max-features` changes that) and says when more remain. The `load-more` action, or `await map.loadMore("scenes")`, loads the next page, taking the collections in the current view first. A layer holds up to 20,000 items; for a larger catalog, load all its items from one stac-geoparquet file.
- **Images behind a login draw.** The headers and credentials given to `OmMap.configureData` now go with a `COGLayer`'s requests too, not only with data files.
- A new guide, "STAC catalogs" (`docs/stac.md`), covers all of this and what a local server must do: answer Range requests (`npx http-server --cors` does; Python's built-in `http.server` does not). New example: "Browse a STAC catalog".

### Changed
- **If your page calls `OmMap.configureData` with `headers` or `credentials`, they now apply to `COGLayer` images as well.** A plain `headers` object is sent to images on the page's own origin only; to send a header to an image on another host, give `headers` as a function of the URL. An image request that carries a header or credentials does not follow a redirect, so a login never reaches another host; an image whose address redirects then fails to open, and the error says so. A page that sets neither is unaffected.

## 0.16.0 — 2026-12-14

This release changes a few existing behaviours (listed under Changed). They all land together so the next releases can add features without breaking anything.

### Added
- **A reader's work survives closing the page.** Put `<om-state></om-state>` inside `<om-map>` and load the small extension script (`@nika-js/onlymap/state`): drawings, edits to `editable` layers, the camera, layer toggles and filters, and story positions are kept in a file beside the page (`site-plan.html` → `site-plan.state.json`) and restored on open. `autosave` writes it through your `OmMap.configureSave` handler. `<om-state storage="browser">` keeps it in the browser instead — no server, no handler. From script: `map.state.get()`, `map.state.set(session)`, `map.state.load()`, `map.state.save()`, and `map.state.register(part)` so your own widget's state joins the session.
- **Saved edits still fit after the file changes.** Edits now find their features by `id-field="<property>"`, else the features' own ids, else a fingerprint — so a session saved last week restores onto this week's file, and `map.reloadLayer(id)` keeps unsaved edits. Where the file changed the same feature, the file wins and the edit is reported.
- **Band math on rasters.** `index="ndvi"` (also `ndwi`, `ndmi`, `nbr`, `ndsi`, `savi`, `evi`, `vari`) or your own `expr="($nir - $red) / ($nir + $red)"` turns a `COGLayer`'s bands into one value per pixel, coloured and legended like a single band. `band-names` names the bands; `band-scale` / `band-offset` convert raw values first (Sentinel-2 needs them). Changing the formula repaints from tiles already loaded, and clicking a pixel reports the computed value. The new "Compute a vegetation index" example is a playground: type a formula and the map redraws.
- **Build your own edit tools with `map.handles`.** Put a draggable handle on the map, say how it moves (`"ground"`, `"up"`, or a direction) and what a drag does: raise a footprint into a block, turn it, resize a catchment, slide a valve along a pipeline. Whatever your `drag` function returns is previewed live in the layer's own styling, becomes one undo step on release, and is put back by Escape. Handles are real buttons, so Tab and the arrow keys work, and they work by touch. The new "Build your own edit tools" example builds four tools this way.
- **Edit drags snap.** With `snap` set on the map, a dragged corner lands on nearby corners, edges and midpoints, and a moved shape snaps by its corner nearest the pointer. Hold Space to turn it off for one drag.
- `<om-map double-click-zoom="false">` stops double-click zooming, so your page can use the gesture itself.

### Changed
- **The draw widget's `autosave="key"` is removed.** Use `<om-state storage="browser">`, which keeps the whole session, not only sketches. Validation reports the old attribute with the replacement; at runtime it warns and saves nothing.
- **On a map with `<om-state>`, the draw widget's Save saves the session**, and a new Export button writes the sketch as GeoJSON. Without `<om-state>`, Save writes the GeoJSON as before.
- **`map.reloadLayer(id)` no longer asks** before reloading a layer with unsaved edits: it reloads and re-applies them. Pass `{ discardEdits: true }` to drop them, as before.
- **`OmMap.configureSave` handlers now receive two kinds of request.** Check `req.kind`: `"layer"` (an edited layer, as before) or `"session"` (the session file, when the page uses `<om-state>` or `map.state.save()`).
- **`map.state.get("edits")` has a new shape** (`v: 2`): each change names its feature by id or fingerprint, not by row position. Values saved by 0.14 and 0.15 still restore with `map.state.set`.
- **`om-state-changed` now also fires for the camera (`view`), display changes (`overrides`) and story position (`story`).** A listener that assumed sketches or edits should check `event.detail.key`.
- **`{{value}}` in a raster's click popup is the value the map shows**: the band chosen with `bands="N"`, or the computed value with band math. It used to be band 1 always.
- **Editing very large layers is about ten times faster.** A change to a layer with hundreds of thousands of corners used to freeze the map for most of a second.
- `map.state.register` refuses the names `annotations` and `handles`, which are kept for the library.

### Fixed
- **A GeoTIFF on a server that ignores Range requests now says why it is blank.** Python's built-in `http.server` is one such server: files over 1 MiB could not be read, and the map showed nothing and said nothing. The error now names the cause and the fix (`npx http-server`, `npx serve`), in validation and in the console.
- A `COGLayer` no longer goes blank when its last styling attribute (`bands`, `colormap`, …) is removed.
- A raster with an automatic colour range keeps its legend ramp when another of its attributes changes.

## 0.15.0 — 2026-12-10

### Changed
- **Built on deck.gl 9.4.** If your app ships its own deck.gl alongside OnlyMap, move every `@deck.gl/*` and `@luma.gl/*` package to exactly 9.4.2 — the two copies must match, or the page fails to start.
- **Terrain looks taller when zoomed out.** Below zoom 12 relief used to be drawn too flat, and its height jumped as you zoomed past 12. It now keeps its true height at every zoom — about 1.4× taller than before at 46° latitude, 2× at 60°. If you raised `terrain-exaggeration` to make up for it, lower it again.
- The single-file bundle is about 0.7 MB larger.

### Fixed
- **Rasters (`COGLayer`, `ZarrLayer`):** no more jitter when zoomed far in; long sessions no longer leak graphics memory with every tile; NaN pixels count as nodata; transparency comes from the file's own alpha band; GeoTIFFs that store each band separately now render; and tiles load faster, with neighbouring reads combined into one request.

## 0.14.0 — 2026-12-10

### Added
- **Readers can edit the features of a loaded file.** Add `editable` to an `<om-layer>` and `edit` to the draw widget's `modes`: click a feature to select it, drag a corner to reshape it, drag the shape to move it, press Delete to remove it. After that, the Polygon, Line and Point tools draw new features straight into the same layer. Every change is one undo step, heights are kept, and the file itself is never touched until you save. Works for anything loaded whole as features — GeoJSON, shapefile, KML, GPX, FlatGeobuf, GeoParquet — with or without a basemap, and on touch screens.
- **Save edits back to your own storage.** The widget's Save button offers "Save a copy" (a GeoJSON download) and "Overwrite the original", which calls a handler you register once with `OmMap.configureSave`. It receives the edited features, the layer, the file's URL, its format and its ETag (for an `If-Match` upload); throw from it and the edits are kept. Once a save succeeds, undo stops there. Leaving the page with unsaved edits warns first. `map.saveEdits()` does the same from script.
- **Reload a layer without reloading the page.** `map.reloadLayer(id)` (or the `reload-layer` action) fetches the file again, bypassing the browser cache, and shows the new rows with the camera, filters and styling unchanged — for when your app knows the file changed. It asks before throwing away unsaved edits, and a failed fetch changes nothing.
- **Save and restore the user's sketches yourself.** `map.state.get("draw")` returns every sketch, `map.state.set("draw", saved)` puts them back (even before the map is ready), and the new `om-state-changed` event says when they changed and why — an edit, an undo, or your own restore. Bad data is reported, never thrown. Edits to loaded layers are readable the same way under `"edits"`. `MapController` has the same `state`, `onStateChange` option and `state:<key>` store, ready for parts that come to it later.

### Changed
- **Sketches belong to one map.** Two maps on a page that both use `draw:sketch` now hold two separate sketches; before, the second map saw the first one's shapes.
- **Drawn features get ids that stay unique** (`draw-` plus 16 hex digits) instead of `draw-1`, `draw-2`…, so saved sketches can be combined without clashing. A restored feature keeps its id.

## 0.13.7 — 2026-12-08

### Fixed
- **License keys now work for maps embedded in an `<iframe srcdoc>`** — how documentation sites, notebooks and CMS pages show a live map. A key for your domain previously never matched there, so the badge stayed on your own site; the map now counts as the site that embeds it. As a result, an unlicensed embed on a live site now gets the free-plan limits, like the page around it. Iframes sandboxed without `allow-same-origin` can't be licensed.

## 0.13.6 — 2026-12-04

### Added
- **An expired license key now says so on the map.** Visitors see a dismissible notice — "Your API key has expired, please contact us if you wish to renew it." — instead of the map quietly returning to the free plan. One dismissal covers every map on the page. Keys that are malformed or for another domain still only warn in the console.

## 0.13.5 — 2026-12-03

### Added
- **Show features only from a zoom level of their own.** `min-zoom-field="minzoom"` hides each row until the map is zoomed in to that row's value — big cities from the start, villages only up close. It runs on the GPU, so zooming never touches the document, undo history or `ctx.stats`. Rows with no value always show.
- **Keep helper layers out of the legend.** `listed="false"` leaves a layer out of the legend and layer-switcher widgets.

### Fixed
- Labels that follow a line (`TextOnPathLayer`) now honour `filter-*`.
- `populate` animates the right filter when an earlier `filter-fields` entry has no range.
- A `MapController` layer that brings its own `DataFilterExtension` now gets one sized to its filters, instead of drawing wrongly.
- SVG snapshots leave out layers outside their visible zoom range, as the map does.

## 0.13.4 — 2026-11-03

### Added
- **WMS layers in any coordinate system.** A WMS that offers no Web Mercator works with `{bbox-epsg-XXXX}` in its own CRS (`CRS=EPSG:25832&BBOX={bbox-epsg-25832}`): each tile asks for the area it covers there, with the axis order the request version expects, and the picture is warped into place.
- **WMTS on national grids.** Tiles published only on a national grid (swisstopo, PDOK, MML, AdV) draw with `{TileMatrix}/{TileRow}/{TileCol}` and a `tile-matrix-set` — the TileMatrixSet JSON from the service's capabilities works as is — on Web Mercator and projected maps.
- **Live features from WFS, OGC API Features and ArcGIS FeatureServer.** Put `{bbox-crs84}` (or `{bbox-epsg-4326}`) in a GeoJSON layer's `data` and it loads the features in view, again when the map moves elsewhere, following each service's paging up to `max-features`.
- **PMTiles.** `data="./tiles.pmtiles"` reads a single-file tile archive, vector or raster.
- **Vector tiles in their publisher's style.** `vector-style="…/style.json"` on an MVTLayer draws it with the style's colours, line widths, filters, zoom rules and labels.
- **Leaflet `{s}` subdomains and time-enabled WMS.** `{s}` spreads tiles across `subdomains`; `{time}` is filled from the layer's `time`, which the `time-slider` widget's new `times` mode steps through, play and scrub included.
- **Tile servers without cross-origin permission still show.** When a server refuses cross-origin reads but its tiles load as plain images, they are drawn that way under the map (`cors-fallback="off"` opts out).
- **A layer error event.** `om-layer-error` fires whenever a layer's tiles or features fail — validating or not — so a page can tell its readers a layer is missing; `MapController` has the `onLayerError` twin.

### Fixed
- Tile services whose addresses carry no file extension (ArcGIS caches, Google-style URLs) now draw; they used to load and show nothing.
- `{-y}` (TMS) tile addresses now load.
- The scale bar showed distances twice too long; it now measures the map's own projection, on projected maps too.
- `whenSettled()` now waits for tiles to finish drawing, so captures, prints and thumbnails no longer miss them.
- Clicking a cluster bubble now zooms exactly to where it splits, and the `expand-cluster` action works again.
- A layer's old tile errors are withdrawn once its `data` is fixed.

## 0.13.3 — 2026-11-02

### Added
- **WMS layers as tiles.** A raster `TileLayer` now fills `{bbox-epsg-3857}` (each tile's Web Mercator extent), `{width}` and `{height}` (its `tile-size`), so a WMS GetMap request works as a tiled layer: `data="…/wms?…&FORMAT=image/png&CRS=EPSG:3857&WIDTH={width}&HEIGHT={height}&BBOX={bbox-epsg-3857}"`. It works on projected maps too, and in cartograph frames.
- **Quadkey tile services.** `{quadkey}` addresses Bing-style tiles.
- **Tile failures reach the page.** A tile that fails is left empty while the rest of the map draws, and the cause is reported once per layer on `om-validation-error`: a server that refuses cross-origin requests, an HTTP error, or a WMS error message, quoted.
- **Tile templates are checked.** Validation names any token the map cannot fill, such as Leaflet's `{s}` or QGIS's `{q}`, which used to be requested literally.

## 0.13.2 — 2026-10-20

### Added
- **Dive below sea level.** `camera-target="terrain"` makes the camera orbit the ground under the view centre, so zooming in descends into a canyon or onto a seabed. `camera-clearance="15"` keeps the eye that many metres above the ground, for gestures, flights and the zoom buttons alike.
- **`map.getCamera()`** reports the camera's `altitude`, the `targetElevation` under the view centre and the `clearance` above the ground, in true metres, for a depth or altitude gauge. `om-view-changed` carries the same three values.
- **A keyless bathymetry preset:** `terrain="seascape"` draws the seafloor worldwide (GEBCO), with regional surveys up to zoom 14.
- **Several DEMs on one map.** Rank `<om-terrain>` children in `terrain="survey, context"`: the first-ranked source wins inside its `extent`, and the ground is shared cleanly between them, with no z-fighting and no need to push one dataset down to hide it.
- **Your own survey, with its gaps and datum.** `nodata="-32768"` turns a survey's empty cells into holes that show the next source, colour and height. `vertical-offset` corrects a datum difference between sources. On a single DEM they are `terrain-nodata` and `terrain-vertical-offset`.
- **`npx onlymapjs inspect-terrain page.html`** (or `await map.inspectTerrain()`) reads your terrain tiles and tells you which `vertical-offset` and `nodata` to set.
- **`npx onlymapjs dem-tiles survey.tif --out tiles`** turns a GeoTIFF DEM into terrain tiles and prints the `<om-terrain>` line to paste. It needs the `geotiff` package installed.
- **Imagery sharper than the DEM:** `texture-max-zoom` keeps draping imagery at its own zoom over a coarser elevation grid.
- **Seeing that it is under water:** `terrain-tint="depth"` shades the seabed by depth, `terrain-tint="slope"` colours ground by steepness, and `sea-surface` draws a translucent plane at sea level. `terrain-texture-mask="land"` keeps imagery on the land with the seabed bare, and `"sea"` does the reverse.
- **Terrain presets credit their data** on the map, in `attributions()` and on cartograph sheets.
- **A new example, *Dive the seafloor*:** Monterey Canyon, a survey over a regional grid, rebuilt in markup with no workarounds.

### Changed
- **`mapterhorn` no longer drapes satellite imagery.** Its imagery source now serves a watermark without a key.
- **`getViewState()` returns only the five camera fields** (longitude, latitude, zoom, pitch, bearing). Internal renderer values no longer leak into it, the React adapter or snapshots.

### Fixed
- **Markers and 3D models over ground below sea level now stand on it.** They drew at sea level, because the terrain's height map could not hold a negative height.
- **No more thin cracks between terrain tiles** where neighbouring tiles load at different zooms.
- **Draped tiled layers no longer drop tiles over high ground.** They were culled as if the ground were at sea level.

## 0.13.1 — 2026-10-16

### Fixed
- **A cartograph sheet now prints the basemap credit for every keyless preset.** A sheet whose live frame showed `dark-matter`, `positron`, `voyager`, `liberty` or `bright` printed no credit, and freezing the frame kept none, so exported and static sheets went out uncredited. Those presets carry their credit in each tile source's own metadata, which arrives after the style has loaded; the sheet now reads it from the loaded source and follows it when it arrives. Maps on their own were never affected.

## 0.13.0 — 2026-10-15

### Added
- **Projected maps are drawn by the GPU.** On a `crs` in the Transverse Mercator/UTM, Albers, Lambert Conformal Conic or Lambert Azimuthal Equal Area families — British National Grid, any UTM zone, NZTM, SVY21, CONUS and Australian Albers, Lambert-93, LAEA Europe, and grids on other ellipsoids or prime meridians — every point is placed by the graphics card, within a quarter of a pixel of proj4, on real GPUs and in software rendering alike. Layers keep their longitude/latitude, so the map draws as fast as in Web Mercator. Other projections draw as before, on the CPU. `OmMap.configureCrs({ gpuProjection: false })` turns the GPU path off.
- **`crs` is live.** Change it on a mounted map — the attribute, the `set-crs` action (`{ crs: "mercator" }` goes back), `MapController.setCrs`, or React's `crs` prop — and every layer re-projects in place with the camera where it was; a story step can switch the sheet's projection, and undo restores it. Between two GPU-drawn grids nothing is re-projected at all (polygon fills are triangulated again), and tiled layers keep the tiles they have. A `crs` that cannot resolve is reported and the map stays as it was.
- **Vector tiles on any projected map.** `MVTLayer` now works under every `crs`: each tile is cut to its edge, projected and triangulated off the main thread, so panning costs what it does in Web Mercator and a tile never freezes the page as it arrives. A `crs` switch rebuilds cached tiles without fetching them again.
- **A vector basemap on a projected map.** `basemap="positron"`, `"liberty"` or `"bright"` on any `crs` draws OpenFreeMap's vector tiles in the projection, in the preset's colours — land, water, parks, buildings, roads, rail, boundaries; no labels yet — credited automatically. Switching the preset recolours in place.
- **`color-domain` on `ScreenGridLayer`** fixes the value range its colour scale spans, as the other aggregation layers already allowed; it also makes a busy map pan more smoothly, since the layer no longer re-reads its range from the GPU on every camera move.
- **Two new examples:** *Switch the projection* (Singapore baselines measured in every plane against the WGS84 ellipsoid) and the *Projected map debugger* — every layer type on every projection family, with a readout of how each is drawn.

### Changed
- **A geographic `crs` (`EPSG:4326`, NAD83, ETRS89, a `+proj=longlat` definition) is a warning, not an error.** It draws as plate carrée — one scale in degrees on both axes, as QGIS or ArcGIS draw an unprojected layout — which is exactly what a cartograph copying such a layout needs; the warning names the longitude stretch at your centre latitude. It used to be refused outright, and only for three codes.
- **Relief, image tiles and vector tiles on a projected map load only the tiles that meet the view.** Panning a projected map fetched and drew about two and a half times the tiles it showed.

### Fixed
- **A country straddling a projection's seam no longer draws as a wedge across the map.** On CONUS Albers, Russia reached across Hudson Bay and the Arctic; polygons and lines are now cut at the seam, for GeoJSON and for CSV rows with `get-polygon`/`get-path` alike, each piece keeping its properties.
- **Polygons far from a projection's central meridian draw with solid fills** instead of fans of overlapping and missing triangles.
- **Data past a projection's range no longer breaks a whole layer, and never draws a line across the gap.** A Transverse Mercator map with world data in it works in Firefox, where it failed with "invalid array length" (ContourLayer) and "source array is too long" (TripsLayer).
- **Image tiles past a projection's range no longer throw** ("Illegal attribute generated for positions") when switching to some projections, and no longer draw the far side of the world folded over the near one.
- **Scrolling a projected map with a vector basemap no longer logs "Picked non-existent layer".**
- **A `crs` switch that fails leaves the map as it was** — including a map with a MapLibre basemap, which went blank — and keeps reporting its previous `crs`.
- **A heatmap on a GPU-drawn projected map panned at 4 frames a second**; it draws at full speed again.
- **The world-countries example data drew wedges over the Arctic** on every projection: islands were recorded as holes of one polygon. Repaired.

## 0.12.1 — 2026-10-12

### Fixed
- **The library reports its own version correctly.** 0.12.0 identified itself as 0.11.11 — to anything that reads the runtime version, and in its usage reports — and its package shipped without the 0.12.0 changelog entry. Both are right in 0.12.1; nothing else changes.

## 0.12.0 — 2026-10-09

### Added
- **Data in any coordinate system lands in the right place.** Files in a national grid, State Plane or UTM zone — eastings and northings in metres — are converted to longitude/latitude as they load, instead of drawing in the ocean. A file that names its own system needs nothing: a shapefile's `.prj`, a FlatGeobuf or GeoParquet header, or a GeoJSON `crs` member is read automatically. For a CSV, or to override the file, declare it on the layer: `<om-layer crs="EPSG:27700">`. Common grids and every UTM zone are built in; any other EPSG code is looked up at epsg.io once (`OmMap.configureCrs({ online: false })` turns that off). GeoParquet in a local grid now loads instead of being refused. Coordinates that cannot be degrees, with no system named, are reported rather than drawn somewhere wrong.
- **Satellite and other image tiles on a projected map.** On a map drawn in a real projection (`crs="EPSG:27700"` on `<om-map>`), an image `TileLayer` (`…/{z}/{x}/{y}.png`, `.jpg`, `.webp`) is now warped into the projection and lands within a pixel of where it belongs — so a projected map can have a satellite or OpenStreetMap backdrop. `basemap="satellite"` itself stays a validation error there, and its fix is that imagery written as a layer, plus its credit line.
- **A globe (preview).** `projection="globe"` on a map with a basemap draws the Earth as a sphere you can spin; zoom in and it becomes the ordinary flat map. Layers, data and the camera are written exactly as before, it switches live (the attribute, the `set-projection` action, `MapController.setProjection`, or React's `projection` prop), overlays on the far side hide, and a click in space reports no coordinate. A globe is drawn flat-on and north-up, and text, icon, arc and heatmap-style layers cannot draw on it yet — validation says so, with a fix.
- **Two new examples:** map British National Grid data on a satellite map and on a map drawn in the grid itself, and spin a satellite globe with great-circle routes.

### Fixed
- **Relief on a projected map sits where it belongs.** It was drawn a few pixels south of its true position at low zoom.
- **A mouse-wheel zoom on a map with a basemap now reports itself as the user's move.** `om-view-changed` said `"programmatic"` for it, so apps (and linked maps) that only follow user moves missed it.
- **A fixed-position `<om-overlay>` on a map with a basemap shows as soon as the map loads**, instead of staying hidden until the first pan.
- **The live validation report now includes the map's own checks** — basemap, projection and widget-placement problems on `<om-map>` itself appeared in the static validator but were left out of the on-page panel and `getDiagnostics()`.
- **No more "renders nothing" warning for a widget that holds its own HTML.** An `<om-widget>` with no `type` but its own content renders that content; only an empty one is flagged.

## 0.11.11 — 2026-10-08

### Fixed
- **The `osm` basemap now draws in a map opened from disk.** OpenStreetMap's tile server refuses requests it cannot tie to a website, and answers with an "Access blocked" picture tile that arrives as a normal 200 — so an exported map opened from a file showed a grid of them in Firefox, and in Chrome after a hard reload or with DevTools' cache disabled, while Safari was fine. Tile requests to OSM now carry the `X-Requested-With` header OSM's own guidance asks for in that situation, which its servers accept. Other tile servers are untouched.

## 0.11.10 — 2026-10-07

### Added
- **A satellite basemap that needs no key.** `basemap="satellite"` shows cloud-free satellite imagery of the whole world, from EOX's Sentinel-2 cloudless mosaic (2016). It needs no account, and commercial use is allowed with the credit it shows automatically. The imagery is detailed to about zoom 13–14 (a city district) and soft beyond that; for street-level detail or recent imagery, `maptiler-satellite` (keyed) remains the option. It also appears in the basemap switcher.

## 0.11.9 — 2026-10-05

### Fixed
- **A layer whose data can't be loaded now says so.** If a layer's `data` address fails (a typo, a missing file, a blocked request), the map reports it in its validation panel and diagnostics, with what to check, instead of quietly drawing nothing. The report clears once the data loads.
- **Writing rows directly into `data=` is now flagged.** `data` is always an address; rows written there draw nothing. The validator now says so and points to the inline `<script type="application/json">` form.

## 0.11.8 — 2026-10-05

### Fixed
- **A popup opened by a click stays open when you move the pointer away.** It used to close as soon as the pointer left the feature, and passing over another feature dragged it there. It now stays until you click somewhere else: another feature moves it, empty map closes it. Popups that already set `selection-type` behave exactly as before.
- Fixed a click popup that could occasionally open invisible when the pointer moved in the same moment as the click; this affected popups with `selection-type="click"` too.

## 0.11.7 — 2026-10-05

### Added
- **Tools can read what a map says is wrong with it, without changing the map.** Set `mapEl.diagnostics = true` and the map reports its problems — each with a suggested fix — as `om-validation-error` events, with no error panel and nothing written into the page; `mapEl.getDiagnostics()` returns the latest. An editor that saves its live page no longer has to add `validate` to get them.
- **Legend and layer-switcher rows say which layer they describe**, as `data-layer="<layer id>"`, so a click on a legend entry can be traced to its layer even when the row is not interactive.
- **A popup's template is readable as written**: `templateSource` on `<om-overlay>` returns it with its `{{fields}}` intact, so a tool can tell which fields a popup shows.

## 0.11.6 — 2026-10-02

### Fixed
- **Curved labels can be clicked, and a click tells you which one.** `pickable` now works on a `TextOnPathLayer`, and clicking or hovering a label reports the river or road it names, with all its fields — so a `{{name}}` popup shows the right text instead of coming up blank. Before, the layer rejected `pickable`, and a pick landed on a single letter of the label rather than the feature behind it.

## 0.11.5 — 2026-10-02

### Added
- **Ask the map what is under the pointer, without editing it.** `mapEl.pickAt([x, y])` returns the feature at a screen point and `mapEl.pickRect({x, y, width, height})` every feature inside a box, so a tool can build box-select or tell an assistant which feature you mean. They don't change the selection or set off your behaviours and tooltips.
- **A picker can reach every layer for as long as it is open.** Set `mapEl.pickMode = "all"` while your tool is active, and layers you never made `pickable` answer too. Nothing is written into your map, so there is nothing to undo or save.
- **`mapEl.unproject([x, y])`** turns a screen point into a longitude and latitude, and `mapEl.project([lng, lat])` goes the other way. All of these are on `MapController` as well.

### Fixed
- **Popups now appear on maps in a projected coordinate system (`crs=`), including projected frames on a print sheet.** Every `<om-overlay>`, including click popups, was hidden there because the map's flat camera was mistaken for one looking away from the point.
- **Clicking a feature on a projected map reports its longitude and latitude.** The click used to report the map's internal metres, so `zoom-to-feature` and anything else reading the clicked position went to the wrong place.

## 0.11.4 — 2026-10-01

### Fixed
- **A fallback capture is credited on the sheet.** When a frame falls back to its saved capture because the live map didn't load, the sheet now credits that capture's basemap providers instead of printing none. A capture `<om-source>` takes the same `attribution` attribute as a frozen frame; record it when you take the capture, alongside its `corners`.

## 0.11.3 — 2026-10-01

### Changed
- **Basemap credits on a print sheet move off the maps and into a corner of the page.** A map inside a cartograph frame no longer shows its own OpenStreetMap / CARTO attribution; the sheet credits every provider once, at the bottom-right, the same way it already carries the OnlyMap credit instead of a badge per frame. Three frames on one basemap now print one credit, and small insets keep their whole picture.

### Added
- **Frozen frames keep their basemap credit.** Freezing a frame records its providers in a new `attribution` attribute on `<om-frame>`, so a static or exported sheet still credits its tiles with nothing loaded. You can set the attribute yourself on a placed image whose tiles need credit.
- **A provider you already credit is not printed twice.** If your own attribution text names OpenStreetMap or CARTO, the sheet leaves that provider out of its line.
- **`mapEl.attributions()`** returns a map's basemap providers as plain text, and the `om-attributions-changed` event fires when they change — for exports and print layouts that render credits themselves.

## 0.11.2 — 2026-10-01

### Added
- **The count on a cluster bubble can be moved and given a backing.** `cluster-label-position="top-right"` (or any edge or corner) moves the number onto the bubble's rim, off a photo; `cluster-label-background="#111827"` draws a pill behind it; `cluster-label-color` and `cluster-label-size` set its text colour and size. `cluster-label="false"` still hides it. The default is unchanged — centred, white, with a thin dark halo.

## 0.11.1 — 2026-09-30

### Added
- **A cluster bubble can carry an image.** `get-cluster-icon="$first_photo"` draws the image as a circular thumbnail, cropped to the bubble and ringed in the bubble's colour — the photo of the first place in the cluster, say. A name instead of a URL draws a glyph from `cluster-icon-atlas` / `cluster-icon-mapping` (or the layer's own icon atlas). Images must be same-origin or served with CORS headers, as any image a map draws must; a bubble whose image is still loading, or could not load, stays a plain circle.
- **`first:` joins the aggregates.** `cluster-properties="first:photo"` puts the earliest member's value (in data order, any type — a URL, a name) on every bubble as `$first_photo`, beside `sum`, `min`, `max`, `mean` and `mode`.

### Changed
- Cluster count labels now have a thin dark halo, so they read over a light bubble or a photo.

### Fixed
- **An `<img src="{{photo}}">` in a popup no longer requests the literal `{{photo}}`.** Overlay and tooltip templates are blanked until a pick fills them instead of being written raw, so the bogus request (a 404 in the console on every card) and the momentary flash of `{{token}}` text are gone. For an overlay authored as light-DOM children the browser had already parsed the image before any script ran — wrap such content in a `<template>` child, which is now the recommended form for any card carrying an image or link.

## 0.11.0 — 2026-09-30

### Added
- **Points that pile up can now be clustered with one attribute.** `cluster="true"` on a `ScatterplotLayer`, a `GeoJsonLayer` of Point features or an `IconLayer` merges the points that would overlap on screen into count bubbles that split apart as the reader zooms in. It is a toggle, not a different layer type: the layer keeps its id, its data, its own colours and sizes for the points that stand alone, its popups and its actions. `cluster-radius`, `cluster-max-zoom` and `cluster-min-points` use the names MapLibre users already know.
- **Bubbles can say more than a count.** `cluster-properties="sum:capacity_mw,mode:fuel"` carries totals, extremes, means or the commonest category onto each bubble, and `get-cluster-radius`, `get-cluster-fill-color`, `get-cluster-line-color` and `get-cluster-label` style the bubbles with the same expressions the rest of the map uses — a bubble coloured by the fuel most of its plants burn, sized by their combined capacity.
- **Bubble sizes stay meaningful at every zoom.** Every bubble knows the largest cluster at the current zoom (`$count_max`, and `$sum_x_max` for each aggregate), so the default size keeps the biggest bubble at 36 px whether the reader is looking at a continent or a county, and a custom size or colour ramp can do the same.
- **A click on a bubble flies to where it splits**, eased, with `cluster-click="none"` to opt out and an `expand-cluster` action to wire it by hand. Hovering or clicking a bubble picks it like any feature — `{{count}}` and the aggregates work in overlays — and `pick="cluster"` / `pick="point"` on `<om-behavior>` gives bubbles and single points their own cards. `map.clusterLeaves(layerId, clusterId)` lists the points inside a bubble. The legend explains the bubbles with a row of its own.
- **Any layer attribute can be changed at runtime from a widget** with the `set-layer-attribute` action (`{ layer, name, value }`) — the switch behind an on/off button for clustering, or anything else; live, story-capturable and undoable like the other layer actions.
- **A new example**, *Cluster points*: twenty thousand power plants, a clustering on/off button, bubbles coloured by fuel, a hover summary per bubble, and icons taking over from the circles past z12 with `visible-zoom-range`.

### Changed
- **The package ships its user guides only.** Working design notes under `docs/design/` were included in earlier tarballs by accident; they are internal planning documents, not documentation, and no longer ship. Nothing that was documented has moved.

## 0.10.10 — 2026-09-29

### Added
- **A print sheet's colours can now be set attribute by attribute, not only by theme.** The page takes `bg`, `color` and `font`; a legend takes `bg`, `color`, `stroke`, `font-size` and `padding`; the scale bar, north indicator and graticule take `color` — beside the `color`/`bg` text and `fill`/`stroke` shapes always had. Until now a sheet had five themes and a `<style>` block, and an author who wrote `background=` on the page got a warning and no change. Each override is the theme's own property scoped to that element, so the sheet on screen, the printed page and the exported image agree.

## 0.10.9 — 2026-09-29

### Added
- **An atlas can now be paged by whoever is reading it.** Open a multi-page atlas anywhere — a browser, an app's preview, an exported file — and turn the pages with `←`/`→`, `PageUp`/`PageDown`, `Home` and `End`, or with the small page control at the foot of the sheet (`‹ 3 / 49 · Alabama ›`). Until now a 49-page atlas showed page one everywhere except an editor with its own controls. The control is on-screen only: it never appears in print or in an exported image, and `pager="none"` on `<om-atlas>` removes it for an app that draws its own.
- **An app embedding a sheet can drive its atlas from outside.** The sheet posts which page is showing to the window that embeds it, and accepts a page to jump to in return — so a host that shows the sheet in an iframe it cannot reach into can still build a pager for it. Details in the atlas section of the cartograph guide.

### Changed
- **Validation now catches an `atlas-margin` written in millimetres.** It is a fraction of the feature's extent, the one spatial number in the sheet vocabulary that is not millimetres, and `atlas-margin="10"` pads each page by ten feature-widths — every page a speck. A margin above 2 now warns and names the fix; so does a margin that is not a number, or one set on a frame without `atlas-fit="feature"`, where it does nothing.

## 0.10.8 — 2026-09-28

### Changed
- **A print sheet credits itself once, not once per map on it.** Every live frame used to carry the corner badge a standalone map carries, so a plate with a main map and two locator insets credited itself three times — and because the badge has a minimum size while a frame does not, on a small inset the badge came out bigger than the frame holding it. The sheet's own foot credit is unchanged, and a map on its own page still carries its badge exactly as before.

## 0.10.7 — 2026-09-28

### Fixed
- **A print sheet now shows the current version of the map it points at.** Restyle the map, reopen the sheet, and the frame could still draw the old one — the sheet was serving the copy it had fetched the first time. It looked exactly like the restyle not having worked. Sheets that seemed to render correctly only after you opened the map first were this: opening a map saves its camera, which rewrote the file and cleared the stale copy by accident.

## 0.10.6 — 2026-09-28

### Added
- **A print sheet's map frame can now name more than one place to get its picture from, and shows the first that actually works.** Send someone a sheet you made in an app, and the frame could come out blank — a white box ringed by a perfectly correct legend, scale bar and title — because the map it points at only resolves inside that app. Nothing errored, so nothing told you. Give the frame a second source and it falls through to a georeferenced picture instead:

  ```html
  <om-frame id="main" x="15" y="41" w="255" h="155" center="[-96, 38]" zoom="3.25">
    <om-source src="../maps/map-abc.html"></om-source>
    <om-source src="captures/main@2x.png"
               corners="[[-126,50],[-66,50],[-66,23],[-126,23]]" crs="EPSG:5070"></om-source>
  </om-frame>
  ```

  Sources are tried in the order you write them. `src=` on the frame still works exactly as before and counts as the first one, so no existing sheet needs editing. Whether a source counts as working is deliberately generous: if anything drew — a basemap, or any layer with data in it — the frame keeps it. A sheet whose fifth layer is missing is a sheet with a missing layer, not a reason to show an old picture instead.
- **The frame tells you which source it settled on**, so an editor can say "showing a capture" rather than leaving you to guess: a `data-om-carto-source` attribute and an `om-frame-source` event. The scale bar, north arrow and graticule re-place themselves against whichever source won.
- **`hasDrawableContent()` on `<om-map>`** — did this map draw anything at all? Useful anywhere you need to tell "finished loading" from "finished loading and there is nothing there", which a map cannot otherwise report.

### Notes
- A picture source carries its own `corners` (and `crs`), because if it is what you are seeing then the live map never loaded and there is nothing else to take the coordinates from. Validation asks for them.
- A source's kind comes from its file extension — `.html` is a map, an image extension is a picture. Anything else is a validation error that names both, rather than a guess.
- A saved sheet renders where it sits; it is not portable. Picture paths are relative, so moving the file alone breaks them, the same way it already breaks a relative `src=`. Exporting is what produces a file you can send anywhere.

## 0.10.5 — 2026-09-25

### Changed
- **A name now goes where its line is legible.** A label following a line used to sit at the midpoint, which on real rivers is usually a bend — so the name wrapped it and came out scrambled. It now searches the line for the straightest stretch it fits on. Measured on Natural Earth's rivers at continental scale: the Colorado turned 151° between neighbouring letters and the Columbia spread 292°, nearly a full circle; all eleven rivers now come in under 45°, and none was dropped to get there. `placement="start"`, `"middle"` and `"end"` still work when a name belongs somewhere specific, like a river's mouth.

### Added
- **`max-angle`** — how sharply a name may bend, in degrees between neighbouring letters. Defaults to 45°, the same figure MapLibre uses. When no stretch of the line is straight enough, the name is laid straight instead of being thrown away.
- **`orientation="chord"`** — lay the whole name straight, angled along the stretch it covers rather than following every wiggle. For data too jagged to follow at the scale you are drawing.

### Fixed
- **Legend entries show their layer's actual colour.** A layer coloured the ordinary way — `get-fill-color="[226,206,166,92]"` — produced a grey square, because only data-driven colour ramps were understood and a flat colour fell through to a default. Flat colours are now read, in the order the eye sees them: a layer whose fill is transparent and whose stroke does the drawing shows the stroke.

## 0.10.4 — 2026-09-25

### Fixed
- **Labels and lines on a projected map land where their data says.** On a map with a `crs`, a layer that read coordinates through an accessor over GeoJSON — `get-path="d.geometry.coordinates"`, the documented way to run a river's name along the river — had those coordinates converted into the projection **twice**. The Mississippi's first vertex came out 12 000 km west and 19 900 km north of where it belongs, so labels sprawled across the sheet while the land drawn from the very same file sat correctly. Only projected maps were affected, and only when the data was GeoJSON: the same layer over flat rows was always right, which is why the library's own atlas plate never showed it.

## 0.10.3 — 2026-09-25

### Fixed
- **Three authoring mistakes that used to pass validation and then draw nothing.** A generated map can now be told what is wrong with it instead of quietly rendering the wrong picture:
  - **Labels along a line, on GeoJSON data.** `get-path` has to resolve to a list of coordinates. On GeoJSON that is `get-path="d.geometry.coordinates"`; writing `get-path="$geometry"` hands the layer the geometry object instead and every label vanishes. This is now an error when the data is inline, a warning when it is a URL (the shape cannot be known until it loads), and both name the form that works. It is also documented now, which it was not on any surface.
  - **A millimetre stroke width.** `line-width-units="millimeters"` reads like a cartographer's unit but is not one — there are only `meters`, `pixels` and `common`, so widths silently fell back. Now an error that says which to pick. (Millimetres on paper remain correct for `<om-transform>`, which has a reference scale to resolve them against.)
  - **A widget type that does not exist.** A misspelled or invented `type` rendered nothing at all and said nothing. Now an error listing the real types — and pointing out that a north arrow, scale bar, legend frame or graticule on a print sheet is a cartograph element, not a map widget.

## 0.10.2 — 2026-09-25

### Fixed
- **A popup opened by a click now closes when you click away.** Clicking a feature to open a tooltip left it on screen with no way to dismiss it — it only changed when you clicked a different feature. It was erratic rather than simply stuck: the same popup did close if your pointer happened to leave a feature last, so it looked intermittent. Tooltips now dismiss whenever the selection clears, whichever kind of pick opened them. A popup carrying its own close button is unaffected and still stays open when you click inside it.

## 0.10.1 — 2026-09-25

### Fixed
- **Curved labels are findable again.** `TextOnPathLayer` — the layer that runs a name along a river or a ridge — shipped in 0.10.0 and was documented everywhere except `llms.txt`, which is the file most editors and coding agents actually read. Anything working from that file could not discover the layer, however well it worked. It is now described there in full.
- **The layer count matches reality.** `llms.txt` and the README both said 39 layer types against the 41 the package registers, and neither named `HillshadeLayer` or `TextOnPathLayer` in its list.

## 0.10.0 — 2026-09-23

### Added
- **Maps in a real projection.** `crs="EPSG:5070"` on `<om-map>` draws the whole map in that projection's plane — parallels curve, an equal-area map is genuinely equal-area, and a national-grid sheet is drawn in its own grid rather than stretched out of Web Mercator. Albers, the UTM zones, British National Grid, Swiss LV95, Lambert 93, RD New and more are built in; anything else takes a `+proj=` string. Your camera does not change: `center` is still lng/lat and `zoom` still means what it meant, so stories, tours and saved views keep working, and clicks still report real coordinates.
- **Shaded relief on a projected map.** The keyless global relief layer now works on any projection, and so does a DEM of your own. `sun-datum` picks which north the sun means: by default the light stays constant across the sheet, the way printed relief atlases do, because true north rotates by 34° across a map of the United States and light that turns with it reads as a printing fault.
- **Geometry your data doesn't contain.** `<om-transform>` inside a layer adds `simplify` (thin a dense coastline), `smooth` (one pass removes the chain-of-straight-segments look that marks a map as a web map), `dot-density` (scatter points for a population figure), `buffer` (bands around a shape) and `contour` (elevation lines marched straight off a DEM). Sizes are millimetres on the page, so a line looks the same on screen and on a 300 dpi plate.
- **The engraved shoreline.** `buffer` with `repeat` and `fade` draws the receding bands around a coast that old charts are known for. Five bands cost what one costs, and they cannot tangle into the slivers that polygon-offsetting usually produces.
- **Labels that follow the line they name.** `<om-layer type="TextOnPathLayer">` runs a river's name along the river and a mountain range's along the range — the oldest label convention there is, and one no web map library ships. It reads the right way round whichever direction the line was drawn in, and a name too long for its line is left off rather than squeezed. In an SVG export it becomes a single editable word still attached to its path.
- **Export a map as editable vector.** `snapshot({ format: "svg" })` gives you real `<path>` outlines and real `<text>` labels you can open in Illustrator, with relief and imagery placed as images underneath — vector linework over a raster base, the way printed maps have always been made. A print finish covers the whole frame, so a map carrying one exports as a single image at a resolution you choose, and the export tells you so rather than letting you find out at the print shop.
- **Freeze a sheet to vector.** `frame.freeze({ format: "svg" })` turns a live map frame in a cartograph into editable artwork in place. The frozen sheet opens with no JavaScript at all and still reads correctly.
- **A new example**, *Compose an atlas plate*: an Albers sheet of the United States with warped relief, an engraved coastal vignette, contour lines in a detail inset, and buttons for SVG export and freezing.

### Fixed
- **Relief with `blend="multiply"` no longer tints the map red.** It affected every map using that setting.
- **A projected cartograph frame is no longer placed upside down.** Its graticule labels, north arrow and frozen output were all mirrored vertically.
- **Contour lines no longer re-download their elevation tiles on every edit**, which made a page with contours far slower than it needed to be.
- **Relief no longer stops short of a projected sheet's corners.**

## 0.9.1 — 2026-09-22

### Added
- **Shaded relief, as a layer.** `<om-layer type="HillshadeLayer" src="terrarium">` draws shaded terrain from keyless global elevation tiles — no data of your own, no 3D terrain, and it works on a flat map at any angle. Because it is an ordinary layer it sits underneath your data in document order, is captured by `snapshot()`, and is treated by a `<om-effect>` print finish.
- **Or shade the elevation raster you already have.** `shading="hillshade"` on a `COGLayer` or `ZarrLayer` turns your own DEM into relief. Paired with `colormap`, the relief shows *through* the colours rather than covering them, so a hypsometric map with shaded terrain is one layer instead of two stacked ones.
- **Up to four suns.** `sun-azimuth="315 45 135"` blends several light directions — the difference between the flat single-light shading most web maps ship and the Swiss-style relief used in printed atlases. `sun-weight`, `sun-elevation` and `z-factor` tune it, and all of them are instant: moving the sun redraws without downloading anything.
- **Details you would otherwise have to fix yourself.** Tile edges are seamless rather than showing a faint grid. Relief keeps its true shape at every latitude instead of flattening near the equator and exaggerating near the poles, and on your own DEM that correction is read from the file's own coordinate system. A high-resolution export gets genuinely sharper relief rather than an enlarged screen image.
- Two runnable examples: **Shaded relief** (global tiles) and **Shade your own DEM** (your GeoTIFF).
- **A finish switcher you can drop on a map.** `<om-widget type="effects">` lists every preset plus Off, and picking one writes the document through `set-effect` — so a viewer's choice is undoable, travels in a story, and is there when the map is saved. The widget holds no state of its own, which means a hand edit or an undo moves the radio too.

### Fixed
- **Elevation is now read exactly.** Terrain heights are stored in the colour channels of an image, and the browser was allowed to colour-adjust them on the way in. The error was far too small to notice in a single elevation reading, but big enough to band a whole hillside once slopes are calculated from it — so cut/fill volumes and elevation queries are more accurate too.
- **A terrain source in a lossy image format now says so, once.** Heights live in the colour bytes, so lossy compression invents terrain that looks plausible and is wrong.
- **A finish no longer bleeds colour into empty space.** Grain and tint were being applied to fully transparent pixels, so the texture spilled over whatever sat behind the map — the page background, most visibly. Transparent areas now stay transparent, and semi-transparent ones blend correctly.
- **The `newsprint` screen is legible on screen.** Its dot cell was sized for a press (0.55mm ≈ two pixels on a normal display), which read as noise and erased small symbols. It is coarser and lighter now; take `halftone-cell` back down when you are exporting at 300 dpi.

### Notes
- `identify="off"` no longer frees memory on a raster while `shading="hillshade"` is set — seamless relief needs neighbouring pixels kept to hand. The validator points this out rather than letting the setting look like it worked.
- Relief reads a single band as elevation, so it is not meant for multi-band colour composites; the validator says so if you select one.

## 0.9.0 — 2026-09-21

### Added
- **Give a map a printed finish, in one attribute.** `<om-effect preset="vintage">` inside an `<om-map>` treats the rendered frame — warm paper and ink, a pressed edge, paper tooth, a soft vignette. Seven looks ship: `vintage`, `engraved`, `night`, `blueprint`, `riso`, `newsprint` and `muted` (which just calms a busy sheet, with no texture at all). Presets assume the map beneath them is styled to suit; a night plate still needs dark layers.
- **Turn the knobs instead, when a preset is nearly right.** Every look is built from named operations you can write yourself — `<om-effect op="grain" amount="0.07" size="0.12mm">` — and compose in document order: `tint`, `levels`, `saturation`, `posterize`, `vignette`, `grain`, `edges`, `blur`, `sharpen`, `halftone`. To start from a preset and change one thing, either override a single knob (`<om-effect preset="vintage" grain-amount="0.02">`) or ask for the preset as markup with `OmMap.expandPreset("vintage")` and edit it.
- **Or bring your own shader.** An `<om-effect>` carrying an inline `<script type="application/json">` shader module is handed to deck.gl untouched, so anything deck's own `PostProcessEffect` can do is available from the document — multiple passes included.
- **Looks survive the printer.** Sizes are in millimetres (`size="0.12mm"`), so the grain and ink on a 600 dpi export are the same physical texture you tuned on screen rather than four times finer.
- **`set-effect`** switches the finish live from a behavior or a widget button, and because it writes the document, undo/redo see it like any other edit. A story step can apply it; scrubbing back does not yet undo it.

### Notes
- An effect treats deck's own frame. With a MapLibre basemap, which is composited underneath, the data layers are treated and the basemap is not — the validator says so, with the fix.

## 0.8.4 — 2026-09-21

### Added
- **Keep the OnlyMap badge on a paid plan, if you want to.** Removing the attribution badge is something a commercial license *permits*, not something it requires — so `keep-badge` on `<om-map>` (or `OmMap.setKeepBadge(true)`) lifts the free-tier limits while still crediting OnlyMap. The badge then shows the credit without the "free for non-commercial use" sentence, which wouldn't describe a paid deployment. It has no effect on the free plan, where the badge is the license condition rather than a preference. The setting is page-level and can be changed after load; a cartograph's foot credit follows it, and `<om-cartograph keep-badge>` opts a print sheet in on its own.

## 0.8.3 — 2026-09-18

### Fixed
- **A cartograph frame zoomed far out now shows the world wrapping, like any web map, instead of an error.** Zoom out far enough and a frame covers more than the whole world; it used to give up at that point — no scale bar, north arrow, graticule or export, just an error note over the map. The frame now follows the map wherever it goes: the world repeats inside it, the graticule labels each copy correctly, and the scale bar measures the row it sits on. Nothing about the camera is changed or limited.
- **The north arrow, scale bar, graticule and locator inset now follow the map inside a frame.** Pan, rotate or tilt a live frame's map and, as soon as it settles, everything that describes that frame updates to the view on screen — the compass points at true north for what you're actually looking at, not for the camera the document was saved with. Freezing a frame captures that same view, so a frozen frame keeps the correct north too.
- **Cartographs saved zoomed-out or steeply tilted open and work again.** Documents that used to open onto an error render as authored, and the file is left exactly as it is.

### Changed
- **A frame no longer caps the tilt of the map inside it.** 0.8.1 introduced that cap, computed from the frame's shape; the underlying problem was the frame refusing views it could have handled, which is now fixed at the source. `max-pitch` on `<om-map>` remains as an author-set control.

### Added
- **`min-zoom` on `<om-map>`** floors how far a map can be zoomed out, the companion to `max-pitch`. Useful for keeping a kiosk or embedded map within its intended area. Neither is applied automatically.

## 0.8.2 — 2026-09-18

### Fixed
- **The tilt limit on a cartograph frame now actually holds.** 0.8.1 worked out how far each frame could tilt and then, on any map with a basemap, failed to tell the map about it — so the camera could still be pushed to a near-horizontal angle where the frame loses its georeference, and with it the scale bar, north arrow, graticule and export. It now holds on every map, and survives switching the basemap.
- **The limit follows the map instead of being fixed when the frame loads.** Zooming out makes a frame able to tilt less, not more; the ceiling now tightens and loosens as you move the map, rather than staying at whatever the frame was showing when it opened.

## 0.8.1 — 2026-09-18

### Fixed
- **A frame that used to show a captured image no longer shows it behind a live map.** Switching a cartograph frame back to live left its old capture drawing underneath, so the map appeared to have a ghost of itself behind it at low tilt. The capture is kept — switching back to static restores it — but it stays out of sight while the frame is live.
- **A frame can no longer be tilted past the point where it stops working.** Tilt far enough and a frame's top edge reaches the horizon, which leaves it with no georeference — and without that, no scale bar, no north arrow, no graticule and no export. The tilt now stops at whatever that frame can still handle, which depends on its shape and zoom: a wide frame tilts further than a tall one, and zooming in lets both tilt further.

### Added
- **`max-pitch` on `<om-map>`** caps how far a map can be tilted, in degrees. Useful for a kiosk or an embedded map that should stay roughly upright. It is applied to the controls, so an over-tilt is simply refused rather than snapping back after the fact.

## 0.8.0 — 2026-09-11

### Added
- **Cartograph: print-quality map layouts as HTML.** The new `@nika-js/onlymap/cartograph` entry renders standalone pages measured in millimetres — `<om-cartograph>` holding live or georeferenced-image `<om-frame>`s plus cartographic furniture: `<om-legend>` (derived from the live map's own symbology, including data-computed class breaks), `<om-graticule>`, `<om-scalebar>`, `<om-north>`, `<om-shape>`, `<om-text>`, `<om-image>`. Frames carry their own cameras, exports capture at true print resolution (300 dpi PNG or PDF at exact page size), and print-shop attributes (bleed, crop marks, safe zone, flatten) make the output press-ready. It is a separate lazy entry: the core bundle does not grow, and a static-only sheet never loads the map runtime. Guide: `docs/cartograph.md`. (#41)
- **Atlas: one page per feature.** `<om-atlas>` steps a cartograph through a layer's features — one sheet each, rendered sequentially through a single live map (so a hundred-page atlas can't exhaust the browser's WebGL contexts) — and exports the run as one ZIP. (#41)
- **Colour-vision checking.** `cvd="deuteranopia"` (and three more) simulates colour-vision deficiency across the whole page before it is printed, and the validator flags legend palettes that collapse under them. (#41)

### Changed
- **Free-plan cartographs carry a small foot credit** ("Built with OnlyMap by NIKA · free for non-commercial use") in print and export — the page counterpart of the map badge. Author your own OnlyMap credit in any text block and the injected one stays away; a paid key on a live frame's map removes it entirely. (#41)

## 0.7.6 — 2026-09-11

### Added
- **Recolour a 3D model from your data.** `ScenegraphLayer` takes `color="#22c55e"` for a flat tint, and `get-color="$status_color"` to tint each instance from a field — so one GLB can serve a whole fleet in red/amber/green instead of a separate tinted model file per state. The tint multiplies over the model's own texture and material rather than replacing them, so shading and detail survive. (`get-color` already worked but was undocumented; the `color` shorthand is new.)

### Changed
- **`color` on a `ScenegraphLayer` now tints the model, not just the legend.** It used to set the legend swatch alone. Remove it if you want the model's own colours left untouched; when both are set, `get-color` still wins.

## 0.7.5 — 2026-09-11

### Added
- **Share any map as one file: `npx @nika-js/onlymap export map.html`.** Writes a portable copy that opens on any computer — relative data is fetched and embedded with format detection preserved (GeoJSON, CSV, Arrow, FlatGeobuf, GeoParquet and friends), library references become pinned CDN tags, and a no-JS fallback is added if missing. Warns when embedded data is heavy, and says exactly which sources must stay network-hosted (tile streams, COGs, shapefiles) and why.

## 0.7.4 — 2026-09-04

### Changed
- **A lone side widget no longer folds into the drawer so early.** Widgets fold based on what actually shares their row now: the 640px fold width applies when a row (top, middle, or bottom) has widgets on more than one side, and drops to 416px when every occupied row is one-sided — so a single legend or control panel survives narrower maps before tucking away. Adding an opposing widget re-applies the wider threshold immediately.

### Fixed
- **The "requires JavaScript" banner no longer flashes during a slow load.** On modern browsers the stylesheet now distinguishes "JavaScript is off" from "still loading": with scripting available the fallback never appears during a normal boot (and only surfaces, with load-failure wording, if the library genuinely cannot load), while genuinely script-free contexts — file previews, email attachments — see the fallback instantly instead of after a delay.

## 0.7.3 — 2026-09-03

### Added
- **`pow` now means a power curve.** `scale(..., pow, ...)` requires a trailing `exponent=` (e.g. `exponent=2`); without one it silently produced a straight line — identical to the new `linear`, which is now the honest way to spell that. An exponent-less `pow` errors with both ways out named.
- **`linear` joins the scale() kinds.** A plain linear numeric ramp — the most common way to size points by a value — previously had no name (`sqrt`, `log`, `pow` existed, `linear` did not), which pushed authors toward guessing. `get-point-radius="scale($mag, linear, [4, 18], domain=[4.5, 7.8])"` now does exactly what it reads as.

### Fixed
- **A scale() whose kind doesn't match its range is now an error instead of an invisible layer.** `sequential` and `diverging` interpolate colors; given a numeric range like `[4, 18]` they silently produced black for every feature — a map of 641 earthquake points rendered at zero pixels with no warning anywhere. The mismatch is caught at validation time in both directions, and the message names the kind to use instead.

## 0.7.2 — 2026-09-03

### Fixed
- **A time or number filter whose data is still loading now works once it arrives.** The filter and time-slider widgets read their slider's range from the layer's data, but were only listening for structural changes — so if the data finished loading after the widget first drew, they never heard about it. The filter came up with an empty range and dragging it selected nothing; the time slider never appeared at all. Whether you hit this came down to which finished first, the data or the page, so the same map could work in one place and not another. Both widgets now follow their own layer's data.

## 0.7.1 — 2026-09-03

### Fixed
- **A misspelled or invented `<om-behavior action="...">` is now flagged instead of silently doing nothing.** An action the library does not recognise never ran — the manifest validated clean and the interaction was simply dead until someone clicked it. Validation now warns, names the action, and points at the right one (for a click popup that is `show-tooltip` or `show-overlay`). It stays a warning, not an error, because `OmMap.registerAction` may add the action later.
- **`identify="off"` now actually frees the memory it promised.** The docs said it drops the CPU-retained decode; it only skipped the pixel lookup while still holding every tile's full-band array. Off-mode now releases the array and reports its real GPU-side footprint, which is the difference that matters in a memory-tight WebView. The trade is honest: with the decode released, changing `bands` (or turning identify back on) refetches.

### Changed
- **The agent guide documents the `draw-*` actions.** `draw-mode`, `draw-commit`, `draw-cancel`, `draw-delete`, `draw-clear`, `draw-config` and `draw-save` drive the same sketch store a `data="draw:<target>"` layer reads, so a custom toolbar can replace the built-in draw widget entirely — they were implemented but missing from `llms.txt`. A test now keeps every built-in widget type and action named there, so the guide cannot fall behind the runtime again.

## 0.7.0 — 2026-09-02

### Added
- **Choose which bands of a GeoTIFF to display — including false-color composites.** `bands="4"` shows a single band through a colormap; `bands="[8,4,3]"` builds an RGB composite (the classic false-color vegetation view from a multispectral scene). Switching bands never re-downloads anything: every band is decoded once and kept, so flipping between views is instant. (#13)
- **DEMs and satellite scenes no longer render blank or black without hand-tuned min/max.** Non-8-bit rasters with no styling now stretch themselves automatically from the file's own statistics, so "my COG shows nothing" is gone — a console notice reports the window it derived. `rescale="auto"` requests the same treatment explicitly, and with a band triple each band gets its own window. Authored `min`/`max` always win, and both now accept per-band `[r,g,b]` triples. (#13)
- **Click a raster to read the pixel under the cursor.** A click or hover on a COG with no vector feature in the way now carries the pixel's values through the ordinary selection — `{{value}}` in an overlay shows the elevation under a click with zero extra wiring, and `{{band_1}}`…`{{band_n}}` address composites. `identify="off"` opts a layer out. (#13)
- **More control over how a raster looks:** `reverse` flips any colormap, `stretch="log"`/`"sqrt"` and `gamma` shape the display curve — all GPU-side, no re-downloads. Paletted GeoTIFFs (land-cover classifications) now render through their embedded color table and produce a proper classes legend. (#13)
- **Raster problems now say what's wrong instead of rendering nothing.** A server that refuses cross-origin Range requests, a plain non-cloud-optimized GeoTIFF, or a `bands` pick beyond what the file has — each surfaces as a structured validation error with a concrete fix, while the rest of the map keeps working. (#13)

### Fixed
- **Double-click zoom works again on maps without a basemap.** A click-reliability improvement for the drawing tools had silently disabled double-click zoom in standalone mode; it's back — zooms in about the point you clicked, shift-double-click zooms out.
- **The provider attribution no longer overlaps the license badge on narrow maps.** The bottom chrome now measures itself and stacks cleanly at any width, instead of colliding at phone sizes.

## 0.6.26 — 2026-09-02

### Added
- **Hovering an interactive feature now shows a pointer cursor.** The cheapest "this map is clickable" signal there is — recipients of a shared map no longer have to click at random to discover popups. `pick-cursor` on `<om-map>` customizes the cursor; `pick-cursor="none"` turns it off. (#33)
- **A runtime popup switch per layer.** The new `set-pickable` action (`{layer, pickable: true|false|"3d"}`) turns a layer's picking — and with it popups, tooltips, and hover behaviors — on or off from a button, behavior, or story step. It's undoable and rewinds on story scrub like every scene action. (#31)

### Changed
- **Hover no longer stalls the map on modest hardware.** Hovering over layers used to run a GPU hit-test on every mouse move — measured at over a second of freeze per move on integrated graphics with real data. Hover now tests once when the pointer comes to rest instead of continuously while it sweeps, which makes hover popups usable on the machines shared maps are actually opened on. Hover-follow UIs that want the old per-move behavior can opt back in with `hover-pick="continuous"` (or a throttle interval like `hover-pick="120"`); clicking is unaffected. (#31)

## 0.6.25 — 2026-09-02

### Fixed
- **Basemap text labels no longer disappear after the first zoom or pan.** Since 0.6.19, place names and street labels on any interactive basemap painted once and then vanished permanently on the first camera move (or any style layout change) — recordings and static maps were unaffected, which is how it slipped through. One misplaced option handed to the basemap engine sent its label-fade math into NaN; labels now persist through every interaction. Thanks to the detailed report in #40. (#40)

## 0.6.24 — 2026-09-01

### Changed
- **The attribution badge got a brand refresh and is easier to spot.** The lower-left badge on free-plan maps now uses NIKA's colors — a dark plum pill with cream text and a gold outline — instead of grey-on-white, and reads "Built with OnlyMap by NIKA. Free for non-commercial use." The "OnlyMap" and "NIKA" wordmarks are now clickable, leading to the npm package and nikaplanet.com respectively.

## 0.6.23 — 2026-08-27

### Fixed
- **Recorded flyby takes keep their basemap labels.** `onlymapjs record` (and paced story runs generally) captured moving frames before the basemap's place names and road labels had settled — takes came out fully labelled on the first frame and label-less the moment the camera started moving. Every paced frame now also waits for the basemap to settle, and enabling the recording switch after the map has booted now genuinely applies the zero-fade label mode it always claimed (previously that only worked when `data-om-recording` was authored in the markup).
- For exactly reproducible first frames, the stories guide now recommends authoring a start camera (`center`/`zoom` on `<om-map>`) — without one, the opening pose depends on when the camera is first captured.

## 0.6.22 — 2026-08-26

### Added
- **Scale-dependent visibility on every layer type.** `visible-zoom-range="[8, 14]"` hides a layer outside that zoom span (min inclusive, max exclusive — the standard minzoom/maxzoom convention), the everyday GIS pattern for keeping dense layers from swamping a zoomed-out view. Works on vector layers, not just tile layers; the layer stays in the legend and layer switcher while zoom-hidden. (#38)
- **A machine-readable attribute contract, `onlymapjs.attributes.json`.** Tools that generate OnlyMapJS markup can now validate attributes per layer type — the editor IntelliSense file is a flat union and could pass attributes the runtime rejects. The new file is generated from the same registry the runtime validates against, so the two can't drift; IntelliSense hovers now also say which layer types accept each attribute. (#38)
- **A silent-empty-layer class of mistake now warns.** A layer whose required position accessor resolves to nothing for every row — a `TextLayer` fed GeoJSON with no `get-position` being the reported case — previously rendered an empty map with a clean console. It now warns once with the exact fix, on the console and through the `validate` panel. Layers where the default genuinely works are untouched. (#39)

## 0.6.21 — 2026-08-26

### Added
- **Recordings now capture animations, not just end states.** Fade, pulse, trace, and populate steps animate frame-accurately in `onlymapjs record` output and paced story runs — a 2-second border trace draws itself on across 2 seconds of video instead of appearing fully drawn. Seeking a story under the recording switch lands mid-animation too (a half-drawn trace is just a scene), which external frame renderers rely on. One documented limit: the `trace follow` camera is skipped during recorded runs, since the paced route drives the camera.

### Fixed
- **On-map labels (`anchor="surface"`) now sit on the landmass they belong to.** Ring selection previously favored densely-digitized slivers and could even pick a hole; features without a usable anchor point no longer draw a stray label at null island.
- **The `trace follow` camera stays glued to the drawing tip.** It previously sampled the path by distance while the ink advanced by timestamps, so routes with dwells or slow legs pulled the camera away from the head; layers with several separately-timed paths no longer make the camera jump between them.
- **Blob-format snapshots are byte-stable again.** Stability comparison silently never matched for blob output, so exactly the format video renderers request lost its guarantee.
- **Seeking a story no longer overwrites fit-bounds or zoom-to poses between camera legs.**
- **Paid-license render exemption is scoped to real local browser pages** — it no longer applies in environments without a page location at all.

## 0.6.20 — 2026-08-26

### Fixed
- **Paid licenses now apply when rendering video locally.** A key restricted to your domains couldn't take effect on the local host that `onlymapjs record` (and external frame renderers) serve from, so paid features didn't apply to rendered output. A verified paid key is now honored in local render contexts; unkeyed usage is unchanged.
- **Rendered frames settle faster and more reliably over basemaps.** `whenSettled()` now keys off the basemap's own idle signal (camera done, tiles loaded, fades complete) instead of a polling approximation, and the recording switch takes effect before the first render (previously a startup race could leave label fade-in enabled during a take).

## 0.6.19 — 2026-08-26

### Fixed
- **Webpack-based apps can now bundle OnlyMapJS.** Next.js, Create React App, and plain-webpack builds failed outright on the package (webpack misread a fallback `data:` import inside the bundled loaders as a directory to enumerate). The emitted bundles now carry the `webpackIgnore` hints webpack needs, and a standing build check keeps it that way. No consumer action needed.
- **Rendered frames over a basemap are now deterministic.** `whenSettled()` waits for the basemap's own tiles as well as 3D tilesets, and under `data-om-recording` the basemap's label fade-in is disabled — so the same frame of a 2D basemap story renders byte-identically even on a warm page rendering frames out of order (previously the label layer could differ with playback history).

## 0.6.18 — 2026-08-25

### Fixed
- **A warning when a categorical filter can't do what it looks like it does.** deck.gl's GPU category mask holds at most 128 distinct values per dimension — filtering on a higher-cardinality field (e.g. country names over a world dataset) silently made the overflow rows vanish from the map while widget statistics still counted them. The library now warns, once per layer, naming the field and the ceiling, with the fix to use.
- **Trace animations no longer vanish on some machines.** Layer settings could leak between layers of the same type (a shared internal default was mutated in place), which could push a trace outline's GPU program over its attribute budget — the outline then silently never rendered. Defaults are now copied per layer.

### Added
- **Drive a story from an external video renderer (Remotion-class).** Three seams for frameworks that own the clock and ask for arbitrary frames: `mapEl.whenSettled()` (also on `MapController`) resolves once the map has genuinely finished drawing — the natural await for tests and screenshots too; `story.seek(t, { interpolateCamera: true })` lands mid-fly-to seeks on the real flight arc instead of snapping to the leg's end (this also fixes scrubbers); and the `data-om-recording` attribute is now a full determinism switch — camera moves land instantly, effect verbs jump to their end state, transitions and gesture interruption turn off, and `snapshot()` returns byte-stable captures. Acceptance-tested: the same frame renders byte-identically across separate page loads and out-of-order.
- **On-map annotations without popups**: `anchor="surface"` on a `TextLayer` (or any layer) anchors each row inside its own polygon — labels sit on the shapes themselves, no per-row coordinates authored; concave shapes get an always-inside placement.
- **Travel-map trace animations**: `<om-step action="trace" follow easing="ease-in-out">` — `follow` locks the camera to the line's drawing tip as it traces (the classic animated-travel-map move), and `easing` picks the clock curve (`linear`, `ease-in`, `ease-out`, `ease-in-out`).

## 0.6.17 — 2026-08-25

### Added
- **Sharp story flybys over 3D tiles.** `<om-story warm-tiles>` pre-loads every 3D tileset's tiles along the story's camera route in the background before playback, so fly-bys no longer pop in or refine from blurry to clear mid-flight. Also available as the `warm-tiles` action for one-off takes; per-layer `load-options='{"tileset":{"maximumMemoryUsage":512}}'` keeps more tiles cached for long routes.
- **Flawless flyby takes with `<om-story paced>`.** Where pre-loading isn't enough (very heavy scenes like Google Photorealistic 3D Tiles), a paced story holds each frame until the 3D tiles under the camera have fully sharpened before moving on — the flight takes longer to play, but no frame ever shows blurry tiles, which is exactly what a recorded take needs. Combine with `warm-tiles` to shorten the holds; each frame reports its wait through the new `om-paced-tick` event.
- **Record a story straight to video: `npx onlymapjs record map.html --out flyby.mp4`.** Plays the story load-paced in headless Chromium and writes an H.264/VP9 video in which every frame's 3D tiles are fully sharp — widgets, overlays, and provider attribution included. Uses ffmpeg when installed (otherwise you get the PNG frames plus the exact command to run); `--fps`, `--width/--height/--scale` (retina takes), `--story`, `--keep-frames`, `--timeout`, `--max-hold`. Frames captured before a deadline hit are kept for salvage instead of discarded. Custom recorders can hook the same seam with `storyEl.setPacedCapture(...)` — the story waits for your capture before advancing, so screenshots can never tear between frames.
- **`--gpu` makes recordings several times faster on heavy 3D scenes.** Headless Chromium renders on software GL by default, which slows every tile-refinement round; `--gpu` switches `onlymapjs record` to the machine's real GPU (measured ~3× shorter tile holds on a Google Photorealistic 3D Tiles take, identical output sharpness). Recommended whenever a recording holds long for tiles.
- **`paced-max-hold` on `<om-story>`** tunes how long a paced frame may wait for tiles before moving on (default 10s — the safety valve that keeps a dead tile server from freezing playback). Very heavy scenes can genuinely need longer per frame; raise it (e.g. `paced-max-hold="30s"`, or `--max-hold 30` when recording), or set `"none"` to wait unconditionally — the truly-no-blurry-frame mode for recorded takes.

### Fixed
- **Story fly-to steps written as `longitude="…" latitude="…"` now actually pan the camera.** Previously only the documented `center="[lng, lat]"` form moved the map (bare longitude/latitude were silently ignored by playback, though route pre-loading read them); both forms now work everywhere, and zoom-only fly-to steps are included in route pre-loading too.
- **Warm-up passes are sturdier.** Pre-loading now waits for tilesets that are still fetching their `tileset.json` instead of silently warming nothing; a partial warm on any tileset is reported as partial; overlapping warm passes no longer leave a tileset rendering coarser than authored; and `samples`/`budget` values written as attributes (strings) are honored.
- **Paced playback is sturdier too.** Pausing then seeking in the same breath no longer loses the camera position; a failing recorder capture pauses the story instead of wedging it; and a dead tile server on the final frame can always be escaped with pause — even under `paced-max-hold="none"`.

## 0.6.16 — 2026-08-24

### Added
- **Packaged mobile apps now identify themselves in usage telemetry.** `configureTelemetry({ platform, appId })` lets a native host (like `@nika-js/onlymap-native`) report the store app identity and platform instead of a meaningless embedded-WebView hostname. Web pages are unaffected; the same privacy rules apply.

### Fixed
- **A license key that cannot verify now says so on the page.** In a context without `crypto.subtle` (an insecure or misconfigured embed), key verification used to log only a console warning while the map silently ran in the free tier; it now also raises a structured validation error with a fix hint through the normal error channel.
## 0.6.15 — 2026-08-21

### Changed
- **Smoother interactive dragging on complex maps.** Dragging the measure or clip-box gizmos (and any other live animation) now rebuilds the scene once per frame instead of up to ~10 times — the same visual result with a fraction of the work, which shows up as steadier frame rates and lower battery drain on layer-heavy maps, especially in mobile WebViews.

## 0.6.14 — 2026-08-21

### Fixed
- **Dashed lines render again.** `dash="[4, 2]"` had been drawing solid lines since 0.6.2 — the terrain patch merge was unintentionally stripping every layer's extensions on flat maps (issue #36).
- **Filters visibly apply again on maps without terrain** — same underlying cause as the dash fix. Filter widgets and statistics were always correct; the map itself just wasn't hiding filtered-out features.
- **Maps built in code now match maps built in HTML.** Built-in defaults apply (e.g. BIM models are clickable by default), `{z}/{x}/{y}` tile URLs load as tiles instead of failing, legends generate automatically, and `classifyBy` now works in React.
- **`snap="false"` and `clip="false"` now opt a layer out**, matching what validation already accepted; `snap="off"` / `clip="off"` unchanged.

## 0.6.13 — 2026-08-20

### Fixed
- **Line/polygon completion now works on iOS WebViews** (issue #17) — iOS never synthesizes `dblclick` from a double-tap while touch handlers are active, so double-tap added two more vertices instead of committing (Android committed fine — platform-inconsistent). The draw controller now detects the tap pair itself (two touch/pen taps within 350ms and ~12px) and completes the shape; mouse input keeps the native `dblclick` path, and synthetic/programmatic picks (no `pointerType`) opt into nothing. Applies wherever the draw stack runs, including the measure widget's footprints.

### Added
- **Finish button on the draw toolbar** — an explicit, discoverable completion affordance (double-click/double-tap/Enter are conventions the user must already know); harmless no-op when nothing is pending.
- **`mapPoint(coord, kind, pointerType?)`** on the test harness — simulate a specific input modality (`"touch"`/`"pen"`/`"mouse"`) through the real pick path.

## 0.6.12 — 2026-08-19

### Added
- **Classified symbology** (issue #12) — `classify-by="magnitude" classify-scale="quantile|equal-interval|jenks" classify-classes="5" classify-ramp="viridis"` computes class breaks *from the data* at reconcile time, installs the fill-color accessor, and auto-generates the classes legend. Fourteen named ramps (matplotlib + ColorBrewer). An authored `get-fill-color`/`color` always wins (validation names the conflict); URL-backed layers classify when their data arrives; results are memoized per data reference so deck recomputes exactly when the classification genuinely changes. Mirrored on the programmatic front-end as `classifyBy`/`classifyScale`/`classifyClasses`/`classifyRamp`.
- **`time-slider` widget** (issue #18) — play/pause/scrub playback over a layer's numeric/epoch-ms time field: `<om-widget type="time-slider" layer="quakes" field="time" duration="20s" window="86400000" loop format="date">`. Drives the ordinary `filter-layer` action (cumulative from the domain start, or a sliding `window` in field units), so widget statistics stay coherent and undo/stories/external filter edits re-sync the thumb; date labels reuse the filter widget's `format`/`date-style`/`time-zone` contract.

## 0.6.11 — 2026-08-18

### Fixed
- **Tracking markers tween smoothly instead of jittering.** Two causes, both fixed: inline-JSON layer data is now reference-stable across reconciles (it was re-parsed into a fresh array every pass, so any unrelated manifest edit — another rider's fix, a story step — looked like a new position fix to every Tracking layer and snapped its glide to the endpoint; this also stops spurious `data:<id>` watch-token fires for every inline layer on every reconcile), and a glide interrupted by a genuinely new fix now resumes from the marker's **current animated position** rather than the previous fix's endpoint, keeping motion continuous under any fix cadence.

## 0.6.10 — 2026-08-18

### Added
- **`om-route-resolved` consumer event** — whenever a `Route` layer resolves (direct `geometry` or a `RoutingProvider` round-trip), the map dispatches `om-route-resolved` with `detail = { layerId, route }`, where `route` carries the normalized `geometry`, `distanceMeters`, `durationSec`, `legs`, and fitted `bounds`; re-fired on every re-resolve. `MapController` mirrors it as `onRouteResolved(layerId, route)`. This closes the "route metadata has no consumer surface" gap natively: the Delivery Riders simulation and the Compute a Route readout now run entirely on this event, with no page-side fetching or adapter-to-UI plumbing.

## 0.6.9 — 2026-08-18

### Added
- **Tracking marker shapes** — `icon="arrow|car|motorcycle"` on a `Tracking` layer picks the marker (default arrow, unchanged). All shapes are drawn nose-up and baked in the layer's `color`, so bearing rotation and per-rider tinting apply to every shape identically; unknown names fall back to the arrow with a validation warning. The Delivery Riders example now rides color-matched motorcycles.

## 0.6.8 — 2026-08-18

### Added
- **Route tail modes** — link a `Route` layer to its `Tracking` layer with `progress-from="<tracking-layer-id>"` and choose how the traveled portion renders: `tail="none"` (client view — only current position → destination renders, and the origin pin drops with the traveled line) or `tail="dim"` (operator view — the traveled portion darkens, `tail-color` overrides the default derivation, while current position → destination keeps the live color). The split point is the tracking marker's interpolated position projected onto the nearest point of the route line, advancing smoothly per frame with the marker's glide — not stepping per GPS fix. Default (`tail="full"`) keeps 0.6.7 behavior exactly. Validation warns on partial wiring: `tail` without `progress-from`, `progress-from` without a tail mode, `tail-color` outside `dim`, and a `progress-from` naming no layer.
- The **Delivery Riders** example shows the operator view (three dimmed trails growing behind the riders); the **Routing & Tracking** example shows the client view (the route line shrinks to what's ahead of the rider).

## 0.6.7 — 2026-08-17

### Added
- **Routing & tracking layer types** — `<om-layer type="Route" geometry='{"type":"LineString","coordinates":[...]}'>` draws a styled route (casing, colored line, origin/destination markers) from geometry you already have, resolving synchronously with no network call; `origin`/`destination` (+ `provider`, default `"nika"`, + optional `waypoints`/`profile`) resolve one asynchronously instead via a registered `RoutingProvider` (`OmMap.registerRoutingProvider`). `follow="fit-route"` auto-fits the camera once the route resolves. `<om-layer type="Tracking" get-position="[$lng,$lat]">` renders one moving entity with bearing-derived icon rotation (`bearing-field`, default `"bearing"`) that glides smoothly between position updates (`interpolate-ms`, default `1000`) instead of jumping; `follow="follow"` eases the camera along with it. Live position data arrives through the ordinary `data`/`source` mechanism — no separate tracking-subscription API. `Route`/`Tracking` expand into ordinary `PathLayer`/`IconLayer` instances internally, the same pattern `BIMLayer` already uses for `Tile3DLayer`.
- The bundled `nika` routing provider is registered by default so `type="Route"` works out of the box once NIKA's routing service exists — its endpoint is currently an **unverified placeholder** (no such backend is live yet); register a working provider with `OmMap.registerRoutingProvider(name, provider)` for anything that needs to resolve routes today, or author `geometry` directly.
- Two gallery examples: **Routing & Tracking** (direct-geometry route + a simulated live GPS feed gliding a tracking marker) and **Compute a Route** (click two points anywhere and a ~15-line page-script `RoutingProvider` adapter over OSRM's keyless public demo server computes the street-following drive — the click handler only writes `origin`/`destination` attributes; reconcile, the provider round-trip, and the camera re-fit are all library machinery). The OSRM adapter recipe also ships in the skill's syntax reference.

## 0.6.6 — 2026-08-14

### Added
- **Multi-dimension categorical GPU filtering** — `filter-category-fields='[{"field":"fuel","categories":["Coal","Gas"]},{"field":"region","categories":["West"]}]'` filters on up to 4 categorical fields at once, AND'd together and combinable with an active numeric filter (a row must pass every dimension of both kinds). `filter-category`/`filter-categories` (single dimension) keep working unchanged. The built-in `<om-widget type="filter">` now auto-renders a checkbox list (one per distinct value present in the data, with its row count) instead of a slider when its `field` is declared categorically — the mode is inferred from the layer's own filter, never a separate widget attribute. The React/programmatic front-ends get the equivalent `filterCategoryFields` prop.

### Fixed
- `ctx.stats`/`ctx.dataInViewport` now respect an active categorical filter (`filter-category`/`filter-categories`) — previously only numeric filters were coherence-rule-aware, so a chart could silently disagree with a categorically-filtered map.
- Story scrubbing and undo/redo now correctly restore an active categorical filter — previously `filter-category`/`filter-categories` weren't captured at all, so rewinding past a categorical `filter-layer` step silently dropped it.

## 0.6.5 — 2026-08-13

### Added
- **Multi-dimension GPU filtering** — `filter-fields='[{"field":"magnitude","range":[4,10]},{"field":"time","range":[…]}]'` filters on up to 4 fields at once (`DataFilterExtension`'s own ceiling), AND'd together (a row must pass every dimension). `filter-field`/`filter-range` (single dimension) keep working unchanged — `filter-fields` is additive, not a replacement. Place one `<om-widget type="filter" layer="…" field="…">` per dimension; the `filter-layer` action merges range updates onto the matching dimension instead of replacing the whole filter, so independent widgets never clobber each other. `ctx.stats`/`ctx.dataInViewport`'s filter-aware coherence rule applies the same AND-across-dimensions test CPU-side. The React/programmatic front-ends get the equivalent `filterFields` prop.

### Fixed
- `populate` on a layer with more than one authored filter dimension now sweeps the first and holds the rest at their authored range, instead of a type error.

## 0.6.4 — 2026-08-12

React Native core prerequisites. 0.6.3 was already tagged for release when this
work landed, so it carries its own version rather than redefining that one.

### Added
- **Descriptor-owned data transports**: fetches, polling loops, and WebSockets
  are shared by transport identity and reference-counted across active map
  owners. Layer removal or option changes release stale handles; map disposal
  releases all handles; `MapController.suspend()` and `resume()` provide an
  app-background lifecycle without discarding canonical descriptors. A release
  the owner means to reverse — `suspend()`, removing or re-pointing a layer —
  leaves its last rows as a cold snapshot, so resuming or re-adding repaints
  immediately instead of flashing empty; a permanent teardown (`destroy()`, an
  `<om-map>` leaving the document) keeps nothing.
- `releaseDataOwner(owner, {retain})` plus an optional `owner` argument on
  `descriptorToIR` — descriptor-owned transport lifetime for hosts that drive
  the IR directly instead of through `MapController`.
- **JSON-safe programmatic descriptors**: schema-declared accessor props may
  use restricted OnlyMap expression strings, and
  `snapshotDescriptorIR(descriptors)` produces deterministic, fetch-free IR
  snapshots for native/cross-process parity tests. The React layer adapter now
  exposes a pure descriptor conversion path and mirrors dashed-line options.
- **App-scoped packaged licenses**: signed license tokens may now declare exact
  native application identifiers in an `apps` claim, independently or together
  with web domains. Native hosts pass platform-derived identity to
  `configureLicense(key, {appId})`; page or bridge input must never supply it.
  Only the `domains` claim is pinned by the browser — `apps` is asserted by the
  host, so scope a native key by both where you can.

### Changed
- **Live transports no longer live for the page.** A `ws(s)://` socket, a
  `refresh` poll loop, and an in-flight `data` fetch previously outlived the
  layer that opened them; they are now stopped when their last descriptor owner
  releases them — layer removal, a change to `data`/`source`/`key`/`flush`/
  `refresh`, `MapController.destroy()`/`suspend()`, or an `<om-map>` leaving the
  document. Pages that relied on a connection surviving layer removal must keep
  the layer mounted (`visible="false"` does not release) or re-add it, which now
  repaints from the retained cold snapshot. Re-parenting a live `<om-map>` in
  the DOM does **not** drop its transports: the release is deferred a microtask,
  so a synchronous disconnect→reconnect keeps the socket open.
- The data cache is keyed by **transport identity** (URL plus live-source
  options) rather than URL alone. Two layers on the same URL still share one
  transport when their stream/poll options match, and now correctly get separate
  ones when they do not.

## 0.6.3 — 2026-08-12

### Fixed
- **Measure labels no longer render painted onto the terrain** (reported readability bug). The distance/area badges were `terrain="drape"`, and draping renders a layer INTO the terrain's own texture — so a badge came out flat on the ground, stretching and skewing with the slope and going edge-on to a pitched camera. They now use `terrain="offset"`, which keeps the badge a screen-facing billboard and only lifts its anchor to the surface, plus a 14px screen-space lift so a pill never reads as half-buried in a rise.
- **`PopupLayer`'s default terrain mode is now `offset` rather than `drape`**, for the same reason and following the rule the library already applied to 3D models: billboarded content anchors ON the surface instead of being painted onto it. This affects any `PopupLayer` under an active `terrain` that did not set the attribute explicitly; `terrain="drape"` still does the old thing for anyone who genuinely wants text painted onto the ground like a road marking.

### Added
- **The elevation profile marks the footprint's own corners.** `profileSeries` samples that ARE a drawn vertex now carry `vertexIndex` (0-based, in draw order; the closing sample back at the start carries the last index), and interpolated samples omit the field entirely so a Vega-Lite spec separates them with `isValid(datum.vertexIndex)`. The measure widget's built-in profile chart uses this: a clean line, a distinct point on each real corner with a `Vertex / Distance / Elevation` tooltip, and vertex 0 labelled **"1 · Start"** (the exact badge text used on the map) — replacing the old `point: true`, which dotted all ~50 interpolated samples equally and so said nothing about which points were corners. New `ProfilePoint` type, exported.
- **Direction badges on the map: `1 · Start` and `2`.** Two problems, one marker. The profile runs around a closed loop, so its chart has a leftmost point but the map had no cue for WHICH corner that was; and marking only the start is still ambiguous, because from that corner the ring could run either way and clockwise vs counter-clockwise produce mirror-image profiles. The first two vertices are badged in draw order — the minimum that fixes a direction, and a constant cost: one badge per vertex would grow the clutter precisely as a footprint got complicated enough to need the cue. Draw order IS the order the profile walks, so badge N and the chart's Vertex N are the same point by construction. The chart still marks every corner. Displayed 1-based; `ProfilePoint.vertexIndex` stays 0-based, being an array index. Shown only with `profile` on, and cleared with the footprint.
- **`resamplePathWithVertices(points, count)`** in `geodesy.ts` — `resamplePath`'s evenly-spaced curve with the path's own vertices merged in by distance and tagged, coinciding samples replaced rather than duplicated. This is what makes a profile addressable back to the geometry that produced it.

## 0.6.2 — 2026-08-12

### Added
- **Region 3D export** (issue #34 — ported from a sibling project's proven implementation): the `draw` widget's `export-3d` attribute adds an "Export 3D" button that clips loaded `Tile3DLayer`/`BIMLayer` triangle geometry to the drawn footprint (a plain 2D ring — no elevation picking involved) and downloads the result as a portable GLB (positions re-framed to a local coordinate frame at the footprint's own centroid, so it opens correctly in Blender/three.js/etc. without needing ECEF-scale support), or `export-3d="b3dm"` for the same mesh wrapped for Cesium/3D-Tiles pipelines (with a `_BATCHID` attribute + a feature table, namespaced per source tileset so two different tilesets' local batch ids don't collide). Reuses the existing `om-tileset-load` consumer event — its own doc comment already anticipated "tools (e.g. region export) that need the real tileset" — to resolve the live `Tileset3D` registry; no new picking/loader plumbing needed. Each triangle exports with its own source color (standard glTF `pbrMetallicRoughness.baseColorFactor`, baked as per-vertex `COLOR_0`) — no textures (BIM/IFC materials are flat colors, not textured meshes — dropped rather than carried for a case this library doesn't have). Region export also only pulls in currently-**visible** 3D Tiles/BIM layers — a layer hidden via `visible="false"` (or the `toggle-layer` action) is skipped, with distinct console warnings for "nothing loaded yet" vs. "everything loaded but hidden."
- **Clip box** (issue #34 — the geometric complement to the export above): a new `<om-widget type="clip-box">` widget plus `<om-map clip-box-min="[lng,lat,elev]" clip-box-max="[lng,lat,elev]" clip-box-invert clip-box-highlight>` scene-state attributes cut a real axis-aligned 3D box through the whole scene — every layer is clipped by default, opt a layer out with `clip="off"`. `clip-box-invert` shows what's outside the box instead of inside; `clip-box-highlight` dims clipped-out geometry instead of discarding it (a non-destructive preview — nothing disappears). Works on any layer type, including georeferenced `Tile3DLayer`/`BIMLayer` content (3D Tiles, IFC/BIM models) — cutting into a dense BIM scene, not just flat `GeoJsonLayer` extrusions, was the whole point. New `set-clip-box {min, max, invert?, highlight?}` action (`{clear: true}` removes the box); attribute-backed, so changes are undoable and story-steppable. v1 is axis-aligned only — rotated/oriented boxes are a documented follow-up. The clip box itself renders as a visible, draggable solid cuboid with a double-headed-arrow gizmo on each of its 6 faces (pointing along that face's own normal, pixel-locked size so it stays grabbable at any zoom) — drag a face to resize the box directly, gated behind an explicit "Show face gizmos" toggle so the handles don't sit on top of ordinary map panning when not in use.
- **`BIMLayer` now lands on real terrain, not just near it** (issue #34 Part B groundwork): a georeferenced IFC file's `IfcMapConversion.OrthogonalHeight` (its real absolute elevation) was computed but never applied to the rendered model — correct on a flat basemap (a local Z≈0 model sits right on a Z=0 ground plane), wrong once real `terrain` is active (the model stayed at Z≈0 while the real ground elevation at any inhabited location is essentially never 0, burying it inside the terrain mesh). `BIMLayer` now applies its own `OrthogonalHeight` automatically whenever terrain is active — no attribute to author — reusing the same `tilesetPlacementMatrix` ENU re-anchoring the BIM workbench's `ifc-loader` widget already used manually for models it loads via drag-and-drop.
- **Depth-aware picking (`pickable="3d"`) + a real z on hover/click**: any `pickable` layer can opt into deck's depth-pick render pass with `pickable="3d"` instead of a bare `pickable` — terrain now sets this on itself — so a click/hover's resolved coordinate carries a real 3rd (elevation) component instead of the ray∩z=0-plane guess a flat pick gives you. `ctx.selection.coordinate` (and `<om-overlay>`/`show-tooltip` template interpolation, now `{{z}}`) carries it through end to end; absent (not `0`) when no layer in the scene ran the depth pass for that pick.
- **New example: `examples/features/widgets/3d-snapping-cutting-tools.html`** (replaces the earlier `bim-snap-export-clip.html`) — region export, clip box, XY snapping, and z-aware hover picking together against the buildingSMART Medical-Dental Clinic (IFC 2x3, CC-BY 4.0), the same public sample the BIM workbench demo uses. A real multi-storey building is what these tools need: dozens of walls give the snap agents genuine corners and edges to lock onto, and a dense interior is the point of cutting a box through it. The clinic georeferences itself through `IfcSite` and declares no `OrthogonalHeight`, so the page authors `terrain="off"` — a model with no vertical datum placed over a real DEM renders buried inside the terrain mesh.
- **XY snapping** (issue #34 Part A): `<om-map snap="vertex edge midpoint" snap-tolerance="12">` refines a click/hover to the nearest vertex, edge, or edge midpoint of whichever feature deck already picked under the cursor — a two-stage design (deck's own pick narrows to one feature per frame for free; only that feature's own geometry is searched, on the CPU, when snapping is on), not a spatial index. Applies to every vector layer by default (`snap="off"` opts a layer out, mirroring clip box's own default) and to a `BIMLayer`'s own edge/crease overlay — its real wall corners/edges, converted from the model's local mesh coordinates back to real `[lng, lat]` automatically (`site-placement.ts`'s new `localOffsetToLngLat`, fed the model's own reported georeference). Vertex beats midpoint beats edge in range-conflicts. Space suppresses snapping momentarily; a "Snapped: …" tip shows which agent fired. New `src/snapping.ts` (pure resolver, 18 unit tests). XY only for now — a snapped vertex takes the matched feature's horizontal position; threading its exact elevation through the shared draw/measure position type is a documented follow-up.
- **"Flat target plane" toggle for volume measurement** (`base-surface="custom"` only) — now a real semantic switch, not a rendering preference. Default (toggle off): the target surface is the terrain itself offset by the dragged distance — a slope-parallel prism, volume = |offset| × area, pure cut OR pure fill, and exactly **zero at rest** (previously the readout reported "grade everything to the centroid's elevation" numbers before the gizmo was ever touched). Toggled on: the target is one genuinely level plane, per-cell integrated — mixed cut AND fill on sloped ground. Toggling re-integrates the cached grid, so the rendered prism and the reported numbers are always the same shape. The drawn footprint ring itself always hugs real per-vertex terrain in both modes — only the target face changes. Also fixes the flat prism's broken rendering (missing side walls, mis-triangulated caps): its wall quads are vertical polygons, which the default XY-plane earcut triangulates to zero triangles — the explicit prism now renders through its own dedicated `SolidPolygonLayer` with `full3d` (the exact CityJSON-surfaces recipe), instead of mode-flipping the live extruded layer. The prism's ground edge is now DENSIFIED (~192 perimeter samples, each with its own terrain elevation from the same commit-time batch) instead of using only the drawn corners — corner-only geometry drew straight bottom edges across every groove between vertices — and the terrain-draped footprint stays visible through fills as the prism's conforming interior ground face.
- **Real per-cell volumetric integration** (issue #35 — replaces the v1 flat single-elevation approximation): closing a volume footprint now bulk-loads the DEM tiles covering its bbox (`loadHeightfieldForBounds`, budget-capped with honest zoom coarsening), lays a metric grid over the polygon in a local tangent-plane frame at the ring centroid (cell size = the DEM's ground-sample distance at that latitude — never silently finer than the data; Web Mercator's sec²(φ) area distortion avoided by construction), fills it by scanline point-in-polygon, and integrates terrain-vs-base per cell with bilinear, tile-seam-correct sampling — all in a Web Worker (inline-blob, CDN-safe, same pattern as the COG decoder; synchronous fallback when workers are unavailable). One footprint on undulating ground now reports mixed Cut AND Fill simultaneously, each with a published ±error (per-cell `cellArea × 1.5 × GSD`, summed per side — quoted against the SOURCE's GSD, never the grid spacing), plus cell size, GSD, and a no-data fraction, all on the `om-measure` readout (`cellSizeM`/`gsdM`/`cutErrorM3`/`fillErrorM3`/`nodataFraction`) and in the widget panel (± on the Cut/Fill rows, Base surface/Cell size rows, an under-reporting warning when data is missing). Without terrain, the flat fallback still runs — with no error figures, since there'd be nothing honest to quote.
- **`base-surface` attribute on the measure widget** (issue #35 — "Multiple Base Surfaces"): `custom` (default) keeps the draggable gizmo's target plane — drag frames re-sum the cached per-cell grid synchronously (`reintegrateCustomBase`), so the numbers stay real integration all through the gesture; `triangulated` (Delaunay TIN over densely-resampled boundary elevations — the drone-survey stockpile default, following a pile's toe all the way around), `plane` (least-squares fit), and `lowest`/`highest`/`average` derive the base from the footprint's own boundary — stockpile-style: no gizmo, the volume reports immediately on close. Switching strategies re-integrates against cached tiles (no re-fetch). Validation warns on unknown strategies and on `base-surface` without `"volume"` in `modes`.
- **`terrain-heightfield.ts` is now bilinear and seam-correct**: `elevationAt` interpolates over the four surrounding DEM pixels — across tile boundaries, with the neighbor tiles a tile-edge point needs auto-prefetched — upgrading the elevation profile and vertex sampling for free (previously nearest-pixel). Missing corners renormalize rather than failing the whole sample.
- **Cut/fill volume measurement**: the `measure` widget gains a third mode, `modes="distance area volume"`. Outline a footprint (closes like `area` — double-click or Enter); while flat (no drag yet) it drapes onto the terrain surface exactly like the sketch preview that drew it, then a real 3D double-headed arrow gizmo (an orange cylinder shaft with a cone at each end, one inverted) appears at its centroid — drag it up to fill or down to cut, and it switches to a solid extruded prism at that instant. Reads out `cutMeters3`/`fillMeters3`/`netMeters3`/`totalMeters3` (Net signed fill−cut, Total unsigned cut+fill, each labelled with its own convention) alongside area/perimeter via the `om-measure` event. The gizmo is a FIXED SCREEN-PIXEL size (derived from the current zoom/latitude, not footprint- or drag-relative), so it stays a constant, grabbable size regardless of zoom or how far it's been dragged; the drag distance itself is unbounded — v1 has no real bulk elevation surface to derive a legitimate "how deep can this go" limit from, so there's nothing to clamp against. Requires `terrain` on `<om-map>` — validation warns when `volume` is authored with none. Cut/fill are computed by the real per-cell grid integrator (see "Real per-cell volumetric integration" below) — mixed cut AND fill within one footprint on undulating ground, not a flat single-elevation approximation.
- **Elevation profile, as a volume-mode `profile` attribute** (not a mode of its own): `<om-widget type="measure" modes="distance area volume" profile>` — closing a volume footprint also samples elevation around that same footprint's own perimeter (no separate line to draw) and dispatches it on the `om-measure` event's `profileSeries` field for a `dynamic-chart` widget to plot. Updates LIVE while still sketching, from the very first vertex — resampling immediately on each new vertex and, debounced (250ms), while just hovering the cursor around — not only once the footprint is closed. Validation warns if `profile` is authored without `"volume"` in `modes` (nothing for it to sample a perimeter around).
- **Cut/fill reporting factors** (`density`, `swell`, `shrink`, `deadband` — all volume-mode `measure` widget attributes). `cutMeters3`/`fillMeters3`/`netMeters3`/`totalMeters3` stay RAW geometric volumes — `deadband` (m³) zeroes out a figure below the threshold (drag noise near zero height), but `swell`/`shrink` never touch them, so these four keep answering "does this reach target elevation" regardless of what material's configured. `swell`/`shrink` (default 1×) instead populate two SEPARATE fields, `cutAdjustedMeters3`/`fillAdjustedMeters3`, on the standard Bank/Loose/Compacted earthworks convention: Adjusted Cut = raw × swell (loose/haul volume — excavating adds air voids, so it's bigger than the bank volume removed); Adjusted Fill = raw ÷ shrink (raw fill is already a compacted target-void volume, so the loose/borrow material actually needed is likewise bigger). `density` (t/m³ metric, lb/yd³ imperial) adds `cutMassKg`/`fillMassKg` — computed from the RAW volume, not the adjusted one, since swell/shrink change volume via air voids, not the actual mass of material; a second "adjusted tonnage" would misrepresent the same dirt as weighing differently depending on how it's packed. The widget's readout gets a separate "Material" section for the adjusted/tonnage figures, showing only when at least one of `density`/`swell`/`shrink` is actually configured — no separate on/off toggle, the attribute's presence is the opt-in. A new `stale` boolean on the readout flags the brief window between a footprint committing and its elevation sample resolving, so a consumer never mistakes a prior footprint's leftover numbers for current ones. Validation warns on a non-positive `density`/`swell`/`shrink`, a negative `deadband`, or any of the four authored without `"volume"` in `modes`.
- **`dynamic-chart` widget**: the same Vega-Lite rendering as the existing `vega-lite` widget, but data-driven by a live DOM event instead of a layer — `on="<event-name>"` + `series-field="<name>"` reads `event.detail[seriesField]` as the chart's data on every matching event and redraws at a fixed `width`. A feature "freezes" the chart for free by simply omitting that field on a later event (no separate pause API) — built for the elevation-profile attribute above (a feature that computes its own series live as the user draws and has no layer of its own to bind to), but intentionally generic (no elevation/measurement-specific code) so it's reusable for anything that needs a chart fed programmatically.
- **`geodesy.ts` gains `intermediate(a, b, fraction)` and `resamplePath(points, count)`**: `intermediate` is great-circle interpolation (spherical slerp) between two points; `resamplePath` walks a multi-segment polyline's cumulative length to place `count` evenly-spaced points along it — the elevation profile's sampling backbone. `midpoint()` is now defined as `intermediate(a, b, 0.5)` (same antimeridian-safe behavior, verified unchanged).
- **`terrain-heightfield.ts`: bulk terrain elevation sampling**, now wired to both volume mode's per-vertex/centroid sample and the elevation profile above. The existing `sampleTerrainElevation` is one network fetch per point — fine for volume mode's handful of footprint vertices, wrong for a profile's tens-to-hundreds of samples along a line. `loadHeightfield(points, terrain)` resolves every DEM tile the points touch, fetches and decodes each ONCE (deduplicated, in parallel, with an 8s per-tile fetch timeout), and returns a synchronous in-memory `elevationAt()` lookup — no further network access per sample. Tested entirely against synthetic, known-by-construction DEM tiles (no real ground-truth file needed or used), specifically covering the genuinely new risk vs. the single-point sampler: correctness across a tile SEAM.

### Fixed
- **The spacebar is no longer swallowed page-wide.** The snap-suppression key handler (`<om-map>`'s window-level `keydown`) called `preventDefault()` on the spacebar unconditionally — on every page containing a map, whether or not `snap` was configured, and regardless of what had focus. That broke space-to-scroll (the browser default, and how keyboard-only users page down) and space-to-activate on any focused `<button>`, including this library's own widget buttons. It is now gated on a snap resolver actually being configured, and skips space-activated controls (`button`, `summary`, `a[href]`, `[role=button]`, focusable elements) alongside the existing text-input guard. Snapping's own "hold Space to place a point without snapping" behavior is unchanged where snapping is on.
- **`clip="off"` (the clip box's documented per-layer opt-out) never worked.** It was published in the docs and offered by editor IntelliSense, but was not registered as a layer attribute — so it warned as an unknown-attribute typo, never reached the IR, and the clip box kept clipping the layer the author had explicitly opted out. `snap="off"` had a narrower version of the same problem: registered on only four vector layer types, so it was rejected on a `BIMLayer` — precisely the layer whose edge overlay snapping reads. Both are now registered on **every** layer type, matching their scene-wide defaults, and stripped before deck layer construction like the other OnlyMapJS-only props.
- **Snapping and clip-box attributes are now validated.** `snap`/`snap-tolerance` on `<om-map>` (an unrecognized agent, e.g. the plural `snap="vertices"`, silently left snapping off) and the per-layer `snap`/`clip` opt-outs (any value other than `"off"` is a silent no-op) now produce warnings naming the fix, closing the gap `snapping.ts`'s own doc comment already promised.
- **An antimeridian-crossing volume footprint silently reported 0 m³.** `loadHeightfieldForBounds` computed its tile span as `east - west`, which goes negative across ±180°; the span then passed the tile budget at max zoom and the cover loop produced no tiles at all, which the integrator read as "every cell is no-data." The span now wraps around the world and the cover collects tiles on both sides of the seam.
- **Region export could ship a deleted layer's geometry.** The visible-layer filter excluded a layer only when its `<om-layer>` existed *and* was `visible="false"`; a layer removed from the DOM fell through to *included*, and the tileset registry was append-only so it never aged out. Removal is now detected (and the registry entry dropped) while programmatically-built layers, which legitimately have no element, stay exportable.
- **Snapping no longer invents edges across a `MultiPoint`.** Its members were held in one shared ring, so the `edge`/`midpoint` agents snapped to segments between unrelated points — empty space where no geometry is drawn. Each member now gets its own ring; vertex snapping is unchanged.
- **`base-surface="triangulated"` no longer scales as cells × triangles.** The TIN evaluator tested every triangle's bounding box for every grid cell — ~1.4×10⁸ tests per integration at the 750k-cell budget. Triangles are now bucketed into horizontal bands (indexed by overlap, so a triangle spanning several bands is found from all of them) and a cell only tests its own band's. Results are unchanged.
- **The snap re-pick no longer rebuilds its layer-id list on every pointer move.** It is memoized against deck's layer-array identity, so the filter runs per layer-set change rather than per mousemove.
- **Region export yields a frame before its (synchronous, main-thread) clip and pack**, so the button's own click feedback paints instead of the tab appearing to ignore it. The work itself still blocks — it consumes live `Tileset3D` objects, which can't be handed to a worker the way the volumetrics integrator's decoded tile buffers can — and that limit is now stated in `docs/3d-assets.md`.
- **The "Snapped" tip anchors at the snapped point, at its real height**: the tip's overlay anchored at `[lng, lat]` with an implied z=0, so for an elevated vertex (a wall corner 400 m up) it rendered far from the visible point, drifting with camera pitch. `SnapResult` now carries the matched point's elevation and the tip anchors with it (the overlay's existing 3-component-anchor contract). The tip also hides (`clip-to-map`, opt-in per overlay) when its own box would spill past the map viewport — an overhanging absolutely-positioned box inflates the page's scrollable overflow, and the resulting scrollbar → map resize → reprojection loop was visible as view jitter.
- **`<om-map>` is now its own positioning context** (`position:relative` in the injected defaults layer): overlays and widget chrome are `position:absolute` children positioned in map pixels, and without it they resolved against whatever ancestor happened to be positioned — correct only on pages where that box coincided with the map's own. Author CSS still wins (same `@layer onlymap-defaults`).
- **XY snapping actually finds vertices now** — three independent faults fixed. (1) The resolver only understood GeoJSON-shaped picks, so flat-row layers (CSV/JSON + `get-position`-style accessors — most data) silently never snapped: the layer's own resolved accessors now synthesize the geometry (`get-polygon` → Polygon, `get-path` → LineString, `get-source/target-position` → LineString, `get-position` → Point). (2) Elevated vertices (a BIM model's wall corners) were projected to screen as if at ground level — hundreds of pixels from where they're actually seen, so never within tolerance: vertex elevations now carry through the screen-space tolerance test. (3) `BIMLayer`'s edge/crease overlay rendered at z≈0 regardless of terrain — buried the model's whole elevation below the mesh (and picked as phantoms where nothing visibly was): the outline now rides the same `OrthogonalHeight` placement as the mesh, via `coordinateOrigin`'s elevation component (the matrix is rotation+scale only and silently drops a z).
- **Clicks no longer "pass through" tall content onto the ground behind it**: with snapping on, a click/hover that picks nothing snappable but DOES hit a real (non-terrain) feature now resolves at that feature's own coordinate — depth-aware (`unproject3D`) when the 3D pick pass ran — instead of falling back to the original pick's ray∩ground point far behind a building.
- **Activating the clip box crashed every placed BIM/3D-Tiles sublayer** ("invalid latitude" on each mesh primitive, model gone until reload): `ClipBoxExtension` projected the box's world-anchored lng/lat corners through `Layer#projectPosition`, which applies the layer's own `modelMatrix` — a placed model's meters-scale ENU matrix — to the *input* before interpreting it as lng/lat. The matrix is now suppressed for the corner projection, and a degenerate frame falls back to drawing that layer unclipped (with a one-time console warning) instead of throwing — a draw-time throw makes deck drop the layer entirely.
- **The `draw`/`measure` widgets' own geometry was invisible under an active `terrain`**: every runtime-internal layer was unconditionally forced to `terrain="off"`, so a sketch/measurement's plain `[lng, lat]` vertices rendered at literal sea level — hidden below or behind a raised terrain mesh — instead of draping onto its surface. An internal layer's own explicit `terrain` attribute now wins over that default (other internal layers that never set one, like trace-temps, are unaffected); the shared draw-preview and measure's committed-geometry/label layers opt into `terrain="drape"`.
- **Double-click-to-close on a `draw`/`measure` polygon could silently fail to finalize, or reopen a stray one-vertex shape right after closing**: the native `dblclick` event (which triggers the close) can fire before deck.gl's own click-gesture recognition has settled, so the double-click's own two taps were unreliable as vertices and could arrive late as an independent, unwanted click. Closing now uses the already-reliable hover cursor position as the final vertex instead of depending on the taps, and a stray click landing within a small pixel radius of the just-used closing point is swallowed rather than starting a new shape (a real double-click's two physical taps rarely land at the bit-identical pixel, so this is a proximity match, not exact equality).
- **The volume gizmo could render with its shaft/bottom cone invisible or buried underground**: deck's default lit material shaded faces pointed away from the scene light near-black (fixed via unlit rendering), and the gizmo's rest position extended symmetrically below the surface, occluded by the terrain/fill (fixed by keeping its floor pinned above ground). It's now also sized relative to the footprint instead of a fixed constant, and the extruded prism renders with `wireframe` (vertical struts + top/bottom rings) for both fill and cut.
- **A cut's extruded prism was invisible, including its own starting footprint**: the whole thing sits entirely below the original ground, so the opaque terrain mesh fully occludes it from a normal view — the `wireframe` struts existed but were behind the terrain, and even the prism's own top face (at ground level) was unreliable to see, being nearly coplanar with the terrain mesh. The original footprint now stays visibly shaded (the same green as a fresh/at-rest footprint) throughout a cut; a dedicated depth-test-disabled line layer draws one vertical strut per footprint vertex from ground down to the cut depth plus the closed target-ring boundary at the bottom (unshaded, just an outline) — visible through the terrain, so a cut's shape and depth read visually instead of only through the numeric Cut readout.
- **The extruded volume's base could visibly float above or sink below the terrain on sides away from the footprint's center**: v1 samples one flat elevation at the centroid for the cut/fill math (unchanged, still documented as a v1 simplification — see issue #35), but the rendered base ring now additionally samples each vertex's own real ground elevation, so the footprint's corners hug the actual terrain instead of a single flat plane.
- **The volume readout could claim "sampling elevation…" while the footprint was still an open, unclosed preview**: that state is now distinguished from an actually-closed footprint awaiting its terrain sample; a 3+-vertex preview shows live area/perimeter (matching `area` mode) with no cut/fill numbers until the shape is genuinely closed.
- **Dragging the volume gizmo far enough could make the whole extrusion (and its target-ring boundary) vanish, and cutting kept the gizmo pinned at the original ground instead of tracking the excavation**: root cause was the gizmo's own shaft length scaling with `|heightOffsetM|` with no upper bound, pushing its Z far enough from the scene to plausibly lose float precision in deck's projection. Fixed at the source — the gizmo is now a FIXED SCREEN-PIXEL size regardless of drag distance or zoom (re-derived from the current zoom/latitude on every viewport change, not just on drag/commit) and tracks the current working face symmetrically on both sides (just above the fill top while filling, just below the cut floor while cutting, rather than staying pinned at the original ground). The drag distance itself is no longer clamped at all (an earlier footprint-scaled clamp, and later a flat numerical backstop, were both removed in turn — neither reflected real ground-truth depth, and the float-precision failure mode they guarded against is now fixed at its actual sources: the fixed-pixel gizmo above, plus the `farZMultiplier` fix below).
- **The gizmo became invisible while cutting, immediately after the fix above; then became noticeably smaller and self-occluded oddly when made visible again; then its elevation tooltip disappeared too**: tracking the cut floor means the gizmo (and its tooltip, anchored at the gizmo's own vertical midpoint) sits below ground the same way the cut prism/guide lines do, and was occluded by the opaque terrain mesh the same way they were before their own fix. Disabling depth-testing unconditionally (the first attempt) fixed the occlusion but broke the gizmo's OWN internal self-occlusion — with 3 separate mesh instances (shaft + 2 cones) and no depth test, whichever drew last simply painted over the others regardless of true depth, most visible at closer zoom. The depth-test bypass is now conditional (only while actually cutting, re-evaluated every frame) and shared by the tooltip; the gizmo's fixed size was restored to its original scale (an intermediate fix had shrunk it below what it always was, not just capped its growth at extreme drag distances), then later halved again on request now that its size is a deliberate, tunable constant, not a bug; and `PopupLayer` (the tooltip's underlying layer) gained the same `parameters` passthrough as its earlier `pixelOffset` addition, since depth-test toggling wasn't previously plumbed through the composite layer at all. The tooltip text is now also prefixed `"Elevation: "` so the number isn't ambiguous out of context.
- Added a simple always-on tooltip beside the volume gizmo showing the current drag magnitude as an absolute value (m/ft depending on units) — no more needing to check the widget panel to see how far you've dragged. Cleared by a real screen-pixel offset (a new `PopupLayer` `pixelOffset` override), not a world-space one — a fixed-meters gap shrinks to fewer screen pixels at low zoom than the badge needs, which caused a reported overlap with the gizmo mesh.
- **The gizmo, its target-ring boundary, and its tooltip could all disappear together at high zoom on a deep cut** — a different bug class than the earlier occlusion fixes above: deck's far clipping plane is computed in units that stay roughly constant across zoom levels, while a fixed real-world depth maps to a progressively larger clip-space distance the closer you zoom in, eventually falling outside the camera's view frustum entirely (culled, not merely hidden behind something). The standalone-mode view (the mode `terrain`, and therefore the volume tool, always runs in) now sets `farZMultiplier: 10` — the effective ceiling for this setting, since deck's own horizon-distance cap clamps any higher value to the same result.
- **`DrawController.deleteLast()` never notified observers**, unlike its sibling `clear()` — a controller watching a target (e.g. `measure` in volume mode) kept showing numbers for a shape that had just been deleted, with no later mutation guaranteed to correct them. Now mirrors `clear()`'s own `notify()` call.

## 0.6.1 — 2026-08-06

### Added
- **`ylorrd` joins the curated raster colormaps**: the ColorBrewer yellow→orange→red sequential ramp now renders a proper gradient in the legend (any sprite colormap always rendered on the map; only curated names get legend ramps) and is listed in the docs as the gentler alternative to `turbo`/`jet` for heat-like fields.
- **`selection-type` on `<om-overlay>`** (React: `selectionType` on `<OmOverlay>`): scope a selection-anchored overlay to one pick type — `"click"` or `"hover"`. Fixes the reported ghost-popup bug: a popup wired to open on click re-anchored *and re-interpolated its template* on every hover pick (deck fires hover on all pointer movement), so it followed the pointer onto other features and rendered their objects into the wrong template with blank fields — with no author-side workaround. With `selection-type="click"`, hover picks are inert; a click on empty space still dismisses (empty picks now carry the pointer-event type internally), while hovering empty space no longer does. Absent attribute keeps the old behavior. Validation warns on a typoed value and on `selection-type` without `anchor-from="selection"`; the test harness's `clearSelection()` gains a kind (`"hover"` default, `"click"` for empty-space clicks).
- **BIM / IFC support**: `BIMLayer` loads `.ifc` files entirely in the browser (web-ifc WASM, CDN-fetched + integrity-pinned on first use, never bundled) and renders them as 3D Tiles; per-element **feature picking** on `Tile3DLayer` (`pick-features`, EXT_structural_metadata property tables, texture-backed IDs included); declarative **isolate / hide / ghost** (`feature-filter-field` + `isolate-features`/`hide-features`/`ghost-features`) and **style-by-property** (`feature-color-by`/`feature-color-scale`/`feature-palette`); **multi-model federation** (`ifc-loader federate`) and an AABB **clash-detection overlay**; widgets `ifc-loader`, `ifc-browser`, `feature-inspector` (alias `ifc-inspector`), `ifc-clash`; IFC georeferencing via `IfcMapConversion` (UTM + non-UTM projected CRS, grid-convergence heading correction) with a structured warning when a model's placement can't be trusted.

### Changed
- **Explicit-terrain contract for georeferenced BIM**: the auto-terrain reaction — the library writing `terrain="mapterhorn"` onto the map at load time — was removed as a violation of the what-you-write-is-what-you-see contract. In its place, a model that actually resolves real-world elevation (`IfcMapConversion` + `OrthogonalHeight`) loading on a map with no `terrain` attribute raises a structured **error** through the validation channel (report-only, never a write; any authored value satisfies it, including an explicit `terrain="off"`). Checked at load time against the file's resolved facts, so flat models with no elevation data don't false-positive.
- Same contract for **basemap**: the `ifc-loader` widget no longer switches the map's `basemap` on/off as a side effect of a drop — `<om-map>` scene attributes are author-owned. A georeferenced model landing on a map with no basemap and no terrain raises a structured "no spatial context" warning instead.
- Widgets gained a `destroy` teardown hook; removing an `ifc-loader` (or its map) now releases all loaded-model resources.

### Fixed
- **`ZarrLayer` ignored `select` changes**: writing the `select` attribute (the documented animation path) re-rendered stale cached chunks instead of re-slicing — deck's `TileLayer` only refetches when `updateTriggers.getTileData` changes, and that trigger was never wired. Scrubbing or animating any non-spatial dimension now repaints; the store stays open and cached across frames. Also guards a first-paint race on the same path: the frame drawn right after a re-slice could rasterize the reprojection mesh incompletely and stick (nothing scheduled another frame on an idle map) — one extra redraw is now poked in after the tiles load.

## 0.6.0 — 2026-08-06

### Changed
- **Licensing gate reworked: free-tier caps apply only on hosted http(s) pages.** In a dev context — localhost/loopback, `file://`, any non-web scheme, or headless — every cap (5 layers / 25k rows / 20 MB) lifts entirely. The attribution badge stays in all contexts. The exemption is a technical convenience, not a license grant: commercial deployment (hosted or packaged) still requires a commercial key — enforcement for shipped apps is legal, not technical (LICENSE.md §3).

## 0.5.12 — 2026-08-05

### Added
- This `CHANGELOG.md` — a version-by-version record, shipped in the package and mirror.

### Fixed
- **`highlight-color` was silently inert** with the library's own `highlighted-id` / `highlight-feature` selection: the auto-derive compiled it to a function accessor, but deck's `highlightedObjectIndex` path only honors a plain color array — selections rendered in deck's default navy. It now resolves as a constant color (array or hex), which drives both the programmatic-highlight and hover-highlight paths.

## 0.5.11 — 2026-08-05

### Added
- **`ZarrLayer`** — Zarr / GeoZarr raster layer: chunked N-dimensional array data (climate/weather grids, datacubes) rendered on the GPU (`@developmentseed/deck.gl-zarr` + zarrita, a lazy chunk). `variable` + `select="time=0, …"` pick the slice; a GeoZarr store georeferences itself, a plain Zarr takes manual `bounds`/`crs`/`spatial-dims`; `min`/`max`/`colormap`/`nodata` and the legend reuse the COGLayer pipeline. `src` can point at any public, CORS-enabled remote store — no server setup.

## 0.5.10 — 2026-08-04

### Added
- **Dashed lines** — `dash="[6, 3]"` (or SVG-style `dash="6 3"`, plus `dash-justified`) on path-stroking layers (PathLayer/GeoJsonLayer/PolygonLayer/TripsLayer), wired through deck's `PathStyleExtension`.

## 0.5.9 — 2026-08-04

### Fixed
- Layers now render across the antimeridian and when zoomed out past a single world copy (standalone maps set `MapView({ repeat: true })`). Previously, data near ±180° or a wide zoomed-out view went blank.

## 0.5.8 — 2026-08-04

### Fixed
- **COGLayer** works from a CDN / cross-origin build. Its decode worker is now inlined as a same-origin blob and asset paths are relative (`base: "./"`); previously it rendered nothing on any built page served from a CDN (present since 0.5.2).

## 0.5.7 — 2026-08-04

### Added
- **`ImageOverlay`** — georeferenced drone-JPEG overlay: reads GPS/EXIF + DJI-XMP, computes a flat-ground WGS84 footprint, bakes yaw/roll. `OmMap.resolveImageOverlay(fileOrUrl)` preprocesses once for persistence; explicit `bounds` reconstructs without re-reading EXIF.

## 0.5.6 — 2026-07-31

### Added
- **Safe date formatting** — `formatDate($time, 'datetime', 'UTC')` turns epoch-millisecond/ISO fields into readable `get-text` labels without enabling arbitrary JavaScript; the built-in filter widget shares the contract.

## 0.5.5 — 2026-07-31

### Added
- **GeoParquet** data format (`.parquet` / `.geoparquet`) — cloud-native columnar vector: all-Point files stay columnar, lines/polygons become GeoJSON features; requires the `geo` metadata (WKB) and CRS84/EPSG:4326.

## 0.5.4 — 2026-07-30

### Added
- **GPX** (`.gpx`, waypoints/tracks/routes, `#fragment` part selection) and **FlatGeobuf** (`.fgb`, cloud-native binary vector) data formats.

## 0.5.3 — 2026-07-30

### Added
- **`measure` widget** — geodesic distance and area with live per-segment/total labels, a metric/imperial/nautical units toggle, and an `om-measure` readout event.

### Changed
- Validation flags a data-driven expression (`$field`, `scale()`, …) placed on a scalar attribute — the silent "invisible layer / black squares" trap.

## 0.5.2 — 2026-07-29

### Changed
- Made `om-map-point` (raw map click/hover capture) discoverable by task in the skill and `llms.txt`, steering agents away from poking deck.gl internals.

## 0.5.1 — 2026-07-29

### Added
- **Tiled layers** — `{z}/{x}/{y}` `data` templates for `TileLayer`/`MVTLayer` (raster templates get a built-in `BitmapLayer` sublayer; MVT self-renders with `get-*` accessors on decoded features).

## 0.5.0 — 2026-07-28

### Added
- **CityJSON / CityJSONSeq** ingestion — semantic 3D city models decoded to extruded footprints, or per-face surfaces with `?om-surfaces=1`; national coordinate grids reproject automatically.
- First-shot layout guardrail: a bare `<om-map>` with no author height still renders (injected `display:block` default + 400px floor + an actionable console warning when it still collapses).

### Changed
- The free-tier per-layer row cap now truncates to the first rows with a dismissible on-map notice instead of hard-dropping the layer.

## 0.4.x — 2026-07-22…27

### Added
- Managed, adaptive **widget layout**: eight logical `position` slots, same-slot stacking with shared gaps, compact-button clustering, automatic folding into drawers on narrow maps, and the `check-layout` CLI that audits a manifest's widget layout in headless Chromium.

### Fixed
- Post-publication review hardening across the layout and widget features.

## 0.3.x — 2026-07-16…

### Added
- Native **GeoTIFF / Cloud-Optimized GeoTIFF raster** layer (`COGLayer`) with `min`/`max` rescale and bundled colormaps.
- A full 3D scene from attributes: `terrain`, scene `lighting`, and canvas `snapshot()`.
- CDN-delivery posture: a single-file standalone bundle plus raw-file-CDN guidance.

## 0.2.x

### Added
- The v0.2 format registry: CSV/TSV (typed columns), Shapefile (+`.dbf`), KML, and Apache Arrow / GeoArrow (a columnar fast path).
- First public npm release of `@nika-js/onlymap`.

## 0.1.x

### Added
- The initial declarative core: `<om-map>` / `<om-layer>` / `<om-widget>` / `<om-overlay>` / `<om-behavior>`, the manifest reconcile loop, the `get-*` accessor expression compiler, and MapLibre basemaps — no build step, no imperative deck.gl code.
