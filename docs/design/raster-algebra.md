# Raster band algebra (NDVI-style band math) — design

> **Status: DESIGN, DECISIONS MADE** (2026-12-11). Adam accepted every
> recommendation (D1–D7), with D4 as revised after checking real Sentinel-2
> files. Nothing here is implemented yet. Grounded
> against the `feature/state-sidecar` tree after the 0.15.0 upgrade (commit
> 2f6cfc1, release 6ade091): deck.gl 9.4.2, `@developmentseed/deck.gl-geotiff`,
> `deck.gl-raster`, `deck.gl-zarr` and `geotiff` all at **0.10.0** (read from
> each package's `package.json` in `node_modules`).
>
> Closest prior design: `docs/design/cog-v2.md`, which lists band math as a
> deliberate follow-up ("Index mode", open question 3; non-goals).
>
> Files this would touch: `src/raster-pipeline.ts`, `src/raster.ts`,
> `src/raster-identify.ts`, `src/runtime-core.ts`, `src/layer-registry.ts`,
> `src/validation.ts`, `src/attribute-resolution.ts`, `src/legend-spec.ts`,
> plus a new `src/raster-expr.ts` (compiler + preset table) and, for multi-file
> scenes, a new `src/raster-multi.ts`.

## Summary

Band math computes one value per pixel from several bands, such as NDVI =
(NIR − red) / (NIR + red), and displays that value through the existing
`min`/`max`/`colormap`/`stretch`/legend chain. Today an author has to
precompute the index with `gdal_calc` and load it as a single band.

The COG v2 groundwork holds up. Every band of a tile is decoded and kept
(`OmTileData.array`, `src/raster-pipeline.ts:61-62`). Band textures are made
lazily as raw-value `r32float` (`src/raster-pipeline.ts:191-223`). The upstream
`CompositeBands` module already samples up to four band textures into
`color.rgba` through an `ivec4 channelMap`
(`node_modules/@developmentseed/deck.gl-raster/dist/gpu-modules/composite-bands.js:4,41-45`).
Band math therefore slots in as **one authored GPU module placed after
`CompositeBands`**. It reads `color.r/g/b/a` as up to four raw band values,
tests nodata on every input, evaluates the expression and writes the result
back as a gray value for `LinearRescale` and `Colormap` to handle as they do
now.

The earlier estimate ("one shader module plus a preset table") is correct for a
**single multi-band file**. It leaves out three things:

1. **A small compiler** that emits both GLSL (for rendering) and a CPU
   evaluator (for pixel identify and `rescale="auto"`). The vector accessor
   compiler cannot be reused as it stands, because it emits JavaScript for
   `new Function` (`src/expr/compile.ts:123`). Its parser (acorn, already
   bundled) and its default-deny whitelist approach can be reused.
2. **Changes to identify, the auto window and the legend** so that they report
   the computed value rather than band 1.
3. **Multi-file scenes** (Sentinel-2 and Landsat ship one COG per band). This
   is a separate, larger piece: OnlyMap does not expose `MultiCOGSource` or
   `MultiCOGLayer` (verified: `git grep MultiCOG` finds only the architecture
   doc's "out of scope for v1" line, `agent-map-library-architecture.md:1463`),
   and upstream's layer uploads 8- and 16-bit bands as *normalized*
   `r8unorm`/`r16unorm`
   (`node_modules/@developmentseed/deck.gl-geotiff/dist/multi-cog-layer.js:477-483`),
   which breaks any expression with constants (EVI, SAVI) and any scene that
   mixes data types.

Recommended shape: `expr="($nir - $red) / ($nir + $red)"` for any expression,
`index="ndvi"` for a small preset table where each preset is just a stored
expression, and band names taken from `band-names` (one file) or from the keys
of a JSON `src` object (one file per band). Ship the single-file version first
(about 1–1.5 weeks including docs and e2e) and multi-file in the following
release (about one more week).

## What the deep read found

| Fact | Where | Consequence |
|---|---|---|
| Every band is decoded per tile and the decode is retained | `src/raster.ts:102-122`; `src/raster-pipeline.ts:61-62` | Band math needs no new fetch path for one file. |
| Band textures are raw-value `r32float`, nearest-sampled | `src/raster-pipeline.ts:170-181,209-218` | The expression sees real DN or reflectance values, not 0–1. Nodata compares exactly. |
| `CompositeBands` has exactly 4 slots and routes them to `color.rgba` | `composite-bands.js:4,41-45` | Up to 4 distinct bands per expression with **no new sampling code**. More would need our own module. |
| `resolveBands` accepts only 1 or 3 bands | `src/raster-pipeline.ts:136-153` | Expression mode needs its own "bands referenced" resolver. |
| `FilterNoDataVal` tests only `color.r` | `filter-nodata.js:17` | Expression mode must test every input itself. The existing module cannot do it. |
| Upstream decides whether to rebuild the shader by comparing **module names only** | `node_modules/@developmentseed/deck.gl-raster/dist/mesh-layer/mesh-layer.js:104-119` | Two different expressions under one module name would keep the **old shader**. The module name must carry a hash of the expression. |
| Identify samples every band, but `value` is always band 1 | `src/raster.ts:669-675`; `src/runtime-core.ts:1340-1341` | With `bands="4"`, `{{value}}` already shows band 1 rather than band 4 (an existing quirk). With an expression it would be plainly wrong. |
| The auto window is keyed by file and band list, and comes from per-band GDAL stats | `src/raster.ts:235-255,559-598` | Per-band stats say nothing about a computed index. Expression mode has to sample. |
| GDAL `SCALE`/`OFFSET` per band are parsed upstream | `node_modules/@developmentseed/geotiff/dist/gdal-metadata.js:12-13,50-55` | Header scale and offset can be applied before the expression with no extra request. |
| Band descriptions (`DESCRIPTION`) are not parsed | same file (no case for it) | Band names cannot come from the file. The author has to supply them. |
| `MultiCOGSource.open(record)` checks CRS and extent, and allows different resolutions | `multi-cog-source.js:18-34,95-138` | CRS and extent mismatches are rejected upstream with a clear message. We only have to report it. |
| `MultiCOGLayer` stitches coarser bands and passes a per-band `uvTransform` | `multi-cog-layer.js:267-322`; `composite-bands.js` `uvTransform0..3` | Resolution mismatch (10 m vs 20 m) is solved upstream. |
| `MultiCOGLayer._getTileData` is public; the band fetch helpers are TS-private | `multi-cog-layer.d.ts:191,204-219` | We can subclass and override `_getTileData`. We cannot override the helpers, so they get reimplemented using upstream's exported `resolveSecondaryTiles`/`selectSecondaryLevel`/`tilesetLevelsEqual` (`deck.gl-raster/dist/index.d.ts:5`) and `assembleTiles` (`geotiff/dist/index.d.ts:6`). |
| `MultiCOGLayer`'s `createBandTexture` throws on band-separate layout | `multi-cog-layer.js:472-474` | Another reason to own the band fetch. `extractBand` already handles both layouts (`src/raster-pipeline.ts:171-181`). |
| ZarrLayer is single-array, single-texture, with no retained decode and no identify | `src/zarr.ts:95-124`; `src/layer-registry.ts:644-678` (no `carriesRasterIdentify`) | Zarr parity is a different job, not a port. |

## Decisions for Adam

**Decided 2026-12-11: all recommendations below, D4 as revised.** In short:
presets plus `expr` (D1); multi-file bands as a JSON object in `src` (D2);
invalid pixels transparent (D3); `band-scale`/`band-offset`, defaulting to the
file's SCALE/OFFSET tags (D4); auto window from authored, then preset, then a
percentile sample (D5); `{{value}}` means the displayed value (D6); single
file first, multi-file next, Zarr on demand (D7).

### D1. Syntax: presets, a general expression, or both

| Option | Example | For | Against |
|---|---|---|---|
| A. Presets only | `index="ndvi"` | Smallest surface, easiest for a model to copy. Could avoid codegen entirely: one uniform-driven shader computes `k·(a−b)/(a + c1·b + c2·c + c3)`, which covers NDVI, NDWI, NBR, NDMI, NDSI, SAVI and EVI. | A dead end the first time someone wants MSAVI, a band ratio or a custom index. The table grows forever. |
| B. Expression only | `expr="($nir - $red) / ($nir + $red)"` | One mechanism, nothing to memorize. | Every author retypes NDVI. Typos in EVI's constants go unnoticed. |
| **C. Both, presets defined as expressions** | `index="ndvi"` **or** `expr="…"` | The common case is one word. The rare case is possible. One code path, because a preset is a stored expression plus a default window and colormap. | Two attributes (mutually exclusive, enforced by validation). |

**Recommendation: C.** It meets the DSL-restraint rule
(`agent-map-library-architecture.md:2809`, "pattern-matchable from one
example"): the expression is ordinary arithmetic a model writes correctly from
one example, and presets are names, not syntax.

**Grammar (recommended).** JavaScript expression syntax, parsed with the acorn
parser the accessor compiler already bundles (`src/expr/compile.ts:19,103`), so
it costs no bytes:

- numbers (finite literals only), `+ - * /`, unary `-`, parentheses;
- band references `$name` (a declared band name) or `$N` (a 1-based band
  number, the GDAL convention `bands=` already uses). The `$` matches the
  vector DSL's `$field`, so "a property of the thing under the cursor" reads
  the same in both languages;
- `Math.abs`, `Math.min`, `Math.max`, `Math.sqrt`, `Math.pow`, `Math.log`,
  `Math.exp`, and bare `clamp(x, lo, hi)`. These are the accessor DSL's own
  names, and each maps to the GLSL built-in of the same meaning;
- nothing else: no comparisons, ternaries, member access beyond `Math.*`,
  strings, calls to anything outside the list, assignments or sequences.
  Classification ("NDVI > 0.3 → green") belongs to the colormap, not the
  expression.

**Do not reuse `compileExpression` directly.** It targets row datums, emits JS
through `new Function` (`src/expr/compile.ts:123`) and carries scales, date
formatting and columnar access. Instead, a new `src/raster-expr.ts` takes
acorn's AST through **one** default-deny validator and two emitters:

- **GLSL emitter.** Band references map to fixed local names (`om_b0..om_b3`),
  numbers are written as GLSL float literals (always with a `.` or an `e`), and
  `/`, `sqrt`, `pow` and `log` go through guard helpers (see D3). No author text
  ever reaches the shader: only whitelisted node kinds are emitted, and they
  are written by the emitter, so injection is impossible by construction.
- **CPU evaluator.** It interprets the AST directly, with no `new Function`,
  so it also works under a strict CSP without the `csp-sandbox.ts` round trip.
  It is used for identify and for sampling the auto window.

**Band names.** This is the other half of D1.

| Option | Single file | Multi-file |
|---|---|---|
| **Role names from the author** | `band-names="blue,green,red,nir"` (positional, file order) | the keys of the `src` object |
| Sensor tables | `sensor="sentinel-2"` → B04 = red, B08 = nir… | same |
| Index only | `expr="($4 - $3)/($4 + $3)"` | n/a |

**Recommendation: author-supplied role names, with `$N` always available.**
Presets reference roles from the STAC `eo:common_name` vocabulary (`coastal`,
`blue`, `green`, `red`, `rededge`, `nir`, `nir08`, `swir16`, `swir22`, …;
unverified against the current STAC text in this session). Earth Search's
Sentinel-2 assets already use these keys, so a multi-file `src` copied from a
STAC item needs no mapping at all. Leave out sensor tables in v1. They are where
silent errors hide (Sentinel-2 B8 vs B8A, Landsat 7 band 4 vs Landsat 8 band
5), and a wrong mapping produces a plausible map that is wrong.

**Preset table v1** (each entry: expression, roles, default window, default
colormap):

| `index=` | Expression | Default `min`/`max` | Default colormap |
|---|---|---|---|
| `ndvi` | `($nir - $red) / ($nir + $red)` | −0.2 / 0.9 | `rdylgn` |
| `ndwi` | `($green - $nir) / ($green + $nir)` | −0.5 / 0.5 | `rdbu` |
| `ndmi` | `($nir - $swir16) / ($nir + $swir16)` | −0.5 / 0.5 | `rdbu` |
| `nbr` | `($nir - $swir22) / ($nir + $swir22)` | −0.5 / 0.9 | `rdylgn` |
| `ndsi` | `($green - $swir16) / ($green + $swir16)` | −0.5 / 1 | `rdbu` |
| `savi` | `1.5 * ($nir - $red) / ($nir + $red + 0.5)` | −0.2 / 0.9 | `rdylgn` |
| `evi` | `2.5 * ($nir - $red) / ($nir + 6 * $red - 7.5 * $blue + 1)` | −0.2 / 0.9 | `rdylgn` |
| `vari` | `($green - $red) / ($green + $red - $blue)` | −0.5 / 0.5 | `rdylgn` |

`rdylgn`, `rdbu` and the other diverging maps are in the bundled sprite
(verified: `deck.gl-raster/dist/gpu-modules/colormap-names.js`). `rdylgn`,
`rdbu` and `spectral` also have legend stops (`src/legend-spec.ts:75` onward).
`brbg` is in the sprite but **has no legend stops**, which is why the table
avoids it. SAVI and EVI assume reflectance in 0–1. See D4.

### D2. Multi-file markup

| Option | Example | For | Against |
|---|---|---|---|
| **A. JSON object in `src`** | `src='{"red": "…/B04.tif", "nir": "…/B08.tif"}'` | Maps 1:1 onto `MultiCOGSource.open(record)` (`multi-cog-source.d.ts:52`). No new element. JSON attributes already exist (`bands`, `min`/`max` triples, Zarr `bounds`). The programmatic front-end passes an object as-is. | JSON inside an attribute needs single quotes. `src` stops always being a URL, which the serializer, validation and html-data have to learn. |
| B. `<om-band>` children | `<om-band name="red" src="…/B04.tif"></om-band>` | Readable. Per-band settings (nodata, scale) fit naturally. | A new custom element: parse-manifest, MutationObserver mapping to the parent layer, validation, html-data, the state `overrides` part (which watches only direct `<om-layer>` attributes). Two to three days more for markup alone. |
| C. URL template | `src="…/S2B_10TEK_20230715_0_L2A/{band}.tif" band-files="red=B04,nir=B08"` | Shortest for STAC-style layouts. | Only works when every band shares a folder. Magic. |

**Recommendation: A**, keeping `type="COGLayer"`. One layer type for imagery,
and the band names of the expression are the object's keys. C can come later as
sugar if real pages show the repetition hurts. B is the fallback if per-band
settings turn out to be needed beyond what the header supplies.

### D3. Invalid results: discard, or paint a "no data" colour

Inputs that equal nodata, division by zero, `sqrt` or `log` of a negative
number, NaN or ±Inf. **Recommendation: discard** (transparent), exactly as
`FilterNoDataVal` does today (`filter-nodata.js:17`), so that a computed layer
over a basemap behaves like every other raster here. A `nodata-color`
attribute is a possible follow-up, not v1.

### D4. Scale and offset before the expression (revised after checking real files)

Sentinel-2 L2A from processing baseline 04.00 onward stores
`DN = 10000 · reflectance + 1000`. An offset does **not** cancel in a
normalized difference: `(a−b)/(a+b)` turns into `(a−b)/(a+b−2000)`, which gives
a wrong NDVI that still looks plausible.

**Verified 2026-12-11: the Sentinel-2 COGs do NOT carry SCALE/OFFSET.** The
Earth Search L2A COG headers (scene `S2B_12SUE_20250730_0_L2A`, baseline
05.11, B04 and B08) hold only `OVR_RESAMPLING_ALG` in GDAL_METADATA and
`GDAL_NODATA=0`. The offset lives only in the STAC item, as
`raster:bands: [{ scale: 0.0001, offset: -0.1 }]` on each asset. Reading the
header alone therefore fixes nothing for the most common public source.

Measured on that scene (12 pixels over the Kaibab Plateau, red and NIR read
through OnlyMap's own pixel identify): NDVI from raw DN came out 0.15–0.33,
NDVI after the offset 0.26–0.71. The difference is 0.10–0.43 for ordinary
pixels, and one dark pixel went to 1.37, outside the valid range, because its
red reflectance after the offset is slightly negative (−0.012).

**Revised recommendation: let the author state the scale and offset, and read
the header's when it has them.**
- `band-scale` / `band-offset` attributes (one number for all bands, or one
  per band in `band-names` order). For Sentinel-2 L2A from baseline 04.00 on:
  `band-scale="0.0001" band-offset="-0.1"`.
- Header `SCALE`/`OFFSET` tags, when present, are the default.
- In the shader, `raw · scale + offset` before the expression (two `vec4`
  uniforms, identity when absent); expression and preset mode only, so
  single-band and composite display keep raw values.
- A normalized-difference result outside [−1, 1] is clamped for display and
  reported raw by identify, since small negative reflectances are real data.
- Later, if `src` may name a STAC item, its `raster:bands` scale/offset can
  fill these in automatically. That is the only way to get them without the
  author's help, and it is out of scope for release 1.

### D5. Auto window for a computed value

`rescale="auto"` and a missing `min`/`max` currently read per-band GDAL stats
(`src/raster.ts:244-255`), which are meaningless for an index.

**Recommendation:** in this order, (1) the authored `min`/`max`; (2) the
preset's default window; (3) for `expr` with no window, or `rescale="auto"`
with a preset, sample the coarsest overview, as `overviewWindow` does today
(`src/raster.ts:258-282`), but evaluate the expression on the CPU and take the
**2nd–98th percentile** rather than min/max. Ratios with near-zero denominators
produce ±1 outliers that make a min/max window useless. The cache key in
`autoWindowSlot` (`src/raster.ts:237-241`) becomes `expr:<normalized source>`.
The dev notice says that the window is data-derived, as it does now.

### D6. What `{{value}}` means in identify

**Recommendation:** `value` becomes **the quantity the map displays**: the
computed value in expression mode, and the selected band in single-band mode
(fixing the existing band-1 quirk at `src/runtime-core.ts:1340`). `band_1..n`
stay unchanged, and multi-file scenes add `band_<name>`. This is a small
behaviour change for single-band pages with `bands="N"`, N ≠ 1, and gets a
CHANGELOG line.

### D7. Release scope

**Recommendation:** release 1 = phases 1–3 (single file: presets, `expr`,
identify, auto window, docs, e2e). Release 2 = phase 4 (multi-file). Zarr comes
later and only on demand (see "ZarrLayer parity"). The single-file version is
already useful for stacked products (Planet, Maxar, SkySat, drone multispectral
such as MicaSense, and any `gdal_merge -separate` output), and it hardens the
compiler before multi-file adds a fetch path.

## Proposed markup

Single multi-band file, preset:

```html
<om-layer id="ndvi" type="COGLayer" label="NDVI"
  src="./field-multispectral.tif"
  band-names="blue,green,red,rededge,nir"
  index="ndvi"></om-layer>
```

The same file with an explicit expression, window and colormap:

```html
<om-layer id="ndvi" type="COGLayer" label="NDVI"
  src="./field-multispectral.tif"
  expr="($5 - $3) / ($5 + $3)"
  min="-0.2" max="0.9" colormap="rdylgn" stretch="sqrt"></om-layer>
```

Multi-file scene (Sentinel-2 bands, one COG each, 10 m red and NIR, 20 m SWIR):

```html
<om-layer id="burn" type="COGLayer" label="Burn ratio"
  src='{"nir":    "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/10/T/EK/2023/7/S2B_10TEK_20230715_0_L2A/B08.tif",
        "swir22": "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/10/T/EK/2023/7/S2B_10TEK_20230715_0_L2A/B12.tif"}'
  index="nbr"></om-layer>
```

(The bucket path pattern and its CORS headers are unverified in this session.)

Overlay reading the computed value:

```html
<om-overlay id="px" anchor-from="selection" selection-type="click" visible="false">
  NDVI {{value}} · NIR {{band_nir}}
</om-overlay>
<om-behavior on="click" action="show-overlay" target="px"></om-behavior>
```

(The overlay attributes are the ones `e2e/cog-v2.spec.ts:156-169` uses.)

Attribute rules:

| Attribute | Values | Notes |
|---|---|---|
| `expr` | expression (grammar in D1) | Mutually exclusive with `bands` and `index`. ≤ 4 distinct bands. |
| `index` | preset name | Supplies the expression and, unless authored, the window and colormap. |
| `band-names` | comma list, file order | Single file only. Lets `$name` and presets resolve. Ignored (with a warning) when `src` is an object. |
| `src` | URL **or** JSON object `{name: url}` | The object form opens a multi-file scene. Requires `expr` or `index`, or a single `bands`-style reference (see non-goals). |
| `min`/`max`, `rescale`, `colormap`, `reverse`, `stretch`, `gamma` | unchanged | Apply to the computed value. Triples are invalid in expression mode. |
| `nodata` | number | Overrides the nodata of **every** input band. |
| `shading` | — | Ignored in expression mode, with a validation warning. Relief reads one band as height (`src/raster.ts:181-183`). |
| `identify="off"` | unchanged | Eagerly uploads the referenced bands, the same contract as today (`src/raster.ts:123-134`). |

## How it renders

```
CreateTexture (base-texture insurance, unchanged)
  → CompositeBands   channelMap = [slot(b0), slot(b1), slot(b2), slot(b3)]   ← raw values in color.rgba
  → omBandMath_<hash>
        if any used input == nodata[i] (or NaN): discard
        x_i = raw_i * scale[i] + offset[i]            (D4: band-scale/band-offset, else header tags, else identity)
        v   = <emitted expression>                     (guarded / sqrt / pow / log set om_bad)
        if om_bad || isnan(v) || isinf(v): discard
        color = vec4(v, v, v, 1.0)
  → LinearRescale (scalar window)   → StretchGamma (if non-identity)   → Colormap
```

`FilterNoDataVal` and `PerBandRescale` are left out in expression mode. The
existing ordering argument (nodata before rescale, `src/raster-pipeline.ts:17-20`)
still holds, because the nodata test lives inside the band-math module, before
any arithmetic.

**Module identity.** The module object is memoized per normalized expression
(a `Map<string, RasterModule["module"]>`), and its `name` is
`omBandMath_<8-hex FNV-1a of the GLSL body>`. This does three things: (a)
upstream's name-only comparison (`mesh-layer.js:115`) recompiles when the
expression changes, (b) equal expressions share one luma program, and (c)
`buildRenderPipeline`, which runs per tile per render, does not create a new
module object each call. Changing the window, colormap, stretch or nodata is
still a uniform-only change.

## Implementation outline per file

**`src/raster-expr.ts` (new, ~250 lines).** `parseBandExpr(source, bandNames?)
→ { ast, refs: number[] /* 0-based, ordered */, normalized }` or a
`CompileError` with a fix string (reuse `src/expr/errors.ts`). `emitGlsl(ast,
slotOf)`, `evaluate(ast, values)` (returns `number | null`, null meaning
invalid), and `PRESETS` (the D1 table). The whitelist sits in a constant next to
the walker, mirroring `src/expr/whitelist.ts`. This module is pure, with no luma
import, so validation and attribute-resolution can import it eagerly.

**`src/raster-pipeline.ts`.**
- `RasterStyle` (`:73-96`) gains `expr`, `index`, `bandNames`.
- `resolveExprBands(style, bandCount) → { refs, ast } | null`, next to
  `resolveBands` (`:136-153`). It validates refs against `bandCount` and
  returns null on any error, so the caller falls back to today's default
  rendering, following the "render something" rule at `:144-151`.
- `BandMath(module)` factory: the uniform block holds `vec4 nodata`,
  `vec4 hasNodata`, `vec4 scale` and `vec4 offset`, and the injected
  `fs:DECKGL_FILTER_COLOR` code is the emitted body. Guard helpers go in
  `fs:#decl`.
- `buildRenderPipeline` (`:361-452`) branches: when an expression resolves, it
  calls `ensureBandTextures(tile, refs)` (that function already takes any list,
  `:191`), builds the 4-slot `channelMap`, pushes BandMath instead of
  `FilterNoDataVal`, forces the scalar window and still applies `Colormap`
  (today gated on `bands.length === 1`, `:406`).

**`src/raster.ts`.**
- `defaultProps` (`:378-392`) gains `expr`, `index`, `bandNames`.
  `omAuthoredStyled` (`:518-534`) counts them, so an 8-bit source enters the
  styled path.
- `omAutoWanted`/`omAutoWindow` (`:546-598`): in expression mode, skip
  `statsWindow` and use the preset window, or the CPU-evaluated overview sample
  (D5), with the cache keyed by expression.
- `identify` (`:629-678`): after `sampleAllBands`, evaluate the expression on
  the CPU (after scale/offset) and return `computed`.
- `dropDecode` (`:730`) and the `renderLayers` trigger (`:781`) snapshot the
  expression's refs instead of `bands`.
- Pass `band-scale`/`band-offset` (else the header's `gdalMetadata.scales/offsets`) into the style when building
  the pipeline.

**`src/raster-identify.ts`.** `RasterIdentifyResult` (`:10-17`) gains
`computed?: number | null` and `names?: string[]`.

**`src/runtime-core.ts`.** `rasterSelectionAt` (`:1330-1346`):
`value = computed ?? selectedBandValue`, plus `band_<name>` keys (D6).

**`src/layer-registry.ts`.** The COGLayer entry (`:600-638`) gains `expr`
(string), `index` (string) and `band-names` (string). `src` keeps
`type: "string"`. The object form is parsed at runtime (and in phase 4,
dispatched to the multi-file class). ZarrLayer is unchanged.

**`src/attribute-resolution.ts` / `src/legend-spec.ts`.** The raster legend
call (`src/attribute-resolution.ts:1063-1069`) takes the preset's default window
and colormap when they are not authored, so `index="ndvi"` gets a legend with
no extra attributes. The auto-sampled window reaches the legend through the
existing `onAutoWindow` hook (`src/runtime-core.ts:3178-3184`). The legend
title should name the index ("NDVI"), not the colormap. `deriveRasterLegendSpec`
(`src/legend-spec.ts:98-108`) needs an optional label.

**`src/validation.ts`.** Extend `validateRasterStyling` (`:532`, called at
`:834-835`) with these checks:

| Check | Severity |
|---|---|
| expression fails to parse or uses a disallowed node (message names the node, fix shows the grammar) | error |
| `expr` together with `index` or `bands` | error |
| unknown `index` name (list the presets) | error |
| `$name` not declared in `band-names` or the `src` keys; preset role missing (name the role) | error |
| more than 4 distinct bands | error |
| `min`/`max` triple in expression mode | error |
| `colormap` absent with `expr` and no preset (renders gray, which is legal) | info |
| `shading` with `expr`/`index` | warning |
| `band-names` with an object `src` | warning |
| malformed object `src` (not JSON, empty, non-string values) | error |
| object `src` with neither `expr` nor `index` | error |
| ZarrLayer with `expr`/`index` (not supported yet) | error |

Band-count checks against the file stay at runtime, in `loadMetadata`
(`src/raster.ts:478-491`), which already reports `bands` out of range.

**`src/raster-multi.ts` (new, phase 4).** `OmMultiCOGLayer extends
MultiCOGLayer` (lazy chunk, loaded when `src` parses as an object). It
overrides `_getTileData` (public, `multi-cog-layer.d.ts:191`) to fetch primary
and secondary bands the way upstream does (`multi-cog-layer.js:78-146,
238-322`), but it keeps every band's `RasterArray` with its `uvTransform` and
uploads **raw `r32float` through `extractBand`**, not upstream's normalized
formats. It overrides `_renderTileCallback` to call a shared
`buildRenderPipeline` variant that passes `uvTransform0..3` to `CompositeBands`,
and `_onTileUnloadCallback` to free textures and arrays. Identify samples each
band's retained array at its own uv through that band's transform. Failures of
`MultiCOGSource.open` (a file fails to open, or `checkSameScene`'s CRS or extent
message) go through the existing structured channel (`omReportError`,
`src/raster.ts:433-436`), quoting upstream's message, which already names the
files.

**`src/zarr.ts`.** No change in releases 1–2.

## ZarrLayer parity

**Recommendation: later, and only on demand.** For Zarr, band math means
combining several variables (`nir`, `red` arrays in one group) or several
indices along a band dimension. Today a tile is one `zarr.get` of one array,
uploaded as one texture with no retained decode (`src/zarr.ts:95-124`). Parity
requires opening several arrays, fetching them per chunk, keeping the decodes
for identify (which Zarr did not support at all when this was written; since
2026-12-15 it keeps its one displayed band for identify) and teaching
`OmZarrTileLayer` to carry a multi-band tile. That is roughly 3–4 days and
unrelated to the COG work except for sharing `raster-expr.ts` and the BandMath
module. Validation rejects `expr`/`index` on ZarrLayer until then (a clear
error rather than silence).

## GPU limits

- **Texture units (verified against the spec minimum, not measured on
  devices).** WebGL2 guarantees at least 16 fragment texture units. The
  pipeline binds the base texture, 4 band slots, the colormap sprite and
  optionally the hillshade heightfield: 7 at most. Band math adds no sampler,
  because it reuses `CompositeBands`' slots.
- **Four bands per expression (verified).** `MAX_BAND_SLOTS = 4`
  (`composite-bands.js:4`). Every preset needs at most three. More than four
  would need our own N-slot module. That is a non-goal for v1 (tasselled cap
  and PCA need 6+ bands and are analysis, not display).
- **Precision.** WebGL2 fragment shaders guarantee `highp` float. Uploads are
  Float32 (`src/raster-pipeline.ts:170-181`). 16-bit DN values are exact.
  Float64 sources lose precision as they already do (`src/raster-identify.ts:11`).
  The CPU evaluator works in float64, so identify can differ from the rendered
  value in the last float32 bits. That is invisible after a colormap, but it
  should be documented.
- **Division by zero and NaN (unverified on drivers).** GLSL ES 3.00 leaves
  division by zero undefined, and some compilers optimize `isnan`/`isinf`
  away. That is why the emitter guards `/`, `sqrt`, `pow` and `log` with an
  explicit `om_bad` flag rather than relying on IEEE NaN. `isnan` is used only
  as a second line of defence. Upstream's `FilterNoDataVal` already relies on
  `isnan` (`filter-nodata.js:17`), so it compiles on their targets. Whether it
  survives ANGLE-on-Metal is unverified. Test on Metal-ANGLE **and**
  SwiftShader, as the GPU-projection work did.
- **Per-tile cost.** At most 4 texture fetches plus a few dozen ALU operations
  per fragment, which is negligible next to the mesh reprojection. The real
  cost is uploads: one 1 MiB `r32float` per referenced band per 512² tile on
  first use (the same cost as a band switch today). Multi-file adds one Range
  request stream per file, so two or three times today's requests for an NDVI
  or EVI scene. That is inherent to how the data ships.
- **Shader compiles.** One program per distinct expression, compiled once per
  device. Editing `expr` in a live page recompiles (milliseconds, unmeasured).
  Changing window, colormap or nodata does not.

## Validation, docs and editor support (CLAUDE.md "Documentation sync")

| Surface | Change |
|---|---|
| `src/validation.ts` | The table above. |
| `src/html-data.ts` → `npm run gen:html-data` | Layer attributes come from the registry, so the new attributes appear automatically. Today their description is the generic "deck.gl bands. Valid on: COGLayer." (`onlymapjs.html-data.json:1724-1726`). Phase 3 should add real descriptions and `values` for `index` (the preset names). |
| README | Raster section: band math with one preset and one `expr` example, plus the S2 offset caution. |
| Skill `SKILL.md` | The decision line at `:101` ("satellite imagery, NDVI") should send NDVI to `index=`/`expr=` and stop implying a precomputed band. Add a rule: never `gdal_calc` for display. |
| Skill `references/syntax.md` | COGLayer section (`:301-321`): grammar, preset table, `band-names`, object `src` (phase 4), ≤ 4 bands, discard semantics. |
| `llms.txt` | The same facts in compact form. It is the surface downstream hosts vendor (nika-agent's copy is on hold at 0.14.0 per CLAUDE.md, so it picks this up at the hold lift). |
| Architecture doc | Correct `:1463` ("the expression language … N/A for this type"; "`MultiCOGLayer` explicitly out of scope"). Add a band-math section, a traceability row and a dated changelog entry. |
| `examples/features/rasters/` | New `compute-a-vegetation-index.html`, plus the `dev/build-public.ts` allowlist. Check with `npm run test:public`. |
| CHANGELOG | At the release, written for consumers ("Show NDVI and other band indices straight from a multispectral COG"), with the D6 `{{value}}` change listed under Changed. |

## Testing

**Existing fixtures (verified by reading the TIFF headers):**

| File | Bands | Type | Nodata | Use here |
|---|---|---|---|---|
| `dev/data/elevation.tif` | 1 | float32 | −9999 | none (single band) |
| `dev/data/grand-canyon-dem.tif` | 1 | int16 | −9999 | none |
| `dev/data/grand-canyon-relief.tif` | 3 | uint8 RGB | none | expression mechanics |
| `dev/data/truecolor.tif` | 3 | uint8 RGB, 256² | none | **VARI**, a real visible-band index: `($2 - $1) / ($2 + $1 - $3)` |

There is **no multispectral fixture** and **no multi-file scene**. Both are
needed:

- `dev/data/multispectral.tif`: a small crop (~256², 4 bands B/G/R/NIR,
  uint16, nodata 0) of a real Sentinel-2 L2A scene, with a corner of nodata and
  a few pixels where NIR = red = 0 (to test division by zero), tiled with
  overviews and GDAL stats.
- `dev/data/s2-scene/{B04,B08}.tif` (10 m) and `B12.tif` (20 m), the same
  crop, for phase 4. Plus one file with a different CRS for the error test.

Generate them with a committed script (`dev/data/gen-multispectral-fixture.sh`,
following `gen-zarr-fixture.mjs`'s "from real data" precedent). This machine has
no GDAL (`which gdalinfo` is empty), so the script needs GDAL in Docker or in a
venv. `geotiff.js` 3.1.0-beta (a transitive dependency) can write TIFFs, but
whether it writes tiled files with overviews is unverified. A strip TIFF would
trigger the non-COG warning (`src/raster.ts:469-477`).

**Unit (vitest, no GPU):**
- `src/raster-expr.test.ts`: the grammar accepts everything in the preset table.
  It rejects member access, strings, template literals, assignments, unknown
  calls, `$0`, `$name` not declared, and more than 4 bands, each with its fix
  string. GLSL emission is snapshotted per preset (float literals, guard
  helpers). The CPU evaluator agrees with hand-computed values, and returns null
  for division by zero, `sqrt(−1)` and NaN input. The normalized-source hash is
  stable under whitespace.
- `src/raster-bands.test.ts` (extends the existing fake-device harness): pipeline
  order in expression mode (CompositeBands → BandMath → LinearRescale →
  StretchGamma → Colormap, no FilterNoDataVal), the `channelMap` for 2, 3 and 4
  refs, textures created for refs only and destroyed when the expression drops
  a band, the module name changing with the expression and memoized across
  calls, and scale/offset uniforms from header tags.
- `src/validation.test.ts`: one case per row of the validation table.
- `src/html-data.test.ts`: already cross-checks the registry. Regenerate.

**Browser (Playwright, new `e2e/raster-algebra.spec.ts`, on the example page):**
- VARI on `truecolor.tif` renders, is not blank, and differs from the RGB
  render.
- Switching `expr` → `index` → `bands` makes **zero new `.tif` requests**
  (the `cog-v2.spec.ts:38-106` pattern).
- Hover identify shows the computed value through `{{value}}`, within a
  float32 tolerance of the CPU value.
- The nodata corner and the zero-denominator pixels are transparent (read back
  the canvas over a known basemap colour).
- `rescale="auto"` with `expr` produces a legend with a data-derived domain and
  a dev notice.
- Phase 4: both files are fetched, a 10/20 m scene renders without seams, and
  the mismatched-CRS scene shows a structured error with the map still alive.
- Run the spec on chromium (SwiftShader in CI) and once on Metal-ANGLE locally,
  following the GPU-projection precedent. It belongs in the release tier.

## Risks and unknowns

| Risk | Status |
|---|---|
| Upstream rebuilds shaders on module-name change only, so a fixed name would keep a stale expression | **verified** (`mesh-layer.js:104-119`). Handled by the hashed name. |
| `CompositeBands` caps at 4 slots | **verified** (`composite-bands.js:4`) |
| Upstream `MultiCOGLayer` normalizes uint8/uint16 to 0–1 and does not support band-separate arrays | **verified** (`multi-cog-layer.js:471-507`). Handled by owning `_getTileData`. |
| Overriding `_getTileData` survives upstream minor releases | **unverified**. It is public API in 0.10, but the helpers we copy are private and may drift. Pin and diff on each deck.gl-raster bump, as the deck patch is diffed. |
| Driver behaviour for `isnan` and division by zero | **verified 2026-12-11** on Chromium/ANGLE-Metal (Apple M5), Chromium/SwiftShader and Firefox (macOS), with operands read from an RGBA32F texture so nothing folds at compile time: 0/0 → NaN, `isnan()` true; x/0 → ±Inf, `isinf()` true; NaN read from the texture → `isnan()` true; Inf/Inf → NaN. **The `x != x` self-comparison is false in Firefox** (optimized away), so the shader must use `isnan()`/`isinf()`, never `x != x`. Windows (ANGLE-D3D11) and mobile GPUs are untested. |
| Sentinel-2 COGs carry GDAL OFFSET/SCALE tags for the baseline-04.00 offset | **verified: they do not** (see D4). The offset is only in the STAC item. Hence `band-scale`/`band-offset`. |
| Earth Search `sentinel-cogs` bucket serves CORS for browser Range requests | **verified 2026-12-11.** `GET` with `Range` → 206 and `Access-Control-Allow-Origin: *`; the preflight allows the `range` header. `Content-Range` is not exposed to scripts, which does not matter: B04 and B08 loaded and rendered through OnlyMap's published 0.15.0 build from a CDN page, 16 of 16 loads. The STAC API also answers with `access-control-allow-origin: *`. |
| STAC band names | **verified 2026-12-11** against Earth Search's `eo:bands`: `coastal`, `blue`, `green`, `red`, `rededge` (B05, B06 **and** B07 all carry it), `nir` (B08), `nir08` (B8A), `nir09`, `swir16`, `swir22`. The field is `common_name` inside `eo:bands`. Because three bands share `rededge`, a preset cannot use `$rededge`; authors name them (`rededge1`… as the asset keys do). |
| Identify (float64 CPU) vs render (float32 GPU) can differ in the last bits | **verified** by construction. Documented, not fixed. |
| `{{value}}` changes meaning for `bands="N"`, N ≠ 1 | **verified** existing behaviour (`src/runtime-core.ts:1340`). A deliberate change, listed in the CHANGELOG. |
| Object `src` breaks code that assumes `src` is a URL (serializer, cartograph, CORS message at `src/raster.ts:446-463`) | **partly verified**. `src/serialize/strategy.ts:54` treats COGLayer as raster by type only. Other readers of `src` were not exhaustively audited. |
| Shader compile time per new expression | **measured 2026-12-11** with the closest existing equivalent: switching a COG from a 3-band composite to a single band, which swaps GPU modules exactly as a new expression would. First switch: one frame of **117 ms on Metal** (M5; a repeat run showed 17 ms, which fits macOS keeping a cache of compiled Metal shaders) and **318 ms on SwiftShader**. Switching back, or to any variant already seen, costs a normal ~17 ms frame. A uniform-only change (`max`) costs a normal frame. So each new distinct expression stalls one frame once. An editor that re-renders `expr` on every keystroke should debounce. |
| A multi-file scene's retained arrays (stitched secondaries) raise CPU memory per tile | **verified** in mechanism. Size unmeasured. `identify="off"` remains the escape hatch. |

## As built (release 1, 2026-12-11)

- `src/raster-expr.ts`: compiler, presets, `parseBandNames`, `parseBandAffine`,
  `resolveBandExpr`. The hash is of the emitted GLSL, so `$2 / $1` and
  `$1 / $2` share one shader and differ only in which band feeds each slot.
- `src/raster-pipeline.ts`: `bandMathModule` (memoized, named
  `omBandMath<hash>`), `resolveExprBands`, `bandMathUniforms`,
  `buildBandMathPipeline`.
- `src/raster.ts`: `omBandMath`, `omBandAffine`, `exprOverviewWindow`, the
  preset window and colormap, identify `value` and `names`, `identify="off"`
  refs.
- Attributes: `expr`, `index`, `band-names`, `band-scale`, `band-offset`.
  `expr` carries `ownGrammar` so the vector constant check leaves it alone.
- A pre-existing bug fixed on the way: switching a COG between the styled and
  upstream paths now refetches its tiles (removing the last styling attribute
  used to blank the layer).
- Not built from the table in "Validation": the `colormap`-absent info note,
  and the object-`src`/ZarrLayer rows, which belong to release 2.

## Found on the way (2026-12-11, not part of this design)

- **Raster identify reads only the top raster.** `map.pickAt(p, { layers: ["red"] })`
  returns null when another raster layer is drawn over `red` at that pixel:
  the raster pick takes the topmost raster, then the layer filter rejects it.
  Band math in one layer sidesteps it, but two-layer pages (and the
  multi-file fallback of stacking one layer per band) cannot identify the
  lower layer. Worth fixing on its own.
- **Dev-server-only flake.** On the Vite dev server, with two remote COG
  layers from the same scene, the second layer sometimes never draws and
  never answers identify: about half of loads, with every byte-range request
  completing 206 and no error reported. Never seen with the built bundles
  (published 0.14.0, published 0.15.0 and this branch's build: 0 failures in
  40 loads). It does not reach users, but it can make raster e2e specs flaky.
  The raster packages are served unbundled in dev (`optimizeDeps.exclude`);
  that is the first suspect.

## Phasing

| Phase | Content | Size |
|---|---|---|
| 1 | `raster-expr.ts` (parser, validator, GLSL and CPU emitters, presets); BandMath module; `buildRenderPipeline` branch; `band-names`/`expr`/`index` schema; explicit and preset windows; legend; static validation; unit tests | 3 days |
| 2 | Identify computed value plus the D6 `value` change; expression-mode auto window (percentile overview sample); `band-scale`/`band-offset` with header SCALE/OFFSET as the default; `identify="off"` refs | 1.5 days |
| 3 | Fixture script and fixture; example page and build-public; e2e; README, skill, llms.txt, html-data descriptions, architecture doc; CHANGELOG at release | 2 days |
| — | **Release 1** (single file) | **≈ 1.5 weeks** |
| 4 | Object `src`; `OmMultiCOGLayer` (raw `r32float`, retained arrays, `uvTransform` slots); per-band identify; open and scene errors; multi-file fixtures and e2e; docs | 4–5 days |
| — | **Release 2** (multi-file) | **≈ 1 week** |
| 5 (on demand) | ZarrLayer multi-variable band math | 3–4 days |

This agrees with the earlier rough sizes. "Presets only, 2–3 days" holds if the
presets are built on the phase-1 compiler; it is not much cheaper without it,
because identify, the auto window and the legend changes are needed either way.
"Expression language with validation and a legend, about a week" holds for a
single file. Multi-file was not in that estimate and adds about a week.

## Non-goals

- More than 4 distinct bands per expression (tasselled cap, PCA, spectral
  unmixing).
- Comparisons, conditionals or classification inside `expr`. Classes belong to
  colormaps and legends.
- Expressions combining **different layers** or scenes (change detection
  between two dates). That needs a cross-layer source model and is a separate
  design.
- Sensor band tables (`sensor="sentinel-2"`) in v1 (D1).
- Multi-file scenes **without** an expression (a plain RGB composite from three
  files). Easy once phase 4 exists, but not asked for.
- Neighbourhood operations (slope, focal statistics, convolution). Hillshade is
  the only one, and it stays its own feature.
- Writing the computed raster out (export to GeoTIFF). This is display only.
- Server-side computation, STAC search, authenticated or requester-pays buckets
  (USGS Landsat on AWS, Planetary Computer SAS tokens).
- ZarrLayer band math before someone asks for it (see "ZarrLayer parity").
