# Map stories — guided tours as markup

A story turns a map into a narrated sequence: fly here, reveal this, highlight that — authored declaratively, played back with a scrubber, and testable like everything else. Runnable example: [`examples/features/stories/build-a-map-story.html`](../examples/features/stories/build-a-map-story.html).

## The one rule

**The map describes a scene; the story describes intent over time about that scene.** `<om-story>` is a *sibling* of your layers, never a container — steps reference elements by id, and a step that contains an element is a validation **error**. Delete the story and the map is byte-for-byte the same map.

```html
<om-map center="[-122.35, 37.85]" zoom="10" basemap="maplibre">
  <om-layer id="regions" ...></om-layer>             <!-- a complete, ordinary map -->
  <om-overlay id="chapter" visible="false">…</om-overlay>

  <om-story id="tour" interrupt="pause">
    <om-step duration="3s" action="fly-to" center="[-122.44, 37.78]" zoom="12" curve></om-step>
    <om-step duration="4s" action="show-overlay" target="chapter" parallel delay="1500ms"></om-step>
    <om-step duration="2s" action="hide-overlay" target="chapter" delay="1s"></om-step>
    <om-step duration="2s" action="toggle-layer" layer="regions" visible="true"></om-step>
  </om-story>

  <om-widget type="player" story="tour" position="bottom-left"></om-widget>
</om-map>
```

## Steps

A step is `action="…"` plus payload attributes — the **same actions, same kebab-case payload rule** as `<om-behavior>` and `data-emit` buttons. Anything an action can do, a step can do, including your own `OmMap.registerAction` actions.

Timing attributes (everything else rides into the payload):

| Attribute | Meaning |
|---|---|
| `duration` | How long the step's animation runs (`"3s"`, `"800ms"`). Also passed to the action — so a `fly-to` step's camera ease matches its slot. `0`/omitted = instantaneous. |
| `delay` | Stagger before the step starts. |
| `parallel` | Start with the *previous step* instead of after everything so far (concurrent camera + reveal is the classic use). |

Sequential steps wait for **everything** before them to finish — a short `parallel` step never drags the next step into the middle of a longer one.

**Write declarative payloads.** Seeking replays steps, so a step should *set* state, not flip it: `action="toggle-layer" layer="bikes" visible="true"` (sets), not a bare toggle. Custom actions replay on seek but can't be rewound — the library warns once.

## Playback control

Playback is three actions — `story-play`, `story-pause`, `story-seek {story, t}` — so every dispatch surface works:

- **Attributes:** `autoplay` (starts after `om-map-ready`), `loop`.
- **The built-in player:** `<om-widget type="player" story="tour">` — play/pause, seek bar, elapsed/total. It's dumb chrome: it emits the three actions and re-renders off the story's `om-story-tick` events, so replacing it is just your own `data-emit` buttons: `<button data-emit="story-play" data-story="tour">▶</button>`.
- **Behaviors:** `<om-behavior on="click" layer="regions" action="story-play" story="tour">` — click to start a tour.
- **Script:** `storyEl.play() / pause() / seek(ms)`, plus `state`, `currentTime`, `duration` properties and the `om-story-tick` event.

**One active story per map** — playing story B pauses story A. **`interrupt="pause"`** (the default) pauses playback when the user grabs the map (pointer-down or wheel); `interrupt="ignore"` opts out.

## Seeking (the scrub model)

`seek(T)` restores the story's captured initial state, then applies the *final* state of every step starting **before** T, instantly. `seek(0)` therefore means "pristine start"; seeking to the very end applies everything. Scrubbing is step-granular — a seek into the middle of a 3s camera flight lands at the flight's end state, not 40% along it.

Initial-state capture happens on first play, from the attributes the built-in-action steps will touch (layer visibility, overlay visibility, highlights, filter ranges) plus the camera. That's why declarative payloads matter: the library can know what to snapshot by reading them.

## Testing stories

Deterministic, headless, no timers to race ([testing guide](testing.md)):

```js
const h = await mountForTest(myPageHtml);
const story = h.story("tour");
await story.advance(2100);                          // manual clock — exact, rAF never runs
expect(overlay.getAttribute("visible")).toBe("true");
await story.seek(0);
expect(overlay.getAttribute("visible")).toBe("false");
```

`h.story(id).advance(ms)` drives the clock manually; `play/pause/seek/state/currentTime/duration` mirror the element API.

## Effect verbs

Three intent-level verbs, usable as step shorthands (`<om-step fade layer="regions" duration="1s">`) or as plain actions from behaviors and buttons (`data-emit="pulse" data-layer="quakes"`):

| Verb | What it does | Mechanics |
|---|---|---|
| `fade` | Animate the layer's opacity to `to` (default 1) over `duration`. Start a reveal layer at `opacity="0"`. | attribute + GPU transition — fully scrub-restorable |
| `pulse` | Attention oscillation (opacity 1 → 0.3 → 1, `cycles` ≈ duration/600ms) | per-frame channel, cleared cleanly at the end |
| `trace` | Progressive draw along a `TripsLayer`'s timestamps; the finished trail holds | per-frame `currentTime` sweep |
| `trace` + `feature-id` | **One feature draws itself on** — inside its own multi-feature layer (Polygon/MultiPolygon outline, or LineString) | see below |
| `populate` | **Rows drop in one by one** — the layer fills up over `duration` | filterRange sweep on the always-mounted GPU filter |

Whole-layer `trace` needs per-vertex time, which is TripsLayer's purpose — give it `get-path`/`get-timestamps` data and start `current-time` below the first timestamp. All verbs honor `prefers-reduced-motion` by jumping to the final state.

### Per-feature trace: `trace layer="regions" feature-id="mission"`

```html
<om-step duration="3s" trace layer="regions" feature-id="mission"></om-step>
```

The Mission polygon's outline draws itself around the perimeter (75% of the slot, at uniform speed — timestamps are synthesized from cumulative distance), then the real feature reappears as the outline dissolves. Everything underneath is runtime-managed and removed afterward: the target feature is hidden by swapping the layer's data to "everyone else" through the per-frame channel (the other features are untouched, and your markup never changes), and the outline is a temporary `TripsLayer` element the runtime appends and deletes — it never appears in the legend or `ctx.layers`. Optional `color="[255, 120, 40]"` styles the outline.

**Parallel traces compose.** Fire a trace for every feature in the same beat and they all draw at once — the hides accumulate (the layer shows the union of "everyone else", i.e. nothing, while all outlines draw) and each feature reveals independently as its own trace finishes:

```html
<om-step duration="3s" trace layer="regions" feature-id="north-beach" parallel></om-step>
<om-step duration="3s" trace layer="regions" feature-id="mission" parallel></om-step>
<om-step duration="3s" trace layer="regions" feature-id="sunset" parallel></om-step>
```

Start the layer at `visible="false"` and turn it on in the same beat for a "draws itself onto an empty map" opening.

It's also a plain action, so **click-to-trace** is one line — clicking any polygon in the layer makes it draw itself:

```html
<om-behavior on="click" layer="regions" action="trace" duration="2s"></om-behavior>
```

One honest limit: point features have no outline to trace, so they fall back to `fade`. Scrubbing a story mid-trace cleans up the temp layer and every patch.

### Populate: `populate layer="bikes"`

```html
<om-step duration="2500ms" populate layer="bikes"></om-step>
```

The layer's rows appear one by one until it's fully populated — each frame only moves the GPU filter's range bound (a uniform update, no data re-upload), and the patch clears itself so the layer ends on its authored props. Appearance **order**:

- the layer's own `filter-field`, if it has one — the sweep runs over the *authored* range, so rows appear in filter order and the end state *is* the authored filter (racks with `filter-field="size" filter-range="[0, 5]"` populate small-to-large, and anything outside the range stays correctly hidden);
- `field="capacity"` in the payload — order by any numeric field without authoring a filter;
- neither — data order.

Works from every dispatch surface, e.g. populate on load: `<om-behavior on="load" action="populate" layer="bikes" duration="3s">`. GeoJSON layers need an authored `filter-field` to populate (a live composite can't take a runtime filter accessor); without one it warns and falls back to `fade`.

## Sharp flybys over 3D tiles

A flyby over a `Tile3DLayer` (photogrammetry, Google Photorealistic 3D Tiles) normally refines from blurry to sharp as tiles stream in. Two attributes fix this, and they compose:

- **`<om-story warm-tiles>`** pre-fetches and parses every tileset's tiles along the story's fly-to route in the background as soon as the page loads — a light route flies sharp with no other change. Completion fires `om-tiles-warmed` on `<om-map>`.
- **`<om-story paced>`** makes playback *load-paced*: the story steps its own clock frame by frame (`paced="60"` sets the story-fps, default 30), drives the camera itself along the fly-to route, and never advances a frame while any tileset is still refining. **No frame ever shows unrefined tiles — wall-clock stretches instead.** Playback is not real-time, so use it where the output matters more than the wait: recorded takes (screen capture the paced run) or very heavy tilesets, where no amount of pre-warming fits the whole flight in cache. Warm first (`warm-tiles paced`) and each paced frame waits far less.

Each paced frame emits `om-paced-tick` on the story (`detail = {t, waitedMs}`); `waitedMs > 0` means that frame paused for tiles — the hook for a "waiting for tiles" progress UI or a recorder. Two paced-run rules: only `fly-to` steps steer the camera (data-dependent camera steps like `zoom-to-feature` are skipped, with a console warning), and user gestures don't pause playback — pause via the player widget or the `story-pause` action.

Effect verbs animate on the **story clock** during a paced run: `fade`, `pulse`, `trace`, and `populate` are evaluated as functions of story time, so a 2 s trace spans exactly 2 s of output frames — half-drawn outlines and mid-fade opacities land in the frames exactly as authored, however long each frame takes to capture. (One exception: `trace follow` is skipped while the story drives the camera — the paced route owns it.)

Paced frames also wait for the **basemap** to settle — camera done, tiles loaded, label placement converged — so recorded basemap takes carry their labels on every frame, not just static ones. For exactly reproducible first frames, author a start camera (`center`/`zoom` on `<om-map>`): without one, the initial pose is "wherever the camera is at first capture", which can land differently between runs.

### Recording a story to video

```bash
npm install --save-dev playwright && npx playwright install chromium
npx onlymapjs record map.html --out flyby.mp4
```

`record` plays the story load-paced in an isolated headless Chromium and writes a video in which **every frame's 3D tiles are fully refined** — one screenshot per story frame (widgets, overlays, and provider attribution all included), assembled with ffmpeg when installed (H.264 `.mp4` or VP9 `.webm`; without ffmpeg you get the PNG frame directory plus the exact ffmpeg command to run). Options: `--story <id>`, `--fps <n>` (story-fps, default the story's `paced` value or 30), `--width`/`--height`/`--scale` (e.g. `--scale 2` for retina frames), `--gpu` (hardware rendering — headless Chromium defaults to software GL, and the real GPU measured ~3× shorter tile holds on Google Photorealistic 3D Tiles; recommended for heavy scenes), `--keep-frames`, `--timeout <s>`, `--max-hold <s>`. A `loop` story records a single pass; a `warm-tiles` story waits for the pre-load first so per-frame holds are short. Frames captured before a deadline hit are kept in `<out>.frames/` for salvage (the printed ffmpeg command assembles the partial take).

On very heavy tilesets, watch the per-frame hold in the progress line: each paced frame waits at most `paced-max-hold` (an `<om-story>` attribute, default 10s; the CLI's `--max-hold <s>` sets it) before advancing anyway, so frames that keep hitting the cap may carry residual blur. Raise the cap — or pass `--max-hold none` (`paced-max-hold="none"`) to remove it entirely — for a guaranteed-sharp take; the recording just takes longer (with `none`, only the overall `--timeout` bounds the run). Like `check-layout`, it executes the page's scripts — only run it on manifests you trust, and point it at a browser-runnable manifest (one that imports `@nika-js/onlymap`, not raw `.ts`).

Building your own recorder instead? `storyEl.setPacedCapture(async (tick) => { … })` is the seam the CLI uses: called once per paced frame after the frame is fully refined, and the story **does not advance until your promise resolves** — so `await mapEl.snapshot()` or an out-of-band screenshot is race-free by construction. The frame's `om-paced-tick` fires after your capture completes; the tick that arrives in the `"ended"` state means every frame was captured. (`snapshot()` is canvas-only — remember to render provider attribution into exported frames yourself.)

## In React (and `MapController`)

The same stories run on the programmatic front-end, through the same engine: `<OmStory story={…}>`, `useOmStory()` and `<OmStoryPlayer>` in React, `controller.story(descriptor)` without it. A step is an `<om-step>`'s attributes as a camelCase object:

```tsx
<OmStory story={{ id: "tour", steps: [
  { action: "fly-to", center: [-122.5, 37.8], zoom: 13, duration: "2s" },
  { action: "show-overlay", target: "intro", duration: "1s" },
  { trace: true, layer: "route", duration: 3000 },
] }} />
<OmStoryPlayer story="tour" />
```

Seeking, paced playback, the effect verbs and `warm-tiles` behave as they do here, and a seeked frame renders the same pixels as the `<om-story>` version. Steps that change a layer or the scene are laid over the application's props rather than written into its state; overlays are the application's to render, from `useOmStory().overlays`. Full reference: [react.md](react.md#stories-omstory-useomstory-omstoryplayer).

## Animation primitives (usable without stories)

- **Camera:** `map.flyTo(coords, zoom, { duration, curve })`, or the `fly-to` action (`center`/`zoom`/`pitch`/`bearing`/`duration`/`curve`) from any behavior or button; `zoom-to-feature` accepts `duration` too. `prefers-reduced-motion` is honored in both renderer modes — moves become instant, final state identical.
- **Layer props:** `transition="get-fill-color 800ms, get-radius 400ms"` GPU-animates prop changes; on a live layer, `transition="get-position 300ms"` makes entities glide between updates.

## Not yet (honestly)

Mid-step scrub interpolation; simultaneous multi-story playback; video export (app-level — use screen capture).
