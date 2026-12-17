/**
 * Singapore rail network, 1987–2026 — the React version of singapore-rail-growth.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap, type OmMapHandle, type Selection } from "@nika-js/onlymap/react";

// Theme colors. The --om-widget-* variables style every built-in widget, so they match the dark basemap.
const THEME = {
  "--om-widget-bg": "#12161d", "--om-widget-fg": "#f1f5f9", "--om-widget-muted": "#7d8899", "--om-widget-border": "#26303d",
  "--om-widget-hover-bg": "#1d2530", "--om-widget-accent": "#38bdf8",
} as CSSProperties;
const BOX: CSSProperties = {
  boxSizing: "border-box", borderRadius: 10, background: "var(--om-widget-bg)", border: "1px solid var(--om-widget-border)",
  color: "var(--om-widget-fg)", boxShadow: "0 4px 18px rgba(0,0,0,.45)",
};
const MUTED = "var(--om-widget-muted)";
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#12161d", color: "#f1f5f9", border: "1px solid #26303d",
  boxShadow: "0 3px 12px rgba(0,0,0,.5)", font: "12px/1.35 system-ui, sans-serif", whiteSpace: "nowrap",
};

const FIRST = 1987;
const LAST = 2026;
const HOME = { center: [103.83, 1.352] as [number, number], zoom: 10.9 };
// What opened in each year. The caption beside the slider shows it.
const OPENED: Record<number, string> = {
  1987: "North South Line", 1990: "East West Line complete", 1996: "Woodlands extension", 1999: "Bukit Panjang LRT", 2002: "Changi Airport",
  2003: "North East Line", 2005: "Punggol LRT", 2009: "Circle Line", 2013: "Downtown Line", 2017: "Tuas West extension",
  2020: "Thomson-East Coast Line", 2026: "Circle Line loop complete",
};
const LINES: [string, string][] = [
  ["#DF2518", "North South"], ["#009D57", "East West"], ["#851197", "North East"], ["#F79F07", "Circle"],
  ["#03529F", "Downtown"], ["#9D5B25", "Thomson-East Coast"], ["#748477", "LRT"],
];

/** The totals panel. stats() applies the layer's filter, so the numbers always match what the map shows. */
function Totals({ year }: { year: number }) {
  const { stats } = useOmMap(["data:track", "data:stations", "layers"]);
  const km = stats("track", "km");
  const open = stats("stations", "year");
  return (
    <div style={{ ...BOX, width: 236, padding: "13px 15px", font: "12px/1.35 system-ui, sans-serif" }}>
      <div style={{ font: "700 30px/1 system-ui, sans-serif", letterSpacing: "-.01em" }}>{year}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 12px", marginTop: 11, borderTop: "1px solid var(--om-widget-border)", paddingTop: 10 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 650, fontVariantNumeric: "tabular-nums" }}>{open.count || "—"}</div>
          <div style={{ color: MUTED, fontSize: 10.5 }}>stations open</div>
        </div>
        <div>
          {/* To get a total, multiply the mean by the count. */}
          <div style={{ fontSize: 17, fontWeight: 650, fontVariantNumeric: "tabular-nums" }}>{km.count ? Math.round(km.mean * km.count) : "—"}</div>
          <div style={{ color: MUTED, fontSize: 10.5 }}>route km</div>
        </div>
      </div>
      <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--om-widget-border)", color: MUTED, fontSize: 10.5, lineHeight: 1.45 }}>
        Geometry and station positions from{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" style={{ color: "#7dd3fc" }}>OpenStreetMap</a>; opening dates from Wikidata.
      </div>
    </div>
  );
}

/** Your own control: a play button, a year slider and the year. It sets the year that both layers filter on. */
function Scrubber({ year, setYear, onPlay }: { year: number; setYear: (year: number) => void; onPlay: () => void }) {
  const [playing, setPlaying] = useState(false);
  const yearRef = useRef(year);
  yearRef.current = year;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (yearRef.current >= LAST) return setPlaying(false);
      setYear(yearRef.current + 1);
    }, 420);
    return () => clearInterval(timer);
  }, [playing, setYear]);

  const play = () => {
    if (playing) return setPlaying(false);
    if (year >= LAST) setYear(FIRST);
    onPlay();
    setPlaying(true);
  };
  return (
    <div style={{ ...BOX, display: "flex", alignItems: "center", gap: 13, width: "min(560px, calc(100vw - 32px))", padding: "11px 15px", borderRadius: 12, boxShadow: "0 4px 20px rgba(0,0,0,.5)", font: "12px/1.2 system-ui, sans-serif" }}>
      <button type="button" aria-label="Play the growth of the network" onClick={play}
        style={{ flex: "none", width: 34, height: 34, border: 0, borderRadius: "50%", background: "var(--om-widget-accent)", color: "#06121c", fontSize: 13, cursor: "pointer" }}>
        {playing ? "❚❚" : "▶"}
      </button>
      <input type="range" min={FIRST} max={LAST} step={1} value={year} aria-label="Show the network in this year"
        onChange={(e) => {
          setPlaying(false);
          setYear(Number(e.target.value));
        }}
        style={{ flex: 1, minWidth: 0, accentColor: "var(--om-widget-accent)", cursor: "ew-resize" }} />
      <span style={{ flex: "none", minWidth: "4ch", fontWeight: 650, fontVariantNumeric: "tabular-nums" }}>{year}</span>
      <span style={{ flex: "none", width: "15ch", color: MUTED, fontSize: 11 }}>{OPENED[year] ?? ""}</span>
    </div>
  );
}

export default function SingaporeRailGrowth() {
  const map = useRef<OmMapHandle>(null);
  // One number controls the whole map: the year. Both layers filter on it. The totals, the year label and the caption show it.
  const [year, setYear] = useState(LAST);
  const [hover, setHover] = useState<Selection | null>(null);
  const window: [number, number] = [FIRST, year];

  return (
    <OmMap ref={map} center={HOME.center} zoom={HOME.zoom} basemap="dark-matter" style={{ height: "100vh", colorScheme: "dark", ...THEME }}>
      {/* The track: one feature for each section between two stations. `$color` reads each line's official color from the feature.
          filterRange is the range of years to show. The GPU applies it, so nothing reloads. */}
      <OmLayer id="track" type="GeoJsonLayer" data="/dev/data/sg-rail-lines.geojson" label="Track" color="#94a3b8"
        getLineColor="$color" lineWidthMinPixels={2.4} lineWidthUnits="pixels" stroked filled={false} pickable
        filterField="year" filterRange={window} onHover={setHover} />
      {/* The stations, drawn above the track. Their size is in pixels. In metres (the default), they become too small to see when you zoom out. */}
      <OmLayer id="stations" type="GeoJsonLayer" data="/dev/data/sg-rail-stations.geojson" label="Stations" color="#e2e8f0"
        getFillColor="$color" getLineColor={[255, 255, 255]} getPointRadius={4} pointRadiusUnits="pixels" pointRadiusMinPixels={2.5}
        lineWidthMinPixels={1.2} filled stroked pickable filterField="year" filterRange={window} onHover={setHover} />

      <OmWidget position="top-left" order={-10}>
        <div style={{ ...BOX, width: 236, padding: "11px 14px", font: "700 15px/1.25 system-ui, sans-serif" }}>
          Singapore rail, 1987–2026
          <small style={{ display: "block", marginTop: 3, color: MUTED, font: "400 11.5px/1.35 system-ui, sans-serif" }}>Each station and each kilometre of track, from the year it opened</small>
        </div>
      </OmWidget>
      <OmWidget position="top-left">
        <Totals year={year} />
      </OmWidget>

      <OmWidget position="bottom-center" style={{ marginBottom: 14 }}>
        {/* Play first moves the camera back to the whole island. Otherwise the network could grow outside the view. */}
        <Scrubber year={year} setYear={setYear} onPlay={() => map.current?.flyTo(HOME.center, HOME.zoom, { duration: 700, curve: true })} />
      </OmWidget>

      {/* The line colors come from a data field, not a scale, so this key is written by hand. */}
      <OmWidget position="bottom-right">
        <div style={{ ...BOX, padding: "11px 13px", minWidth: 150, font: "11.5px/1.2 system-ui, sans-serif" }}>
          <h4 style={{ margin: "0 0 8px", fontSize: 12 }}>Lines</h4>
          {LINES.map(([color, name]) => (
            <div key={name} style={{ display: "flex", alignItems: "center", gap: 8, margin: "5px 0" }}>
              <i style={{ width: 15, height: 3, borderRadius: 2, flex: "none", background: color }} />
              <span style={{ color: "#c2ccd9" }}>{name}</span>
            </div>
          ))}
        </div>
      </OmWidget>

      {/* Tooltip. A station shows its name and opening year. A piece of track shows its line. */}
      <OmOverlay anchorFrom="selection" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => {
          // A picked GeoJSON feature is flat: its properties are top-level fields.
          const p = sel?.object as Record<string, unknown> | undefined;
          if (!p) return null;
          return sel?.layerId === "stations" ? (
            <div style={TIP}>
              <strong>{String(p.name)}</strong> {String(p.name_zh ?? "")}
              <br />
              <span style={{ color: "#7d8899" }}>{String(p.codes)} · opened {String(p.year)}</span>
            </div>
          ) : (
            <div style={TIP}>
              <strong>{String(p.line)}</strong>
              <br />
              <span style={{ color: "#7d8899" }}>{String(p.from)} → {String(p.to)} · {String(p.year)}</span>
            </div>
          );
        }}
      </OmOverlay>
    </OmMap>
  );
}
