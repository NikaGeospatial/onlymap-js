/**
 * Undo and redo — the React version of undo-and-redo.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmDraw, OmDrawToolbar, useOmHistory, type Selection } from "@nika-js/onlymap/react";

// The widget colors: the same --om-widget-* tokens that the HTML page sets on <om-map>.
const THEME = {
  "--om-widget-bg": "#12151d", "--om-widget-fg": "#f3f6fb", "--om-widget-muted": "#8790a1",
  "--om-widget-border": "#262d39", "--om-widget-hover-bg": "#1c222c",
} as CSSProperties;
const PANEL: CSSProperties = {
  width: 236, boxSizing: "border-box", background: "rgba(18,21,29,.92)", color: "#eef2f9", border: "1px solid #262d39",
  borderRadius: 9, padding: "11px 14px", font: "12px/1.5 system-ui, sans-serif",
};
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 14, margin: "3px 0", color: "#8790a1" };
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#12151d", color: "#f3f6fb", border: "1px solid #262d39",
  boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif",
};

/** This panel renders again when canUndo or canRedo changes. Use it for your own undo buttons, an "unsaved changes" message or a disabled Save button. */
function HistoryPanel() {
  const { canUndo, canRedo } = useOmHistory();
  return (
    <section style={PANEL} aria-live="polite">
      <h3 style={{ margin: "0 0 8px", font: "650 13px system-ui, sans-serif", color: "#c084fc" }}>History</h3>
      <div style={ROW}><span>Can undo</span><b style={{ color: "#f3f6fb" }}>{canUndo ? "yes" : "no"}</b></div>
      <div style={ROW}><span>Can redo</span><b style={{ color: "#f3f6fb" }}>{canRedo ? "yes" : "no"}</b></div>
      <div style={{ marginTop: 8, paddingTop: 7, borderTop: "1px solid #262d39", color: "#8790a1" }}>
        Turn a layer on or off, drag the slider, change the basemap or draw a shape. Then press Cmd/Ctrl-Z. Undo does not reverse a pan.
      </div>
    </section>
  );
}

export default function UndoAndRedo() {
  // The scene state is here. Each built-in widget sends its change to a callback, and the map's history records it.
  // Undo calls the same callback with the old value. The camera is not scene state, so the history does not record it.
  const [visible, setVisible] = useState<Record<string, boolean>>({ stations: true, grid: true, sketch: true });
  const [capacity, setCapacity] = useState<[number, number]>([10, 22500]);
  const [basemap, setBasemap] = useState("dark-matter");
  const [hover, setHover] = useState<Selection | null>(null);

  return (
    <OmMap center={[9, 48.5]} zoom={4.2} basemap={basemap} style={{ height: "100vh", ...THEME }}>
      <OmLayer id="stations" type="ScatterplotLayer" data="/dev/data/global-power-plants.csv" label="Power stations" color="#fbbf24"
        getPosition="[$lon, $lat]"
        getFillColor="$fuel == 'Nuclear' ? '#22d3ee' : $fuel == 'Coal' ? '#f43f5e' : $fuel == 'Gas' ? '#fbbf24' : $fuel == 'Hydro' ? '#4ade80' : '#8b96a8'"
        getRadius="scale($capacity_mw, sqrt, [2, 22], domain=[10, 22500])" radiusUnits="pixels" opacity={0.88}
        filterField="capacity_mw" filterRange={capacity} visible={visible.stations} pickable onHover={setHover} />
      <OmLayer id="grid" type="GeoJsonLayer" data="/dev/data/world-countries.geojson" label="Country outlines" color="#334155"
        filled={false} stroked getLineColor={[71, 85, 105]} lineWidthMinPixels={0.8} visible={visible.grid} />
      {/* The sketch. The draw tools keep it. Each shape is one undo step in the same history. */}
      <OmLayer id="sketch" type="GeoJsonLayer" data="draw:sketch" label="Sketch" color="#c084fc"
        getFillColor={[192, 132, 252, 70]} getLineColor={[216, 180, 254]} pointRadiusMinPixels={5} lineWidthMinPixels={2}
        stroked filled pickable visible={visible.sketch} />
      <OmDraw target="sketch" show={false} />

      {/* `interactive` makes each legend row a visibility check box. Each click is one undo step. */}
      <OmWidget type="legend" title="Layers" interactive position="top-right"
        onToggleLayer={(id, next) => setVisible((v) => ({ ...v, [id]: next }))} />
      {/* A drag is ONE undo step, not two hundred. Changes within half a second merge into one step. */}
      <OmWidget type="filter" layer="stations" field="capacity_mw" title="Capacity (MW)" watch="layers data:stations" position="top-right"
        style={{ marginTop: 130 }} onFilterChange={(_, change) => change.range && setCapacity(change.range)} />
      <OmWidget type="basemap-switcher" options={["dark-matter", "positron", "voyager", "osm"]} position="bottom-left" onBasemapChange={setBasemap} />
      <OmDrawToolbar target="sketch" modes={["point", "line", "polygon"]} position="top-left" style={{ marginTop: 148 }} />

      {/* The buttons emit `undo` and `redo`. Cmd/Ctrl-Z and Shift-Cmd/Ctrl-Z emit them too. Compact widgets in one slot join into one group. */}
      <OmWidget type="undo-redo" position="bottom-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget position="top-left">
        <HistoryPanel />
      </OmWidget>
      <OmWidget type="attribution" text="Power stations © World Resources Institute, Global Power Plant Database v1.3, CC BY 4.0" position="bottom-start" />

      <OmOverlay anchorFrom="selection" selectionType="hover" layer="stations" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          return o ? (
            <div style={TIP}>
              <b>{String(o.name)}</b>
              <br />
              <span style={{ color: "#8790a1" }}>{String(o.capacity_mw)} MW · {String(o.fuel)} · {String(o.country)}</span>
            </div>
          ) : null;
        }}
      </OmOverlay>
    </OmMap>
  );
}
