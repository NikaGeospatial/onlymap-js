/**
 * Google 3D Tiles flyby story — the React version of google-3d-flyby.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmStory, OmStoryPlayer, useOmStory, type StoryDescriptor } from "@nika-js/onlymap/react";

const STORAGE_KEY = "onlymapjs.google3dtiles.key";
const ROOT = "https://tile.googleapis.com/v1/3dtiles/root.json";

const STOPS: { id: string; at: [number, number]; title: string; text: string }[] = [
  { id: "stop-ferry", at: [-122.393, 37.7955], title: "Ferry Building", text: "The camera stops here. Watch the pier and building tiles get sharper after the camera stops." },
  { id: "stop-transamerica", at: [-122.4028, 37.7952], title: "Transamerica Pyramid", text: "A short flight to the side. Look for tiles that appear late on the tall walls." },
  { id: "stop-salesforce", at: [-122.396, 37.7897], title: "Salesforce Tower", text: "A close view of a tall tower, with high detail settings. Watch the textures get sharper after the move." },
  { id: "stop-coit", at: [-122.4058, 37.8024], title: "Coit Tower", text: "A longer flight north. The map must load many new tiles and replace them with sharper ones." },
];

/** The tour uses only fly-to steps. At each stop the camera waits, so the 3D tiles have time to load and get sharper. */
const FLYBY: StoryDescriptor = {
  id: "flyby",
  interrupt: "pause",
  steps: [
    { action: "fly-to", center: [-122.393, 37.7955], zoom: 17.2, pitch: 68, bearing: 55, curve: true, duration: "4500ms" },
    { action: "show-overlay", target: "stop-ferry", duration: "3500ms" },
    { action: "hide-overlay", target: "stop-ferry" },

    { action: "fly-to", center: [-122.4028, 37.7952], zoom: 17.5, pitch: 70, bearing: -35, curve: true, duration: "4500ms" },
    { action: "show-overlay", target: "stop-transamerica", duration: "3500ms" },
    { action: "hide-overlay", target: "stop-transamerica" },

    { action: "fly-to", center: [-122.396, 37.7897], zoom: 17.6, pitch: 72, bearing: 135, curve: true, duration: "4500ms" },
    { action: "show-overlay", target: "stop-salesforce", duration: "3500ms" },
    { action: "hide-overlay", target: "stop-salesforce" },

    { action: "fly-to", center: [-122.4058, 37.8024], zoom: 16.8, pitch: 70, bearing: -145, curve: true, duration: "5500ms" },
    { action: "show-overlay", target: "stop-coit", duration: "4500ms" },
    { action: "hide-overlay", target: "stop-coit" },

    { action: "fly-to", center: [-122.397, 37.793], zoom: 15.4, pitch: 67, bearing: 28, curve: true, duration: "4500ms" },
  ],
};

const HUD: CSSProperties = {
  position: "fixed", left: 16, top: 60, zIndex: 10001, width: "min(420px, calc(100vw - 32px))", padding: "12px 14px", borderRadius: 8,
  background: "rgba(18, 22, 28, .9)", color: "#fff", font: "13px/1.45 system-ui, sans-serif", boxShadow: "0 10px 28px rgba(0,0,0,.28)",
};
const INPUT: CSSProperties = {
  boxSizing: "border-box", width: "100%", marginTop: 8, padding: "7px 9px", border: "1px solid rgba(255,255,255,.25)",
  borderRadius: 6, background: "rgba(255,255,255,.08)", color: "#fff", font: "inherit",
};
const BUTTON: CSSProperties = { marginTop: 8, padding: "7px 10px", border: 0, borderRadius: 6, background: "#4f7cff", color: "#fff", font: "inherit", cursor: "pointer" };
const STOP_CARD: CSSProperties = {
  background: "rgba(20, 24, 31, .9)", color: "#fff", border: "1px solid rgba(255,255,255,.22)", borderRadius: 8,
  padding: "10px 12px", width: 220, boxShadow: "0 8px 24px rgba(0,0,0,.35)", font: "13px/1.35 system-ui, sans-serif",
};

/** The key from ?key=… in the URL, or else the key this browser saved. Use a browser-restricted key. */
function savedKey(): string {
  try {
    return new URLSearchParams(location.search).get("key") || localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

/** A card for each stop. The story shows it while the camera waits at that stop. */
function StopCards() {
  const { overlays } = useOmStory("flyby");
  return (
    <>
      {STOPS.map((stop) => (
        <OmOverlay key={stop.id} anchor={stop.at} visible={overlays[stop.id] ?? false}>
          <div style={STOP_CARD}>
            <h3 style={{ margin: "0 0 4px", fontSize: 14 }}>{stop.title}</h3>
            <p style={{ margin: 0, color: "rgba(255,255,255,.78)" }}>{stop.text}</p>
          </div>
        </OmOverlay>
      ))}
    </>
  );
}

export default function Google3dFlyby() {
  const [draft, setDraft] = useState(savedKey);
  const [key, setKey] = useState(() => draft.trim());
  const applyKey = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    try { localStorage.setItem(STORAGE_KEY, trimmed); } catch { /* storage is blocked (private mode): the key is kept for this visit only */ }
    setKey(trimmed);
  };

  return (
    <>
      <OmMap center={[-122.397, 37.793]} zoom={15.4} pitch={67} bearing={28} basemap="none" style={{ height: "100vh" }}>
        {/* Google's photorealistic 3D tiles. The layer is added when there is a key. */}
        {key && (
          <OmLayer id="google-photorealistic" type="Tile3DLayer" label="Google Photorealistic 3D Tiles" opacity={1}
            tileset={`${ROOT}?key=${encodeURIComponent(key)}`} maximumScreenSpaceError={2} maximumMemoryUsage={256} viewDistanceScale={0.85} />
        )}
        <OmStory story={FLYBY} />
        <StopCards />
        <OmStoryPlayer story="flyby" position="bottom-left" />
        <OmWidget type="zoom-controls" position="top-right" />
        <OmWidget type="attribution" text="3D tiles © Google. You need access to the Google Map Tiles API." position="bottom-right" />
      </OmMap>

      <div style={HUD}>
        {key ? (
          <>
            The tiles are loaded. Press play. At each stop, watch the buildings get sharper while the camera waits.
            <div style={{ color: "rgba(255,255,255,.78)", marginTop: 6 }}>
              This demo uses <code style={{ color: "#b9d4ff" }}>maximumScreenSpaceError={"{2}"}</code> and <code style={{ color: "#b9d4ff" }}>maximumMemoryUsage={"{256}"}</code>.
            </div>
          </>
        ) : (
          <>
            <strong>Google 3D Tiles Flyby</strong>
            <br />
            Add a browser-restricted Map Tiles API key to the URL as <code style={{ color: "#b9d4ff" }}>?key=...</code>. Or paste it here. Press play after the layer loads.
            <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && applyKey()}
              autoComplete="off" spellCheck={false} placeholder="Google Map Tiles API key" style={INPUT} />
            <button type="button" onClick={applyKey} style={BUTTON}>Load tiles</button>
          </>
        )}
      </div>
    </>
  );
}
