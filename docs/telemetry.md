# Telemetry

OnlyMapJS reports **one usage snapshot per map, per page load** — sent when a map reaches `ready`, whether the map is an `<om-map>` element, a React `<OmMap>` or a `MapController` (`frontend` says which) — and, separately, **errors caused by the library's own code**. This page documents exactly what is (and is not) collected, and how to turn it off.

> **Status: active.** Reports go to the first-party endpoint `https://om-api.nika.eco/v1/t` (never to a third-party domain from your pages). Disclosure lives in the license (LICENSE.md §11). Both opt-outs below are always honored.

## What a snapshot contains

The payload is **deployment-scoped**: it describes the page's use of the library, never the visitor. The one field about a person is [`devId`](#devid--counting-developers-on-their-own-machine-only), and it exists only on a developer's own machine, never on a published page.

```jsonc
{
  "event": "map_ready",
  "pageLoadId": "…",            // random UUID per page load — dedups retries; dies with the page
  "mapId": "…" | null,           // the authored map-id attribute (see below)
  "version": "0.2.3",
  "plan": "free", "keyId": null,       // the licence in effect: a verified key's plan and key id, else "free" and null
  "origin": "dashboard.example.com",   // hostname ONLY — never the path or query
  "platform": "web",                   // "ios"/"android" when a native adapter declares it
  "appId": null,                       // packaged-app id from native build metadata; replaces origin when set
  "generator": null | "qgis2webmap/0.3.4",  // the tool that wrote the page, if it declared itself (see below)
  "frontend": "html",                  // html | react | programmatic
  "renderer": "maplibre" | "standalone",
  "dev": false,                        // true for a web page on localhost / *.local; not for a packaged app (rule 3)
  "automated": false,                  // true when a script drives the page: a browser test, a test runner's DOM
  "devId": null,                       // a random id on a developer's local dev server ONLY — see below; null everywhere else
  "layers": [ { "type": "ScatterplotLayer", "rows": 1200, "streaming": false, "refresh": false } ],
  "story": { "steps": 7 } | null,
  "widgets": ["legend", "basemap-switcher"],  // widget types only
  "draw": false, "undoRedo": false
}
```

What is **never** collected: page paths or URLs, your data or its contents, coordinates, IP addresses in the payload, cookies, or any identifier for the people who view your maps. Nothing is stored in a visitor's browser. `pageLoadId` is regenerated on every page load and cannot link visits. Snapshots are also never sent from `headless` maps, so test suites stay silent; a test that drives a real browser reports `automated: true`, so it is not counted as use.

## `devId` — counting developers, on their own machine only

Every page a developer runs locally reports the same hostname, `localhost`, so without an id all developers look like one. To count how many people build with the library, a report from a **local dev server** carries a `devId`: a random UUID the library keeps in that browser's `localStorage` (key `onlymapjs:dev-id`).

It is created only when **all** of these hold, and is `null` otherwise:

- the page is served over `http(s)` from `localhost`, `127.x.x.x` or `[::1]` **with a port** (`http://localhost:5173`);
- a person is using the browser (`automated` is `false`);
- the page is not a packaged app: not Electron, not on a phone or tablet, and nothing has declared a platform or app id.

So it is never created on a published site, on a private-network host, on a page opened from disk (`file://`), in a mobile app, or in an app that declares itself, and **the people who view a published map are never given one**. The server checks again and drops an id that arrives from a host that is not `localhost`, `127.x.x.x` or `[::1]`, from a declared app, or from an automated run.

The id is random: it is not derived from the machine, the browser or the network, and it is not shared between local origins (another port gets another id). Where storage is blocked there is no id; nothing is used in its place. It identifies a browser profile on a development machine, not a named person, and it is the only thing OnlyMapJS stores for telemetry.

One case to know about: a tool or desktop app that serves OnlyMap pages to its users on a local port (a notebook, a local preview server, an app shell with its own local server) looks the same as a dev server, so its users would get an id. If you ship one, declare the app (`OmMap.configureTelemetry({ appId: "com.example.app" })`) or turn telemetry off in the pages it serves.

**To drop it:** turn telemetry off globally (below) and the stored id is deleted; turning telemetry on again starts a new one. Clearing the site data for the local origin does the same. A per-map `telemetry="off"` sends nothing and reads nothing, but does not delete an id that another map on the same local origin created.

## `generator` — which tool wrote the page

A tool that *writes* OnlyMap pages (an exporter, a plugin) can say so, so usage can be told apart from hand-written pages:

```html
<meta name="onlymap-generator" content="qgis2webmap/0.3.4">
```

or `OmMap.configureTelemetry({ generator: "qgis2webmap/0.3.4" })` for programmatic hosts. It is a label for the artifact — the tool's name and optionally its version, lowercase, at most 40 characters — in the same category as `map-id`: author-assigned, never about a visitor. Anything not shaped like that is dropped, on the page and again at the server. A page that declares nothing reports `null`. A page opts out the same way as everything else here (`telemetry="off"`), or by not declaring one.

## Library-error reporting

Unexpected exceptions **from the library's own code** — never your page scripts, never other libraries (the error must have been **thrown in** OnlyMapJS's own files — an exception thrown by your callback or accessor is yours, even though the library called it — and only where those files can be told from yours: the package's own `dist/` loaded from a CDN or served with its package path, or the single-file standalone bundle. In an application bundle, where a bundler mixes the library into your app's own files, they cannot be told apart, so **no error is reported at all**), and never manifest/validation mistakes (those are surfaced to you in the dev error panel instead) — are reported so bugs get fixed:

```jsonc
{
  "event": "library_error",
  "pageLoadId": "…", "version": "0.2.3",
  "origin": "dashboard.example.com",       // hostname only
  "dev": false,
  "signature": "…",                         // hash of message + top frame — the grouping key
  "message": "…",                           // truncated; query strings stripped
  "frames": ["…"],                          // top library-code stack lines; query strings stripped
  "ua": "…"                                 // browser user-agent string
}
```

Stacks are scrubbed before sending: query strings are stripped from every URL (they can carry keys), and no manifest content, layer data, or accessor source is ever included. At most one report per distinct error per page load, capped at five per page. The same opt-outs below disable error reporting — one switch, no fine print.

## `map-id` — identifying the map, not the visitor

An optional authored attribute:

```html
<om-map map-id="0f2c6a1e-88f7-4c3e-9d41-7b1f3f9f2ab7" ...>
```

In React it is the `mapId` prop (`<OmMap mapId="…">`), on a `MapController` the `mapId` option.

It identifies the **map artifact** — the same id on every visit by every visitor — so usage can distinguish "one popular dashboard" from "many different maps". It is the same category as an analytics measurement id in page source: author-controlled, nothing stored on the visitor's device. **Opt out by deleting or changing it**; it is never required, and validation never asks for it. The VS Code `!map` snippet generates one automatically.

## Links back to nikaplanet.com

The attribution badge, the row-cap and expired-key notices and the licence-limit messages link to nikaplanet.com. Those links carry fixed tags — `utm_source=onlymap-js`, `utm_medium` (`badge`, `quota-notice`, `expired-notice` or `license-error`), `utm_content` (the library version) and, when the page declared a [`generator`](#generator--which-tool-wrote-the-page), `utm_campaign` (the tool's name) — so a visit can be traced to the surface that was clicked and the tool that made the page. Nothing about your page goes into the link: no hostname, path or map content. They are ordinary links followed only when someone clicks; `telemetry="off"` does not change them, because they send nothing until clicked.

## Opting out

```ts
OmMap.configureTelemetry({ disabled: true });   // global — kills usage snapshots AND error reports, and deletes a stored devId
```

```html
<om-map telemetry="off" ...>                    <!-- per map -->
```

```tsx
<OmMap telemetry="off" ...>                     {/* per map, React; new MapController(el, { telemetry: "off" }) */}
```

A headless map (`<OmMap headless>`, `mountForTest`) never reports, so test suites send nothing.

Clearing the endpoint (`OmMap.configureTelemetry({ endpoint: undefined })`) is a third, equivalent switch: no endpoint, no network.

## The binding rules

These are design constraints, not promises of restraint:

1. **Telemetry never affects function.** Nothing in the library waits on, retries, or reacts to a report; sends are fire-and-forget (`navigator.sendBeacon`) and silent on failure. Error reporting can never itself throw into your page.
2. **No endpoint, no network.** The send layer is a no-op when the endpoint is cleared.
3. **Dev-context geography only.** Only `dev: true` reports (a developer's own localhost) are GeoIP-resolved at the server — to a country code, with the IP discarded unwritten. Production reports are never GeoIP'd and visitor IPs are never stored. A packaged app is not a dev context, whatever host its WebView serves pages from: one that declares a platform or app id never is (the server enforces this as well), and one that declares nothing is recognised by its address (a custom scheme such as `capacitor://localhost`, a loopback host with no port, a loopback host on a phone or tablet, or Electron). A desktop app that declares nothing and serves its pages on a local port cannot be told from a dev server, so declare its app id.
4. **Nothing is stored on a map's viewers.** The only stored value is `devId`, and only on a developer's own local dev server. The id is read after every opt-out has been checked, so a map with telemetry off never touches storage.
