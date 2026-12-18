/**
 * Undo and redo — the React version of undo-and-redo.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmDraw, OmDrawToolbar, useOmHistory, type Selection } from "@nika-js/onlymap/react";

// The widget colors: the same --om-widget-* tokens that the HTML page sets on <om-map>.
const THEME = {
  "--om-widget-bg": "#12151d", "--om-widget-fg": "#f3f6fb", "--om-widget-muted": "#8790a1",
  "--om-widget-border": "#262d39", "--om-widget-hover-bg": "#1c222c",
} as CSSProperties;
const css = `
.history { width: 236px; box-sizing: border-box; background: rgba(18,21,29,.92); color: #eef2f9;
           border: 1px solid #262d39; border-radius: 9px; padding: 11px 12px; font: 12px/1.45 system-ui, sans-serif; }
.history h3 { margin: 0 0 6px; font: 650 13px system-ui, sans-serif; color: #c084fc; }
.history ol { list-style: none; margin: 0; padding: 0; max-height: 34vh; overflow: auto; }
.history button { all: unset; box-sizing: border-box; display: flex; gap: 7px; width: 100%; padding: 4px 6px;
                  border-radius: 6px; cursor: pointer; color: #f3f6fb; }
.history button:hover, .history button:focus-visible { background: #1c222c; }
.history .n { width: 16px; flex: none; text-align: right; color: #8790a1; font-variant-numeric: tabular-nums; }
.history .undone { color: #5d6678; text-decoration: line-through; }
.history .undone .n { color: #5d6678; }
.history [aria-current="step"] { background: #2a1f3d; box-shadow: inset 3px 0 #c084fc; }
.history .hint { margin-top: 8px; padding-top: 7px; border-top: 1px solid #262d39; color: #8790a1; }
`;
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#12151d", color: "#f3f6fb", border: "1px solid #262d39",
  boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif",
};

/**
 * The History panel. useOmHistory().steps is every step, oldest first: { label, done }. `label` says what the step did
 * ("Hide Coal power stations", "Basemap: positron", "Draw a polygon"); `done` is false for a step you undid, which redo
 * would bring back. The panel renders again whenever the history changes. A click on a row undoes or redoes until the
 * map is at that step. Undo, then make a new change: the undone steps are dropped, as in any editor.
 */
function HistoryPanel() {
  const { steps, undo, redo } = useOmHistory();
  const now = steps.filter((step) => step.done).length;
  const current = useRef<HTMLButtonElement>(null);
  useEffect(() => current.current?.scrollIntoView({ block: "nearest" }), [now, steps.length]);
  // A row is a point in the history: "Start" is before every step, row n after step n.
  const goTo = (at: number) => {
    for (let i = now; i > at; i--) undo();
    for (let i = now; i < at; i++) redo();
  };
  const row = (at: number, label: string, undone: boolean) => (
    <li key={at}>
      <button type="button" className={undone ? "undone" : undefined} aria-current={at === now ? "step" : undefined}
        ref={at === now ? current : undefined} onClick={() => goTo(at)}>
        <span className="n">{at === 0 ? "" : at}</span>
        <span>{label}</span>
      </button>
    </li>
  );
  return (
    <section className="history">
      <h3>History</h3>
      <ol aria-label="History">
        {row(0, "Start", false)}
        {steps.map((step, i) => row(i + 1, step.label, !step.done))}
      </ol>
      <div className="hint">
        Turn a layer on or off, drag the slider, change the basemap or draw a shape. Click a step to go back to it. A pan is not a step.
      </div>
    </section>
  );
}

export default function UndoAndRedo() {
  // The scene state is here. Each built-in widget sends its change to a callback, and the map's history records it.
  // Undo calls the same callback with the old value. The camera is not scene state, so the history does not record it.
  const [visible, setVisible] = useState<Record<string, boolean>>({ stations: true, grid: true, sketch: true });
  const [capacity, setCapacity] = useState<[number, number]>([10, 7000]);
  const [basemap, setBasemap] = useState("dark-matter");
  const [hover, setHover] = useState<Selection | null>(null);

  return (
    <>
      <style>{css}</style>
      <OmMap center={[9, 48.5]} zoom={4.2} basemap={basemap} style={{ height: "100vh", ...THEME }}>
        <OmLayer id="stations" type="ScatterplotLayer" data="/dev/data/coal-power-plants.csv" label="Coal power stations" color="#f43f5e"
          getPosition="[$lon, $lat]" getRadius="scale($capacity_mw, sqrt, [2, 18], domain=[10, 7000])" radiusUnits="pixels" opacity={0.85}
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
          onFilterChange={(_, change) => change.range && setCapacity(change.range)} />
        <OmWidget position="top-right">
          <HistoryPanel />
        </OmWidget>
        <OmWidget type="basemap-switcher" options={["dark-matter", "positron", "voyager", "osm"]} position="bottom-left" onBasemapChange={setBasemap} />
        <OmDrawToolbar target="sketch" modes={["point", "line", "polygon"]} position="top-left" />

        {/* The buttons emit `undo` and `redo`. Cmd/Ctrl-Z and Shift-Cmd/Ctrl-Z emit them too. Compact widgets in one slot join into one group. */}
        <OmWidget type="undo-redo" position="bottom-right" />
        <OmWidget type="zoom-controls" position="bottom-right" />
        <OmWidget type="attribution" text="Coal power stations © World Resources Institute, Global Power Plant Database v1.3, CC BY 4.0" position="bottom-start" />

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
    </>
  );
}
