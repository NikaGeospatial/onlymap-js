/**
 * Shade the terrain — the React version of shade-the-terrain.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, type EffectDescriptor } from "@nika-js/onlymap/react";

// Styles for the control panel.
const PANEL: CSSProperties = {
  position: "absolute", zIndex: 30, top: 12, left: 12, width: 280, padding: "14px 16px", borderRadius: 10,
  background: "rgba(20, 22, 28, .93)", color: "#f8fafc", font: "13px/1.45 system-ui, sans-serif", boxShadow: "0 6px 24px rgba(0,0,0,.35)",
};
const ROW: CSSProperties = { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 };
const PRE: CSSProperties = { margin: 0, padding: "9px 10px", borderRadius: 6, overflowX: "auto", background: "#0e1017", color: "#cbd5e1", fontSize: 11, lineHeight: 1.4 };
// The print finish that the "Print finish" button turns on.
const VINTAGE: EffectDescriptor[] = [{ preset: "vintage" }];

// One button of a two-button choice. aria-pressed marks the selected one.
function Toggle({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <button aria-pressed={pressed} onClick={onClick}
      style={{ flex: "1 1 auto", padding: "6px 9px", borderRadius: 6, cursor: "pointer", fontSize: 11.5, color: "#e7ecf6", border: `1px solid ${pressed ? "#5c7bb5" : "#394054"}`, background: pressed ? "#38507a" : "#1c2130" }}>
      {children}
    </button>
  );
}

export default function ShadeTheTerrain() {
  // The sun azimuth is a LIST. One azimuth gives the usual web-map relief.
  // Two to four azimuths blend together, as on Swiss maps.
  const [sunAzimuth, setSunAzimuth] = useState("315");
  const [zFactor, setZFactor] = useState(1);
  const [finish, setFinish] = useState(false);

  return (
    // The panel is placed relative to the map's box, not the window.
    <div style={{ position: "relative" }}>
      <div style={PANEL}>
        <h1 style={{ margin: "0 0 6px", fontSize: 14 }}>Shaded relief</h1>
        <p style={{ margin: "0 0 10px", color: "#aab2c5" }}>Global DEM tiles that need no key. The GPU shades them at pitch 0. You do not need a terrain mesh or data of your own.</p>
        {/* Each button only changes a prop. When the sun moves, no tile is built or fetched again. Only the lighting values in the shader change. */}
        <div style={ROW}>
          <Toggle pressed={sunAzimuth === "315"} onClick={() => setSunAzimuth("315")}>One sun</Toggle>
          <Toggle pressed={sunAzimuth !== "315"} onClick={() => setSunAzimuth("315 45 135")}>Three suns</Toggle>
        </div>
        <div style={ROW}>
          <Toggle pressed={zFactor === 1} onClick={() => setZFactor(1)}>z 1×</Toggle>
          <Toggle pressed={zFactor === 2.5} onClick={() => setZFactor(2.5)}>z 2.5×</Toggle>
        </div>
        <div style={ROW}>
          <Toggle pressed={finish} onClick={() => setFinish(true)}>Print finish</Toggle>
          <Toggle pressed={!finish} onClick={() => setFinish(false)}>No finish</Toggle>
        </div>
        <pre style={PRE}>{`<OmLayer\n  id="relief"\n  type="HillshadeLayer"\n  src="terrarium"\n  sunAzimuth="${sunAzimuth}"\n  sunElevation={45}\n  zFactor={${zFactor}}\n/>`}</pre>
        <p style={{ marginTop: 9, color: "#8b93a7", fontSize: 11.5 }}>
          You cannot see the tile edges. Each tile is decoded with a one-pixel border from its eight neighbours. A hillshade uses the slope
          between pixels, so a hard stop at each tile edge would draw a pale grid.
        </p>
      </div>

      {/* The relief is a LAYER, not a mode of `terrain`. It draws in deck.gl's own framebuffer. So snapshot() includes it, and the effects apply to it. */}
      <OmMap center={[7.65, 45.98]} zoom={9} basemap="none" validate effects={finish ? VINTAGE : []} style={{ height: "100vh", background: "#e9e4d8" }}>
        <OmLayer id="relief" type="HillshadeLayer" src="terrarium" sunAzimuth={sunAzimuth} sunElevation={45} zFactor={zFactor} />
      </OmMap>
    </div>
  );
}
