/**
 * Tornado Alley, 1950–2024 — the React version of tornado-alley.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmStory, OmStoryPlayer, useOmMap, useOmHistory, type Selection, type StoryDescriptor } from "@nika-js/onlymap/react";

type Range = [number, number];
type Storm = { fat: number; mag: number; st: string; date: string };

// Theme colors. The --om-widget-* variables style every built-in widget, including the EF slider and the story player.
const THEME = {
  "--om-widget-bg": "#1a1a19", "--om-widget-fg": "#ffffff", "--om-widget-muted": "#898781", "--om-widget-border": "#383835",
  "--om-widget-hover-bg": "#2c2c2a", "--om-widget-accent": "#bf403d",
} as CSSProperties;
const PANEL: CSSProperties = {
  background: "var(--om-widget-bg)", color: "var(--om-widget-fg)", border: "1px solid var(--om-widget-border)", borderRadius: 10,
  padding: "13px 15px", width: 218, fontSize: 12, boxShadow: "0 4px 18px rgba(0,0,0,.45)",
};
const MUTED: CSSProperties = { color: "var(--om-widget-muted)" };
const GRID: CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "7px 10px", borderTop: "1px solid var(--om-widget-border)", paddingTop: 10 };
const CARD: CSSProperties = {
  width: "min(400px, calc(100vw - 32px))", boxSizing: "border-box", padding: 14, borderRadius: 11, background: "rgba(255,255,255,.97)",
  color: "#172033", boxShadow: "0 6px 24px rgba(0,0,0,.28)", font: "13px/1.4 system-ui, sans-serif",
};
const PRE: CSSProperties = {
  margin: 0, padding: "11px 12px", borderRadius: 8, overflow: "auto", whiteSpace: "pre-wrap", background: "#111827", color: "#dbeafe",
  font: "10.5px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace",
};
const CAPTION: CSSProperties = { marginBottom: 10, fontWeight: 650 };

/** The casualty panel. With scope "viewport", stats() counts only the tornadoes that pass the EF filter and are on screen. */
function CasualtyPanel() {
  // This component renders again when a watched thing changes: new data, a camera move or a filter change.
  const ctx = useOmMap(["data:tornadoes", "viewport", "layers"]);
  const { stats } = ctx;
  const n = stats("tornadoes", "mag", { scope: "viewport" });
  const fat = stats("tornadoes", "fat", { scope: "viewport" });
  const inj = stats("tornadoes", "inj", { scope: "viewport" });
  const len = stats("tornadoes", "len", { scope: "viewport" });
  const match = stats("tornadoes", "mag"); // the whole file, with the filter
  const total = stats("tornadoes", "mag", { filtered: false }); // all rows, without the filter
  // To get a total, multiply the mean by the count. The deaths and injuries use this.
  const sum = (s: typeof fat) => (n.count ? Math.round(s.mean * s.count).toLocaleString() : "—");

  const [deadliest, setDeadliest] = useState<Storm | null>(null);
  useEffect(() => {
    let current = true;
    void ctx.dataInViewport("tornadoes").then((rows) => {
      const top = (rows as Storm[]).reduce<Storm | null>((a, r) => (r.fat > (a?.fat ?? -1) ? r : a), null);
      if (current) setDeadliest(top);
    });
    return () => void (current = false);
  }, [ctx]);

  return (
    <div style={PANEL}>
      <div style={{ ...MUTED, fontSize: 10.5, fontWeight: 650, letterSpacing: ".08em", textTransform: "uppercase" }}>In current view</div>
      <div style={{ fontSize: 27, fontWeight: 700, lineHeight: 1.15, margin: "2px 0 0" }}>{total.count ? n.count.toLocaleString() : "—"}</div>
      <div style={{ ...MUTED, margin: "1px 0 10px" }}>
        {total.count ? `${match.count.toLocaleString()} of ${total.count.toLocaleString()} tornadoes match the filter` : "loading 75 years of records…"}
      </div>
      <div style={GRID}>
        <Cell value={sum(fat)} label="deaths" />
        <Cell value={sum(inj)} label="injuries" />
        <Cell value={n.count ? `${len.max.toFixed(0)} mi` : "—"} label="longest track" />
        <Cell value={n.count ? `EF${n.max}` : "—"} label="strongest" />
      </div>
      <div style={{ borderTop: "1px solid var(--om-widget-border)", marginTop: 10, paddingTop: 8, color: "#c3c2b7", lineHeight: 1.45 }}>
        {deadliest && deadliest.fat > 0 ? (
          <>
            Deadliest in view: <b style={{ color: "#ffa198" }}>{deadliest.fat} killed</b> — EF{deadliest.mag}, {deadliest.st}, {deadliest.date}
          </>
        ) : (
          "No fatal tornadoes in view"
        )}
      </div>
    </div>
  );
}
const Cell = ({ value, label }: { value: string; label: string }) => (
  <div>
    <div style={{ fontSize: 15, fontWeight: 650 }}>{value}</div>
    <div style={{ ...MUTED, fontSize: 10.5 }}>{label}</div>
  </div>
);

/** The preset buttons. They set the same range as the slider. Each click is one step in the map's history, so Cmd/Ctrl-Z undoes it. */
function Presets({ range, setRange }: { range: Range; setRange: (next: Range) => void }) {
  const history = useOmHistory();
  const press = (lo: number) => {
    const before = range;
    const next: Range = [lo, 5];
    setRange(next);
    history.record({ undo: () => setRange(before), redo: () => setRange(next) });
  };
  return (
    <div style={{ display: "flex", gap: 5, background: "var(--om-widget-bg)", border: "1px solid var(--om-widget-border)", borderRadius: 10, padding: 6, boxShadow: "0 4px 18px rgba(0,0,0,.45)" }}>
      {[2, 3, 4, 5].map((lo) => {
        const on = Math.abs(range[0] - lo) < 0.01;
        return (
          <button key={lo} onClick={() => press(lo)}
            style={{ flex: 1, border: "none", borderRadius: 6, padding: "6px 4px", background: on ? "var(--om-widget-accent)" : "transparent", color: on ? "#fff" : "#c3c2b7", font: "600 11.5px system-ui", cursor: "pointer", whiteSpace: "nowrap" }}>
            {lo === 5 ? "EF5" : `EF${lo}+`}
          </button>
        );
      })}
    </div>
  );
}

// The histogram: a Vega-Lite spec. It updates when you pan or change the filter. At EF4+, the years 1974 (the Super Outbreak) and 2011 (Joplin, Tuscaloosa) are much higher than all others.
const HISTOGRAM = {
  background: "transparent",
  height: 108,
  mark: { type: "bar", color: "#ef5b52", tooltip: true, binSpacing: 1, cornerRadiusTopLeft: 2, cornerRadiusTopRight: 2 },
  encoding: {
    x: { bin: { maxbins: 38 }, field: "yr", type: "quantitative", title: "year", axis: { format: "d" } },
    y: { aggregate: "count", type: "quantitative", title: null },
  },
  config: {
    view: { stroke: null },
    axis: {
      labelColor: "#898781", titleColor: "#898781", gridColor: "#2c2c2a", domainColor: "#383835", tickColor: "#383835",
      labelFont: "system-ui", titleFont: "system-ui", labelFontSize: 10, titleFontSize: 10,
    },
  },
};

const EF_KEY: [string, string, number, string][] = [
  ["EF2", "111–135 mph", 7, "#8c2c2b"], ["EF3", "136–165 mph", 9, "#bf403d"], ["EF4", "166–200 mph", 11, "#ef5b52"], ["EF5", ">200 mph", 13, "#ffa198"],
];

// The tour. Its steps send the same actions a button sends. The story is separate from the map: remove it and the map does not change.
const HOME = { center: [-93.5, 37.8], zoom: 4.1 };
const TOUR: StoryDescriptor = {
  id: "tornado-tour",
  interrupt: "pause",
  steps: [
    { action: "show-overlay", target: "tour-intro", duration: "4000ms" },
    { action: "hide-overlay", target: "tour-intro" },
    { action: "show-overlay", target: "tour-layer-card", duration: "5000ms" },
    { action: "hide-overlay", target: "tour-layer-card" },
    // Fly to the busy east, then west, then back to the first view. The in-view numbers update after each move.
    { action: "fly-to", center: [-86.5, 38.6], zoom: 4.9, duration: "2100ms" },
    { action: "fly-to", center: [-99.8, 36.5], zoom: 4.7, duration: "1600ms" },
    { action: "fly-to", ...HOME, duration: "1300ms" },
    { action: "show-overlay", target: "tour-filter-card", duration: "5000ms" },
    { action: "hide-overlay", target: "tour-filter-card" },
    { action: "show-overlay", target: "tour-action-card", duration: "2200ms" },
    { action: "hide-overlay", target: "tour-action-card" },
    { action: "fly-to", center: [-93.5, 37.8], zoom: 4.15, duration: "2400ms" },
    { action: "fly-to", center: [-93.5, 37.8], zoom: 4.25, duration: "2400ms" },
    { action: "fly-to", center: [-94.5932, 37.0524], zoom: 6.3, curve: true, duration: "3000ms" },
    { action: "show-overlay", target: "tour-joplin-card", duration: "5000ms" },
    { action: "hide-overlay", target: "tour-joplin-card" },
    { action: "fly-to", ...HOME, duration: "2400ms" },
    { action: "show-overlay", target: "tour-cta-card", duration: "4500ms" },
    { action: "hide-overlay", target: "tour-cta-card" },
  ],
};
// When to change the EF filter: [story time in ms, lowest EF rating to show]. The times match the steps above.
const BEATS: [number, number][] = [[34000, 2], [26000, 5], [23600, 4], [21200, 3], [0, 2]];

/** A tour card, at the centre of the map by default. The story controls when it shows. */
function TourCard({ show, anchor = [-93.5, 37.8], offset = "center", children }: { show: boolean | undefined; anchor?: [number, number]; offset?: "center" | "bottom-center"; children: ReactNode }) {
  return (
    <OmOverlay anchor={anchor} anchorOffset={offset} visible={show ?? false}>
      {children}
    </OmOverlay>
  );
}

export default function TornadoAlley() {
  // The page's only state: the EF range. The layer filter, the casualty panel, the histogram and the undo history all use it.
  const [range, setRange] = useState<Range>([2, 5]);
  const [clicked, setClicked] = useState<Selection | null>(null);
  const [overlays, setOverlays] = useState<Readonly<Record<string, boolean>>>({});
  const [statsCard, setStatsCard] = useState(false);
  const applied = useRef(2);

  return (
    <OmMap center={[-93.5, 37.8]} zoom={4.1} basemap="dark-matter" style={{ height: "100vh", colorScheme: "dark", ...THEME }}>
      {/* A threshold scale gives each EF band its own color. Its domain lists the breaks between bands, so four colors need three numbers.
          The radius grows faster than the rating, so the strongest storms are easy to see at country zoom. */}
      <OmLayer id="tornadoes" type="ScatterplotLayer" data="/dev/data/tornadoes-ef2plus.csv" label="Tornadoes" color="#ef5b52" pickable
        filterField="mag" filterRange={range} getPosition="[$lon, $lat]"
        getFillColor="scale($mag, threshold, ['#8c2c2b','#bf403d','#ef5b52','#ffa198'], domain=[3,4,5])"
        getRadius="$mag * $mag * 0.55" radiusUnits="pixels" radiusMinPixels={1.4} opacity={0.75} onClick={setClicked} />

      <OmWidget position="top-start" order={1}>
        <CasualtyPanel />
      </OmWidget>
      {/* The built-in filter slider. onFilterChange gives you the new range. It sets the same state as the preset buttons. */}
      <OmWidget type="filter" layer="tornadoes" field="mag" title="EF rating range" position="top-start" order={2} watch="layers data:tornadoes"
        onFilterChange={(_, { range: next }) => next && setRange(next)} />
      <OmWidget position="top-start" order={3}>
        <Presets range={range} setRange={setRange} />
      </OmWidget>

      <OmWidget type="vega-lite" layer="tornadoes" watch="data:tornadoes viewport layers" position="top-end" width={272} title="Tornadoes per year — in view"
        spec={HISTOGRAM} style={{ background: "#1a1a19", border: "1px solid #383835", borderRadius: 6, padding: "10px 12px 6px", boxShadow: "0 4px 18px rgba(0,0,0,.45)" }} />

      {/* A hand-written key, so each EF class can show its wind speeds. */}
      <OmWidget position="bottom-end">
        <div style={{ ...PANEL, width: undefined, padding: "11px 13px", fontSize: 11.5, minWidth: 148 }}>
          <h4 style={{ margin: "0 0 7px", fontSize: 12 }}>Enhanced Fujita scale</h4>
          {EF_KEY.map(([ef, wind, size, color]) => (
            <div key={ef} style={{ display: "flex", alignItems: "center", gap: 7, margin: "4px 0" }}>
              <span style={{ width: size, height: size, borderRadius: "50%", flex: "none", background: color }} />
              <b style={{ minWidth: 26 }}>{ef}</b>
              <span style={{ color: "#c3c2b7" }}>{wind}</span>
            </div>
          ))}
        </div>
      </OmWidget>

      {/* A popup with the clicked storm's record, attached to that storm. */}
      <OmOverlay anchorFrom="selection" layer="tornadoes" selectionType="click" anchorOffset="bottom-center" visible={clicked !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          if (!o) return null;
          return (
            <div style={{ background: "#1a1a19", color: "#fff", border: "1px solid #383835", borderRadius: 10, padding: "13px 15px", minWidth: 200, font: "12.5px system-ui", boxShadow: "0 8px 26px rgba(0,0,0,.55)" }}>
              <span style={{ float: "right", cursor: "pointer", color: "#898781" }} onClick={() => setClicked(null)}>✕</span>
              <div style={{ fontWeight: 650 }}>{String(o.date)} — {String(o.st)}</div>
              <div style={{ fontSize: 25, fontWeight: 700, color: "#ef5b52", margin: "3px 0 7px" }}>EF{String(o.mag)}</div>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  {[["Deaths", o.fat], ["Injuries", o.inj], ["Path", `${String(o.len)} mi × ${String(o.wid)} yd`]].map(([k, v]) => (
                    <tr key={String(k)}>
                      <td style={{ padding: "1.5px 0", color: "#c3c2b7" }}>{String(k)}</td>
                      <td style={{ padding: "1.5px 0", textAlign: "right", color: "#898781" }}>{String(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </OmOverlay>

      {/* Tour cards. Each card shows the code that makes what you see at that moment. */}
      <TourCard show={overlays["tour-intro"]}>
        <div style={{ ...CARD, font: "650 13.5px/1.45 system-ui, sans-serif", textAlign: "center" }}>
          75 years of significant U.S. tornadoes: 13,182 records in one React component.
        </div>
      </TourCard>
      <TourCard show={overlays["tour-layer-card"]}>
        <div style={{ ...CARD, width: "min(410px, calc(100vw - 32px))" }}>
          <div style={CAPTION}>One <code>OmLayer</code> draws all 13,182 dots. A <code>threshold</code> scale sets the EF band colors. The GPU applies the filter.</div>
          <pre style={PRE}><code>{`<OmLayer id="tornadoes" type="ScatterplotLayer"
  data="tornadoes-ef2plus.csv"
  getFillColor="scale($mag, threshold, …)"
  filterField="mag" filterRange={range} />`}</code></pre>
        </div>
      </TourCard>
      <TourCard show={overlays["tour-filter-card"]}>
        <div style={{ ...CARD, width: "min(430px, calc(100vw - 32px))" }}>
          <div style={CAPTION}>One piece of state controls everything. The slider, the preset buttons and this story all set the same range. The layer, the stats, the histogram and the undo history all update.</div>
          <pre style={PRE}><code>{`<OmWidget type="filter" layer="tornadoes" field="mag"
  onFilterChange={(_, { range }) => setRange(range)} />`}</code></pre>
        </div>
      </TourCard>
      <TourCard show={overlays["tour-action-card"]}>
        <div style={{ ...CARD, width: "min(390px, calc(100vw - 32px))", font: "650 13.5px/1.4 system-ui, sans-serif", textAlign: "center" }}>Now the filter moves up the Enhanced Fujita scale.</div>
      </TourCard>
      <TourCard show={overlays["tour-joplin-card"]} anchor={[-94.5932, 37.0524]} offset="bottom-center">
        <div style={{ ...CARD, width: "min(370px, calc(100vw - 32px))", padding: "14px 16px", font: "13px/1.45 system-ui, sans-serif", marginBottom: 14 }}>
          <div style={{ color: "#bf403d", fontWeight: 750, fontSize: 15 }}>EF5 — Joplin, Missouri · May 22, 2011</div>
          158 killed and 1,150 injured along a 21.6-mile track. It is the deadliest U.S. tornado since modern records began, and one of only 59 EF5 tornadoes in 75 years.
        </div>
      </TourCard>
      <TourCard show={overlays["tour-cta-card"]}>
        <div style={{ ...CARD, display: "grid", gridTemplateColumns: "minmax(175px,.85fr) minmax(235px,1.15fr)", gap: 14, alignItems: "center", width: "min(520px, calc(100vw - 32px))", padding: "14px 18px", font: "14px/1.4 system-ui, sans-serif" }}>
          <div>Install OnlyMapJS from npm: <span style={{ color: "#bf403d", fontWeight: 700 }}>@nika-js/onlymap</span></div>
          <pre style={{ ...PRE, padding: "10px 12px", font: "11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace" }}><code>npm install @nika-js/onlymap react react-dom</code></pre>
        </div>
      </TourCard>

      {/* A widget stays in a fixed place on the screen while the camera moves. An overlay moves with the map.
          This card shows while the story moves the camera between 9 s and 14 s. */}
      {statsCard && (
        <OmWidget position="bottom-center">
          <div style={{ ...CARD, width: "min(430px, calc(100vw - 32px))" }}>
            <div style={CAPTION}>A component makes the casualty panel. <code>stats()</code> from <code>useOmMap()</code> counts only the dots that pass the filter and are in view, so the numbers always match the dots.</div>
            <pre style={PRE}><code>{`const { stats } = useOmMap(["viewport", "data:tornadoes"]);
const deaths = stats("tornadoes", "fat", { scope: "viewport" });`}</code></pre>
          </div>
        </OmWidget>
      )}

      {/* On each story tick, update the cards and the EF range. The range change is the same as a click on a preset button. */}
      <OmStory story={TOUR}
        onTick={(tick) => {
          setOverlays(tick.overlays);
          setStatsCard(tick.t >= 9000 && tick.t < 14000);
          const lo = BEATS.find(([at]) => tick.t >= at)![1];
          if (lo === applied.current) return;
          applied.current = lo;
          setRange([lo, 5]);
        }} />
      <OmStoryPlayer story="tornado-tour" position="bottom-start" />
    </OmMap>
  );
}
