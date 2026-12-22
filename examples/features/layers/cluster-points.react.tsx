/**
 * Cluster points — the React version of cluster-points.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmOverlay, OmWidget, type Selection } from "@nika-js/onlymap/react";

/** The colour for each fuel, as an expression on the given field. */
const FUEL = (field: string) => `${field} == 'Hydro' ? '#0ea5e9' : ${field} == 'Solar' ? '#f59e0b' : ${field} == 'Wind' ? '#10b981' : ${field} == 'Nuclear' ? '#8b5cf6' : '#64748b'`;
/** The two markers in the icon image: a pin and a star. */
const ICONS = {
  pin: { x: 0, y: 0, width: 128, height: 128, anchorX: 64, anchorY: 118, mask: true },
  star: { x: 128, y: 0, width: 128, height: 128, anchorX: 64, anchorY: 106, mask: true },
};
/** The style of the "What this page shows" panel. */
const ABOUT: CSSProperties = { background: "#fff", color: "#1f2937", padding: "10px 12px", borderRadius: 8, maxWidth: "34ch", font: "12px/1.45 system-ui, sans-serif", boxShadow: "0 2px 10px rgba(0,0,0,.2)" };

/** True when the pick is a cluster bubble, not a single plant. */
const isBubble = (sel: Selection | null) => Boolean((sel?.object as { cluster?: unknown } | undefined)?.cluster);
/** The map position of a pick. An overlay opens at this position. */
const at = (sel: Selection | null): [number, number] | undefined => (sel?.coordinate ? [sel.coordinate[0], sel.coordinate[1]] : undefined);

export default function ClusterPoints() {
  // Clustering is on at the start. The button turns it on and off.
  const [clustered, setClustered] = useState(true);
  // The last plant that the reader clicked, and the bubble under the pointer.
  const [clicked, setClicked] = useState<Selection | null>(null);
  const [hovered, setHovered] = useState<Selection | null>(null);

  return (
    <OmMap center={[10, 30]} zoom={2} basemap="positron" hoverPick="continuous" style={{ height: "100vh" }}>
      {/* Circles from z0 up to z12, merged into clusters. Each bubble gets the most common fuel and the total capacity of its plants. */}
      <OmLayer id="plants" type="ScatterplotLayer" data="/dev/data/global-power-plants.csv" label="Power plants" color="#2563eb"
        getPosition="[$lon, $lat]" getRadius="scale($capacity_mw, sqrt, [3, 14], domain=[0, 5000])" getFillColor={FUEL("$fuel")}
        radiusUnits="pixels" stroked getLineColor={[255, 255, 255]} lineWidthMinPixels={1} visibleZoomRange={[0, 12]}
        cluster={clustered} clusterRadius={50} clusterMaxZoom={11} clusterMinPoints={2} clusterProperties="sum:capacity_mw,mode:fuel"
        getClusterRadius="scale($count / $count_max, sqrt, [12, 36], domain=[0, 1])" getClusterFillColor={FUEL("$mode_fuel")}
        pickable
        onClick={(sel) => !isBubble(sel) && setClicked(sel)}
        onHover={(sel) => setHovered(sel && isBubble(sel) ? sel : null)} />
      {/* From z12, one icon for each plant, from the same file. */}
      <OmLayer id="plants-near" type="IconLayer" data="/dev/data/global-power-plants.csv" label="Power plants (z12+)" color="#2563eb"
        iconAtlas="/dev/data/map-pins.svg" iconMapping={ICONS} getPosition="[$lon, $lat]" getIcon="$fuel == 'Nuclear' ? 'star' : 'pin'"
        getColor={FUEL("$fuel")} getSize="scale($capacity_mw, sqrt, [22, 48], domain=[0, 5000])" sizeUnits="pixels"
        visibleZoomRange={[12, 24]} pickable onClick={setClicked} />

      <OmWidget type="legend" title="Fuel" position="top-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      {/* The button that turns clustering on and off. */}
      <OmWidget position="top-left">
        <button onClick={() => setClustered((c) => !c)}
          style={{ font: "600 13px system-ui, sans-serif", padding: "8px 12px", border: 0, borderRadius: 8, cursor: "pointer", boxShadow: "0 2px 10px rgba(0,0,0,.2)", ...(clustered ? { background: "#1d4ed8", color: "#fff" } : { background: "#fff", color: "#1f2937" }) }}>
          Clustering: {clustered ? "on" : "off"}
        </button>
      </OmWidget>
      <OmWidget position="top-left">
        <div style={ABOUT}>
          <h4 style={{ margin: "0 0 4px", fontSize: 12 }}>What this page shows</h4>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            <li><strong>Clustering on or off:</strong> <code>cluster</code> on the layer merges overlapping plants into bubbles with a count. Use the button above to turn it off and see all 21,000 points.</li>
            <li><strong>Totals per bubble:</strong> <code>clusterProperties="sum:capacity_mw,mode:fuel"</code> adds values to each bubble. Each bubble gets the colour of the fuel that most of its plants use.</li>
            <li><strong>Sizes that stay the same at every zoom:</strong> The largest bubble is always 36 px. The other bubbles scale by their share of the largest count (<code>$count / $count_max</code>).</li>
            <li><strong>Hover and click:</strong> Hover over a bubble to see a summary. Click a bubble to zoom in until it splits. Click a single plant to see its card.</li>
            <li><strong>Zoom bands:</strong> From z12, an icon layer shows the same file instead (<code>visibleZoomRange</code>).</li>
          </ul>
        </div>
      </OmWidget>

      {/* The card for a clicked plant. */}
      <OmOverlay anchor={at(clicked)} visible={clicked !== null}>
        {(() => {
          const o = clicked?.object as Record<string, unknown> | undefined;
          return o ? (
            <div style={{ background: "#fff", padding: "8px 12px", borderRadius: 8, boxShadow: "0 2px 10px rgba(0,0,0,.2)", fontSize: 13, whiteSpace: "nowrap" }}>
              <strong>{String(o.name)}</strong>
              <br />
              {String(o.capacity_mw)} MW <em style={{ color: "#64748b", fontStyle: "normal" }}>· {String(o.fuel)}</em>
            </div>
          ) : null;
        })()}
      </OmOverlay>
      {/* The summary for a hovered bubble. A click on a bubble zooms in until it splits. */}
      <OmOverlay anchor={at(hovered)} visible={hovered !== null} interactive={false}>
        {hovered ? (
          <div style={{ background: "#1f2937", color: "#fff", padding: "6px 10px", borderRadius: 6, font: "12px system-ui, sans-serif", whiteSpace: "nowrap" }}>
            <strong>{String((hovered.object as Record<string, unknown>).count)} plants</strong> · mostly {String((hovered.object as Record<string, unknown>).mode_fuel)} · click to expand
          </div>
        ) : null}
      </OmOverlay>
    </OmMap>
  );
}
