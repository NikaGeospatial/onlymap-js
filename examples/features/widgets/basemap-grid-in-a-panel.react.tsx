/**
 * Basemap grid in a panel: the React version of basemap-grid-in-a-panel.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmWidget, OmBasemapGallery, type OmMapHandle } from "@nika-js/onlymap/react";

// A narrow screen puts the settings above the map instead of beside it.
const CSS = `
  .bgp-layout { display: flex; height: 100vh; }
  .bgp-aside { width: 300px; box-sizing: border-box; padding: 16px; background: #f1f5f9; overflow: auto; flex: none; font: 13px system-ui, sans-serif; color: #475569; }
  .bgp-map { flex: 1; min-width: 0; height: 100%; }
  @media (max-width: 700px) {
    .bgp-layout { flex-direction: column; }
    .bgp-aside { width: auto; max-height: 45vh; }
    .bgp-map { min-height: 0; width: 100%; }
  }
`;

export default function BasemapGridInAPanel() {
  const [basemap, setBasemap] = useState("positron");
  // The panel is outside <OmMap>, so it is given the map's controller (null until the map has mounted).
  const [map, setMap] = useState<OmMapHandle | null>(null);

  return (
    <div className="bgp-layout">
      <style>{CSS}</style>
      <aside className="bgp-aside">
        <h1 style={{ margin: "0 0 4px", fontSize: 16, color: "#0f172a" }}>Map settings</h1>
        <p style={{ margin: "0 0 14px" }}>The grid below is the basemap picker, placed in your own panel instead of a corner of the map.</p>
        <OmBasemapGallery controller={map} title="Map style" options={["positron", "liberty", "bright", "dark-matter", "voyager", "osm", "satellite"]} />
      </aside>

      <OmMap
        ref={setMap}
        center={[-122.42, 37.77]}
        zoom={12}
        basemap={basemap}
        onBasemapChange={(next) => setBasemap(next ?? "positron")}
        className="bgp-map"
      >
        <OmLayer id="regions" type="GeoJsonLayer" data="/dev/data/regions.geojson" label="SF neighborhoods" color="#3388ff"
          filled stroked pickable getLineColor={[20, 20, 20]} lineWidthMinPixels={2} />
        <OmWidget type="zoom-controls" position="bottom-right" />
        <OmWidget type="scale-bar" position="bottom-left" />
      </OmMap>
    </div>
  );
}
