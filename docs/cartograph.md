# Cartographs — print-composition pages

> **Available in 0.8.0.** This document is the
> normative element/attribute reference for the `@nika-js/onlymap/cartograph` entry
> (issue [onlymap-js#41](https://github.com/NikaGeospatial/onlymap-js/issues/41)).
> **Phases 0–4 are implemented**: the page, static AND live georeferenced frames, the
> locator inset, scale bar, north indicator, derived legend, graticule, colour-vision
> simulation, shapes, images, text with tokens, atlas iteration, the validator, print-DPI
> export and printing, and the URL triggers. Consumers:
> [nika-agent#68](https://github.com/NikaGeospatial/nika-agent/issues/68) (whose §2 defers
> to this document) and qgis2carto.

A **cartograph** is a standalone HTML file describing a printed page of maps: a page in
millimetres carrying placed map frames (live `<om-map>` mounts or georeferenced rasters)
and cartographic furniture — legend, scale bar, north indicator, graticule, text, shapes,
images — plus atlas iteration. It prints
to PDF at true page size via CSS `@page` and exports PNG/JPEG at print DPI through
`renderCartograph()`.

```html
<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <script type="module" src="https://unpkg.com/@nika-js/onlymap@0.16.15/dist/cartograph.standalone.js"></script>
  <link rel="stylesheet" href="https://unpkg.com/@nika-js/onlymap@0.16.15/dist/cartograph.css">
</head>
<body>
<om-cartograph cartograph-id="cg-lot-12" format="cartograph/2" size="A4" theme="minimal"
          title="Lot 12 — parcel survey" attribution="© Survey Dept 2026">

  <om-text id="title" kind="title" x="10" y="8" w="150" h="12">{{title}}</om-text>

  <!-- A georeferenced raster. The CORNERS place it, not the pixels. -->
  <om-frame id="main" mode="static" x="10" y="24" w="190" h="190"
            crs="EPSG:3857" corners="[[103.80,1.32],[103.82,1.32],[103.82,1.30],[103.80,1.30]]"
            style="left:10mm;top:24mm;width:190mm;height:190mm">
    <img src="lot-12.png" alt="">
  </om-frame>

  <om-scalebar id="bar" for="main" x="10" y="222" w="70" h="9" kind="double" units="metric"></om-scalebar>
  <om-north id="north" for="main" x="186" y="220" w="14" h="18" kind="rose"></om-north>
  <om-text id="credit" kind="attribution" x="10" y="240" w="190" h="6">
    1:{{frame.main.scale}} · {{frame.main.crs}} · {{attribution}}
  </om-text>
</om-cartograph>
</body>
</html>
```

## Ground rules

- **Millimetres everywhere.** Every placed element carries `x y w h` in mm from the page's
  top-left, plus `rotation` (degrees clockwise), `z` (stacking override — document order is
  z-order by default), `locked` (editor-only, inert), `hidden` (skipped in render and print).
  CSS defines 1mm ≡ 96/25.4 px, so screen preview and print agree by construction.
- **Attributes are the source of truth.** The runtime re-asserts inline mm styles from the
  placement attributes on every change. Producers should ALSO write those inline styles
  (as in the example above) so the page positions correctly with JavaScript disabled; the
  validator raises an **error** if the two ever disagree.
- **`kind`, never `style`.** Every discriminator — text role, shape type, scale-bar style,
  north-indicator style, graticule style — is spelled `kind`. `style` is the global HTML
  attribute the runtime writes placement into, so a discriminator living there would be
  erased on the first render.
- **One package, zero cost to maps.** The cartograph is a separate build entry; the core map
  bundle does not grow, and a cartograph whose frames are all static never loads the map
  runtime at all (CI-enforced by `dev/assert-bundle-cdn-safe.mjs`).
- **Themes are CSS.** `theme=` selects a set of `--om-carto-*` custom properties (`default`,
  `dark`, `sepia`, `blueprint`, `minimal`); a user theme is a `<style>` block overriding the
  same properties. Furniture reads its **computed** colour, so an exported PNG matches the
  screen without a second theme table.
- **Overrides are attributes.** The page takes `bg`, `color` and `font`; a legend takes `bg`,
  `color`, `stroke`, `font-size` (pt) and `padding` (mm); the scale bar, north indicator and
  graticule take `color`; text and shapes have always had theirs. Each writes the same
  `--om-carto-*` property the theme sets, scoped to that element, so the override reaches the
  SVG it draws, its computed style and the export alike. Nothing else is styleable: an
  attribute outside these lists is a validator warning, not a quiet no-op.

## Elements

The authoritative attribute lists (with editor IntelliSense) are generated from
`src/cartograph/schema.ts` into `onlymapjs.html-data.json`.

| Element | Purpose | Status |
|---|---|---|
| `<om-cartograph>` | Page root: `cartograph-id`, `format="cartograph/2"`, `size` (A5–A0/Letter/Legal) or `width`/`height` (mm), `orientation`, `theme` plus its per-page overrides `bg`, `color`, `font`, `title`, `attribution`; print controls `bleed`, `crop-marks`, `safe-zone`, `dpi`, `flatten`, `color-profile`; `cvd`; `allow-url-actions` | implemented |
| `<om-frame>` | A placed map. `mode="static"`: a georeferenced `<img>` child placed by `crs` + `corners`. `mode="live"` (the default): mounts `<om-map>` from `src=`, an `<om-source>` child or an inline child with the frame's own `center/zoom/bearing/pitch`; `overview-of` draws another frame's footprint; `attribution` (static frames) carries the basemap's provider credit as text | implemented |
| `<om-source>` | One place a frame's picture may come from — `src` (a map document `.html`, or a capture image), plus `corners`/`crs`/`crs-def` and `attribution` for a capture. A frame tries its sources in document order and shows the first that renders | implemented |
| `<om-text>` | Text block — `kind` (title/text/attribution), `font-size` (pt), `weight`, `align`, `font`, `color`, `bg`; body may use `{{tokens}}` | implemented |
| `<om-scalebar>` | Scale bar — `for`, `units` (metric/imperial/nautical), `segments`, `segment-length`, `kind` (single/double/line/ticks), `color` | implemented |
| `<om-north>` | North indicator — `for`, `kind` (arrow/rose), `color`. Direction is derived from the frame's georeference | implemented |
| `<om-shape>` | `kind` (rect/ellipse/line/arrow), `fill`, `fill-opacity`, `stroke`, `stroke-width`, `radius` | implemented |
| `<om-image>` | Logo or photo — `src`, `fit` (contain/cover/fill) | implemented |
| `<om-legend>` / `<om-legend-row>` | Derived legend — `for`, `title`, `columns`, `derived`, and the panel's `bg`, `color`, `stroke`, `font-size` (pt), `padding` (mm); rows computed from the frame's layers, never stored. Children are overrides (`layer`, `match`, `label`, `hide`, `order`, `color`, `shape`), or literal rows when `derived="false"` | implemented |
| `<om-graticule>` | Coordinate grid — `for`, `crs`, `interval`/`-x`/`-y`, `kind` (solid/cross/markers), `labels`, `format` (`dms`), `color`. Geographic by default; a projected `crs` draws that projection's grid | implemented |
| `<om-atlas>` | One page per feature — `for`, `layer`, `filter`, `sort`, `filename`, `page-name`. Frames follow with `atlas-fit="feature"` + `atlas-margin` (a FRACTION of the feature's extent, default 0.15 — not millimetres; the validator warns above 2, and when the margin is set without `atlas-fit`) | implemented |

## Georeferencing

Both frame modes expose one interface, so no piece of furniture needs to know which kind of
frame it is attached to:

```ts
interface FrameGeoref {
  crs: string;
  corners: [LngLat, LngLat, LngLat, LngLat];  // tl, tr, br, bl — always lon/lat
  widthMm: number; heightMm: number;
  degenerate: boolean;
  project(lngLat): { xMm, yMm } | null;
  unproject(xMm, yMm): LngLat | null;
  groundMetersPerMm(): number;
}
```

**The homography is fitted in the frame's CRS plane, never in raw lon/lat.** A map image is
a projective transform of its own projection plane; it is *not* a projective transform of
longitude/latitude, because Mercator's `y = R·ln(tan(π/4+φ/2))` is nonlinear in latitude. A
fit in degrees reproduces the four corners exactly and misplaces everything between them —
on a frame spanning 40° of latitude, the centre lands ~11 mm out on an A4 page. So:

```
project(lngLat) = H · crsForward(lngLat)
```

`crsForward` is closed-form for EPSG:3857 (spherical Mercator) and EPSG:4326 (plate carrée,
where the forward *is* identity — which is why a naive lon/lat fit happens to be correct for
equirectangular rasters and wrong for everything else). Any other projected CRS resolves
through the core's lazy proj4; `crs-def="+proj=…"` covers CRSs the library does not bundle.

`corners` are authored in lon/lat in tl, tr, br, bl order, so a producer never needs proj4
to place a frame. Longitudes are unwrapped around the first corner, so an
antimeridian-crossing frame fits a continuous plane. A collinear or coincident quad is
`degenerate`: furniture refuses to draw rather than drawing something wrong, and the
validator raises an error.

## Live frames

A live frame mounts the real map runtime with the FRAME's own camera:

```html
<om-frame id="main" x="10" y="24" w="150" h="150"
          center="[103.81, 1.31]" zoom="14" bearing="0" pitch="0"
          src="../maps/map-abc.html"></om-frame>

<!-- A second frame on the same map, wider, drawing the first one's footprint. -->
<om-frame id="locator" x="165" y="24" w="35" h="28"
          center="[103.81, 1.31]" zoom="9" src="../maps/map-abc.html"
          overview-of="main" overview-stroke="#e63946"></om-frame>
```

- **The frame's camera wins.** The referenced document's own `center`/`zoom` are ignored,
  which is what lets the same map appear twice on one page at different extents.
- **Corners come from the camera**, through the same `WebMercatorViewport` the renderer
  uses, so the furniture agrees with the pixels. A view pitched past roughly 60° cannot be
  georeferenced as a quad — its top edge reaches the horizon — and the frame reports itself
  `degenerate` rather than inventing coordinates.
- **`src=` documents are adopted, not injected.** The fetched subtree is rebuilt element by
  element: `<script>` blocks are dropped except the inert `application/json` ones that carry
  inline layer data, and `on*` handler attributes never survive. An inline `<om-map>` child
  is *not* sanitized — the author already owns that document. Cross-origin `src=` needs CORS.
- **The frame's keyline is an inset shadow, not a border**, so `w`/`h` is exactly the mapped
  extent. (A border would shrink the content box and put a silent ~0.3% error into
  everything derived from the georeference.)
- Frames expose `ready` (settling on success *or* failure) and fire `om-frame-ready` /
  `om-frame-error`; a failed frame shows a visible inline placeholder rather than an empty
  box, which on a printed page is indistinguishable from a design choice.

## Ordered sources

`src=` names one place the picture comes from and assumes it works. That holds in the app
that wrote the sheet and essentially nowhere else: a relative path into a host's storage
and a host-local protocol for the layer data are both app-local, so the same file opened
elsewhere mounts a map with zero drawable layers and *reports success*. The frame looks
like a blank box surrounded by correct furniture.

A frame can therefore declare several sources and show the first that **renders**:

```html
<om-frame id="main" x="15" y="41" w="255" h="155" center="[-96, 38]" zoom="3.25">
  <om-source src="../maps/map-abc.html"></om-source>
  <om-source src="captures/main@2x.png"
             corners="[[-126,50],[-66,50],[-66,23],[-126,23]]" crs="EPSG:5070"></om-source>
</om-frame>
```

- **`src=` on the frame is shorthand** for the first `<om-source src=>`, so every existing
  document keeps working and the common case stays one line. Writing both is fine: the
  frame's `src=` is tried first, then each `<om-source>` in document order. An inline
  `<om-map>` child always outranks both — the author put the map *in* the frame.
- **One attribute, `src`, for both kinds.** The kind is read from the extension (`.html`
  is a map document; `.png`/`.jpg`/`.jpeg`/`.webp`/`.avif`/`.gif`/`.svg` is a capture).
  An unrecognised extension is a validation error naming both, never a silent guess.
- **"Rendered" means one drawable thing**, checked after the map settles: a basemap, or
  rows on any layer, or a tile template. Deliberately not "every layer loaded" — a sheet
  whose fifth layer 404s is degraded, not failed, and swapping it for a stale capture
  would be worse than showing it.
- **A capture carries its own `corners` (and `crs`)**, because when the capture is what
  gets shown the live map did not load and its projection is unknowable. The corners are
  required on a capture source and are what furniture is placed against.
- **The frame says which source it settled on** — `data-om-carto-source="<index>"` plus an
  `om-frame-source` event (`{ id, index, kind, src }`). A capture shown silently is its own
  trap: an editor should be able to report "showing a capture". `om-frame-view` fires too,
  so the graticule, scale bar and north arrow re-place against the new georeference.
- A source that fails by drawing nothing costs a full settle before the next is tried (up
  to the existing 20 s timeout). That is paid once, on a stored file; in the app the first
  source succeeds and the mechanism costs nothing.

**A stored sheet is renderable in place, not portable.** Capture paths are relative, so
moving the file alone breaks them exactly as it already breaks a relative `src=`. Export is
what produces a file that survives being sent to someone — it inlines the map and embeds
the rasters.

### Export and print resolution

`renderCartograph()` and `print()` capture each live frame through the core's
`snapshot({ scale })` — a genuine re-render at the target resolution, not an upscaled
screenshot. `scale` is absolute captured pixels per CSS pixel (300 dpi is `300/96`), so an
export is identical whatever screen composed it. The renderer is restored to display
resolution before the call resolves.

Printing goes through `cartographEl.print({ dpi })` (or `?print=1`), which swaps each live
canvas for a print-resolution `<img>` first and restores it on `afterprint`. This is
necessary, not decorative: a WebGL canvas prints blank or at screen resolution, because its
drawing buffer is not preserved and the print rasterizer never re-renders it. An unassisted
Ctrl+P therefore cannot produce a high-DPI page — the print dialog opens synchronously and
captures are asynchronous.

## The derived legend

`<om-legend for="main">` computes its rows from the frame's map at render time and never
stores them, so the legend cannot drift out of agreement with the map it describes.

Rows come from the mounted map's own IR (`getLayers()` → `meta.legend`, `meta.label`,
`meta.color`) — the same values the core's legend widget reads, so both legends describing
one map say the same thing. That is also why rows are NOT re-derived from the authored
colour attributes: `classify=` computes its class breaks from the *data*, and rasters
resolve their domain at load, so a static re-read would silently disagree for exactly the
layers whose symbology was computed rather than authored.

Swatch geometry carries meaning and follows the layer type: an area chip for polygons, a
bar for lines, a dot for points, a gradient for rasters. `<om-legend-row>` children are
overrides:

```html
<om-legend for="main" title="Legend" x="266" y="70" w="50" h="80">
  <om-legend-row layer="parcels" label="Zoning"></om-legend-row>
  <om-legend-row layer="parcels" match="residential" label="Housing"></om-legend-row>
  <om-legend-row layer="basemap-labels" hide></om-legend-row>
</om-legend>
```

`match=` targets one category or class entry, keyed on its **original** label — so
relabelling an entry does not break the reference to it. Categories beyond 12 collapse into
a "+N more" row. A static frame has no layers to derive from: there the producer writes
literal rows and sets `derived="false"` (the validator warns if a derived legend points at
a static frame).

## Graticules

`<om-graticule for="main">` draws a coordinate grid. With no `crs` it draws meridians and
parallels at whole degrees; give it a projected `crs` and it draws that projection's grid —
a UTM sheet's kilometre squares — resolving proj4 lazily, so a page that only wants degrees
never loads it. `interval` is in the grid's own units (degrees or metres), and an omitted
interval is chosen automatically on a 1-2-5 series.

Lines are **densified**, not drawn corner to corner: a straight line in one coordinate
system is a curve in another, and a two-point meridian would visibly bow away from the truth
on a wide or rotated frame. `kind` selects solid lines, crosses at the intersections, or
edge markers; `labels` places them outside (the default), inside, or not at all; and
`format="dms"` prints degrees-minutes-seconds.

## Colour-vision simulation

`cvd="deuteranopia"` (or `?cvd=`, boot-only) renders the whole page as a reader with that
condition sees it — a review aid for the moment before printing, when the palette can still
change.

`lintLegendColours(entries)` answers the question that matters: would any two legend entries
become indistinguishable? It simulates each of the four conditions and reports pairs whose
CIEDE2000 distance falls below 10, naming the worst condition. Pairs already too close for
normal vision are skipped — that is a different palette bug, and reporting it here would
send the author looking in the wrong place. The validator runs this over literal legend rows
automatically.

The matrices are Viénot, Brettel & Mollon (1999) applied in **linear** RGB. That combination
is load-bearing: the widely-copied matrices that operate on sRGB directly are invertible, so
no two colours ever map to the same output and a lint built on them can never report a
collapse at all.

## Atlas — one page per feature

The labour multiplier the format exists for: one sheet per parcel, per corridor segment,
per site, from a single authored page.

```html
<om-frame id="main" x="8" y="20" w="132" h="120"
          center="[103.81, 1.31]" zoom="13"
          atlas-fit="feature" atlas-margin="0.25"> … </om-frame>

<om-atlas for="main" layer="parcels" sort="lot" filter="$area > 500"
          filename="lot-{{atlas.lot}}-{{atlas.name}}" page-name="{{atlas.name}}"></om-atlas>
```

Seeking a page refits every frame with `atlas-fit="feature"` to that feature's bounds (padded
by `atlas-margin`), re-resolves `{{atlas.<field>}}` tokens, re-derives every scale bar — the
scale genuinely changes per page, so a bar sized for one sheet would lie on the next — and
fires `om-atlas-page`. The page element exposes `cartographEl.atlas` with `count`, `index`,
`current`, `seek(i)`, `next()`, `filenames()` and `pageName(i)`.

### Turning the pages

A reader can page an atlas anywhere the runtime runs — a plain browser, an embedding
app's preview, an exported standalone file — not only where a host has built controls:

- **Keyboard.** `←`/`→`, `PageUp`/`PageDown`, `Home`, `End`, whenever focus is not in a
  form field.
- **An on-sheet pager**, `‹ 3 / 49 · Alabama ›`, drawn at the sheet's foot when an atlas
  has pages. It is **screen-only**: never printed (`@media print`), never in a PNG or
  JPEG (the exporter skips anything marked `data-om-carto-screen-only`), and stripped by
  a host before the document is saved. `pager="none"` on `<om-atlas>` removes it, for a
  host that draws its own.
- **A host protocol**, for an app that shows the sheet in a cross-origin iframe and so
  cannot reach `seek()` itself. On every page change the runtime posts to its parent
  window `{ source: "onlymap-cartograph", type: "atlas-page", index, count, name }`, and
  it accepts `{ source: "onlymap-cartograph-host", type: "atlas-seek", index }` back. The
  index is 0-based, like `seek(i)`. Any window can post the seek; the worst it can do is
  turn a page.

Three rules make an unattended N-page export trustworthy:

- **The map's own filtering applies.** A layer's declarative `filter`/`categoryFilter` hide
  features from the map, so paging over the raw rows would print sheets for features the map
  is not drawing. `filter=` on the atlas is an additional predicate in the **core expression
  language** — the same syntax `om-layer` filters use.
- **Pages are snapshotted when iteration starts**, so a streaming or polling layer cannot
  change the page count halfway through an export.
- **A layer with no local rows cannot drive an atlas.** Tiled and asset-backed layers keep
  their features on a server; that is a validation error, not an empty run.

`sort="lot"` / `"-lot"` (comma-separated for several keys) orders the pages, with features
missing the key last in **both** directions. `filename=` is a token pattern, sanitized for
the filesystem, and duplicates are suffixed so two features with the same name cannot
silently overwrite each other.

### Exporting an atlas

```ts
const { blob, filenames, pages } = await renderCartographAtlas(page, { dpi: 300 });
// blob is ONE zip; pass { page: 2 } for a single sheet (the ?page= host contract).
```

Pages render **sequentially through the one live map** — seeking moves the existing frames
rather than cloning the page. Cloning would mount a WebGL context per page, and browsers cap
live contexts at roughly 8–16, so an atlas of any real size would quietly start emitting
blank sheets. The result is a single ZIP because browsers block or prompt on a loop of N
downloads; entries are stored uncompressed, since PNGs are already compressed and a
compression library has no business in a bundle this size.

## Programmatic surface

```ts
import {
  renderCartograph, renderCartographAtlas,
  validateCartograph, validateCartographString,
  createFrameGeoref, buildScalebar, lintLegendColours, applyUrlActions,
} from "@nika-js/onlymap/cartograph";

// Export at print resolution. Static-only pages need no map runtime.
const { blob, widthPx, heightPx, dpi, warnings } = await renderCartograph(page, { dpi: 300 });

// Validate — the core's ValidationResult shape, so a host folds cartograph
// diagnostics into agent tool results with the code it already has for maps.
const { valid, errors, warnings: warns } = validateCartographString(html);
```

`renderCartograph` clamps to the browser's canvas budget rather than failing silently, and
reports the resolution it actually delivered in `dpi` plus a message in `warnings`. Rendering
the same static page twice produces byte-identical output on the same browser build
(cross-browser identity is not claimed — canvas PNG encoding is unspecified).

**Validation** is synchronous and headless (it needs a DOM implementation for `DOMParser`
in node — happy-dom or jsdom, exactly like the core's `validateManifestString`). Inline
`<om-map>` manifests are deliberately **not** deep-validated there, because delegating would
load the whole map runtime just to check a document. Hosts that already have the core loaded
use `await validateCartographDeep(root)`, which adds the inline manifests' own entries
prefixed with their frame (`om-frame#main > om-layer#roads: …`).

## React

`@nika-js/onlymap/react/cartograph` builds the same sheet from React maps (do not
render the `om-*` elements from JSX yourself). Each component
renders the element of the same name, with its attributes as camelCase props (`overviewOf`,
`atlasFit`, `fontSize`, `cropMarks` …). A live frame takes an `<OmMap>` child in place of
an inline `<om-map>`, so the layers come from your components and your state:

```tsx
import { OmMap, OmLayer } from "@nika-js/onlymap/react";
import { OmCartograph, OmFrame, OmText, OmLegend, OmScalebar, OmAtlas } from "@nika-js/onlymap/react/cartograph";

<OmCartograph ref={sheet} size="A5" theme="minimal" title="Parcel {{atlas.name}}">
  <OmText kind="title" x={8} y={6} w={130} h={10}>{"{{title}}"}</OmText>
  <OmFrame id="main" x={8} y={20} w={132} h={120} center={[103.81, 1.31]} zoom={13} atlasFit="feature">
    <OmMap basemap="none">
      <OmLayer id="parcels" type="GeoJsonLayer" label="Parcels" color="#eba941" data={parcels} />
    </OmMap>
  </OmFrame>
  <OmAtlas for="main" layer="parcels" sort="lot" filename="lot-{{atlas.lot}}" onPage={(p) => setPage(p)} />
  <OmLegend for="main" x={8} y={144} w={60} h={20} />
  <OmScalebar for="main" x={80} y={144} w={60} h={8} />
</OmCartograph>

await sheet.current.export({ dpi: 300 });  // renderCartograph(), after every frame is ready
await sheet.current.exportAtlas({ dpi: 300 });  // renderCartographAtlas(): one ZIP
```

- **One engine.** The frame drives the React map through its `MapController`
  (`OmFrameElement.attachController(controller, element)`, which any host holding a
  controller can call): the frame's camera, its millimetre box, the print-resolution
  capture and the derived legend all work as they do for an inline `<om-map>`. The same
  layers give the same legend rows, scale, tokens and exported pixels; the e2e suite
  compares a React sheet against its HTML twin pixel for pixel.
- **The legend follows state.** A layer your state adds, removes or restyles re-derives
  the legend and the credit line. An `<om-map>` has no such event: its layers change through
  the document, which re-renders the sheet anyway.
- **Refs.** `<OmCartograph>`'s ref is a handle: `ready()`, `export(options)`,
  `exportAtlas(options)`, `print({ dpi })`, `validate()`, `frame(id)`, `atlas`, and
  `element` (the `<om-cartograph>`). The furniture's refs are the elements themselves, so
  `<OmFrame>`'s ref has `georef`, `ready`, `captureAt(scale)` and `snapshot({ format })`.
  `snapshot` is new on `<om-frame>` and works for both front-ends: the frame's map at its
  camera, through the core's serializer (`format: "svg"` for vector linework).
- **A frame waits for its map.** `<OmFrame>` marks itself `data-om-carto-controller`
  until its `<OmMap>` has mounted, so `ready` does not settle on "no source" first, and the
  validator accepts the frame without a `src=`.
- Static frames, `<OmSource>` fallbacks, locator insets (`overviewOf`), graticules, shapes,
  images, CVD, bleed and crop marks are props like any other.
- The entry is separate from `@nika-js/onlymap/react`, so a React map that never prints
  does not load the cartograph. React, the adapter, the cartograph entry and the core are
  external to it (one copy of each, shared with your app; CI-enforced by
  `dev/assert-bundle-cdn-safe.mjs`).

## Tokens

Resolved at render time, in order: atlas feature → frame → page.

| Token | Resolves to |
|---|---|
| `{{title}}` `{{attribution}}` `{{notes}}` | the matching `<om-cartograph>` attribute |
| `{{date}}` | today, ISO (`2026-09-08`) |
| `{{frame.<id>.scale}}` | that frame's representative-fraction denominator, e.g. `25 000` |
| `{{frame.<id>.crs}}` | that frame's CRS |
| `{{scale}}` `{{crs}}` | the sole frame's values — ambiguous (and warned) when the page has more than one frame |
| `{{atlas.<field>}}` | the current atlas feature's field, plus `{{atlas.index}}` and `{{atlas.count}}` |

Substitution is **text-node only**: a token value containing markup lands as text, never as
live DOM. Unknown tokens render literally and are reported by the validator.

## Host triggers (URL actions)

For hosts with no embedded browser (the QGIS plugin), the query string is the automation
surface. They are **opt-in**: a cartograph acts on them only when its root carries
`allow-url-actions`, so hosting a cartograph file does not expose drive-by print or download.

| Parameter | Effect |
|---|---|
| `?export=png&dpi=N` | waits for frames + fonts, renders, downloads. The fully automatable path. `format` may also be `jpeg`. |
| `?export=png&page=N` | one sheet of an atlas, **numbered from 1** like `{{atlas.index}}` and the page filenames. Errors on a page the atlas does not have, or on a cartograph with no `<om-atlas>` — a plugin driving a run sheet by sheet must not receive sheet 1 five times. |
| `?print=1` | waits, then opens the print dialog. Human-in-the-loop by nature — no host can drive a print dialog to a saved PDF unattended. |
| `?cvd=<type>` | boot-only colour-vision simulation; never persisted by an editor. |

All of them are ignored when the embedding page sets `data-om-host="editor"` on `<html>`.

## Printing

`<om-cartograph>` injects `@page { size: <w>mm <h>mm; margin: 0 }` from its own page box
(plus `bleed`, when set). **Chromium honors `@page size`, so print-to-PDF is true physical
size.** Firefox and Safari do not support the `size` descriptor and print to the selected
paper with scaling — a documented limitation, not a bug to work around. Furniture is SVG and
text in the DOM, so PDF text stays selectable text.

## Print-shop attributes

| Attribute | Effect |
|---|---|
| `bleed="3"` | Grows the printed sheet 3mm on every side. The page box stays the TRIM size, so a placed element's `x`/`y` are still measured from the trim corner; content is simply allowed to spill into the bleed, which is the point of it. |
| `crop-marks` | Trim marks at the four corners, drawn **in the bleed** — so it needs `bleed` to have anywhere to go (the validator says so). |
| `safe-zone="8"` | An on-screen guide showing where content risks being trimmed. **Never printed and never exported** — a guide on the deliverable is worse than no guide. |
| `flatten` | Print one raster instead of a page of text, SVG and images. Loses selectable text, so it is opt-in — but some print RIPs mishandle SVG or CSS filters, and a flattened sheet that prints correctly beats a vector one that does not. |
| `color-profile` | Informational tag only. The runtime never converts colour. |

## No-JS fallback

A static-only cartograph reads correctly with JavaScript disabled — iOS QuickLook, mail and
chat previews, file managers. `om-cartograph:not(:defined)` renders the page-shaped block;
static frames' `<img>` children, text and shapes show at the producer-written inline mm
positions; live-frame internals stay hidden. This mirrors `src/fallback.css`, including the
`@media (scripting:)` branches that stop a banner flashing during a slow load.

## Licensing and telemetry

On the free plan every cartograph carries a small foot credit — "Built with
OnlyMap by NIKA · free for non-commercial use" — injected at the page's
bottom-left. It is part of the free license's attribution condition, so it is
included in print and PNG export.

**One credit per sheet, not per frame.** A map mounted inside an `<om-frame>`
does not carry the corner badge a standalone map does: the sheet is the
published artefact and credits the whole page once. Otherwise a plate with a
main map and two locator insets would credit itself three times, and since the
badge has a minimum size while a frame does not, on a small inset the badge
came out larger than the frame holding it.

Two ways the sheet's credit lifts:

- **Author your own credit.** Any `<om-text>` whose text mentions OnlyMap
  (e.g. `rendered with @nika-js/onlymap/cartograph` in an attribution line)
  satisfies the condition and suppresses the injected one — style it however
  the sheet needs.
- **A paid plan.** When a live frame's map runtime verifies a paid key, the
  credit is removed (a static-only page loads no runtime, so the credit
  stays; the map inside a live frame is what carries `license-key`).

Removal is a permission, not a requirement. `<om-cartograph keep-badge>`
keeps the credit on a paid sheet, rendering it as "Built with OnlyMap by
NIKA" — without the free-tier sentence, which would not describe that
deployment. The attribute is read from the page element itself, so a
static-only sheet honours it with no runtime loaded, and the canvas
exporter prints whatever the element says, so a PNG can never disagree
with the screen.

## Basemap attribution

Tile providers such as OpenStreetMap and CARTO require credit wherever their
maps appear. On a standalone map that is MapLibre's attribution control in the
corner. On a sheet it moves off the maps and onto the page, the same way the
badge does: a map inside an `<om-frame>` draws no attribution control, and the
sheet prints every frame's providers **once**, at the page's bottom-right (the
credit has bottom-left). A plate with three frames on the same basemap credits
OpenStreetMap once, and no inset loses a corner of its map to a credit.

- **Static frames keep their credit.** `freeze()` records the providers in the
  frame's `attribution` attribute — `attribution="© OpenStreetMap contributors · © CARTO"`
  — so a frozen or exported sheet credits its tiles with no runtime loaded.
  Write the attribute yourself for a placed raster whose tiles need credit.
- **So do fallback captures.** A capture `<om-source>` takes the same
  `attribution`, and the sheet prints it while that capture is what the frame
  shows. A capture is only shown when the live map did not load, so it cannot
  be asked — record the credit when the capture is taken, as you record its
  `corners`. The live map's own credit applies only while the map is showing.
- **Credit them yourself, and the line steps aside.** A provider already named
  in any `<om-text>` (case, `©` and `(c)` ignored) is left out of the page's
  line; when every provider is covered, the line disappears.
- **Print and export match the screen.** The line is drawn by the canvas
  exporter from the element's own text, like the credit.

From a script, `mapEl.attributions()` returns a map's providers as plain text,
and the bubbling `om-attributions-changed` event fires when a basemap style
loads (and when a frame freezes) — what the page listens to.

Telemetry: a live frame's map beacon includes `cartograph` in its feature
census — same endpoint, nothing new sent. Static-only pages load no runtime
and send nothing.

## Non-goals

Multi-page non-atlas documents (`om-page` is reserved-inert); automatic label placement
**on the GPU path** — the vector exporter runs its own deterministic CPU pass, and that
is where candidate positions and leader lines will land.

Two entries left this list in 0.10.0. **SVG export** shipped as
`snapshot({ format: "svg" })`, and a frame freezes to inline vector with
`freeze({ format: "svg" })`. **Projections other than Web Mercator on live frames**
shipped as `crs` on the frame's own `<om-map>` — the frame takes its projection from the
map it mounts, and its georeference is then an exact affine fit rather than a homography.
See [cartography.md](cartography.md).
