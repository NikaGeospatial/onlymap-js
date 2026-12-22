"""
Writes items.parquet: the two items of this sample catalog as one
stac-geoparquet file (https://github.com/stac-utils/stac-geoparquet), the form
a large catalog is shipped in. The committed file is binary, so this script is
how it is made and re-made:

    uv run --with pyarrow dev/data/stac/gen-stac-geoparquet.py

It follows the stac-geoparquet layout: item fields and properties as top-level
columns, `geometry` as WKB with GeoParquet `geo` metadata, `assets` as a struct
of structs (an asset an item lacks is null), `links` as a list of structs.

The asset hrefs are RELATIVE and the rows carry no `self` link, so they
resolve against this file: ../truecolor.tif is dev/data/truecolor.tif.
"""
import json
import os
import struct
from datetime import datetime, timezone

import pyarrow as pa
import pyarrow.parquet as pq

HERE = os.path.dirname(os.path.abspath(__file__))
COG = "image/tiff; application=geotiff; profile=cloud-optimized"


def wkb_polygon(w, s, e, n):
    ring = [(w, s), (e, s), (e, n), (w, n), (w, s)]
    out = struct.pack("<BII", 1, 3, 1) + struct.pack("<I", len(ring))
    for x, y in ring:
        out += struct.pack("<dd", x, y)
    return out


band = pa.struct([("data_type", pa.string()), ("unit", pa.string()), ("scale", pa.float64()), ("offset", pa.float64())])
asset = pa.struct([("href", pa.string()), ("type", pa.string()), ("title", pa.string()), ("roles", pa.list_(pa.string())), ("raster:bands", pa.list_(band))])
link = pa.struct([("rel", pa.string()), ("href", pa.string()), ("type", pa.string())])
bbox = pa.struct([("xmin", pa.float64()), ("ymin", pa.float64()), ("xmax", pa.float64()), ("ymax", pa.float64())])

dem = (-112.62, 35.98, -111.72, 36.42)
rgb = (-112.35, 36.0, -111.95, 36.35)
rows = [
    {
        "type": "Feature",
        "stac_version": "1.0.0",
        "id": "grand-canyon",
        "collection": "elevation",
        "geometry": wkb_polygon(*dem),
        "bbox": dict(zip(("xmin", "ymin", "xmax", "ymax"), dem)),
        "datetime": datetime(2024, 1, 1, tzinfo=timezone.utc),
        "title": "Grand Canyon elevation",
        "gsd": 30.0,
        "eo:cloud_cover": None,
        "proj:epsg": 4326,
        "assets": {
            "elevation": {"href": "../grand-canyon-dem.tif", "type": COG, "title": "Elevation in metres", "roles": ["data"], "raster:bands": [{"data_type": "int16", "unit": "m", "scale": 1.0, "offset": 0.0}]},
            "visual": None,
        },
        "links": [{"rel": "collection", "href": "./elevation/collection.json", "type": "application/json"}],
    },
    {
        "type": "Feature",
        "stac_version": "1.0.0",
        "id": "grand-canyon",
        "collection": "imagery",
        "geometry": wkb_polygon(*rgb),
        "bbox": dict(zip(("xmin", "ymin", "xmax", "ymax"), rgb)),
        "datetime": datetime(2024, 6, 1, tzinfo=timezone.utc),
        "title": "RGB test image",
        "gsd": 150.0,
        "eo:cloud_cover": 4.0,
        "proj:epsg": 4326,
        "assets": {
            "elevation": None,
            # A plain GeoTIFF: this small picture has no overviews, so it is not called a COG.
            "visual": {"href": "../truecolor.tif", "type": "image/tiff; application=geotiff", "title": "True colour", "roles": ["visual"], "raster:bands": None},
        },
        "links": [{"rel": "collection", "href": "./imagery/collection.json", "type": "application/json"}],
    },
]

schema = pa.schema(
    [
        ("type", pa.string()),
        ("stac_version", pa.string()),
        ("id", pa.string()),
        ("collection", pa.string()),
        ("geometry", pa.binary()),
        ("bbox", bbox),
        ("datetime", pa.timestamp("us", tz="UTC")),
        ("title", pa.string()),
        ("gsd", pa.float64()),
        ("eo:cloud_cover", pa.float64()),
        ("proj:epsg", pa.int32()),
        ("assets", pa.struct([("elevation", asset), ("visual", asset)])),
        ("links", pa.list_(link)),
    ],
    metadata={"geo": json.dumps({"version": "1.1.0", "primary_column": "geometry", "columns": {"geometry": {"encoding": "WKB", "geometry_types": ["Polygon"], "crs": None}}})},
)
table = pa.Table.from_pylist(rows, schema=schema)
path = os.path.join(HERE, "items.parquet")
pq.write_table(table, path, compression="snappy")
print(f"items.parquet: {os.path.getsize(path)} bytes, {table.num_rows} rows")
