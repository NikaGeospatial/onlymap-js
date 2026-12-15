# Local STAC catalogs — design

> **Status: IMPLEMENTED** (2026-12-13, on `feature/stac`, unreleased). Built
> the day Adam said go. See "As built" at the end for what differs from the
> text below. Adam accepted S1 and S3–S6 as recommended. The design was then
> checked against what other map libraries do, by two reviewers working
> independently (Claude, and codex-sol: gpt-6.2-sol on Codex), who then agreed
> a joint position. That review changed S2 and tightened the others; Adam
> re-decided S2 the same day (load more on request, no background index). S7
> waits on band math release 2.
>
> Grounded against the `feature/stac` tree (branched from
> `feature/raster-algebra` at 685e0bb, which carries band math release 1).
> Experiments ran against the published 0.15.0 build from unpkg, which has the
> same raster stack (`@developmentseed/*` 0.10.0) as this branch.
>
> Driven by a client whose STAC catalog is **not on the internet**: a static
> catalog served from a local machine or network. Agreed with Adam as
> quality-of-life work, not new architecture.
>
> **Release: 0.16.1** (Adam, 2026-12-14). Built on `feature/raster-algebra`
> and rebased onto `main` at 0.16.0 (`cd94a20`) the same day. (Drag handles,
> once planned for 0.16.1, shipped in 0.16.0.)
>
> Files this would touch: `src/data-layer.ts`, `src/parse-manifest.ts`,
> `src/actions.ts`, `src/elements/om-map.ts`, `src/edit-controller.ts`,
> `src/html-data.ts`, `src/validation.ts`, plus a new lazy `src/stac.ts`.

## Summary

Four small pieces make "point the map at a local catalog" work:

1. **Read a catalog.** `data="./catalog.json"` on a GeoJSON layer follows the
   catalog's `child` and `item` links on the catalog's own origin, gathers the
   Items and draws their footprints, filling in as files arrive. It stops at
   2 000 Items and keeps its place; a `load-more` action fetches the next
   2 000, taking collections that cover the current view first (S2).
2. **Usable property names.** `eo:cloud_cover` can't be written in an
   accessor or a `{{template}}`. Each STAC property with a colon also gets
   an underscore copy (`eo_cloud_cover`).
3. **Open an item's imagery.** A new action, run from `<om-behavior>`,
   points a `COGLayer` at the clicked item's COG asset.
4. **Scale and offset.** The same action writes the asset's STAC scale and
   offset into `band-scale`/`band-offset`, so band math sees reflectance and
   not raw counts.

A **stac-geoparquet** file (every Item of a catalog in one file) already loads
through the existing GeoParquet reader. Pieces 2–4 are made to work on its
rows too, which makes it the documented route for very large catalogs.

Everything is additive and fits a 0.16.x patch. Indices from one-COG-per-band
scenes (Sentinel-2, Landsat) also need **band math release 2**
(multi-file). This design says how STAC would feed it, but it can't ship before
that release exists.

The biggest practical finding is about serving rather than parsing. **Python's
built-in `http.server` ignores Range requests**, so any COG over 1 MiB fails to
open from it. The library reports this, but only when the map is validating,
and with a generic message. Docs need to name a server that works. The
clearer error message is going into 0.16.0 itself (the coordinating thread
took it on 2026-12-13), so it is not part of this work.

Estimated at about 7 days before building. Logins for COG requests (S8) were
included after the test passed. Multi-file indices add about half a day on
top of band math release 2.

## What the read and the experiments found

| Fact | Where / how verified | Consequence |
|---|---|---|
| The library has no STAC code | `git grep -i stac -- src` finds only unrelated words ("stack") | Everything here is new. |
| `normalizeFeatures` keeps an array, takes a FeatureCollection's `features`, and wraps any other object as **one** row | `src/data-layer.ts:30-35` | An Item or an ItemCollection draws already. A `catalog.json` becomes one row with no geometry. |
| A catalog layer draws nothing **and reports nothing** | Experiment: 0.15.0, `validate="silent"`, `data="./small/catalog.json"`. No error and no warning came back. | Today a user gets a blank layer and no hint. |
| A STAC Item loaded directly draws and picks, with colon keys intact | Experiment: same page. The pick returned `eo:cloud_cover`, `proj:epsg`, … | Piece 2 only has to add names, not repair rows. |
| `$eo:cloud_cover` is a compile error | Experiment: "Unexpected trailing content after the expression … (parsed only up to "$eo")" | Confirms piece B of the brief. |
| Bracket access is rejected by the accessor compiler | `src/expr/compile.ts:264-271` (`safePropertyName`) | `$properties["eo:cloud_cover"]` is not an escape. The allowlist stays as it is. |
| `{{eo:cloud_cover}}` can't be written in a template either | `src/template-interpolation.ts:11`: tokens are `\w+` | The colon problem also hits overlays and tooltips, not just accessors. |
| `field=`-style lookups do work with colons | `src/field-access.ts:11-22` (`getField` reads `props[field]`) | Renaming keys in place would break a page that uses `field="eo:cloud_cover"`. Adding copies would not. |
| A format's `parse(res, url, ctx)` gets no fetch function and no abort signal | `src/data-layer.ts:262-286` | A **user** `registerFormat` plugin could crawl only with global `fetch`, losing `configureData` headers and cancellation. A **built-in** can use `dataFetch` (`:868-880`), as the Shapefile format does for its sidecars (`:359-415`). |
| Formats are chosen by URL and Content-Type **before** the body is read | `findFormat`, `src/data-layer.ts:599-601`; called at `:1408` | A catalog is plain JSON (`application/json`), and Item file names are arbitrary. No `match` can recognise STAC from the URL. It has to be recognised **after** the JSON is parsed. |
| Unclaimed responses are parsed as JSON | `parseJsonOrExplain`, `src/data-layer.ts:614-629` | This is where a STAC check slots in. |
| There is already a "publish partial rows while loading" path | `parseIncremental` and its `push`, `src/data-layer.ts:1416-1424` | The crawl can fill footprints in progressively with no new plumbing. `om-map-ready` still waits for the end. |
| There is already a feature cap with a warning | `max-features`: `src/attribute-resolution.ts:94`, read at `src/parse-manifest.ts:165` (view-filled URLs only), warning at `:176-184`; default 10 000 (`src/feature-service.ts:33`) | A catalog cap can reuse the attribute name and the warning channel. |
| The picked object a behavior receives is **flattened**: `{ id, ...properties, $geometry }` | `src/elements/om-map.ts:1777-1781` → `flattenFeature`, `src/field-access.ts:25-32`; payload at `om-map.ts:2355-2357` | An Item's `assets` are **not** in the click payload, and neither is the row's index (`Selection.index` exists, `src/selection.ts`, but `pickPayload` drops it). `findRowIndexById` (`src/field-access.ts:54-56`) is a first-match search, and STAC ids are unique only within a Collection, so the action must be given the picked row itself (see S5). |
| `<om-behavior>` payloads are fixed strings, not templates | `src/elements/om-map.ts:2384-2388` | `set-layer-attribute` can't copy a value out of the clicked feature. Opening imagery needs a new action or a script. |
| `set-layer-attribute` writes one attribute, live and undoable | `src/actions.ts:1203-1226` | The new action can follow the same pattern for `src`, `band-scale` and `band-offset`. |
| An attribute an action writes is kept in the session file's `overrides` part | `docs/design/state-and-editing.md:488-492` (design doc; not traced in code here) | The scene a viewer opened would come back with the session. |
| `band-scale`/`band-offset` accept one number or one per band | `src/layer-registry.ts:639-640`; `omBandAffine`, `src/raster.ts:631-648` | Piece 4 only writes attributes that already exist. |
| COG requests do **not** go through `configureData` | `git grep fetchConfiguredResource -- src`: only `data-layer.ts`, `image-overlay.ts` and `session-io.ts` | A local server that needs an auth header works for the catalog JSON but **not** for the COGs. Noted as a known gap, not solved here. |
| A real Earth Search Item is about 21 KB, with 38 assets, 13 of them JP2 duplicates | Downloaded `S2B_12SUE_20250730_0_L2A` | Rows are large. JP2 assets have to be skipped when choosing what to open. |
| That Item uses STAC 1.0 with `raster:bands: [{ scale: 0.0001, offset: -0.1, nodata: 0 }]` and `eo:bands[].common_name` on each asset | Same file, asset `red` | Piece 4 must read the 1.0 form. |
| STAC 1.1 moves both into one `bands` array, with `raster:scale`/`raster:offset` and `eo:common_name`, and lets them be lifted to the asset | `stac-spec` `commons/common-metadata.md` ("Bands") and `best-practices.md` (migration example); raster extension v2.0.0 schema lists `raster:scale`, `raster:offset` | Piece 4 must also read the 1.1 form, at band **and** asset level. |
| The spec resolves relative hrefs against the `self` link first, then the document's own URL | `stac-spec` `best-practices.md`, "Consistent URIs" | See decision S3: for a catalog **copied** to a local disk, a leftover absolute `self` link points back to the internet. |

### Serving a local catalog (experiments, 2026-12-13)

All runs used Chromium (Playwright, SwiftShader) and the published 0.15.0
build.

| Server | Range? | COG ≤ 1 MiB (96 KB) | COG > 1 MiB (4.2 MB) | Cross-origin |
|---|---|---|---|---|
| `python3 -m http.server` (Python 3.14.7) | **Ignored**: answers `200` with the whole file | Loads (the whole file is taken) | **Fails**: "Range request to … answered 200 with 4279304 bytes" | Fails: no CORS headers |
| `npx http-server --cors` (14.1.1) | `206`, `Content-Range` | Loads | Loads (3 range requests) | Loads |
| A 20-line Range-aware Python handler (control) | `206` | — | Loads | — |

Why 1 MiB: the range reader accepts a `200` reply to a Range request only when
the body is at most `maxRequestBytes`, which defaults to 1 MiB
(`node_modules/@developmentseed/range-reader/dist/stream.js:178-191`,
`reader.js:7,74`). Real imagery COGs are far larger, so **Python's built-in
server is unusable for imagery**. It is fine for the catalog JSON.

How the failure shows up: the layer stays blank. The error reaches the
validation stream (`om-validation-error`, the dev panel) only when the map
validates. Without `validate`, nothing appears in the console. The message is
the generic "Could not open … as a GeoTIFF" (`src/raster.ts:517`).

Crawl speed: a generated catalog of 20 collections × 100 items (real-size
Items, 2 021 files, 42.8 MB of JSON) took **0.61 s** to crawl from localhost,
on either server and at either 6 or 16 requests in flight. On a LAN the cost
is set by bandwidth: about 3.5 s at 100 Mbit/s, about 0.4 s at 1 Gbit/s.

Memory: 2 000 parsed real-size Items held **40 MB** of JS heap (20 KB each,
measured with CDP `Runtime.getHeapUsage` after a forced GC).

**Not verified:** Range and CORS behaviour of desktop asset protocols (Tauri's
`asset:`, Electron's `file:`/custom protocols). nika-agent and onlymap-native
are where that would matter. A page opened from `file://` cannot fetch at all
(the library already says so, `src/session-io.ts:96`).

## What other libraries do (review, 2026-12-13)

Two reviewers researched this independently from primary sources (docs and
source code) and compared afterwards. The table records what at least one of
them read directly. "Not verified" is said where it applies.

| Library | Input | Many items | Imagery | Links and logins | Bands and versions |
|---|---|---|---|---|---|
| **ol-stac** (OpenLayers; `src/ol/layer/STAC.js`, `util.js`) | Item, Collection, Catalog (no extent, so only its links and supplied children), ItemCollection | **Does not crawl.** The app supplies `children`. Its own example fetches one API page of 32 Items. | COG in the browser, or a tile server (`buildTileUrlTemplate`). Default asset by stac-js ranking. Refuses files with no overviews above 16 megapixels (`maxDisplayPixels`). | `self` first. Header and URL hooks (`getRequestHeaders`, `getRequestUrl`) that also apply to GeoTIFF requests, scoped per host. | Migrates everything to the latest STAC (stac-migrate). Uses `statistics`, the `render` extension and `proj:*`. No STAC scale/offset handling found. |
| **stac-js** (`src/stac.js`) | data model only | — | `rankGeoFiles`: role `overview` +3, `visual`/`thumbnail` +2, `data` +1, COG media type +2, RGB bands +1. Non-HTTP hrefs (`s3://`) are skipped. | — | — |
| **stac-layer** (Leaflet; unmaintained) | Item, Collection, API lists. **No Catalog.** | none | georaster in the browser, tiler fallback | `baseUrl` defaults to `self`. Users reported broken relative URLs (issue 23). | band index list |
| **STAC Browser** (`docs/options.md`, `src/components/Items.vue`) | one document per page | **Static catalogs: item links shown in chunks with a "Show more" button** (`chunkSize`, `showMore`). APIs: `next` links. | via ol-stac. COGs for lists of children are **off by default** ("can be slow"). | Stays under `catalogUrl` unless `allowExternalAccess`. `allowedDomains` limits where auth headers go. | STAC 0.6–1.1 |
| **stac-map** (Development Seed; deck.gl-raster, the stack this library bundles; `src/utils/stac.ts`) | one `href`, type guessed from the value: Catalog, Collection, Item, API, ItemCollection, **stac-geoparquet** | Fetches immediate children. stac-geoparquet with a row limit for bulk. | COG in the browser | **Every href made absolute against the fetched URL, and `self` overwritten with it.** | — |
| **kepler.gl** (raster tile layer doc) | Item or Collection only | — | **Needs a TiTiler-style tile server** and public HTTPS assets | — | Reads STAC 1.0 and 1.1 band forms, mixed in one Item |
| **FilmDrop UI**, **TiTiler** (codex-sol's read) | STAC API; an Item URL | server search, mosaics | server-side tiles; multi-file composites and `unscale` (the file's own scale/offset) on the server | JWT config | 1.0 and 1.1 band forms |
| **deck.gl-geotiff 0.10** (already bundled; `cog-source.d.ts`, `mosaic-layer.d.ts`) | `MosaicLayer`: items with a bbox | opens only the sources in view | COG mosaic in the browser | `requestInit` (headers, credentials) on `COGSource.open` | — |
| MapLibre, Cesium, ArcGIS JS | No STAC in core found. MapLibre has a COG protocol plugin with no STAC handling. | | | | Search-level only for Cesium and ArcGIS: **not verified** in primary docs. |

What the two reviews agreed this means:

- **Recognising STAC from the value (S1) and resolving against the fetched
  URL (S3) match stac-map**, the nearest relative of this library.
- **No surveyed library reads a whole static catalog up front.** They show a
  chunk and load more on request, or the app supplies the items. That made
  the background index of the first S2 decision the outlier.
- **Nobody found applies STAC scale/offset in the browser.** S6 is ahead here,
  which is fine: it is the error the band math design measured.
- **Pain points others hit**, which the design now addresses: relative URLs
  resolving to the wrong host, `s3://` asset hrefs a browser can't read,
  auth headers leaking to other hosts, and many COGs at once being slow.

**Experiment (2026-12-13).** A real stac-geoparquet file (the Colorado NAIP
sample from stac-map's examples: 10 000 Items in 1.9 MB, 191 bytes per Item)
**loads in published 0.15.0 with no changes**. Footprints draw and pick. Rows
are flat: `assets` is an object property, and `stac_version`, `collection`,
`links` and colon keys (`proj:epsg`, `naip:year`) are properties. Not yet
verified: the new action on such a row, end to end.

## Decisions for Adam

### S1. How a catalog is recognised

| Option | Markup | For | Against |
|---|---|---|---|
| **A. Recognise it from the JSON** | `data="./catalog.json"` | Nothing to learn. STAC documents name themselves: `stac_version` plus `type: "Catalog"` or `"Collection"`. The check runs on JSON that has already been parsed, costs a property read, and the crawler is a lazy chunk. | A non-STAC JSON that happens to carry `stac_version` and `type: "Catalog"` would be crawled. That isn't a realistic accident. |
| B. An attribute | `data="./catalog.json" format="stac"` | Explicit. | One more thing to remember, and forgetting it gives the same silent blank layer as today. `format` is not a layer attribute now, so it is new surface. |
| C. A `registerFormat` plugin matching `catalog.json`/`collection.json` | `data="./catalog.json"` | Uses the existing plugin surface. | Misses any catalog not named by convention. A plugin gets no fetch or abort signal (see the table), so it would have to be a built-in anyway. |

**Decided 2026-12-13: A** (recognise it from the JSON).

Details, as tightened by the review:
- A single Item is recognised by `type: "Feature"` plus `stac_version`.
- An ItemCollection (a saved search result) is recognised from its **member
  Features**, because the envelope often has no `stac_version`. Members that
  are not STAC Items are left as ordinary features.
- A GeoParquet file whose rows carry `stac_version` and an `assets` object is
  treated as STAC rows (see S2).
- Collections are crawled for their items; their own `extent` is not drawn.
- Two cases get their own warning in place of a blank layer: a document that
  advertises an API (`conformsTo`, or a `search` link) with nothing static to
  follow ("this is a STAC API; search endpoints are not supported"), and a
  static catalog that turns out to hold no Items.

### S2. Large catalogs

| Option | For | Against |
|---|---|---|
| A. Crawl breadth first up to a cap; draw as files arrive | Simple and predictable. Measured: 2 000 Items in 0.6 s locally, 40 MB of heap. Reuses `max-features` and its warning. | A capped crawl shows the first collections in link order, not the ones in view. |
| B. Crawl only collections whose `extent` meets the view; re-crawl on pan | Scales further. | Only `Collection`s carry an extent. Plain `Catalog`s can't be pruned. Needs eviction to stay bounded. |
| C. Background index: read every Item once, keep id + bbox + URL, hold only the Items in view | Works for flat catalogs with no conversion step. | Downloads every Item file (about 1 GB for 50 000). Readiness waits for it. No other library does it. About 2 days. |
| **D. A plus "load more": the crawl keeps its place and continues on request, view-covering collections first** | The pagination STAC Browser uses for static catalogs. No full read, no index, no eviction. Memory grows only when the viewer asks. | Pages come in catalog order where collections carry no extent. |

**History.** Recommended A. Adam first chose C (2026-12-13). After the review
both reviewers recommended dropping C. Adam asked whether the pagination other
viewers use could work without making users point at a sub-collection.

**Decided 2026-12-13 (revised): D**, on the condition that a client can wire
"load more" to fire on pan themselves. That holds: `om-view-changed` fires
once the camera settles (`src/elements/om-map.ts:348-357`) and the map has a
public method to call. The wiring is shown below, under "Wiring it to
panning".

How it works:
- **First page.** The crawl walks catalogs and collections first (they are
  few and small), then fetches Items **in link order** until `max-features`
  are held (default 2 000, about 40 MB for Sentinel-2-size Items). The first
  page never depends on the camera, so it is the same on every load.
  Footprints draw as files arrive. `om-map-ready` fires once, after this
  page, as it does for every other `data` URL
  (`src/data-layer.ts:1409-1424`), so tests and the video recorder get a
  stable capture point. Later pages never re-fire it.
- **Keeping its place.** When the page is full the crawl stops with its
  list of unfetched item links intact (the cursor). One warning says more
  remain and names `load-more`.
- **`load-more` `{ layer }`** (also `map.loadMore(layerId)`, which resolves
  to `{ loaded, more }`) fetches the next page of `max-features` Items and
  **appends** them. Rows already published never move or change order.
- **Which Items come next.** The action reads the calling map's camera at
  the moment it is called (not a stored extent). Collections whose `extent`
  **intersects** that view go first, in link order, then the rest in link
  order. A view that crosses the antimeridian is tested as two boxes. The
  order is fixed when the page starts and only reorders links not yet
  fetched. So "pan to the area, load more" brings that area's Items when the
  catalog is split into collections with extents. A flat collection or
  extent-less `Catalog`s page in catalog order.
- **One page at a time.** While a page is in flight, a further call does not
  start a second one. It is remembered as a single pending request (the
  latest call wins, with its view) and runs when the current page ends.
  Every call waiting on that pending request gets the same promise, which
  resolves with the result of the page that runs for it. No call's promise
  is left unresolved. A call when nothing remains does nothing and resolves
  `{ loaded: 0, more: false }`.
- **`whenSettled`** waits for a page in flight and for the redraw its
  arrival causes, as it waits for view-filled sources today
  (`src/elements/om-map.ts:1955-1965`). Its timeout covers that wait.
- **Ceiling.** A layer never holds more than 20 000 Items from a catalog
  (10 pages at the default). Past it, `load-more` does nothing and one
  warning points at stac-geoparquet. This stops a load-on-pan loop from
  exhausting the tab.
- **`max-features`** for a catalog must be a whole number from 1 to 10 000;
  anything else is a validation error and the default applies.
- **Two maps, one catalog.** Data is cached by URL plus the layer's
  transport options, which include `max-features`
  (`transportIdentity`, `src/data-layer.ts:697-698`). Two layers share a
  catalog only when both the URL and those options are the same, so they
  always agree on the page size. Layers that differ load separately, each
  with its own cursor and allowance. Layers that do share have one set of
  rows, one cursor and one 20 000 allowance. A page either map
  loads appears in both, ordered by the view of the map that asked. When the
  last map lets go of the URL, the crawl and any page in flight are
  cancelled.
- **Reload.** `reload-layer` starts again from the first page and resets the
  allowance. The new rows, cursor and counters are published together as
  one generation; a page still in flight from the old generation is
  discarded, and if the reload fails the old rows stay, as for any refresh
  today (`src/data-layer.ts:1437` onward). **`refresh=` polling is not
  supported on a catalog**: it would re-crawl page one on every tick and
  throw away loaded pages. It is ignored with a validation warning.
- **Very large catalogs:** one stac-geoparquet file (10 000 Items in 1.9 MB
  in the experiment), produced by the catalog's owner with existing tools.
  The docs name this route. `data` pointed at a sub-collection also works.
- Stats and filters (`ctx.stats`, `dataInViewport`) see the loaded rows. For
  a catalog over the cap that is not the whole catalog, and the docs say so.

**Wiring it to panning** (docs example). The listener skips settles that did
not move the camera, and the action's own "one page at a time" rule keeps
the latest pan:

```js
let last = "";
map.addEventListener("om-view-changed", async (e) => {
  const here = [e.detail.longitude, e.detail.latitude, e.detail.zoom].join();
  if (here === last) return;
  last = here;
  await map.loadMore("scenes");
});
```

Limits on work and waiting (all fixed numbers, none configurable). They
apply to the files the crawl fetches. **The root document is fetched and
parsed exactly as every `data` URL is today**: it is read before anything
knows it is STAC, so it has the existing size backstop
(`assertFetchSizeWithinEntitlement`) and no deadline, like any other data
file.

| Limit | Value | When it is hit |
|---|---|---|
| One linked file, including reading its body | 30 s | That file counts as failed and is skipped. |
| One page, start to finish | 120 s | The page ends with the Items it has, plus a warning. Loading always settles. |
| Size of one linked file | 20 MB | Skipped as failed. `Content-Length` is checked first; then the body is read as a stream and its bytes counted, and the read is aborted once it passes the cap. (A collection listing 100 000 item links is about 10 MB.) |
| Non-Item documents (catalogs, collections) per crawl | 2 000 | The walk stops there, with a warning. Not reset by `load-more`. |
| Item requests per page, counted before each is sent | 2 × `max-features` | Failed Items cannot make a page run forever. |
| Unfetched item links kept in the cursor | 100 000 | Links beyond that are dropped, with a warning that points at stac-geoparquet. |
| Items held by a layer | 20 000 | The ceiling above. |

Crawl rules:
- Follow `rel="child"` and `rel="item"` only. Ignore `self`, `root`,
  `parent` and `collection`.
- **Same origin as the root document.** A link to another origin is not
  followed, and one warning counts them. Without this, one link to a public
  catalog would crawl it, and static `configureData` headers would go to
  that host. Asset hrefs may point anywhere; they are fetched only on a
  click.
- **Linked files are fetched without following redirects** (`redirect:
  "error"`). A browser cannot look at a redirect before following it, and
  following one could carry configured headers to another host. A linked
  file that redirects counts as failed, and the warning says redirects are
  not followed. The shared request function (`fetchConfiguredResource`,
  `src/data-layer.ts:868-878`) gains a `redirect` option and passes it in
  the request init to the browser's fetch and to a `configureData({ fetch })`
  replacement alike. A replacement may ignore it, so a second guard stays:
  a response whose final URL is on another origin is discarded. Only the
  root document, the URL the author wrote, follows redirects as every
  `data` URL does today; its final URL sets the origin.
- Visit each resolved URL once (cycles), to a depth of 16 at most.
- Six requests in flight (the browser's per-host limit on HTTP/1.1; 16 was
  no faster in the measurement). All fetches go through `dataFetch`, so
  `configureData` headers apply and removing the layer cancels the crawl.
- Rows keep a stable order: the order of the links, not of arrival.
- Publish partial rows every 200 Items or 250 ms, whichever comes first,
  through the `parseIncremental` push.
- A file that fails (404, bad JSON, a redirect, over a limit) is skipped. One warning
  summarises: "3 of 2 021 catalog files could not be loaded (first:
  …/item-17.json, HTTP 404)". "Cap reached" and "files failed" are separate
  warnings.
- Items with no geometry are not drawn; one warning counts them.
- Crawl-level warnings also go to `console.warn`, so they are visible
  without the validation panel.

### S3. What relative hrefs resolve against

| Option | For | Against |
|---|---|---|
| **A. The URL the document was actually fetched from** | A catalog copied to a disk or a LAN server works wherever it is put. This is exactly the client's case. stac-map does the same. | Departs from the spec's "use `self` first" when an absolute `self` disagrees with where the file is served. |
| B. The spec's order: `self`, then the document's URL | Spec-exact. ol-stac and stac-layer do this. | A published catalog copied for offline use keeps absolute `self` links pointing at the internet. Every relative link would then resolve to the online copy, which fails offline or silently mixes sources. |

**Decided 2026-12-13: A** (resolve against where each file was served).

Details:
- The base is the URL each file was fetched from. For the root document
  that is its **final URL after redirects** (`res.url`), else the `data` URL
  resolved against the page. Linked files do not follow redirects (S2).
- Asset hrefs are resolved the same way, against their Item's URL, and
  stored on the row as absolute URLs, so the action in S5 can use them
  directly.
- **Items embedded in one file** (a saved ItemCollection, a stac-geoparquet
  row) are the exception: the file may sit far from the Items' folders. Each
  such Item resolves its relative hrefs against its own absolute `self` link
  when it has one, else against the file's URL.

### S4. Colon property names

| Option | What the row holds | For | Against |
|---|---|---|---|
| A. Rename | `eo_cloud_cover` only | Clean rows. | **Breaking** for any page that loads an Item today and reads `field="eo:cloud_cover"` or `properties["eo:cloud_cover"]` in a script. 0.16.x must be additive. |
| **B. Add an underscore copy** | `eo:cloud_cover` **and** `eo_cloud_cover` | Purely additive: every existing read keeps working, and `$eo_cloud_cover` and `{{eo_cloud_cover}}` now work too. | Rows hold each such value twice, a few hundred bytes per Item, against about 20 KB of assets. |
| C. Rename only in crawled catalogs | Depends on how the data was loaded | Nothing existing changes. | The same Item has different field names depending on whether it came from a catalog or directly. Confusing to document. |

**Decided 2026-12-13: B** (add an underscore copy; on a collision the existing
value wins, with one warning).

Details:
- Applied to every STAC row (S1), never to other data.
- Only top-level `properties` keys. Nested objects (`proj:centroid`'s
  `lat`/`lon`) are left alone. Every `:` becomes `_` (`s2:product_uri` →
  `s2_product_uri`).
- **Collisions.** A key the source already has always wins over a generated
  copy. When two colon names give the same copy name, the first in key order
  wins. One warning per layer names the first collision of each kind.
- The copies are ordinary enumerable properties, because templates read a
  spread copy of `properties` (`flattenFeature`, `src/field-access.ts:25-32`).
- **The copies never reach a saved file.** Which fields were generated is
  recorded **per row**, and that record follows the row through edits. They
  are removed where a save collects its rows (`beginSave`, used at
  `src/elements/om-map.ts:2635-2642`), which is before either writer sees
  them: the downloaded copy and the app's own save handler. A source field
  is never removed, even when another row has a generated field of the same
  name.
- **A crawled catalog can be saved as a copy, never overwritten.** Its rows
  come from many files, and the overwrite path would send the loaded rows
  to the app's handler as a replacement for `catalog.json`. For such a
  layer, `save-edits` in `overwrite` mode is refused with a message that
  says why. A single Item file or ItemCollection file keeps today's
  behaviour.
- The Item's top-level `collection` id is also copied into `properties`
  when absent, so `$collection` can colour footprints by collection. (STAC
  puts it outside `properties`, and flattening drops it.) It follows the
  same save rule.
- OSM data has the same problem (`name:en`, `addr:street`). Extending the
  copies to all GeoJSON is a possible follow-up, not part of this.

### S5. Opening an item's imagery on click

| Option | Markup | For | Against |
|---|---|---|---|
| **A. A built-in action** | `<om-behavior on="click" layer="scenes" action="show-stac-asset" target="image">` | One line, works from markup and from an LLM. Writes plain attributes on the COG layer, so the result is visible in the DOM, undoable, and kept in the session file. Also the natural home for S6 and the multi-file case. | A new action name to document. |
| B. A documented recipe | A `<script>` with `registerAction` that finds the row and sets `src` | No library surface. | About 20 lines of JS per page, which must know that the click payload is flattened and `assets` are missing (see the table). Easy to get wrong, and agents will. |
| C. Generalise `set-layer-attribute` with `value-from="assets.visual.href"` | — | Generic. | A new path syntax on a security-relevant surface, and it cannot fill in scale and offset. |

**Decided 2026-12-13: A** (a built-in `show-stac-asset` action).

Behaviour of `show-stac-asset`, as corrected by the review:
- **It uses the picked row itself, not an id search and not a position.**
  STAC ids are unique only within a Collection, `findRowIndexById` returns
  the first match, and flattening lets a `properties.id` replace the Item's
  own id, so an id search could open the wrong image. A row position is not
  safe either: on an edited layer a pick names the edited row, and a
  deletion shifts positions (`src/elements/om-map.ts:1798-1802`). So, when
  a pick is turned into the flattened feature a behavior receives
  (`handleSelectionChange`, `src/elements/om-map.ts:1799-1815`), the map
  remembers which row object that feature came from. The action asks for
  the row behind `payload.feature` and gets the exact object that was
  clicked, whatever has been edited, deleted or reloaded since.
- **No guessing when that link is missing.** If the feature is not one the
  map handed out (a copy made by a script), the action does not try to
  recover the Item from it: a flattened feature's `id` may be
  `properties.id`, not the Item's own. It reports an error that asks for an
  explicit `layer`, `collection` and `id`.
- A **programmatic** call (no pick) is the same thing: it must name the
  source `layer`, the `collection` and the Item's own `id`, and must match
  exactly one row in that layer. Otherwise it reports an error.
- **One row contract** for both shapes. For an Item from JSON: `id`,
  `collection`, `assets`, `links` and `stac_version` are read from the Item
  itself. For a stac-geoparquet row, which is flat: the same five are read
  from `properties`. Everything else in this design (S1 recognition, the S3
  per-row base from the row's `self` link, S4 copies, this action) reads
  them through that one rule.
- `target` names the `COGLayer` to point at the asset.
- **`asset="key"`** names the asset. Its href must be HTTP(S), and its
  media type must be GeoTIFF or COG, or missing (many catalogs leave it
  out). Otherwise the action reports an error that lists the Item's usable
  keys.
- **Without `asset`** the action chooses. Candidates are assets with an
  HTTP(S) href whose media type is GeoTIFF or COG (JP2 and `s3://` are never
  candidates). Order: a COG with role `overview` or `visual`; then a COG with
  role `data`; then any other GeoTIFF. Ties go to key order. This is the
  library's own rule; it is simpler than stac-js's additive score and gives
  the same answer on the two real Items examined (Earth Search Sentinel-2, NAIP).
- An Item with no candidate gives one warning when the action runs. If its
  only imagery is on `s3://` or is JP2, the warning says that.
- It writes `src` and, per S6, `band-scale`/`band-offset`, removes stale ones
  left by a previous scene, and sets `visible`. **One undo restores the whole
  change.**
- **The target layer may start with no `src`.** A `COGLayer` with
  `visible="false"` and no `src` passes validation and makes no request, so
  the page needs no placeholder scene. (`src` is required today,
  `src/layer-registry.ts:612`.)

### S6. Where scale and offset come from

| Option | For | Against |
|---|---|---|
| **A. The action writes them** from the asset's STAC metadata | The COG layer stays STAC-agnostic. The values are visible attributes an author can override. Half a day. | A static page that shows one known scene, with no click, has to copy the values by hand (the docs give the Sentinel-2 values). |
| B. `COGLayer` reads a STAC Item itself (`stac-item="./item.json" asset="red"`) | Works for static pages too. | A second fetch path inside the raster layer, before the source opens, plus new attributes and validation. About 1.5 days more. |
| C. Docs only | Nothing to build. | The Sentinel-2 offset is exactly the silent error D4 of the band math design warns about. |

**Decided 2026-12-13: A** (the action writes `band-scale`/`band-offset`).

Details, as corrected by the review:
- **Written whenever STAC states them, including 1 and 0.** An explicit
  identity in STAC must still beat a conflicting tag in the file. The first
  draft omitted identity values, which would have let the file's tag win.
  When STAC is silent nothing is written, and the file's own tags apply as
  they do today.
- **Both forms are read, and they may be mixed in one Item.** Per field
  (scale, offset), in this order: STAC 1.1 band level (`bands[i]` with
  `raster:scale`/`raster:offset`), then 1.1 asset level, then STAC 1.0
  `raster:bands[i]`. Band *i* of the metadata is band *i* of the file.
- When STAC states a value for some bands and not others, the missing ones
  are written as identity, since `band-scale`/`band-offset` replace the
  file's tags as a whole (`omBandAffine`, `src/raster.ts:631-648`). Values
  must be finite numbers, else they are ignored with a warning.
- B can be added later without changing A.

### S7. Multi-file scenes (depends on band math release 2)

**Coordinating thread, 2026-12-13:** band math release 2 is not scheduled.
This work ships **single-asset only**. S7 stays here, waiting on release 2,
and the coordinating thread is raising its scheduling with Adam. Recorded so
release 2 can be checked against it.

With release 2 (`src` as a JSON object, one file per band), the action takes an
**explicit list first**: `asset="red,nir"`. It writes:

```html
<om-layer id="image" type="COGLayer" index="ndvi"
  src='{"red": "http://nas.local/s2/…/B04.tif", "nir": "http://nas.local/s2/…/B08.tif"}'
  band-scale="0.0001,0.0001" band-offset="-0.1,-0.1"></om-layer>
```

Band names are the asset keys. An asset's common name (`eo:common_name` in
1.1, `eo:bands[0].common_name` in 1.0) is only a hint: it can repeat across
resolutions (Sentinel-2's three `rededge` bands) or product variants. Picking
a preset's bands by common name (`index="ndvi"` with no `asset`) is therefore
a later step, and needs rules for duplicate and missing names. Grid, CRS and
mask alignment are release 2's own job. Until then, `asset` takes one key, and
the docs say indices from per-band scenes wait for release 2.

### S8. Logins for COG requests (added by the review; a test decides)

COG requests do not go through `configureData` today, so a local server that
needs a header works for the catalog and not for the imagery. The bundled
raster stack accepts `requestInit` (headers, credentials) on `COGSource.open`,
and upstream's `COGLayer._openSource(input, signal)` is the one place a source
is opened, so the library's COG layer could pass the `configureData` headers
there, with the per-URL header function deciding by host.

Both reviewers agreed this is included **only if a time-boxed test (half a
day) shows all three**: the headers reach the first open, they reach every
later range request, and a redirect to another host does not carry them. If
any of the three fails, it stays a documented gap ("COG requests that need a
login are not supported in this release"). No estimate is promised beyond the
test.

**Result, 2026-12-13: all three hold, so it is included.** The range reader
spreads the request init into every request it makes
(`node_modules/@developmentseed/range-reader/dist/stream.js:119-126`), and
that init may carry `redirect`. So a URL with headers or credentials
configured is opened with them plus `redirect: "error"`; a URL with none is
opened exactly as before. Checked in Chromium (`e2e/cog-auth.spec.ts`): every
request to a header-gated COG carried the header and was a range request, and
the image drew; with the header configured, a 302 to another origin reached
nothing there; with none configured, the same redirect was followed.
`configureData({ fetch })` still does not reach COG requests.

One rule was added while building, from a review of the change itself: **a
static `headers` object is sent to COGs on the page's own origin only.** A
COG's URL can come from data (an item's asset link may name any host), and a
static object names no URLs, so sending it everywhere would hand a login to
whatever host a catalog points at. The function form names its URLs and is
used as given. Before this change no header reached any COG, so nothing that
worked is narrowed.

## Proposed markup

```html
<om-map basemap="none" center="[-112.15, 36.175]" zoom="9" validate>
  <!-- Footprints of the catalog's Items (the first max-features of them) -->
  <om-layer id="scenes" type="GeoJsonLayer" data="./stac/catalog.json"
    pickable get-fill-color="$eo_cloud_cover > 30 ? [200, 80, 80, 60] : [60, 140, 220, 60]"
    get-line-color="[30, 60, 120]"></om-layer>

  <!-- The imagery a click opens: no src until a footprint is clicked -->
  <om-layer id="image" type="COGLayer" visible="false"></om-layer>

  <om-behavior on="click" layer="scenes" action="show-stac-asset" target="image"></om-behavior>
  <om-overlay id="tip" anchor-from="selection" selection-type="hover" visible="false">
    <div>{{id}}: {{eo_cloud_cover}}% cloud</div>
  </om-overlay>
  <om-behavior on="hover" layer="scenes" action="show-overlay" target="tip"></om-behavior>
</om-map>
```

The example is fully local and same-origin: the page, the library, the
catalog and the TIFFs come from one server, with no basemap, so it works with
no internet. It sets an explicit camera. Nothing in this work fits the camera
to the footprints, so footprints that cross the antimeridian raise no new
case here. (The first draft named a `carto-light` basemap, which is not a
registered preset. The registered ones are in `src/basemap-registry.ts:121-200`.)

## How loading works

```
fetchAndParse (data-layer.ts:1398)
  └─ no format claimed → res.json()
       ├─ isStacDocument(json)?  (eager, small: stac_version + type, or STAC member Features)
       │    └─ import("./stac") → crawlStac(json, baseUrl, { fetch: dataFetch, signal, maxItems, view, push })
       │         catalogs and collections first, then Items, same origin only (S2 rules)
       │         resolve against each document's final URL (S3)
       │         each Item: absolutise asset hrefs, add underscore copies (S4)
       │         push partial rows; return rows + { more, failed, skipped } and a resumable cursor
       └─ otherwise normalizeData(json) as today

load-more { layer }  → crawl.next(view)  → append rows, notify (the stream-flush path)
```

`parseJsonOrExplain` keeps its error path. The STAC branch is taken only when
the JSON parsed. A directly loaded Item or ItemCollection goes through the
same per-Item step with no crawl. A GeoParquet file goes through its own
format and then the per-Item step when its rows are STAC rows. Inline
`<script type="application/json">` data is not crawled; it has no URL to
resolve against.

Two maps that load the same catalog URL share one cache entry (S2, "Two maps,
one catalog").

## Implementation outline per file

- **`src/stac.ts` (new, lazy).** `crawlStac` with its resumable cursor,
  origin check, budgets and deadlines; `stacItemRow` (absolute hrefs,
  underscore copies, `collection`); `pickAsset`; `assetAffine` (1.0 and 1.1
  forms, with the S6 precedence). Pure functions apart from the injected
  fetch, so unit-testable with a fake fetch.
- **`src/data-layer.ts`.** `fetchConfiguredResource` gains a `redirect`
  option; `isStacDocument`; the branch in `fetchAndParse`
  after JSON parse; the STAC step after the GeoParquet format; keep the
  crawl cursor and `more`/`failed`/`skipped` on the cache entry; `loadMore`
  for an entry; record which fields were generated per row; pass `maxFeatures`
  to non-view URLs.
- **`src/parse-manifest.ts`.** Read `max-features` for any `data` URL, not
  only view-filled ones (`:165`). Emit the catalog warnings through
  `dataDiagnostic`, next to the existing capped warning (`:176-184`).
- **`src/elements/om-map.ts`.** The map remembers the row behind each
  flattened feature it hands to behaviors (`handleSelectionChange`);
  `loadMore(layerId)`; `whenSettled` waits for a page in flight; overwrite
  refused for a crawled catalog.
- **`src/actions.ts`.** `show-stac-asset` (one history entry for the whole
  change) and `load-more`.
- **`src/edit-controller.ts`.** `beginSave` removes generated fields from
  the rows it hands out; the per-row record follows edits.
- **`src/raster.ts`.** Nothing for the Range error (it lands in 0.16.0 and
  arrives on the rebase). `_openSource` passes the configured request
  options (S8).
- **`src/html-data.ts`, `src/validation.ts`.** The two actions' payload
  attributes; `max-features` description widened; `target` must name a
  `COGLayer`; a hidden `COGLayer` may omit `src`.

## Docs (CLAUDE.md "Documentation sync")

| Surface | Change |
|---|---|
| README | Data formats: STAC catalogs and stac-geoparquet; the two actions; "serve over HTTP with Range" note. |
| Skill `SKILL.md` + `references/syntax.md` | STAC under `data`; the `_` copies; `show-stac-asset`; `load-more` and the on-pan wiring; serving rule (no `file://`, no `python -m http.server` for COGs). |
| `llms.txt` | Same facts, condensed. It is the only surface downstream hosts vendor. |
| `docs/live-data.md` or a new `docs/stac.md` | "Serving a local catalog": the server table above, CORS, the 1 MiB fact, how to tell a working `206`; large catalogs via stac-geoparquet; same-origin crawl; `s3://` hrefs. |
| Architecture doc | Traceability row, section, dated changelog line. |
| Example | `examples/…/browse-a-local-catalog.html` with a small fixture catalog in `dev/data/stac/` whose assets are relative links to `dev/data/truecolor.tif`, i.e. a self-contained catalog with assets. Plus the `dev/build-public.ts` allowlist. |
| CHANGELOG | At release. |

## Testing

- **Unit (`src/stac.test.ts`)**, with a fake fetch: relative hrefs at
  several depths; a misleading absolute `self` is ignored, and a redirect's
  final URL is the base (S3); embedded Items use their own `self`; cycles;
  the cap, the cursor and `load-more` order (view-covering collections
  first, an antimeridian view, published rows never move); a second call
  during a page is coalesced; every limit in the S2 table settles loading;
  a reload fences off an old page; two owners share one cursor and the last
  release cancels; cross-origin links and redirecting files are skipped; a 404
  child and a bad-JSON item are skipped and counted; abort stops the crawl;
  null-geometry Items; STAC 1.0, 1.1 and mixed scale/offset with explicit
  identity; asset choice; underscore copies and both collision rules.
- **Unit (`formats.test.ts`)**: a non-STAC JSON with a `type` field is
  untouched; an Item, an ItemCollection and a stac-geoparquet file get the
  copies; an API landing page and an empty catalog get their warnings.
- **Unit (save)**: an edited STAC layer hands both writers rows without the
  generated fields and with every source field; overwrite of a crawled
  catalog is refused.
- **e2e (Chromium)**: the fixture catalog draws its footprints;
  `$eo_cloud_cover` styles them; a click on a footprint draws the COG and
  writes `src` (and `band-scale`/`band-offset` for a band asset); two Items
  with the same id in different collections open their own images, also
  after a row above them is deleted in Edit mode; one undo
  removes the scene; `load-more` adds the next page and `whenSettled`
  waits for it; a stac-geoparquet row with a relative asset href opens the
  expected image.

## Risks and unknowns

| Risk | Status |
|---|---|
| Python's `http.server` breaks COGs over 1 MiB | **Verified** (experiment above). Handled by docs here, and by a specific error in 0.16.0. |
| Desktop asset protocols (Tauri, Electron) support Range | **Not verified.** Matters for nika-agent and onlymap-native, not for this client. |
| Very large catalogs | Bounded by the page size, the 20 000-Item ceiling and the limits table in S2. The documented route beyond that is stac-geoparquet. |
| Pages are in catalog order where collections have no extent | Accepted with S2. "Load on pan" then loads in catalog order too. |
| A page loaded from an HTTPS site cannot fetch an HTTP LAN catalog (mixed content) | Browser rule. Documented: serve the page from the same local server. |
| Catalogs whose asset hrefs are absolute internet URLs | Work only online. URL rewriting is a non-goal. |
| Local servers needing a login for COGs | **Closed** (S8): headers and credentials reach every COG request, and such a request never follows a redirect. |
| STAC 1.1 field names | **Verified** against the spec's common metadata and best practices, and the raster v2.0.0 schema. Only the 1.0 form was seen in a real Item. No real 1.1 Item was tested. |
| `show-stac-asset` on a stac-geoparquet row | Loading and picking **verified**; the action on such a row is **not yet verified** and is in the e2e list. |
| Errors invisible without `validate` | **Verified** for the COG case. Crawl-level warnings now also go to the console. The example page sets `validate`. |

## Phasing

| Phase | Content | Size |
|---|---|---|
| 1 | `stac.ts` crawl with origin check, budgets and deadlines; S1 recognition and its two warnings; S3 resolution; S4 copies; `data-layer` branch; `max-features` and warnings; unit tests | 2.5 days |
| 2 | Paging: resumable cursor, view-covering collections first, `load-more` and `loadMore()`, the ceiling; unit tests | 1 day |
| 3 | stac-geoparquet rows as STAC rows; copies dropped on save | 0.5 day |
| 4 | `show-stac-asset`: the picked row behind the click, asset rule, hidden target without `src`, S6 scale/offset, single undo; validation and html-data | 1.5 days |
| 5 | Fixture catalog, example, e2e, docs surfaces | 1.5 days |
| — | **0.16.x patch** | **≈ 7 days** |
| S8 | Logins for COG requests: the test passed, so it is built | done |
| 6 (after band math release 2) | Multi-asset `asset=` on the action (S7) | 0.5 day |

## Non-goals

- STAC API search endpoints (online catalogs). An ItemCollection saved from
  one still loads as a file.
  **Changed in 0.16.3:** an item search that fits in a URL (`…/search?…`, or a
  collection's `/items`) is now paged by the API's `next` links through
  `max-features` and `load-more` (architecture entry 260). POST search, CQL2
  bodies and POST-only paging remain out of scope.
- A background index or automatic loading on pan. A client can wire
  `load-more` to `om-view-changed` themselves (S2).
- Drawing collection extents or a catalog tree browser.
- Showing the imagery of every Item in view at once (upstream's
  `MosaicLayer`). Other viewers keep this off by default because it is slow.
- The `render` extension, a display-size guard beyond the existing
  non-COG warning (`src/raster.ts:526-531`), and a tile-server fallback.
- Rewriting absolute hrefs, mirroring, or caching a catalog offline.
- Choosing among an Item's assets by any rule beyond S5's (no "best
  resolution" or "least cloud" logic).
- Thumbnails (`thumbnail` assets) in popups. Possible later with
  `<om-overlay>`, which already renders HTML.

## As built (2026-12-13)

Everything in S1–S6 and S8 is built. S7 waits for band math release 2.

Files: `src/stac.ts` (crawl, per-item step, asset choice, scale/offset; a
lazy chunk), `src/generated-fields.ts`, and changes in `src/data-layer.ts`,
`src/parse-manifest.ts`, `src/programmatic.ts`, `src/actions.ts`,
`src/field-access.ts`, `src/elements/om-map.ts`, `src/edit-controller.ts`,
`src/runtime-core.ts`, `src/raster.ts`, `src/validation.ts`,
`src/html-data.ts`.

Where the build differs from the text above:

- **Origin** compares scheme, host and port, spelled out for schemes the URL
  standard gives no origin (`asset://`, `app://`), so a catalog served by a
  desktop shell can follow its own links.
- **Asset hrefs** need only be something a browser can request. Cloud
  storage schemes (`s3`, `gs`, `gcs`, `az`, `abfs`, `wasb`, `swift`, `ftp`,
  `file`) are refused; HTTP(S) and an app's own protocol are allowed. S5
  said "HTTP(S)".
- **`max-features` out of range** is a warning from the crawl, not a
  validation error: whether a URL is a catalog is only known once it has
  loaded. The same goes for "`refresh=` is ignored".
- **Rows within a page being loaded** are published as the leading run of
  files that have arrived, so rows never move even while a page fills. One
  slow file holds back the rows after it until it answers or times out.
- **Items with no geometry** are left out of the rows (and counted).
- **`whenSettled`'s timeout does not cover the wait for a page**, as it does
  not cover view-filled requests today. The page limit (120 s) bounds it.
- **The example does not set `validate`.** The sample GeoTIFFs raise two
  warnings of their own (a plain GeoTIFF, an auto-stretched window), which
  would sit on the example as a warning badge. Catalog problems go to the
  console either way, and the page's comment says to add `validate` while
  building.
- **The example's version** in `dev/example-config.json` is `0.16.1`, the
  release this shipped in.
- **An edited catalog layer and `load-more`.** A new page replaces the
  layer's rows array, so unsaved edits are carried over by identity and the
  layer's undo steps go, as on any reload. Not designed for; noted so it is
  not a surprise.

Found on the way:

- **Validation assumed every behavior `target` names an overlay.** A
  `show-stac-asset` behavior was reported as "Target overlay not found". The
  rule now knows this action's target is a COG layer.
- **Pixel identify answers nothing for a plain 8-bit RGB COG.** It draws
  through upstream's own path, which keeps no decoded pixels. The browser
  test reads that image off the canvas and uses identify for the elevation
  model.
- **Null struct members in a stac-geoparquet file decode as absent**, not
  null (hyparquet). Asset code treats both the same.

Tests: `src/stac.test.ts` (56), `src/stac-data.test.ts` (26),
`src/stac-map.test.ts` (22), `e2e/stac.spec.ts` (5) and
`e2e/cog-auth.spec.ts` (3) in Chromium. Fixture: `dev/data/stac/`, with a
stac-geoparquet twin written by pyarrow.

Not verified: Firefox and WebKit for the new browser tests; a real STAC 1.1
catalog (the 1.1 forms are unit-tested from the spec's examples); Range
support on desktop asset protocols.

## Code review (2026-12-14)

The design was reviewed before the build; the code was then reviewed by an
independent reviewer (gpt-6.2-sol, read-only). It reported 12 findings. Each
was checked against the code before anything changed. Ten were fixed, each
with a test that fails without the fix; two were kept as they are.

| # | Finding | Outcome |
|---|---|---|
| 1 | A first page still arriving could be saved over `catalog.json`: the overwrite guard read the cache entry, which a crawl reaches only when its first page has landed. The same held for the rows a released layer leaves behind. | **Fixed.** Rows are marked as a catalog's on the rows array itself (`crawledRows` in `data-layer.ts`), before they are shown. Reproduced first: the save handler was called with the catalog URL. |
| 2 | A `data` URL that redirects to another origin set the crawl's origin there, and a plain `headers` object was then sent to that origin's files. | **Fixed** for the linked files: the object is withheld when the root was served from another origin than the one written, with a warning (`headers`). The root request itself follows redirects as every data URL does; refusing that would break pages whose API redirects to storage, and it is not new here. |
| 3 | The limits did not bound memory: dropped links stayed in the visited set, the catalog queue had no cap, an Item reached through a `child` link was held whole until its page, and held items had no byte bound. | **Fixed.** `maxLinks` (250,000 addresses), the queue admits only what may still be read, such an Item is read again when its page comes, and a layer holds at most 1 GiB of item JSON. |
| 4 | A fetch replacement or body that ignores abort held a page open past its deadline; a refused answer's body was left unread. The root file has no deadline or size cap. | **Fixed** for linked files: every read is raced against the crawl's own abort, and the request is ended whenever the read is over. The root is S2's stated exemption (it loads like any data URL); the guide now says so. |
| 5 | Each reload left the retired crawl attached to the entry's abort signal, so its rows, cursor and visited set stayed in memory. | **Fixed.** `cancel()` removes the listener and drops the cursor. |
| 6 | A first load overtaken by a reload could publish another partial and put its rows back. | **Fixed.** Partials are fenced by request number, and the overtaken crawl is cancelled when the newer one lands (`onStart` hands the crawl over before its first page). |
| 7 | `loadMore(layerId)` advanced every cursor on that URL: two layers with different `max-features` moved together. | **Fixed.** The IR keeps the layer's full transport options (`dataTransport`); paging and its pending check use them. |
| 8 | A page landing during `reloadLayer({ discardEdits: true })` was taken for the reload and spent its intent; a page that added nothing still replaced the rows array and cleared undo steps. | **Fixed.** A page that finishes while a reload is in flight waits for it (shown if the reload fails, dropped if it lands); a page that adds nothing keeps its array. A page that does add rows still clears the layer's undo steps, as any new rows array does. |
| 9 | A saved session writes each edited feature with its underscore copies. | **Kept.** The session file records an edited feature as the map shows it, and restoring it needs the copies to style the row. S4's promise is about the layer file, which never has them; the guide now says both. |
| 10 | A stac-geoparquet file of point items took the columnar path and skipped the STAC step. | **Fixed** in `geoparquet.ts`: a table with `stac_version` and `assets` columns stays feature rows. |
| 11 | The empty-COG guard dropped a programmatic layer given its file as `source`. | **Fixed.** |
| 12 | A pick a script kept across a reload still opens the row it was taken from. | **Kept**, as S5 decided: the action opens the exact row that was picked. Worth revisiting only if a real page does this. |

Also from the review: a blocked image redirect was reported as a CORS
refusal (a browser fails both the same way); with a login configured the
message now names both. The guide said "any depth" where the crawl stops at
16, and its `self` rule left out items that arrive inside one file.

A small cost of finding 7: `max-features` on a non-catalog JSON URL now
selects its own cache entry, so two layers on one such URL with different
values fetch it twice. It was documented only for view-filled sources.

Verified after the fixes: 2,849 unit tests, the typecheck, the build, the
public-mirror check, and the whole release browser tier (341 passed, 1
skipped by design).
