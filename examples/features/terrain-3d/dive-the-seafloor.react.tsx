/**
 * Dive the seafloor — the React version of dive-the-seafloor.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { OmMap, OmWidget, type OmMapHandle } from "@nika-js/onlymap/react";
import type { TerrainSpec } from "@nika-js/onlymap";

/**
 * Two terrain sources make one surface. Inside its extent, the ~10 m multibeam survey of the canyon is used.
 * The ~150 m regional grid fills the rest, out to the horizon. The tint colours the seabed by its true slope
 * and its depth. The satellite texture covers only the land, cut at the DEM's own sea level.
 */
const TERRAIN: TerrainSpec = {
  source: ["survey", "regional"],
  exaggeration: 2,
  tint: "slope depth",
  texture: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
  textureMask: "land",
  sources: [
    { id: "survey", src: "/dev/data/monterey-canyon/survey/{z}/{x}/{y}.webp", decoder: "terrarium", extent: [-122.25, 36.5304, -121.78, 36.8996], minZoom: 8, maxZoom: 13 },
    { id: "regional", src: "/dev/data/monterey-canyon/regional/{z}/{x}/{y}.webp", decoder: "terrarium", extent: [-123.4048, 35.9, -120.8952, 37.6], minZoom: 5, maxZoom: 10, textureMaxZoom: 13 },
  ],
};
const SEA = "rgba(47, 127, 193, 0.28)";

const GAUGE: CSSProperties = { position: "absolute", zIndex: 1, left: 12, top: 12, width: 220, padding: "12px 14px", borderRadius: 10, background: "rgba(4, 22, 40, 0.85)", color: "#d8f1ff", fontVariantNumeric: "tabular-nums", font: "13px system-ui, sans-serif" };
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", fontSize: 12, marginTop: 6 };
const CROSSHAIR: CSSProperties = {
  position: "absolute", left: "50%", top: "50%", width: 22, height: 22, margin: "-11px 0 0 -11px", pointerEvents: "none",
  background: "linear-gradient(#fffd, #fffd) center / 2px 100% no-repeat, linear-gradient(#fffd, #fffd) center / 100% 2px no-repeat",
};
const CREDIT: CSSProperties = { position: "absolute", right: 12, bottom: 34, fontSize: 10, color: "#7fa5bf", background: "rgba(4, 22, 40, 0.75)", padding: "3px 7px", borderRadius: 4 };

const metres = (m: number) => Math.round(Math.abs(m)).toLocaleString();

/** Reads getCamera() on every frame for the gauge: the ground under the crosshair, the camera height and the clearance, in true metres. */
function useCameraReadout(map: RefObject<OmMapHandle | null>) {
  const [reading, setReading] = useState<{ kind: string; depth: string; camera: string; clearance: string }>({ kind: "Seafloor at ＋", depth: "—", camera: "—", clearance: "—" });
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const controller = map.current;
      if (controller?.isReady()) {
        const { altitude, targetElevation, clearance } = controller.getCamera();
        setReading((prev) => {
          const next = { ...prev };
          if (targetElevation !== null) {
            next.kind = targetElevation < 0 ? "Seafloor depth at ＋" : "Land at ＋";
            next.depth = (targetElevation < 0 ? "−" : "+") + metres(targetElevation);
          }
          if (altitude !== null) next.camera = `${metres(altitude)} m ${altitude < 0 ? "below" : "above"} sea level`;
          next.clearance = clearance === null ? "—" : clearance < 30 ? "on the ground" : `${metres(clearance)} m`;
          // If the text did not change, keep the old object, so React does not render again.
          return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
        });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [map]);
  return reading;
}

export default function DiveTheSeafloor() {
  const map = useRef<OmMapHandle>(null);
  const [sea, setSea] = useState(true);
  const reading = useCameraReadout(map);

  return (
    // The crosshair and the gauge sit in the map's box, so the crosshair stays on the view centre that the gauge reads.
    <div style={{ position: "relative", height: "100vh", overflow: "hidden", background: "#0b1a2a", fontFamily: "system-ui, sans-serif" }}>
      {/* cameraTarget="terrain": when you zoom in, the camera moves DOWN toward the ground under the view centre. cameraClearance keeps the camera 15 m above the ground. */}
      <OmMap ref={map} center={[-121.97, 36.76]} zoom={11.6} pitch={66} bearing={75} maxPitch={85}
        terrain={TERRAIN} seaSurface={sea ? SEA : undefined} cameraTarget="terrain" cameraClearance={15}
        style={{ height: "100%", background: "linear-gradient(to bottom, #0e1f33 0%, #2c4a66 55%, #6d8aa3 100%)" }}>
        <OmWidget type="zoom-controls" position="center-end" />
      </OmMap>

      <div style={CROSSHAIR} />
      <div style={GAUGE}>
        <div style={{ fontSize: 11, color: "#7fa5bf" }}>{reading.kind}</div>
        <div style={{ fontSize: 28, fontWeight: 600, margin: "2px 0 6px" }}>{reading.depth} m</div>
        <div style={ROW}><span>Camera</span><span>{reading.camera}</span></div>
        <div style={ROW}><span>Above the ground</span><span>{reading.clearance}</span></div>
        {/* The sea surface is one prop. Leave it out to see the map without the water. */}
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, marginTop: 10, paddingTop: 8, borderTop: "1px solid #ffffff1f", cursor: "pointer" }}>
          <input type="checkbox" checked={sea} onChange={(e) => setSea(e.target.checked)} /> Sea surface
        </label>
      </div>
      <div style={CREDIT}>
        Bathymetry: <a href="https://www.ncei.noaa.gov/maps/grid-extract/" target="_blank" rel="noopener" style={{ color: "inherit" }}>NOAA NCEI</a> (multibeam: CSUMB, MBARI, USGS) · Imagery:{" "}
        <a href="https://s2maps.eu" target="_blank" rel="noopener" style={{ color: "inherit" }}>Sentinel-2 cloudless 2016 by EOX</a> (modified Copernicus Sentinel data 2016 &amp; 2017)
      </div>
    </div>
  );
}
