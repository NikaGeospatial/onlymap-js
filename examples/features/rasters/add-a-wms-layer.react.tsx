/**
 * Add a WMS layer — the React version of add-a-wms-layer.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";

// NASA MODIS imagery from a WMS in Web Mercator (EPSG:3857). OnlyMapJS fills in {time}, {width}, {height} and {bbox-epsg-3857} for each tile.
const MODIS =
  "https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&STYLES=&FORMAT=image/jpeg&CRS=EPSG:3857&TIME={time}&WIDTH={width}&HEIGHT={height}&BBOX={bbox-epsg-3857}";
// OpenStreetMap roads and places from a second WMS, in EPSG:4326.
// WMS 1.3.0 writes this box latitude first. Each image is warped onto its Web Mercator tile.
const ROADS =
  "https://ows.terrestris.de/osm/service?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OSM-Overlay-WMS&STYLES=&FORMAT=image/png&TRANSPARENT=true&CRS=EPSG:4326&WIDTH={width}&HEIGHT={height}&BBOX={bbox-epsg-4326}";

export default function AddAWmsLayer() {
  // Which layers show. The legend changes this.
  const [visible, setVisible] = useState({ modis: true, roads: true });
  // A message for the reader when tiles fail to load.
  const [error, setError] = useState<string | null>(null);

  return (
    <OmMap center={[12.9, 42.2]} zoom={5.6} basemap="dark-matter" style={{ height: "100vh" }}
      // Called when a layer's tiles fail to load (for example, the service is down). Show a message.
      onLayerError={(layerId, failure) => setError(`Some ${layerId} tiles could not be loaded from ${failure.host}.`)}>
      {/* OnlyMapJS fills {time} from `time`. The time slider changes `time`, and the tiles load again in place. */}
      <OmLayer id="modis" type="TileLayer" tileSize={512} maxZoom={8} data={MODIS} time="2026-07-14"
        label="MODIS true colour (WMS, EPSG:3857)" color="#38bdf8" visible={visible.modis} />
      <OmLayer id="roads" type="TileLayer" tileSize={512} opacity={0.85} data={ROADS}
        label="Roads and places (WMS, EPSG:4326)" color="#fb7185" visible={visible.roads} />

      <OmWidget type="time-slider" layer="modis" title="MODIS day" times="2026-07-14/2026-07-20/P1D" duration="10s" loop position="bottom-center" />
      <OmWidget type="legend" title="Layers" position="top-right" interactive onToggleLayer={(id, v) => setVisible((s) => ({ ...s, [id]: v }))} />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget type="attribution" position="bottom-start" text="Imagery: NASA GIBS, part of NASA ESDIS · Roads and places: terrestris OSM-WMS, © OpenStreetMap contributors" />
      <OmWidget position="top-left">
        <div style={{ background: "rgba(16,20,28,.88)", color: "#e2e8f0", padding: "10px 14px", borderRadius: 8, fontSize: 13, maxWidth: 270, lineHeight: 1.45 }}>
          <b style={{ color: "#7dd3fc" }}>A week of weather, from a WMS.</b> Press play to show the days one by one. Use the legend to show or hide each layer.
          {error && <div style={{ color: "#fca5a5", marginTop: 6 }}>{error}</div>}
        </div>
      </OmWidget>
    </OmMap>
  );
}
