/**
 * Slice a Zarr cube — the React version of slice-a-zarr-cube.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useState } from "react";
import { OmMap, OmLayer, OmOverlay, OmWidget } from "@nika-js/onlymap/react";

// The store has 8 forecast steps, 3 hours apart.
const FRAMES = 8;
const STEP_HOURS = 3;

export default function SliceAZarrCube() {
  // The forecast step is React state. Every 900 ms, the next step is selected.
  const [t, setT] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setT((n) => (n + 1) % FRAMES), 900);
    return () => clearInterval(timer);
  }, []);

  return (
    <div style={{ position: "relative", height: "100vh" }}>
      <div style={{ position: "absolute", zIndex: 30, top: 12, left: 12, padding: "6px 10px", borderRadius: 7, background: "rgba(18,20,26,.92)", color: "#e8ebf2", font: "13px system-ui, sans-serif" }}>
        2 m temperature — forecast +{t * STEP_HOURS} h · click to read a value
      </div>
      <OmMap center={[6, 50]} zoom={3.2} basemap="dark-matter" style={{ height: "100%" }}>
        {/* `select` picks one lead_time from the (lead_time, y, x) cube. A new value draws the new slice. */}
        <OmLayer id="temp" type="ZarrLayer" src="/dev/data/sample.zarr" variable="temperature" select={`lead_time=${t}`}
          bounds={[-30, 25, 40, 72]} crs="EPSG:4326" spatialDims="y x" colormap="turbo" min={-35} max={40} opacity={0.82}
          label="2 m temperature (°C)" />
        {/* Click the map to read one cell: the stored temperature in the slice that was showing when you clicked. */}
        <OmOverlay anchorFrom="selection" layer="temp" selectionType="click">
          {(sel) => {
            const o = sel?.object as { value?: number } | undefined;
            return o ? (
              <div style={{ background: "rgba(18,20,26,.92)", color: "#e8ebf2", padding: "6px 9px", borderRadius: 6, font: "12px/1.4 system-ui, sans-serif" }}>
                <strong>{String(o.value)} °C</strong> in the slice shown when you clicked
              </div>
            ) : null;
          }}
        </OmOverlay>
        <OmWidget type="legend" position="top-end" />
        <OmWidget type="attribution" text="Forecast: ECMWF IFS ENS 2 m temperature (CC BY 4.0)" position="bottom-end" />
      </OmMap>
    </div>
  );
}
