/**
 * Emit and register actions — the React version of emit-and-register-actions.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap, type OmMapHandle, type Selection } from "@nika-js/onlymap/react";
import { registerAction } from "@nika-js/onlymap";

// Functions that want to know when the map focuses a city. In a real app, these are parts of the app around the map.
const focusListeners = new Set<(name: string) => void>();

// Register ONE action, one time, at module level. The map does not retry an action that is registered after it mounts.
// The handler reads the payload in one place, not at each call site. A click, a button and the search box
// all start it with emit(). The handler does not know which one started it.
registerAction("focus-city", (payload, _mapEl, core) => {
  // A click gives the clicked row as `feature` and the clicked point as `coordinate`.
  // The buttons and the search box give `center`. Parse strings, because an HTML attribute payload is a string.
  let center = payload.center ?? payload.coordinate;
  if (typeof center === "string") center = JSON.parse(center);
  if (!Array.isArray(center)) return;
  const name = String(payload.name ?? (payload.feature as { name?: string } | undefined)?.name ?? "that city");
  core.flyTo([Number(center[0]), Number(center[1])], Number(payload.zoom ?? 8), { duration: 1400, curve: true });
  // Tell the app around the map. Each listener hears each focus, whatever started it.
  for (const listener of focusListeners) listener(name);
});

const THEME = {
  "--om-widget-bg": "#12141c", "--om-widget-fg": "#f4f6fb", "--om-widget-muted": "#8891a2",
  "--om-widget-border": "#262d3a", "--om-widget-hover-bg": "#1d222c", "--om-widget-accent": "#22d3ee",
} as CSSProperties;
const BUTTON: CSSProperties = {
  font: "12px system-ui, sans-serif", padding: "6px 11px", border: "1px solid #2b323f", borderRadius: 6,
  background: "#171b24", color: "#e9eef7", cursor: "pointer",
};
const TIP: CSSProperties = {
  padding: "7px 10px", borderRadius: 7, background: "#12141c", color: "#f4f6fb", border: "1px solid #262d3a",
  boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif",
};
const JUMPS: [string, [number, number]][] = [
  ["Tokyo", [139.75, 35.68]], ["Lagos", [3.39, 6.45]], ["São Paulo", [-46.63, -23.55]], ["Cairo", [31.24, 30.05]],
];

/** Ignore case and accents, so "sao paulo" finds "São Paulo". */
const key = (value: unknown) => String(value).normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

/** Buttons that emit the registered action. The last button emits a BUILT-IN action in the same way. */
function JumpButtons() {
  const { emit } = useOmMap();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center", background: "rgba(18,20,28,.9)", border: "1px solid #262d3a", borderRadius: 10, padding: "9px 11px" }}>
      {JUMPS.map(([name, center]) => (
        <button key={name} style={BUTTON} onClick={() => emit("focus-city", { name, center, zoom: 8 })}>{name}</button>
      ))}
      <button style={BUTTON} onClick={() => emit("fly-to", { center: [10, 24], zoom: 1.8, duration: 1400 })}>Zoom out</button>
    </div>
  );
}

/** A custom search box. It emits the same action and gives the full payload. */
function FindACity() {
  const { emit, data } = useOmMap(["data:cities"]);
  const [last, setLast] = useState("—");
  // Listen for the action itself. Then this readout also updates for a click and a button, not only for the search box.
  useEffect(() => {
    focusListeners.add(setLast);
    return () => void focusListeners.delete(setLast);
  }, []);
  const find = async (text: string) => {
    const query = key(text);
    if (!query) return;
    const rows = (await data("cities", { filtered: false })) as { name: string; lon: number; lat: number }[];
    // Match the start of the name first, then any part of the name.
    const hit = rows.find((row) => key(row.name).startsWith(query)) ?? rows.find((row) => key(row.name).includes(query));
    if (hit) emit("focus-city", { name: hit.name, center: [hit.lon, hit.lat], zoom: 8 });
  };
  return (
    <section style={{ width: 236, boxSizing: "border-box", background: "rgba(18,20,28,.92)", color: "#eef2f9", border: "1px solid #262d3a", borderRadius: 10, padding: "11px 13px", font: "12px/1.5 system-ui, sans-serif" }}>
      <h3 style={{ margin: "0 0 8px", font: "650 13px system-ui, sans-serif", color: "#22d3ee" }}>Find a city</h3>
      <input type="search" placeholder="Type a name and press Enter…" aria-label="Find a city"
        onKeyDown={(e) => e.key === "Enter" && void find(e.currentTarget.value)}
        style={{ width: "100%", boxSizing: "border-box", padding: "6px 9px", borderRadius: 6, border: "1px solid #2b323f", background: "#0e1118", color: "#eef2f9", font: "12px system-ui, sans-serif" }} />
      <div style={{ marginTop: 8, color: "#8891a2" }}>Last focused: <b style={{ color: "#fde68a" }}>{last}</b></div>
    </section>
  );
}

export default function EmitAndRegisterActions() {
  const map = useRef<OmMapHandle>(null);
  const [hover, setHover] = useState<Selection | null>(null);
  return (
    <OmMap ref={map} center={[10, 24]} zoom={1.8} basemap="dark-matter" style={{ height: "100vh", ...THEME }}>
      {/* A click emits the action with a fixed zoom. The handler takes the name from the clicked row. */}
      <OmLayer id="cities" type="ScatterplotLayer" data="/dev/data/world-cities.json" label="Population (millions)" color="#22d3ee"
        getPosition="[$lon, $lat]"
        getFillColor="scale($population, sequential, ['#0e7490', '#22d3ee', '#fde68a'], domain=[0.5, 25])"
        getRadius="scale($population, sqrt, [3, 24], domain=[0.5, 25])" radiusUnits="pixels" opacity={0.9} pickable onHover={setHover}
        onClick={(sel) => map.current?.emit("focus-city", { zoom: 7, feature: sel.object, coordinate: sel.coordinate })} />

      <OmWidget position="bottom-center" style={{ marginBottom: 46 }}>
        <JumpButtons />
      </OmWidget>
      <OmWidget position="top-left">
        <FindACity />
      </OmWidget>
      <OmWidget type="legend" title="Cities" position="top-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />

      <OmOverlay anchorFrom="selection" selectionType="hover" layer="cities" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          return o ? (
            <div style={TIP}>
              <b>{String(o.name)}</b> · {String(o.country)}
              <br />
              <span style={{ color: "#8891a2" }}>{String(o.population)} million · click to focus</span>
            </div>
          ) : null;
        }}
      </OmOverlay>
    </OmMap>
  );
}
