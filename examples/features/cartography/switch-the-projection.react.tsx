/**
 * Switch the projection: the React version of switch-the-projection.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, type OmMapHandle, type Selection } from "@nika-js/onlymap/react";
import { resolveProjection } from "@nika-js/onlymap";

type LngLat = [number, number];
type Line = { type: "Feature"; properties: { kind: string }; geometry: { type: "LineString"; coordinates: LngLat[] } };

const THEME = {
  "--om-widget-bg": "rgba(13, 17, 23, .92)", "--om-widget-fg": "#e6edf3", "--om-widget-muted": "#8b949e",
  "--om-widget-border": "#30363d", "--om-widget-hover-bg": "#161b22",
} as CSSProperties;
const PANEL: CSSProperties = {
  background: "rgba(13, 17, 23, .92)", color: "#e6edf3", border: "1px solid #30363d", borderRadius: 10,
  padding: "12px 14px", font: "13px/1.45 system-ui, sans-serif", maxWidth: 290,
};
const BUTTON: CSSProperties = {
  font: "inherit", fontSize: 12.5, padding: "5px 10px", borderRadius: 7, cursor: "pointer",
  background: "#161b22", color: "#e6edf3", border: "1px solid #30363d",
};
const PRESSED: CSSProperties = { background: "#f0883e", color: "#0d1117", borderColor: "#f0883e" };
const SECTION: CSSProperties = { marginTop: 10, paddingTop: 9, borderTop: "1px solid #30363d" };
const CODE: CSSProperties = { color: "#79c0ff", font: "12px ui-monospace, SFMono-Regular, Menlo, monospace" };
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#0d1117", color: "#e6edf3", border: "1px solid #30363d",
  boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif",
};
const CELL: CSSProperties = { textAlign: "right", padding: "2px 0 2px 8px", borderTop: "1px solid #21262d", color: "#c9d1d9", whiteSpace: "nowrap" };
const HEAD: CSSProperties = { textAlign: "right", fontWeight: 500, color: "#8b949e", padding: "2px 0 4px 8px" };

// The projection buttons: [crs, label]. "" is Web Mercator, the map's default plane.
const PROJECTIONS: [string, string][] = [
  ["", "Web Mercator"], ["EPSG:5070", "Albers · USA"], ["EPSG:3035", "LAEA · Europe"], ["EPSG:27700", "British National Grid"],
  ["EPSG:3577", "Albers · Australia"], ["EPSG:2193", "NZTM · New Zealand"], ["EPSG:3414", "SVY21 · Singapore"],
];
// The "View" links: [label, center, zoom]. They move the camera only. They do not change the projection.
const VIEWS: [string, LngLat, number][] = [
  ["World", [10, 30], 1.6], ["USA", [-96, 38], 3.4], ["Europe", [12, 52], 3.3], ["Britain", [-2.5, 54.5], 4.3],
  ["Australia", [134, -27], 3.4], ["New Zealand", [172, -41], 4.2], ["Singapore", [103.84, 1.355], 10.6],
];

/** Makes a graticule: meridians and parallels as lines with a point every `sample` degrees, so that a projection can bend them. */
function graticule([w, s, e, n]: [number, number, number, number], step: number, sample: number, origin: LngLat = [w, s]): { type: "FeatureCollection"; features: Line[] } {
  const range = (from: number, to: number, by: number) => {
    const out: number[] = [];
    for (let v = from; v <= to + 1e-9; v = +(v + by).toFixed(3)) out.push(v);
    return out;
  };
  const line = (kind: string, coordinates: LngLat[]): Line => ({ type: "Feature", properties: { kind }, geometry: { type: "LineString", coordinates } });
  return {
    type: "FeatureCollection",
    features: [
      ...range(origin[0], e, step).map((lng) => line("meridian", range(s, n, sample).map((lat): LngLat => [lng, lat]))),
      ...range(origin[1], n, step).map((lat) => line("parallel", range(w, e, sample).map((lng): LngLat => [lng, lat]))),
    ],
  };
}
// 15° lines for the world. A fine 0.1° grid over Singapore, because no 15° line passes there.
const WORLD_GRATICULE = graticule([-180, -85, 180, 85], 15, 2, [-180, -75]);
const FINE_GRATICULE = graticule([103.3, 0.9, 104.5, 1.9], 0.1, 0.005);

// Two baselines between MRT stations. We know their true length.
// East–west: Tuas Link to Changi Airport. North–south: Woodlands North to Marina South Pier.
// The table measures them in every projection.
const BASELINES = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { name: "Tuas Link → Changi Airport", axis: "ew" }, geometry: { type: "LineString", coordinates: [[103.636772, 1.340294], [103.988533, 1.357573]] } },
    { type: "Feature", properties: { name: "Woodlands North → Marina South Pier", axis: "ns" }, geometry: { type: "LineString", coordinates: [[103.785713, 1.448289], [103.86282, 1.271446]] } },
    { type: "Feature", properties: { name: "Tuas Link" }, geometry: { type: "Point", coordinates: [103.636772, 1.340294] } },
    { type: "Feature", properties: { name: "Changi Airport" }, geometry: { type: "Point", coordinates: [103.988533, 1.357573] } },
    { type: "Feature", properties: { name: "Woodlands North" }, geometry: { type: "Point", coordinates: [103.785713, 1.448289] } },
    { type: "Feature", properties: { name: "Marina South Pier" }, geometry: { type: "Point", coordinates: [103.86282, 1.271446] } },
  ],
};
const BASELINE_LINES = BASELINES.features.filter((f) => f.geometry.type === "LineString") as unknown as { properties: { axis: "ew" | "ns" }; geometry: { coordinates: [LngLat, LngLat] } }[];

/** The true length in metres on the WGS84 ellipsoid (Vincenty, 1975). At this distance, it is correct to less than a millimetre. */
function vincenty([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const a = 6378137, f = 1 / 298.257223563, b = a * (1 - f), rad = Math.PI / 180;
  const L = (lng2 - lng1) * rad, U1 = Math.atan((1 - f) * Math.tan(lat1 * rad)), U2 = Math.atan((1 - f) * Math.tan(lat2 * rad));
  const sinU1 = Math.sin(U1), cosU1 = Math.cos(U1), sinU2 = Math.sin(U2), cosU2 = Math.cos(U2);
  let lambda = L, sinSigma = 0, cosSigma = 0, sigma = 0, cos2Alpha = 0, cos2SigmaM = 0;
  for (let i = 0; i < 100; i++) {
    const sinL = Math.sin(lambda), cosL = Math.cos(lambda);
    sinSigma = Math.hypot(cosU2 * sinL, cosU1 * sinU2 - sinU1 * cosU2 * cosL);
    cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosL;
    sigma = Math.atan2(sinSigma, cosSigma);
    const sinAlpha = (cosU1 * cosU2 * sinL) / sinSigma;
    cos2Alpha = 1 - sinAlpha * sinAlpha;
    cos2SigmaM = cos2Alpha ? cosSigma - (2 * sinU1 * sinU2) / cos2Alpha : 0;
    const C = (f / 16) * cos2Alpha * (4 + f * (4 - 3 * cos2Alpha));
    const prev = lambda;
    lambda = L + (1 - C) * f * sinAlpha * (sigma + C * sinSigma * (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
    if (Math.abs(lambda - prev) < 1e-12) break;
  }
  const u2 = (cos2Alpha * (a * a - b * b)) / (b * b);
  const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
  const B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  const dSigma = B * sinSigma * (cos2SigmaM + (B / 4) * (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) - (B / 6) * cos2SigmaM * (-3 + 4 * sinSigma * sinSigma) * (-3 + 4 * cos2SigmaM * cos2SigmaM)));
  return b * A * (sigma - dSigma);
}
const TRUTH = Object.fromEntries(BASELINE_LINES.map((f) => [f.properties.axis, vincenty(...f.geometry.coordinates)])) as Record<"ew" | "ns", number>;
const km = (m: number) => `${(m / 1000).toFixed(3)} km`;
const fmt = (err: number) => {
  if (!Number.isFinite(err)) return "—";
  const abs = Math.abs(err);
  const num = abs < 1 ? `${(err * 100).toFixed(1)} cm` : abs < 1000 ? `${err.toFixed(1)} m` : `${(err / 1000).toFixed(1)} km`;
  return (err > 0 ? "+" : "") + num;
};

/**
 * The table rows, one per projection. Each value is a baseline's straight-line length in that projection
 * minus its true length. A grid used far from its own region can be wrong by kilometres.
 */
function useBaselineErrors(): Record<string, string[]> | null {
  const [rows, setRows] = useState<Record<string, string[]> | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all(
      PROJECTIONS.map(async ([crs]) => {
        const projection = await resolveProjection(crs || "EPSG:3857");
        return [crs, BASELINE_LINES.map((f) => {
          if (!projection) return "—";
          const [p, q] = f.geometry.coordinates.map((ll) => projection.forward(ll));
          return fmt(Math.hypot(q[0] - p[0], q[1] - p[1]) * projection.metresPerUnit - TRUTH[f.properties.axis]);
        })] as const;
      }),
    ).then((list) => live && setRows(Object.fromEntries(list)));
    return () => void (live = false);
  }, []);
  return rows;
}

export default function SwitchTheProjection() {
  const map = useRef<OmMapHandle>(null);
  const [crs, setCrs] = useState("");
  const [showBaselines, setShowBaselines] = useState(true);
  const [readout, setReadout] = useState<{ crs: string; ms: number } | null>(null);
  const [hover, setHover] = useState<Selection | null>(null);
  const errors = useBaselineErrors();
  const switchedAt = useRef<number | null>(null);

  // Each switch is one step in the map's history. Cmd/Ctrl-Z (or the undo-redo widget) goes back to the previous projection.
  const switchTo = (next: string) => {
    const before = crs;
    if (next === before) return;
    switchedAt.current = performance.now();
    setCrs(next);
    map.current?.history.record({ undo: () => setCrs(before), redo: () => setCrs(next) });
  };
  // Time the switch: from the button press to the first settled frame in the new projection.
  useEffect(() => {
    const t0 = switchedAt.current;
    if (t0 === null || !map.current) return;
    switchedAt.current = null;
    void map.current.whenSettled({ timeout: 30000 }).then(() => setReadout({ crs, ms: performance.now() - t0 }));
  }, [crs]);

  const tooltip = (layerId: string, o: Record<string, unknown>) => {
    if (layerId === "cities") return <><b>{String(o.name)}</b><br /><span style={{ color: "#8b949e" }}>{String(o.country)} · {String(o.population)} million</span></>;
    if (layerId === "sg-rail") return <><b>{String(o.line)}</b><br /><span style={{ color: "#8b949e" }}>{String(o.from)} – {String(o.to)} · opened {String(o.year)}</span></>;
    if (layerId === "baselines") return <b>{String(o.name)}</b>;
    return <><b>{String(o.name)}</b><br /><span style={{ color: "#8b949e" }}>{String(o.continent)}</span></>;
  };

  return (
    <OmMap ref={map} crs={crs || undefined} center={[10, 30]} zoom={1.6} basemap="none" validate style={{ height: "100vh", background: "#0d1117", ...THEME }}>
      {/* Graticules show the projection most clearly. They are drawn first, under the outlines. Each one shows in its own zoom range. */}
      <OmLayer id="graticule" type="GeoJsonLayer" data={WORLD_GRATICULE} label="Graticule (15°)" color="#3d5a80" stroked filled={false}
        getLineColor={[61, 90, 128, 160]} getLineWidth={1} lineWidthUnits="pixels" visibleZoomRange={[0, 8]} />
      <OmLayer id="graticule-fine" type="GeoJsonLayer" data={FINE_GRATICULE} label="Graticule (0.1°)" color="#39c5bb" stroked filled={false}
        getLineColor={[57, 197, 187, 150]} getLineWidth={1} lineWidthUnits="pixels" visibleZoomRange={[8, 24]} />

      {/* World outlines (Natural Earth 110m). Above zoom 8, the regional outlines replace them. */}
      <OmLayer id="countries" type="GeoJsonLayer" data="/dev/data/world-countries.geojson" label="Countries" color="#e6edf3" visibleZoomRange={[0, 8]}
        stroked filled getFillColor={[48, 54, 61, 200]} getLineColor={[230, 237, 243, 180]} getLineWidth={1} lineWidthUnits="pixels" lineWidthMinPixels={0.8}
        pickable onHover={setHover} />
      <OmLayer id="cities" type="ScatterplotLayer" data="/dev/data/world-cities.json" label="Cities, by population" color="#f0883e"
        getPosition="[$lon, $lat]" getRadius="scale($population, sqrt, [1.5, 7], domain=[0.1, 36])" radiusUnits="pixels"
        getFillColor={[240, 136, 62, 220]} pickable onHover={setHover} />
      {/* Detailed outlines for the Singapore region. They use a different line colour. */}
      <OmLayer id="region" type="GeoJsonLayer" data="/dev/data/singapore-region-countries.geojson" label="Coastline (Singapore region)" color="#e3b341"
        visibleZoomRange={[8, 24]} stroked filled getFillColor={[48, 54, 61, 200]} getLineColor={[227, 179, 65, 200]} getLineWidth={1}
        lineWidthUnits="pixels" lineWidthMinPixels={0.8} pickable onHover={setHover} />
      {/* Singapore's rail network. `$color` reads each line's official colour from the feature. */}
      <OmLayer id="sg-rail" type="GeoJsonLayer" data="/dev/data/sg-rail-lines.geojson" label="Singapore MRT and LRT" color="#df2518"
        visibleZoomRange={[6, 24]} getLineColor="$color" getLineWidth={2.4} lineWidthUnits="pixels" stroked filled={false} pickable onHover={setHover} />
      <OmLayer id="baselines" type="GeoJsonLayer" data={BASELINES} label="Baselines, measured below" color="#f778ba" visibleZoomRange={[8, 24]}
        visible={showBaselines} stroked filled={false} getLineColor={[247, 120, 186, 230]} getLineWidth={2} lineWidthUnits="pixels"
        pointType="circle" getFillColor={[247, 120, 186, 255]} getPointRadius={4} pointRadiusUnits="pixels" pickable onHover={setHover} />

      <OmWidget position="top-left">
        <div style={PANEL}>
          <b style={{ color: "#f0883e" }}>Switch the projection.</b> The map draws again in place. The data is in longitude/latitude, so it does not change. The camera does not move.
          <div role="group" aria-label="Projection" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
            {PROJECTIONS.map(([code, label]) => (
              <button key={code} aria-pressed={crs === code} style={{ ...BUTTON, ...(crs === code ? PRESSED : null) }} onClick={() => switchTo(code)}>
                {label}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 8, color: "#8b949e", fontSize: 12.5 }}>
            View:{" "}
            {VIEWS.map(([label, center, zoom], i) => (
              <span key={label}>
                {i > 0 && " · "}
                <a style={{ color: "#79c0ff", cursor: "pointer" }} onClick={() => map.current?.flyTo(center, zoom, { duration: 600 })}>{label}</a>
              </span>
            ))}
          </div>
          <div style={{ ...SECTION, color: "#8b949e", fontVariantNumeric: "tabular-nums", minHeight: "2.9em" }}>
            {readout ? (
              <>Switched to <code style={CODE}>{readout.crs || "Web Mercator"}</code> in <code style={CODE}>{readout.ms.toFixed(0)} ms</code>. The camera did not move. Nothing reloaded.</>
            ) : (
              "Select a projection. This line shows how long the switch takes."
            )}
          </div>
          {/* The checkbox shows or hides the baselines and their table together. */}
          <label style={{ display: "flex", alignItems: "center", gap: 7, ...SECTION, marginTop: 9, color: "#8b949e", cursor: "pointer" }}>
            <input type="checkbox" checked={showBaselines} onChange={(e) => setShowBaselines(e.target.checked)} style={{ accentColor: "#f778ba", margin: 0 }} />
            Show the Singapore baselines and their measurements
          </label>
          {showBaselines && errors && (
            <div style={SECTION}>
              <p style={{ margin: "0 0 6px", color: "#8b949e" }}>
                The error of each Singapore <b style={{ color: "#f778ba" }}>baseline</b> in each projection. Each value is the straight-line length in the projection
                minus the true length on the WGS84 ellipsoid. E–W: Tuas Link to Changi Airport. N–S: Woodlands North to Marina South Pier.
              </p>
              <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
                <thead>
                  <tr>
                    <th style={{ ...HEAD, textAlign: "left", paddingLeft: 0 }}>Measured in</th>
                    <th style={HEAD}>E–W, true {km(TRUTH.ew)}</th>
                    <th style={HEAD}>N–S, true {km(TRUTH.ns)}</th>
                  </tr>
                </thead>
                <tbody>
                  {PROJECTIONS.map(([code, label]) => {
                    const current = code === crs;
                    const look: CSSProperties = current ? { color: "#e6edf3", fontWeight: 600 } : {};
                    return (
                      <tr key={code} aria-current={current}>
                        <td style={{ ...CELL, ...look, textAlign: "left", paddingLeft: 0, ...(current ? { color: "#f0883e" } : null) }}>{label.replace(" · ", ", ")}</td>
                        {errors[code].map((text, i) => <td key={i} style={{ ...CELL, ...look }}>{text}</td>)}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </OmWidget>

      <OmWidget type="legend" position="top-right" />
      <OmWidget type="scale-bar" position="bottom-right" />
      <OmWidget type="undo-redo" position="bottom-end" />
      <OmWidget type="attribution" position="bottom-start" text="Countries and cities: Natural Earth · Singapore outline: geoBoundaries (URA) · rail: © OpenStreetMap contributors" />

      <OmOverlay anchorFrom="selection" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          return o && sel ? <div style={TIP}>{tooltip(sel.layerId, o)}</div> : null;
        }}
      </OmOverlay>
    </OmMap>
  );
}
