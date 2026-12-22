/**
 * Pick a basemap: the React version of pick-a-basemap.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, useBasemapPicker } from "@nika-js/onlymap/react";

const PANEL: CSSProperties = {
  background: "#fff", padding: "10px 14px", borderRadius: 8, boxShadow: "0 2px 10px rgba(0,0,0,.15)",
  font: "13px system-ui, sans-serif", maxWidth: 250,
};
const BUTTON: CSSProperties = {
  font: "inherit", marginTop: 8, padding: "5px 10px", borderRadius: 7, cursor: "pointer", border: "1px solid #cbd5e1", background: "#f8fafc",
};

/** A button of your own. useBasemapPicker() gives { open, close, toggle, isOpen, basemap, setBasemap, options }. */
function ChangeBasemapButton() {
  const picker = useBasemapPicker();
  return (
    <button style={BUTTON} aria-expanded={picker.isOpen} onClick={picker.toggle}>
      Change the basemap…
    </button>
  );
}

export default function PickABasemap() {
  const [basemap, setBasemap] = useState("positron");

  return (
    <OmMap
      center={[-122.42, 37.77]}
      zoom={12}
      basemap={basemap}
      onBasemapChange={(next) => setBasemap(next ?? "positron")}
      style={{ height: "100vh" }}
    >
      <OmLayer id="regions" type="GeoJsonLayer" data="/dev/data/regions.geojson" label="SF neighborhoods" color="#3388ff"
        filled stroked pickable getLineColor={[20, 20, 20]} lineWidthMinPixels={2} />

      {/* The picker: a picture of the basemap in use that opens a gallery. In a top corner its popover opens downward; in a bottom corner, upward. */}
      <OmWidget type="basemap-switcher" position="top-right" onBasemapChange={setBasemap}
        options={["positron", "liberty", "bright", "dark-matter", "voyager", "osm", "satellite"]} />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget type="scale-bar" position="bottom-left" />

      <OmWidget position="top-left">
        <div style={PANEL}>
          <strong>Pick a basemap</strong>
          <br />
          Press the picture in the corner, or:
          <br />
          <ChangeBasemapButton />
        </div>
      </OmWidget>
    </OmMap>
  );
}
