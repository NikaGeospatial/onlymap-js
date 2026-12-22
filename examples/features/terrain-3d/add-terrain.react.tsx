/**
 * Add terrain — the React version of add-terrain.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmOverlay, OmWidget, useOmHistory, type Selection } from "@nika-js/onlymap/react";
import type { TerrainSpec } from "@nika-js/onlymap";

const MEADOWS = {"type":"FeatureCollection","features":[{"type":"Feature","properties":{"name":"El Capitan Meadow"},"geometry":{"type":"Polygon","coordinates":[[[-119.605,37.722],[-119.59,37.72],[-119.588,37.727],[-119.603,37.729],[-119.605,37.722]]]}},{"type":"Feature","properties":{"name":"Ahwahnee Meadow"},"geometry":{"type":"Polygon","coordinates":[[[-119.578,37.742],[-119.566,37.74],[-119.564,37.747],[-119.576,37.749],[-119.578,37.742]]]}}]};
const TRAILHEADS = [{"name":"Yosemite Falls","lon":-119.596,"lat":37.7455},{"name":"Mirror Lake","lon":-119.549,"lat":37.7405},{"name":"Glacier Point","lon":-119.573,"lat":37.728}];

const CHOICES: [string, TerrainSpec | null][] = [
  ["Terrarium DEM", { source: "terrarium" }],
  ["Exaggerated 2.5×", { source: "terrarium", exaggeration: 2.5 }],
  ["Off (flat)", null],
];

/** The terrain buttons. Each click is one undo step, like the set-terrain action on the HTML page. */
function TerrainPicker({ terrain, setTerrain }: { terrain: TerrainSpec | null; setTerrain: (t: TerrainSpec | null) => void }) {
  const history = useOmHistory();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, background: "#fff", padding: 8, borderRadius: 6, font: "12px system-ui" }}>
      <b>Terrain</b>
      {CHOICES.map(([label, next]) => (
        <button key={label} onClick={() => {
          const before = terrain;
          setTerrain(next);
          history.record({ undo: () => setTerrain(before), redo: () => setTerrain(next) });
        }}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function AddTerrain() {
  const [terrain, setTerrain] = useState<TerrainSpec | null>({ source: "terrarium", exaggeration: 1.3 });
  const [hover, setHover] = useState<Selection | null>(null);
  return (
    <OmMap center={[-119.57, 37.73]} zoom={11} pitch={60} bearing={-25} terrain={terrain} style={{ height: "100vh" }}>
      <OmLayer id="meadows" type="GeoJsonLayer" label="Valley meadows" color="#2e8b57" data={MEADOWS} filled stroked
        getFillColor="'#2e8b5788'" getLineColor="'#1d5c39'" lineWidthMinPixels={2} pickable onHover={setHover} />
      <OmLayer id="camps" type="ScatterplotLayer" label="Trailheads" color="#c0392b" data={TRAILHEADS} getPosition="[$lon, $lat]"
        radius={6} radiusUnits="pixels" stroked getLineColor="'#ffffff'" pickable onHover={setHover} />
      <OmWidget position="top-right">
        <TerrainPicker terrain={terrain} setTerrain={setTerrain} />
      </OmWidget>
      <OmWidget type="legend" position="bottom-right" />
      <OmOverlay anchorFrom="selection" selectionType="hover" interactive={false} visible={hover !== null}>
        {(sel) => sel?.object ? (
          <div style={{ background: "#222", color: "#fff", padding: "4px 8px", borderRadius: 4, font: "12px system-ui, sans-serif" }}>
            <b>{String((sel.object as { name?: unknown }).name)}</b>
          </div>
        ) : null}
      </OmOverlay>
    </OmMap>
  );
}
