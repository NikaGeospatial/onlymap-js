/**
 * Display a GeoTIFF — the React version of display-a-geotiff.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmOverlay, OmWidget, useOmHistory } from "@nika-js/onlymap/react";

// The colour settings of the elevation layer.
type Look = { colormap: string; min: number; max: number };

// Styles for the panel and its buttons.
const PANEL: CSSProperties = { background: "rgba(18,20,26,.92)", color: "#e8ebf2", padding: "10px 13px", borderRadius: 8, font: "12px/1.5 system-ui, sans-serif", maxWidth: 290 };
const BUTTON: CSSProperties = { font: "12px system-ui, sans-serif", padding: "4px 9px", border: "1px solid #2f3542", borderRadius: 6, background: "#1b1f28", color: "#e8ebf2", cursor: "pointer", margin: "0 4px 0 0" };

/** The colour buttons. Each change is one step in the map's history, so Ctrl/Cmd+Z undoes it. This is the same as an attribute edit on the HTML page. */
function Restretch({ look, setLook }: { look: Look; setLook: (next: Look) => void }) {
  const history = useOmHistory();
  const change = (next: Look) => {
    const before = look;
    setLook(next);
    history.record({ undo: () => setLook(before), redo: () => setLook(next) });
  };
  return (
    <div style={PANEL}>
      <strong style={{ color: "#7ee0c2" }}>Change the colours. No tiles load again.</strong>
      <div style={{ marginTop: 6 }}>Click the map to read the elevation.</div>
      <div style={{ marginTop: 6 }}>
        {["viridis", "terrain", "rdbu"].map((cm) => (
          <button key={cm} style={BUTTON} onClick={() => change({ ...look, colormap: cm })}>
            {cm}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 6 }}>
        <button style={BUTTON} onClick={() => change({ ...look, min: 550, max: 2850 })}>full range</button>
        <button style={BUTTON} onClick={() => change({ ...look, min: 1400, max: 2100 })}>plateau range</button>
      </div>
    </div>
  );
}

export default function DisplayAGeoTiff() {
  // The current colour settings. The buttons change them.
  const [look, setLook] = useState<Look>({ colormap: "viridis", min: 550, max: 2850 });
  // Which layers show. The legend changes this.
  const [visible, setVisible] = useState({ elevation: true, relief: false });

  return (
    <OmMap center={[-112.17, 36.2]} zoom={9.6} basemap="dark-matter" style={{ height: "100vh" }}>
      {/* The styled path: with min, max, colormap and nodata, the GPU colours the raw values. */}
      <OmLayer id="elevation" type="COGLayer" label="Elevation (m)" src="/dev/data/grand-canyon-dem.tif"
        min={look.min} max={look.max} colormap={look.colormap} nodata={-9999} opacity={0.95} visible={visible.elevation} />
      {/* The unstyled path: the layer draws an 8-bit RGB file with no change. Turn it on in the legend. */}
      <OmLayer id="relief" type="COGLayer" label="Shaded relief (RGB)" src="/dev/data/grand-canyon-relief.tif" visible={visible.relief} />

      {/* Click the elevation layer to read one pixel: the file's own value there, in metres. Nothing more is downloaded. */}
      <OmOverlay anchorFrom="selection" layer="elevation" selectionType="click">
        {(sel) => {
          const o = sel?.object as { value?: number } | undefined;
          return o ? (
            <div style={{ background: "rgba(18,20,26,.92)", color: "#e8ebf2", padding: "6px 9px", borderRadius: 6, font: "12px/1.4 system-ui, sans-serif" }}>
              <strong>{String(o.value)} m</strong> above sea level
            </div>
          ) : null;
        }}
      </OmOverlay>

      <OmWidget type="legend" title="Layers" position="top-right" interactive onToggleLayer={(id, v) => setVisible((s) => ({ ...s, [id]: v }))} />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget position="bottom-left">
        <Restretch look={look} setLook={setLook} />
      </OmWidget>
    </OmMap>
  );
}
