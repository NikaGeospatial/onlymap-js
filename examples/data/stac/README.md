# Sample STAC catalog

A small, self-contained static STAC catalog over GeoTIFFs this folder already
holds (`grand-canyon-dem.tif`, `truecolor.tif`). Every link is relative, so the
catalog works wherever the folder is served from, with no internet.

```
catalog.json
├── elevation/collection.json → grand-canyon/grand-canyon.json → ../../../grand-canyon-dem.tif
└── imagery/collection.json   → grand-canyon/grand-canyon.json → ../../../truecolor.tif
```

Both items have the id `grand-canyon` on purpose: a STAC id is unique within
its collection only, and the library must open the item that was clicked.

Used by `examples/features/sources/browse-a-stac-catalog.html` and
`e2e/stac.spec.ts`. The metadata is written for this repo; the rasters'
provenance is unchanged.
