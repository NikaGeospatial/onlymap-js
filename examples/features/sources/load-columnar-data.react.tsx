/**
 * Load columnar data — the React version of load-columnar-data.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap, type OmMapHandle, type Selection } from "@nika-js/onlymap/react";

const THEME = {
  "--om-widget-bg": "#12151d", "--om-widget-fg": "#f1f4f9", "--om-widget-muted": "#878ea1",
  "--om-widget-border": "#262b37", "--om-widget-hover-bg": "#1b202a", "--om-widget-fold-breakpoint": "768px",
} as CSSProperties;
const PANEL: CSSProperties = { background: "rgba(18,21,29,.92)", color: "#eef1f6", padding: "10px 14px", borderRadius: 8, font: "12px/1.5 system-ui, sans-serif", boxShadow: "0 2px 10px rgba(0,0,0,.4)" };
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 18, margin: "3px 0" };
const NAV: CSSProperties = { font: "12px system-ui, sans-serif", padding: "6px 10px", border: "1px solid #2b313d", borderRadius: 6, background: "#12151d", color: "#e8ecf3", boxShadow: "0 2px 8px rgba(0,0,0,.45)", cursor: "pointer", marginRight: 6 };
const TIP: CSSProperties = { padding: "7px 10px", borderRadius: 7, background: "#12151d", color: "#f1f4f9", border: "1px solid #262b37", boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif" };

// watch="viewport" makes the chart again from the data on the screen. The spec is plain Vega-Lite. `config` sets its colors.
const HISTOGRAM = {
  background: "transparent",
  mark: { type: "bar", color: "#38bdf8" },
  encoding: {
    x: { field: "magnitude", type: "quantitative", bin: true, title: "magnitude" },
    y: { aggregate: "count", type: "quantitative" },
  },
  config: {
    view: { stroke: "transparent" },
    axis: { labelColor: "#878ea1", titleColor: "#c3cad8", gridColor: "#232936", domainColor: "#333a48", tickColor: "#333a48" },
  },
};

/** Statistics on the full, unfiltered layer read the Float64Array column directly. They build no rows to count them. */
function QuakeStats() {
  const { stats } = useOmMap(["data:quakes"]);
  const mag = stats("quakes", "magnitude", { filtered: false });
  const depth = stats("quakes", "depth_km", { filtered: false });
  const ready = mag.count > 0;
  return (
    <div style={PANEL}>
      <strong style={{ color: "#facc15" }}>Earthquakes, past week (Arrow columns)</strong>
      <div style={ROW}><span style={{ color: "#878ea1" }}>Earthquakes</span><b>{ready ? mag.count : "—"}</b></div>
      <div style={ROW}><span style={{ color: "#878ea1" }}>Largest magnitude</span><b>{ready ? `M ${mag.max.toFixed(1)}` : "—"}</b></div>
      <div style={ROW}><span style={{ color: "#878ea1" }}>Average magnitude</span><b>{ready ? `M ${mag.mean.toFixed(2)}` : "—"}</b></div>
      <div style={ROW}><span style={{ color: "#878ea1" }}>Deepest</span><b>{ready ? `${depth.max.toFixed(0)} km` : "—"}</b></div>
    </div>
  );
}

export default function LoadColumnarData() {
  const map = useRef<OmMapHandle>(null);
  const [visible, setVisible] = useState<Record<string, boolean>>({ countries: false, "kml-landmarks": false, "quakes-csv": true, "regions-arrow": true, quakes: true });
  const [magnitude, setMagnitude] = useState<[number, number]>([-2, 10]);
  const [hover, setHover] = useState<Selection | null>(null);

  // At world zoom, the San Francisco layers are too small to see. These buttons show one of them and fly there.
  const showSF = (id: "regions-arrow" | "kml-landmarks") => setVisible((v) => ({ ...v, "regions-arrow": id === "regions-arrow", "kml-landmarks": id === "kml-landmarks" }));
  const fly = (center: [number, number], zoom: number) => map.current?.flyTo(center, zoom, { duration: 1500 });
  const toggle = (id: string, next: boolean) => setVisible((v) => ({ ...v, [id]: next }));

  return (
    <OmMap ref={map} center={[-150, 35]} zoom={2.2} basemap="dark-matter" style={{ height: "100vh", ...THEME }}>
      {/* A Shapefile is a set of files. Give the .shp, and the loader adds the .dbf attributes to each geometry. */}
      <OmLayer id="countries" type="GeoJsonLayer" data="/dev/data/ne-countries/ne_110m_admin_0_countries.shp"
        label="Countries (Shapefile)" color="#e2e8f0" filled={false} stroked getLineColor={[226, 232, 240]}
        lineWidthMinPixels={1.6} opacity={0.9} visible={visible.countries} />
      {/* This KML file has points, lines and polygons. They become GeoJSON features, so one layer draws all of them. */}
      <OmLayer id="kml-landmarks" type="GeoJsonLayer" data="/dev/data/sf-landmarks.kml"
        label="SF landmarks (KML)" color="#facc15" filled stroked getFillColor={[250, 204, 21, 200]}
        getLineColor={[254, 240, 138]} getLineWidth={3} lineWidthUnits="pixels" lineWidthMinPixels={2}
        getPointRadius={5} pointRadiusUnits="pixels" visible={visible["kml-landmarks"]} />
      {/* CSV also loads as columns. The parser changes the rows into typed arrays. */}
      <OmLayer id="quakes-csv" type="ScatterplotLayer" data="/dev/data/quakes-usgs.csv"
        label="Earthquakes (CSV copy)" color="#4b5b74" getPosition="[$longitude, $latitude]" getRadius={2.5} radiusUnits="pixels"
        visible={visible["quakes-csv"]} />
      {/* A GeoArrow polygon column becomes GeoJSON feature rows. Polygons, picking and animation work as with a .geojson file. */}
      <OmLayer id="regions-arrow" type="GeoJsonLayer" data="/dev/data/sf-districts.arrow"
        label="SF districts (GeoArrow)" color="#22d3ee" filled stroked getFillColor={[34, 211, 238, 60]}
        getLineColor={[103, 232, 249]} lineWidthMinPixels={1.6} pickable visible={visible["regions-arrow"]} />
      {/* $geometry reads the GeoArrow point column, and $magnitude reads a Float64Array. filterRange filters on the GPU. */}
      <OmLayer id="quakes" type="ScatterplotLayer" data="/dev/data/earthquakes.arrow"
        label="Earthquakes, past week (USGS)" color="#f43f5e" getPosition="$geometry"
        getFillColor="scale($magnitude, sequential, ['#0ea5e9', '#facc15', '#f43f5e'], domain=[0, 7])"
        getRadius="scale($magnitude, sqrt, [1.5, 18], domain=[0, 7])" radiusUnits="pixels" pickable
        filterField="magnitude" filterRange={magnitude} visible={visible.quakes} onHover={setHover} />

      <OmWidget type="legend" title="Layers" position="top-right" interactive onToggleLayer={toggle} />
      {/* The filter widget sets its slider from the real range of the field. So it watches the data and the layers. */}
      <OmWidget type="filter" layer="quakes" field="magnitude" title="Magnitude" watch="layers data:quakes" position="top-right"
        style={{ marginTop: 215 }} onFilterChange={(_, { range }) => range && setMagnitude(range)} />
      <OmWidget position="top-left">
        <QuakeStats />
      </OmWidget>
      <OmWidget position="bottom-right">
        <div>
          <button style={NAV} onClick={() => fly([-150, 35], 2.2)}>World earthquakes</button>
          <button style={NAV} onClick={() => toggle("countries", !visible.countries)}>Countries (SHP)</button>
          <button style={NAV} onClick={() => { showSF("regions-arrow"); fly([-122.447, 37.765], 11.6); }}>SF districts (GeoArrow) →</button>
          <button style={NAV} onClick={() => { showSF("kml-landmarks"); fly([-122.43, 37.775], 12); }}>SF landmarks (KML) →</button>
        </div>
      </OmWidget>
      <OmWidget type="vega-lite" layer="quakes" watch="viewport data:quakes" title="Magnitude (in view)" position="bottom-left" spec={HISTOGRAM} />

      {/* Picking on columnar data: deck.gl gives an index. The selection's object is read from the columns at that index. */}
      <OmOverlay anchorFrom="selection" layer="quakes" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          return o ? (
            <div style={TIP}>
              <b>M {String(o.magnitude)}</b> · {String(o.place)}
              <br />
              <span style={{ color: "#878ea1" }}>depth {String(o.depth_km)} km</span>
            </div>
          ) : null;
        }}
      </OmOverlay>
    </OmMap>
  );
}
