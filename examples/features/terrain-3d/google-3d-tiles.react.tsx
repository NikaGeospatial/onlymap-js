/**
 * Google Photorealistic 3D Tiles — the React version of google-3d-tiles.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";

const STORAGE_KEY = "onlymapjs.google3dtiles.key";
const ROOT = "https://tile.googleapis.com/v1/3dtiles/root.json";

const HUD: CSSProperties = {
  position: "fixed", left: 16, bottom: 16, zIndex: 10001, maxWidth: 460, padding: "12px 14px", borderRadius: 8,
  background: "rgba(18, 22, 28, .88)", color: "#fff", font: "13px/1.45 system-ui, sans-serif", boxShadow: "0 10px 28px rgba(0,0,0,.28)",
};
const INPUT: CSSProperties = {
  boxSizing: "border-box", width: "100%", marginTop: 8, padding: "7px 9px", border: "1px solid rgba(255,255,255,.25)",
  borderRadius: 6, background: "rgba(255,255,255,.08)", color: "#fff", font: "inherit",
};
const BUTTON: CSSProperties = { marginTop: 8, padding: "7px 10px", border: 0, borderRadius: 6, background: "#4f7cff", color: "#fff", font: "inherit", cursor: "pointer" };

/** Gets the key from ?key=…, or else the key that this browser saved. Use a browser-restricted key. Delete it when you are done. */
function savedKey(): string {
  try {
    return new URLSearchParams(location.search).get("key") || localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export default function Google3dTiles() {
  const [draft, setDraft] = useState(savedKey);
  // The key that the layer uses. It is set when the reader gives a key. Like the HTML page, this saves it in localStorage.
  const [key, setKey] = useState(() => draft.trim());
  const applyKey = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    try { localStorage.setItem(STORAGE_KEY, trimmed); } catch { /* Private mode: the key is kept for this visit only. */ }
    setKey(trimmed);
  };

  return (
    <>
      <OmMap center={[-122.401, 37.795]} zoom={15.8} pitch={62} bearing={28} basemap="none" style={{ height: "100vh" }}>
        {/* One Tile3DLayer with the tileset URL is all you need. The tiles load by themselves and get more detail as you move closer. */}
        {key && (
          <OmLayer id="google-photorealistic" type="Tile3DLayer" label="Google Photorealistic 3D Tiles" opacity={1}
            tileset={`${ROOT}?key=${encodeURIComponent(key)}`} />
        )}
        <OmWidget type="zoom-controls" position="top-right" />
        <OmWidget type="attribution" text="3D tiles © Google. You need access to the Google Map Tiles API." position="bottom-right" />
      </OmMap>

      <div style={HUD}>
        {key ? (
          <>OnlyMapJS draws Google Photorealistic 3D Tiles with <code style={{ color: "#b9d4ff" }}>Tile3DLayer</code>.</>
        ) : (
          <>
            <strong>Google Photorealistic 3D Tiles</strong>
            <br />
            Add a browser-restricted Map Tiles API key to the URL as <code style={{ color: "#b9d4ff" }}>?key=...</code>. To test on your own computer, paste the key here.
            <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && applyKey()}
              autoComplete="off" spellCheck={false} placeholder="Google Map Tiles API key" style={INPUT} />
            <button type="button" onClick={applyKey} style={BUTTON}>Load tiles</button>
          </>
        )}
      </div>
    </>
  );
}
