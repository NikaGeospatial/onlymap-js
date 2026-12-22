# OnlyMapJS Patterns

Use these patterns as starting points. Replace data URLs, layer ids, fields, centers, and style values with the user's domain.

## Minimal Point Map

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>OnlyMapJS map</title>
  <script type="module">
    import "@nika-js/onlymap";
    import "@nika-js/onlymap/onlymapjs.css";
  </script>
  <style>
    /* Always give om-map a height — a custom element is display:inline by
       default. Omit this and the library injects a display:block default that
       fills a sized parent, else a 400px floor; set a real height for
       full-page layout. */
    html, body { margin: 0; height: 100%; }
    om-map { display: block; height: 100vh; }
  </style>
</head>
<body>
  <om-map center="[-122.42, 37.77]" zoom="11" basemap="maplibre" validate>
    <om-layer id="points" type="ScatterplotLayer"
                data="./points.json"
                label="Points" color="#1f9e89"
                get-position="[$lon, $lat]"
                radius="6" radius-units="pixels"
                pickable></om-layer>
    <om-widget type="legend" position="bottom-right" title="Layers"></om-widget>
    <om-widget type="zoom-controls" position="top-right"></om-widget>
    <!-- Shown only where scripts never run (chat-app/email file previews) -->
    <om-fallback>
      <p>This interactive map requires JavaScript — open this file in a web browser.</p>
    </om-fallback>
  </om-map>
</body>
</html>
```

Every complete-page pattern below should also carry an `<om-fallback>` (omitted for brevity) — see the good-practice rule in SKILL.md.

## Click Popup

```html
<om-layer id="quakes" type="ScatterplotLayer"
            data="./quakes.json"
            get-position="[$lon, $lat]"
            get-fill-color="scale($magnitude, sequential, ['#fee8c8','#b30000'], domain=[0,8])"
            get-radius="$magnitude * 2"
            radius-units="pixels" pickable></om-layer>

<om-overlay id="quake-detail" anchor-from="selection" anchor-offset="bottom-center" visible="false">
  <div><b>{{place}}</b><br />M {{magnitude}}</div>
</om-overlay>

<om-behavior on="click" layer="quakes" action="show-overlay" target="quake-detail"></om-behavior>
```

## Hover Tooltip

```html
<template id="point-tooltip">
  <div><b>{{name}}</b><br />Value: {{value}}</div>
</template>
<om-behavior on="hover" layer="points" action="show-tooltip" template="#point-tooltip"></om-behavior>
```

## Choropleth GeoJSON

```html
<om-layer id="regions" type="GeoJsonLayer"
            data="./regions.geojson"
            label="Regions" color="#3388ff"
            get-fill-color="scale($rate, sequential, ['#eff3ff','#08519c'], domain=[0,100])"
            get-line-color="[40, 40, 40]"
            line-width-min-pixels="1"
            filled stroked pickable></om-layer>
```

For GeoJSON, `$rate` reads `feature.properties.rate`.

## Filtered Dashboard

```html
<om-layer id="quakes" type="ScatterplotLayer"
            data="./quakes.csv"
            get-position="[$longitude, $latitude]"
            get-fill-color="scale($mag, sequential, ['#ffffcc','#800026'], domain=[0,8])"
            filter-field="mag" filter-range="[0, 8]"
            radius="5" radius-units="pixels" pickable></om-layer>

<om-widget type="filter" layer="quakes" field="mag" position="top-left"></om-widget>

<om-widget type="vega-lite" layer="quakes" watch="viewport" position="bottom-left" title="Magnitude">
  <script type="application/json">
    {
      "mark": "bar",
      "encoding": {
        "x": { "bin": true, "field": "mag", "type": "quantitative" },
        "y": { "aggregate": "count", "type": "quantitative" }
      }
    }
  </script>
</om-widget>
```

## Custom Stats Widget

```html
<om-widget position="top-left">
  <div id="stats"></div>
  <script type="om/widget">
    this.watch = ["data:quakes", "viewport", "selection"];
    this.render = (ctx) => {
      const s = ctx.stats("quakes", "magnitude", { scope: "viewport" });
      const selected = ctx.selection ? ctx.selection.object.place : "none";
      this.$("#stats").textContent = `${s.count} in view; max ${s.max ?? "—"}; selected ${selected}`;
    };
  </script>
</om-widget>
```

## Keep the Map on One Area

The view centre stays inside the box; `min-zoom` stops the reader zooming out to the whole world.

```html
<om-map center="[103.82, 1.35]" zoom="12" basemap="positron"
        max-bounds="103.60,1.20,104.10,1.50" min-zoom="10" max-pitch="45">
  ...
</om-map>
```

`max-bounds` is `west,south,east,north` in degrees. Change the attribute to move the box, remove it to lift the limit. In React: `<OmMap maxBounds={[103.6, 1.2, 104.1, 1.5]} minZoom={10} maxPitch={45}>`.

## Two Maps Side by Side (linked cameras)

One attribute on the second map links the pair both ways. It opens on the first map's camera, so only the first needs `center` and `zoom`.

```html
<style>
  .compare { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; height: 100vh; }
  .compare om-map { height: 100%; }
</style>
<div class="compare">
  <om-map id="before" center="[103.82, 1.35]" zoom="12" basemap="positron">
    <om-layer id="landuse-2015" type="GeoJsonLayer" data="./landuse-2015.geojson" get-fill-color="[90, 160, 90, 160]"></om-layer>
  </om-map>
  <om-map id="after" sync-camera="before" basemap="positron">
    <om-layer id="landuse-2025" type="GeoJsonLayer" data="./landuse-2025.geojson" get-fill-color="[200, 110, 60, 160]"></om-layer>
  </om-map>
</div>
```

Each map is a full map of its own (its own layers, widgets, popups and limits). For a third map, add `sync-camera="after"` (or `"before"`) to it. In React:

```tsx
const [before, setBefore] = useState<MapController | null>(null);

<OmMap ref={setBefore} center={[103.82, 1.35]} zoom={12} basemap="positron">…</OmMap>
<OmMap syncCamera={before} basemap="positron">…</OmMap>
```

Hold the first controller in state (a callback ref), not in `useRef`: a ref object is still empty when the second map first renders.

## Swipe Comparison (one map, a divider)

Two layers over the same place, one tagged for each side. The divider appears by itself and the reader drags it.

```html
<om-map center="[-112.15, 36.18]" zoom="11" basemap="none">
  <om-layer id="y2020" type="COGLayer" label="2020" src="./scene-2020.tif" swipe="left"></om-layer>
  <om-layer id="y2024" type="COGLayer" label="2024" src="./scene-2024.tif" swipe="right"></om-layer>
  <!-- No swipe: drawn on both sides. -->
  <om-layer id="sites" type="GeoJsonLayer" data="./sites.geojson" get-line-color="[255, 220, 0]" line-width-min-pixels="2" filled="false"></om-layer>
</om-map>
```

`swipe-position="0.3"` on `<om-map>` starts the divider 30% from the left (default: the middle). From code: `map.setSwipePosition(0.3)`, `map.getSwipePosition()`, and `om-swipe-changed` (`event.detail.position`, `event.detail.origin`). In React:

```tsx
<OmMap center={[-112.15, 36.18]} zoom={11} swipePosition={0.5} onSwipe={(position, origin) => setPosition(position)}>
  <OmLayer id="y2020" type="COGLayer" geotiff="./scene-2020.tif" swipe="left" />
  <OmLayer id="y2024" type="COGLayer" geotiff="./scene-2024.tif" swipe="right" />
</OmMap>
```

Use two maps with `sync-camera` instead when each side needs its own basemap, widgets or legend.

## Imagery Cut to Its Footprint (`clip-bounds`)

A tile layer draws whole tiles, so the tiles on the edge of a dataset reach past it. Give the layer the footprint's rectangle and it is drawn, picked and requested inside that rectangle only. Never cut the tiles yourself, and do not use `extent` for this (it limits requests and cuts nothing).

```html
<om-map center="[103.85, 1.35]" zoom="11" basemap="positron">
  <om-layer id="ortho" type="TileLayer" label="Orthophoto 2024"
            data="https://tiles.example.org/ortho/{z}/{x}/{y}.png"
            clip-bounds="[103.6, 1.2, 104.1, 1.5]"></om-layer>
</om-map>
```

```tsx
<OmMap center={[103.85, 1.35]} zoom={11} basemap="positron">
  <OmLayer id="ortho" type="TileLayer" data="https://tiles.example.org/ortho/{z}/{x}/{y}.png" clipBounds={[103.6, 1.2, 104.1, 1.5]} />
</OmMap>
```

The order is west, south, east, north, in degrees. The same attribute works on `COGLayer`, `ZarrLayer`, `ImageOverlay` and `BitmapLayer`. It is a rectangle, not a polygon, and it is not applied on a `crs` map.

## Dense Labels with PopupLayer

```html
<om-layer id="labels" type="PopupLayer"
            data="./places.json"
            layout="badge"
            min-zoom="10"
            get-position="[$lon, $lat]"
            get-text="$name"
            get-color="$category === 'A' ? [0, 120, 255] : [255, 120, 0]"
            pickable></om-layer>
```

Use `PopupLayer` instead of many `<om-overlay>` elements for labels/badges at scale.

## WebSocket Fleet

```html
<script type="module">
  import { OmMap } from "@nika-js/onlymap";
  import "@nika-js/onlymap/onlymapjs.css";

  OmMap.registerSource("fleet", {
    decode: (m) => m.type === "position"
      ? { id: m.id, lon: m.lon, lat: m.lat, heading: m.heading, speed: m.speed }
      : null
  });
</script>

<om-layer id="vehicles" type="ScatterplotLayer"
            data="wss://example.com/fleet" source="fleet" key="id" flush="250ms"
            get-position="[$lon, $lat]"
            transition="get-position 300ms"
            radius="5" radius-units="pixels" pickable></om-layer>
```

## Polled REST Fleet

```html
<script type="module">
  import { OmMap } from "@nika-js/onlymap";
  OmMap.configureData({ headers: { Authorization: `Bearer ${token}` } });
</script>

<om-layer id="drivers" type="IconLayer"
            data="/api/fleet.json" refresh="5s"
            get-position="[$lon, $lat]"
            get-angle="-$heading"
            pickable></om-layer>
```

## Browse a STAC Catalog (footprints, click to open the image)

```html
<om-map center="[-112.17, 36.2]" zoom="9" basemap="none">
  <!-- The image a click opens. Hidden, with no src yet; listed first so the footprints stay on top. -->
  <om-layer id="image" type="COGLayer" visible="false"></om-layer>

  <!-- catalog.json, a collection, an item, a saved search result or a stac-geoparquet file.
       A STAC API works too: data="https://…/search?collections=…&bbox=…&limit=500" (always with limit=). -->
  <om-layer id="scenes" type="GeoJsonLayer" data="./stac/catalog.json" pickable
            get-fill-color="$eo_cloud_cover > 30 ? [200, 80, 80, 60] : [60, 140, 220, 60]"
            get-line-color="[30, 60, 120]" line-width-min-pixels="2"></om-layer>

  <om-behavior on="click" layer="scenes" action="show-stac-asset" target="image"></om-behavior>

  <om-overlay id="name" anchor-from="selection" selection-type="hover" visible="false">
    <div>{{id}} · {{collection}} · {{eo_cloud_cover}}% cloud</div>
  </om-overlay>
  <om-behavior on="hover" layer="scenes" action="show-overlay" target="name"></om-behavior>
</om-map>
```

Colon property names are read through underscore copies (`$eo_cloud_cover`, never `$eo:cloud_cover`). A catalog loads 2,000 items; `map.loadMore("scenes")` or the `load-more` action loads the next page. Serve a local catalog with a server that honours Range requests (`npx http-server --cors`; not `python -m http.server`).

## Draw/Sketch Map

```html
<om-layer id="sketch" type="GeoJsonLayer" data="draw:sketch"
            label="Sketch"
            get-fill-color="[80, 140, 255, 90]"
            get-line-color="[40, 90, 220]"
            point-radius-min-pixels="6"
            line-width-min-pixels="3"
            stroked filled pickable></om-layer>

<om-widget type="draw" target="sketch" position="top-left"
             modes="point line polygon" save="both"></om-widget>
<!-- Keeps the sketch across reloads, in this browser (load @nika-js/onlymap/state). -->
<om-state storage="browser"></om-state>
```

## Capture Raw Map Clicks (measure tool, drop-a-pin, custom AOI)

For anything the `draw` widget doesn't cover — a distance/area measurer, dropping
a pin at the clicked coordinate, a custom rectangle/circle AOI — read the
**`om-map-point`** event. It gives you the map coordinate of every click and
hover. Do NOT reach into deck.gl (`getMap()`, `deckInstance`, `deck.viewManager`)
or unproject canvas pixels — none of that is exposed on `<om-map>`.

```html
<om-map center="[103.8, 1.35]" zoom="11" basemap="positron">
  <!-- The pins the user drops, driven by a draw store you write into. -->
  <om-layer id="pins" type="GeoJsonLayer" data="draw:measure"
              get-fill-color="[239,68,68,220]" point-radius-min-pixels="5"
              get-line-color="[239,68,68,220]" line-width-min-pixels="2"
              stroked filled></om-layer>
</om-map>

<script type="module">
  import "@nika-js/onlymap";
  const map = document.querySelector("om-map");
  const pts = [];

  map.addEventListener("om-map-point", (e) => {
    const { coordinate, kind } = e.detail;   // [lng, lat] | null ; "click" | "hover"
    if (!coordinate || kind !== "click") return;
    pts.push(coordinate);
    // ...compute distance (haversine), update your own panel, etc.
    // Push geometry into the "measure" draw store so it renders as a layer:
    // OmMap.getStore("data:pins") / a draw controller, or your own <om-layer> data.
  });
</script>
```

Notes: `coordinate` is `null` when the click lands off the globe; `kind` is
`"hover"` for the live pointer (use it for a rubber-band segment) and `"click"`
for a committed point. The programmatic twin is the `MapController` `onMapPoint`
option; test it headlessly with `h.mapPoint(coordinate, kind)`.

## Story/Tour

```html
<om-overlay id="intro" anchor="[-122.42, 37.77]" visible="false">
  <div>Welcome</div>
</om-overlay>

<om-story id="tour" interrupt="pause">
  <om-step duration="2s" action="fly-to" center="[-122.42, 37.77]" zoom="12" curve></om-step>
  <om-step duration="1s" action="show-overlay" target="intro" parallel></om-step>
  <om-step duration="2s" populate layer="points"></om-step>
</om-story>

<om-widget type="player" story="tour" position="bottom-left"></om-widget>
```

## 3D Models

```html
<om-map center="[-122.399, 37.79]" zoom="15.5" pitch="55" bearing="20" basemap="maplibre">
  <om-layer id="assets" type="ScenegraphLayer"
              scenegraph="./asset.glb"
              data="./assets.json"
              get-position="[$lon, $lat]"
              get-orientation="[0, $heading, 90]"
              get-scale="[$width, $height, $depth]"
              lighting="pbr" pickable></om-layer>
</om-map>
```
