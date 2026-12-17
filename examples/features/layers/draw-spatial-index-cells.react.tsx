/**
 * Draw spatial-index cells — the React version of draw-spatial-index-cells.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmOverlay, OmWidget, type Selection } from "@nika-js/onlymap/react";

// All four indexes use one threshold scale. A colour has the same meaning on each grid.
const FILL = "scale($plants, threshold, ['#172554', '#1d4ed8', '#22d3ee', '#facc15', '#f97316'], domain=[5, 25, 90, 300])";
// Each layer reads a column of cell ids. An id contains its own level, so no layer needs a cell size.
const SCHEMES = [
  { id: "s2", type: "S2Layer", label: "S2 — level 4", idProp: { getS2Token: "$s2" } },
  { id: "geohash", type: "GeohashLayer", label: "Geohash — precision 2", idProp: { getGeohash: "$geohash" } },
  { id: "quadkey", type: "QuadkeyLayer", label: "Quadkey — zoom 5", idProp: { getQuadkey: "$quadkey" } },
  { id: "a5", type: "A5Layer", label: "A5 — resolution 3", idProp: { getPentagon: "$a5" } },
];

export default function DrawSpatialIndexCells() {
  // The index on the map. The radio buttons change it.
  const [shown, setShown] = useState("s2");
  // The cell under the pointer, for the tooltip.
  const [hover, setHover] = useState<Selection | null>(null);
  return (
    <OmMap center={[15, 30]} zoom={1.5} basemap="dark-matter" style={{ height: "100vh" }}>
      {/* One layer for each index. Only the selected index is visible. */}
      {SCHEMES.map((s) => (
        <OmLayer key={s.id} id={s.id} type={s.type} data={`/dev/data/plants-cells-${s.id}.arrow`} label={s.label} visible={shown === s.id}
          {...s.idProp} getFillColor={FILL} stroked getLineColor={[15, 23, 42, 160]} lineWidthMinPixels={0.6} opacity={0.85} pickable onHover={setHover} />
      ))}
      {/* The panel with the radio buttons that select an index. */}
      <OmWidget position="top-left">
        <div style={{ background: "rgba(17,19,27,.9)", color: "#e6e8ef", padding: "10px 14px", borderRadius: 8, fontSize: 13, maxWidth: 265, lineHeight: 1.45 }}>
          <b>One dataset, four grids.</b> Colour shows the number of power stations in each cell. Select a different index to see the same data in a different shape. Hover over a cell to see its count.
          <fieldset style={{ display: "grid", gap: 5, margin: "10px 0 0", padding: "10px 0 0", border: 0, borderTop: "1px solid #262a36" }}>
            {SCHEMES.map((s) => (
              <label key={s.id}>
                <input type="radio" name="scheme" value={s.id} checked={shown === s.id} onChange={() => setShown(s.id)} /> {s.label}
              </label>
            ))}
          </fieldset>
        </div>
      </OmWidget>
      {/* The legend reads its classes from getFillColor. You write the colours and breaks only once. */}
      <OmWidget type="legend" title="Power stations per cell" position="top-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget type="attribution" text="Power stations © World Resources Institute, Global Power Plant Database v1.3, CC BY 4.0" position="bottom-start" />
      {/* The tooltip for the cell under the pointer. */}
      <OmOverlay anchorFrom="selection" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          return o ? (
            <div style={{ padding: "7px 10px", borderRadius: 7, background: "#11131b", color: "#f3f4f8", border: "1px solid #262a36", boxShadow: "0 3px 12px rgba(0,0,0,.55)", font: "12px/1.45 system-ui, sans-serif" }}>
              <b>{String(o.plants)} power stations</b>
              <br />
              <span style={{ color: "#8b90a3" }}>{String(o.gigawatts)} GW installed</span>
            </div>
          ) : null;
        }}
      </OmOverlay>
    </OmMap>
  );
}
