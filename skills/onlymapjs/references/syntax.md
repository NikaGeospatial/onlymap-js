# OnlyMapJS Syntax Reference

This reference is public-safe and self-contained. Use it when authoring or reviewing OnlyMapJS manifests.

## Import Patterns

Vite/npm project:

```html
<script type="module">
  import "@nika-js/onlymap";
  import "@nika-js/onlymap/onlymapjs.css";
</script>
```

Static CDN page (raw-file CDNs only — unpkg/jsDelivr; never esm.sh or another rebundling CDN, which duplicates the WebGL runtime and breaks layer shaders):

```html
<link rel="stylesheet" href="https://unpkg.com/@nika-js/onlymap@0.17.1/dist/onlymapjs.css">
<script type="module" src="https://unpkg.com/@nika-js/onlymap@0.17.1"></script>
```

Always include `onlymapjs.css` — it carries the MapLibre basemap styles and the no-JS fallback rules (`<om-fallback>` / default banner). For the fallback to work in script-disabled previews it must load without JavaScript: a real `<link rel="stylesheet">` or inlined `<style>` on no-build pages (a bundler-emitted stylesheet is fine in npm projects).

## Elements



### `<om-map>`

Root element. Children are layers, widgets, overlays, behaviors, stories, and an optional fallback.

Common attributes:

- `center="[lng, lat]"`
- `zoom="11"`
- `pitch="55"`
- `bearing="20"`
- `basemap` — a free preset (`liberty`, `bright`, `positron`, `dark-matter`, `voyager`, `osm`, `satellite` — keyless imagery, 2016 Sentinel-2, sharp only to ~z13–14; keyed `maptiler-streets|dataviz|satellite` with `basemap-key="…"` or `OmMap.configureBasemap({ maptilerKey })`), `maplibre` (bare demo style), a MapLibre style URL (any scheme fetch supports, including desktop asset protocols; query strings fine), or `none` (standalone canvas). The attribute is live: writing it switches the basemap in place (camera and layers survive). Register more with `OmMap.registerBasemap(name, { style })`.
- CAMERA LIMITS, each applied live when the attribute changes, with or without a basemap, and usable together:
  - `max-bounds="west,south,east,north"` — degrees, longitudes first (`max-bounds="103.6,1.2,104.1,1.5"`). The view CENTRE cannot leave the box: a drag, wheel zoom, pinch, keyboard pan or double-click stops at the edge instead of crossing it and snapping back. Programmatic moves are held too — `flyTo`, `setView`, `zoom-to-feature` and fit actions aimed outside land on the nearest point inside. Removing the attribute lifts the limit; a new box that excludes the current centre moves the camera in at once.
  - It limits the CENTRE, not what is visible: the reader still sees up to half a viewport past each edge. This is deliberately not MapLibre's `maxBounds` (which keeps the whole viewport inside, and so raises the minimum zoom with the box and the map's size): a box smaller than the viewport is fine, the zoom range is untouched (`min-zoom` is how you limit that), and the same box behaves the same on a map of any size. To keep the edge of the data from showing, make the box smaller than the data by the margin you want.
  - Works on a projected (`crs`) map too. A box across the antimeridian (west > east) is not supported.
  - A wrong count, a non-number, west ≥ east or south ≥ north is a validation ERROR naming the problem, and the camera is left unlimited (also a console warning at runtime). A `center` outside the box is a warning: the map opens on the nearest point inside.
  - `min-zoom="10"` — how far OUT the reader can zoom. `max-pitch="45"` — how far they can tilt, in degrees. Both sit on the controls, so a gesture past the limit is refused rather than snapped back.
- `sync-camera="<id of another om-map>"` — links this map's camera to that map's, in BOTH directions, for a side-by-side comparison. Put it on one map of the pair:
  - Moving either map — drag, wheel, pinch, rotate/tilt, keyboard, `flyTo`, a story step — moves the other to the same centre, zoom, bearing and pitch, on every frame of the gesture (not when it ends), with no echo between them.
  - The map WITH the attribute takes the other map's camera when the link is made (page load, or either map being added later), so it needs no `center`/`zoom` of its own.
  - The two maps may be different sizes and use different basemaps (or none). Each keeps its own `min-zoom`, `max-pitch` and `max-bounds`: a synced move is held by the receiving map's limits, and a map held back does not pull the other back.
  - Three or more maps: chain them (`b` names `a`, `c` names `b`) or point several at one. Moving any of them moves all.
  - The id is looked up when a camera moves, so either map can be removed and added again (or replaced by a new element with the same id) and the link continues. Change the attribute to link to a different map; remove it to unlink.
  - The receiving map's `om-view-changed` reports `origin: "programmatic"`.
  - An id that names nothing, names this map, or names an element that is not an `<om-map>` is a validation ERROR; nothing is linked.
- `swipe-position="0.5"` — where the SWIPE-COMPARISON divider is: a fraction of the map's width from the left, 0 (far left) to 1 (far right); default 0.5. The comparison itself is authored on the layers (`swipe="left"` / `swipe="right"` on `<om-layer>`, below); this attribute is optional.
  - The divider appears by itself once a visible layer has `swipe="left"` or `swipe="right"`, and goes when none has. Layers tagged left draw only left of it, right only right of it, untagged layers and the basemap on both sides.
  - The reader moves it by dragging (mouse or touch) anywhere along its line, or with the keyboard once it has focus: arrow keys 1%, Shift+arrow / PageUp / PageDown 10%, Home / End to the ends. It is a slider named "Comparison divider". A drag or key on it never moves the camera.
  - From code: `map.setSwipePosition(0.3)`, `map.getSwipePosition()`, and the `om-swipe-changed` event (`detail = { position, origin }`, `origin` `"user"` for a drag or key and `"programmatic"` for the attribute or the method), fired on every change, during a drag too. Writing the attribute moves the divider; a reader's drag does NOT write the attribute back, and the position the map opens at is not reported as a change.
  - A move costs one redraw. No layer is rebuilt and no data is reloaded, so it stays smooth over large rasters.
  - The cut is a straight vertical line on screen at any pitch or bearing, with or without a basemap, on a `crs` map and on a globe. Hover, click and `pickAt` do not reach a layer where it is not drawn.
  - `snapshot()` shows the split as on screen. The SVG/vector export does not apply it.
  - To drive the position from a control of your own, hide the built-in divider: `om-map [data-om-swipe] { display: none !important }`.
  - A value that is not a number is a validation ERROR (the divider stays where it is); a number outside 0 to 1 is a warning and is held to the nearest end; `swipe-position` on a map with no tagged layer is a warning.
- `double-click-zoom="false"` stops a double-click (and double-tap) zooming, for a page that gives the gesture its own meaning.
- `attribution="false"` to opt out of the automatic provider-attribution control (only if you render equivalent credits yourself)
- `validate` to show live validation errors during authoring
- `map-id="<random UUID>"` — identifies the map artifact for usage telemetry (not a visitor id). Include one on new complete pages, freshly generated — never copied from an example; deleting it is the opt-out.
- `telemetry="off"` disables usage telemetry for this map (global: `OmMap.configureTelemetry({ disabled: true })`)
- Content Security Policy: no attribute. The library's own UI runs under `style-src 'self'; style-src-attr 'none'` as it is; `OmMap.configureCsp({ nonce })` passes the page's nonce for browsers without constructable stylesheets (see "Content Security Policy" below).
- `license-key="om_live_…"` — lifts the free-plan limits (5 layers, 25k rows per layer — a layer past the layer cap doesn't render, a layer past the row cap renders its first 25k rows plus a dismissible on-map notice; caps apply only on HOSTED http(s) pages — localhost/file:// and other dev contexts run uncapped, badge stays) and removes the corner badge; publishable origin-restricted token, safe in page source (`acme.com` = that host only, not `www.`; `*.acme.com` = the apex plus every subdomain; a map in an `<iframe srcdoc>` counts as the embedding site unless the iframe is sandboxed without `allow-same-origin`) (or `OmMap.configureLicense(key)` once). `OmMap.getLicenseStatus()` → `{ key, reason, exempt, plan, limited, keyId, expiresAt, expiresSoon }` says what became of the key — `key` is `none|verifying|valid|expired|wrong-domain|wrong-app|invalid|unverifiable`, `reason` the why in words, `plan` the plan in effect (`"dev"` on localhost, where limits are lifted — test `key`, not `plan`), `limited` whether the free limits apply, `expiresAt` the ISO instant (UTC) the key stops working; `exempt: true` = a key for another site honored only because the page is on localhost. `await OmMap.configureLicense(key)` resolves to that status; `OmMap.subscribeLicense(fn)` calls back on a change, and `<om-map>` dispatches a bubbling `om-license-changed` event with the status as `event.detail` (React: `useOmLicense()`). A refused key never breaks the map, so a page that must not run on the free plan checks `key !== "valid"` and says so itself. An EXPIRED key falls back to the free plan (an open page at the moment the key ends) and shows visitors a dismissible top-center notice ("Your API key has expired, please contact us if you wish to renew it.") — the fix is a renewed key, never hiding the notice. In a valid key's LAST 7 DAYS the same notice appears ahead of time ("Your API key expires in 5 days…"), the console warns once and the status has `expiresSoon: true`; the key keeps working until its end. A key that is NOT ACCEPTED (another site or app, cut short, forged, an insecure page) is loud too: a notice on the map, a console error and a structured error each map reports once on its runtime-error stream (`onRuntimeError` in React; `om-validation-error` on a `validate` map) — the map still draws, on the free plan. Free-plan violations don't break the map: the offending layer isn't rendered and validation names the limit. Badge removal is a permission, not a requirement — `keep-badge` on `<om-map>` (or `OmMap.setKeepBadge(true)`) keeps it on a paid plan, rendering the credit without the free-tier license sentence; on the free plan it changes nothing. The preference is page-level and live (editable after boot), and a sheet's foot credit follows it; `<om-cartograph keep-badge>` opts one in on its own, for a static sheet with no map runtime. A map mounted INSIDE a cartograph frame carries no badge of its own — the sheet is the published artefact and credits the whole page once, so N frames do not mean N badges.
- `terrain="terrarium|<preset>|<{z}/{x}/{y} DEM URL>|off"` — 3D elevation surface. `terrarium` is keyless (AWS; it carries the seabed only to zoom 10 — above it the ocean decodes as 0 m, so a seafloor needs `terrain-max-zoom="10"`); `mapterhorn` is also keyless (land only — its sea is flat); `seascape` is keyless BATHYMETRY (Open Waters: GEBCO worldwide, regional surveys to zoom 14, land a flat +2 m, not for navigation) — the preset for a seafloor; `maptiler-terrain` needs `basemap-key`/`configureBasemap`; raw DEM URLs need `terrain-decoder` (`terrarium`, `mapbox-rgb`, or `{rScaler,gScaler,bScaler,offset}` JSON). `terrain-exaggeration` scales relief (1 = true); `terrain-max-zoom` = the provider's REAL tileset cap; `terrain-texture` drapes a `{z}/{x}/{y}` imagery template. Geographic layers drape automatically; per-layer `terrain="drape|offset|off"` overrides (3D-model layers default to `offset`). Terrain REPLACES an active basemap while on (restored when off) — validation warns. Register presets with `OmMap.registerTerrain(name, {...})`; `set-terrain` action + `terrain` watch token; attribute-backed (undoable). **BIM requires explicit terrain**: a model that resolves real elevation on a map with no `terrain` attribute raises an ERROR through the validation channel at load time — the library never writes `terrain` for you; author a preset (`mapterhorn`, keyless) or an explicit `terrain="off"` for flat-ground siting. To read where the camera is — a depth or altitude gauge — call `map.getCamera()` (`altitude`, `targetElevation`, `clearance`, true metres, null until the DEM tile under the point loads); poll it from `requestAnimationFrame`, never by re-reading the DEM tiles yourself. To fly DOWN into terrain — a canyon, a seabed — set `camera-target="terrain"` (the camera orbits the ground under the view centre, so zooming in descends; needs `basemap="none"`, which terrain forces anyway; error on a `crs` map) and `camera-clearance="<metres>"` (the eye never comes closer to the ground; held for gestures, flights and buttons alike). Never script the camera height through `map.core`/deck — these two attributes are the whole of it. SEVERAL DEMs (a sharp survey over a coarse regional grid): `<om-terrain id="survey" src="…/{z}/{x}/{y}.png" decoder="terrarium" extent="[w,s,e,n]" max-zoom="14">` children, ranked in `terrain="survey, context"` — first-ranked wins inside its extent, the ground is partitioned (no z-fighting, never push one DEM down to hide it); every source but the last needs an `extent`; at most 4; `terrain-exaggeration` stays on the map. A survey with GAPS: `nodata="-32768"` (the value its tiles use where there is no data) — the mesh ends at the last measured cell and the next-ranked source shows through, colour and height (offset markers stand on it); with nodata a source needs no `extent`. Never use `nodata="0"` (sea-level ground becomes holes). Datasets on different vertical datums: `vertical-offset="-0.8"` (metres, before exaggeration) on the source — not a way to hide a bad join. Single DEM: `terrain-nodata` / `terrain-vertical-offset` on the map. To CHECK a user's own sources, run `npx onlymapjs inspect-terrain page.html` (or `await map.inspectTerrain()`): it samples the tiles along each extent edge and reports a step (steady → the `vertical-offset` to set; uneven → the data disagree) and no-data-like heights (→ the `nodata` to set). Run it before guessing either value. A user's own DEM as a GeoTIFF: `npx onlymapjs dem-tiles survey.tif --out tiles` (needs `npm i -D geotiff`; `--crs EPSG:xxxx` if the file declares none) writes Terrarium tiles with no-data as -32768 and PRINTS the `<om-terrain …>` line (src, decoder, nodata, extent, zooms) — paste that line, do not hand-write the extent or zooms. Imagery sharper than the DEM (a z10 grid under z15 satellite tiles): `texture-max-zoom="15"` on the `<om-terrain>` (`terrain-texture-max-zoom` for one DEM) — tiles keep subdividing for the texture, heights rebuilt from the DEM's max-zoom; never raise `max-zoom` past the DEM's real limit to get there (404s blank the terrain). `terrain-tint="slope"` (+ optional `terrain-tint-flat`/`terrain-tint-steep` colours) shades ground by TRUE slope, 15°–35° blend — never bake slope colour into textures; `terrain-tint="depth"` (+ optional `terrain-tint-shallow`/`terrain-tint-deep` colours, `terrain-tint-max-depth` true metres, default 3000) shades the SEABED as if through water — shallow tint at the coast, fading to the deep colour on a square-root ramp; land is untouched, so it marks the water without `sea-surface`; `terrain-tint="slope depth"` applies both; `sea-surface="rgba(40,110,160,0.3)"` is a translucent plane at sea level (standalone maps only). Imagery on the LAND over a visible seafloor (a coast with its towns, the seabed bare): `terrain-texture="…{z}/{x}/{y}…"` plus `terrain-texture-mask="land"` — cut at the DEM's own sea level, every source's texture, the bare seabed tinted by `terrain-tint` if set; `"sea"` is the reverse (a chart on the seabed). Never a MapLibre `basemap` for this (terrain replaces it) and never a hand-drawn coastline polygon; draped layers are never masked. Terrain PRESETS credit themselves (on the map, in `attributions()`, on cartograph sheets); a raw DEM URL is the author's to credit — add a credit line yourself for your own survey tiles.
- `lighting="daylight|studio|flat|custom"` — scene lighting for 3D content (extruded polygons, models); absent = deck defaults. Preset seeds values; `lighting-ambient`, `lighting-sun` (intensity; 0 removes the sun), `lighting-sun-azimuth` (° CW from north), `lighting-sun-elevation` (° above horizon), `lighting-camera` (model-inspection fill) override individual fields; `lighting-sun-date` (ISO 8601 or epoch ms) computes the sun from solar position at the map center and wins over azimuth/elevation. Attribute-backed: changes are undoable, and the `set-lighting {lighting, sunAzimuth, …}` action makes lighting story-steppable (`lighting="default"` removes the whole attribute set; a bare preset is a clean reset). `<om-widget type="lighting">` is the native UI. Widget scripts can `watch = ["lighting"]`.
- `opacity-curve="perceptual|linear"` — how every layer's `opacity` is drawn. `perceptual` (default) is deck.gl's curve: `opacity="0.5"` shows the layer at about 73%. `linear` draws the number as written: 0.5 is an equal mix of the layer and what is under it, the way CSS and OpenLayers blend. The whole map, every layer type (images, raster tiles, COG/Zarr, vector, 3D), `pulse`/story steps included; live. A `fade` begins and ends exactly at the opacities given, and follows deck.gl's curve in between. `opacity` always reads back as written — never pre-compensate (`opacity ** 2.2`). Already a straight blend on either setting, so unaffected: a colour's own alpha (`[r, g, b, a]`), `ghost-opacity`, and tiles the map shows as plain images (a server without CORS). React: `<OmMap opacityCurve="linear">`; controller: `opacityCurve` option, `setOpacityCurve()`, `getOpacityCurve()`; element: `map.getOpacityCurve()`.
- POST-PROCESS FINISHES (core `<om-map>`, no extra entry point needed) are `<om-effect>` children of `<om-map>`, which ARE deck's `effects` array (document order = pipeline order). Exactly one lane per element:
  - `preset="vintage|engraved|night|blueprint|riso|newsprint|muted"` — a named look. Override one knob with `<op>-<param>` (`grain-amount="0.02"`); get the preset as editable markup with `OmMap.expandPreset(name)`.
  - `op="tint|levels|saturation|posterize|vignette|grain|edges|blur|sharpen|halftone"` — one operation, its knobs as attributes.
  - an inline `<script type="application/json">` luma ShaderModule — raw GLSL, multi-pass, passed to deck untouched.
  Spatial knobs are MILLIMETRES (`size="0.12mm"`): they resolve against the live pixel density so a look keeps its physical size at print DPI, and a pixel value is a validation error. A preset is literally a saved op list. `set-effect {preset}` swaps it live and writes the document; `<om-widget type="effects">` renders that as preset radios (plus Off) and mirrors the document rather than holding state. With a MapLibre basemap the basemap is composited underneath and stays untreated — the validator warns.
- A REAL PROJECTION is `crs` on `<om-map>`: `<om-map crs="EPSG:5070" basemap="none" center="[-98,39]" zoom="4">`. The whole renderer draws in that plane — parallels curve, an equal-area projection is genuinely equal-area. Web Mercator and plate carrée need nothing; national grids and UTM zones resolve through proj4, loaded only when a map asks; anything else takes `crs-def="+proj=…"` or `OmMap.registerCrs(code, defOrFunctions)`.
  - THE AUTHORED CAMERA STAYS GEOGRAPHIC. `center` is lng/lat and `zoom` means what it always meant, so stories, `seek()`, `getCamera()` and state bridges are unchanged. Clicks report lng/lat, not plane metres.
  - Limits, each a validation ERROR with a fix, never a silent no-op: no MapLibre basemap (`basemap="none"`) — EXCEPT `basemap="positron"`/`"liberty"`/`"bright"`, which renders OpenFreeMap's vector tiles in the plane in the preset's colours on ANY crs, geometry only (no labels), credited automatically (`MVTLayer` works on any crs too: each tile is cut, projected and triangulated once in a worker), no `terrain`, no `pitch`/`bearing` (the view is planimetric), no H3/S2/geohash/quadkey layers (deck builds their geometry from a token inside the layer — convert the cells to polygons), and `crs` is LIVE — change the attribute on a mounted map, or `set-crs {crs: "EPSG:27700"}` (`{crs: "mercator"}` goes back), and every layer re-projects in place with no reload and the camera untouched; story-steppable and undoable; a CRS that cannot resolve is reported and the map stays as it was.
  - A GEOGRAPHIC `crs` (`EPSG:4326`, NAD83/ETRS89, a `+proj=longlat` def) draws as plate carrée, one scale in degrees on both axes — a WARNING naming the stretch at `center`, not an error: it is what a QGIS/ArcGIS layout in 4326 looks like, so a cartograph copying one keeps it; a map meant to be read at scale takes a projected CRS.
  - IMAGE TILES work on a projected sheet: `<om-layer type="TileLayer" data="…/{z}/{x}/{y}.png">` (`.png`/`.jpg`/`.jpeg`/`.webp`) is re-indexed and warped onto the plane — this is how a raster basemap goes on a projected map. The map never swaps `basemap` for you: `basemap="satellite"` or `"osm"` stays an error whose fix is that preset's tiles as this layer. Credit the tiles yourself (`<om-widget type="attribution" text="…">` — the error's fix includes the line), since the map credits only the basemaps it picks. VECTOR TILES: `MVTLayer` works when `crs` is one the GPU projects per vertex: Transverse Mercator or UTM (BNG 27700, NZTM 2193, SVY21 3414, any UTM zone), Albers (5070, 3577), Lambert Conformal Conic (2154) or LAEA (3035); on any other projection it, a `.pbf` TileLayer, `TerrainLayer` and `Tile3DLayer` stay errors.
  - Relief DOES work on a projected sheet, both routes. `sun-datum="sheet"` (default) keeps the apparent light constant across the plate; `"geographic"` is physically true. The swing is 34° across a CONUS sheet; the attribute is inert in Mercator and the validator says so.
  - A GLOBE is `projection="globe"` (preview), not `crs`: `<om-map projection="globe" basemap="satellite" center="[-20,30]" zoom="1.6">`. It NEEDS a basemap (MapLibre draws the sphere). Zoomed in it becomes the flat map by itself. Live: `set-projection {projection: "globe" | "mercator"}` writes the attribute, and a basemap switch keeps the globe. Overlays on the far side hide; a click in space reports `coordinate: null`. Flat-on and north-up — no `pitch`/`bearing`. Errors with fixes: `crs`, `terrain`/TerrainLayer, `basemap="none"`, TextLayer/IconLayer/TextOnPathLayer/PopupLayer (use `<om-overlay>` labels), ArcLayer/GreatCircleLayer (use a PathLayer through points along the route), Heatmap/Hexagon/Grid/ScreenGrid/Contour (pre-aggregate to polygons), and a globe inside a cartograph frame. Clustered layers warn: bubbles draw, counts do not.
  - `reference-scale="1:50000"` (or `"50m"`) is what millimetre-authored `<om-transform>` knobs resolve against.
- GEOMETRY TRANSFORMS are `<om-transform>` CHILDREN of an `<om-layer>`, applied in document order, in the DATA stage — so deck, `anchor="surface"`, the legend and the vector exporter all see the same geometry.
  - `type="simplify" tolerance="0.15mm"` — Douglas–Peucker, measured on the GROUND rather than in degrees (a longitude degree is 111 km at the equator and 56 km at 60°N).
  - `type="smooth" iterations="2"` — Chaikin, 1–6. One pass removes the straight-segment look, which is the loudest "web map" tell there is.
  - `type="dot-density" field="population" per="1000"` — seeded (`seed=`, `max=`), so a recorded story and a live map place the same dots. Replaces the row set with points carrying the source row's properties.
  - `type="buffer" distance="0.9mm" repeat="5" fade` — bands around a shape, outermost first, each carrying `_band` and `_bandOpacity` (read it: `get-fill-color="[125,155,173, $_bandOpacity * 165]"`). N bands are N thresholds of ONE signed distance field, so five cost what one costs and the output cannot self-intersect. An ORNAMENT with a measured half-cell bound (0.042 mm at 300 dpi), NOT an analytic setback — for a distance somebody will act on, point at PostGIS/turf.
  - `type="contour" src="terrarium" bounds="[w,s,e,n]" interval="100m" zoom="10"` — isolines marched off a DEM (not deck's `ContourLayer`, which contours point DENSITY). It SOURCES geometry onto a layer with no data; its extent is DECLARED rather than taken from the camera, because a transform runs once at ingest. Each line carries `elevation` and `index` (true every fifth line — the cartographer's heavier contour). The interval is a ground height; `interval="2mm"` is an error.
  - Millimetre knobs need `reference-scale` on the map (or a cartograph frame, which supplies its own); without one they are a validation error naming the fix. Ground units need none. Columnar layers are out of scope and say so.
- A LABEL THAT FOLLOWS ITS LINE is `<om-layer type="TextOnPathLayer" get-path="$path" get-text="$name">` — a river's name along the river, a range's along the range. deck has no such layer; this is a composite over `TextLayer` emitting one instance per glyph, each rotated to the local tangent. `pickable` makes it clickable, and a pick reports the label's row (not a glyph), so `{{field}}` popups and tooltips work (0.11.6+).
  - `get-path` and `get-text` are both REQUIRED — either alone is silently inert, and the validator says so.
  - `get-path` must resolve to a LIST OF COORDINATES, and which expression does that depends on the data's shape. On GEOJSON write `get-path="d.geometry.coordinates"` — a `$field` compiles to `properties.<field>`, so `$geometry` hands the layer the geometry OBJECT and every label is silently dropped (measured: 0 glyphs against 11). A `$field` is correct only when the rows are FLAT and carry the list themselves, as in `get-path="$path"` over `[{"name":"Mississippi","path":[[lng,lat], …]}]`. The validator errors when the data is inline and provably GeoJSON, and warns when the data is a URL, because the shape cannot be known before it loads.
  - WHERE the name sits is a SEARCH, not a constant: `placement="auto"` (the default) scans the line for the straightest reach the name fits on. Pinning it to the midpoint put labels on whatever the line happened to be doing there, which on real hydrography is usually a bend — measured on Natural Earth rivers at continental scale, the Colorado turned 151 degrees between adjacent glyphs and the Columbia spread 292. Auto brought all eleven under 45. Use `start`/`middle`/`end` when a name belongs somewhere specific, such as a river's mouth; they are honoured even where the reach is poor.
  - `max-angle="45"` is the legibility limit, in degrees between adjacent glyphs — the same knob and default as MapLibre's `text-max-angle`. When no reach satisfies it the label is STRAIGHTENED rather than dropped, because a readable name slightly off the meander beats no name.
  - `orientation="curve|chord"`. `curve` follows every bend; `chord` lays the whole name straight along the span it occupies, angled to the line's own direction. Reach for `chord` on data too jagged to follow at the scale you are drawing.
  - `letter-spacing="1.5"` tracks the glyphs out (pixels). A convention for oceans and ranges, not a flourish. `offset="5"` moves the label perpendicular; POSITIVE is to the LEFT of the line's direction. `placement="start|middle|end"` picks where along the line it sits (default `middle`). `max-labels` caps the glyphs emitted.
  - It READS LEFT TO RIGHT whichever way the line was digitised — a path's direction is an accident of the data, and a label following a right-to-left line would come out upside down, so the layer flips the path (and `start`/`end` flip with it, because they mean a place on the line rather than a direction).
  - A name that does NOT FIT its line is dropped, not compressed and not run off the end.
  - Placement is computed in SCREEN PIXELS and re-done when the camera moves, because a glyph advance is pixels while a path is world distance. On a print sheet the camera is fixed, so it resolves once.
  - The SVG export emits ONE `<textPath>` per label rather than per-glyph `<text>` — the one place the exporter produces better output than the screen.
- VECTOR EXPORT is `await map.snapshot({ format: "svg" })`, returning SVG TEXT (`as: "blob"` for a file, `effectDpi` for the raster bands, `onNotice` for dev notices). Polygons and paths become `<path>`, labels become real `<text>` after a deterministic CPU decluttering pass, and anything whose appearance is pixels becomes a placed `<image>` band. Consecutive raster layers merge into one band; a vector layer between them keeps them apart. A `<om-effect>` print finish treats the FINISHED frame, so a sheet carrying one exports as a single raster band at `effectDpi` (default 600) and says so — tell the user that before they build a sheet around both. A decluttering layer does NOT trigger it. `await frame.freeze({format: "svg"})` stores that SVG inline in a cartograph frame, placed by the same `crs` + `corners`; the frozen sheet opens with no runtime and nothing defining its custom elements.
- SHADED RELIEF is a LAYER, not a mode of `terrain=`: `<om-layer id="relief" type="HillshadeLayer" src="terrarium">`. Reach for it whenever the map is FLAT (pitch 0, a print sheet) and wants terrain texture; reach for `terrain=` only when you want a real 3D surface the camera can tilt over. Being a layer is what puts relief inside deck's framebuffer, so `snapshot()` captures it and `<om-effect>` treats it (a MapLibre basemap composites underneath and would not be).
  - `src` (REQUIRED) — a registered terrain preset (`terrarium`, `mapterhorn`; both keyless and global) or a raw `{z}/{x}/{y}` DEM template. Keyless means no key, not no attribute — name it the way `basemap="positron"` is named.
  - `decoder="terrarium|mapbox-rgb"` or `{rScaler,gScaler,bScaler,offset}` JSON — REQUIRED with a raw template. Omitting it warns, because mapbox-encoded heights read as terrarium give smooth plausible relief that is ~25x wrong.
  - `sun-azimuth="315 45 135"` — ONE TO FOUR azimuths, ° clockwise from north (the `lighting-sun-azimuth` convention, but not coupled to it). A list, never a `multi-directional` boolean: a shorthand must not reach a look the tier below cannot write, and the azimuths want choosing for the terrain. `sun-weight="3 1 1"` weights them (normalized; equal if omitted).
  - `sun-elevation="45"` (strictly between 0 and 90), `z-factor="1.4"` (vertical exaggeration), `opacity`, `max-zoom`, `zoom-offset`.
  - `blend="normal|multiply"` — `multiply` lets relief read UNDER the fills above it instead of greying them; it needs something beneath it, so `normal` is the default and is what makes relief usable as the base of a sheet.
  SECOND ENTRY POINT: `shading="hillshade"` on a `COGLayer`/`ZarrLayer` shades the author's OWN raster with the same `sun-*`/`z-factor` attributes. Relief runs LAST in the styling chain, so it multiplies onto a `colormap` rather than replacing it — `colormap="terrain" shading="hillshade"` is a hypsometric tint with relief through it, one layer not two. Reads ONE band as elevation. Ground scale comes from the file's geotransform + CRS units (a geographic source is anisotropic and is corrected per fragment). `identify="off"` cannot free memory while shading is on — the apron reads neighbouring pixels on the CPU, and the validator flags the combination.
  Every illumination knob is a UNIFORM — moving the sun refetches nothing. Tile edges are seamless (one-pixel apron from the eight neighbours; clamping would draw a pale grid), latitude is corrected per fragment, and tile zoom follows the capture pixel ratio so a 300 dpi plate is not upscaled screen relief. DEM tiles must be PNG or LOSSLESS WebP — heights are the RGB bytes, so a lossy codec invents terrain. Lazy chunk: a map without relief downloads none of it. NOT YET: `shading="hillshade"` on COGLayer/ZarrLayer. Slope/aspect as queryable VALUES is deliberately out of scope — rendered texture only, never an analytic product. Deep reference: docs/hillshade.md.
- `clip-box-min="[lng, lat, elevation]"` + `clip-box-max="[lng, lat, elevation]"` (issue #34) — a real axis-aligned 3D box clipping the whole scene: geometry outside it is discarded (order of the two corners doesn't matter). Every layer is clipped once a box is configured; opt a specific layer out with `clip="off"` on its `<om-layer>`. `clip-box-invert` shows what's OUTSIDE the box instead; `clip-box-highlight` dims clipped-out geometry instead of discarding it (non-destructive preview — nothing disappears). Works on ANY layer type, including georeferenced `Tile3DLayer`/`BIMLayer` content, so a dense BIM scene can be cut open to see what's inside — not just flat `GeoJsonLayer` extrusions. Attribute-backed (undoable, story-steppable) via `set-clip-box {min, max, invert?, highlight?}` (`{clear: true}` removes the box) and `<om-widget type="clip-box">` (six number inputs + invert/highlight checkboxes + clear button). v1 is axis-aligned only — rotated boxes are a documented follow-up.
- `snap="vertex edge midpoint"` + `snap-tolerance="12"` (issue #34 Part A) — XY snapping for draw/measure vertex capture: refines whatever deck already picked under the cursor to the nearest vertex, edge, or edge midpoint of THAT feature's own geometry, within `snap-tolerance` pixels (default 12) — not a spatial index, only the already-picked feature is searched. Applies to every layer by default; `snap="off"` on any `<om-layer>` opts it out, mirroring `clip="off"`. Also snaps to a `BIMLayer`'s own edge/crease overlay (its real wall corners/edges, converted from local mesh coordinates automatically) — the raw triangle mesh itself is not a snap target. Vertex beats midpoint beats edge on range conflicts. Hold Space to place a point nearby without snapping. While a draw or measure tool is active the pointer also snaps to that tool's own work — the shapes already drawn in the sketch, and the vertices already placed in the shape being drawn (so a new shape shares a corner with its neighbour, and a line can end on its own first point) — with no extra layer or `pickable` needed. `map.snapAt([x, y])` answers the same question for a screen pixel — `{ position, agent, layerId }` or `null` — without moving the snap tip or firing an event, for a drag or pointer handler of your own. No action/attribute-backed toggle beyond the attribute itself; live-reactive like `terrain`/`clip-box-*`.
- `widgets-dim="off"` disables collision-dim — by default a widget slot dims (`--om-widget-opacity-dimmed`, 0.35) while an open `<om-overlay>` popup covers it, rather than the popup dodging (attribution/toggle slots never dim).
- `headless width="800" height="600"` for test harness use

Events: `om-map-ready` (boot complete; `await mapEl.ready` is the promise twin), `om-validation-error`, `om-view-changed` — fires once the camera settles after a move (debounced; `detail = {longitude, latitude, zoom, pitch, bearing, altitude, targetElevation, clearance, origin}`), the hook for persisting the camera — `om-state-changed` (`detail = {key, origin, layerId?}` — a session-state part changed: `draw` (sketches), `edits`, `annotations` (the reader's text pins), `view` (the camera, once it settles somewhere new), `overrides` (layer toggles, filters and other attribute changes), `story`; read one with `map.state.get(key)`; see Manual Drawing and Session file) — `om-map-point` (`detail = {coordinate: [lng,lat]|null, kind: "click"|"hover"}` — every click/hover map coordinate, including empty-map clicks; the hook for custom capture tools the built-in draw widget doesn't cover), `om-tileset-load` (`detail = {layerId, tileset}` — a `Tile3DLayer`'s live deck `Tileset3D`, for tools needing the real tileset such as region export), and `om-layer-error` (`detail = {layerId, severity, cause, status?, host, message, fix}` — a layer's tiles failed; once per cause, validating or not). `om-attributions-changed` bubbles when a basemap style loads; `mapEl.attributions()` then returns its providers as plain text. `MapController` mirrors these as `onViewChange` / `onMapPoint` / `onTilesetLoad` / `onLayerError` / `onStateChange` options.

`await mapEl.snapshot()` (also on `MapController`) returns a canvas-only PNG dataURL of the scene — basemap + layers composited at device pixels (`{as: "blob"}` for files; `type`/`quality` for jpeg/webp). DOM widgets, overlays, and the provider attribution are NOT in the pixels: exports must render credits themselves. Await `ready` first; headless maps reject.

Programmatic picking (0.11.5+, also on `MapController`): `mapEl.pickAt([x, y], { radius?, layers? })` returns the `Selection` under a screen pixel (CSS px from the map's top-left; 4px search radius by default) or `null`; `mapEl.pickRect({ x, y, width, height }, { layers?, maxObjects? })` returns every `Selection` inside a rectangle, front to back, at most 100 by default, each with `coordinate: null` (deck reports no per-object position for a rectangle; raster layers are not sampled); `mapEl.unproject([x, y])` and `mapEl.project([lng, lat])` convert between pixels and `[lng, lat]`. All are queries — they leave `ctx.selection`, `om-map-point` and `<om-behavior>`s alone. They see only `pickable` layers unless the `pickMode` PROPERTY is `"all"`, which makes every layer pickable for every pick path (hover, click and `pick-cursor` included) until set back to `"authored"`. It is a property, not an attribute: it never reaches the document, undo history, or a save — arm it for a picker tool instead of writing `pickable`.

Reading the map without editing it (0.11.7+), for host tools such as an assistant's picker: `mapEl.diagnostics = true` (a PROPERTY) makes the map dispatch `om-validation-error` with `{ valid, errors, warnings }` after every reconcile — the same entries `validate` shows, each with a `fix` — but draws no panel and writes nothing; `mapEl.getDiagnostics()` returns the latest result (`null` while off and no `validate` is authored). Legend rows, sub-legends and layer-switcher rows carry `data-layer="<layer id>"` in the widget's shadow root. An `<om-overlay>`'s `templateSource` returns its authored template with `{{fields}}` intact; its rendered content has them filled in.

Example:

```html
<om-map center="[-122.42, 37.77]" zoom="11" basemap="maplibre" validate>
  ...
</om-map>
```



### `<om-layer>`

Declares a deck.gl layer. Required: `id`, `type`.

Core attributes:

- `id="quakes"` — stable identity for behaviors, widgets, tests, stories.
- `type="ScatterplotLayer"` — any bundled layer type.
- `data="./points.json"` — URL, stream, draw store, or omit for inline JSON.
- `label="Earthquakes"` and `color="#b30000"` — legend metadata.
- `pickable` — enable click/hover behaviors. `pickable="3d"` (issue #34) additionally opts the layer into deck's DEPTH-pick pass, so a click/hover's resolved coordinate carries a real third (elevation) component instead of the ray∩z=0-plane guess a flat pick gives you — a click on a building face resolves ON the face, not on the ground behind it. `terrain` sets this on itself. The elevation flows through `ctx.selection.coordinate` and `{{z}}` in `<om-overlay>`/`show-tooltip` templates; `{{z}}` is ABSENT (not `0`) when no layer in the scene ran the depth pass for that pick, so "no elevation" is distinguishable from sea level.
- `visible="false"` or `opacity="0"` — initial visibility/opacity.
- `swipe="left"` or `swipe="right"` — swipe comparison: the layer draws on that side of the map's divider only (see `swipe-position` on `<om-map>`). Typical: two layers over the same place, one `left` and one `right`. Leave it off a layer that should show on both sides. Any layer type except `HeatmapLayer`, `HexagonLayer`, `GridLayer` and `ScreenGridLayer` (deck's aggregation layers cannot be cut: a warning, and the layer draws whole); a layer draped on terrain is not cut either — give it `terrain="offset"` or `terrain="off"`. Changing `left` ↔ `right` live is free; adding or removing the attribute rebuilds that one layer. Any other value is a validation ERROR.w
- `clip-bounds="[west, south, east, north]"` — imagery layers only (`TileLayer`, `BitmapLayer`, `ImageOverlay`, `COGLayer`, `ZarrLayer`): draw the layer inside that rectangle (degrees) and nowhere else. A tile on the edge of the footprint is cut at the edge rather than drawn whole; nothing outside is picked (no hover, no click, no COG/Zarr pixel value). A `TileLayer` with no `extent` of its own also requests no tile wholly outside it — `extent` by itself only limits requests and cuts nothing. West greater than east crosses the antimeridian (`[170, -20, -170, -10]`). The cut is on the ground: it turns and tilts with the map, and holds over a basemap, on a globe, on terrain, with `swipe`, `opacity` and the clip box, and for tiles shown as plain images (no-CORS fallback). Live: on a `TileLayer`, set / change / remove reloads no tile; on the other types a change reloads nothing and adding or removing the attribute rebuilds that one layer. Limits: a rectangle, not a polygon; NOT applied on a `crs` (projected) map — the layer draws whole, with a validation warning; a warning on any other layer type. Not four numbers, south ≥ north, west = east, or a longitude outside -180…180 / latitude outside -90…90 is a validation ERROR (the layer draws whole). React: `<OmLayer clipBounds={[103.6, 1.2, 104.1, 1.5]} />`.

Accessors:

```html
get-position="[$lon, $lat]"
get-radius="$population * 0.001"
get-fill-color="$value > 100 ? [255,0,0] : [0,128,255]"
get-fill-color="scale($depth, sequential, ['#ffffcc','#800026'], domain=[0,700])"
get-text="formatDate($time, 'datetime', 'UTC')"
```

`$field` works on flat rows, GeoJSON properties, columnar JSON, CSV/TSV columns, and Arrow point columns.

`scale()` kinds: `sequential`/`diverging` interpolate COLOR stops; `linear`/`sqrt`/`log`/`pow` interpolate NUMBERS (sizes, radii, widths); `threshold` maps either. A kind/range mismatch (e.g. `sequential` with `[4,18]`) is a compile error. `pow` requires a trailing `exponent=` (`scale($v, pow, [0,30], domain=[0,100], exponent=2)`); for a straight line use `linear`.

Date formatting is a safe built-in rather than an opt-in to arbitrary JavaScript:

```html
get-text="formatDate($time)"
get-text="formatDate($time, 'date')"
get-text="formatDate($time, 'datetime', 'Asia/Singapore')"
```

`formatDate(value, style?, timeZone?)` accepts epoch-millisecond numbers/numeric strings or ISO date strings. Numeric values are always milliseconds—multiply Unix seconds by 1000 before formatting. Styles are `date`, `datetime` (default), `time`, and `iso`; the default time zone is `UTC`, while `local` opts into the viewer's zone and IANA names select a specific zone. Invalid values produce an empty string. Restricted expressions still reject `new Date()`, `Intl`, and instance-method calls.

Smart shorthands:

- `color="#1f9e89"` sets a constant `getFillColor` when no explicit `get-fill-color` exists, and always feeds the legend swatch.
- `radius="6"` sets a constant `getRadius` when no explicit `get-radius` exists.

Transitions:

```html
transition="get-fill-color 800ms, get-radius 400ms"
```

Filtering (single dimension):

```html
filter-field="magnitude" filter-range="[4, 10]"
```

Multi-dimension filtering (up to 4, AND'd together — a row must pass every dimension) — `filter-fields`, a JSON array of `{field, range, softRange?}`, additive to (not a replacement for) `filter-field`/`filter-range`; if both are authored, `filter-fields` wins:

```html
<om-layer ... filter-fields='[{"field":"magnitude","range":[4,10]},{"field":"time","range":[1782889284760,1785480717910]}]'>
<om-widget type="filter" layer="quakes" field="magnitude"></om-widget>
<om-widget type="filter" layer="quakes" field="time"></om-widget>
```

One `<om-widget type="filter">` per dimension — each moves its own field's range independently; `filter-layer` merges the update onto the matching dimension rather than replacing the whole filter. A dimension can't be added live through the widget/action — the full set of fields a layer filters on must be declared up front in `filter-fields`.

## Zoom visibility (any layer type)

`visible-zoom-range="[8, 14]"` — scale-dependent visibility, the QGIS/ArcGIS/Mapbox everyday pattern: the layer renders only at min ≤ zoom < max (min inclusive, max exclusive — the minzoom/maxzoom convention). Universal: valid on every layer type, unlike the tile-only `visible-min-zoom`/`visible-max-zoom` deck props. Composes with `visible` (both must allow); a zoom-hidden layer stays a full scene member — legend, layer-switcher, and `ctx` still list it. Malformed values are ignored with a warning (`validate` reports them structurally).

## Per-feature minimum zoom (any layer type)

`min-zoom-field="minzoom"` — each FEATURE draws only while the camera zoom is ≥ the value in that property (inclusive, against the exact fractional zoom: `12.8` appears at 12.8, not 13). The per-feature twin of `visible-zoom-range`: label staging ("show each label from the zoom where it has room"), detail that fills in as the reader zooms. Evaluated on the GPU against the live camera, so features appear smoothly DURING a zoom; nothing is written to the document, the undo history or a save.

```html
<om-layer id="parcel-labels" type="TextLayer" min-zoom-field="minzoom"
          get-position="$geometry.coordinates" get-text="$properties.name">
  <script type="application/json">{"type":"FeatureCollection","features":[
    {"type":"Feature","geometry":{"type":"Point","coordinates":[0,0]},"properties":{"name":"A","minzoom":0}},
    {"type":"Feature","geometry":{"type":"Point","coordinates":[0.001,0]},"properties":{"name":"B","minzoom":12.8}}
  ]}</script>
</om-layer>
```

- A missing, null or non-numeric value means "always drawn" (numeric strings like `"12"` count as numbers).
- Composes (AND) with `visible`, `visible-zoom-range` and every `filter-*`. A hidden feature is not pickable.
- It is presentation, NOT a data filter: `ctx.layers[].filter`, the `filter` widget and `ctx.stats` see only the authored filter and count every row.
- It takes one of the layer's 4 GPU filter slots: at most 3 `filter-fields` alongside it (`validate` errors at 4; the runtime then ignores `min-zoom-field` with a warning — never the authored filter).
- `snapshot({ format: "svg" })` leaves out features below their min zoom at the capture zoom.
- Descriptor (`MapController`) and React: `minZoomField: "minzoom"`.
- Not on tiled layers (`MVTLayer`, `TileLayer`, …), aggregation layers (`HexagonLayer`, `HeatmapLayer`, …) or with `cluster="true"` — there are no per-row marks to gate there (a cluster bubble would count the hidden rows); the runtime ignores it with a warning and `validate` says so.
- Never script this with an `om-view-changed` listener rewriting `filter-range` — that writes view state into the document on every zoom step and only updates after the camera settles.

## Keeping a helper layer out of the legend (`listed="false"`)

`listed="false"` on an `<om-layer>` keeps it out of the `legend` and `layer-switcher` widgets — for a helper layer that would read as a duplicate (dots marking where a label is still hidden, a halo under the real layer). It stays a full scene member: in `ctx.layers` (with `listed: false`), toggleable and filterable by actions. Descriptor (`MapController`): `listed: false`; React: `listed={false}`.

## Clustering (`ScatterplotLayer`, `GeoJsonLayer` with Point features, `IconLayer`)

`cluster="true"` merges points that would overlap on screen into count bubbles that split apart as the reader zooms in. A TOGGLE on the point layer, never a separate layer type: the layer keeps its id, data, its own `get-*` symbology for the points that stand alone at the current zoom, its picks, behaviors and actions.

```html
<om-layer id="plants" type="ScatterplotLayer" data="./plants.csv"
          get-position="[$lon, $lat]" color="#2563eb" radius="4" radius-units="pixels"
          cluster="true"
          cluster-radius="50" cluster-max-zoom="16" cluster-min-points="2"   <!-- the defaults, MapLibre's names -->
          cluster-properties="sum:capacity_mw,mode:fuel"
          get-cluster-radius="scale($count / $count_max, sqrt, [12, 36], domain=[0, 1])"   <!-- the default -->
          get-cluster-fill-color="$mode_fuel == 'Hydro' ? '#0ea5e9' : '#64748b'"
          pickable></om-layer>
```

| Attribute | Meaning |
|---|---|
| `cluster` | `"true"` turns clustering on. |
| `cluster-radius` | Cluster radius in screen pixels (default 50). |
| `cluster-max-zoom` | The last zoom at which clusters still form (default 16); past it every point stands alone. |
| `cluster-min-points` | Fewest points that make a cluster (default 2). |
| `cluster-properties` | `"op:field,…"` with op `sum` `min` `max` `mean` `mode` `first` → `$op_field` on every bubble (`$sum_capacity_mw`, `$mode_fuel`, `$first_photo`), beside `$count`. `mode` is the commonest value — the way to colour a bubble by category; `first` (0.11.2) is the earliest member's value in data order, any type — the way to pick a representative photo or name. |
| `cluster-click` | `expand` (default: a click flies to the zoom where the bubble splits) or `none`. |
| `cluster-label` | `"false"` drops the count text. |
| `cluster-label-position` | Where the count sits (0.11.2): `center` (default), `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right` — a corner moves it off a photo thumbnail onto the rim. |
| `cluster-label-background` / `cluster-label-color` / `cluster-label-size` | A pill behind the count (any colour; absent = a thin dark halo on the text), its text colour (default white), its font size in px (default 12). `cluster-label-position="top-right" cluster-label-background="#111827"` is the badge over an image. |
| `get-cluster-radius` | Bubble radius in px — an expression over the cluster fields. |
| `get-cluster-fill-color` / `get-cluster-line-color` | Bubble fill/outline. Default fill: the layer's own `color`, else blue; outline white. |
| `get-cluster-label` | Bubble text (default `$count_abbreviated`, e.g. `1.2k`). |
| `get-cluster-icon` | An IMAGE on the bubble (0.11.2). A URL (`$first_photo`) draws as a circular thumbnail, cover-fit, ringed in the bubble's fill; a name draws a glyph from `cluster-icon-atlas` (or an `IconLayer` host's own atlas). Images need CORS (same-origin, or `Access-Control-Allow-Origin`); a bubble whose image is loading or failed stays a circle. |
| `cluster-icon-atlas` / `cluster-icon-mapping` | The glyph sheet for names from `get-cluster-icon`, as `icon-atlas`/`icon-mapping` on IconLayer. |

Cluster fields available to `get-cluster-*`: `$count`, `$count_abbreviated`, `$count_total` (all points), `$zoom`, the aggregates, and — for scaling — `$count_max` and `$<aggregate>_max` / `_min`: the largest/smallest value among ALL clusters at the bubble's own zoom. Divide by them, as the default radius does, and a size or colour ramp stays meaningful at every zoom (a literal `domain=[2, 1000]` is right at z3 and collapses every bubble at z11). `scale()` domains must be literals, so this normalisation is the way to get a zoom-adaptive ramp.

Picks: a bubble pick's object carries `cluster: true`, `cluster_id`, `count`, `position` and the aggregates — `<om-overlay>` templates read `{{count}}` / `{{sum_capacity_mw}}`; a standalone point picks as itself. Give each kind its own behavior with `pick="point"` / `pick="cluster"` on `<om-behavior>` (a point's click card, a bubble's hover tooltip) — without it one card would open, half-empty, for both. `map.clusterLeaves(layerId, clusterId, limit?)` returns the rows inside a bubble. Action `expand-cluster` (payload: a pick, or `{layer, clusterId}`) flies to the split zoom, eased over 600 ms — the default click already does this. A runtime on/off switch is `set-layer-attribute` `{ layer, name: "cluster", value: "true"|"false" }` from a widget button; `ctx.layers[i].cluster` reports the current state.

Zoom bands ("bubbles far out, icons close in"): two layers over the same file, each with its own `visible-zoom-range` — the clustered `ScatterplotLayer` on `[0, 12]` with `cluster-max-zoom="11"` (so nothing is still bubbled at the hand-over) and an `IconLayer` on `[12, 24]`. The URL is fetched once; each layer needs its own id, `label`, and behaviors. Hard cut at the boundary, not a cross-fade.

Rules: Point data only — a `GeoJsonLayer` with any line or polygon feature refuses to cluster (structured error; give those features their own layer). `cluster-*` on any other layer type is a validation error. Not applied on a projected (`crs=`) sheet (renders unclustered, warns once). Row caps count the raw rows, not the bubbles.

Attribute-contract tooling: the package also ships `onlymapjs.attributes.json` — a machine-readable per-layer-type attribute list generated from the same registry the runtime validates against. CI checks that emit `<om-layer>` markup should validate attributes per `type=` against it, NOT against the editor IntelliSense file (`onlymapjs.html-data.json`), which is a flat per-tag union and cannot express "valid on TileLayer, not GeoJsonLayer". An attribute is accepted on a type iff it appears in the contract's `universal` list or `layers[<type>]`.

Categorical filtering is a SEPARATE mechanism from numeric (deck.gl's own `categorySize`, a discrete keep-list test, not a range) — same shape, own attributes, and combines with an active numeric filter (a row must pass both):

```html
filter-category="fuel" filter-categories='["Coal","Gas"]'
<!-- or, up to 4 categorical dimensions: -->
<om-layer ... filter-category-fields='[{"field":"fuel","categories":["Coal","Gas"]},{"field":"region","categories":["West"]}]'>
<om-widget type="filter" layer="stations" field="fuel"></om-widget>
```

The `filter` widget's mode is INFERRED from the layer's own declared filter, never a separate widget attribute: a field declared in `filter-category`/`filter-category-fields` renders checkboxes (one per distinct value in the data, with its row count); otherwise it renders the numeric sliders. A categorical widget needs its layer to declare an initial non-empty `categories` list — that seed IS the checkbox options. A dimension missing its `categories` is dropped from the active filter (a warning) rather than matching everything — unlike a numeric range, there's no "matches everything" category to fall back to.

Dashed lines (on path-stroking layers — `PathLayer`, `GeoJsonLayer`, `PolygonLayer`, `TripsLayer`):

```html
dash="[6, 3]"               <!-- 6-long dash, 3-long gap, in line-width units -->
dash="6 3" dash-justified   <!-- SVG-style values; justify so each segment starts/ends on a dash -->
```

For an epoch-millisecond filter, format the built-in widget's numeric labels declaratively:

```html
<om-layer id="quakes" type="GeoJsonLayer" data="./quakes.geojson"
          filter-field="time" filter-range="[1782889284760, 1785480717910]"></om-layer>
<om-widget type="filter" layer="quakes" field="time"
           format="date" date-style="datetime" time-zone="UTC"></om-widget>
```

`format` is `number` (default) or `date`. With `format="date"`, `date-style` uses the same four styles as `formatDate()` and `time-zone` defaults to `UTC`.



### Built-In Layer Types

Use the `type` value exactly:

`A5Layer`, `ArcLayer`, `BIMLayer`, `BitmapLayer`, `COGLayer`, `ColumnLayer`, `ContourLayer`, `GeoJsonLayer`, `GeohashLayer`, `GreatCircleLayer`, `GridCellLayer`, `GridLayer`, `H3ClusterLayer`, `H3HexagonLayer`, `HeatmapLayer`, `HexagonLayer`, `IconLayer`, `ImageOverlay`, `LineLayer`, `MVTLayer`, `PathLayer`, `PointCloudLayer`, `PolygonLayer`, `PopupLayer`, `QuadkeyLayer`, `Route`, `S2Layer`, `ScatterplotLayer`, `ScenegraphLayer`, `ScreenGridLayer`, `SimpleMeshLayer`, `SolidPolygonLayer`, `TerrainLayer`, `TextLayer`, `Tile3DLayer`, `TileLayer`, `Tracking`, `TripsLayer`, `ZarrLayer`.

Common choices:

- Points: `ScatterplotLayer`, `IconLayer`, `TextLayer`, `PopupLayer`.
- Lines/routes: `PathLayer`, `LineLayer`, `ArcLayer`, `TripsLayer`.
- Polygons/choropleths: `GeoJsonLayer`, `PolygonLayer`.
- Aggregation: `HeatmapLayer`, `HexagonLayer`, `GridLayer`, `ScreenGridLayer`. `color-domain="[0, 50]"` fixes the value range the colour scale spans (all four; Hexagon and Grid also take `elevation-domain`) — the scale stops rescaling as the view moves, and on `ScreenGridLayer`, which re-aggregates on every camera move, it also skips a per-move GPU readback that stalls panning on a busy map.
- Tiles: `TileLayer`, `MVTLayer`, `Tile3DLayer`.
- 3D models: `ScenegraphLayer`, `SimpleMeshLayer`, `PointCloudLayer`, `Tile3DLayer`.
- BIM source files (`.ifc`, loaded in-browser, no pre-conversion step): `BIMLayer`.
- GeoTIFF/COG rasters: `COGLayer`.
- Zarr / GeoZarr rasters (chunked N-D arrays): `ZarrLayer`.
- Geotagged drone JPEGs: `ImageOverlay`.
- Styled A-to-B route (casing + line + waypoint markers): `Route`.
- One moving, rotating entity (a vehicle/rider position feed): `Tracking`.



### COGLayer (GeoTIFF / COG rasters)

```html
<om-layer id="dem" type="COGLayer" label="Elevation"
          src="./elevation.tif" min="0" max="1900" colormap="viridis" nodata="-9999"></om-layer>
```

- `src` (required) — the GeoTIFF URL. NOT `data`: rasters stream tiles by HTTP Range request through the layer's own reader; they are never parsed rows (`$field`, `ctx.data()`, `ctx.stats()`, filters do not apply).
- Sources should be Cloud-Optimized GeoTIFFs (`gdal_translate -of COG`); a plain GeoTIFF renders with a structured warning (every view re-reads the full image).
- `bands` — 1-based band selection (GDAL convention): one band (`bands="4"`, colormap-eligible) or an `[r,g,b]` triple (`bands="[8,4,3]"`, false-color composite). Band switches NEVER refetch tiles — every band is decoded once and retained; textures re-upload from memory.
- `min`/`max` — the rescale window. A number broadcasts to every selected band; with a `bands` triple, each may be an `[r,g,b]` triple for per-band windows (`min="[0,0,0]" max="[3000,8000,3000]"`). Defaults to 0–255 — set them for float/16-bit data, or use `rescale="auto"`.
- `rescale="auto"` — window(s) from the file's GDAL statistics tags (deterministic per file; per-band for composites); falls back to sampling the coarsest overview with a warning that the window is data-derived. Explicit `min`/`max` always win. Non-8-bit sources with NO styling attributes auto-stretch automatically (a dev notice reports the derived window).
- `colormap` — single-band ramps from the bundled sprite: `gray` (default), `viridis`, `plasma`, `inferno`, `magma`, `cividis`, `rdylgn`, `rdbu`, `spectral`, `terrain`, `jet`, `turbo`, `ylorrd`. Composites ignore it (validation warns). `reverse` flips the ramp.
- `stretch="linear|log|sqrt"` + `gamma` (> 0) — display-curve shaping between rescale and colormap; both are uniforms.
- `nodata` — overrides the source's nodata sentinel; nodata pixels render transparent.
- BAND MATH — one value per pixel from up to four bands, coloured and legended like a single band:
  - `index="ndvi"` — a preset: `ndvi`, `ndwi`, `ndmi`, `nbr`, `ndsi`, `savi`, `evi`, `vari`. Each brings its window, colormap (`rdylgn`/`rdbu`) and legend title; authored `min`/`max`/`colormap` override them.
  - `expr="($nir - $red) / ($nir + $red)"` — your own formula. Numbers, `+ - * /`, parentheses, `Math.abs/min/max/sqrt/pow/log/exp`, `clamp(x, lo, hi)`. No comparisons or conditionals: classes belong to the colormap and window. Without `min`/`max` the window is the 2nd–98th percentile of a coarse sample.
  - Bands: `$N` (1-based) always works; `$name` needs `band-names="blue,green,red,nir"` — the file's bands IN ORDER, as STAC common names (`red`, `green`, `blue`, `nir`, `swir16`, `swir22`), which is what presets look up. Never guess a sensor's band order: Sentinel-2's NIR is B08, Landsat 8/9's is band 5.
  - `band-scale` / `band-offset` — convert raw values before the formula (one number, or one per band). Sentinel-2 L2A (processing baseline 04.00 on, 2022+) needs `band-scale="0.0001" band-offset="-0.1"`: the files carry no SCALE/OFFSET tags, and the +1000 offset does NOT cancel in a ratio — NDVI comes out wrong but plausible. A file's own SCALE/OFFSET tags are used when present.
  - Pixels where the formula is invalid (an input is nodata or NaN, division by zero, `sqrt`/`log` of a negative) are transparent. Changing the formula repaints from tiles in memory — no refetch. Not with `bands` (the formula picks its bands) or `shading`. Max four distinct bands. Multi-file scenes (one COG per band) are not supported yet.
  - Do NOT precompute an index with `gdal_calc` just to display it — that is what band math is for.
- Plain 8-bit RGB COGs (satellite truecolor, e.g. a Sentinel-2 TCI) need no styling attributes at all — pixel identify answers on them too, no `bands` needed; paletted GeoTIFFs render via their embedded color table and emit a classes legend when few entries are used.
- Compressions: uncompressed, Deflate, LZW, ZSTD, JPEG, WebP and LERC, from the npm package and the standalone/CDN bundle alike. A tile in anything else (JPEG 2000) is a structured error naming the compression, once per file.
- Georeferencing: the file's affine geotransform. A GeoTIFF positioned by ground control points (GCPs) — a Sentinel-1 GRD scene — is NOT supported and fails with an error saying so: use the terrain-corrected (RTC) product or a `gdalwarp`ed copy.
- Signed URLs (Planetary Computer and similar): `OmMap.configureData({ fetch })` carries every request a COG makes, called as `fetch(url, init)` with `url` a STRING — append the token there and pass `init` through. Refreshing an expiring token is the app's job (docs/stac.md).
- PIXEL IDENTIFY (ZarrLayer has it too — see its section): a click/hover over the raster (no vector feature hit) produces a selection whose object carries `{ value, values, bands, nodata, band_1..n }` — overlays/tooltips interpolate `{{value}}` etc. with zero extra wiring. `value` is what the map SHOWS at that pixel: band math's computed value (null where it is invalid), else the selected band (`bands="4"` → band 4). With `band-names`, each band is also `band_<name>` (`{{band_nir}}`). `identify="off"` disables it and releases the CPU-retained decode (recommended on memory-tight WebViews); the trade: band switches on that layer refetch tiles instead of re-uploading from memory.
- MANY RASTERS AT ONCE: each `COGLayer`/`ZarrLayer` keeps the tiles that left the view (default: five times the tiles in view) so panning back is instant. On a map with tens of overlapping rasters cap that per layer with `max-cache-size="4"` (a tile count) or `max-cache-bytes` (bytes); `identify="off"` also drops the CPU copy kept for pixel identify. `max-requests` (default 6) is how many of a layer's tile requests run at once — raise it for an HTTP/2 or HTTP/3 server.
- Every styling change (bands/min/max/colormap/reverse/stretch/gamma/nodata) is a GPU-side update — tiles are never refetched. The legend renders automatically from the authored OR auto-resolved window.
- Failure modes are structured (`validate` panel / `om-validation-error`, `onRuntimeError` on MapController/React) and a file that cannot be opened is also written once to the console: CORS-refused Range requests, a server that ignores Range requests (a COG over 1 MiB needs them — Python's built-in `http.server` does not support them; `npx http-server` or `npx serve` do), a GCP-positioned file, tiles that cannot be decoded, non-COG sources, and out-of-range `bands` each carry an actionable fix string; the map stays alive.
- `whenSettled()` waits for a COGLayer's whole load: its lazy chunk, the file's header, an auto-stretch window sampled from the file, and the visible tiles — also when `src` is set at runtime (`show-stac-asset`, `stacImage()`).

### ZarrLayer (Zarr / GeoZarr rasters)

Chunked, N-dimensional array data (climate/weather grids, datacubes) rendered on the GPU. Same raster styling as COGLayer — `min`/`max`/`colormap`/`nodata` reuse the identical pipeline and legend.

```html
<!-- GeoZarr-compliant store: georeferences itself -->
<om-layer id="sst" type="ZarrLayer"
          src="./ocean.zarr" variable="analysed_sst" select="time=0"
          colormap="viridis" min="270" max="305"></om-layer>

<!-- Plain (non-GeoZarr) store: georeference it in the manifest -->
<om-layer id="temp" type="ZarrLayer"
          src="./ecmwf.zarr" variable="temperature_2m" select="init_time=0, lead_time=0, ensemble_member=0"
          bounds="[-180, -90, 180, 90]" crs="EPSG:4326" spatial-dims="latitude longitude"
          colormap="turbo" min="-40" max="50"></om-layer>
```

- `src` (required) — the `.zarr` store URL. NOT `data`: like COGLayer, chunks stream through the layer's own reader (zarrita); they are never parsed rows.
- `variable` — the array within the store to render.
- `select` — pin every NON-spatial dimension: `"time=0"`, `"init_time=0, lead_time=0, ensemble_member=0"`. The two spatial dims are handled for you. A 2-D array needs no `select`.
- **GeoZarr** stores (with the spatial/geo-proj/multiscales conventions) georeference themselves — no `bounds`/`crs` needed.
- **Zarr v2 and v3** both open, with or without consolidated metadata (`.zmetadata` / `consolidated_metadata`); a v2 array's dimension names come from xarray's `_ARRAY_DIMENSIONS` attribute.
- **Plain Zarr** (common for real-world public stores) needs manual georeferencing: `bounds="[west,south,east,north]"`, `crs="EPSG:4326"`, and `spatial-dims="<yName> <xName>"` (the two spatial dimension names, y first; `"lon lat"` is read the way its names say). Validation errors if you give `bounds` without `crs` + `spatial-dims`.
  - Layout is read from the store, not assumed: the spatial dims may sit in any order — `(time, lon, lat)` (GPM IMERG) works as well as `(time, lat, lon)` — and a `lat`/`lon` coordinate array that runs south→north (or east→west) is flipped into place. `bounds` is still the extent, whichever way the store runs. With no coordinate array the grid is taken as north-up.
  - A store that will not open (wrong `variable`, missing dimension names, CORS) is a structured error (`validate` / `onRuntimeError`), not only a console line.
- `min`/`max`/`colormap`/`nodata` and the auto legend work exactly as in COGLayer. Non-spatial-dim chunking can make some stores heavy to read — pin dimensions the store chunks finely over.
- PIXEL IDENTIFY, as on COGLayer: a click, a hover or `pickAt` over the raster (no vector feature hit) produces a selection whose object is `{ value, values, bands, nodata, band_1 }`, so `{{value}}` in an overlay or tooltip needs no extra wiring.
  - The value is the number the store holds at that pixel, before `min`/`max`/`colormap`, for the slice on screen: change `select` and the same place reports the new slice. It is exact for every number type (a float64 or an integer is not rounded).
  - A ZarrLayer draws one band, so `values` has one entry and `bands` is `[1]`.
  - `nodata` is `true` where the value equals the layer's `nodata` attribute, or is NaN. The store's fill value is NOT treated as missing on its own (every Zarr array declares one, usually 0, so it cannot tell a real zero from a missing one): a chunk the store does not have reports the fill value as a plain number until you name it, e.g. `nodata="-9999"` — which also makes the map stop drawing it.
  - On a multiscale store the answer comes from the resolution level on screen (the finest one loaded under the pointer), so zoomed out it is the coarse level's value.
  - It reads tiles already in memory and makes no request: `null` until the tile under the pointer has loaded, and outside the array.
  - `identify="off"` turns it off and keeps no copy of each tile's values in memory (the relief for memory-tight WebViews); switching it changes what a tile keeps, so the layer's tiles load again once.
  - Works the same on `<om-map>` and through `MapController` (`pickAt`, React `<OmLayer onClick onHover>`; the descriptor prop is `identify: "off"`).

```html
<om-layer id="temp" type="ZarrLayer" src="./forecast.zarr" variable="temperature" select="lead_time=0"
          colormap="turbo" min="-35" max="40"></om-layer>
<om-overlay id="readout" anchor-from="selection" selection-type="hover" visible="false">
  <div>{{value}} °C</div>
</om-overlay>
<om-behavior on="hover" action="show-overlay" target="readout"></om-behavior>
```

**External / remote stores.** `src` may be any absolute URL — `src="https://…/store.zarr"` — with everything else identical. Two requirements:

- **CORS.** zarrita fetches the store directly from the browser, so the host must send `Access-Control-Allow-Origin` (public open-data buckets on S3/GCS/source.coop usually do). Verify with `curl -I -H "Origin: https://x" <src>/zarr.json` and look for the header; a store without CORS is browser-blocked with no workaround short of a proxy.
- **Stores behind a login.** Every request for the store (metadata and chunks) carries what `OmMap.configureData` holds for its URL: `headers` (a plain object goes to the page's own origin only; use the per-URL function for another host), `credentials`, and a replacement `fetch` as the transport. A request that carries a login does not follow a redirect. Public stores need nothing.

No server setup is needed: a static host serves Zarr's extensionless chunk keys (`c/0/0`) natively. (In local dev only, Vite's dev server can't, so the repo ships a dev-only middleware — irrelevant to real hosting.)

### ImageOverlay (drone JPEG)

```html
<om-layer id="photo" type="ImageOverlay"
          src="./DJI_0123.jpg" georeference="exif"
          opacity="0.8"></om-layer>
```

- `src` (required) — a JPEG with GPS/relative-altitude/camera/focal-length EXIF and DJI gimbal XMP.
- `georeference="exif"` — fetches through `OmMap.configureData`, computes a flat-ground WGS84 footprint, and bakes yaw/roll into the pixels. `map.ready` waits for it.
- Verified camera paths include DJI FC300S and M30T, including M30T JPEGs carrying a 180° gimbal-roll correction.
- Unknown camera: supply `sensor-width-mm` + `sensor-height-mm` together. If EXIF lacks focal length, also supply `focal-length-mm`. Values are physical millimetres and must be positive.
- Persisted/preprocessed form: omit `georeference` and set `bounds="[west,south,east,north]"`; `src` may be the processed PNG. Optional JSON `metadata` passes through. Explicit bounds perform no EXIF fetch.
- `depth-test` defaults false. `opacity`, `visible`, and `pickable` behave like other layers.
- The public `await OmMap.resolveImageOverlay(fileOrUrl, options?)` returns `{image, bounds, metadata}` for upload/persistence.
- Visualization-grade only: no terrain, lens-distortion, calibration, or perspective-correct four-corner orthorectification. Use `COGLayer` for large orthomosaics.

### Route & Tracking

```html
<!-- Direct geometry (synchronous, no network round trip) -->
<om-layer id="trip" type="Route" follow="fit-route"
          geometry='{"type":"LineString","coordinates":[[-122.42,37.77],[-122.41,37.79]]}'></om-layer>

<!-- Or resolve one via a provider -->
<om-layer id="trip" type="Route" follow="fit-route"
          origin="[-122.42,37.77]" destination="[-122.41,37.79]" provider="nika" profile="driving"></om-layer>

<om-layer id="rider" type="Tracking" get-position="[$lng,$lat]"
          follow="follow" interpolate-ms="1200"></om-layer>
```

- `Route` renders a casing + colored line + origin/destination pin markers from a GeoJSON LineString — expands into ordinary `PathLayer`/`IconLayer` instances, same pattern `BIMLayer` uses for `Tile3DLayer`.
  - `geometry` (a `{"type":"LineString","coordinates":[[lng,lat],...]}` object/JSON string) resolves SYNCHRONOUSLY — no provider call. If both `geometry` and `origin`/`destination` are authored, `geometry` wins outright (validation warns).
  - `origin="[lng,lat]" destination="[lng,lat]"` (+ optional `waypoints`, `profile="driving|walking|cycling"`) resolve ASYNCHRONOUSLY via a `RoutingProvider` named by `provider` (default `"nika"` — registered by default, but its endpoint is an unverified placeholder until NIKA's real routing service ships; register your own with `OmMap.registerRoutingProvider(name, provider)` for anything that needs to work today).
  - Keyless real-data testing/authoring recipe — OSRM's public demo server (fine for light use, not production traffic), verified working end-to-end:

    ```html
    <script type="module">
      import { OmMap } from "@nika-js/onlymap";
      OmMap.registerRoutingProvider("osrm", {
        async computeRoute({ waypoints, profile }, opts) {
          const coords = waypoints.map((w) => `${w.lng},${w.lat}`).join(";");
          const res = await fetch(
            `https://router.project-osrm.org/route/v1/${profile ?? "driving"}/${coords}?geometries=geojson&overview=full`,
            { signal: opts?.signal },
          );
          if (!res.ok) throw new Error(`OSRM: HTTP ${res.status}`);
          const json = await res.json();
          if (json.code !== "Ok" || !json.routes?.[0]) throw new Error(`OSRM: ${json.code ?? "no route"}`);
          const r = json.routes[0];
          return {
            geometry: r.geometry, distanceMeters: r.distance, durationSec: r.duration,
            legs: r.legs.map((l) => ({ distanceMeters: l.distance, durationSec: l.duration })),
          };
        },
      });
    </script>
    <om-layer id="trip" type="Route" provider="osrm" follow="fit-route"
              origin="[-122.4194,37.7749]" destination="[-122.4130,37.7805]"></om-layer>
    ```

    The same ~15-line shape works for any OSRM-dialect endpoint (a self-hosted OSRM, Mapbox Directions with a token) by swapping the base URL. OSRM returns `geometries=geojson` natively, so no polyline decoding is needed.
  - `color`/`casing-color` style the line (defaults `#2563eb`/`#0f172a`).
  - `follow="fit-route"` auto-fits the camera once the route resolves — no manual `flyToBounds` needed.
  - Reading the result back: the map dispatches `om-route-resolved` on every resolve (`detail = {layerId, route}` — normalized geometry/distanceMeters/durationSec/legs/bounds; `MapController` twin: `onRouteResolved`). Use it for readouts, ETAs, or driving anything off the computed geometry — never re-fetch what the provider already returned.
  - Tail modes: `progress-from="<tracking-layer-id>"` links the route to a Tracking layer, and `tail` picks how the TRAVELED portion renders — `tail="none"` (client view: only current position → destination renders, origin pin dropped too), `tail="dim"` (operator view: traveled portion darkened — `tail-color` overrides the default ~35%-brightness derivation), default full (split ignored). The split is the marker's interpolated position projected onto the route line, advancing per frame with the glide. All three attributes are one mechanism — validation warns on partial wiring (tail without progress-from, progress-from without tail, tail-color outside dim, an unknown progress-from id).
- `Tracking` renders ONE moving entity's current position with bearing-derived icon rotation — expands into an `IconLayer`.
  - `get-position` (required, a normal compiled accessor like any curated layer) reads position off `data` — the LAST row is "the" tracked position (v1 = one entity per layer; a fleet is one `Tracking` layer per vehicle).
  - Live updates ride the ORDINARY `data`/`source` mechanism (a `wss://` stream + `OmMap.registerSource`, or anything else that changes `data`) — there is no separate tracking-subscription API.
  - `bearing-field` (default `"bearing"`) names the plain data field to rotate the icon by (checks `properties.<field>` on a GeoJSON row, `<field>` directly on a flat row).
  - `interpolate-ms` (default `1000`) is how long the marker glides between two position fixes (the per-frame channel — no re-render, no accessor recompute) instead of jumping; `follow="follow"` eases the camera along with it, timed to the same duration.
  - `color`/`size` style the marker (defaults `#2563eb`/`28`px); `icon="arrow|car|motorcycle"` picks its shape (default arrow) — all nose-up SVGs baked in `color`, so rotation and tinting work for every shape; unknown names fall back to the arrow (validation warns).

External layer classes become manifest types via `OmMap.registerLayer({type, deckClass, props})`. Build them on `@nika-js/onlymap/deck` (the bundled `CompositeLayer`/`TileLayer`/… re-exports — a separately-installed deck.gl is a different class hierarchy and breaks in the renderer); function-valued props ride the subclass's `static defaultProps`; register at module top level before the manifest mounts. Full recipe: docs/custom-layers.md.

### Data Sources

A `data` URL that fails to load (404, CORS, a typo) is reported as a diagnostic since 0.11.9 — `om-layer#<id> [data]` in the `validate` panel, `om-validation-error` and `getDiagnostics()` — and the report clears once a reconcile loads it. Before, the layer was silently empty and only the console said why.


| Source               | Manifest                                                    | Notes                                                         |
| -------------------- | ----------------------------------------------------------- | ------------------------------------------------------------- |
| JSON / GeoJSON URL   | `data="./points.json"`                                      | Arrays or FeatureCollections.                                 |
| Inline JSON          | child `<script type="application/json">`                    | Good for tests/demos. Never `data='[{…}]'`: `data` is always a URL, so rows written there are fetched as a file and draw nothing (a validation ERROR since 0.11.9). |
| Columnar JSON        | `{"columns": {"lon": [...], "lat": [...]}}`                 | Fast point path.                                              |
| CSV / TSV            | `data="./quakes.csv"`                                       | Parsed to typed columns.                                      |
| Arrow / GeoArrow IPC | `data="./big.arrow"`                                        | Points stay columnar; lines/polygons become GeoJSON features. |
| Shapefile            | `data="./countries.shp"`                                    | Loads sidecars and joins `.dbf` attributes; a `.prj` in a local grid is converted to lng/lat. |
| KML                  | `data="./tour.kml"`                                         | Placemarks become GeoJSON features.                           |
| GPX                  | `data="./hike.gpx"` (opt. `#waypoints`/`#tracks`/`#routes`) | Waypoints/tracks/routes → GeoJSON features, each tagged `_gpxKind`; a URL fragment selects one part (no fragment = all). |
| FlatGeobuf           | `data="./cities.fgb"`                                       | Cloud-native binary vector — whole-file decode to GeoJSON features (bbox-streaming is a later phase). |
| STAC catalog         | `data="./stac/catalog.json"`                                | Item footprints from a static STAC Catalog, Collection, Item, ItemCollection or stac-geoparquet file; colon names get underscore copies (`$eo_cloud_cover`); `show-stac-asset` opens an item's image. See "STAC catalogs". |
| GeoParquet           | `data="./data.parquet"` (or `.geoparquet`)                 | Cloud-native columnar vector — all-Point files stay columnar, lines/polygons become GeoJSON features; needs the `geo` metadata (WKB geometry) and CRS84/EPSG:4326 (a projected CRS errors — reproject first). |
| CityJSON             | `data="./tile.city.json"`                                   | 3D city models → extruded footprints, or `?om-surfaces=1` for real per-face roof geometry; see below. |
| CityJSONSeq          | `data="./tile.city.jsonl"`                                  | Same, streamed line by line as it downloads.                  |
| WebSocket            | `data="wss://feed" key="id" flush="250ms" source="decoder"` | Upsert-by-key stream.                                         |
| Polling              | `data="/api/fleet.json" refresh="5s"`                       | Snapshot replace.                                             |
| Draw store           | `data="draw:sketch"`                                        | Written by draw widget.                                       |
| Tiled layer          | `type="TileLayer" data="…/{z}/{x}/{y}.png"` or `type="MVTLayer" data="…/{z}/{x}/{y}.pbf"` | A `{z}/{x}/{y}` template is deck's tile URL, NOT rows — passed through verbatim (never fetched/parsed). See below. |


**Data in a local grid** (eastings/northings — British National Grid, SVY21, State Plane, UTM): the map converts it to longitude/latitude when it loads. A file that names its own CRS needs nothing: a shapefile's `.prj`, a FlatGeobuf or GeoParquet header, or a legacy GeoJSON `crs` member is read and applied. Otherwise declare it on the layer — `crs="EPSG:27700"` — which also overrides the file. A CSV of eastings/northings is the usual case:

```html
<om-layer id="sites" type="ScatterplotLayer" data="./sites.csv" crs="EPSG:3414"
          get-position="[$easting, $northing]" radius-units="pixels" get-radius="6"></om-layer>
```

- `crs` takes an EPSG code (`EPSG:27700`, `27700`, `urn:ogc:def:crs:EPSG::27700`) or WKT. `crs-def="+proj=…"` supplies a definition for a grid with no EPSG code.
- Bundled offline: every WGS84, ETRS89, NAD83 and GDA94/GDA2020 UTM zone, and the common national grids (BNG 27700, SVY21 3414, RD New 28992, LV95 2056, Lambert-93 2154, NZTM 2193, SWEREF99 3006, LAEA Europe 3035, Australian Albers 3577, Hong Kong 2326, Korea 5179, Taiwan 3826, Conus Albers 5070, Austria, Japan). Any other EPSG code is looked up ONCE at `https://epsg.io/<code>.proj4` from the reader's browser and cached for the session; `OmMap.configureCrs({ online: false })` turns that off (and `{ gpuProjection: false }` draws every projected map on the CPU instead of the GPU), and a code nothing knows is then an error naming `OmMap.registerCrs(code, "+proj=…")` / `crs-def`. `COGLayer` and `ZarrLayer` obey the same switch for the CRS their file names, and use a registered definition first: offline, a raster in a bundled or registered CRS opens with no request.
- Never a guess: coordinates too large to be degrees with no CRS anywhere are an error (`om-layer#<id> [crs]` in diagnostics) naming the fix; a declared grid on data that is already degrees is a warning.
- `crs` on a LAYER says what the data is in. `crs` on `<om-map>` is a different thing: the projection the whole map is drawn in. They combine — BNG data on a BNG map, SVY21 data on a Mercator map.
- Accuracy: the built-in datum shifts are good to a few metres (BNG's OSTN15 correction grid is not shipped).

Data URLs accept any scheme the runtime's `fetch` supports — desktop webviews (Tauri, Electron) pass asset-protocol URLs (`asset://localhost/…`, custom schemes) straight in; format detection reads the path extension either way.

### Tiled layers (TileLayer, MVTLayer)

deck's `TileLayer` and `MVTLayer` take their `data` prop as a `{z}/{x}/{y}` URL template — a string deck expands per tile, not a document to fetch and parse. OnlyMapJS detects the template and passes it through to deck verbatim (a normal `data` URL is still fetched + parsed):

```html
<!-- Raster XYZ overlay: a default BitmapLayer sublayer renders the image tiles. -->
<om-layer id="wx" type="TileLayer" data="https://tiles.example.com/{z}/{x}/{y}.png" opacity="0.6"></om-layer>

<!-- Vector tiles: MVTLayer self-renders; get-* accessors apply to the decoded features. -->
<om-layer id="roads" type="MVTLayer" data="https://tiles.example.com/{z}/{x}/{y}.pbf"
            get-line-color="'#38bdf8'" line-width-min-pixels="1"></om-layer>
```

A WMS, or any service addressed by extent rather than tile index, is a raster `TileLayer` too. Besides deck's `{z}` `{x}` `{y}` `{-y}`, a raster `TileLayer` fills `{bbox-epsg-3857}` (each tile's Web Mercator extent in metres, `minx,miny,maxx,maxy` — WMS 1.1.1/1.3.0 axis order for EPSG:3857), `{width}`/`{height}` (the layer's `tile-size`, default 512) and `{quadkey}` (Bing-style). Ask for EPSG:3857 and an image format (`FORMAT=image/png`, or `format=png` on an ArcGIS export). A template counts as imagery unless it asks for a vector format (`.pbf`, `.mvt`, `.json`, `f=json`), so an address with no extension at all (an ArcGIS cache's `…/MapServer/tile/{z}/{y}/{x}`) works as written, and a tile that arrives as GeoJSON anyway is drawn as GeoJSON:

```html
<om-layer id="wms" type="TileLayer" tile-size="512"
          data="https://example.org/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=a,b&STYLES=&FORMAT=image/png&TRANSPARENT=true&CRS=EPSG:3857&WIDTH={width}&HEIGHT={height}&BBOX={bbox-epsg-3857}"></om-layer>
```

It works on a projected (`crs`) map as well: the tiles are Web Mercator tiles warped into the plane.

More tokens, for services as QGIS users meet them:

- `{bbox-epsg-XXXX}` — a WMS that offers no Web Mercator: ask in its own CRS (`CRS=EPSG:25832&BBOX={bbox-epsg-25832}`). Each tile asks for the box enclosing it in that CRS, written in the CRS's EPSG axis order (latitude first for EPSG:4326 under WMS 1.3.0; a WMS 1.1.1 `SRS=` request is always x,y), and the picture is warped onto the tile. `{bbox-crs84}` is always longitude first.
- `{s}` — Leaflet's subdomain token, spread across `subdomains` (`"abc"`, `"a,b,c"` or a JSON array; default a, b, c).
- `{time}` (or WMTS's `{Time}`) — filled from the layer's `time` (a WMS-T `TIME=`, a WMTS time dimension such as swisstopo's `current`); `<om-widget type="time-slider" layer="wms" times="2024-01-01/2024-03-01/P1D">` steps it through a comma list or a WMS dimension's `start/end/period`, with play, scrub and undo.
- `{TileMatrix}` `{TileRow}` `{TileCol}` — a WMTS on a national grid, with the grid as `tile-matrix-set` (the OGC tile matrix set, the WMTS `TileMatrixSet` from GetCapabilities, or `{crs, origin, resolutions, tileSize, extent?}` — `extent` keeps requests inside the grid — as JSON). The level nearest the view's resolution is chosen and each tile is warped onto the map:

```html
<om-layer id="swiss" type="TileLayer"
          data="https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/{Time}/2056/{TileMatrix}/{TileCol}/{TileRow}.jpeg" time="current"
          tile-matrix-set='{"crs":"EPSG:2056","origin":[2420000,1350000],"extent":[2420000,1030000,2900000,1350000],"resolutions":[4000,3750,3500,3250,3000,2750,2500,2250,2000,1750,1500,1250,1000,750,650,500,250,100,50,20,10,5,2.5,2,1.5,1,0.5],"tileSize":256,"matrixIds":["0","1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21","22","23","24","25","26"]}'></om-layer>
```

A PMTiles archive is a `data` URL like any other — `data="./tiles.pmtiles"` on an `MVTLayer` (vector) or `TileLayer` (raster), read with HTTP Range requests; the archive's zoom range is applied, so deep zooms overzoom.

An `MVTLayer` can draw with its publisher's MapLibre style: `vector-style="…/style.json"` (and `vector-style-source` when the style has several vector sources). Its fill, line, circle, fill-extrusion and symbol layers draw in the style's order, by its own filters and zoom functions (MapLibre's expression engine); labels are one per feature, avoiding each other by priority, in the browser's fonts. Background, raster, hillshade and heatmap layers are not drawn (a warning lists them), and it is for Web Mercator maps. For the publisher's whole map as the base, `basemap="…/style.json"`.

A tile layer draws whole tiles, so the ones on the edge of the imagery reach past its footprint: `clip-bounds="[west, south, east, north]"` on the layer cuts it to that rectangle and stops requests for tiles outside it (see `clip-bounds` under the layer attributes; `<OmLayer clipBounds>` in React).

Any other token (QGIS's `{q}`) is a validation error, since it would be requested literally. The service should send `Access-Control-Allow-Origin` (`*` for a page opened from `file://`). One that does not — or an `http://` service inside an `https://` page — cannot be drawn by WebGL; when its tiles load as plain images, the layer is drawn that way, under the map: beneath every other layer (with a basemap, above it), hidden while the map is tilted or rotated, and left out of snapshots and exports. `cors-fallback="off"` leaves it empty instead. A failed tile is left empty while the rest of the map draws, and each cause — CORS, an HTTP status, a WMS ServiceException (quoted) — is reported once per layer: always as an `om-layer-error` event on the map (`detail = {layerId, severity, cause: "network"|"http"|"service-exception"|"other"|"cors-fallback", status?, host, message, fix}` — what a page uses to tell its readers a layer failed or fell back), and on the validation channel (`om-validation-error`, the on-page panel with `validate`). Changing the layer's `data` withdraws the old template's reports.

### Time: one clock for several layers

`<om-map time="2024-06-01">` is the map's current time. Every layer that says how it takes a time shows it, so rows with timestamps, a dated COG series, a Zarr cube and `{time}` tiles move together. Full reference: docs/time.md.

```html
<om-map center="[10.3, 49.7]" zoom="9" time="2024-06-01">
  <om-layer id="ndvi" type="COGLayer" src="./scenes/ndvi_{time}.tif"
            times="2024-04-01, 2024-05-01, 2024-06-01, 2024-07-01"></om-layer>
  <om-layer id="fires" type="ScatterplotLayer" data="./fires.json" time-field="detected"
            get-position="[$lng, $lat]" color="#dc2626" radius-min-pixels="5"></om-layer>
  <om-widget type="time-slider" position="bottom-left"></om-widget>
</om-map>
```

How a layer takes a time:

- Rows with a timestamp, any vector layer: `time-field="detected"`. Values are ISO 8601 text or numbers; a number is epoch milliseconds unless `time-unit="s"` (epoch seconds) or `time-unit="year"`. Optional `time-window="P7D"` (an ISO 8601 duration, or milliseconds) shows only the rows in the window ending at the clock time.
- A COG series whose file names carry the date: `src="…/ndvi_{time}.tif" times="…"`. The token is filled with each instant exactly as written in `times`.
- A COG series with any file names: `scenes='[{"time":"2024-04-01","src":"a.tif"},{"time":"2024-05-01","src":"b.tif"}]'` (no `src`).
- A Zarr cube: `times="…"`, one instant per index of the time dimension, in order. `time-dimension="lead_time"` names the dimension (default `time`). The clock sets that dimension in `select`; other pins in `select` are kept.
- `{time}` tiles (TileLayer, MVTLayer): the token is filled with the clock time. Add `times="…"` to snap to the instants the service offers.

`times` is a comma list (`2024-01-01, 2024-02-01`) or `start/end/period` (`2024-01-01/2024-12-01/P1M`).

What a layer shows for a clock time:

- A `time-field` layer: the rows at or before it (or inside `time-window`). Rows with no readable time are hidden while a time applies.
- A stepped layer (COG series, Zarr, tiles with `times`): its latest instant at or before the clock. It holds that instant until the next is reached, keeps its last one after the series ends, and draws nothing before its first.
- With no time anywhere: every row shows, and a COG series, a Zarr layer with `times` and a tile layer with `times` show their latest instant (where a time slider's thumb sits). A `{time}` tile layer with no `times` is drawn as written.
- A Zarr layer's `times` name its time dimension's slices in the order written: the Nth date is slice N, whatever order the dates run in.

A layer's own `time="…"` outranks the map's clock (it pins that layer).

When a COG series or a Zarr layer steps, the scene on screen stays until the next one has loaded, then is released: one scene's tiles in memory at rest, two during a switch, nothing loaded ahead. Do not step a COG by rewriting `src` yourself — the layer is blank while the new file opens.

The control: `<om-widget type="time-slider">` with no `layer` drives the clock.

- `layers="ndvi fires"` — move only these layers (each is given its own `time`; the map's clock is left alone).
- `step="P1D"` — regular steps across the extent. Absent: the stepped layers' own instants, or an even division of the extent when there are only `time-field` layers.
- `duration="20s"`, `loop`, `title`, `format="date"` with `date-style` / `time-zone`.

From script: `map.time = "2024-06-01"` (or a Date, or epoch milliseconds; `null` clears), `map.setTime(time, { layers: ["ndvi"] })`, `map.getTimeline()` → `{ time, times, start, end, layers: [{ id, kind, own, time, shown, times?, start?, end? }] }`, and the `om-time-change` event (`detail = { time, timeline }`), which fires once the layers have been resolved against the new time. In a widget script: `ctx.timeline`, `ctx.emit("set-time", { time })`, watch token `time`.

Validation reports a `time` that is not a date, `times` with no readable instant, `times` on a COG whose `src` has no `{time}`, a `scenes` list that cannot be read, and a clock slider on a map where no layer takes a time.

Not built: reading the dates from a STAC catalog (build `scenes` from the items' `properties.datetime` and asset `href`), blending between scenes, a two-thumb date range.

### Live features for the area in view (WFS, OGC API Features, ArcGIS)

An extent token in a NON-tiled layer's `data` makes it a request for the area in view, made again when the view settles somewhere new:

```html
<om-layer id="parcels" type="GeoJsonLayer" max-features="5000"
          data="https://example.org/ogc/collections/parcels/items?bbox={bbox-crs84}&f=json"></om-layer>
```

`{bbox-crs84}` is longitude first (OGC API `bbox=`, an ArcGIS `geometry=…&geometryType=esriGeometryEnvelope&inSR=4326`); `{bbox-epsg-4326}` is latitude first, as a WFS 2.0 `BBOX=…,urn:ogc:def:crs:EPSG::4326` wants; `{bbox-epsg-XXXX}` any other CRS. Paging is followed — WFS `STARTINDEX` in steps of `COUNT`, OGC API `next` links, ArcGIS `resultOffset` while `exceededTransferLimit` — up to `max-features` (default 10000); a view with more is reported, not silently cut. Responses must be GeoJSON (`outputFormat=application/json`, `f=geojson`). Requests are made for a padded view, so a small pan asks nothing; `whenSettled()` waits for them; a failure is an `om-layer-error` like a tile's.

`$field` accessors on an `MVTLayer` read the tile feature's `properties`. A tiled layer has no local rows, so `ctx.data()`/`ctx.stats()`/`filter-*` do not apply to it. For a raster `TileLayer` pointing at a non-image endpoint (vector tiles, custom decoding), register a custom layer with your own `renderSubLayers` via `OmMap.registerLayer`.

CityJSON (3DBAG, PLATEAU, swisstopo) decodes to one of two shapes, chosen by the `data` URL — there is no CityJSON layer type:

```html
<!-- Default: one GeoJSON footprint per CityObject, extruded to a single
     derived height. Lit, terrain-aware; can't show a pitched roof's shape. -->
<om-layer id="buildings" type="GeoJsonLayer" data="./tile.city.json"
          extruded get-elevation="$roof_height"
          get-fill-color="$b3_dak_type == 'slanted' ? '#d6604d' : '#4393c3'"
          pickable></om-layer>

<!-- ?om-surfaces=1: one row per FACE, each at its own real height — a
     pitched LoD2.2 roof actually looks pitched. Flat-shaded (unlit). NO
     get-fill-color needed: SolidPolygonLayer defaults it to a `fill_color`
     field the decoder populates with a ninja-viewer-style palette. -->
<om-layer id="roofs" type="SolidPolygonLayer" data="./tile.city.json?om-surfaces=1"
          get-polygon="$polygon" full3d
          pickable></om-layer>

<!-- Surfaces mode is unlit, so face edges are invisible without this: a
     companion PathLayer tracing the decoder's `outline` field (the same
     face, flattened to a closed 2D path). ALWAYS pair one with the
     SolidPolygonLayer above in surfaces mode — SolidPolygonLayer's own
     `wireframe` prop is a no-op here (deck only builds wireframe geometry
     when `extruded: true`). Match filter-field/filter-range to the fill
     layer so filtered-out buildings' outlines disappear too. -->
<om-layer id="roof-outlines" type="PathLayer" data="./tile.city.json?om-surfaces=1"
          get-path="$outline" get-color="[0, 0, 0]" width-min-pixels="1"
          pickable="false"></om-layer>
```

Derived properties (these win over same-named source attributes, present in both modes): `roof_height` (area-weighted mean roof height above ground — the one to extrude by in the default mode), `eaves_height`, `ridge_height`, `ground_height`, `roof_area` (true 3D m²), `surface_count`, `lod`, `cityobject_id`, `cityobject_type`, `parent_id`. Surfaces-mode rows add `polygon` (this face's rings, `[[lng, lat, elevation], …]` — bind `get-polygon` to it), `outline` (same face's outer ring only, flattened and closed — bind a `PathLayer`'s `get-path` to it for visible edges, per above), `surface_type` (`"RoofSurface"` / `"WallSurface"` / `"GroundSurface"` / undefined), and `fill_color` — a default color per surface_type/cityobject_type (RoofSurface red, WallSurface white, Building blue, WaterBody light blue, …), verified against the actual default palette `cityjson-threejs-loader` (the engine behind the ninja reference viewer) ships. `SolidPolygonLayer`'s `get-fill-color` reads `$fill_color` automatically when left unauthored — zero color attributes needed for a reasonable render — and an authored `get-fill-color` (or a plain `color="…"`) still overrides it, same as any layer. Every source attribute survives, with a parent `Building`'s attributes inherited by its `BuildingPart` rows. National grids (NL 28992/7415, CH 2056, DE 25832/25833/5555/5556, JP 6668/6697/6669–6687, AT 31254/31255/31256, SG 3414) reproject automatically, axis order included; any other EPSG code fails with an error naming it. The highest LoD is used — pin one with `?om-lod=1.2` (combine as `?om-lod=1.2&om-surfaces=1`). `?om-surfaces=1` is flat-shaded — deck's solid-polygon shader only lights `extruded` geometry; it also costs roughly 30× the rows (one per face, not per building), so it reaches the free tier's 25k-row cap at a few hundred buildings where the footprint mode would not — past which the layer renders its first 25k rows (a partial scene, with an on-map notice) rather than going blank. See `docs/3d-assets.md`.

Authenticated fetches:

```js
import { OmMap } from "@nika-js/onlymap";
OmMap.configureData({ headers: { Authorization: `Bearer ${token}` } });
```

Custom format:

```js
OmMap.registerFormat({
  match: (url, contentType) => url.endsWith(".custom"),
  parse: async (res, url) => /* return rows or columnar data */
});
```

Custom stream decoder:

```js
OmMap.registerSource("fleet", {
  onOpen: (send) => send(JSON.stringify({ subscribe: "vehicles" })),
  decode: (msg) => msg.type === "position" ? { id: msg.id, lon: msg.lon, lat: msg.lat } : null
});
```



### STAC catalogs

A static [STAC](https://stacspec.org/) catalog is a `data` URL like any other. The file names itself (`stac_version`), so there is no STAC attribute or layer type.

```html
<om-map center="[-112.17, 36.2]" zoom="9" basemap="none">
  <om-layer id="image" type="COGLayer" visible="false"></om-layer>
  <om-layer id="scenes" type="GeoJsonLayer" data="./stac/catalog.json" pickable
            get-fill-color="$eo_cloud_cover > 30 ? [200, 80, 80, 60] : [60, 140, 220, 60]"
            get-line-color="[30, 60, 120]"></om-layer>
  <om-behavior on="click" layer="scenes" action="show-stac-asset" target="image"></om-behavior>
</om-map>
```

**What `data` accepts.** A Catalog or Collection (its `child` and `item` links are followed to the items, through sub-catalogs up to 16 levels deep), a single Item, an ItemCollection (a FeatureCollection of items, such as a saved search result), a **stac-geoparquet** file (`.parquet`, one row per item), or a **STAC API item search** (`…/search?collections=…&bbox=…&limit=500`, or one collection's `…/collections/<id>/items`). Rows are GeoJSON features: the item's footprint and properties.

**A STAC API.** Put the query in the URL and ALWAYS include `limit=` (many APIs answer 10 items unless asked). The map follows the API's `next` links until the layer holds `max-features` items (default 2000), each answer shown whole, at most 20 requests per page; `load-more` / `map.loadMore(id)` loads the next page. Order is the API's own, and the camera does not change a search (change `bbox=` in the URL). `refresh=` still polls a search, from its first page. NOT supported: the API's landing page (a warning names the search address), a `next` page that needs POST (a warning; raise `limit=`), a `next` page on another origin, POST search and CQL2 bodies. A search result saved to a file loads whole, as one file.

**Field names.** Every top-level property whose name holds a colon also gets an underscore copy, because an accessor and a `{{template}}` cannot write a colon:

- `eo:cloud_cover` → `$eo_cloud_cover`, `{{eo_cloud_cover}}`; `proj:epsg` → `$proj_epsg`; `s2:product_uri` → `$s2_product_uri`.
- `$collection` is the item's collection id.
- The original names stay, so `field="eo:cloud_cover"` (filter, legend) keeps working. A field the data already has under the underscore name is never overwritten (one warning).
- The copies are on the map only: a saved edit does not write them.

**`show-stac-asset`** opens the clicked item's image in a `COGLayer`.

- `target="<id>"` (required): the COG layer. It may start hidden with NO `src`: `<om-layer id="image" type="COGLayer" visible="false"></om-layer>` validates and requests nothing. Put it BEFORE the footprint layer so footprints stay clickable on top of the image.
- `asset="<key>"` (optional): the asset to show. Without it: a COG with role `overview` or `visual`, then a COG with role `data`, then any other GeoTIFF; first in the item's own order within a group.
- It writes `src`, and `band-scale` / `band-offset` whenever the item states a scale or offset for that asset (STAC 1.0 `raster:bands`, STAC 1.1 `bands` or asset-level `raster:scale`/`raster:offset`), removing ones a previous scene left. It sets `visible="true"`. All in one undo step.
- Sentinel-2 L2A states scale 0.0001 and offset -0.1 ONLY in its STAC items, never in the files. Band math is wrong without them. If you set `src` yourself, add `band-scale="0.0001" band-offset="-0.1"`.
- Never chosen: JPEG 2000 assets, and hrefs on cloud storage (`s3://`, `gs://`). An item with nothing drawable gives a warning that says which.
- It opens the item that was clicked, also when two collections hold the same id. From a script, with no click, name the item: `map.emit("show-stac-asset", { layer: "scenes", collection: "sentinel-2-l2a", id: "…", target: "image" })` (`collection: null` for an item in no collection); it must match exactly one loaded item.
- One asset per click. An index needing two files of one scene (Sentinel-2 red + nir) is not possible yet.
- **React / `MapController`:** the action does nothing there (it writes `<om-layer>` attributes). Use `stacImage(selection.object, { asset? })` from `@nika-js/onlymap` in the footprint layer's `onClick`, and render `{image && <OmLayer id="image" type="COGLayer" {...image.layerProps} />}`. `layerProps` is `{ geotiff, bandScale?, bandOffset? }`, the same asset choice, item and scale/offset as the action; a failure returns `{ error }`.

**Large catalogs.** A catalog loads `max-features` items per page (default 2000, a whole number from 1 to 10000) and keeps its place. A validation warning says more remain.

- `load-more` (payload `{ layer }`) or `await map.loadMore("scenes")` (→ `{ loaded, more }`, also on `MapController`) appends the next page. Collections whose extent covers the CURRENT view come first; the first page is always in catalog order.
- Load as the reader moves the map:

  ```js
  let last = "";
  map.addEventListener("om-view-changed", (e) => {
    const here = [e.detail.longitude, e.detail.latitude, e.detail.zoom].join();
    if (here === last) return;
    last = here;
    map.loadMore("scenes");
  });
  ```

- A layer holds at most 20000 catalog items. Larger than that: one stac-geoparquet file, or `data` pointed at a sub-collection.
- `ctx.stats`, legends and filters see the LOADED items, not the whole catalog.
- `refresh=` is ignored on a catalog (a warning). Reload with `reload-layer`.
- `map.ready` waits for the first page; `map.whenSettled()` waits for a page being loaded.

**What is followed.** `child` and `item` links only, each resolved against the file it was fetched from (never the `self` link, so a copied catalog works where it is put). The one exception: an item inside an ItemCollection or a stac-geoparquet file resolves its asset links against its own `self` link when that is a full URL, else against the file. Links to another origin are NOT followed (a warning counts them), and linked files do not follow redirects. Asset links may point anywhere. Fixed limits on linked files: 30 s per file, 2 min per page, 20 MB per file, 2000 catalogs and collections per catalog; a file that fails is skipped and counted in one warning. The `data` URL itself loads like any other data URL, without these limits.

**Serving a local catalog.**

- A page opened from `file://` cannot fetch. Serve the folder over HTTP.
- The server must honour Range requests for the images. `npx http-server --cors` does. Python's `python -m http.server` does NOT: any image over 1 MiB fails to open, while the catalog's JSON still loads.
- Page and catalog on different origins need CORS. An HTTPS page cannot read an HTTP catalog on another machine.
- `OmMap.configureData({ headers, credentials })` reaches the catalog's JSON and the image requests (every range request). The `data` URL follows redirects like any data URL; the files a catalog links to never do, and an image request carrying a header or credentials never does (an image whose URL redirects fails to open and says so). A plain `headers` object reaches images on the page's own origin only, and is NOT sent to the files of a catalog whose `data` URL redirected to another origin (a warning says so); to choose the hosts, use the function form, `headers: (url) => …`.

**Editing.** A catalog layer may be `editable`; it saves as a copy (GeoJSON download) and is never written over the catalog. Loading another page keeps the edits and clears the layer's undo steps.

### Accessor Blocks

Restricted expression block:

```html
<script type="om/accessors">
  export const getPosition = d => [$lon, $lat];
  export const getRadius = d => Math.max(2, $magnitude * 3);
</script>
```

Full JavaScript block:

```html
<om-layer id="routes" type="PathLayer" js>
  <script type="om/accessors">
    const speeds = { slow: [80, 120, 255], fast: [255, 80, 80] };
    export const getColor = d => speeds[d.speedClass] ?? [180, 180, 180];
  </script>
</om-layer>
```

Do not use full-JS blocks on columnar/Arrow layers.

### `<om-widget>`

Built-ins:

- `legend` — symbology-aware by default: it parses each layer's `get-fill-color`. A `sequential`/`diverging` `scale()` renders as a gradient ramp with the domain ends labeled; a `threshold` scale as discrete class ranges (`< b1`, `b1 – b2`, `≥ bN`); an equality ternary chain (`$f == 'a' ? '#c1' : $f == 'b' ? '#c2' : '#fallback'`) as a category palette with an "other" row. Any other expression falls back to the single `color` swatch — so writing the canonical shapes buys a self-describing legend for free.
- `layer-switcher` — one visibility checkbox per layer. Both it and `legend` skip layers marked `listed="false"`.
- `zoom-controls`
- `scale-bar` — `units="metric|imperial|nautical"` (default metric) picks the length system; snaps to a nice round distance.
- `attribution`
- `filter`
- `draw` — sketch-capture toolbar: `modes="point line polygon"` (default all three; add `edit` for an Edit button: on a map with `editable` layers it reshapes their features — see "Editing loaded features" — and on a map without one it reshapes, moves and deletes the drawn shapes themselves), `target="<name>"` (default `sketch`, bound via `data="draw:<target>"`), `save="both|download|file-system"` (how the sketch's GeoJSON is written). With an `<om-state>` on the map, the toolbar's Save saves the session and an Export button writes the GeoJSON; without one, Save writes the GeoJSON. The widget has no `autosave` any more (removed in 0.16): keep sketches across reloads with `<om-state storage="browser">` — see "Session file". `export-formats="kml shapefile"` adds one download button per export format named; GeoJSON is built in, and KML and Shapefile are optional drivers the page registers once — `import { kmlFormat, shapefileFormat } from "@nika-js/onlymap/export-formats"; OmMap.registerExportFormat(kmlFormat); OmMap.registerExportFormat(shapefileFormat);` (an unregistered name warns with that import and downloads nothing; `OmMap.exportFeatures(features, "kml", { name })` exports from code; a Shapefile is a ZIP with one layer per geometry kind, 2D, attribute names cut to 10 characters). `export-3d` (bare = GLB default, `="b3dm"` wraps it for Cesium/3D-Tiles pipelines) adds an "Export 3D" button (spec: issue #34 — region export) — deliberately separate from `save` (that's the drawn shape's own GeoJSON; `export-3d` exports the 3D `Tile3DLayer`/`BIMLayer` content found INSIDE the drawn footprint). Outline a polygon over loaded 3D content, close it, click "Export 3D": clips every loaded tile's triangles to the footprint (a plain 2D clip — no elevation-picking involved), re-frames them to a local coordinate frame at the footprint's own centroid (portable — opens correctly in Blender/three.js/etc. without ECEF-scale support), and downloads it, each triangle carrying its own source color (baked as vertex colors). No textures — BIM/IFC materials are flat colors, not textured meshes. The export only pulls in currently-VISIBLE 3D Tiles/BIM layers — one hidden via `visible="false"` (or the `toggle-layer` action) is excluded, with a distinct console warning distinguishing "nothing has loaded yet" from "everything loaded is hidden." Validation warns on an unrecognized `export-3d` value.
- `clip-box` — native UI over the map's `clip-box-*` scene-state attributes (see the `<om-map>` section above): six number inputs (min/max × lng/lat/elevation), invert/highlight checkboxes, and a clear button, all wired through `set-clip-box`. Manifest is the source of truth — the panel re-syncs from the attributes on every render, so undo/redo and story-scrub move the inputs too.
- `measure` — geodesic ruler: `modes="distance area volume"` (space-separated; default `distance area`), `units="metric|imperial|nautical"`. Click the map to place points; live per-segment + total labels render on the map, and a totals panel + a `units` toggle sit in the widget. Distance is haversine on the WGS84 mean sphere (≤0.56% vs. the true geodesic); area is the spherical-excess integral. Nautical shows nmi for length and falls back to metric for area. Reuses the draw capture stack (measure and draw are mutually exclusive); the geometry is ephemeral (never saved, never an undo step). Consume the reading programmatically via the `om-measure` event on `<om-map>` (`detail = {mode, units, totalMeters, segments, areaMeters2, perimeterMeters, poleWarning, cutMeters3, fillMeters3, netMeters3, totalMeters3, cutAdjustedMeters3, fillAdjustedMeters3, swell, shrink, cutMassKg, fillMassKg, cellSizeM, gsdM, cutErrorM3, fillErrorM3, nodataFraction, baseSurface, stale, profileSeries}` — `profileSeries` points are `{x: metres from the first vertex, y: elevation m}`, with `vertexIndex` present only on samples that ARE a drawn corner (filter a chart on `isValid(datum.vertexIndex)`; vertex 0 is the leftmost point, and with `profile` on the map badges the first two vertices `1 · Start` and `2` in draw order — 1-based display, field stays 0-based — so clockwise vs counter-clockwise is stated, not inferred; two is the minimum that fixes a direction and stays constant however many corners there are, while the chart marks them all) — everything from `cutMeters3` on is volume-mode-only, populating once a footprint closes). `volume` mode outlines a polygon footprint the same way `area` does — double-click, touch double-tap, or Enter closes it, and it turns solid teal to signal it's ready — then a double-headed arrow gizmo (fixed screen-pixel size, unbounded drag distance) appears at the centroid: drag it up to fill, down to cut, panel reads Cut/Fill/Net (signed, fill−cut)/Total (unsigned, cut+fill) volume + Area/Perimeter live — always RAW geometric figures, never altered by `swell`/`shrink`. REQUIRES `terrain` on `<om-map>` (validation warns a `volume` mode with none): the math is a REAL per-cell grid integration (issue #35) — closing a footprint bulk-loads its covering DEM tiles and integrates terrain-vs-base per cell on a metric tangent-plane grid (cell size = the DEM's GSD at the ring's latitude, scanline point-in-polygon, bilinear tile-seam-correct sampling, worker-offloaded with a synchronous fallback), reporting mixed cut AND fill within one footprint on undulating ground plus `cellSizeM`/`gsdM`/`cutErrorM3`/`fillErrorM3` (± = per-cell cellArea × 1.5 × GSD, summed per side) and `nodataFraction` on the readout. `base-surface` picks the reference surface: `custom` (default — the gizmo's draggable target plane, re-summed live from the cached grid during a drag) or boundary-derived stockpile strategies with NO gizmo (`triangulated` boundary TIN — the drone-survey default, `plane` least-squares, `lowest`/`highest`/`average`). No terrain (or a failed tile fetch) falls back to the flat single-elevation approximation with no error figures rather than erroring. Five more volume-only attributes, all no-ops without `volume` in `modes` (validation warns): `base-surface` (above); `profile` — closing a footprint also samples elevation around its own perimeter, dispatched on `profileSeries` for a paired `dynamic-chart` widget to plot, updating live from the first vertex (debounced on hover, immediate on each new vertex) while sketching, not just on close; `deadband` (m³, default 0) — zeroes a Cut/Fill figure below the threshold; `density` (t/m³ metric, lb/yd³ imperial) and `swell`/`shrink` (multipliers, default 1×) populate a SEPARATE Material section instead of touching Cut/Fill/Net/Total — standard Bank/Loose/Compacted convention: `cutAdjustedMeters3` = raw cut × swell (loose/haul volume, bigger — excavating adds air voids), `fillAdjustedMeters3` = raw fill ÷ shrink (loose/borrow volume needed, also bigger — raw fill is already a compacted target void), `cutMassKg`/`fillMassKg` from the RAW volume (mass-conserving — swell/shrink change volume via air voids, not the mass of material). The widget only renders the Material section once at least one of `density`/`swell`/`shrink` is configured — no separate toggle. `stale` flags the brief window between a footprint committing and its elevation sample resolving.
- `vega-lite`
- `dynamic-chart` — same Vega-Lite rendering as `vega-lite`, but data-driven by a live DOM event instead of a layer/`ctx.data`: `on="<event-name>"` (required — the event to listen for on `<om-map>`), `series-field="<name>"` (default `series`) reads `event.detail[seriesField]` as the chart's `data.values` and re-embeds on every event where that field is a present array; `width` (fixed, default 280) and `title` work the same as `vega-lite`. The child `<script type="application/json">` spec is the same Vega-Lite mark/encoding shape, minus `data` (supplied live). A feature "freezes" the chart for free by simply not including the field on a later event (e.g. switching modes) — the widget has no separate pause API, it just does nothing when the field is absent. Built for a feature that computes its own series as the user interacts (a drawn line's elevation profile updating vertex-by-vertex) and has no layer of its own to bind to.
- `player`
- `basemap-switcher` — the basemap PICTURE PICKER: an 80 px square showing the basemap in use that opens a 300 px popover (a bottom sheet on a map under 600 px wide, in a folded drawer, or too short) with a picture per basemap; `options="positron dark-matter osm"` (default: every keyless registered preset), `basemaps='[{"value":"<preset or style URL>","label":"…","thumbnail":"<address>","tiles":"<{z}/{x}/{y} template>","needsKey":true}]'` for your own entries (refines an option of the same value; `value`/`thumbnail`/`tiles` may be `"@basemap-style-1"` — the name of an attribute of the widget, read when used, for a platform that rewrites whole-URL attributes — and an entry with none takes `basemap-style-N` / `basemap-thumbnail-N` / `basemap-tiles-N`), `title` (the popover heading), `look="gallery|grid|list"` (default gallery; `grid` = the grid alone, always shown, for a panel of your own with `position="manual"`; `list` = the old radio list). Pictures: the entry's `thumbnail`, else the built-in preset's stored one (`osm`, and any basemap whose `tiles` are OpenStreetMap's own server, get a stored picture: OSM refuses a request with no Referer, i.e. from a file page), else one tile at the map's centre ~2 zooms out for another raster basemap, else a swatch; they load when the popover first opens. Takes any `position`; the popover opens upward from a bottom slot, downward from a top one. Drive it from anywhere: `data-emit="open-basemap-picker|close-basemap-picker|toggle-basemap-picker"` (or `map.emit(...)`, `<om-behavior action=…>`; `{ widget: "<id>" }` names one of several pickers, else the first to mount); events `om-basemap-picker-open` / `om-basemap-picker-close` (`detail.open`) and `om-basemap-changed` (`detail.basemap`) on `<om-map>`; the grid alone anywhere on the page: `OmMap.mountBasemapGallery(element, mapElement, { options, basemaps, title })`
- `lighting` — scene-lighting controller: preset radios (Off/daylight/studio/flat/custom) + ambient/sun/azimuth/elevation/camera sliders, all over the lighting* attributes via `set-lighting` (undoable; re-syncs when anything else writes them). A bare preset click is a clean RESET (stale lighting-* overrides removed); a slider edit flips to `custom` and sets only the touched key.
- `widgets-toggle` — one button hiding/showing all OTHER widgets (`widgets-hidden` attribute / `set-widgets-visible {visible}` action; bare payload toggles). Hidden = visibility, never removal — widget state survives; attribution and the toggle itself never hide. Transient (not an undo step), story-scrub-capturable.
- `undo-redo` — undo/redo buttons over the manifest history (layer toggles, filters, basemap switches, element edits, drawn sketches). Keyboard works without the widget: Cmd/Ctrl-Z, Shift-Cmd/Ctrl-Z, Ctrl-Y. Camera moves, hover effects, and story playback are not undo steps.
- `ifc-browser` — the model browser (registered as `ifc-legend` too, the deprecated original name): group the model by any property-table field, colour it, and isolate/hide/ghost per value. `layer` names the `pick-features` layer (defaults to the only one on the map), `fields="ifcClass material container"` are the group-by choices, `scale-fields="netVolume"` adds graduated numeric ramps, `rows="9"` caps the visible list before it scrolls. Each row has I/H/G buttons that write `isolate-features`/`hide-features`/`ghost-features` — so the panel is a UI over the attributes, and everything it does is undoable and story-steppable. **I is multi-select**: pressing it on several rows (or several tree nodes) isolates their union, and pressing it again on one removes just that one, so "ground floor AND roof" is a normal thing to ask for. In a tree, ancestors of an isolated node stay legible so the branch is still reachable from the root. It also keeps the companion outline layer's `filter-categories` in step, or hidden elements would leave their edges behind. Colour mode defaults to the model's own IFC surface colours; `no-color` removes the select. Non-physical classes (`IfcSpace`, `IfcOpeningElement`, …) are hidden from the list unless `show-non-physical` is set, because they otherwise dominate the counts with things nobody can see.

  The select additionally offers whichever **trees** the file supports: **Spatial** (`spatialPath` — IfcSite → IfcBuilding → IfcStorey → space), **Type** (`typePath` — IfcDoorType → Single-Flush), **System** (`systemPath` — a distribution system and its parent systems) and **Classification** (`classificationPath` — CCS → [L]BB Fundamentskonstruktion, built by walking `ReferencedSource` rather than parsing the code string, which would only work for whichever scheme's punctuation you guessed). Each renders expandable, counts aggregated upward, with the same I/H/G on every node — isolating a storey, a system or a classification code reaches every element beneath it. Spatial is not privileged: on a real Danish project the classification tree covered 3,415 elements against spatial's 660.

  A tree is **not** a separate mode — it groups by a hierarchy column exactly as the list groups by `ifcClass`, so it reuses the reset-on-field-change rule, the colour wiring and the isolate/hide/ghost attributes untouched, and a fifth tree would cost one column plus one line. `loadIfc` extracts every hierarchy a model has and emits a column **only when the file populates it** (all four measured at 26 ms of a 290 ms relationship pass on 2,626 elements, and lost in the noise on a 74 MB one), so a tree that would render empty is never offered and an authored hierarchy field in `fields` is dropped rather than shown dead. Trees appear automatically when available — you do not have to list them — while `field="spatialPath"` opens straight onto one. Tilesets converted before these columns existed carry none. Elements with no container get their own bucket rather than disappearing. **One browser per layer:** `feature-filter-field` and the isolate/hide/ghost attributes are single-valued, so two instances pointed at one layer would clobber each other's filtering.
- `ifc-clash` — clash overlay over two CO-REGISTERED model layers. With no `layers` attribute it offers two SELECTS over whatever models are loaded, which is how coordination tools work (append models, then choose a pair) and the only shape that survives a project with five disciplines; `layers="arch mep"` still pins a fixed pair. Controls follow Navisworks' Clash Detective, which is what a coordinator already knows: a **highlight-all** switch in the header, and an **isolation MODE** above the list (`none` / `dim others` / `hide others`) rather than independent toggles — two switches would offer four states, two of them meaningless. Isolation applies to the SELECTED clash, so with nothing selected the model is untouched. Hiding is `opacity: 0`, a shader discard, not partial transparency. Sides are red and BLUE rather than Navisworks' conventional red/green, which is the worst possible pair for a red-green deficiency. CLICKING A ROW focuses that clash: the chosen pair goes full strength, every other clashing element drops to a faint tint, and the camera flies to the centre of the overlap. Without focus, painting all 527 clashing elements the same red means flying to one shows you a red building. Results are GROUPED by the element on side A — one wall crossing four ducts is one row with a count, not four, which is how coordination tools report and what keeps a four-figure result readable. Starts COLLAPSED with the count in its header — a real pass returns four figures of rows and a permanently open list buries the model. Attributes: `tolerance` in metres of real interpenetration before a pair counts (0 reports any overlap), `rows`, `zoom`. Flags element pairs whose bounding boxes interpenetrate, colours both sides through `feature-styles` (which outranks `feature-color-by`, so clearing it hands the colouring back), and gives each pair a Z button that flies to the centre of the OVERLAP rather than of either element. v1 is an axis-aligned box test — it finds a duct through a roof in milliseconds with no server, and it over-reports anything diagonal, since a brace's box is far bigger than the brace. Zones, spaces, openings and proxies are excluded (a zone is a volume, so a box test says it intersects everything inside it), as are pairs sharing a class and name, which are reference markers repeated across disciplines. Persisting or sharing results is what BCF exists for and is not attempted. **Co-registration is checked, not assumed**: differing `site-origin` values are reported rather than silently returning zero, because two mis-registered models look exactly like two clean ones.
- `feature-inspector` (renamed from `ifc-inspector`, which still works as an alias — the widget's body is generic property-row rendering with no IFC dependency, so it works unchanged on any `pick-features` layer, IFC-derived or not) — properties of the currently picked element. `fields="ifcClass material container netVolume"` chooses the rows, `placeholder` is the nothing-selected text. Reads the same property table picking resolves, so it needs no data of its own.
- `ifc-loader` — a drop zone that parses an `.ifc` in the browser and builds the layers for it (see **In-browser IFC** below). Add `federate` and ONE drop zone accepts several models into a co-registered scene — one layer per model, each with its own visibility toggle and remove button — instead of dedicating a widget per discipline. Under `federate`, the FIRST model loaded decides the shared model-space origin and placement, and every later model inherits both (discipline exports of one building routinely disagree by kilometres, so honouring each file's own would scatter it); add `independent` to opt out when the models are unrelated buildings rather than disciplines of one. That sharing never applies without `federate` — a plain loader always resolves each new file's own georeference — and it resets once every model in a federated scene is removed, so the next one dropped in starts fresh rather than inheriting a dead scene's position. `layer="ifc"` is the id it creates (plus `<id>-edges`), `zoom` the flyTo zoom, `field` the filter field, `outline-color`/`no-outlines`/`ghost-opacity` tune what it builds, and `site-origin`/`site-heading`/`site-scale` override what the file declares. If a loaded model turns out to be georeferenced it is AUTO-PLACED: the widget writes the file's own coordinates, heading and scale onto the layers it CREATED and flies the camera there — but it NEVER touches `<om-map>`'s own scene attributes (`basemap`, `terrain`): those are author-owned, and a georeferenced model landing on a map with neither raises a structured warning ("no spatial context") instead of switching one on.

Positions — 8 managed slots (logical, RTL-aware): `top-start`, `top-center`, `top-end`, `center-start`, `center-end`, `bottom-start`, `bottom-center`, `bottom-end`. Legacy corner names (`top-left`, `top-right`, `bottom-left`, `bottom-right`) are aliases. Same-slot widgets stack in one library-owned flex container: flush edges, shared gap — never overlapping. `order="1"` sets deterministic in-slot ordering (default: DOM order). Adjacent COMPACT button widgets (zoom-controls, undo-redo, widgets-toggle) in one slot auto-merge into a single control group (shared radius/shadow, 1px dividers); `cluster="false"` keeps one out — validation warns if set on a non-compact widget. At narrow map widths, managed widgets auto-fold into top/end/bottom/start disclosure drawers — at ≤640px when some row (top/center/bottom) has widgets in 2+ of its slots, at ≤416px (0.65×) when every occupied row is one-sided, so a lone side widget survives narrower maps; `fold="never"` keeps an essential control outside, `widgets-fold="off"` opts the map out, and `--om-widget-fold-breakpoint` changes the map-width threshold. `position="manual"` opts out of management: the widget renders as a plain block you place with your own CSS (even outside the map, e.g. in an app header, driving the map through actions). Layout tokens: `--om-widget-inset-x/-y` (slot inset, default 12px), `--om-widget-gap-x/-y` (stack gap, default 8px), `--om-widget-opacity`, `--om-widget-opacity-dimmed` (default 0.35 — the collision-dim level), `--om-widget-radius`, `--om-widget-fold-breakpoint` — or the no-CSS sugar attribute `<om-map widget-style="gap:10 opacity:0.9 inset:16">` (keys: inset, gap, inset-x/-y, gap-x/-y, opacity, radius, size; numbers are px except opacity).

Theming: built-in widgets read `--om-widget-*` CSS custom properties, which inherit through their shadow roots — so plain page CSS themes them, no JS:

```css
/* map-wide (every widget) */
om-map { --om-widget-bg: #111827; --om-widget-fg: #f9fafb; }
/* or one widget */
om-widget[type="legend"] { --om-widget-bg: #111827; --om-widget-fg: #f9fafb; }
```

The full set: `--om-widget-bg` (panel/button background), `--om-widget-fg` (text), `--om-widget-muted` (secondary text: legend field/domain labels, disabled buttons, clocks), `--om-widget-border` (separators, button outlines), `--om-widget-hover-bg` (button hover), `--om-widget-accent` (player transport buttons). Unset properties fall back to the stock light palette.

Examples:

```html
<om-widget type="legend" position="bottom-right" title="Layers" interactive></om-widget>
<om-widget type="filter" layer="quakes" field="magnitude" position="top-left"></om-widget>
<om-widget type="filter" layer="quakes" field="time" format="date"
           date-style="datetime" time-zone="UTC" position="bottom-center"></om-widget>
<om-widget type="draw" target="sketch" modes="point line polygon" save="both"></om-widget>
<om-widget type="basemap-switcher" options="positron dark-matter liberty osm" position="top-right"></om-widget>
```

### Custom widgets & event emission

**Reach for a built-in first.** A plain value/time slider is a built-in:
`<om-widget type="filter" layer="quakes" field="time" format="date">` — it
renders readable date labels AND wires the `filter-layer` action for you (pair
it with the layer's `filter-field`). Author a custom widget ONLY for bespoke UI
or logic the built-ins don't cover — most "it looked right but didn't work"
widgets should have been a `type="filter"`/`legend`/`vega-lite` built-in.

A custom widget is an `<om-widget>` with **no `type`** plus inline HTML and a
`<script type="om/widget">` block. The script is full JS, evaluated ONCE at
connect with `this` bound to the `<om-widget>` element: set `this.watch` (a
list of re-render triggers) and `this.render = (ctx) => {…}`. `vegaEmbed`/`d3`
are available. Content renders in shadow DOM — reach it with `this.$(selector)`
and `this.root`.

**Read map state** through `ctx` (the `render` argument), re-rendering when a
watched token fires:

```html
<om-widget position="top-left">
  <div id="out"></div>
  <script type="om/widget">
    this.watch = ["data:quakes", "viewport", "selection"];
    this.render = (ctx) => {
      const s = ctx.stats("quakes", "magnitude", { scope: "viewport" });
      this.$("#out").textContent = `${s.count} quakes`;
    };
  </script>
</om-widget>
```

- `ctx.layers`
- `ctx.data(id)`
- `ctx.dataInViewport(id)`
- `ctx.stats(id, field, { scope: "viewport" })`
- `ctx.selection`
- `ctx.viewport` — `{ bounds, zoom, center, metersPerPixel, project(lngLat) }`; `metersPerPixel` is the ground scale across the view centre, measured through the map's own projection (right on a `crs` map and at any latitude) — use it for anything drawn to scale
- `ctx.features(layerId)` — the decoded `EXT_structural_metadata` property table of a `pick-features` tileset, one row per element, or `undefined` before the first tile carrying one has landed. This is what a BIM panel groups and counts by; pair it with the `features` watch token, since the table cannot exist on the first render.
- `ctx.history` — `{ canUndo, canRedo, steps }`; `steps` is every step, oldest first, `{ label, done }` — what it did ("Hide Coal power stations", "Basemap: positron", "Draw a polygon") and whether it is applied (`done: false` once undone, until a new change drops it). Re-render on changes via the `history` watch token; jump to a step by emitting `undo`/`redo` until the count of done steps matches. A page's own step: `map.handles.record(undo, redo, label)`.
- `ctx.scene` — `{ basemap, lighting, effectPreset, clipBox, clipBoxEditing, widgetsHidden }`: what the map shows now, on `<om-map>` and in React alike (`lighting` is resolved, `null` = default lights). Read the scene here, not from `closest("om-map")`'s attributes — a React map has none. Tokens: `basemap`, `lighting`, `effects`, `clip-box`, `widgets`
- `ctx.emit(action, payload, { transient? })` — `{ transient: true }` for a hover or a preview (a row of your own list lighting up its feature while the pointer is on it): the action runs but is not an undo step, as a hover behavior's writes are not. Also `map.emit(…, { transient: true })` and `controller.emit(…)`.

Watch tokens: `data:<layerId>`, `viewport`, `selection`, `layers` (fires on layer add/remove, visibility, and filter changes), `features` (fires when a tileset's property table decodes), `basemap`, `lighting`, `terrain`, `history`, `widgets` (fires on a `widgets-hidden` hide-all toggle), `crs`, `projection`, `clip-box`, `snap`, `effects`, `state:<key>` (fires when that session-state part changes — `state:draw` for sketches). An EMPTY `watch` array means the widget never re-renders — omit it or list tokens, never `watch: []`.

**Drive the map — the emission contract.** This is the part authors get wrong.
A widget NEVER mutates the map directly and NEVER dispatches its own
`CustomEvent` hoping the map listens. It **emits a registered action**, exactly
two ways:

1. **Declarative `data-emit`** (no script): `data-emit="<action>"` + `data-*`
   payload keys on an element. Fires on **click** (non-form elements) or
   **change** (form controls — `input`/`select`/`textarea`, whose `.value` is
   auto-merged into the payload). `data-*` keys camelCase (`data-feature-id` →
   `featureId`) and arrive as **strings** — fine for `toggle-layer`/`fly-to`,
   but a numeric/array payload (a slider's `range: [min, max]`) needs `ctx.emit`.
   ```html
   <button data-emit="toggle-layer" data-layer="quakes">Toggle quakes</button>
   ```

2. **Programmatic `ctx.emit(action, payload)`** — for typed payloads. Wire it
   INSIDE `render` so `ctx` is in scope, assigning `.oninput`/`.onclick`
   (idempotent across re-renders; prefer over `addEventListener`, which stacks a
   fresh listener every render):
   ```html
   <om-widget position="bottom-center">
     <input id="day" type="range" min="1" max="14" step="1" value="1">
     <script type="om/widget">
       this.render = (ctx) => {
         this.$("#day").oninput = (e) => {
           const d = Number(e.target.value);
           ctx.emit("filter-layer", { layer: "quakes", field: "day", range: [d, d] });
         };
       };
     </script>
   </om-widget>
   ```

**NEVER inline handlers** (`onclick="…"`, `oninput="ctx.emit(…)"`): `ctx` is not
a global, they execute in page scope, and CSP blocks them — the widget looks
right and silently emits nothing. This is the #1 custom-widget failure, and
validation errors on it.

**Actions a widget can emit** (payload keys): `filter-layer`
`{layer, field?, range:[min,max]}` (value/time sliders), `toggle-layer`
`{layer, visible?}`, `fly-to` `{center:[lng,lat], zoom?, pitch?, bearing?,
duration?}`, `zoom-to-feature` `{layer, featureId, duration?}`, `set-basemap`
`{basemap}`, `set-lighting`/`set-terrain`, `highlight-feature`
`{layer, featureId}`, `show-overlay`/`hide-overlay` `{target}`,
`story-play`/`story-pause`/`story-seek` `{story, t?}`, `undo`/`redo`,
`zoom-in`/`zoom-out`, `set-widgets-visible` `{visible}`. Register your own with
`OmMap.registerAction(name, (payload, mapEl, core) => …)`; pass `{ anyFrontEnd: true }` as
the third argument when the handler uses only `core` (never `mapEl`), so a React
map's `emit` runs it too.

### `<om-overlay>`

Rich sparse HTML anchored to the map.

**Styling — overlay content renders inside a shadow root (style isolation, same as widgets), so page stylesheets and their classes DO NOT reach it.** Style overlay content with inline `style="…"` attributes, or put a `<style>` element INSIDE the overlay (children are moved into the shadow root wholesale, so it applies there). Inheritable properties and CSS custom properties set on `om-overlay`/`om-map` do pierce the boundary. A `.card` class defined in the page's `<head>` will silently not apply — the content renders unstyled.

Also note for story "cards": an overlay is geo-anchored, and by default it HIDES whenever its anchor leaves the viewport — on a moving story camera an anchored card can vanish mid-step. Pin narrative cards that must persist across camera motion in a widget slot (custom `<om-widget position="bottom-center">`) instead; use anchored overlays for cards that belong to a place (they track it and legitimately go away when it leaves frame).

Anchors:

- `anchor="[lng, lat]"`
- `anchor-from="selection"`
- `anchor-layer="regions" anchor-feature-id="mission"`

Selection scoping (both only apply with `anchor-from="selection"`):

- `layer="quakes"` — only that layer's picks move/re-template the overlay.
- `selection-type="click"` (or `"hover"`) — only that pick type does. A popup a click behavior opens (`<om-behavior on="click" action="show-overlay">`) behaves as `selection-type="click"` even without the attribute (0.11.8+): hover is inert — it neither drags the popup, re-interpolates its template against the hovered object, nor closes it when the pointer leaves — and a click on empty space still dismisses. Before 0.11.8 the attribute was REQUIRED for that; keep writing it for pages pinned to older versions, and for a popup opened by script or `on="load"`, which otherwise reacts to every pick. An authored value always wins. `"hover"` is the mirror for hover-driven overlays.

Viewport clipping:

- `clip-to-map` — hide the overlay when its own BOX would spill past the map viewport, not just when its anchor leaves (the default). Opt-in, because an overhanging absolutely-positioned box inflates the page's scrollable overflow, and the resulting scrollbar → map resize → reprojection loop shows as view jitter. Use it for small transient tips that track the cursor; an authored popup near an edge normally wants to keep showing its visible half.

Templates:

- `{{field}}` HTML-escaped interpolation.
- `{{{field}}}` raw HTML; avoid unless trusted.
- `{{z}}` — the pick's elevation in meters, present only when a `pickable="3d"` layer ran the depth pass for it (see `<om-layer>`'s `pickable` above). Absent, not `0`, otherwise.
- **Image or link tokens → wrap the content in a `<template>` child** (0.11.2): `<om-overlay …><template><img src="{{photo}}"></template></om-overlay>`. A `<template>` is inert, so the browser never requests the literal `{{photo}}` at page load the way it does for live light-DOM children. Tokens are blanked until the first pick fills them (an empty `src` is not fetched), and the tooltip path does the same.

Example:

```html
<om-overlay id="detail" anchor-from="selection" selection-type="click" visible="false">
  <div><b>{{place}}</b> M {{magnitude}}</div>
</om-overlay>
<om-behavior on="click" layer="quakes" action="show-overlay" target="detail"></om-behavior>
```

### `<om-pin>` — text pins

A short label at a point that must survive every output: `snapshot()`, the SVG export (real `<text>` and `<rect>`, never decluttered), print and cartograph sheets, and video. Pins are drawn on the map canvas; an `<om-overlay>` is DOM and is in none of those. Direct child of `<om-map>`.

```html
<om-map basemap="none" center="[103.851, 1.290]" zoom="16">
  <om-pin id="gate" position="[103.8504, 1.2897]" text="Main gate"></om-pin>
  <om-pin id="crane" position="[103.8521, 1.2903, 40]" text="Tower crane&#10;40 m"
          size="9pt" color="#fff" background="#b42318" align="center-left"></om-pin>
</om-map>
```

| Attribute | Values | Default |
|---|---|---|
| `position` | `[lng, lat]`, or `[lng, lat, h]` with `h` in metres above the ground | required |
| `text` | the label; a newline (`&#10;`) breaks the line; long lines wrap at `max-width` | required (a warning when empty) |
| `size` | `13`, `13px`, `9pt` (= 12 px), `3.4mm`; 6–72 px. A fixed size on screen and on paper (13 px prints at 3.44 mm at any dpi) | `13` |
| `color` | CSS colour or `[r, g, b, a]`: the text and the dot | `#1f2933` |
| `background` | colour, or `none` for bare text | 92% white |
| `border-color` | colour, or `none` | `none` |
| `font-family`, `font-weight` | a CSS family list; `normal`, `bold`, `100`–`900` | `system-ui, sans-serif`, `600` |
| `align` | where the box sits on its point, `<om-overlay anchor-offset>`'s nine keywords | `bottom-center` (above the point) |
| `offset` | `[x, y]` extra screen pixels | `[0, 0]` |
| `marker` | `dot`, `none` | `dot` |
| `max-width` | pixels | `240` |
| `visible-zoom-range` | `[min, max]`: shows while min ≤ zoom < max, as on a layer | always |
| `terrain` | `offset`: `h` is above the ground; `off`: above sea level | `offset` |
| `visible` | `false` hides it | shown |
| `editable` | readers may move, edit and delete it (needs an `id`) | absent; tool-made pins get it |

**Readers annotate** with the draw widget's Text mode: `<om-widget type="draw" modes="text">` (or `modes="edit text"`, where Edit mode moves, edits and deletes pins beside features). Click the map and a text box opens right there, focused — no dialog: type, then Enter or a click elsewhere adds the pin (Shift+Enter for a new line), Escape adds nothing. The pin gets a fresh `id`, `editable` and a `visible-zoom-range` starting 3 zooms below where it was placed (double-click it and clear "Hide when zoomed out" in the Edit text dialog to show it at every zoom). While Text or a drawing tool is on, the map shows a crosshair. Drag a pin (mouse, finger, or arrow keys on the focused pin) to move it; double-click or Enter edits; Delete removes; "Add here" places one at the map's centre (the keyboard path); "Move" then a tap moves the selected one without dragging. Each change is one undo step. Only pins carrying `editable` can be changed. A script adds one the same way with the `add-annotation` action: `ctx.emit("add-annotation", { position: [lng, lat], text: "Check drainage", color: "#b42318" })`.

Rules:

- **The text is the `text` attribute, never element content** (content is not part of undo, and shows as loose words where the library is not running).
- Pins are notes, not data: past 1,000 the validator warns. Labels from data are `<om-layer type="TextLayer" get-text="$name">`, or `PopupLayer` for badges.
- **Pin or overlay?** A pin for plain text that must be in exports and video; an `<om-overlay>` for rich, interactive HTML on screen (links, images, `{{field}}` templates).
- On terrain a pin stands on the ground the CPU reads (the same height its SVG and hit box use), upright and always on top; `terrain="off"` with an absolute `h` puts one on a roof.
- A web font named in `font-family` is waited for before the pin draws, and `whenSettled()` and `snapshot()` wait for it and for the pin's ground (bounded): recordings never show the fallback font.
- Not drawn on `projection="globe"` (the validator warns); works on `crs=` maps.
- Pins never appear in `map.getLayers()`, `ctx.layers`, the legend or the layer switcher, and never count toward the free plan's limits.
- Test them headlessly with `OmMap.snapshotAnnotations(html)`: each pin's `position`, `text`, `lines`, `size` (px), style, `box` and `problems`.
- **React / `MapController`:** never `<om-pin>` in JSX. Render `<OmPin {...pin} />` per entry of your pins state (the attributes as camelCase props), controlled: with `editable` and an `id` the reader's moves, text edits and deletes reach `onChange` / `onDelete`, and Text-mode placements (`<OmDrawToolbar modes={[…, "text"]}>`) reach `<OmMap onPinAdd>`, for you to apply. Without JSX: `controller.setAnnotations(list)` + `onAnnotationChange`. See references/react.md.



### Cartographs (`@nika-js/onlymap/cartograph` — print layouts)

A separate lazy entry (`import "@nika-js/onlymap/cartograph"`; CDN: `https://unpkg.com/@nika-js/onlymap/dist/cartograph.standalone.js`). Pages are measured in millimetres and print at true size.

```html
<om-cartograph size="A3" orientation="landscape" title="Parcel survey" dpi="300">
  <om-text kind="title" x="10" y="8" w="250" h="12">{{title}}</om-text>
  <om-frame id="main" x="24" y="28" w="236" h="196" center="[103.81, 1.31]" zoom="14.4">
    <om-map basemap="none">…layers…</om-map>
  </om-frame>
  <om-legend for="main" x="270" y="84" w="60" h="62" title="Legend"></om-legend>
  <om-scalebar for="main" x="10" y="230" w="72" h="10" units="metric"></om-scalebar>
  <om-north for="main" x="238" y="226" w="16" h="18" kind="rose"></om-north>
  <om-graticule for="main" x="24" y="28" w="236" h="196" interval="0.005" labels="outside"></om-graticule>
</om-cartograph>
```

- Frames: live (`<om-map>` child, the FRAME's camera attributes win) or `mode="static"` with `crs` + `corners` for a georeferenced raster. `overview-of="<frame-id>"` draws a locator footprint.
- ORDERED SOURCES. A frame may name several places its picture can come from and shows the first that RENDERS; `src=` is shorthand for the first, then each `<om-source>` child in document order, and an inline `<om-map>` outranks both.

  ```html
  <om-frame id="main" x="15" y="41" w="255" h="155" center="[-96, 38]" zoom="3.25">
    <om-source src="../maps/map-abc.html"></om-source>
    <om-source src="captures/main@2x.png"
               corners="[[-126,50],[-66,50],[-66,23],[-126,23]]" crs="EPSG:5070"></om-source>
  </om-frame>
  ```

  The kind is read from the EXTENSION (`.html` = map document; `.png`/`.jpg`/`.jpeg`/`.webp`/`.avif`/`.gif`/`.svg` = capture) — an unrecognised one is a validation error naming both, not a guess. A capture MUST carry its own `corners` (and `crs` if not 3857): when the capture is what gets shown, the live map did not load, so its projection is unknowable, and deriving corners from the frame's camera would be Mercator-only — wrong for exactly the projected sheets this serves. "Rendered" is ONE drawable thing after settle (a basemap, or rows on any layer), deliberately not "every layer loaded": a sheet whose fifth layer 404s is degraded, not failed. Why it exists: a sheet opened outside the app that wrote it mounts a map whose every layer failed to fetch and still reports success — a blank box inside correct furniture. The frame reports its choice via `data-om-carto-source="<index>"` and an `om-frame-source` event (`{id, index, kind, src}`), and fires `om-frame-view` on a switch so furniture re-places. A stored sheet is renderable IN PLACE, not portable — capture paths are relative; export inlines the map and embeds the rasters.

- A live frame georeferences whatever its map shows. Zoomed out past the whole world, the map wraps inside the frame like any web map — the graticule labels each copy by where it is on the globe, and the scale bar measures its own row — and the frame never limits or rewrites the camera. Once the map inside a frame settles after a pan, rotate or tilt, the frame's georeference follows the map's own view: north arrow, scale bar, graticule, locator inset and `{{frame.<id>.scale}}` describe what is on screen, and freezing captures that view. `max-pitch` and `min-zoom` on `<om-map>` are author-set controls (a kiosk map that should stay upright or within an area); nothing sets them for you.
- `<om-legend for>` derives rows from the live map's own symbology (classified breaks included); literal rows via `derived="false"` + `<om-legend-row>` children.
- Styling is a short list of attributes, each the theme's own `--om-carto-*` property scoped to the element: the page takes `bg`, `color`, `font` (beside `theme=`); a legend takes `bg`, `color`, `stroke`, `font-size` (pt), `padding` (mm); `<om-scalebar>`, `<om-north>` and `<om-graticule>` take `color`; `<om-text>` has `color`/`bg`/`font`/`font-size`/`weight`/`align`, `<om-shape>` has `fill`/`stroke`. There is no `background=`, `border=` or `padding=` anywhere else — the validator names each as unknown.
- `<om-atlas for="<frame-id>" layer="<layer-id>">` renders one page per feature sequentially and exports a ZIP. Frames follow with `atlas-fit="feature"` (without it every page shows the same view). `atlas-margin` is a FRACTION of the feature's extent (default 0.15, useful range 0.1–0.3) — the one spatial number here that is NOT millimetres; `atlas-margin="10"` pads each side by ten feature-widths and shows every page as a speck — the validator warns on any margin above 2, and on a margin set without `atlas-fit="feature"`, which does nothing. Readers page with the arrow keys / PageUp / PageDown / Home / End or the on-sheet pager (screen-only, never printed or exported; `pager="none"` on `<om-atlas>` removes it); a cross-origin host gets `atlas-page` messages posted to its window and can post `{source:"onlymap-cartograph-host", type:"atlas-seek", index}` back.
- Output: `page.print()` / `?print=1` (PDF at page size), `renderCartograph(page, {dpi})` / `?export=png&dpi=300` (PNG). Press attributes: `bleed`, `crop-marks`, `safe-zone` (screen-only), `flatten`. `cvd="deuteranopia|…"` simulates colour-vision deficiency; `lintLegendColours()` flags collapsing palettes.
- Free plan injects a small foot credit — suppressed by an authored `om-text` crediting OnlyMap or a paid key on a live frame's map.
- Basemap attribution is printed ONCE by the sheet, bottom-right — a framed map shows no attribution control. Do not add per-frame credits or hand-copy the provider list; `freeze()` records it on the frame (`attribution="© OpenStreetMap contributors · © CARTO"`); a capture `<om-source>` takes the same attribute and is credited while it is the source shown. A provider your own `om-text` already names is left out of the auto line.
- In a REACT app, never render these elements from JSX: use `@nika-js/onlymap/react/cartograph` (`<OmCartograph>`, `<OmFrame>` wrapping an `<OmMap>`, `<OmLegend>` …), described in `references/react.md`.
- Deep reference: `docs/cartograph.md`.

### `<om-fallback>`

Static content shown only where scripts never run — chat-app/email file previews (iOS QuickLook), file managers, sandboxed webviews. Hidden automatically once the map boots. Good practice on every complete page, especially one that may be shared as a file.

Rules:

- Direct child of `<om-map>` (validation warns elsewhere), one per map.
- No attributes; plain HTML content — links work, so include a hosted-version URL when one exists.
- Without an `<om-fallback>`, the stylesheet shows a generic text-only banner instead.
- Requires `onlymapjs.css` to load without JavaScript (see Import Patterns above).
- `npx @nika-js/onlymap export map.html` produces the shareable single file: relative data embedded as data: URLs (format detection intact), library refs pinned to the CDN, a generic fallback injected when missing, size warnings for heavy data. Shapefiles, COGs, Zarr, and tile templates stay network-backed.
- Timing (2023+ browsers, via the CSS `scripting` media feature): with scripting disabled the fallback shows instantly; with scripting enabled it never flashes during a slow load — it appears only after a ~4s grace, with load-failure wording, when the bundle is blocked or unreachable. Older engines keep a 400ms reveal delay.

Example:

```html
<om-fallback>
  <p><strong>This interactive map requires JavaScript.</strong><br />
     Open this file in a web browser, or visit <a href="https://example.com/map">the hosted version</a>.</p>
</om-fallback>
```



### `<om-behavior>`

Declarative event to action binding.

Events: `click`, `hover`, `drag`, `load`, `data-loaded`.

`pick="point"` / `pick="cluster"` — on a `cluster="true"` layer, fire only for standalone points or only for count bubbles (absent = both). A template cannot branch, so this is how a point gets its card and a bubble its own tooltip:

```html
<om-behavior on="click" layer="plants" pick="point"   action="show-overlay" target="detail"></om-behavior>
<om-behavior on="hover" layer="plants" pick="cluster" action="show-tooltip" template="#bubble-tip"></om-behavior>
```

Common built-in actions:

- `show-overlay`, `hide-overlay`
- `show-tooltip`, `hide-tooltip` — a tooltip dismisses ITSELF when the selection clears (pointer leaving the feature on hover, a click on empty map for a click), so do not wire `hide-tooltip` by hand for that. A template containing an interactive `[data-emit]` element takes pointer events and therefore does not close on its own click, which is how a popup carries its own close button.
- `toggle-layer`
- `set-effect` — payload `{ preset }` (a preset name, or `"none"` to remove it); optional `<op>-<param>` knob overrides, e.g. `{ preset: "vintage", "grain-amount": 0.02 }`. Writes one `<om-effect preset>` child, so it is undoable; NOT story-rewindable yet (rewind restores `<om-map>` attributes, this adds an element). A hand-composed op chain is left alone.
- `set-pickable` — payload `{ layer, pickable: true|false|"3d" }`; writes/removes the layer's `pickable` attribute at runtime (turns popups/tooltips/hover behaviors on or off per layer — the viewer-facing popup toggle), story-capturable and undoable
- `set-layer-attribute` — payload `{ layer, name, value }`; writes ANY `<om-layer>` attribute at runtime by its kebab-case name (`{ layer: "plants", name: "cluster", value: "true" }`, `{ name: "radius", value: 8 }`); `value: null` (or `remove: true`) removes it. The generic twin of a React prop change — live, story-capturable and undoable like `toggle-layer`. The one refusal is `name: "id"`.
- `show-stac-asset` — `target="<COGLayer id>"`, optional `asset="<key>"`; opens the clicked STAC item's image in that COG layer and carries its scale/offset into `band-scale`/`band-offset` (see "STAC catalogs")
- `set-time` — payload `{ time, layers? }`; moves the map's clock (writes `time` on `<om-map>`), or with `layers` (ids) gives those layers their own `time`. `time: null` clears. `map.setTime(time, { layers })` is the same from script (see "Time: one clock for several layers")
- `load-more` — payload `{ layer }`; loads the next page of a STAC catalog layer (`map.loadMore(id)` is the awaitable form)
- `expand-cluster` — payload: a cluster pick (`{ feature, layer }`) or `{ layer, clusterId }`, optional `duration`; flies to the zoom where the bubble splits (eased 600 ms by default). The default click on a bubble already does this (`cluster-click="expand"`); the action is for `cluster-click="none"` layers and hosts.
- `highlight-feature` — sets the layer's `highlighted-id`; style the selection with `highlight-color="[220, 38, 38, 255]"` (or hex) on the `<om-layer>` — a constant color, not a `get-*` accessor
- `zoom-to-feature`
- `filter-layer`
- `set-basemap` — payload `{ basemap }`; writes the `<om-map basemap>` attribute
- `open-basemap-picker`, `close-basemap-picker`, `toggle-basemap-picker` — open/close the `basemap-switcher` widget's popover (no payload; not undoable, not saved; warns once and does nothing on a map with no picker)
- `undo`, `redo` — step the manifest history (no payload)
- `zoom-in`, `zoom-out`
- `fly-to`
- story actions: `story-play`, `story-pause`, `story-seek`
- effect actions: `fade`, `pulse`, `trace`, `populate`
- draw actions: `draw-mode` (`{mode: "point"|"line"|"polygon"|"edit"|"none"}`), `draw-commit`, `draw-cancel`, `draw-delete` (in Edit mode: the selected feature), `draw-clear`, `draw-config`, `draw-save` (`{format?, as?}` — `as` names an export format: `geojson` (default), or a registered one such as `kml` / `shapefile`)
- editing loaded features: `save-edits` (`{layer?, mode?: "ask"|"copy"|"overwrite"}` — what the draw widget's Save emits in Edit mode), `reload-layer` (`{layer, discardEdits?}`)
- measure actions: `measure-mode` (`{mode: "distance"|"area"|"volume"|null}`), `measure-units` (`{units: "metric"|"imperial"}`), `measure-clear`, `measure-config` (`{profile?, baseSurface?, density?, swell?, shrink?, deadband?}`), `measure-flat-target-plane` (`{flat}` — volume mode's target-surface switch)
- clip box: `set-clip-box` (`{min, max, invert?, highlight?}`, or `{clear: true}` to remove it), `clip-box-edit` (`{editing}` — shows/hides the draggable face gizmos)
- region export: `export-region-3d` (`{target?: "sketch", format?: "glb"|"b3dm"}`) — clips the drawn footprint's 3D content and downloads it; this is what the `draw` widget's `export-3d` button emits

Payload attributes are kebab-case and become camelCase payload keys.

## Content Security Policy

The library's own UI — built-in widgets, the basemap picker, the draw and measure tools, dialogs, the swipe divider, drag handles, overlays, the validation panel — needs no `'unsafe-inline'` in `style-src` and sets no `style` attribute. A page that sends `style-src 'self'; style-src-attr 'none'` gets the same map as one with no policy. Do not suggest relaxing the policy for the library. Server-rendered `<OmMap>` adds no style attributes of its own. Size it with `className` because an application’s `style` prop stays in the HTML and can trigger a report.

What you write on such a page is under the same policy:

- No `style="…"` attribute and no `<style>` block. Size the map from a stylesheet file: `om-map { display: block; height: 100vh }`.
- The content of `<om-overlay>` and of a custom `<om-widget>` is in a shadow root, which the page's stylesheets do not reach. Put a stylesheet link inside the content:

  ```html
  <om-overlay id="card" anchor-from="selection">
    <template><link rel="stylesheet" href="./map.css"><div class="card">{{name}}</div></template>
  </om-overlay>
  ```

  ```tsx
  // React: the children are ordinary elements of the page — a class from your stylesheet, or style={{…}}.
  <OmOverlay anchorFrom="selection">{(sel) => sel && <div className="card">{sel.object.name}</div>}</OmOverlay>
  ```

- A nonce is only used in browsers without constructable stylesheets (Safari before 16.4, Firefox before 101), where the library creates `<style>` elements. `OmMap.configureCsp({ nonce })` before the map is created; in React `import { configureCsp } from "@nika-js/onlymap/react"`. With none passed, the library uses the nonce already on a stylesheet or script tag of the page.
- An expression such as `get-fill-color="scale($mag, …)"` needs no `script-src 'unsafe-eval'`. Only pages that block code generation use the fallback for expression strings. Function accessors run at full speed. In Node 22 the fallback took 4–6 ns per row for fields and positions, 10 ns for a nested colour rule and about 180 ns for a sequential colour scale. Layers pay that cost when building attributes, not on every frame. Call `OmMap.configureCsp({ unsafeEval: false })` before the first map to avoid a reported attempt at code generation. A `<script type="om/widget">` or `<script type="om/accessors" js>` block and the Vega chart widgets DO need `'unsafe-eval'`. The basemap renderer and the raster decoders run in workers made from `blob:` URLs (`worker-src blob:`); the raster decoders also need `'wasm-unsafe-eval'`.

## Hover picking & the pointer cursor

Hovering a pickable feature shows `cursor: pointer` automatically — the "is this map interactive?" affordance; `pick-cursor` on `<om-map>` overrides the cursor value and `pick-cursor="none"` disables it. Hover GPU picks are REST-DEBOUNCED by default: one pick when the pointer stops, none while it sweeps — this eliminates the per-mousemove GPU ReadPixels stall that froze hover-popup maps on integrated graphics. `hover-pick` on `<om-map>` tunes the cadence: `"rest"` (default), `"continuous"` (deck-native per-frame, for hover-follow UIs on capable hardware), `"off"` (click picking only), or a throttle interval in ms (leading + trailing picks). Click picking is never gated. `MapController` twins: `setHoverPicking(mode)` / `setPickCursor(value)`.

Example:

```html
<om-behavior on="click" layer="regions" action="zoom-to-feature" duration="1200ms"></om-behavior>
```



### Stories

Trace steps take `follow` (camera rides the line's drawing tip — the travel-map move) and `easing="linear|ease-in|ease-out|ease-in-out"`. On-map annotations without popups: `anchor="surface"` on a `TextLayer` over polygon GeoJSON anchors each row's text inside its own shape (`get-text="$name"`); pair with `font-settings='{"sdf":true}' outline-width="4" outline-color="..."` for a legible halo.

Add `warm-tiles` on `<om-story>` to pre-load 3D tilesets along the story's fly-to route in the background at load — flybys play sharp instead of refining from blurry. Manual form: the `warm-tiles` action (`{story?, samples?, budget?}`); completion fires `om-tiles-warmed` on `<om-map>`. Persistent knob: `load-options='{"tileset":{"maximumMemoryUsage":512}}'` on the tiles layer.

Add `paced` on `<om-story>` for load-paced playback: the story steps its own clock frame by frame (optionally `paced="60"` story-fps, default 30), drives the camera itself along the fly-to route, and never advances a frame while any 3D tileset is still refining — no frame ever shows unrefined tiles, at the cost of wall-clock time (playback is not real-time; use it for recorded takes or heavy tilesets like Google Photorealistic 3D Tiles, where no amount of pre-warming fits the flight in cache). Emits `om-paced-tick` (`detail = {t, waitedMs}`) on the story per frame; `waitedMs > 0` means that frame paused for tiles. Composes with `warm-tiles` (warm first → far shorter waits). During a paced run only `fly-to` steps steer the camera (data-dependent camera steps like `zoom-to-feature` are skipped with a warning) and user gestures don't pause playback — pause via the player widget or `story-pause`.

To output an actual video: `npx onlymapjs record map.html --out flyby.mp4` (playwright dev-installed; ffmpeg assembles, else you get PNG frames + the command) plays the story paced in isolated headless Chromium and screenshots every frame — widgets, overlays, and attribution included, every frame fully refined. Options: `--story <id>`, `--fps <n>`, `--width/--height/--scale`, `--gpu` (hardware rendering; ~3× shorter tile holds on heavy 3D scenes — recommended), `--keep-frames`, `--timeout <s>` (frames survive a deadline hit in `<out>.frames/`), `--max-hold <s|none>` (per-frame tile-wait cap, default 10s — also authorable as `paced-max-hold` on `<om-story>`; frames that keep hitting the cap may stay slightly blurry — raise it, or `none` makes the gate absolute for guaranteed-sharp takes). It executes the page's scripts — trusted, browser-runnable manifests only. Effect verbs (fade/pulse/trace/populate) animate on the story clock during paced/recorded runs, so frames capture traces half-drawn and fades mid-flight exactly as authored (`trace follow` is skipped — the paced route owns the camera). For custom recorders in-page, `storyEl.setPacedCapture(async (tick) => {...})` is awaited per frame before that frame's `om-paced-tick` (capture race-free; the ended-state tick = all frames captured).

Use `<om-story>` with `<om-step>` children. Stories are siblings of layers/overlays, not containers.

```html
<om-story id="tour" interrupt="pause">
  <om-step duration="2s" action="fly-to" center="[-122.44, 37.78]" zoom="12" curve></om-step>
  <om-step duration="1s" action="show-overlay" target="intro" parallel></om-step>
  <om-step duration="1500ms" fade layer="regions"></om-step>
  <om-step duration="2s" trace layer="regions" feature-id="mission"></om-step>
</om-story>
<om-widget type="player" story="tour" position="bottom-left"></om-widget>
```

Story timing attributes:

- `duration`
- `delay`
- `parallel`

Use declarative payloads for scrub-safe state: `visible="true"` when toggling, explicit `filter-range`, explicit camera target.

Scene actions (`set-basemap`, `set-lighting`, `set-terrain`) are story-steppable AND scrub-capturable — the story snapshots the map's scene attributes before first play, so seeking rewinds basemap/lighting/terrain exactly like layer attributes. A sunset storyboard is just steps:

```html
<om-story id="sunset">
  <om-step duration="2s" action="set-lighting" lighting="custom" sun-elevation="35" sun-azimuth="245"></om-step>
  <om-step duration="2s" action="set-lighting" lighting="custom" sun-elevation="8" sun-azimuth="270" ambient="0.5"></om-step>
  <om-step duration="1s" action="set-lighting" lighting="flat"></om-step>  <!-- bare preset = clean reset -->
</om-story>
```

Lighting swaps are stepwise (the LightingEffect changes at each step's start — no tweening between steps); more steps = smoother sunsets.

### Manual Drawing

Use a normal GeoJSON layer bound to a draw store plus a draw widget:

```html
<om-layer id="sketch" type="GeoJsonLayer" data="draw:sketch"
            get-fill-color="[80, 140, 255, 90]"
            get-line-color="[40, 90, 220]"
            point-radius-min-pixels="6"
            line-width-min-pixels="3"
            stroked filled pickable></om-layer>
<om-widget type="draw" target="sketch" position="top-left"
             modes="point line polygon" save="both"></om-widget>
<om-state storage="browser"></om-state>   <!-- keeps the sketch in this browser; needs the @nika-js/onlymap/state script -->
```

The draw widget supports points, lines, polygons, delete-last, clear, save and export; `modes` adds `edit` and `text`. It shows only the buttons its tools can use: Finish with a line or polygon tool, Clear and "Delete last" with a drawing tool (with only `edit`/`text`, Delete removes the selected pin or feature), and Save when there is something to save (a drawing tool, an `<om-state>`, or `edit` beside an `editable` layer). React's `<OmDrawToolbar>` follows the same rules (text pins, see "`<om-pin>`"). `<om-state storage="browser">` keeps the sketch (and the rest of the session) across reloads; the widget's own `autosave="key"` was removed in 0.16 and is now a validation error. Lines/polygons close with double-click, touch double-tap (detected by the library — iOS WebViews never synthesize `dblclick`), Enter, or the toolbar's Finish button; Escape cancels the in-progress shape.

**Editing what was drawn:** `<om-widget type="draw" modes="point line polygon edit">`. On a map with no `editable` layer, `edit` reshapes the sketch's own shapes instead: click a drawn shape, drag a round handle to move a vertex or the square one to move the whole shape, Delete removes it, Escape deselects — each change one undo step (Cmd/Ctrl-Z). The handles are the map's drag handles, so they follow `snap`, work by touch, and Tab and the arrow keys reach them. While Edit is on, a click selects a shape and reaches no behavior. On a map WITH `editable` layers, Edit edits those layers instead (see "Editing loaded features"). In React it is the same tool: `<OmDrawToolbar modes={[…, "edit"]}>`, `useOmDraw().select(id)` / `deleteSelected()`, `controller.draw.setMode("edit")`.

**Saving sketches yourself** (to your own server, a database, another tab) — use `map.state`, not a custom widget reading the layer:

```js
const map = document.querySelector("om-map");
map.state.get("draw");            // { v: 1, targets: { sketch: { type: "FeatureCollection", features: [...] } } }
map.state.set("draw", saved);     // replace every sketch with a saved value; safe before the map is ready
map.addEventListener("om-state-changed", (e) => {
  if (e.detail.key === "draw" && e.detail.origin === "user") save(map.state.get("draw"));
});
```

- `set` REPLACES: targets the saved value does not name are cleared. It is not an undo step (`{ undoable: true }` makes it one). A bad value never throws — each problem is a diagnostics warning, and an unreadable value changes nothing.
- `origin` says why it changed: `"user"` (drawn, deleted, cleared), `"restore"` (`state.set`, or a session file loading), `"history"` (undo/redo). Save on `"user"` and `"history"`; ignore `"restore"`, which is your own write coming back.
- The draw toolbar shows the corner angle after two vertices. Type an angle from 0° to 180° and press Enter, or scroll over the field to adjust it (Shift for 0.1°). Existing geometry snaps take priority. A custom HTML toolbar sends `draw-angle-lock` with `{ target?, degrees: number | null }` and listens for `om-draw-angle` on the map (`event.detail: { target, active, degrees, locked }`). In React use `useOmDraw(target).angle` and `setAngleLock(degrees)`, or the same API on `controller.draw`.
- Sketches belong to ONE map: two maps on a page that both use `draw:sketch` hold two sketches.
- Feature ids are `draw-` plus 16 hex digits, unique across maps and saved files; a restored feature keeps the id it was saved with.
- `MapController` has the same `state` (with `onStateChange` and `getStore("state:<key>")`), but holds no `"draw"` part: the draw widget is HTML-only. It does hold `"view"` (the camera), and `load`/`save`.
- To keep the WHOLE session (sketches, edits, camera, layer toggles, story position) in a file beside the page, use `<om-state>` — see "Session file" below.

### Editing loaded features

Mark a layer `editable` and give the draw widget an `edit` mode: a reader can then click a feature to select it, drag a vertex handle to reshape it, drag the shape to move it, and press Delete (or the widget's Delete button) to remove it. Every change is one undo step (Cmd/Ctrl-Z, the `undo-redo` widget).

```html
<om-layer id="parcels" type="GeoJsonLayer" data="https://bucket.example/parcels.geojson" editable
          get-fill-color="[30, 90, 220, 120]" stroked filled></om-layer>
<om-widget type="draw" modes="edit polygon" position="top-left"></om-widget>
<om-widget type="undo-redo" position="top-right"></om-widget>
```

- `editable` makes the layer pickable on its own. It works on rows a layer loads WHOLE as GeoJSON features — GeoJSON, shapefile, KML, GPX, FlatGeobuf, GeoParquet polygons. Validation refuses it (and the layer is then not editable at all) on tiles (`{z}/{x}/{y}`), live streams (`ws://`), `refresh` polling, view-filled requests, `draw:` stores and layers with `<om-transform>` children; rows that are not features (CSV points, columnar data) are a runtime warning.
- The loaded file is never changed. Edits are a list kept beside the rows. Read them with `map.state.get("edits")` → `{ v: 2, layers: { parcels: { identity, deleted: [ref…], modified: [{ …ref, feature }…], added: [Feature…] } } }`, where a `ref` is `{ id?, row, fp }`: the feature's id (when the layer has one), where it was, and a fingerprint of it before the edit. `om-state-changed` fires with `key: "edits"` on each committed change.
- **`id-field="parcel_id"`** names the property that identifies each feature, so a saved or reloaded edit finds its feature by id. Without it the features' own `id` is used when every feature has a distinct one, else a fingerprint (the edit still finds its feature if the file only moved it). Either way, if the file CHANGED that feature since the edit was made, the file wins: the edit is not applied and a diagnostics warning names it.
- In Edit mode a click on a feature selects it and a press on a feature selects it AND starts dragging it — behaviors, tooltips and `ctx.selection` are not touched. Presses on widgets, overlays and dialogs over the map stay theirs. Escape deselects; Delete/Backspace delete only when pressed on the map or with nothing focused. A drag on empty map still pans.
- On the free plan a drawn feature that would take the layer past 25,000 rows is refused with a diagnostics warning.
- Heights (a third coordinate) are kept: moving a vertex changes only its longitude and latitude.
- **Adding features.** Once Edit mode has been used, the widget's Point/Line/Polygon tools draw INTO the layer of the last feature selected in Edit mode (before any selection: into the map's only editable layer). Each new shape is one undo step, gets a unique `draw-…` id and empty properties, and is selected, reshaped, deleted and saved like a loaded feature. While drawing into a layer, "Delete last" and "Clear" act on the features drawn into it, never its loaded ones. A map that never enters Edit mode sketches into its `draw:` store as before.
- `map.state.get("edits")` lists drawn features under `added` (`{ deleted, modified, added: [Feature…] }`).
- Large layers stay quick to edit: above about 250,000 vertices the layer keeps drawing its loaded features untouched and only the edited ones are redrawn, so an edit costs tens of milliseconds even at 100,000 detailed parcels. That needs one free GPU filter slot. `filter-fields` (up to four) and `min-zoom-field` share four slots, so a large layer that uses all four redraws the whole layer on each edit and warns.
- Edit drags snap when the map has `snap="vertex edge midpoint"` (the same setting drawing and measuring use; hold Space to drag freely): a dragged vertex lands on a nearby vertex, edge or midpoint of another feature, and a moved shape snaps by its vertex nearest where you grabbed it. A shape never snaps to itself. On a map with no basemap, deck holds each click ~300 ms to rule out a double-click, so vertices clicked faster than that collapse into one — place them at a normal pace.

**Saving.** The draw widget's Save button (in Edit mode) asks on the map: **Save a copy** downloads the edited layer as GeoJSON; **Overwrite the original** calls the app's handler, and is offered only when the page registered one. The library never writes to your storage itself and never holds its credentials:

```js
OmMap.configureSave(async (req) => {
  // req.kind === "layer": an edited layer (map, layerId, sourceUrl, sourceFormat, etag, features, toBlob)
  // req.kind === "session": the session file (map, target, etag, session, toBlob) — see "Session file"
  const url = req.kind === "layer" ? `/api/layers/${req.layerId}` : req.target; // your own endpoint, or a signed upload URL it hands out
  const res = await fetch(url, {
    method: "PUT",
    body: req.toBlob(),                                // GeoJSON (lng/lat) for a layer, JSON for a session
    headers: req.etag ? { "If-Match": req.etag } : {}, // refuse the write if someone else changed the file since it loaded
  });
  if (!res.ok) throw new Error(`upload failed: ${res.status}`); // throwing keeps the edits and tells the reader
  return { etag: res.headers.get("etag") };            // so the NEXT save's If-Match is the new version
});
```

- One page-wide handler, like `configureData`; it receives the map and layer, so one handler serves every map. Identify the file by `layerId`: `sourceUrl` may be a temporary signed link. Narrow on `req.kind` before reading `layerId` or `features` — the same handler writes session files.
- A save the handler completes makes the saved data the layer's new rows and FORGETS its undo steps — undo does not cross a save. Only what the handler was given counts as saved: a change made while the upload ran stays an unsaved edit. Then `om-state-changed` fires with `origin: "save"` and `layerId` (edit events always name their layer). Saves of the same layer run one at a time.
- From script: `await map.saveEdits({ layer?, mode? })` → `[{ layerId, outcome: "saved"|"downloaded"|"cancelled"|"failed"|"unchanged", error? }]`. `mode` defaults to `"ask"`; `"copy"` and `"overwrite"` skip the question.
- The handler writes GeoJSON. Writing a shapefile, GeoParquet or another format back is the handler's job (convert `features`); `sourceFormat` says what the file was read as.
- Leaving the page with edits neither saved nor downloaded triggers the browser's "leave site?" warning. The listener exists only while such edits do, so a map nobody edits never affects the browser's back/forward cache.

**Reloading (hot reload).** When the app learns a layer's file changed — its own overwrite, another user, a pipeline — `await map.reloadLayer("parcels")` fetches it again (revalidating with the server, so the browser cache cannot answer with the old file) and swaps the new rows in without reloading the page. Camera, filters and styling stay. How the app learns of the change is up to the app; the library has no push channel.

```js
map.addEventListener("om-state-changed", (e) => {
  if (e.detail.key === "edits" && e.detail.origin === "save") map.reloadLayer(e.detail.layerId); // overwrite, then show the stored file
});
```

- Resolves `"reloaded"`. Unsaved edits are re-applied to the new rows, each finding its feature by id or fingerprint; an edit whose feature the file changed or removed is not applied and is reported (the file wins). `{ discardEdits: true }` drops the layer's edits instead. The layer's undo steps go either way — they named the old rows.
- A failed fetch rejects and changes nothing — rows, edits and undo steps stay exactly as they were. Edits move only when new rows actually arrive; if another map on the page reloads a file this layer shares, or the layer's `data` changes, the edits are re-applied the same way. It works for every file format the library reads; there is nothing to reload for inline data, tiles, streams or sketches.

### Session file (`<om-state>`)

Keep a reader's session in a file beside the page, so closing and reopening it brings everything back: sketches, edits to `editable` layers, the reader's text pins, the camera, layer toggles and filter values, and where each story was. The HTML stays as authored; the session lives in its own JSON file.

```html
<script type="module" src="https://unpkg.com/@nika-js/onlymap@0.17.1/dist/state.js"></script>  <!-- or: import "@nika-js/onlymap/state" -->
<om-map …>
  <om-layer id="parcels" … editable id-field="parcel_id"></om-layer>
  <om-widget type="draw" modes="edit polygon"></om-widget>
  <om-state autosave></om-state>   <!-- site-plan.html → site-plan.state.json -->
</om-map>
```

- `storage="browser"` keeps the session in this browser's storage instead of a file — no server and no save handler. It saves a moment after each change on its own (`autosave="false"` turns that off) and restores on the next visit; the key is the session file's URL (or `src`), so two pages never share one. This is how a plain page keeps a reader's sketches.
- `<om-state>` must be a direct child of `<om-map>`, one per map, and needs the extension script — without it the map warns that the markup does nothing.
- On open it reads the file and restores it. A missing file (404) is a fresh session. `src="./sessions/today.json"` moves the file.
- `autosave` (bare = 1.5 s after the last change, or `autosave="3s"`) writes the file through the page's `OmMap.configureSave` handler with a `kind: "session"` request whose `target` is the file's URL — the app does one PUT there. Without a handler, autosave reports once and stops. It never overwrites a session file that failed to load.
- The `save-session` action (`{mode?: "ask"|"copy"|"overwrite"}`) — e.g. `<button data-emit="save-session">` in a widget — asks the reader: "Save next to the map" (the handler) or "Save a copy" (Chrome/Edge's save picker, else a download).
- A session saved before the data file changed still applies: edits find their features by `id-field`, feature id or fingerprint. A display change applies only while the attribute still holds the value it had when the change was made, and so does a change to a pin; a pin the reader added comes back whole, and one they removed stays removed unless the author changed it since. Where the file changed the same thing, the file wins, and a diagnostics warning lists what was not restored.

From script (also on `MapController`, minus the document parts):

```js
map.state.get();                         // { onlymap: "session", version: 1, parts: { draw, edits, annotations, view, overrides, story } }
map.state.set(session);                  // restore the parts it names; others are left alone
await map.state.load(url?, { signal? }); // "loaded" | "none"; default URL is beside the page; an aborted signal restores nothing
await map.state.save({ mode: "overwrite" }); // { outcome, target }
const off = map.state.register({ key: "my-widget", snapshot, restore, subscribe }); // a custom part joins the session; throws on a taken key (the built-ins, "annotations" included) or a reserved one ("handles")
```

### Drag handles — build your own edit tools (`map.handles`)

The built-in draw widget draws and reshapes. For anything else a reader should drag — a height, a rotation, a radius, a marker along a line, a level slider — put a handle on the map from script. `map.handles` exists once `await map.ready` resolves. A `MapController` (and so React) has the same engine as `controller.handles`, and React has `<OmHandle>` (references/react.md); there the application owns the data, so `target`, a returned feature, `commit()` and `record()` are `<om-map>` only.

```html
<om-map id="map" center="[13.4, 52.47]" zoom="17" pitch="50" double-click-zoom="false">
  <!-- flat footprints; the layer extrudes by a property, so extruding is a property change -->
  <om-layer id="buildings" type="GeoJsonLayer" data="./footprints.geojson" editable pickable
            extruded filled get-elevation="$height" get-fill-color="[236, 196, 120]"></om-layer>
</om-map>
<script type="module">
  const map = document.getElementById("map");
  await map.ready;
  const centre = (f) => { const r = f.geometry.coordinates[0].slice(0, -1); return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]; };

  map.addEventListener("om-map-point", (e) => {            // the trigger is yours: here, a click on a feature
    if (e.detail.kind !== "click" || !e.detail.coordinate) return;
    const pick = map.pickAt(map.project(e.detail.coordinate), { layers: ["buildings"] });
    map.handles.clear("tool");
    if (!pick) return;
    map.handles.add({
      group: "tool",
      target: pick,                                         // a feature of an `editable` layer
      axis: "up",                                           // moves on the vertical through it
      step: 3,                                              // metres: the drag moves in steps, and so do arrow keys
      at: ({ feature }) => [...centre(feature), feature.properties.height],   // on the roof: it follows the height it changes
      look: { color: "#ffb020", label: ({ feature }) => `${feature.properties.height} m` },
      drag: ({ start, value }) => ({ ...start, properties: { ...start.properties, height: Math.max(3, start.properties.height + value) } }),
    });
  });
</script>
```

`map.handles.add(options)` → a handle `{ element, position, dragging, removed, remove(), refresh(), dragTo(pixel, { keys?, steps? }) }`:

| Option | Meaning |
|---|---|
| `at` | `[lng, lat]`, `[lng, lat, height]`, or a function of `{ feature, position, dragging }` returning one (null hides the handle). A function is re-run after every drag frame of ANY handle, after each commit, undo and redo, and on `refresh()` — so a handle follows its data, and several handles on one shape follow each other. A plain position makes a handle that goes where the pointer takes it and stays where it is dropped. |
| `axis` | `"ground"` (default; the horizontal plane at the handle's height), `"up"` (the vertical through it), or a direction `[east, north, up]`. A vertical handle seen from straight above still drags: up the screen is further along. |
| `step` | Metres. `"up"` and direction axes move in whole steps; on every axis it is one arrow-key press. |
| `snap` | `"ground"` only: follow the map's `snap` setting (default true; the handle's own target is never snapped to). |
| `target` | A feature of an `<om-layer editable>`: what `map.pickAt()` returned, or `{ layer, index }`. Throws when the layer is not editable or has no such feature. |
| `drag(e)` | Every move. Return the target as it should now be; or a list of changes `[{ layer, index, feature }, { layer, add: feature }, { layer, remove: index }]` across any editable layers (indices as the rows were when the drag began; an empty list puts every feature back); or nothing — `undefined` or `null` — and the features stay as last previewed. |
| `start(e)`, `end(e)`, `cancel(e)` | The drag began / was released (`end` may return a final result) / was cancelled. A press that never moves is a click and calls none of them. `end` may remove the handle, clear the tool and add new handles: the drag is already over and is still committed. |
| `look` | `{ shape: "circle"\|"square"\|"diamond", size, color, label, cursor, className }`; `label` is text or a function of the same context as `at`. |
| `guide` | A function of that context returning GeoJSON feature(s) drawn with the handle — a ring, a box, a rubber band. `properties.color`/`.fill` (CSS colours), `.width`, `.radius` (pixels). Return nothing while `!dragging` for a drag-only guide. |
| `name` | The button's accessible name (default: the label text). |
| `history` | `false`: the attributes the drag writes and its `record()` calls never become an undo step (a scrubber, a compare slider). Feature changes are always one. |
| `group` | A name shared by one tool's handles: `map.handles.clear(group)`, `.list(group)`. |

The event `e` given to `start`/`drag`/`end`/`cancel`: `phase`, `handle`, `feature` (the target as currently previewed), `start` (the target when the drag began), `position` / `startPosition` (`[lng, lat, height]`, the pointer held to the axis), `delta` (`{ east, north, up }` in metres), `value` (metres along the axis since the start; for `"ground"` the horizontal distance), `pixel` / `startPixel`, `keys` (`{ shift, alt, ctrl, meta }`), `snapped`.

Also on `map.handles`: `clear(group?)`, `refresh(group?)` (after the page changed something `at`, a label or a guide reads), `list(group?)`, `dragging`, `commit(changes)` (the same change list as one undo step without a drag — a typed value, a button), `record(undo, redo)` (the page's own undo pair; inside `drag`/`end` it joins the drag's single step).

Rules:

- **Compute from `e.start`, never from `e.feature`.** `start` is the feature when the drag began, so the result does not depend on how many frames the drag took. `start.properties.height + value` is right; `feature.properties.height + value` compounds every frame.
- **The preview is real.** What `drag` returns is in the layer at once, drawn with the layer's own styling (extrusion, colour scale), and readable as `ctx.feature`. `map.getLayers()` and widget `ctx.data` follow on the next reconcile, a frame later.
- **One drag is one undo step** — the feature changes, every attribute `drag` wrote (`layer.setAttribute(...)`), every `record()` call. Escape during a drag (or a pointer the browser cancels) puts all of it back. The result is saved with the layer and kept in the session file like any built-in edit.
- **A handle is a `<button>`**: Tab reaches it, arrow keys move it one `step` (Shift ×10), each press one undo step (keyboard moves do not snap). `handle.element` takes `click`/`dblclick` listeners; a click on a handle never reaches a click listener on the map.
- **The trigger is the page's.** Open handles from `om-map-point` + `map.pickAt` (click or tap), a widget button, or a `dblclick` listener with `<om-map double-click-zoom="false">` (otherwise double-click also zooms). Touch has no `dblclick`: use the click path there.
- **A handle goes with its target**: when the feature is deleted or its layer's file reloads, the handle is removed (`handle.removed`). A save keeps it. A save or reload that lands DURING a drag on that layer cancels the drag.
- **Constraints the axes do not name are the page's maths.** A rotation handle is a `"ground"` handle whose `at` holds it on a ring; a marker on a pipeline is a `"ground"` handle whose `drag` returns the nearest point on the line. Set `snap: false` on these.
- **Without a `target`** a handle can drive anything: write layer or map attributes in `drag` (undoable as one step), move the camera, feed a chart. A function `at` then reads the page's own state.
- **Testing**: `handle.dragTo(pixel)` is one whole gesture, synchronous, and works headless (`mountForTest`). In a browser test drag the button with the real mouse; read pixels only once the renderer has its real size (the camera centre projects to the middle of the map).
- Handles and their labels are DOM, so `snapshot()` leaves them out; guide shapes are drawn on the map and are included (clear the handles first for a clean export).
- Not available: handles kept in the session (re-add them from the page), a terrain height query for placing handles on terrain, screen-anchored handles (use a DOM element).

### 3D

ScenegraphLayer places GLB/glTF models at coordinates:

```html
<om-layer id="vehicles" type="ScenegraphLayer"
            scenegraph="./truck.glb"
            data="./vehicles.json"
            get-position="[$lon, $lat]"
            get-orientation="[0, $heading, 90]"
            get-scale="[1, 1, 1]"
            lighting="pbr" pickable></om-layer>
```

Roll `90` stands Y-up glTF assets upright. Use `Tile3DLayer` for large 3D Tiles datasets.

`color`/`get-color` tint the model — a shader multiply over the model's own baked texture/material (defaults to opaque white, i.e. no tint), not a texture replacement. `get-color` is `$field`-driven like every other `*Color` accessor, so a fleet can be recolored by data in one layer instead of swapping model files per state: `get-color="$status_color"` (a hex/RGB field on each row) or a constant `color="#22c55e"`.

3D Tiles roots use `tileset`, not `data`, because OnlyMapJS reserves `data` for parsed datasets:

```html
<om-layer id="city" type="Tile3DLayer"
            tileset="https://example.com/tileset.json"></om-layer>
```

For 3D Tiles LOD/refinement experiments, use:

```html
<om-layer id="city" type="Tile3DLayer"
            tileset="https://example.com/tileset.json"
            maximum-screen-space-error="2"
            maximum-memory-usage="256"
            view-distance-scale="0.85"></om-layer>
```

### Per-element (BIM) picking and styling

A plain `pickable` `Tile3DLayer` picks a whole TILE. To pick individual
elements — a wall, a window, one IFC product — add `pick-features`. The pick's
`selection` then carries `featureId`, `properties` and `class` resolved from the
tile's own `EXT_mesh_features` + `EXT_structural_metadata`:

```html
<om-layer id="building" type="Tile3DLayer"
            tileset="https://example.com/tileset.json"
            pick-features
            feature-id-property="_FEATURE_ID_0"
            load-options='{"gltf":{"loadBuffers":true,"loadImages":true},"image":{"type":"data"}}'
            pickable></om-layer>
```

`feature-styles` recolours, fades or highlights elements by feature ID — an
array indexed BY id, each entry `{color: [r,g,b], strength: 0-1, opacity: 0-1}`.
Set it live (from a widget, a dropdown, a pick handler) and only a small lookup
texture is re-uploaded; no refetch, no re-tesselation:

```html
<om-layer id="building" type="Tile3DLayer" tileset="…" pick-features pickable
            feature-styles='[{"color":[90,200,255],"strength":0.5},{},{"color":[255,215,130],"strength":0.9}]'></om-layer>
```

Use `strength` below 1 to TINT rather than replace — a full-strength colour hides
the model's own texture entirely.

**Isolate / hide / ghost** are declarative, and mirror the vector
`filter-field` + `filter-categories` pair: name the metadata field once, then
list values per state. Values are JSON arrays, matched against the tile's own
property table:

```html
<om-layer id="building" type="Tile3DLayer" tileset="…" pick-features pickable
            feature-filter-field="component"
            hide-features='["Windows","Skylight"]'
            ghost-features='["Wall"]'
            ghost-opacity="0.18"></om-layer>
```

- `isolate-features` is exclusive — anything NOT listed is hidden, so it is a
  scope rather than another kind of hide.
- Hiding is a shader `discard`, so a hidden element also stops being pickable
  and you can select whatever sits behind it.
- These compose ONTO `feature-styles` rather than replacing it: the style table
  supplies colour, these supply visibility. Changing colour scheme never
  un-hides anything, and isolating never drops your colouring.
- Being attributes, they are undoable and story-steppable — prefer them over
  computing a `feature-styles` table in page JS.

**Colour by property.** `feature-styles` is indexed by feature ID, which means
computing a table by hand. These name a property-table FIELD instead and build
that table for you, once the table arrives with the first tile:

```html
<om-layer id="clinic" type="Tile3DLayer" tileset="…" pick-features pickable
            feature-color-by="material"></om-layer>
```

- `feature-color-by` is CATEGORICAL — one palette entry per distinct value.
  `feature-palette='["#4f7cff","#ff9a3c"]'` overrides the built-in
  colour-blind-safe cycle.
- `feature-color-scale` is GRADUATED over a numeric field.
- `feature-color-strength` (default 0.85) is how hard the colour is mixed over
  the model's own material; below 1 tints rather than replaces.
- Setting NEITHER is meaningful, and is the default: the model renders in its
  own IFC surface colours, which is what someone opening a building expects.
  Reach for these to answer a question, not to make it look coloured.
- An authored `feature-styles` always wins — these are sugar over the same
  table, never an override of it.

A graduated ramp needs the field to actually be populated. Revit IFC2x3 exports
frequently carry no `IfcElementQuantity` at all, so every `netVolume` is 0 and
the ramp renders flat — check the property table before blaming the ramp.

**Georeferencing — `site-origin` / `site-heading` / `site-scale`** (Tile3DLayer
and PathLayer). Where a model sits is a viewing decision, not a conversion one,
so it lives on the layer:

```html
<om-layer id="clinic" type="Tile3DLayer" tileset="…/tileset.json" pick-features pickable
            site-origin="[-71.059776, 42.358429]" site-heading="32" site-scale="1"></om-layer>
```

- `site-origin` is `[lng, lat]` or `[lng, lat, elevation]`, and it OVERRIDES the
  position baked into the tileset's root transform rather than offsetting it.
- `site-heading` is a bearing — degrees CLOCKWISE from true north. On its own,
  with no `site-origin`, it rotates the model where it stands.
- Rotation and scale pivot on the model's own anchor, not the tileset origin,
  so a heading change spins the building about itself.
- An IFC model is a PAIR of layers — the mesh tileset and a `PathLayer` outline
  overlay whose paths are local east/north/up metres — and both need the same
  three values, or the building walks away from its own edges. The
  `ifc-loader` widget sets them on both for you.
- Do not trust a model's declared position without looking at it. Authoring
  tools ship a default project location, and a default is indistinguishable
  from a survey: the buildingSMART Medical-Dental Clinic sample carries Revit's
  Boston default and the Duplex a Chicago city-centre point, so both land on
  occupied downtown blocks at an arbitrary rotation. `IfcMapConversion` (real
  georeferencing) is absent from most IFC2x3 exports and `TrueNorth` is
  routinely unset — which is exactly what these attributes are for.
- Editing `site-*` on a live Tile3DLayer reloads the tileset (deck.gl only
  reloads on a URL change, so the runtime cache-busts the URL). The outline
  PathLayer updates as a uniform, with no reload.

Three constraints worth knowing before promising this to a user:

- Multi-material models are fine: glTF allows one material per primitive, so a
  five-material house is five primitives and a real IFC export is often dozens —
  all of them get per-element picking. Only genuinely instanced (i3dm) tiles fall
  back to tile-granularity picking, where `feature-styles` does nothing.
- Datasets that store IDs in a TEXTURE (photogrammetry classification) need
  `load-options` with `gltf.loadImages`, `gltf.loadBuffers` AND
  `image: {"type": "data"}`. Without the last one the tileset takes minutes to
  appear — loaders.gl otherwise reads the whole ID texture back through a canvas
  once per vertex.
- `opacity: 0` HIDES an element (a shader discard, so it also stops being
  pickable and you can select what is behind it). Partial `opacity` (ghosting) is
  still being validated.

Worked example: `examples/ferry-building-features.html`.

### BIMLayer — declarative in-browser loading

`<om-layer type="BIMLayer" src="./model.ifc">` is the declarative counterpart
to `ifc-loader`/`loadIfc`: point it at a BIM source file (an `.ifc` today,
other formats plug into the same layer later) and it runs the file through
the loader itself the moment `src` resolves — no pre-baked tileset, no
`site-origin`/`site-heading`/`site-scale` (the file's own georeference is
read and applied automatically; the attributes exist to OVERRIDE a wrong or
missing reading, not to restate what the loader already computed — an
authored `site-origin` on a BIMLayer is not wired up yet, a documented gap),
and no separate `<om-layer type="PathLayer">` for the outline overlay (it's
added automatically). Everything else about a picked BIM layer — `pick-features`
(defaults ON, unlike a plain `Tile3DLayer`), `feature-filter-field`,
`feature-styles`, `isolate-features`/`hide-features`/`ghost-features`,
`feature-color-by`, `ghost-opacity` — works exactly as it does on
`Tile3DLayer`, because BIMLayer forwards them to a real `Tile3DLayer` it
builds internally:

```html
<om-layer id="clinic" type="BIMLayer" src="./clinic.ifc"
            label="Medical-Dental Clinic"
            feature-filter-field="ifcClass"
            ghost-opacity="0.15"
            pickable></om-layer>
```

Reach for `BIMLayer` when the model is fixed and known ahead of time
(`examples/features/terrain-3d/inspect-a-bim-model.html`); reach for the `ifc-loader` widget (BIM
workbench) when a visitor picks the file, or when several models need to
federate into one coordinated scene. **Known gap:** the outline overlay does
not yet follow isolate/hide/ghost the way the mesh does — `ifc-browser`'s
visibility sync targets a separate `<layer-id>-edges` element by convention,
and BIMLayer's outline never reaches the DOM as one.

### In-browser IFC

`loadIfc` parses an `.ifc` with web-ifc (WASM) and returns a 3D Tiles model held
entirely in memory — nothing is uploaded and nothing is written to disk. Because
the output IS a tileset, `pick-features`, `feature-styles`, `site-*` and the
declarative isolate/hide/ghost attributes work on it unchanged.

Most pages should not call it directly — `<om-widget type="ifc-loader">` owns
the drop zone, the call, the layer elements, the camera and the blob-URL
lifetime. `examples/features/terrain-3d/inspect-a-bim-model.html` is the whole workflow — a model on load, a drop zone for more, browse and coordinate — in five widget tags.

```js
import { loadIfc, configureIfc } from "@nika-js/onlymap";

configureIfc({ wasmPath: "/vendor/web-ifc/" }); // optional: self-host instead of the CDN
const arch = await loadIfc(archBytes, { onProgress: (m) => console.log(m) });
// FEDERATION: pass the first model's origin so the two share a frame.
const mep = await loadIfc(mepBytes, { origin: arch.origin });
```

Returns `tilesetUrl` and `edgesUrl` (blob URLs — assign to a `Tile3DLayer`'s
`tileset` and a companion `PathLayer`'s `data`), `loadOptions` to pass straight
through, `features` (the property table, for legends and category lists —
`ifcClass`, `name`, `material`, `container`, `netVolume`, plus the hierarchy
columns `spatialPath` / `typePath` / `systemPath` / `classificationPath`, each
joined by `SPATIAL_SEPARATOR` (U+001F, which cannot occur in an IFC label) and
emitted only when the file populates it),
`lonLat`/`georeferenced`/`heading`/`scale`/`originSource`/`headingSource` for
the `site-*` attributes, `stats`, `timings` (ms per phase), `bounds`, and
`revoke()`.

- **Call `revoke()` when you swap models.** Blob URLs are held by the document
  and are not garbage collected.
- **`origin` is federation.** Each model is otherwise centred on its own
  bounding box, so two discipline models of one building drift apart by the
  difference between those boxes — and a clash pass then reports nothing, which
  is indistinguishable from a clean model. Pass the first model's `origin` into
  every later `loadIfc` for the same building. `ifc-loader` does this for you
  per map, and shares the PLACEMENT too (`site-origin`/`site-heading`/`site-scale`):
  discipline files routinely declare IfcSite coordinates kilometres apart for the
  same building, so the first model loaded decides where it goes and the rest
  follow. `independent` opts out.
- Every element also gets a bounding box in the property table
  (`bboxMinE`/`bboxMinN`/`bboxMinU`/`bboxMaxE`/`bboxMaxN`/`bboxMaxU`, tile-local
  metres), which is what `ifc-clash` reads.
- web-ifc is MPL-2.0 and is NOT a package dependency — it is dynamic-imported
  from unpkg on first use, so it never reaches the bundle and pages that never
  open an IFC pay nothing. Measured: the IFC loader chunk is 23.7 KB raw /
  8.5 KB gzipped and contains only the CDN URL; no web-ifc code and no `.wasm`
  ship in `dist/`.
- **For OFFLINE, air-gapped or strict-CSP deployments, self-host it.**
  `npm run vendor:web-ifc public/vendor/web-ifc` copies the four files you need (1.37 MB gzipped — the multithreaded pair is included because `IfcAPI.Init()` picks it whenever the page is cross-origin isolated, so vendoring only the single-threaded pair breaks under COOP/COEP),
  then either `wasm-path="/vendor/web-ifc/"` on the `ifc-loader` widget (no
  script needed) or `configureIfc({wasmPath})` once before the first model
  loads. web-ifc is only ONE of the network dependencies though: a georeferenced
  model makes `ifc-loader` switch a basemap on, which reaches a tile server, so
  offline pages also want `basemap="none"` on the loader and `telemetry="off"`
  on the map. They stay STATIC ASSETS fetched by the same lazy import — the JS
  bundle does not grow. Cost: `web-ifc-api.js` 5.31 MB raw / 0.49 MB gzipped
  plus `web-ifc.wasm` 1.20 MB / 0.44 MB, so ~0.93 MB gzipped, served once and
  cached. (`web-ifc-mt.wasm` is a further 1.22 MB and is only needed for the
  multithreaded path.) Note a dynamic import cannot carry subresource
  integrity, so the pinned version in the URL is the only thing fixing what
  runs — another reason to serve it yourself.
- Position is read from the file, preferring the trustworthy route.
  `IfcMapConversion` — a surveyed placement into a named projected CRS — wins
  over `IfcSite.RefLatitude`/`RefLongitude`, which is very often an authoring
  default. `originSource` says which was used: `"map-conversion"`, `"ifc-site"`
  or `"fallback"`.
- **Anything other than `"map-conversion"` raises a structured `"warning"`**
  through the same validation channel other `om-layer` errors use (visible in
  the on-page panel with `validate` set, and on `om-validation-error`'s
  `detail.warnings`) — for both `BIMLayer` and the `ifc-loader` widget, once
  per layer. It does not flip `valid` to `false`; it flags that the position
  may be off by tens of metres with no rotation correction applied. Override
  with `site-origin`/`site-heading` once the real location is known, or
  re-export the model with a proper `IfcMapConversion`.
- Un-projecting a map conversion covers WGS84 UTM zones analytically, plus
  every CRS in the bundled table `src/crs.ts` shares with the CityJSON
  decoder (Dutch RD, Swiss LV95, ETRS89/UTM, Japan's plane systems, …).
  Anything else is declined with a warning naming the bundled codes, rather
  than approximated — a guessed projection lands the model in another
  country while looking entirely plausible.
- A model aligned to a NATIONAL GRID is not aligned to true north, so the
  grid convergence is measured and folded into the heading. Dutch RD at
  Rotterdam leans -0.735 degrees, and it grows with distance from the
  central meridian.
- The conversion is APPLIED, not just read. It anchors the model's ORIGIN,
  while the tileset is recentred on its geometry, so the full affine
  (offset, grid axis, scale) is applied to the anchor point. Skipping that
  put one Revit export 32.7 m out, its survey point being that far from the
  building.
- `IfcMapConversion` OUTRANKS `IfcSite` for position. Files carrying both
  routinely disagree: one Dutch model's two statements are 108 m apart, and
  the projected pair is the surveyed one. Note the eastings/northings are in the target CRS's own
  unit, which is frequently MILLIMETRES.
- `headingSource` distinguishes `"map-conversion"` / `"true-north"` (read from
  the file) from `"assumed"` (the file was silent and project north was taken as
  true north). Report the assumption; do not let it read as a measurement.
- A file can be perfectly georeferenced and still land somewhere useless: all
  three prepared samples in this repo declare placeholder positions (the clinic
  on Revit's Boston default, which reverse-geocodes to a 1630 graveyard; the
  duplex on a Chicago city-centre point; the bridge, which DOES carry a real
  `IfcMapConversion`, into the mid-Pacific at 179.08E 8.46S). Reading the file
  correctly and the model being in a sensible place are separate problems, and
  `site-origin` is the fix for the second.
- `<om-map>` reads its camera attributes ONCE at init, so `setAttribute("center", …)`
  after mount moves nothing and leaves the model outside the frustum. Use
  `map.flyTo(lonLat, zoom)`.
