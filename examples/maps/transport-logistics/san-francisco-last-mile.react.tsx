/**
 * San Francisco last mile — the React version of san-francisco-last-mile.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, useOmMap, useOmHistory, type Selection } from "@nika-js/onlymap/react";
import { configureData } from "@nika-js/onlymap";

// The fleet endpoint refuses requests without a bearer token (HTTP 401).
// Set the token in a header once, at startup. Never put credentials in the markup.
configureData({ headers: { Authorization: "Bearer demo-fleet-token" } });

// The vehicle marker in the icon image.
const ICONS = { vehicle: { x: 0, y: 0, width: 64, height: 64, mask: true, anchorX: 32, anchorY: 32 } };
// Styles for the tooltips and the rows of the fleet panel.
const TIP: CSSProperties = { background: "#222", color: "#fff", padding: "4px 8px", borderRadius: 4, font: "12px system-ui, sans-serif", whiteSpace: "nowrap" };
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 18, margin: "3px 0" };

/** The fleet totals. They update after each poll. */
function FleetPanel() {
  const { stats } = useOmMap(["data:drivers"]);
  const s = stats("drivers", "speed");
  return (
    <div style={{ background: "#fff", padding: "10px 14px", borderRadius: 8, font: "12px system-ui", boxShadow: "0 2px 8px rgba(0,0,0,.15)" }}>
      <strong>Fleet</strong>
      <div style={ROW}><span>Drivers</span><b>{s.count ? s.count : "—"}</b></div>
      <div style={ROW}><span>Average speed</span><b>{s.count ? `${s.mean.toFixed(0)} km/h` : "—"}</b></div>
      <div style={ROW}><span>Fastest</span><b>{s.count ? `${s.max.toFixed(0)} km/h` : "—"}</b></div>
    </div>
  );
}

/** The two layers. A click on a vehicle highlights the vehicle AND its delivery round. */
function Fleet() {
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [hover, setHover] = useState<Selection | null>(null);
  const history = useOmHistory();
  // Each click is one step that you can undo (Cmd/Ctrl-Z), as on the HTML page.
  // The selection stays until you click another vehicle.
  const select = (sel: Selection) => {
    const id = (sel.object as { id?: string | number } | null)?.id;
    const next = id == null ? undefined : String(id);
    const before = selected;
    setSelected(next);
    history.record({ undo: () => setSelected(before), redo: () => setSelected(next) });
  };

  return (
    <>
      {/* The rounds come FIRST. Layers draw in order, so these lines would otherwise cover the vehicles.
          The lines are light and thin, because the vehicles are the subject.
          The rounds load ONCE, from the same service as the positions. */}
      <OmLayer id="rounds" type="PathLayer" data="/__rounds.json" label="Delivery rounds" color="#60a5fa"
        getPath="$path" getColor={[96, 165, 250, 130]} getWidth={2} widthUnits="pixels" widthMinPixels={1.2} capRounded jointRounded pickable
        highlightedId={selected} onHover={setHover} />
      {/* refresh="1s" loads the vehicle positions again every second. Each poll REPLACES the rows. */}
      <OmLayer id="drivers" type="IconLayer" data="/__fleet.json" refresh="1s" label="Vehicles (polled every second)" color="#1e3a8a"
        iconAtlas="/dev/data/vehicle.svg" iconMapping={ICONS} getIcon="'vehicle'" getPosition="[$lon, $lat]" getAngle="-$heading"
        getColor="scale($speed, sequential, ['#1e3a8a', '#0b1220'], domain=[0, 60])" getSize={20} pickable
        highlightedId={selected} onClick={select} onHover={setHover} />

      {/* The tooltip for a hovered vehicle or round. The round details come from the GeoJSON, not from the live feed. */}
      <OmOverlay anchorFrom="selection" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          if (!o) return null;
          return sel?.layerId === "rounds" ? (
            <div style={TIP}><b>{String(o.driver)}</b>'s round — {String(o.km)} km, about {String(o.minutes)} min</div>
          ) : (
            <div style={TIP}><b>{String(o.name)}</b> ({String(o.id)}) — {String(o.speed)} km/h</div>
          );
        }}
      </OmOverlay>
    </>
  );
}

export default function SanFranciscoLastMile() {
  return (
    <OmMap center={[-122.41, 37.765]} zoom={13} basemap="liberty" style={{ height: "100vh" }}>
      {/* The layers, the legend and the fleet panel. */}
      <Fleet />
      <OmWidget type="legend" title="Layers" position="top-right" />
      <OmWidget position="top-left">
        <FleetPanel />
      </OmWidget>
    </OmMap>
  );
}
