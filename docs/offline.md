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

A `COGLayer` decodes its tiles in workers made from `blob:` URLs, so a page with a Content Security Policy needs `worker-src blob:`. The decoders use WebAssembly, which needs `script-src 'wasm-unsafe-eval'`. LERC-compressed files also read their decoder from a `data:` URL inside the worker, which needs `connect-src data:`. Without it, LERC tiles fail and the layer reports it; other compressions still decode. A worker whose LERC decoder failed to load does not try again until the page reloads. These rules come from what the code requests; a page with a strict policy has not been tested.

## Not verified

3D Tiles that use Draco or KTX2 compression decode with helper files; whether
those load without a public CDN has not been checked.
