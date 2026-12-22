# Restricted and offline networks

A map makes only the requests its page asks for, plus the few below that the
library makes on its own. Each has a switch. With all of them set, a page
served from your own network sends nothing outside it.

## The library's own requests

| Request | When it happens | How to stop it |
|---|---|---|
| Usage telemetry and library-error reports, to `om-api.nika.eco` | Once per map when it becomes ready; on a library error | `OmMap.configureTelemetry({ disabled: true })`, or `telemetry="off"` on one `<om-map>` ([telemetry.md](telemetry.md)) |
| A CRS definition, from `epsg.io` | Data or a raster names an EPSG code that is not bundled or registered | `OmMap.configureCrs({ online: false })` |
| Vega, Vega-Lite and vega-embed, from `cdn.jsdelivr.net` | The first `vega-lite` or `dynamic-chart` widget draws | Load your own copy of vega-embed before the map, so `window.vegaEmbed` exists; the library then loads nothing |
| The web-ifc WebAssembly file, from `unpkg.com` | A `BIMLayer` or `loadIfc` opens an `.ifc` | `OmMap.configureIfc({ wasmPath: "/your/path/" })` |

A license key is checked in the browser. No request is made for it.

```js
import { OmMap } from "@nika-js/onlymap";

OmMap.configureTelemetry({ disabled: true });
OmMap.configureCrs({ online: false });
```

## Coordinate systems without the lookup

With `online: false`, a CRS comes from what is already on the page:

- **Bundled:** every WGS 84, ETRS89, NAD83 and GDA94/GDA2020 UTM zone, and the common national grids (British National Grid, SVY21, RD New, LV95, Lambert-93, NZTM and others).
- **Registered by you:** `OmMap.registerCrs("EPSG:3168", "+proj=omerc …")` teaches the library any other code. A registered definition is always used first.

This covers data files, a projected map (`crs` on `<om-map>`) and, since
0.16.3, the CRS a `COGLayer` or `ZarrLayer` file names. A code that is neither
bundled nor registered is an error that names `registerCrs`; it is never a
request.

## What the page itself names

Everything else is fetched from the address the page gives:

- **Library files.** Serve the package's `dist/` files from your own server instead of a public CDN.
- **Basemaps.** The named presets (`positron`, `osm`, …) load tiles from public hosts. Use `basemap="none"`, or register a style served from your network with `OmMap.registerBasemap` ([basemaps.md](basemaps.md)).
- **Terrain and relief.** The named sources (`terrain="mapterhorn"`, `src="terrarium"`) are public tile services. Point them at your own tiles instead.
- **Data, rasters, 3D tiles, images.** `data`, `src` and `tileset` URLs are requested as written.
- **Routing.** A `Route` layer given `origin` and `destination` asks its routing provider. Give it `geometry` instead, or register a provider on your network.

## Private servers

`OmMap.configureData({ headers, credentials, fetch })` sends a login with data
files, `COGLayer` range requests and `ZarrLayer` store requests
([live-data.md](live-data.md)). A request that carries a login does not follow
a redirect.

## Content Security Policy

### Styles

The library's own UI does not need `'unsafe-inline'` in `style-src`, and it sets no `style` attribute. That covers the built-in widgets, the basemap picker, the drawing and measuring tools, dialogs and the pin text box, the swipe divider, drag handles, overlays, the snap tip, the validation panel and the print layout's `@page` rule, on both front-ends.

```
Content-Security-Policy: style-src 'self'; style-src-attr 'none'
```

Under that policy a map and its widgets are styled exactly as on the same page with no policy, in HTML (`<om-map>`) and in React (`<OmMap>`). A browser test in the library's own suite loads both against the built package and compares every element.

How: every stylesheet the library needs is constructed in script and adopted (`adoptedStyleSheets`), and every inline style is written through the CSS object model (`el.style`). A style policy refuses neither. Link `onlymapjs.css` as a file from an origin your `style-src` allows.

**A nonce.** A browser without constructable stylesheets (Safari before 16.4, Firefox before 101) gets `<style>` elements instead, and a policy accepts those only with your nonce. Pass it once, before the map is created:

```js
import { OmMap } from "@nika-js/onlymap";
OmMap.configureCsp({ nonce });        // HTML and plain JavaScript
```

```tsx
import { configureCsp } from "@nika-js/onlymap/react";
configureCsp({ nonce });               // React: in client code, before the first <OmMap> renders
```

If you pass none, the library uses the nonce it finds on the page: on a `<style>` or stylesheet `<link>`, then on `<meta property="csp-nonce" nonce="…">`, then on a `<script>`. A nonce passed after the map exists still reaches the `<style>` elements already created. In a browser with constructable stylesheets the nonce is never used. One call covers every bundle of the package on the page.

**React rendered on the server (Next.js).** `<OmMap>` sends no inline styles of its own, so server rendering causes no style reports. The map, widgets, toolbars and overlays mount inside the outer box during hydration. Size the box with `className` and a stylesheet. If you pass a `style` prop, React keeps it in the HTML for sizing before hydration. A strict policy can refuse and report that attribute, and the map restores your style when it hydrates.

**Your own content is yours.** The library does not rewrite or strip it, and your policy applies to it as to the rest of your page:

- A `style="…"` attribute on `<om-map>` is refused by `style-src-attr 'none'`. Size the map from a stylesheet (`om-map { height: 100vh }`).
- The content of an `<om-overlay>` and of a custom `<om-widget>` lives in a shadow root, which the page's stylesheets do not reach. A `style` attribute or a `<style>` block in that markup is refused like any other. Put a `<link rel="stylesheet" href="…">` inside the content instead: it loads under `style-src 'self'`.
- In React, the children of `<OmOverlay>` and `<OmWidget>` are ordinary elements of your page: class names from your stylesheets apply, and `style={{…}}` is applied by React through the CSS object model.

### Scripts

A second test runs both fixtures under a policy that names everything and allows neither `'unsafe-eval'` nor `'unsafe-inline'`:

```
default-src 'none'; script-src 'self' 'nonce-…' 'wasm-unsafe-eval'; style-src 'self'; style-src-attr 'none';
img-src 'self' data: blob:; connect-src 'self'; worker-src blob:
```

- **Function accessors need nothing more.** A React map whose accessors are functions (`getFillColor={d => …}`), with widgets, the drawing and measuring toolbars, a pin, a handle and an overlay, on a basemap given as a style object, with `telemetry="off"`, runs under it with nothing refused.
- **Accessor expressions work without `'unsafe-eval'`.** Only pages that block code generation need the fallback. It gives the same results for HTML expression attributes (`get-fill-color="scale($mag, …)"`), React expression props and built-in expressions such as cluster labels. Function accessors in React and `MapController` run at full speed. Constants such as `get-radius="6"` and `[230, 57, 70]` cost nothing extra.
- **What it costs.** In Node 22 on Apple silicon (200,000 rows, best of seven), the fallback took 4 ns per row for `$mag`, 5 ns for `[$lng, $lat]` on rows and 6 ns on columns, 10 ns for a colour rule using `d.props?.depth`, 94 ns for a text template and about 180 ns for a sequential colour scale. The scale took about 180 ns with code generation too. At 6 ns per row a million positions take about 6 ms of accessor work. This is paid when the layer builds attributes, not on every frame. These are sample timings for one accessor, excluding compilation and rendering. Browser, data and hardware affect them.
- **One refusal is reported, unless you say so first.** The browser cannot be asked whether it would allow `new Function`; the library finds out by trying once, and the browser reports that one refusal (the console, a `securitypolicyviolation` event, your `report-uri`). It is not tried again on that page. To have none reported, tell the library before the first map: `OmMap.configureCsp({ unsafeEval: false })` (React: `configureCsp({ unsafeEval: false })`).
- **What does need `'unsafe-eval'`:** a `<script type="om/widget">` block and a `<script type="om/accessors" js>` block are your own JavaScript, compiled at run time; without it they do not run. Vega charts (`vega-lite`, `dynamic-chart`) need it too.
- **`'wasm-unsafe-eval'`.** Without it the browser reports one refused WebAssembly compile when the library loads: a bundled 64-bit integer helper tries WebAssembly once and carries on in JavaScript. A map of vector layers uses WebAssembly for nothing else; the raster decoders below need it.
- **`worker-src blob:`** is for the basemap renderer's worker, and for the raster decoders below.
- **`connect-src`** must name where your data, tiles and basemap styles come from. The usage beacon goes to `https://om-api.nika.eco`; allow it, or turn it off (`telemetry="off"`, `OmMap.configureTelemetry({ disabled: true })`).

A `COGLayer` decodes its tiles in workers made from `blob:` URLs, so a page with a Content Security Policy needs `worker-src blob:`. The decoders use WebAssembly, which needs `script-src 'wasm-unsafe-eval'`. LERC-compressed files also read their decoder from a `data:` URL inside the worker, which needs `connect-src data:`. Without it, LERC tiles fail and the layer reports it; other compressions still decode. A worker whose LERC decoder failed to load does not try again until the page reloads. The raster rules in this paragraph come from what the code requests; rasters have not been tested under a policy.

Not covered by the tests above: the `vega-lite` and `dynamic-chart` widgets (they load Vega from a CDN, which compiles its own code and adds its own `<style>` element) and the IFC widgets.

## Not verified

3D Tiles that use Draco or KTX2 compression decode with helper files; whether
those load without a public CDN has not been checked.
