/**
 * Use the responsive widget manager — the React version of use-responsive-widget-manager.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";

const CONTROLS: CSSProperties = {
  boxSizing: "border-box", minWidth: 0, zIndex: 2, display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px 18px",
  padding: "10px 16px", color: "#e5eefb", background: "#142033", boxShadow: "0 2px 10px rgba(15, 23, 42, .22)", fontSize: 12,
};
const LABEL: CSSProperties = { display: "inline-flex", alignItems: "center", gap: 7 };
const NUMBER: CSSProperties = { width: 58, padding: "4px 6px", border: "1px solid #64748b", borderRadius: 5, color: "#f8fafc", background: "#25344d" };
const FRAME: CSSProperties = {
  boxSizing: "border-box", maxWidth: "100%", height: "100%", minHeight: 430, overflow: "hidden", border: "1px solid #94a3b8",
  borderRadius: 12, background: "#dbeafe", boxShadow: "0 10px 30px rgba(15, 23, 42, .2)",
};
const TITLE: CSSProperties = {
  boxSizing: "border-box", width: 132, padding: "8px 10px", border: "1px solid rgba(59,130,246,.3)", borderRadius: 8, color: "#0f172a",
  background: "rgba(255,255,255,.94)", boxShadow: "0 3px 12px rgba(15,23,42,.16)", font: "11px/1.3 system-ui, sans-serif",
};
const FOCUS_CARD: CSSProperties = {
  width: 174, padding: 11, borderRadius: 8, background: "#fff", color: "#1f2937", boxShadow: "0 3px 14px rgba(0,0,0,.18)", font: "12px/1.35 system-ui, sans-serif",
};
const FOCUS_BUTTON: CSSProperties = { width: "100%", marginTop: 8, padding: 7, border: 0, borderRadius: 6, background: "#2563eb", color: "#fff", cursor: "pointer" };

export default function UseResponsiveWidgetManager() {
  const stage = useRef<HTMLElement>(null);
  const [requestedWidth, setRequestedWidth] = useState(1180);
  const [maxWidth, setMaxWidth] = useState(1180);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const [nudge, setNudge] = useState(false);
  const [breakpoint, setBreakpoint] = useState(720);
  const [autoFold, setAutoFold] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [rtl, setRtl] = useState(false);
  const [visible, setVisible] = useState({ regions: true, bikes: true });
  const toggle = (id: string, on: boolean) => setVisible((v) => ({ ...v, [id]: on }));
  const frameWidth = Math.min(requestedWidth, maxWidth);

  // The width slider cannot go past the width of the stage.
  useEffect(() => {
    const fit = () => setMaxWidth(Math.min(1180, Math.max(320, (stage.current?.clientWidth ?? 1180) - 28)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // The map folds by its own width (a ResizeObserver). When the breakpoint changes, move the frame by one pixel, so the map measures it again.
  useEffect(() => {
    setNudge(true);
    const frame = requestAnimationFrame(() => setNudge(false));
    return () => cancelAnimationFrame(frame);
  }, [breakpoint]);

  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (frame.current) setMeasuredWidth(Math.round(frame.current.getBoundingClientRect().width));
  }, [frameWidth]);

  return (
    <main style={{ width: "100%", minWidth: 0, height: "calc(100vh - 44px)", minHeight: 560, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: "auto minmax(0, 1fr)", background: "#e8edf4", fontFamily: "system-ui, sans-serif" }}>
      <form style={CONTROLS} onSubmit={(e) => e.preventDefault()}>
        <strong style={{ color: "#fff" }}>Test controls</strong>
        <label style={LABEL}>
          Map width
          <input type="range" min={320} max={maxWidth} value={frameWidth} onChange={(e) => setRequestedWidth(Number(e.target.value))} style={{ width: 150, accentColor: "#60a5fa" }} />
          <output style={{ minWidth: 44, color: "#93c5fd", fontVariantNumeric: "tabular-nums" }}>{measuredWidth === null ? "auto" : `${measuredWidth}px`}</output>
        </label>
        <label style={LABEL}>
          Breakpoint
          <input type="number" min={320} max={1200} step={10} value={breakpoint} onChange={(e) => setBreakpoint(Number(e.target.value))} style={NUMBER} />
          px
        </label>
        <label style={LABEL}><input type="checkbox" checked={autoFold} onChange={(e) => setAutoFold(e.target.checked)} /> Auto-fold</label>
        <label style={LABEL}><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Hide widgets</label>
        <label style={LABEL}><input type="checkbox" checked={rtl} onChange={(e) => setRtl(e.target.checked)} /> Right-to-left layout</label>
      </form>

      <section ref={stage} style={{ minWidth: 0, minHeight: 0, display: "grid", placeItems: "center", padding: 14 }}>
        {/* The slots are logical (start and end). With dir="rtl", the start-side widgets move to the right. */}
        <div ref={frame} dir={rtl ? "rtl" : "ltr"} style={{ ...FRAME, width: nudge ? `calc(${frameWidth}px - 1px)` : frameWidth }}>
          {/* When the map is narrower than --om-widget-fold-breakpoint, every managed widget folds into a drawer on its own side. widgetsFold={false} turns this off. */}
          <OmMap center={[-122.42, 37.77]} zoom={12} basemap="dark-matter" widgetsFold={autoFold} widgetsHidden={hidden}
            style={{ width: "100%", height: "100%", "--om-widget-fold-breakpoint": `${breakpoint}px`, "--om-widget-gap-x": "10px", "--om-widget-gap-y": "10px" } as CSSProperties}>
            <OmLayer id="regions" type="GeoJsonLayer" data="/dev/data/sf-districts.geojson" label="SF districts" color="#facc15" visible={visible.regions}
              filled stroked pickable getFillColor={[250, 204, 21, 215]} getLineColor={[254, 240, 138]} lineWidthMinPixels={2} />
            <OmLayer id="bikes" type="ScatterplotLayer" data="/dev/data/bikes.json" label="Bike racks" color="#ef4444" visible={visible.bikes}
              getPosition="[$lon, $lat]" getRadius="scale($size, sqrt, [4, 18], domain=[0, 100])" radiusUnits="pixels" />

            {/* This small title stays on the map while every other managed widget folds into a side drawer. */}
            <OmWidget position="top-start" fold="never">
              <div style={TITLE}>
                <strong style={{ display: "block", fontSize: 12, color: "#1d4ed8" }}>Widget Manager</strong>
                Never folds
              </div>
            </OmWidget>

            {/* Top-side drawer. */}
            <OmWidget type="legend" title="Top drawer · Layers" interactive position="top-end" onToggleLayer={toggle} />
            {/* Logical start-side drawer. */}
            <OmWidget type="layer-switcher" title="Start drawer" position="center-start" onToggleLayer={toggle} />

            {/* Logical end-side drawer. When a drawer opens, focus moves to its first control: this button. */}
            <OmWidget position="center-end">
              <div style={FOCUS_CARD}>
                <strong>End drawer</strong>
                <br />
                When a drawer opens, focus moves to its first control.
                <button type="button" style={FOCUS_BUTTON}>Focus lands here</button>
              </div>
            </OmWidget>

            {/* Bottom-side drawer. Small controls stay in one group as they move into the drawer and back out. */}
            <OmWidget type="zoom-controls" position="bottom-center" />
            <OmWidget type="undo-redo" position="bottom-center" />
            <OmWidget type="scale-bar" position="bottom-center" />

            {/* The toggle never folds or hides. It must stay on the map, so that you can turn hide-all off again. */}
            <OmWidget type="widgets-toggle" position="bottom-end" onWidgetsHiddenChange={setHidden} />
          </OmMap>
        </div>
      </section>
    </main>
  );
}
