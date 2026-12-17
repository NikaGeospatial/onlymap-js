/**
 * Map data in a national grid: the React version of map-data-in-a-national-grid.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, type MapController, type Selection } from "@nika-js/onlymap/react";

const THEME = {
  "--om-widget-bg": "#0f1319", "--om-widget-fg": "#f2f5fa", "--om-widget-muted": "#8891a3",
  "--om-widget-border": "#242c38", "--om-widget-hover-bg": "#1a212b",
} as CSSProperties;
const CARD: CSSProperties = {
  background: "rgba(15,19,25,.88)", border: "1px solid #242c38", borderRadius: 8, padding: "8px 11px",
  font: "12.5px/1.45 system-ui, sans-serif", maxWidth: 230, color: "#e9eef6",
};
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#0f1319", color: "#f2f5fa", border: "1px solid #242c38",
  boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif",
};
const CODE: CSSProperties = { color: "#7dd3fc", font: "12.5px ui-monospace, SFMono-Regular, Menlo, monospace" };

/**
 * The SAME three layers, used on both maps. The map needs no change for grid data. Each layer tells its own grid.
 * The shapefile's .prj names British National Grid, so that layer needs no crs.
 * A CSV cannot name its grid, so the towns layer sets crs.
 */
function GridData({ onHover }: { onHover: (sel: Selection | null) => void }) {
  return (
    <>
      <OmLayer id="graticule" type="GeoJsonLayer" data="/dev/data/gb-grid/graticule.geojson" label="Longitude/latitude (GeoJSON)" color="#cbd5e1"
        stroked getLineColor={[226, 232, 240, 90]} getLineWidth={1} lineWidthUnits="pixels" />
      <OmLayer id="coast" type="GeoJsonLayer" data="/dev/data/gb-grid/britain.shp" label="Coastline (shapefile + .prj)" color="#fde68a"
        stroked filled={false} getLineColor={[253, 230, 138, 235]} getLineWidth={1.6} lineWidthUnits="pixels" />
      {/* Plain easting/northing columns. getPosition reads them the same way it reads longitude/latitude. */}
      <OmLayer id="towns" type="ScatterplotLayer" data="/dev/data/gb-grid/towns.csv" crs="EPSG:27700" label="Towns (CSV, eastings/northings)" color="#f97316"
        getPosition="[$easting, $northing]" getRadius="scale($population, sqrt, [3, 13], domain=[60000, 8600000])" radiusUnits="pixels"
        getFillColor={[249, 115, 22, 230]} stroked getLineColor={[15, 19, 25]} lineWidthMinPixels={1} pickable onHover={onHover} />
    </>
  );
}

/** The tooltip: a town's grid reference, shown when the pointer is on the town. */
function TownTip({ hover }: { hover: Selection | null }) {
  return (
    <OmOverlay anchorFrom="selection" selectionType="hover" layer="towns" interactive={false} visible={hover !== null}>
      {(sel) => {
        const o = sel?.object as Record<string, unknown> | undefined;
        return o ? (
          <div style={TIP}>
            <b>{String(o.name)}</b>
            <br />
            <span style={{ color: "#8891a3" }}>E {String(o.easting)} · N {String(o.northing)}<br />population {String(o.population)}</span>
          </div>
        ) : null;
      }}
    </OmOverlay>
  );
}

export default function MapDataInANationalGrid() {
  // The left map's controller. It is kept in state so that the right map can link its camera to it.
  const [mercator, setMercator] = useState<MapController | null>(null);
  const [leftHover, setLeftHover] = useState<Selection | null>(null);
  const [rightHover, setRightHover] = useState<Selection | null>(null);

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#0b0f14", color: "#e9eef6", font: "14px/1.5 system-ui, sans-serif" }}>
      <header style={{ padding: "12px 18px", borderBottom: "1px solid #1f2733" }}>
        <h1 style={{ margin: "0 0 2px", fontSize: 17, letterSpacing: "-.01em" }}>Map data in a national grid</h1>
        <p style={{ margin: 0, color: "#8f99ab", maxWidth: "110ch" }}>
          Two maps show the same files. Left: Web Mercator. The grid data is converted when it loads. Right: the map is drawn in British National Grid
          (<code style={CODE}>crs="EPSG:27700"</code>), and the satellite imagery is warped into it. Pan one map and the other follows. Point at a town to see its grid reference.
        </p>
      </header>

      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2, background: "#1f2733" }}>
        {/* LEFT: Web Mercator. The grid data is converted to longitude/latitude when it loads, so it sits on the imagery. */}
        <OmMap ref={setMercator} center={[-3.2, 54.7]} zoom={4.9} basemap="satellite" style={{ height: "100%", minHeight: 0, ...THEME }}>
          <GridData onHover={setLeftHover} />
          <OmWidget position="top-left">
            <div style={CARD}>
              <b style={{ color: "#fde68a" }}>Web Mercator</b>
              <br />
              <span style={{ color: "#8891a3" }}>The grid data is converted to longitude/latitude when it loads.</span>
            </div>
          </OmWidget>
          <OmWidget type="legend" title="Same three files" position="top-right" />
          <OmWidget type="scale-bar" position="bottom-right" />
          <OmWidget type="attribution" position="bottom-start" text="Coastline and towns: Natural Earth" />
          <TownTip hover={leftHover} />
        </OmMap>

        {/* RIGHT: the map itself is drawn in British National Grid. syncCamera links the two cameras.
            Both cameras use longitude, latitude and zoom, whatever plane the map draws in. */}
        <OmMap syncCamera={mercator} crs="EPSG:27700" center={[-3.2, 54.7]} zoom={4.9} basemap="none" style={{ height: "100%", minHeight: 0, background: "#0b1a2a", ...THEME }}>
          {/* A MapLibre basemap cannot draw in this plane. So the same Sentinel-2 imagery comes in as an image TileLayer,
              and each tile is warped into the grid. */}
          <OmLayer id="imagery" type="TileLayer" data="https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg" tileSize={256} maxZoom={14} />
          <GridData onHover={setRightHover} />
          <OmWidget position="top-left">
            <div style={CARD}>
              <b style={{ color: "#fde68a" }}>British National Grid</b>
              <br />
              <span style={{ color: "#8891a3" }}>Grid north is up, so the meridians lean toward the pole. The imagery is warped into the grid.</span>
            </div>
          </OmWidget>
          <OmWidget type="scale-bar" position="bottom-right" />
          {/* The map credits only the basemaps it chooses. These tiles come from a layer, so the page must credit them. */}
          <OmWidget type="attribution" position="bottom-start"
            text="Imagery: Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017) · Coastline and towns: Natural Earth" />
          <TownTip hover={rightHover} />
        </OmMap>
      </div>
    </div>
  );
}
