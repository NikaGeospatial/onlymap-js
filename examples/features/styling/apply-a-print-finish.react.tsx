/**
 * Apply a print finish — the React version of apply-a-print-finish.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";
import { expandPreset, type EffectDescriptor } from "@nika-js/onlymap";

export default function ApplyAPrintFinish() {
  // The finish is React state. The effects widget reports each choice, and <OmMap effects> reads the list.
  const [effects, setEffects] = useState<EffectDescriptor[]>([{ preset: "vintage" }]);
  // The name of the current preset, for the panel below.
  const preset = effects.find((e): e is EffectDescriptor & { preset: string } => typeof (e as { preset?: unknown }).preset === "string")?.preset;

  return (
    <div style={{ position: "relative", height: "100vh", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ position: "absolute", zIndex: 10, top: 12, left: 12, width: 268, padding: "14px 16px", borderRadius: 10, background: "rgba(20, 22, 28, .93)", color: "#f8fafc", fontSize: 13, lineHeight: 1.45, boxShadow: "0 6px 24px rgba(0,0,0,.35)" }}>
        <h1 style={{ margin: "0 0 6px", fontSize: 14 }}>Apply a print finish</h1>
        <p style={{ margin: "0 0 10px", color: "#aab2c5" }}>
          Select a finish in the switcher at the top right. Each finish is a <code>preset</code> in the <code>effects</code> prop. A preset is only a saved list of operations. The markup below shows the operations in the current preset.
        </p>
        <pre style={{ margin: 0, padding: "9px 10px", borderRadius: 6, overflowX: "auto", background: "#0e1017", color: "#cbd5e1", fontSize: 11, lineHeight: 1.4 }}>
          {preset ? expandPreset(preset) : "<!-- no effect -->"}
        </pre>
        <div style={{ marginTop: 9, color: "#8b93a7", fontSize: 11.5 }}>
          The widget does not keep the finish. It reports the new list, and your state keeps the finish. So you can undo your choice (Ctrl/Cmd+Z), and your state saves it. Sizes are in millimetres, so a finish keeps its physical size at print DPI.
        </div>
      </div>
      {/* No basemap. The finish changes only the WebGL canvas, so a MapLibre basemap under it would not change. */}
      <OmMap center={[-98.5, 39.5]} zoom={3.6} basemap="none" validate effects={effects} style={{ height: "100%", background: "#cfdbe1" }}>
        <OmLayer id="land" type="GeoJsonLayer" data="/dev/data/ne-countries/ne_110m_admin_0_countries.shp" label="Land" filled stroked color="#efe7d6"
          getLineColor={[111, 95, 76]} lineWidthMinPixels={1} />
        <OmLayer id="cities" type="ScatterplotLayer" data="/dev/data/us-cities.json" label="Cities" pickable getPosition="[$lon, $lat]"
          getFillColor="scale($population, sequential, ['#2f6fb5','#d94f2b'], domain=[50000, 8000000])"
          getRadius="scale($population, sqrt, [3, 26], domain=[50000, 8000000])" radiusUnits="pixels" />
        {/* The finish switcher. It sends the new list to setEffects. */}
        <OmWidget type="effects" position="top-right" title="Finish" onEffectsChange={setEffects} />
        <OmWidget type="legend" position="bottom-right" />
      </OmMap>
    </div>
  );
}
