# Basemaps

The `basemap` attribute on `<om-map>` selects what renders under your data layers. It accepts a **preset name**, a **MapLibre style URL**, `"maplibre"` (the demo style), or `"none"` (standalone deck.gl canvas). No preset needs a token except the MapTiler ones.

```html
<om-map center="[-122.42, 37.77]" zoom="12" basemap="positron">
  …layers, widgets…
  <om-widget type="basemap-switcher" position="top-right"></om-widget>
</om-map>
```

## Built-in presets

| Name | Provider | Key | Notes |
|---|---|---|---|
| `liberty` | [OpenFreeMap](https://openfreemap.org) | none | Full-detail OSM vector style. No registration, no limits — production use invited. |
| `bright` | OpenFreeMap | none | High-contrast OSM vector style. |
| `positron` | OpenFreeMap | none | Ultra-clean light style — the classic dataviz backdrop. |
| `dark-matter` | [CARTO](https://github.com/CartoDB/basemap-styles) | none | Dark dataviz style. Attribution required (rendered automatically). |
| `voyager` | CARTO | none | Balanced light style with labels. |
| `osm` | [openstreetmap.org](https://operations.osmfoundation.org/policies/tiles/) | none | The classic raster look. **Policy-constrained**: donation-funded, no uptime guarantee; commercial apps should prefer a vector preset or a paid provider. Works from a page opened from disk (`file://`) too: tile requests carry the `X-Requested-With` header OSM asks for from pages that send no Referer — without it, Firefox got a grid of "Access blocked" tiles, and so did Chrome on a hard reload. |
| `satellite` | [EOX Sentinel-2 cloudless](https://cloudless.eox.at) | none | Keyless satellite imagery: the 2016 cloud-free Sentinel-2 mosaic, worldwide. CC BY 4.0, so commercial use is fine with the credit it renders. 10 m imagery: sharp to about zoom 13–14, softer beyond (the map stops fetching at 14 and stretches). For street-level detail or current imagery, use `maptiler-satellite`. |
| `maptiler-streets` / `maptiler-dataviz` / `maptiler-satellite` | [MapTiler](https://docs.maptiler.com/cloud/api/maps/) | **required** | Free tier available; `maptiler-satellite` is sharp, current imagery to street level. |
| `maplibre` | MapLibre demo tiles | none | Country-level outlines only — fine for smoke tests, not production. |

## Switching at runtime

The `basemap` attribute is **live** — write it and the map switches in place, keeping the camera and every deck.gl layer:

```js
document.querySelector("om-map").setAttribute("basemap", "dark-matter");
```

Three equivalent surfaces, same as every action:

```html
<om-widget type="basemap-switcher" options="positron dark-matter liberty osm"></om-widget>
<button data-emit="set-basemap" data-basemap="dark-matter">Dark</button>
<om-behavior on="load" action="set-basemap" basemap="voyager"></om-behavior>
```

Omit `options` and the switcher lists every registered keyless preset. Switching between `none` and a basemap changes the renderer, so it remounts under the hood — still seamless (camera and layers carry over), just heavier than a style swap.

The `basemap-switcher` widget is a **picture picker** — see the next section.

## The picture picker

`<om-widget type="basemap-switcher">` shows a picture of the basemap in use, and opens a gallery of every basemap when it is pressed. It is the same widget it always was (same `options`, same `set-basemap` action, same `position`), with a new default look.

**Closed**, it is an 80 × 80 px rounded square: a picture of the current basemap, its name on a dark gradient along the bottom, and a small layers icon in the corner. **Open**, a 300 px popover holds a 3-column grid of pictures with the name under each. The chosen basemap has a blue ring, a tick and a bold name; up to nine basemaps (three rows) show at once, and a longer list scrolls inside the popover behind a thin scrollbar that is always visible. Picking one switches the basemap and closes the popover, as do Escape, the × and a press anywhere outside it. On a narrow map (under 600 px wide — or when the corner's controls have been folded into the responsive drawer, or the map is too short for the popover) it opens as a **bottom sheet** over a light dim instead, inside the map's own box, so the drawer never clips it.

It sits in the widget layout like every other widget. `position` takes any of the eight slots (the legacy corner names too) and can be changed at run time; in `bottom-end` it stacks above the attribution and clear of the zoom buttons. The popover opens **upward from a bottom slot and downward from a top one**, aligned to the side of the slot, and stays inside the map: it shifts back from an edge, and its grid scrolls in the room there is. While it is open it draws over the widgets in the other slots (a legend in the corner above, say), so nothing covers its pictures or its close button.

```html
<om-map basemap="positron" center="[-122.42, 37.77]" zoom="11">
  <om-widget type="basemap-switcher" position="bottom-end"
             options="positron liberty dark-matter voyager osm satellite"></om-widget>
</om-map>
```

**What visibly changes for a page that already has a `basemap-switcher`:** the small panel with a radio per basemap becomes the picture square (and its popover). Nothing else about the page changes — the same `options` are offered, a pick writes the same `basemap` attribute, `position`, `order`, `fold` and `title` behave as before, and an undo steps the basemap back. The panel's `title` is now the popover's heading. If you want the old panel, add `look="list"`.

| Attribute | |
|---|---|
| `options` | Preset names (and style URLs), space-separated. Default: every registered keyless preset. |
| `basemaps` | Your own entries, a JSON array of `{ "value", "label"?, "thumbnail"?, "tiles"?, "needsKey"? }` — see below. |
| `look` | `gallery` (default), `grid` (the grid alone, for a panel of your own — see "Embed the grid"), or `list` (the radio list the switcher used to be). It can be changed while the page is running (HTML: set the attribute; React: change the prop): the old look is taken away before the new one is drawn. |
| `title` | The heading over the grid (default "Basemap"). |

### Pictures

Each basemap gets a picture, in this order:

1. the entry's own `thumbnail` (an address: same-origin, `https:` or `data:`), or a `thumbnail` on the preset you registered — `OmMap.registerBasemap("brand", { style, label, thumbnail })`;
2. for a built-in preset with a stored picture (`liberty`, `bright`, `positron`, `dark-matter`, `voyager`, `osm`), the small picture that ships with the library (inlined, so it costs no request and works offline). The five vector ones are clean samples: each preset's own style over the same area (the Golden Gate and the Bay), with every place name, road shield and map icon left out, so they compare side by side. `osm` is one standard OpenStreetMap tile of that same area, labels and all. **OpenStreetMap's servers are never asked for a picture**: they answer any request that names no `Referer` (every request from a page opened straight from a file) with an "Access blocked" image, which would show as the basemap. So a basemap you give whose `tiles` template is OpenStreetMap's own (`tile.openstreetmap.org`, or `a.`/`b.`/`c.`/`{s}.` in front of it, in any letter case) shows this stored picture too, unless it has a `thumbnail` of its own; a lookalike host (`tile.openstreetmap.fr`, `tile.openstreetmap.org.example.test`) is not OpenStreetMap's and keeps the live tile below Regenerate them with `npm run gen:basemap-thumbs` (dev/gen-basemap-thumbs.ts). The map data in them is © OpenStreetMap contributors (ODbL); the credit is recorded in `THIRD-PARTY-LICENSES.md`;
3. for any other raster basemap (an inline style whose source is raster tiles — `satellite`, your own), **one tile at the map's current centre, about two zoom levels out from the map's** — or, for a basemap given as a style URL, the entry's `tiles` template (`https://…/{z}/{x}/{y}.png`);
4. otherwise a plain neutral swatch.

The pictures are requested **when the popover first opens**, not before; while it is closed the page makes at most the one request for the closed square's own picture. Option names wrap at word boundaries only: a single word too wide for its cell shrinks a little and then ends in an ellipsis, with the whole name in its `title` and the button's `aria-label`. A picture that fails to load is dropped and the swatch shows through (a strict `img-src` policy that refuses `data:` pictures just gets swatches). A basemap that needs a key the page has not supplied — a keyed preset (`maptiler-*`) with no `basemap-key` / `configureBasemap`, or an entry marked `"needsKey": true` — carries a small **Needs key** badge.

```html
<om-widget type="basemap-switcher" position="top-end" options="positron satellite"
           basemaps='[
             {"value": "https://tiles.example.org/styles/night.json", "label": "Night", "thumbnail": "/img/night.png"},
             {"value": "https://tiles.example.org/styles/survey.json", "label": "Survey", "tiles": "https://tiles.example.org/survey/{z}/{x}/{y}.png"},
             {"value": "https://api.example.org/styles/private.json", "label": "Private", "needsKey": true}
           ]'></om-widget>
```

An entry for a value already in `options` refines it (its label, picture, key flag) instead of adding a second one. With `basemaps` and no `options` the picker offers only those entries.

### Hosted maps and keyed URLs

A hosting platform that adds a key to a style or tile URL (NIKA's hosted maps do, for CARTO) rewrites **whole-URL attributes** of an element it has marked (`data-nika-key="carto"`) — it cannot see inside a JSON attribute. So an entry can point at attributes of the same widget instead of carrying the URL:

```html
<om-widget type="basemap-switcher" position="bottom-end" data-nika-key="carto"
           basemaps='[
             {"value": "@basemap-style-1", "label": "Night",  "thumbnail": "@basemap-thumbnail-1"},
             {"value": "@basemap-style-2", "label": "Survey", "tiles": "@basemap-tiles-2"}
           ]'
           basemap-style-1="https://tiles.example.org/styles/night.json"
           basemap-thumbnail-1="https://tiles.example.org/thumbs/night.png"
           basemap-style-2="https://tiles.example.org/styles/survey.json"
           basemap-tiles-2="https://tiles.example.org/survey/{z}/{x}/{y}.png"></om-widget>
```

- **`"@name"`** in `value`, `thumbnail` or `tiles` means "the value of this widget's attribute `name`". A reference to an attribute that is not there leaves that entry (or just that picture) out, and says so once in the console; validation reports it.
- **Positional attributes.** An entry with no `value`, `thumbnail` or `tiles` of its own takes `basemap-style-N`, `basemap-thumbnail-N` and `basemap-tiles-N` for its place N (1-based) in `basemaps` — an unusable entry before it (`null`, a number) keeps its place, so entry i always takes `basemap-*-(i+1)` — so `basemaps='[{"label": "Night"}, {"label": "Survey"}]'` with `basemap-style-1` and `basemap-style-2` works too. This is the shape the QGIS exporter writes (`basemap-style-1`, `basemap-style-2`, …).
- **Each option keeps its source.** An option is tied to the entry it came from (its place in `basemaps`, or its name in `options`), and its picture and the style a pick emits are worked out from that source alone when they are used — never from the list as a whole. Two entries that come to name the same style after a rewrite stay two options until the picker refreshes (each answers for its own attributes), and a list reordered or edited in the same moment cannot make a picture pick another entry: each option remembers its entry's place and raw text, and a pick whose entry has since moved, been edited or gone is not sent — the picker refreshes to what is there now and stays open.
- **Read when used.** The attributes are read each time the picker works out its options and again when one changes, never cached from the first parse — so the URL a platform wrote is the URL that is requested (the style on a pick, the picture when the popover opens). Nothing is requested without it.
- **React** has no server-side rewrite: put the URLs straight in the props (`basemaps={[{ value, thumbnail, tiles }]}`). The attribute form is for HTML a platform rewrites.

### Keyboard and screen readers

The square is a button with `aria-haspopup` and `aria-expanded`. The grid is a `radiogroup` of labelled `radio` buttons (the label includes ", needs key" where it applies). Focus goes to the chosen basemap when the popover opens and back to the square when it closes; the arrow keys move between the pictures (Up and Down by a row, Home and End to the ends), Enter or Space picks, Tab out of the popover closes it.

## Open it from anywhere

The popover's open/closed state belongs to the map, so anything can drive it.

```html
<!-- any button on the page: the map's own emit -->
<button onclick="document.querySelector('om-map').emit('toggle-basemap-picker')">Basemap…</button>

<!-- a widget of your own, no script -->
<om-widget position="top-start"><button data-emit="open-basemap-picker">Change the basemap</button></om-widget>

<!-- a behavior or a story step -->
<om-behavior on="load" action="open-basemap-picker"></om-behavior>
```

| | HTML | React / `MapController` |
|---|---|---|
| Open | `open-basemap-picker` action | `controller.openBasemapPicker()`, `useBasemapPicker().open()` |
| Close | `close-basemap-picker` action | `controller.closeBasemapPicker()`, `.close()` |
| Toggle | `toggle-basemap-picker` action | `controller.toggleBasemapPicker()`, `.toggle()` |
| Is it open | — | `controller.isBasemapPickerOpen()`, `.isOpen` |
| Hear it | `om-basemap-picker-open` / `om-basemap-picker-close` events on `<om-map>` (bubbling, `detail: { open }`); `om-basemap-picker-change` on one `<om-widget>` (not bubbling — that picker only) | `<OmWidget onOpenChange>` (that widget only), `controller.onBasemapPickerChange(fn)` (any picker on the map) |
| Hear the basemap change | `om-basemap-changed` event, `detail: { basemap }` — however it was changed (a pick, an action, a hand edit, undo, a story step) | `<OmMap onBasemapChange>` |
| Read / set the basemap | `getAttribute("basemap")`, `emit("set-basemap", { basemap })` | `controller.getBasemap()` / `.setBasemap(name)`, `useBasemapPicker().basemap` / `.setBasemap()` |

**Several pickers on one map.** A map shows one popover at a time: pressing a square opens its picker and closes any other. A programmatic open with no name opens **the picker that mounted first** (the first in the page's markup, on a static page); to be certain which, give each `<om-widget>` an `id` and name it: `emit("open-basemap-picker", { widget: "settings-picker" })` (also `toggle-`), `controller.openBasemapPicker("settings-picker")`, `useBasemapPicker().open("settings-picker")`. A widget moved to another `<om-map>` is driven by the map it is on now; a move within one map keeps it; a widget moved out of every map (into the body) lets go of the old map at once, and works again when put back in one. In React, `id` on `<OmWidget>` is what names it. Focus stays on the chosen picture when an open picker is moved (a slot change, or any DOM move, even one that changes nothing on screen) or switches between popover and sheet. The phone sheet follows the widget's hidden state: hide-all (`widgets-hidden`, React `widgetsHidden`) hides it, stops it taking clicks, and makes Escape and outside presses do nothing (the picker stays open, out of sight), and it sits inside the map's widget layer, so layer-wide styling (the `--om-widget-opacity` token, say) reaches it too.

Opening is not a change to the document: it is not undoable and not part of the saved session (a basemap *pick* is both). With no `basemap-switcher` on the map, `open-basemap-picker` warns once and does nothing. A press outside the popover closes it, and the click that follows on a toggle button of your own does not reopen it. Open and close happen in order, each applied before its event is published: `isBasemapPickerOpen()`, the hook's `isOpen` and `aria-expanded` always show what is applied, and a listener sees the picker already open (or already closed). On a switch from one picker to another the first closes (close event, `isOpen` false), then the second opens (open event, `isOpen` true). A picker that is asked to close before it was shown is never shown (no pictures requested, no focus taken), and an "open" event is dropped — with no "close" owed — when the picker it describes was hidden or torn down (say, moved out of the map by its own open listener) before the event went out. A handler that closes the picker as it opens leaves it closed, and the events arrive open, then close. When a popover opened by code closes, focus goes back to the element that had it, else the square, else the responsive drawer's toggle (a phone's square sits in a closed drawer).

React:

```tsx
import { OmMap, OmWidget, useBasemapPicker } from "@nika-js/onlymap/react";

function BasemapButton() {
  const picker = useBasemapPicker();            // inside <OmMap>; outside, pass { controller }
  return (
    <button onClick={picker.toggle} aria-expanded={picker.isOpen}>
      Basemap: {picker.basemap}
    </button>
  );
}

<OmMap basemap={basemap} onBasemapChange={(b) => setBasemap(b ?? "positron")}>
  <OmWidget type="basemap-switcher" position="bottom-end" options={["positron", "liberty", "dark-matter"]} onBasemapChange={setBasemap} />
  <BasemapButton />
</OmMap>
```

`useBasemapPicker({ controller?, options?, basemaps? })` returns `{ open, close, toggle, isOpen, basemap, setBasemap, options }`; `options` lists the basemaps (with `label`, `thumbnail`, `needsKey`) from the `options` / `basemaps` you give it — the same spelling the widget takes — or every keyless preset.

## Embed the grid

The same grid — pictures, ring and tick, keyboard, the lot — can sit inside a panel of your own instead of a corner of the map: a settings dialog, a sidebar, a toolbar. It is always shown (it is not a popover), follows the map's basemap however it changes, and a pick runs `set-basemap`.

HTML, a grid outside the map:

```html
<div id="settings"></div>
<script type="module">
  import { OmMap } from "@nika-js/onlymap";
  const gallery = OmMap.mountBasemapGallery(
    document.getElementById("settings"),     // any element
    document.querySelector("om-map"),        // the map it drives
    { options: "positron liberty dark-matter satellite", title: "Style" },
  );
  // gallery.update({ options: "positron voyager" }); gallery.destroy();
</script>
```

HTML, a grid inside the map's own markup — a widget with the `grid` look, placed by hand (`position="manual"`, or any slot):

```html
<om-widget type="basemap-switcher" look="grid" position="manual" options="positron liberty"
           style="position: absolute; left: 12px; top: 12px"></om-widget>
```

React, the grid in an app sidebar outside the map (pass the controller from the map's ref), or inside `<OmMap>` with no `controller`:

```tsx
import { OmMap, OmBasemapGallery, type OmMapHandle } from "@nika-js/onlymap/react";

function App() {
  const [map, setMap] = useState<OmMapHandle | null>(null);
  return (
    <>
      <aside><OmBasemapGallery controller={map} options={["positron", "liberty", "voyager"]} title="Style" /></aside>
      <OmMap ref={setMap} basemap={basemap} onBasemapChange={(b) => setBasemap(b ?? "positron")} />
    </>
  );
}
```

On a controller, a pick calls `controller.setBasemap(name)`, which `<OmMap onBasemapChange>` reports — keep your `basemap` state in step there. If you would rather draw the grid yourself, `useBasemapPicker()` gives you the options, the current basemap and `setBasemap`.

## MapTiler: keys and custom-edited styles

MapTiler keys are **publishable, origin-restricted client keys** — they belong in page source (restrict them to your domains in the MapTiler dashboard). Two ways to supply one:

```html
<om-map basemap="maptiler-dataviz" basemap-key="YOUR_KEY">
```
```js
OmMap.configureBasemap({ maptilerKey: "YOUR_KEY" });   // once, covers every maptiler-* preset
```

To **customize a basemap visually**, use MapTiler's Customize editor: pick a base style, edit colors/fonts/labels in the browser (it's editing MapLibre style JSON under the hood), save — you get a style URL for your edited style. Use it directly, or give it a name:

```html
<om-map basemap="https://api.maptiler.com/maps/YOUR_STYLE_ID/style.json?key=YOUR_KEY">
```
```js
OmMap.registerBasemap("brand", {
  style: "https://api.maptiler.com/maps/YOUR_STYLE_ID/style.json?key={key}",
  label: "Brand",
  requiresKey: "maptiler",
});
```

## Register your own

`OmMap.registerBasemap(name, preset)` takes any MapLibre style URL **or inline style object** — self-hosted styles, other providers, or JSON-level edits of a preset:

```js
const style = await (await fetch("https://tiles.openfreemap.org/styles/positron")).json();
style.layers.find((l) => l.id === "background").paint["background-color"] = "#f4efe9";
OmMap.registerBasemap("warm-positron", { style, label: "Warm Positron" });
```

Registered names show up in the switcher widget, validation, and (after `npx @nika-js/onlymap init` regeneration in your own tooling) autocomplete. Give a preset a `thumbnail` (an address) and the picture picker shows it; a raster preset needs none (and a preset drawn from OpenStreetMap's own tile server gets the stored OpenStreetMap picture).

## Attribution

Map data providers require attribution — OSM, OpenFreeMap, and CARTO all carry it in their style sources, and OnlyMapJS renders MapLibre's compact attribution control automatically whenever a basemap is active. Preset-level `attribution` text is appended. The control is an in-flow member of the managed `bottom-end` slot in both HTML and React, so widgets placed there stack above it instead of covering it. It remains visible during hide-all and prevents its slot from collision-dimming. If you render your own credits, opt out with `attribution="false"` on `<om-map>` — but make sure your replacement satisfies the provider's terms.

## Validation

A typo'd preset name or a keyed preset without a key is a **validation error** (the live map falls back to the demo style so it still renders): `OmMap.validate(html)` lists the registered names or the two key routes in the `fix`.

## React

Same contract on the adapter: `<OmMap basemap="positron" basemapKey="…">` — changing the `basemap` prop switches live (style-only changes keep camera + layers). `<OmWidget type="basemap-switcher" onBasemapChange={setBasemap}>` is the same picture picker the HTML widget is (it renders the same implementation), with `options`, `basemaps`, `look` and `title` as props; `useBasemapPicker()` and `<OmBasemapGallery>` open it and embed its grid (see above). `set-basemap` is not dispatched on the programmatic front-end — use the prop or `controller.setBasemap(name)`.
