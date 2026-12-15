# Time: one clock for several layers

A map has one current time. Every layer that says how it takes a time shows that time: rows with timestamps, a series of dated COG scenes, a Zarr cube's time dimension and `{time}` tiles all move together, from one slider or one line of code.

```html
<om-map center="[10.3, 49.7]" zoom="9" time="2024-06-01">
  <!-- A dated series of COG files: the clock picks the scene. -->
  <om-layer id="ndvi" type="COGLayer" src="./scenes/ndvi_{time}.tif"
            times="2024-04-01, 2024-05-01, 2024-06-01, 2024-07-01"></om-layer>
  <!-- Rows with a timestamp: only those at or before the clock draw. -->
  <om-layer id="fires" type="ScatterplotLayer" data="./fires.json" time-field="detected"
            get-position="[$lng, $lat]" color="#dc2626" radius-min-pixels="5"></om-layer>
  <!-- One control for both. -->
  <om-widget type="time-slider" position="bottom-left"></om-widget>
</om-map>
```

## The clock

| | HTML | JavaScript on `<om-map>` | `MapController` / React |
|---|---|---|---|
| Set | `time="2024-06-01"` on `<om-map>` | `map.time = "2024-06-01"`, `map.setTime(t)`, or the `set-time` action | `new MapController(el, { time })`, `controller.setTime(t)`, `<OmMap time={t}>` |
| Read | the attribute | `map.time` | `controller.getTime()` |
| What is on it | — | `map.getTimeline()` | `controller.getTimeline()`, `useOmMap(["time"]).timeline` |
| Change | — | `om-time-change` event, `detail: { time, timeline }` | `onTimeChange(time, timeline)` |

A time is an ISO 8601 date or datetime: `2024-06-01`, `2024-06-01T12:00:00Z`. A year (`2024`) and a year-month (`2024-06`) also work. A datetime with no zone is read as UTC. From code, a `Date` or epoch milliseconds work too; `null` clears the clock. A value that is not a time is reported and changes nothing.

On `<om-map>` the clock is the `time` attribute, so undo, stories and a saved document follow it like any other attribute.

## How a layer takes a time

| Layer | Attributes (HTML) | Props (React, `MapController`) |
|---|---|---|
| Rows with a timestamp (any vector layer) | `time-field="detected"`, optional `time-window="P7D"`, `time-unit="s"` | `timeField`, `timeWindow`, `timeUnit` |
| COG series, files named by date | `src="…/ndvi_{time}.tif" times="2024-01-01/2024-12-01/P1M"` | `src`, `times` |
| COG series, any file names | `scenes='[{"time":"2024-04-01","src":"a.tif"}, …]'` | `scenes={[{ time, src }, …]}` |
| Zarr cube | `times="…"` (one instant per index), optional `time-dimension="time"` | `times`, `timeDimension` |
| `{time}` tiles (TileLayer, MVTLayer) | `data="…&TIME={time}…"`, optional `times="…"` | `data`, `times` |

`times` is a comma list (`2024-01-01, 2024-02-01`) or `start/end/period` (`2024-01-01/2024-12-01/P1M`), the form a WMS publishes. From code it can also be an array.

`time-field` values may be ISO text or numbers. A number is epoch milliseconds unless `time-unit` says `s` (epoch seconds) or `year`.

A layer's own `time` attribute outranks the map's clock. Use it to pin one layer to a date while the others play. On a tile layer the value need not be a date: a word or interval the server takes (`time="current"` on a WMTS, a WMS-T range) fills the `{time}` token as written and keeps that layer off the clock.

## What a layer shows

- **A `time-field` layer** shows the rows at or before the clock time. With `time-window` it shows only the rows inside the window that ends at the clock time (`P7D` = the last seven days). Rows whose time cannot be read are hidden while a time applies.
- **A stepped layer** (a COG series, a Zarr cube, tiles with `times`) shows its latest instant at or before the clock time. Between two instants it keeps the earlier one. After its last instant it keeps showing the last. Before its first instant it draws nothing and requests nothing.
- **With no time anywhere**, a `time-field` layer shows every row, and a COG series, a Zarr layer with `times` and a tile layer with `times` show their latest instant (where the slider's thumb sits). A tile layer with a `{time}` token and no `times` is drawn as written, with the token empty.
- **A Zarr layer's `times`** name its time dimension's slices in the order written: the Nth date is slice N, whatever order the dates run in and whichever could not be read.

So layers with different instants, or different time fields, stay in step: each one answers "what do I have for this time?" for itself.

Times on the GPU are stored relative to the layer's earliest row, in 32-bit floats. A layer whose rows span a day is filtered to about 8 ms; one spanning ten years, to about half a minute.

## The time slider

`<om-widget type="time-slider">` with no `layer` attribute drives the map's clock.

| Attribute | |
|---|---|
| `layers="ndvi fires"` | Move only these layers. Each is given its own `time`; the map's clock and the other layers are left alone. |
| `step="P1D"` | Walk the extent in regular steps (an ISO 8601 duration). |
| `duration="20s"` | How long one full play-through takes. Default: one second per stop, or 20 s across a continuous extent. |
| `loop` | Start again after the last stop. |
| `format="date"`, `date-style`, `time-zone` | Write the current time as a formatted date. |
| `title` | The panel's heading. |

Its stops are the stepped layers' own instants when there are any, so every stop is a real scene. With only `time-field` layers it divides their extent evenly. With no time set, the thumb sits at the end, because that is what the map shows.

The older single-layer forms are unchanged: `layer="…" field="…"` plays one layer's numeric field through `filter-layer`, and `layer="…" times="…"` steps one tile layer's `{time}`.

## React

`<OmWidget>` places your own JSX; it cannot host the built-in widget. React gets the same clock through props, and a small slider component:

```tsx
import { OmMap, OmLayer, OmWidget, OmTimeSlider } from "@nika-js/onlymap/react";

const SCENES = [
  { time: "2024-04-01", src: "/scenes/a.tif" },
  { time: "2024-05-01", src: "/scenes/b.tif" },
];

<OmMap center={[10.3, 49.7]} zoom={9} onTimeChange={(time, timeline) => console.log(time, timeline.layers)}>
  <OmLayer id="ndvi" type="COGLayer" scenes={SCENES} />
  <OmLayer id="fires" type="ScatterplotLayer" data={fires} timeField="detected" getPosition={(d) => [d.lng, d.lat]} />
  <OmWidget position="bottom-start">
    <OmTimeSlider loop />
  </OmWidget>
</OmMap>
```

- `<OmMap time={t} onTimeChange={…}>`: the clock as a prop. If you pass `time`, keep it in state and update it from `onTimeChange`; leave it out and the slider (or `controller.setTime`) owns the clock.
- `<OmTimeSlider layers step duration loop title formatTime />`: play, pause and scrub. `duration` is in milliseconds; `formatTime(time)` writes the label.
- `controller.setTime(t)`, `controller.setTime(t, { layers: ["ndvi"] })`, `controller.getTime()`, `controller.getTimeline()`.
- For a control of your own: `const { timeline } = useOmMap(["time"])` re-renders when the clock or what is on it changes. `clockView(timeline, layerIds | null, step)` gives what the built-in slider shows (`stops`, `time`, `at`, `last`, `shown`); `timeStops(timeline)` gives the stops alone, `stopIndex(stops.instants, timeline.time)` the current one, and `TimePlayer` is the play/pause logic the built-in slider uses.

On a `COGLayer` descriptor, `src` is accepted as the file (deck's own name for it is `geotiff`).

## The timeline

`getTimeline()` returns plain data:

```js
{
  time: "2024-05-20",                       // the clock, or null
  times: ["2024-04-01", "2024-05-01", …],   // the stepped layers' instants, each once
  start: "2024-03-02", end: "2024-07-01",   // the extent of everything on the clock
  layers: [
    { id: "ndvi",  kind: "scenes", own: false, time: "2024-05-20", shown: "2024-05-01", times: […], start, end },
    { id: "fires", kind: "field",  own: false, time: "2024-05-20", shown: "2024-05-20", start, end },
  ],
}
```

`shown` is what the layer has on screen: a stepped layer's instant, or `null` before its first. `own: true` marks a layer with its own `time`; such layers are left out of the top-level `times`, `start` and `end`.

It describes the layers as last resolved. After a time change, read it in `om-time-change` / `onTimeChange`, which fire once the layers have been resolved against the new time.

## COG scenes: switching and memory

Each scene is its own tile layer. When the clock moves to another scene, the scene on screen stays, underneath, until the new scene's tiles for the view have loaded; then it is removed and its tiles are freed. If you step again before the new scene has loaded, the scene that was actually on screen is the one that stays. A scene that never reports its tiles loaded (a file that fails to open) stops holding the previous one after 15 seconds.

Measured on the test page (three small local files, Chromium): with the next file's response delayed by 1.5 s, every read of the map during that time still showed the old scene, and the layer count went 1 → 2 → 1.

What this costs:

- At rest, one scene's tiles are in memory. `max-cache-size` and `max-cache-bytes` apply to that scene.
- During a switch, two scenes' tiles are in memory.
- Stepping through N scenes does not add up: a scene left behind is released. Going back to it opens the file and fetches its tiles again (the browser's HTTP cache may answer).
- Nothing is loaded ahead of time.

A Zarr layer steps the same way: each index is its own layer, and the slice on screen stays until the next has loaded.

A COG whose `src` has `{time}` but no `times` is filled with the time as written. It has no list of scenes, so it does not hold the previous file while the next one opens.

## Not included

- Reading a series' dates from a STAC catalog. Build `scenes` from the items (`properties.datetime` and the asset's `href`) and pass the list.
- Interpolating or cross-fading between scenes; loading the next scene ahead of time.
- A limit on how long a stepped layer keeps showing its last instant.
- A date range (two thumbs) on the clock: it is one instant, with `time-window` per layer.
