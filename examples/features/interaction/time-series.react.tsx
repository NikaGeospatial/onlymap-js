/**
 * Time series — the React version of time-series.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmStory, OmStoryPlayer, useOmMap, useOmStory, type Selection, type StoryDescriptor } from "@nika-js/onlymap/react";

type Range = [number, number];

const HOUR = 60 * 60 * 1000;
const WINDOW = 48 * HOUR;
const STEP = 6 * HOUR;
const TOUR_ID = "time-series-tour";
/** The story beat at which the tour presses Play on the timeline. */
const SCRUB_AT = 17000;

// The tour. Each card appears at the same time as the part that it explains.
// You render the overlays yourself: useOmStory().overlays tells which are visible.
// The toggle-layer step changes the layer's visible prop while the tour runs.
const TOUR: StoryDescriptor = {
  id: TOUR_ID,
  interrupt: "pause",
  steps: [
    { duration: "3500ms", action: "show-overlay", target: "time-series-intro" },
    { action: "hide-overlay", target: "time-series-intro" },
    { action: "toggle-layer", layer: "earthquakes", visible: true },
    { duration: "4500ms", action: "show-overlay", target: "time-series-layer-card" },
    { action: "hide-overlay", target: "time-series-layer-card" },
    { duration: "4500ms", action: "show-overlay", target: "time-series-stats-card" },
    { action: "hide-overlay", target: "time-series-stats-card" },
    { duration: "4500ms", action: "show-overlay", target: "time-series-slider-card" },
    { action: "hide-overlay", target: "time-series-slider-card" },
    { duration: "2000ms", action: "show-overlay", target: "time-series-action-card" },
    { action: "hide-overlay", target: "time-series-action-card" },
  ],
};

const utc = (ms: number, opts: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleString("en", { ...opts, timeZone: "UTC" });
const shortDate = (ms: number) => utc(ms, { month: "short", day: "numeric" });
const sliderDate = (ms: number) => utc(ms, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const dateTime = (ms: number) => `${sliderDate(ms)} UTC`;

const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 18, margin: "4px 0" };
const NUM: CSSProperties = { fontVariantNumeric: "tabular-nums" };
const RANGE_ROW: CSSProperties = { display: "grid", gridTemplateColumns: "34px 1fr 88px", alignItems: "center", gap: 7 };
const RANGE_LABEL: CSSProperties = { color: "#cbd5e1", fontSize: 10, fontWeight: 600, textTransform: "uppercase" };
const RANGE_OUTPUT: CSSProperties = { color: "#bfdbfe", fontSize: 10, textAlign: "right", fontVariantNumeric: "tabular-nums" };
const CARD: CSSProperties = {
  width: "min(390px, calc(100vw - 32px))", boxSizing: "border-box", padding: 14, borderRadius: 11, background: "rgba(255,255,255,.97)",
  color: "#172033", boxShadow: "0 6px 24px rgba(0,0,0,.28)", font: "13px/1.4 system-ui, sans-serif",
};
const PRE: CSSProperties = {
  margin: 0, padding: "11px 12px", borderRadius: 8, overflow: "auto", whiteSpace: "pre-wrap", background: "#111827", color: "#dbeafe",
  font: "10.5px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace",
};
// The syntax colors for the code cards.
const Tag = ({ children }: { children: ReactNode }) => <span style={{ color: "#7dd3fc" }}>{children}</span>;
const Attr = ({ children }: { children: ReactNode }) => <span style={{ color: "#c4b5fd" }}>{children}</span>;
const Value = ({ children }: { children: ReactNode }) => <span style={{ color: "#86efac" }}>{children}</span>;
const Key = ({ children }: { children: ReactNode }) => <span style={{ color: "#fbbf24", fontWeight: 700 }}>{children}</span>;
const Method = ({ children }: { children: ReactNode }) => <span style={{ color: "#f9a8d4" }}>{children}</span>;

/** Statistics for the time window. stats() reads the same filter as the GPU, so the map and the numbers always agree. */
function Stats() {
  // Watch `layers` to render again when the filter changes. A move of the window changes the filter, not the data.
  const { layers, stats } = useOmMap(["data:earthquakes", "layers"]);
  const range = layers.find((layer) => layer.id === "earthquakes")?.filter?.find((d) => d.field === "time")?.range;
  const magnitude = stats("earthquakes", "mag");
  const time = stats("earthquakes", "time");
  const totalHours = range ? Math.round(Math.max(0, range[1] - range[0]) / HOUR) : 0;
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const timespan = range
    ? [days && `${days} ${days === 1 ? "day" : "days"}`, hours && `${hours} ${hours === 1 ? "hour" : "hours"}`].filter(Boolean).join(" ") || "0 hours"
    : "—";
  return (
    <section aria-live="polite" style={{ width: 245, boxSizing: "border-box", padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,.94)", color: "#172033", boxShadow: "0 3px 14px rgba(0,0,0,.2)", font: "12px/1.35 system-ui, sans-serif", backdropFilter: "blur(8px)" }}>
      <h3 style={{ margin: "0 0 8px", fontSize: 14 }}>Active date range</h3>
      <div style={ROW}><span>Time span</span><b style={NUM}>{timespan}</b></div>
      <div style={ROW}><span>Earthquakes</span><b style={NUM}>{magnitude.count}</b></div>
      <div style={ROW}><span>Maximum</span><b style={NUM}>{magnitude.count ? `M ${magnitude.max.toFixed(1)}` : "—"}</b></div>
      <div style={ROW}><span>Average</span><b style={NUM}>{magnitude.count ? `M ${magnitude.mean.toFixed(2)}` : "—"}</b></div>
      <div style={ROW}><span>Most recent</span><b style={NUM}>{time.count ? shortDate(time.max) : "—"}</b></div>
      <small style={{ display: "block", marginTop: 9, paddingTop: 7, borderTop: "1px solid #d8deea", color: "#475569", fontSize: 10 }}>
        Source: <a href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php" target="_blank" rel="noopener" style={{ color: "#3157c8" }}>U.S. Geological Survey</a>
        <br />
        M2.5+ monthly feed snapshot · 24 Jul 2026
      </small>
    </section>
  );
}

interface TimelineProps {
  range: Range | null;
  onRange: (range: Range) => void;
  playing: boolean;
  ended: boolean;
  /** Play or pause. `ended` is true when the window reaches the end of the month. */
  onPlaying: (playing: boolean, ended?: boolean) => void;
}

/** The time axis and playback: two sliders set the window, and Play moves it across the month. */
function Timeline({ range, onRange, playing, ended, onPlaying }: TimelineProps) {
  const { data } = useOmMap(["data:earthquakes"]);
  const [domain, setDomain] = useState<Range | null>(null);
  const current = useRef(range);
  current.current = range;

  // When the file is loaded, find the first and last earthquake of the month. The window starts as the first 48 hours.
  useEffect(() => {
    if (domain) return;
    let live = true;
    void data("earthquakes", { filtered: false }).then((rows) => {
      const times = (rows as { properties?: { time?: unknown } }[]).map((row) => Number(row?.properties?.time)).filter(Number.isFinite).sort((a, b) => a - b);
      if (!live || !times.length) return;
      const [min, max] = [times[0], times[times.length - 1]];
      setDomain([min, max]);
      onRange([min, Math.min(max, min + WINDOW)]);
    });
    return () => void (live = false);
  }, [data, domain, onRange]);

  const apply = (next: Range) => {
    current.current = next;
    onRange(next);
  };

  // During playback, move the window one step each 120 ms. Keep its width. Stop at the end of the month.
  useEffect(() => {
    if (!playing || !domain || !current.current) return;
    const [min, max] = domain;
    const [start, end] = current.current;
    if (end >= max) apply([min, Math.min(max, min + (end - start))]); // Replay from the start.
    const tick = () => {
      const [s, e] = current.current!;
      const nextEnd = Math.min(max, e + STEP);
      apply([Math.max(min, nextEnd - (e - s)), nextEnd]);
      if (nextEnd >= max) onPlaying(false, true);
    };
    tick();
    const timer = setInterval(tick, 120);
    return () => clearInterval(timer);
  }, [playing, domain]); // eslint-disable-line react-hooks/exhaustive-deps

  // A drag on a handle stops playback. The start handle cannot pass the end handle.
  const drag = (which: "start" | "end", value: number) => {
    if (!range) return;
    onPlaying(false);
    if (which === "start") apply([value, Math.max(value, range[1])]);
    else apply([Math.min(range[0], value), value]);
  };

  const slider = (which: "start" | "end", label: string) => (
    <label style={RANGE_ROW}>
      <span style={RANGE_LABEL}>{label}</span>
      <input type="range" aria-label={`Earthquake date range ${which}`} min={domain?.[0]} max={domain?.[1]} step={STEP}
        value={range ? range[which === "start" ? 0 : 1] : 0} disabled={!domain} onChange={(e) => drag(which, Number(e.target.value))}
        style={{ width: "100%", minWidth: 0, accentColor: "#60a5fa", cursor: "ew-resize" }} />
      <output style={RANGE_OUTPUT}>{range && domain ? sliderDate(range[which === "start" ? 0 : 1]) : "—"}</output>
    </label>
  );

  return (
    <section style={{ width: "min(680px, calc(100vw - 32px))", boxSizing: "border-box", padding: "12px 14px", borderRadius: 12, background: "rgba(17,24,39,.94)", color: "#f8fafc", boxShadow: "0 4px 20px rgba(0,0,0,.3)", font: "12px/1.3 system-ui, sans-serif", backdropFilter: "blur(10px)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
        <strong style={{ fontSize: 13 }}>Earthquakes through time</strong>
        <span style={{ color: "#bfdbfe", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
          {range && domain ? `${dateTime(range[0])} — ${dateTime(range[1])}` : "Loading the month of data…"}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", alignItems: "center", gap: 11 }}>
        <button type="button" aria-label={playing ? "Pause earthquake timeline" : ended ? "Replay earthquake timeline" : "Play earthquake timeline"}
          onClick={() => onPlaying(!playing)}
          style={{ minWidth: 82, border: 0, borderRadius: 7, padding: "7px 11px", cursor: "pointer", background: "#3b82f6", color: "#fff", font: "600 12px system-ui, sans-serif" }}>
          {playing ? "❚❚ Pause" : ended ? "↻ Replay" : "▶ Play"}
        </button>
        <div style={{ display: "grid", gap: 5 }}>
          {slider("start", "Start")}
          {slider("end", "End")}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", margin: "5px 0 0 93px", color: "#94a3b8", fontSize: 10, fontVariantNumeric: "tabular-nums" }}>
        <span>{domain ? shortDate(domain[0]) : "—"}</span>
        <span>{domain ? shortDate(domain[1]) : "—"}</span>
      </div>
    </section>
  );
}

/** The tour cards. Each card is visible while its story step shows it. */
function TourCards({ callToAction }: { callToAction: boolean }) {
  const { overlays } = useOmStory(TOUR_ID);
  const card = (id: string, children: ReactNode, look?: CSSProperties) => (
    <OmOverlay anchor={[12, 18]} anchorOffset="center" visible={overlays[id] ?? false}>
      <div style={{ ...CARD, ...look }}>{children}</div>
    </OmOverlay>
  );
  return (
    <>
      {card("time-series-intro", "OnlyMapJS shows data that changes over time.", { fontWeight: 650, textAlign: "center" })}
      {card("time-series-layer-card", (
        <>
          <div style={{ marginBottom: 10, fontWeight: 650 }}>The <code>OmLayer</code> component makes this layer.</div>
          <pre style={PRE}><code>
            <Tag>&lt;OmLayer</Tag> <Attr>id</Attr>=<Value>"earthquakes"</Value>{"\n  "}
            <Attr>type</Attr>=<Key>"GeoJsonLayer"</Key>{"\n  "}
            <Attr>data</Attr>=<Value>"usgs-earthquakes.geojson"</Value>{"\n  "}
            <Attr>getFillColor</Attr>=<Value>"scale($mag, sequential, …)"</Value>{"\n  "}
            <Attr>filterField</Attr>=<Key>"time"</Key>{"\n  "}
            <Attr>filterRange</Attr>={"{"}<Value>[start, end]</Value>{"}"} <Tag>/&gt;</Tag>
          </code></pre>
        </>
      ), { transform: "translate(calc(50vw - 207px), calc(-50vh + 248px))" })}
      {card("time-series-stats-card", (
        <>
          <div style={{ marginBottom: 10, fontWeight: 650 }}>Widgets can be customized to display whatever you want about your data in the current range.</div>
          <pre style={PRE}><code>
            <Key>function</Key> Stats() {"{\n  "}
            const {"{ stats }"} = <Method>useOmMap</Method>([<Value>"data:earthquakes"</Value>, <Value>"layers"</Value>]);{"\n  "}
            const magnitude = <Method>stats</Method>(<Value>"earthquakes"</Value>, <Value>"mag"</Value>);{"\n"}
            {"}"}
          </code></pre>
        </>
      ), { width: "min(430px, calc(100vw - 32px))", transform: "translate(calc(-50vw + 484px), calc(-50vh + 258px))" })}
      {card("time-series-slider-card", (
        <>
          <div style={{ marginBottom: 10, fontWeight: 650 }}>You can even set the date range interactively using natively supported interfaces.</div>
          <pre style={PRE}><code>
            <Tag>&lt;input</Tag> <Attr>type</Attr>=<Key>"range"</Key> <Attr>onChange</Attr>={"{…}"}<Tag> /&gt;</Tag>{"\n\n"}
            <Tag>&lt;OmLayer</Tag> <Attr>filterField</Attr>=<Key>"time"</Key> <Attr>filterRange</Attr>={"{"}<Value>[start, end]</Value>{"}"} <Tag>/&gt;</Tag>
          </code></pre>
        </>
      ), { width: "min(500px, calc(100vw - 32px))", transform: "translate(0, calc(50vh - 343px))" })}
      {card("time-series-action-card", "Now see it work:", { fontWeight: 650, textAlign: "center" })}
      <OmOverlay anchor={[12, 18]} anchorOffset="center" visible={callToAction}>
        <div style={{ ...CARD, display: "grid", gridTemplateColumns: "minmax(175px, .85fr) minmax(235px, 1.15fr)", gap: 14, alignItems: "center", width: "min(520px, calc(100vw - 32px))", padding: "14px 18px", fontSize: 14 }}>
          <div>Install OnlyMapJS from npm: <span style={{ color: "#2d5be3", fontWeight: 700 }}>@nika-js/onlymap</span></div>
          <pre style={{ ...PRE, padding: "10px 12px", fontSize: 11 }}><code><span style={{ color: "#fbbf24" }}>npm install</span> <span style={{ color: "#86efac", fontWeight: 700 }}>@nika-js/onlymap</span></code></pre>
        </div>
      </OmOverlay>
    </>
  );
}

export default function TimeSeries() {
  // The time window is usual filter state. deck.gl applies it on the GPU.
  const [range, setRange] = useState<Range | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  // How far the tour is. Each part that the tour explains starts hidden and appears with its card.
  const [stage, setStage] = useState(0);
  const [callToAction, setCallToAction] = useState(false);
  const [hover, setHover] = useState<Selection | null>(null);
  const storyStartedScrub = useRef(false);

  const play = (next: boolean, didEnd = false) => {
    setPlaying(next);
    setEnded(didEnd);
    if (didEnd && storyStartedScrub.current) setCallToAction(true);
  };

  const onTick = ({ t, state }: { t: number; state: string }) => {
    setStage(t >= 12500 ? 3 : t >= 8000 ? 2 : t >= 3500 ? 1 : 0);
    // At the last step, the story presses Play on the real timeline. A rewind stops the timeline only if the story started it.
    if (t < SCRUB_AT) {
      if (storyStartedScrub.current) play(false);
      storyStartedScrub.current = false;
      setCallToAction(false);
    } else if (state === "playing" && !storyStartedScrub.current) {
      storyStartedScrub.current = true;
      setPlaying(true);
      setEnded(false);
    }
  };
  const staged = (from: number): CSSProperties | undefined => (stage >= from ? undefined : { display: "none" });

  return (
    <OmMap center={[12, 18]} zoom={1.35} basemap="positron" style={{ height: "100vh" }}>
      <OmLayer id="earthquakes" type="GeoJsonLayer" data="/dev/data/usgs-earthquakes-month.geojson" label="M2.5+ earthquakes" color="#dc2626"
        getFillColor="scale($mag, sequential, ['#fde68a', '#dc2626'], domain=[2.5, 7.5])"
        getPointRadius="scale($mag, sqrt, [3, 22], domain=[2.5, 7.5])" pointRadiusUnits="pixels" pointRadiusMinPixels={3}
        opacity={0.82} filled stroked={false} pickable visible={false} onHover={setHover}
        filterField="time" filterRange={range ?? [0, 9999999999999]} />

      <OmWidget type="legend" title="Magnitude" position="top-right" style={staged(1)} />
      <OmWidget position="top-left" order={-10}>
        <div style={{ width: 245, boxSizing: "border-box", padding: "10px 14px", border: "1px solid rgba(255,255,255,.45)", borderRadius: 10, background: "rgba(17,24,39,.9)", color: "#fff", boxShadow: "0 4px 18px rgba(0,0,0,.22)", font: "700 15px/1.25 system-ui, sans-serif", letterSpacing: ".01em", backdropFilter: "blur(8px)" }}>
          Time Series Visualization on OnlyMapJS
        </div>
      </OmWidget>
      <OmWidget position="top-left" style={staged(2)}>
        <Stats />
      </OmWidget>
      {/* It stays mounted while hidden, so the window is set from the first render, as on the HTML page.
          The margin puts it above the player and the attribution. */}
      <OmWidget position="bottom-center" style={{ marginBottom: 82, ...staged(3) }}>
        <Timeline range={range} onRange={setRange} playing={playing} ended={ended} onPlaying={play} />
      </OmWidget>

      <OmStory story={TOUR} onTick={onTick} />
      <TourCards callToAction={callToAction} />
      <OmStoryPlayer story={TOUR_ID} position="bottom-left" />

      <OmOverlay anchorFrom="selection" selectionType="hover" layer="earthquakes" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          const p = (o?.properties ?? o) as Record<string, unknown> | undefined;
          return p ? (
            <div style={{ maxWidth: 260, padding: "7px 10px", borderRadius: 7, background: "#111827", color: "#fff", boxShadow: "0 3px 12px rgba(0,0,0,.3)", font: "12px/1.35 system-ui, sans-serif" }}>
              <strong>M {String(p.mag)}</strong> · {String(p.place)}
            </div>
          ) : null;
        }}
      </OmOverlay>
    </OmMap>
  );
}
