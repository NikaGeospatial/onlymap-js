/**
 * Spin a globe: the React version of spin-a-globe.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, type OmMapHandle, type Selection } from "@nika-js/onlymap/react";

const PANEL: CSSProperties = {
  background: "rgba(10, 14, 22, .9)", color: "#eef2f8", border: "1px solid #222b3a", borderRadius: 10,
  padding: "11px 13px", font: "13px/1.45 system-ui, sans-serif", maxWidth: 250,
};
const BUTTON: CSSProperties = {
  font: "inherit", fontSize: 12.5, padding: "5px 10px", borderRadius: 7, cursor: "pointer",
  background: "#172031", color: "#eef2f8", border: "1px solid #2c374a",
};
const PRESSED: CSSProperties = { background: "#fbbf24", color: "#10131a", borderColor: "#fbbf24" };
const NAME: CSSProperties = {
  font: "600 12px/1 system-ui, sans-serif", color: "#fff", letterSpacing: ".02em", padding: "3px 7px",
  borderRadius: 999, background: "rgba(4, 6, 11, .72)", border: "1px solid rgba(255, 255, 255, .18)", whiteSpace: "nowrap",
};
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#0a0e16", color: "#eef2f8", border: "1px solid #222b3a",
  boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif",
};

const CITIES: [string, [number, number]][] = [
  ["London", [-0.1278, 51.5074]], ["Tokyo", [139.7495, 35.687]], ["New York", [-73.982, 40.7519]],
  ["São Paulo", [-46.627, -23.5567]], ["Mumbai", [72.855, 19.0189]], ["Cairo", [31.248, 30.0519]], ["Sydney", [151.2093, -33.8688]],
];
const FLIGHTS: [string, [number, number, number]][] = [
  ["London", [-0.13, 51.5, 4]], ["Tokyo", [139.75, 35.69, 4]], ["Antarctica", [0, -82, 1.8]], ["Whole world", [-20, 30, 1.6]],
];

export default function SpinAGlobe() {
  const map = useRef<OmMapHandle>(null);
  const [projection, setProjection] = useState<"globe" | "mercator">("globe");
  const [basemap, setBasemap] = useState("satellite");
  const [hover, setHover] = useState<Selection | null>(null);

  return (
    <OmMap
      ref={map}
      projection={projection}
      basemap={basemap}
      center={[-20, 30]}
      zoom={1.6}
      style={{ height: "100vh", background: "radial-gradient(circle at 50% 45%, #0c1630 0%, #04060b 70%)" }}
    >
      {/* Routes from London along great circles. The same path is correct on the globe and on the flat map. */}
      <OmLayer id="routes" type="PathLayer" data="/dev/data/london-great-circles.json" label="Great circles from London" color="#fbbf24"
        getPath="$path" getColor={[251, 191, 36, 230]} getWidth={2.5} widthUnits="pixels" pickable onHover={setHover} />
      {/* Cities. The size shows the population (in millions). */}
      <OmLayer id="cities" type="ScatterplotLayer" data="/dev/data/world-cities.json" label="World cities" color="#38bdf8"
        getPosition="[$lon, $lat]" getRadius="scale($population, sqrt, [2.5, 11], domain=[0.1, 36])" radiusUnits="pixels"
        getFillColor={[56, 189, 248, 220]} stroked getLineColor={[4, 6, 11]} lineWidthMinPixels={1} pickable onHover={setHover} />

      {/* City names as overlays. An overlay on the far side of the globe is hidden. */}
      {CITIES.map(([name, at]) => (
        <OmOverlay key={name} anchor={at} interactive={false}>
          <div style={{ ...NAME, transform: "translate(-50%, calc(-100% - 10px))" }}>{name}</div>
        </OmOverlay>
      ))}

      <OmWidget position="top-left">
        <div style={PANEL}>
          <b style={{ color: "#fbbf24" }}>A globe.</b> Drag to turn it. Scroll to zoom in. When you zoom in far, it becomes a flat map.
          <div role="group" aria-label="Projection" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
            {(["globe", "mercator"] as const).map((p) => (
              <button key={p} aria-pressed={projection === p} style={{ ...BUTTON, ...(projection === p ? PRESSED : null) }} onClick={() => setProjection(p)}>
                {p === "globe" ? "Globe" : "Flat map"}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Fly to" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
            {FLIGHTS.map(([label, [lng, lat, zoom]]) => (
              <button key={label} style={BUTTON} onClick={() => map.current?.flyTo([lng, lat], zoom, { duration: 2500, curve: true })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </OmWidget>

      <OmWidget type="basemap-switcher" position="top-right" options={["satellite", "positron", "dark-matter"]} onBasemapChange={setBasemap} />
      <OmWidget type="legend" position="bottom-right" />
      <OmWidget type="attribution" position="bottom-start" text="Cities: Natural Earth" />

      {/* The tooltip for the city or route under the pointer. */}
      <OmOverlay anchorFrom="selection" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          if (!o) return null;
          return sel?.layerId === "routes" ? (
            <div style={TIP}>
              <b>London → {String(o.to)}</b>
              <br />
              <span style={{ color: "#8a93a6" }}>{String(o.km)} km by great circle</span>
            </div>
          ) : (
            <div style={TIP}>
              <b>{String(o.name)}</b>
              <br />
              <span style={{ color: "#8a93a6" }}>
                {String(o.country)} · {String(o.population)} million
              </span>
            </div>
          );
        }}
      </OmOverlay>
    </OmMap>
  );
}
