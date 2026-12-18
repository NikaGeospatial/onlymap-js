/**
 * Shift basemaps on a timeline — the React version of shift-basemaps.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmStory, OmStoryPlayer, useOmStory, type StoryDescriptor } from "@nika-js/onlymap/react";
import { registerBasemap } from "@nika-js/onlymap";

const STORAGE_KEY = "onlymapjs.shiftbasemaps.mtkey";
const STYLE_NAMES: Record<string, string> = { "mt-cyberpunk": "Cyberpunk", "mt-pastel": "Pastel", "mt-blueprint": "Blueprint", "mt-sepia": "Sepia" };

type Look = { base: string; bg: string; water: string; road: string; building: string; buildingExtrusion: string; text: string };
type StyleLayer = { id: string; type: string; paint?: Record<string, unknown> };
type Style = { layers: StyleLayer[]; attribution?: string };

// The four styles. Cyberpunk starts from `dataviz-dark`, a simple dark style. The other three start from `streets-v2`.
const LOOKS: Record<string, Look> = {
  "mt-cyberpunk": { base: "dataviz-dark", bg: "#05060a", water: "#0a2540", road: "#0ea5ff", building: "#1a1035", buildingExtrusion: "#2d1b5e", text: "#67e8f9" },
  "mt-pastel": { base: "streets-v2", bg: "#fdf6f0", water: "#bfe3d0", road: "#e8a0b4", building: "#d9c7a8", buildingExtrusion: "#c9b190", text: "#7a6a58" },
  "mt-blueprint": { base: "streets-v2", bg: "#0b1f3a", water: "#123259", road: "#eaf6ff", building: "#14294a", buildingExtrusion: "#1c355c", text: "#eaf6ff" },
  "mt-sepia": { base: "streets-v2", bg: "#ede0c8", water: "#b7a578", road: "#8a5a34", building: "#c9ad7f", buildingExtrusion: "#a9895c", text: "#5c4526" },
};

// Sets one paint property on the style layers whose id contains `substr`.
// It only changes layers of the given type, because MapLibre rejects a paint property that the layer type does not have.
function paint(style: Style, substr: string, type: string, prop: string, value: string) {
  for (const layer of style.layers) {
    if (layer.type === type && layer.id.toLowerCase().includes(substr)) layer.paint = { ...layer.paint, [prop]: value };
  }
}
/** Recolors the layers that change the look most: background, water, roads, buildings (flat and 3D) and labels. */
function applyLook(style: Style, look: Look) {
  const bg = style.layers.find((l) => l.type === "background");
  if (bg) bg.paint = { ...bg.paint, "background-color": look.bg };
  paint(style, "water", "fill", "fill-color", look.water);
  paint(style, "road", "line", "line-color", look.road);
  paint(style, "highway", "line", "line-color", look.road);
  paint(style, "building", "fill", "fill-color", look.building);
  paint(style, "building", "fill-extrusion", "fill-extrusion-color", look.buildingExtrusion);
  paint(style, "labels", "symbol", "text-color", look.text);
  paint(style, "labels", "symbol", "text-halo-color", look.bg);
}

/** Downloads each MapTiler base style once. Recolors one copy per style, and registers each copy as a basemap. */
async function registerLooks(key: string) {
  const bases = new Map<string, Style>();
  for (const [name, look] of Object.entries(LOOKS)) {
    let base = bases.get(look.base);
    if (!base) {
      const resp = await fetch(`https://api.maptiler.com/maps/${look.base}/style.json?key=${encodeURIComponent(key)}`);
      if (!resp.ok) throw new Error(`MapTiler returned HTTP ${resp.status} for "${look.base}" Check the key.`);
      base = (await resp.json()) as Style;
      bases.set(look.base, base);
    }
    const style = structuredClone(base);
    applyLook(style, look);
    registerBasemap(name, { style, attribution: base.attribution ?? "© MapTiler © OpenStreetMap contributors" });
  }
}

/** The tour: an intro card, one step per basemap, then an install card. It plays once, and the camera does not move. */
const TOUR: StoryDescriptor = {
  id: "tour",
  interrupt: "pause",
  steps: [
    { action: "show-overlay", target: "tour-intro", duration: "4000ms" },
    { action: "hide-overlay", target: "tour-intro" },
    { action: "set-basemap", basemap: "mt-cyberpunk", duration: "4000ms" },
    { action: "set-basemap", basemap: "mt-pastel", duration: "4000ms" },
    { action: "set-basemap", basemap: "mt-blueprint", duration: "4000ms" },
    { action: "set-basemap", basemap: "mt-sepia", duration: "4000ms" },
    { action: "show-overlay", target: "tour-cta-card", duration: "4500ms" },
    { action: "hide-overlay", target: "tour-cta-card" },
  ],
};

const THEME = {
  "--om-widget-bg": "#14161c", "--om-widget-fg": "#f8fafc", "--om-widget-muted": "#8b93a7",
  "--om-widget-border": "#2c3040", "--om-widget-hover-bg": "#22262f", "--om-widget-accent": "#f472b6",
} as CSSProperties;
const CARD: CSSProperties = {
  boxSizing: "border-box", borderRadius: 12, background: "rgba(20, 22, 28, .86)", color: "#f8fafc", border: "1px solid rgba(44, 48, 64, .8)",
  boxShadow: "0 12px 38px rgba(0, 0, 0, .5)", backdropFilter: "blur(10px)",
};
const HUD: CSSProperties = {
  position: "fixed", right: 16, top: 16, zIndex: 10001, maxWidth: 380, padding: "12px 14px", borderRadius: 8,
  background: "rgba(18, 22, 28, .9)", color: "#fff", font: "13px/1.45 system-ui, sans-serif", boxShadow: "0 10px 28px rgba(0,0,0,.3)",
};
const INPUT: CSSProperties = {
  boxSizing: "border-box", width: "100%", marginTop: 8, padding: "7px 9px", border: "1px solid rgba(255,255,255,.25)",
  borderRadius: 6, background: "rgba(255,255,255,.08)", color: "#fff", font: "inherit",
};
const CENTER: [number, number] = [-122.435, 37.775];

/** The key from ?key=… in the URL, or else the key this browser saved. */
function savedKey(): string {
  try {
    return new URLSearchParams(location.search).get("key") || localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

/** The basemap name and the story's cards. `current` is the basemap the map shows now: yours, or the one a story step shows. */
function TourChrome({ current, ready }: { current: string; ready: boolean }) {
  const story = useOmStory("tour");
  return (
    <>
      <OmWidget position="top-left" order={-10}>
        <div style={{ ...CARD, padding: "12px 16px", font: "650 16px/1.25 system-ui, sans-serif", letterSpacing: ".01em", minWidth: 190 }}>
          <span style={{ display: "block", marginTop: 4, font: "11px/1.3 system-ui, sans-serif", letterSpacing: ".08em", textTransform: "uppercase", color: "#f472b6" }}>Now showing</span>
          <div>{ready ? STYLE_NAMES[current] ?? current : "Waiting for a key…"}</div>
        </div>
      </OmWidget>
      <OmOverlay anchor={CENTER} anchorOffset="center" visible={story.overlays["tour-intro"] ?? false}>
        <div style={{ ...CARD, width: "min(420px, calc(100vw - 32px))", padding: "16px 18px", font: "650 15px/1.5 system-ui, sans-serif", textAlign: "center" }}>
          You can register your own basemap styles in OnlyMapJS. Switch between them from React or with the built-in basemap widget.
        </div>
      </OmOverlay>
      <OmOverlay anchor={CENTER} anchorOffset="center" visible={story.overlays["tour-cta-card"] ?? false}>
        <div style={{ ...CARD, display: "grid", gridTemplateColumns: "minmax(150px, .85fr) minmax(220px, 1.15fr)", gap: 14, alignItems: "center", width: "min(480px, calc(100vw - 32px))", padding: "14px 18px", font: "14px/1.4 system-ui, sans-serif" }}>
          <div>Install OnlyMapJS from npm: <span style={{ color: "#f472b6", fontWeight: 700 }}>@nika-js/onlymap</span></div>
          <pre style={{ margin: 0, padding: "10px 12px", borderRadius: 8, overflow: "auto", whiteSpace: "pre-wrap", background: "#0b0e14", border: "1px solid rgba(44, 48, 64, .8)", font: "11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace" }}>
            <code><span style={{ color: "#fbbf24" }}>npm install</span> <span style={{ color: "#86efac", fontWeight: 700 }}>@nika-js/onlymap</span></code>
          </pre>
        </div>
      </OmOverlay>
    </>
  );
}

export default function ShiftBasemaps() {
  // "none" (no basemap) until there is a key and the four styles are registered.
  const [basemap, setBasemap] = useState("none");
  // The basemap the map shows now. A story step shows its basemap without changing your state; the map reports it here.
  const [shown, setShown] = useState("none");
  const [draft, setDraft] = useState(savedKey);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyKey = async (key: string) => {
    const trimmed = key.trim();
    if (!trimmed) return;
    setError(null);
    try { localStorage.setItem(STORAGE_KEY, trimmed); } catch { /* storage is blocked (private mode): the key is kept for this visit only */ }
    try {
      await registerLooks(trimmed);
      setBasemap("mt-cyberpunk");
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };
  // If there is already a key (URL or earlier visit), load the styles now.
  useEffect(() => { void applyKey(draft); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on mount

  return (
    <div style={{ background: "#05060a" }}>
      <OmMap center={CENTER} zoom={12.4} pitch={0} bearing={0} basemap={basemap} onBasemapChange={(b) => setShown(b ?? "none")} style={{ height: "100vh", ...THEME }}>
        {/* One layer only, so you can compare the four basemaps under the same data. */}
        <OmLayer id="districts" type="GeoJsonLayer" data="/dev/data/regions.geojson" label="SF districts" color="#f472b6"
          filled stroked pickable getFillColor={[244, 114, 182, 165]} getLineColor={[251, 207, 232, 230]} lineWidthMinPixels={1.5} />

        <OmStory story={TOUR} />
        <TourChrome current={shown} ready={ready} />

        {/* The viewer can also pick a basemap here. The switcher gives you the name; you set it on the map. */}
        <OmWidget type="basemap-switcher" position="bottom-right" options={Object.keys(LOOKS)} onBasemapChange={setBasemap} />
        <OmStoryPlayer story="tour" position="bottom-left" />
        <OmWidget type="zoom-controls" position="bottom-right" />
      </OmMap>

      <div style={HUD}>
        {ready ? (
          <>Four basemap styles, made from two MapTiler styles (<code style={{ color: "#b9d4ff" }}>dataviz-dark</code> and <code style={{ color: "#b9d4ff" }}>streets-v2</code>). Plain JS changes the colors of each copy.</>
        ) : (
          <>
            <strong>Custom MapTiler basemaps</strong>
            <br />
            This page needs a free MapTiler key (<a href="https://www.maptiler.com" target="_blank" rel="noopener" style={{ color: "#b9d4ff" }}>maptiler.com</a>). Add it to the URL as <code style={{ color: "#b9d4ff" }}>?key=...</code>. Or paste it here to test locally.
            <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void applyKey(draft)}
              autoComplete="off" spellCheck={false} placeholder="MapTiler API key" style={INPUT} />
            <button type="button" onClick={() => void applyKey(draft)}
              style={{ marginTop: 8, padding: "7px 10px", border: 0, borderRadius: 6, background: "#f472b6", color: "#14161c", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
              Load the four basemap styles
            </button>
            {error && <div style={{ color: "#fca5a5", marginTop: 6 }}>{error}</div>}
          </>
        )}
      </div>
    </div>
  );
}
