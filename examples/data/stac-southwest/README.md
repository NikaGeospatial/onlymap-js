# Colorado Plateau STAC catalog

A static STAC catalog of 25 small Cloud-Optimized GeoTIFFs at twelve sites
across the Colorado Plateau, from Zion to Mesa Verde, in two collections:

```
catalog.json
├── elevation/collection.json → one item per site: int16 metres over a 0.32° × 0.26° box (~110 m)
└── relief/collection.json    → one item per site: RGB hillshade over a hypsometric tint, 0.14° × 0.11° (~27 m)
```

Grand Canyon is cut from `../grand-canyon-dem.tif` (at a third of its
resolution) and `../grand-canyon-relief.tif` (in two halves). Every other site
is built from AWS Terrain Tiles (public domain; elevation derived from SRTM and
other sources), mosaicked, reprojected to EPSG:4326 and, for the relief,
shaded. Their `datetime` is the SRTM flight, 11 February 2000.

Each item folder holds the item's JSON and its GeoTIFF; every link and asset
href is relative, so the catalog works wherever the folder is served from,
with no internet. Ids and titles are unique across the catalog (`zion-elevation`,
`zion-relief`), so a page can name an item by its id alone.

Rebuild with `uv run --with rasterio --with numpy --with pillow python dev/data/stac-southwest/gen-catalog.py`
(it downloads about 110 Terrarium tiles, cached in the system temp folder).

Used by `examples/features/sources/browse-a-stac-catalog.html` (and its
React version), whose sidebar lists the items in view. The two-item catalog in
`../stac` is what the STAC tests read.
