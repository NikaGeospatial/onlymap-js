/**
 * Color and size by data — the React version of color-and-size-by-data.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";

// One dataset, four colour rules. On every layer, dot size shows metro population.
// The scale is sqrt because people compare the AREA of circles, not their radius.
const RADIUS = "scale($population, sqrt, [2.5, 22], domain=[0, 36])";
// One entry per layer: its id, its legend label, its radio button text and its colour rule.
const ENCODINGS = [
  { id: "by-size", label: "Sequential — population", choice: "Sequential", field: "population",
    color: "scale($population, sequential, ['#1e3a8a', '#0ea5e9', '#a3e635', '#fde047'], domain=[0, 36])" },
  { id: "by-band", label: "Threshold — population band", choice: "Threshold", field: "population",
    color: "scale($population, threshold, ['#1e3a5f', '#2563eb', '#22d3ee', '#a3e635', '#fde047'], domain=[1, 5, 10, 20])" },
  { id: "by-hemisphere", label: "Diverging — latitude", choice: "Diverging", field: "latitude",
    color: "scale($lat, diverging, ['#22d3ee', '#f1f5f9', '#fb7185'], domain=[-90, 0, 90])" },
  { id: "by-status", label: "Categorical — capital city", choice: "Categorical", field: "capital city",
    color: "$capital == 1 ? '#fbbf24' : '#38bdf8'" },
];

export default function ColorAndSizeByData() {
  // The id of the layer on the map. The radio buttons change it.
  const [shown, setShown] = useState("by-size");
  return (
    <OmMap center={[25, 20]} zoom={1.5} basemap="dark-matter" style={{ height: "100vh" }}>
      {ENCODINGS.map((e) => (
        <OmLayer key={e.id} id={e.id} type="ScatterplotLayer" data="/dev/data/world-cities.json" label={e.label} visible={shown === e.id}
          getPosition="[$lon, $lat]" getFillColor={e.color} getRadius={RADIUS} radiusUnits="pixels" radiusMinPixels={2} opacity={0.85} />
      ))}
      <OmWidget type="legend" title="Symbology" position="top-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget position="top-left">
        <div style={{ background: "var(--om-widget-bg)", color: "var(--om-widget-fg)", border: "1px solid var(--om-widget-border)", borderRadius: 10, padding: "12px 15px", maxWidth: 254, fontSize: 12.5, lineHeight: 1.5, boxShadow: "0 4px 18px rgba(0,0,0,.45)" }}>
          <h1 style={{ fontSize: 14, margin: "0 0 4px" }}>One dataset, four colour rules</h1>
          <p style={{ margin: "0 0 8px" }}>
            243 world cities, from Tokyo at 35.7 million down to towns under 100,000. On every layer, dot size shows metro population. Only the colour rule changes.
          </p>
          {ENCODINGS.map((e) => (
            <label key={e.id} style={{ display: "block" }}>
              <input type="radio" name="encoding" checked={shown === e.id} onChange={() => setShown(e.id)} /> {e.choice}{" "}
              <span style={{ color: "var(--om-widget-muted, #8a93a6)" }}>· {e.field}</span>
            </label>
          ))}
        </div>
      </OmWidget>
    </OmMap>
  );
}
