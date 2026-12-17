# STAC catalogs

A [STAC](https://stacspec.org/) catalog is a set of JSON files that describes
imagery: a `catalog.json` that links to collections, which link to items. Each
item has a footprint and lists its files (its *assets*).

Point a layer's `data` at the catalog and the map draws every item's
footprint. A click can open an item's image.

```html
<om-map center="[-112.17, 36.2]" zoom="9" basemap="none">
  <!-- Where a clicked item's image opens. A hidden COG layer may have no src yet. -->
  <om-layer id="image" type="COGLayer" visible="false"></om-layer>

  <!-- One footprint per item in the catalog. -->
  <om-layer id="scenes" type="GeoJsonLayer" data="./stac/catalog.json" pickable
            get-fill-color="$eo_cloud_cover > 30 ? [200, 80, 80, 60] : [60, 140, 220, 60]"
            get-line-color="[30, 60, 120]"></om-layer>

  <om-behavior on="click" layer="scenes" action="show-stac-asset" target="image"></om-behavior>
</om-map>
```

This works for a catalog that is **not on the internet**: one on a laptop, a
network drive or an office server. It covers static catalogs, and a STAC
API's item search (see "A STAC API").

Runnable example: [browse-a-stac-catalog.html](../examples/features/sources/browse-a-stac-catalog.html).

## What `data` accepts

| File | What draws |
|---|---|
| A **Catalog** or **Collection** (`catalog.json`, `collection.json`) | The items it links to, through sub-catalogs up to 16 levels deep. |
| An **Item** | That one footprint. |
| An **ItemCollection** (a GeoJSON FeatureCollection of items, such as a saved search result) | Every item in it. |
| A **stac-geoparquet** file (`.parquet`) | Every row. This is one file holding all the items of a catalog. |
| A **STAC API item search** (`…/search?collections=…&bbox=…`), or one collection's items (`…/collections/<id>/items`) | The items the API answers with, a page at a time. See "A STAC API". |

Nothing in the markup says "STAC". The file names itself (it carries
`stac_version`), so the same `data` attribute works for all of them.

## Field names with a colon

STAC property names often hold a colon: `eo:cloud_cover`, `proj:epsg`,
`s2:product_uri`. An accessor or a template cannot write a colon, so each such
property also gets a copy with underscores:

| In the item | Write |
|---|---|
| `eo:cloud_cover` | `$eo_cloud_cover`, `{{eo_cloud_cover}}` |
| `proj:epsg` | `$proj_epsg` |
| the item's `collection` | `$collection` |

The original names are kept, so `field="eo:cloud_cover"` on a filter or legend
still works. If the data already has a field with the underscore name, that
field is left as it is and a warning says so.

The copies exist on the map only. A layer saved after editing does not write
them to the file.

## Opening an item's image

`show-stac-asset` points a `COGLayer` at the image of the item that was
clicked.

| Attribute on the behavior | Meaning |
|---|---|
| `target` | The id of the `COGLayer` the image opens in. Required. |
| `asset` | The key of the asset to show, for example `asset="red"`. Optional. |

Without `asset`, the action chooses:

1. a Cloud-Optimized GeoTIFF with the role `overview` or `visual`;
2. then a Cloud-Optimized GeoTIFF with the role `data`;
3. then any other GeoTIFF.

Within a group it takes the first in the item's own order. It never chooses a
JPEG 2000 file, and never a file on cloud storage (`s3://`, `gs://`): a
browser cannot draw either. An item with nothing it can draw gives a warning
that says why.

The action writes plain attributes on the target layer: `src`, and
`band-scale` and `band-offset` when the item states a scale or offset for
that asset. It shows the layer if it was hidden. One undo takes the whole
change back.

**Scale and offset.** Some imagery stores numbers that must be converted
before they mean anything. Sentinel-2 L2A is the common case: reflectance is
`value × 0.0001 − 0.1`. Those numbers are written only in the STAC item, not
in the files, and band math (`index="ndvi"`, `expr="…"`) is wrong without
them. Opening the image through `show-stac-asset` carries them over. If you
set `src` by hand, copy them: `band-scale="0.0001" band-offset="-0.1"`.

**In React** (or any page that renders its own layers with `MapController`),
the action has nothing to write to: the page owns its layers. Call
`stacImage()` with the clicked object instead, and spread what it returns onto
a `COGLayer`:

```tsx
import { OmMap, OmLayer } from "@nika-js/onlymap/react";
import { stacImage, type StacImage } from "@nika-js/onlymap";

function Scenes() {
  const [image, setImage] = useState<StacImage | null>(null);
  return (
    <OmMap center={[-112.17, 36.2]} zoom={9}>
      {image && <OmLayer id="image" type="COGLayer" {...image.layerProps} />}
      <OmLayer id="scenes" type="GeoJsonLayer" data="./stac/catalog.json" pickable
               onClick={(s) => {
                 const found = stacImage(s.object); // or stacImage(s.object, { asset: "red" })
                 if ("error" in found) console.warn(found.error);
                 else setImage(found);
               }} />
    </OmMap>
  );
}
```

It makes the same choice of asset as the action, and finds the item that was
clicked, also when two collections hold the same id. `layerProps` is
`{ geotiff, bandScale?, bandOffset? }`, with the scale and offset only when the
item states them, so moving to a scene that states none drops the last one's.
It also returns `href`, `asset`, `id`, `collection`, and `warnings` for values
in the item that were not numbers. When there is nothing to draw, it returns
`{ error }` with the reason. A STAC Item object from your own `fetch` works
too.

**From a script**, with no click, name the item:

```js
map.emit("show-stac-asset", { layer: "scenes", collection: "sentinel-2-l2a", id: "S2B_12SUE_20250730_0_L2A", target: "image" });
```

`collection` and `id` must match exactly one loaded item (`collection: null`
for an item in no collection). Two items can share an id in different
collections, so the id alone is not enough.

**One file at a time.** A click opens one asset. An index that needs two files
of one scene (Sentinel-2's red and near-infrared bands are separate files) is
not possible yet.

## Large catalogs

A catalog loads **2,000 items** and then stops, keeping its place.
`max-features` changes the page size (any whole number from 1 to 10,000). A
warning says when more remain.

To load the next page:

```html
<om-widget position="top-left">
  <button data-emit="load-more" data-layer="scenes">Load more</button>
</om-widget>
```

or, from a script, `const { loaded, more } = await map.loadMore("scenes")`.

The next page takes collections that cover the current view first. So when a
catalog is split into collections by area, panning to a place and loading
more brings that place's items. A catalog that is one flat list loads in its
own order. The first page is always in the catalog's order.

To load as the reader moves the map:

```js
let last = "";
map.addEventListener("om-view-changed", async (e) => {
  const here = [e.detail.longitude, e.detail.latitude, e.detail.zoom].join();
  if (here === last) return;       // the camera settled without moving
  last = here;
  await map.loadMore("scenes");
});
```

A layer holds at most **20,000** items from a catalog. For anything larger,
have the catalog's owner export it to one **stac-geoparquet** file and point
`data` at that. It is far smaller than the same items as separate JSON
files: a real one holding 10,000 items is 1.9 MB. Pointing `data` at one
sub-collection also works.

Things to know:

- Legends, statistics and filters see the items that are loaded, not the
  whole catalog.
- `refresh="…"` is ignored on a catalog. Reload it on request with the
  `reload-layer` action.
- Two layers with the same catalog URL and the same `max-features` share
  what is loaded: a page one loads appears in both.

## A STAC API

A STAC API answers a search with items. Point `data` at the search, with the
query in the URL:

```html
<om-layer id="scenes" type="GeoJsonLayer" pickable
          data="https://stac.example.com/search?collections=sentinel-2-l2a&bbox=-112.6,35.9,-111.7,36.5&datetime=2025-07-01/2025-07-31&limit=500"
          get-fill-color="$eo_cloud_cover > 30 ? [200, 80, 80, 60] : [60, 140, 220, 60]"></om-layer>
```

One collection's items work the same way: `…/collections/<id>/items`.
Everything else on this page applies to these items too: the underscore
copies, `show-stac-asset`, and `OmMap.configureData` logins.

**Pages.** An API answers a few items at a time and links each answer to the
next. The map follows those links until the layer holds `max-features` items
(2,000 by default), then stops and says more remain. The `load-more` action
or `map.loadMore("scenes")` loads the next page, exactly as for a catalog.

- Each answer is shown whole, so a page can end a little past `max-features`.
- The API decides how many items one answer holds, and many send 10 unless
  asked. **Put `limit=` in the URL** (`limit=500`): a page then takes a few
  requests, not hundreds. One page makes at most 20 requests; if that is not
  enough to fill it, the warning says so and names `limit=`.
- Items come in the API's own order. The camera does not change what a
  search returns: to look somewhere else, change `bbox=` in the URL.
- A layer holds at most 20,000 items. Narrow the search for more.
- `refresh="…"` still polls a search. Each refresh starts again from the
  first page.

**What does not work.**

- **The API's landing page** (its root address). It lists no items. The
  warning names the search address to use.
- **A next page that needs a POST request.** A data URL only makes GET
  requests. The layer shows the first answer and a warning; `limit=` gets
  more items into that answer. An API asked with GET, as here, normally
  links its next page with GET.
- **A next page on another origin** than the API's own address is not
  followed, as with a catalog's links.
- **Search by POST, and CQL2 bodies.** Only what fits in a URL.

**Images whose links must be signed.** Some APIs (Microsoft Planetary
Computer is one) list image addresses that only open with a token from their
own signing service. Those open once the page signs its requests: a `fetch`
given to `OmMap.configureData` carries every request an image makes — the
first read and each range request after it — and is called as
`fetch(url, init)` with `url` a string. Add the token there and pass `init`
through:

```js
import { OmMap } from "@nika-js/onlymap";

// Planetary Computer: one SAS token per collection, appended to the blob URL.
const tokens = new Map();
async function token(collection) {
  if (!tokens.has(collection)) {
    const r = await fetch(`https://planetarycomputer.microsoft.com/api/sas/v1/token/${collection}`);
    tokens.set(collection, (await r.json()).token);
  }
  return tokens.get(collection);
}

OmMap.configureData({
  fetch: async (url, init) => {
    if (url.startsWith("https://sentinel1euwest.blob.core.windows.net/")) {
      url += (url.includes("?") ? "&" : "?") + (await token("sentinel-1-rtc"));
    }
    return fetch(url, init);
  },
});
```

A token expires (Planetary Computer's say when, in `msft:expiry`), and
fetching a new one before then is the application's job: the library asks
the same `fetch` for every request, so a refreshed token is used from the
next request on.

A browser applies its usual rules: the API must allow the page's origin
(CORS), and an HTTPS page cannot read an HTTP API on another machine.

A search result **saved to a file** is not an API: it loads whole, as one
file, whatever links it still carries.

## Serving a catalog from your own machine

A page opened by double-clicking it (`file://`) cannot read files beside it.
Serve the folder over HTTP.

The server must answer **Range requests**. That is how the map reads the part
of a GeoTIFF it needs instead of the whole file.

| Server | Works for imagery? |
|---|---|
| `npx http-server --cors` | Yes. |
| `python -m http.server` | **No.** It ignores Range requests, so any image over 1 MiB fails to open. Catalog JSON still loads, which makes the failure easy to misread. |

Most web servers built for production do answer Range requests. To check one,
ask for the first bytes of an image:

```sh
curl -s -o /dev/null -D - -H "Range: bytes=0-99" http://localhost:8080/scene/B04.tif
```

A working server answers `206 Partial Content` with a `Content-Range` line. A
`200 OK` means it ignored the request.

Other rules a browser applies:

- **Same origin, or CORS.** If the page and the catalog are on different
  hosts or ports, the catalog's server must send CORS headers
  (`--cors` above).
- **HTTPS pages cannot read an HTTP catalog** on another machine. Serve the
  page from the same local server as the catalog.
- **Logins.** `OmMap.configureData({ headers, credentials })` applies to the
  catalog's JSON files and to image requests: the header goes with the first
  read of an image and with every range request after it. Where a login goes:
  - *The `data` URL itself* is fetched like any other data URL, redirects
    included.
  - *The files the catalog links to* never follow a redirect. If the `data`
    URL was redirected to another origin, the catalog is still read from
    there, but a plain `headers` object is not sent to its files: it was
    written for the address you gave, not for the place that address sent
    the map. A warning says so.
  - *Images* that carry a header or credentials never follow a redirect; an
    image whose URL redirects fails to open, and the message says so. A
    plain `headers` object is sent to images on the page's own origin only,
    since an item may link to an image on any host.
  - To choose exactly which hosts receive a header, give `headers` as a
    function of the URL. It is asked about every request.
  - A replacement `fetch` given to `configureData` is used for the JSON
    files and, since 0.16.3, for image requests too: it is called as
    `fetch(url, init)` with the `Range` header in `init`.

## What the map follows, and what it will not

- It follows `child` and `item` links. It resolves each link against the file
  it was actually fetched from, so a catalog copied to another folder or
  server keeps working. A `self` link pointing at the place it was copied
  from is ignored.
- Items that arrive together in one file (an ItemCollection or a
  stac-geoparquet file) are the exception: that file does not say where each
  item lives. An item's asset links there resolve against the item's own
  `self` link when it is a full URL, and against the file otherwise.
- It follows links **on the catalog's own origin only**. A link to another
  site is not followed, and a warning counts them. Load that catalog as its
  own layer.
- It does not follow redirects for the files a catalog links to.
- An item's asset links may point anywhere. They are read only when an image
  is opened.

Fixed limits keep a slow or very large catalog from stalling a page. They
apply to the files a catalog links to: 30 seconds per file, 2 minutes per
page, 20 MB per file, 2,000 catalogs and collections per catalog, and 1 GB of
item files held by one layer (ordinary items never reach it before the
20,000-item ceiling does). A file that fails is skipped and counted in one
warning; the rest of the catalog still loads.

The file `data` points at is not under these limits. It loads like any other
data URL, however large or slow it is.

## When something is wrong

Problems are reported twice: in the browser console, and through validation
(`validate` on `<om-map>` shows them in a panel; `om-validation-error` and
`map.getDiagnostics()` give them to code).

| Message | Usual cause |
|---|---|
| "… is a STAC API, not a static catalog" | `data` points at an API's landing page. Point it at the item search the message names (`…/search?collections=…`), or at one collection's items. |
| "… gives its next page only to a POST request" | The API pages by POST. Add `limit=` to the URL to get more items in the first answer, or narrow the search. |
| "The next page of the search could not be loaded" | The API failed or refused that request. The items already loaded stay; load more to ask again. |
| "… holds no items" | The catalog's links lead to no item files, or only to another origin. |
| "N of M catalog files could not be loaded" | Missing files, a server that redirects, or links that point outside the served folder. |
| "its imagery is on s3://" | The item links to cloud storage. The catalog needs HTTP(S) links to its files. |
| "its imagery is JPEG 2000" | The item has no GeoTIFF. JPEG 2000 cannot be drawn in a browser. |
| An image stays blank, with a message about a Range request | The server ignores Range requests. See "Serving a catalog from your own machine". |

## Editing and saving

A layer loaded from a catalog can be `editable` like any other. Saving it
downloads a copy as GeoJSON. It is never written back over the catalog: a
catalog is many files, and there is no single file to replace. That holds
from the first footprint drawn, also while the first page is still loading.

Loading another page keeps the edits and clears that layer's undo steps.

A saved session (`session.json`) records each edited item as the map shows
it, underscore copies included. A saved layer file never has them.
