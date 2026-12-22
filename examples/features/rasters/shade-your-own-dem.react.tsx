/**
 * Shade your own DEM — the React version of shade-your-own-dem.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer } from "@nika-js/onlymap/react";

// The three display modes: elevation colours only, relief only, or relief with elevation colours.
type Mode = "plain" | "relief" | "tinted";
const BUTTON: CSSProperties = { font: "12px system-ui, sans-serif", padding: "4px 9px", border: "1px solid #2f3542", borderRadius: 6, background: "#1b1f28", color: "#e8ebf2", cursor: "pointer" };
const PRESSED: CSSProperties = { background: "#7ee0c2", color: "#0d0f14", borderColor: "#7ee0c2" };

export default function ShadeYourOwnDem() {
  // The button choices.
  const [mode, setMode] = useState<Mode>("relief");
  const [threeSuns, setThreeSuns] = useState(false);
  const [deep, setDeep] = useState(false);

  // Turn the button choices into layer props. `shading` turns the relief on or off.
  const shading = mode === "plain" ? undefined : "hillshade";
  const colormap = mode === "relief" ? undefined : "terrain";
  const sunAzimuth = threeSuns ? "315 45 135" : "315";
  const zFactor = deep ? 2.5 : 1;
  // The <OmLayer> markup for the current choices, shown in the panel.
  const markup = [
    `<OmLayer id="dem" type="COGLayer"`,
    `  src="/dev/data/grand-canyon-dem.tif"`,
    ...(shading ? [`  shading="${shading}"`] : []),
    ...(colormap ? [`  colormap="${colormap}"`] : []),
    `  sunAzimuth="${sunAzimuth}" sunElevation={45}`,
    `  zFactor={${zFactor}} />`,
  ].join("\n");
  // A panel button. aria-pressed marks the selected one.
  const button = (label: string, pressed: boolean, onClick: () => void) => (
    <button key={label} aria-pressed={pressed} style={{ ...BUTTON, ...(pressed ? PRESSED : null) }} onClick={onClick}>{label}</button>
  );

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0d0f14", color: "#e8ebf2", font: "13px/1.5 system-ui, sans-serif" }}>
      <div style={{ width: 300, padding: 16, boxSizing: "border-box", overflow: "auto" }}>
        <h1 style={{ fontSize: 17, margin: "0 0 6px" }}>Shade your own DEM</h1>
        <p>Add one <code>shading</code> prop to the GeoTIFF that you have. You do not need a second layer or a blend mode.</p>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8 }}>
          {button("Elevation", mode === "plain", () => setMode("plain"))}
          {button("Relief", mode === "relief", () => setMode("relief"))}
          {button("Tinted relief", mode === "tinted", () => setMode("tinted"))}
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8 }}>
          {button("One sun", !threeSuns, () => setThreeSuns(false))}
          {button("Three suns", threeSuns, () => setThreeSuns(true))}
          {button("z 2.5×", deep, () => setDeep((d) => !d))}
        </div>
        <pre style={{ marginTop: 10, padding: 8, background: "#151922", borderRadius: 6, fontSize: 11.5, whiteSpace: "pre-wrap" }}>{markup}</pre>
        <p style={{ color: "#8a90a0" }}>
          This DEM is in degrees, not metres, so its pixels are not square on the ground. Here, each pixel is 1.23× longer north–south. OnlyMapJS reads this correction from the file and applies it for you.
        </p>
      </div>
      <OmMap center={[-112.17, 36.2]} zoom={9.6} basemap="dark-matter" validate style={{ flex: 1 }}>
        <OmLayer id="dem" type="COGLayer" src="/dev/data/grand-canyon-dem.tif" shading={shading} colormap={colormap}
          sunAzimuth={sunAzimuth} sunElevation={45} zFactor={zFactor} />
      </OmMap>
    </div>
  );
}
