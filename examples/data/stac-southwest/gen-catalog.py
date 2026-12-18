"""
Builds this folder's STAC catalog: elevation and shaded relief at sites across
the Colorado Plateau, one small Cloud-Optimized GeoTIFF per item, every link
and asset href relative.

  - Grand Canyon: cut from ../grand-canyon-dem.tif and ../grand-canyon-relief.tif.
  - Every other site: AWS Terrain Tiles (Terrarium PNGs, public domain,
    derived from SRTM and other sources), fetched once, mosaicked and
    reprojected to EPSG:4326. Elevation covers the wider box at about 120 m;
    the relief is a hillshade with a hypsometric tint over a smaller box at
    about 30 m.

    uv run --with rasterio --with numpy --with pillow python dev/data/stac-southwest/gen-catalog.py
"""
import io
import json
import math
import shutil
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.warp import reproject
from rasterio.windows import from_bounds as window_from_bounds

HERE = Path(__file__).resolve().parent
DATA = HERE.parent
CACHE = Path(tempfile.gettempdir()) / "stac-southwest-terrarium"  # outside the repo: dev/data is published as it is
EXT = [
    "https://stac-extensions.github.io/raster/v1.1.0/schema.json",
    "https://stac-extensions.github.io/projection/v1.1.0/schema.json",
]
SRTM = "2000-02-11T00:00:00Z"  # the Shuttle Radar Topography Mission flew 11–22 February 2000

# (id, title, centre lon, centre lat). Elevation: a 0.32° x 0.26° box; relief: 0.14° x 0.11°, both on the centre.
SITES = [
    ("zion", "Zion Canyon", -112.95, 37.27),
    ("bryce", "Bryce Canyon", -112.17, 37.60),
    ("capitol-reef", "Capitol Reef", -111.25, 38.28),
    ("arches", "Arches", -109.58, 38.72),
    ("canyonlands", "Canyonlands", -109.87, 38.40),
    ("monument-valley", "Monument Valley", -110.10, 36.99),
    ("horseshoe-bend", "Horseshoe Bend", -111.51, 36.88),
    ("canyon-de-chelly", "Canyon de Chelly", -109.43, 36.13),
    ("mesa-verde", "Mesa Verde", -108.46, 37.19),
    ("sedona", "Sedona", -111.77, 34.87),
    ("meteor-crater", "Meteor Crater", -111.02, 35.03),
]
ELEVATION_BOX = (0.32, 0.26)
RELIEF_BOX = (0.14, 0.11)

R = 6378137.0
HALF = math.pi * R


def tile_xy(lon, lat, z):
    n = 2**z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch_tile(z, x, y):
    path = CACHE / f"{z}-{x}-{y}.png"
    if not path.exists():
        CACHE.mkdir(exist_ok=True)
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "stac-sample-builder"})) as r:
            path.write_bytes(r.read())
    rgb = np.asarray(Image.open(io.BytesIO(path.read_bytes())).convert("RGB")).astype(np.float64)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def terrain(bbox, z, res):
    """Elevation in metres over bbox (west, south, east, north) on a lon/lat grid of `res` degrees, from Terrarium tiles at zoom z."""
    west, south, east, north = bbox
    x0, y0 = (int(math.floor(v)) for v in tile_xy(west, north, z))
    x1, y1 = (int(math.floor(v)) for v in tile_xy(east, south, z))
    mosaic = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
    for ty in range(y0, y1 + 1):
        for tx in range(x0, x1 + 1):
            mosaic[(ty - y0) * 256 : (ty - y0 + 1) * 256, (tx - x0) * 256 : (tx - x0 + 1) * 256] = fetch_tile(z, tx, ty)
    size = 2 * HALF / 2**z
    src_transform = rasterio.Affine(size / 256, 0, -HALF + x0 * size, 0, -size / 256, HALF - y0 * size)
    width, height = round((east - west) / res), round((north - south) / res)
    out = np.zeros((height, width))
    reproject(
        mosaic,
        out,
        src_transform=src_transform,
        src_crs="EPSG:3857",
        dst_transform=from_bounds(west, south, east, north, width, height),
        dst_crs="EPSG:4326",
        resampling=Resampling.bilinear,
    )
    return out


RAMP = [(0.0, (88, 120, 72)), (0.25, (168, 160, 104)), (0.5, (196, 150, 104)), (0.75, (170, 124, 98)), (1.0, (244, 238, 230))]


def relief(elev, bbox):
    """A hillshade (sun at 315°, 45° up) over a hypsometric tint, as RGB uint8."""
    west, south, east, north = bbox
    lat = math.radians((south + north) / 2)
    dx = (east - west) / elev.shape[1] * 111320 * math.cos(lat)
    dy = (north - south) / elev.shape[0] * 110540
    gy, gx = np.gradient(elev, dy, dx)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    az, alt = math.radians(315), math.radians(45)
    shade = np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
    lo, hi = np.percentile(elev, [2, 98])
    t = np.clip((elev - lo) / max(hi - lo, 1), 0, 1)
    stops = np.array([s for s, _ in RAMP])
    colours = np.array([c for _, c in RAMP], dtype=np.float64)
    tint = np.stack([np.interp(t, stops, colours[:, i]) for i in range(3)])
    return np.clip(tint * (0.3 + 0.7 * shade), 0, 255).astype(np.uint8)


def write_cog(path, data, bbox, **options):
    count, height, width = data.shape
    profile = {
        "driver": "COG",
        "width": width,
        "height": height,
        "count": count,
        "dtype": data.dtype.name,
        "crs": "EPSG:4326",
        "transform": from_bounds(*bbox, width, height),
        "blocksize": 256,
        **options,
    }
    with rasterio.open(path, "w", **profile) as dst:
        dst.write(data)


def link(rel, href, kind="application/json", **extra):
    return {"rel": rel, "href": href, "type": kind, **extra}


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n")


def item(collection, item_id, title, bbox, gsd, datetime, asset):
    w, s, e, n = (round(v, 6) for v in bbox)
    return {
        "type": "Feature",
        "stac_version": "1.0.0",
        "stac_extensions": EXT,
        "id": item_id,
        "collection": collection,
        "bbox": [w, s, e, n],
        "geometry": {"type": "Polygon", "coordinates": [[[w, s], [e, s], [e, n], [w, n], [w, s]]]},
        "properties": {"datetime": datetime, "title": title, "gsd": gsd, "proj:epsg": 4326},
        "assets": asset,
        "links": [link("root", "../../catalog.json"), link("parent", "../collection.json"), link("collection", "../collection.json")],
    }


def gsd_of(res, lat):
    return round(res * 111320 * math.cos(math.radians(lat)))


ELEVATION_ASSET = {"title": "Elevation in metres", "roles": ["data"], "type": "image/tiff; application=geotiff; profile=cloud-optimized"}
RELIEF_ASSET = {"title": "Shaded relief (RGB)", "roles": ["visual"], "type": "image/tiff; application=geotiff; profile=cloud-optimized"}

items = {"elevation": [], "relief": []}


def add(collection, item_id, title, bbox, res, data, datetime, nodata=None):
    folder = HERE / collection / item_id
    folder.mkdir(parents=True)
    if collection == "elevation":
        write_cog(folder / f"{item_id}.tif", data, bbox, compress="DEFLATE", predictor=2, nodata=nodata)
        asset = {"elevation": {"href": f"./{item_id}.tif", **ELEVATION_ASSET, "raster:bands": [{"data_type": "int16", "unit": "m", **({"nodata": nodata} if nodata is not None else {})}]}}
    else:
        write_cog(folder / f"{item_id}.tif", data, bbox, compress="JPEG", quality=85)
        asset = {"visual": {"href": f"./{item_id}.tif", **RELIEF_ASSET}}
    record = item(collection, item_id, title, bbox, gsd_of(res, (bbox[1] + bbox[3]) / 2), datetime, asset)
    write_json(folder / f"{item_id}.json", record)
    items[collection].append(record)


for collection in ("elevation", "relief"):
    shutil.rmtree(HERE / collection, ignore_errors=True)

# Grand Canyon, from the rasters beside this folder: relief in two halves, elevation whole at a third of the resolution.
with rasterio.open(DATA / "grand-canyon-relief.tif") as src:
    west, south, east, north = src.bounds
    middle = (west + east) / 2
    for half, box in (("west", (west, south, middle, north)), ("east", (middle, south, east, north))):
        window = window_from_bounds(*box, src.transform).round_offsets().round_lengths()
        add("relief", f"grand-canyon-{half}-relief", f"Grand Canyon {half} relief", box, abs(src.transform.a), src.read(window=window), "2024-01-01T00:00:00Z")
with rasterio.open(DATA / "grand-canyon-dem.tif") as src:
    shape = (1, src.height // 3, src.width // 3)
    dem = src.read(out_shape=shape, resampling=Resampling.average)
    add("elevation", "grand-canyon-elevation", "Grand Canyon elevation", tuple(src.bounds), abs(src.transform.a) * 3, dem, "2024-01-01T00:00:00Z", nodata=src.nodata)

for site, title, lon, lat in SITES:
    w, h = ELEVATION_BOX
    box = (lon - w / 2, lat - h / 2, lon + w / 2, lat + h / 2)
    res = 0.00125  # about 110 m
    elev = terrain(box, 10, res)
    add("elevation", f"{site}-elevation", f"{title} elevation", box, res, np.round(elev).astype(np.int16)[None], SRTM)
    w, h = RELIEF_BOX
    box = (lon - w / 2, lat - h / 2, lon + w / 2, lat + h / 2)
    res = 0.0003  # about 27 m
    add("relief", f"{site}-relief", f"{title} relief", box, res, relief(terrain(box, 12, res), box), SRTM)

COLLECTIONS = {
    "elevation": ("Elevation", "Terrain height in metres, about 110 m (Grand Canyon: 90 m)."),
    "relief": ("Shaded relief", "Hillshade over a hypsometric tint, about 27 m."),
}
for collection, (title, description) in COLLECTIONS.items():
    records = items[collection]
    boxes = [r["bbox"] for r in records]
    dates = sorted(r["properties"]["datetime"] for r in records)
    write_json(
        HERE / collection / "collection.json",
        {
            "type": "Collection",
            "stac_version": "1.0.0",
            "id": collection,
            "title": title,
            "description": description,
            "license": "various",
            "extent": {
                "spatial": {"bbox": [[min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]]},
                "temporal": {"interval": [[dates[0], dates[-1]]]},
            },
            "links": [link("root", "../catalog.json"), link("parent", "../catalog.json")]
            + [link("item", f"./{r['id']}/{r['id']}.json", "application/geo+json") for r in records],
        },
    )

write_json(
    HERE / "catalog.json",
    {
        "type": "Catalog",
        "stac_version": "1.0.0",
        "id": "colorado-plateau",
        "title": "Colorado Plateau",
        "description": "Elevation and shaded relief at twelve sites across the Colorado Plateau. Every link is relative, so the catalog works wherever the folder is served from.",
        "links": [link("root", "./catalog.json")] + [link("child", f"./{c}/collection.json", title=t) for c, (t, _) in COLLECTIONS.items()],
    },
)
