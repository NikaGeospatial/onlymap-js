/**
 * Half a million buildings in Utah — the React version of utah-buildings.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap, useOmHistory, type Selection } from "@nika-js/onlymap/react";

type Range = [number, number];

const THEME = {
  "--om-widget-bg": "#12161d", "--om-widget-fg": "#f1f5f9", "--om-widget-muted": "#7d8899", "--om-widget-border": "#26303d",
  "--om-widget-hover-bg": "#1d2530", "--om-widget-accent": "#fca636",
} as CSSProperties;
const BOX: CSSProperties = {
  background: "var(--om-widget-bg)", color: "var(--om-widget-fg)", border: "1px solid var(--om-widget-border)", borderRadius: 10,
  boxShadow: "0 4px 18px rgba(0,0,0,.45)", width: 236, boxSizing: "border-box",
};
const MUTED: CSSProperties = { color: "var(--om-widget-muted)" };
// The size buttons. Footprints go from 10 m² to 65,000 m², but half are under 200 m². Named size bands are easier to use than a slider.
const SIZES: [string, Range][] = [["All sizes", [0, 65535]], ["Under 250 m²", [0, 250]], ["250–2,000 m²", [250, 2000]], ["Over 2,000 m²", [2000, 65535]]];

/** Frames per second: the frames the browser drew in the last second. */
function useFps() {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    let frames = 0;
    let windowStart = performance.now();
    let handle = requestAnimationFrame(function tick(now) {
      frames++;
      if (now - windowStart >= 1000) {
        setFps(Math.round((frames * 1000) / (now - windowStart)));
        frames = 0;
        windowStart = now;
      }
      handle = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(handle);
  }, []);
  return fps;
}

/** The info panel. It updates when the file loads and when the camera moves. stats() reads the area column and applies the filter. */
function Readout() {
  const { stats } = useOmMap(["data:buildings", "viewport", "layers"]);
  const fps = useFps();
  const all = stats("buildings", "area", { filtered: false });
  // Load time. performance.now() counts from when the page started to load, so it includes the library, the file and the first draw.
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  useEffect(() => {
    if (all.count) setLoadedAt((t) => t ?? performance.now());
  }, [all.count]);
  const kept = stats("buildings", "area");
  const view = stats("buildings", "area", { scope: "viewport" });
  const cell = (value: string, label: string) => (
    <div>
      <div style={{ fontSize: 15, fontWeight: 650 }}>{value}</div>
      <div style={{ ...MUTED, fontSize: 10.5 }}>{label}</div>
    </div>
  );

  return (
    <div style={{ ...BOX, padding: "13px 15px", fontSize: 12 }}>
      <div style={{ ...MUTED, fontSize: 10.5, fontWeight: 650, letterSpacing: ".08em", textTransform: "uppercase" }}>Buildings in Utah</div>
      <div style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.15, margin: "2px 0 0" }}>{all.count ? all.count.toLocaleString() : "loading…"}</div>
      <div style={{ ...MUTED, margin: "1px 0 10px", lineHeight: 1.4 }}>
        {!all.count ? "one 4.8 MB Arrow file, read as columns" : kept.count === all.count ? "all points shown, one for each building footprint" : `${kept.count.toLocaleString()} match the size filter`}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "7px 10px", borderTop: "1px solid var(--om-widget-border)", paddingTop: 10 }}>
        {cell(loadedAt === null ? "—" : `${(loadedAt / 1000).toFixed(1)} s`, "from opening the page")}
        {cell(fps === null ? "—" : String(fps), "frames per second")}
        {cell(all.count ? view.count.toLocaleString() : "—", "in view")}
        {cell(all.count && kept.count ? `${Math.round(kept.p50).toLocaleString()} m²` : "—", "median footprint")}
      </div>
    </div>
  );
}

/** The size buttons. Each click is one step in the map's history, so Cmd/Ctrl-Z undoes it. The buttons show the current range, so they change back too. */
function Sizes({ range, setRange }: { range: Range; setRange: (next: Range) => void }) {
  const history = useOmHistory();
  const pick = (next: Range) => {
    const before = range;
    setRange(next);
    history.record({ undo: () => setRange(before), redo: () => setRange(next) });
  };
  return (
    <div style={{ ...BOX, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, padding: 6 }}>
      {SIZES.map(([label, band]) => {
        const on = String(band) === String(range);
        return (
          <button key={label} aria-pressed={on} onClick={() => pick(band)}
            style={{ border: "none", borderRadius: 6, padding: "7px 4px", background: on ? "var(--om-widget-accent)" : "transparent", color: on ? "#12161d" : "#c3c2b7", font: "600 11.5px system-ui", cursor: "pointer" }}>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export default function UtahBuildings() {
  const [range, setRange] = useState<Range>([0, 65535]);
  const [hover, setHover] = useState<Selection | null>(null);

  return (
    <div style={{ position: "relative", height: "100vh" }}>
      <OmMap center={[-111.75, 40.15]} zoom={6.6} basemap="dark-matter" style={{ height: "100vh", colorScheme: "dark", ...THEME }}>
        {/* One row per building. The .arrow file loads as columns, so no JavaScript object is made for each building.
            classifyBy makes five quantile classes from the data and builds the legend.
            filterRange filters on the GPU. The size buttons change it, so 500,000 points filter without a reload. */}
        <OmLayer id="buildings" type="ScatterplotLayer" data="/dev/data/utah-buildings-500k.arrow" label="Buildings, by footprint area (m²)"
          getPosition="[$lon, $lat]" classifyBy="area" classifyScale="quantile" classifyClasses={5} classifyRamp="plasma"
          radiusUnits="pixels" getRadius={1.3} radiusMinPixels={1} opacity={0.85} pickable
          filterField="area" filterRange={range} onHover={setHover} />

        <OmOverlay anchorFrom="selection" selectionType="hover" layer="buildings" interactive={false} visible={hover !== null}>
          {(sel) => (sel?.object ? <div style={{ font: "12px system-ui", padding: "2px 4px" }}>Footprint: <b>{String((sel.object as { area?: number }).area)} m²</b></div> : null)}
        </OmOverlay>

        <OmWidget position="top-start" order={1}>
          <Readout />
        </OmWidget>
        <OmWidget position="top-start" order={2}>
          <Sizes range={range} setRange={setRange} />
        </OmWidget>
        <OmWidget type="legend" position="bottom-start" />
      </OmMap>

      <div style={{ position: "absolute", right: 10, bottom: 38, zIndex: 2, maxWidth: "60%", font: "11px system-ui", color: "#9aa4b2", background: "rgba(18, 22, 29, .78)", padding: "3px 8px", borderRadius: 6 }}>
        Buildings: <a href="https://github.com/microsoft/USBuildingFootprints" target="_blank" rel="noopener" style={{ color: "#c7d2e0" }}>Microsoft US Building Footprints</a>{" "}
        (<a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener" style={{ color: "#c7d2e0" }}>ODbL</a>)
      </div>
    </div>
  );
}
