/**
 * Live European airspace — the React version of live-european-airspace.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmStory, OmStoryPlayer, useOmMap, type Selection, type StoryDescriptor } from "@nika-js/onlymap/react";

// The only field of an aircraft row that this file reads directly.
type Aircraft = { on_ground?: boolean };

// Dark colours for the built-in widgets.
const THEME = {
  "--om-widget-bg": "#0a0e17", "--om-widget-fg": "#eef3fb", "--om-widget-muted": "#7d879b", "--om-widget-border": "#1e2635",
  "--om-widget-hover-bg": "#141b27", "--om-widget-accent": "#38bdf8",
} as CSSProperties;
// Styles for the traffic panel.
const HUD: CSSProperties = {
  width: 244, boxSizing: "border-box", background: "rgba(10,14,23,.92)", border: "1px solid #1e2635", borderRadius: 10, padding: "12px 15px",
  color: "#eef3fb", font: "12px/1.5 system-ui, sans-serif", boxShadow: "0 10px 34px rgba(0,0,0,.6)", backdropFilter: "blur(10px)",
};
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 14, margin: "4px 0", color: "#7d879b" };
const VALUE: CSSProperties = { color: "#eef3fb", fontVariantNumeric: "tabular-nums" };
const KBD: CSSProperties = { padding: "1px 4px", border: "1px solid #2b3547", borderRadius: 3, background: "#141b27", color: "#b9c4d6", font: "10px ui-monospace, Menlo, monospace" };

// The icon image has one plane. mask: true lets getColor give it a colour.
const ICONS = { plane: { x: 0, y: 0, width: 64, height: 64, mask: true, anchorX: 32, anchorY: 32 } };

// The tour moves only the camera. The layer does not change.
// When the map tilts, you see the altitude from the third number of getPosition.
const TOUR: StoryDescriptor = {
  id: "tour",
  interrupt: "pause",
  steps: [
    { action: "fly-to", center: [8.57, 50.04], zoom: 7.4, curve: true, duration: "2600ms" },
    { action: "fly-to", pitch: 62, bearing: -18, duration: "2600ms" },
    { action: "fly-to", zoom: 8.6, bearing: 24, duration: "3000ms" },
    { action: "fly-to", center: [8.5, 50], zoom: 5.2, pitch: 0, bearing: 0, curve: true, duration: "2600ms" },
  ],
};

/** The traffic panel. It renders again after each socket flush, so the counts stay current. stats() reads the same rows that the layer draws. */
function TrafficPanel() {
  const ctx = useOmMap(["data:flights", "layers"]);
  const alt = ctx.stats("flights", "altitude");
  const spd = ctx.stats("flights", "speed");
  // The number of aircraft in the air. ctx.data() is async, so the count goes into state.
  const [airborne, setAirborne] = useState<number | null>(null);
  useEffect(() => {
    let current = true;
    void ctx.data("flights").then((rows) => current && setAirborne((rows as Aircraft[]).filter((r) => !r.on_ground).length));
    return () => void (current = false);
  }, [ctx]);
  const has = alt.count > 0;

  return (
    <section style={HUD} aria-live="polite">
      <h3 style={{ margin: "0 0 2px", font: "650 14px system-ui, sans-serif", color: "#38bdf8" }}>Live air traffic</h3>
      <div style={{ color: "#7d879b", fontSize: 10.5, letterSpacing: ".06em", textTransform: "uppercase", marginBottom: 9 }}>Central Europe</div>
      <div style={ROW}><span>Aircraft shown</span><b style={VALUE}>{has ? alt.count.toLocaleString() : "—"}</b></div>
      <div style={ROW}><span>Airborne</span><b style={VALUE}>{has && airborne !== null ? airborne.toLocaleString() : "—"}</b></div>
      <div style={ROW}><span>Highest</span><b style={VALUE}>{has ? `${alt.max.toLocaleString()} ft` : "—"}</b></div>
      <div style={ROW}><span>Fastest</span><b style={VALUE}>{has ? `${Math.round(spd.max).toLocaleString()} kt` : "—"}</b></div>
      {/* The built-in legend reads getFillColor. This layer uses getColor, so the legend would show one flat colour.
          This panel draws the colour key instead. Use the same four colours, in the same order, as the layer's scale(). */}
      <div style={{ height: 8, borderRadius: 4, margin: "11px 0 4px", background: "linear-gradient(90deg, #1d4ed8, #22d3ee, #fde68a, #ffffff)" }} />
      <div style={{ display: "flex", justifyContent: "space-between", color: "#7d879b", fontSize: 10, fontVariantNumeric: "tabular-nums" }}>
        <span>ground</span><span>15k</span><span>30k</span><span>40k ft</span>
      </div>
      <div style={{ marginTop: 10, paddingTop: 9, borderTop: "1px solid #1e2635", color: "#7d879b", fontSize: 11 }}>
        To tilt and rotate, drag with the right mouse button. You can also hold <kbd style={KBD}>Ctrl</kbd> and drag. Press ▶ to start the tour.
      </div>
    </section>
  );
}

export default function LiveEuropeanAirspace() {
  // The altitude range from the slider, and the aircraft under the pointer.
  const [altitude, setAltitude] = useState<[number, number]>([0, 45000]);
  const [hover, setHover] = useState<Selection | null>(null);

  return (
    <OmMap center={[8.5, 50]} zoom={5.2} basemap="dark-matter" mapId="7c1f9a04-6d2e-4b83-9f51-2ea8c0d7b419" style={{ height: "100vh", colorScheme: "dark", ...THEME }}>
      {/* A wss: URL opens a stream instead of a fetch.
          streamKey="hex" updates each aircraft in place by its ICAO address, so 876 aircraft stay 876 rows.
          flush="250ms" collects a burst of messages into one render.
          transitions move the position and colour smoothly between the updates, which come every 2 s.
          The THIRD number in getPosition is the altitude, made larger. You see it only when the map tilts. */}
      <OmLayer id="flights" type="IconLayer" data="wss://om-examples.nika.eco/flights" streamKey="hex" flush="250ms"
        label="Altitude (ft)" color="#38bdf8" iconAtlas="/dev/data/aircraft.svg" iconMapping={ICONS} getIcon="'plane'"
        getPosition="[$lon, $lat, $altitude * 3]" getAngle="-$track" getSize={20} sizeUnits="pixels"
        getColor="scale($altitude, sequential, ['#1d4ed8', '#22d3ee', '#fde68a', '#ffffff'], domain=[0, 40000])"
        transitions={{ getPosition: 2000, getColor: 2000 }}
        filterField="altitude" filterRange={altitude} billboard pickable onHover={setHover} />

      {/* The slider uses the same field as the layer's filter. Drag it above 30,000 to show only aircraft at cruise height. */}
      <OmWidget type="filter" layer="flights" field="altitude" title="Altitude (ft)" watch="layers data:flights" position="top-right"
        style={{ marginTop: 150 }} onFilterChange={(_, { range }) => range && setAltitude(range)} />

      {/* The traffic panel. */}
      <OmWidget position="top-left">
        <TrafficPanel />
      </OmWidget>

      {/* The camera tour and its play button. */}
      <OmStory story={TOUR} />
      <OmStoryPlayer story="tour" position="bottom-left" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget type="attribution" text="Live ADS-B © airplanes.live contributors · the aircraft broadcast their own positions" position="bottom-start" />

      {/* The tooltip for a hovered aircraft: its call sign, registration and type. */}
      <OmOverlay anchorFrom="selection" selectionType="hover" layer="flights" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          if (!o) return null;
          return (
            <div style={{ padding: "9px 12px", borderRadius: 8, background: "#0a0e17", color: "#eef3fb", border: "1px solid #1e2635", boxShadow: "0 4px 16px rgba(0,0,0,.6)", font: "12px/1.5 system-ui, sans-serif", minWidth: 170 }}>
              <b style={{ color: "#38bdf8" }}>{String(o.callsign ?? "")}</b> · {String(o.registration ?? "")}
              <br />
              {String(o.model ?? "")}
              <br />
              <span style={{ color: "#7d879b" }}>{String(o.altitude)} ft · {String(o.speed)} kt · {String(o.track)}°</span>
            </div>
          );
        }}
      </OmOverlay>
    </OmMap>
  );
}
