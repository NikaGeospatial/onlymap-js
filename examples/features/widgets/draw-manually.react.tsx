/**
 * Draw manually — the React version of draw-manually.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { OmMap, OmLayer, OmWidget, OmDraw, OmDrawToolbar, OmSession } from "@nika-js/onlymap/react";

export default function DrawManually() {
  return (
    <div>
      <OmMap center={[-122.431, 37.773]} zoom={12.5} basemap="maplibre" snap="vertex edge midpoint" doubleClickZoom={false} style={{ height: "100vh" }}>
        {/* This layer shows the drawn features. `data="draw:sketch"` connects this ordinary layer to the in-memory sketch
            that the toolbar draws into. It draws Points, LineStrings and Polygons like any GeoJSON layer, and you can pick them. */}
        <OmLayer id="sketch" type="GeoJsonLayer" data="draw:sketch" label="Sketch"
          getFillColor={[80, 140, 255, 90]} getLineColor={[40, 90, 220]} pointRadiusMinPixels={6} lineWidthMinPixels={3}
          stroked filled pickable />

        {/* The sketch named "sketch". The layer above draws it, so the library draws no layer of its own (show={false}). */}
        <OmDraw target="sketch" show={false} />
        {/* The drawing toolbar. Select a tool, then click to place. A double-click or Enter finishes a line or polygon. Esc cancels.
            Click the tool again to stop. Edit selects a drawn shape to reshape, move or delete. With the session below, Save stores the session, and Export writes the sketch as a
            .geojson file. If the browser has a save dialog, Export uses it; otherwise it downloads the file (save="both"). */}
        <OmDrawToolbar target="sketch" position="top-left" modes={["point", "line", "polygon", "edit"]} save="both" />

        {/* The session, kept in this browser. Close the tab and come back: the sketch is still there. */}
        <OmSession storage="browser" />

        <OmWidget type="attribution" position="bottom-right" text="OnlyMapJS · draw demo" />
      </OmMap>

      <p style={{ font: "13px/1.5 system-ui, sans-serif", color: "#444", maxWidth: "60ch", margin: "12px 14px" }}>
        Select <strong>Point</strong>, <strong>Line</strong> or <strong>Polygon</strong>. Then click on the map to place vertices. Draw one shape, then start another near its corner, edge or midpoint to snap to it. After placing two points, move the pointer to see the corner angle. Type an angle and press Enter to lock it. Scroll over the angle to adjust it by 1°, or hold Shift for 0.1°. To finish a line or polygon,
        double-click or press <kbd>Enter</kbd>. <kbd>Esc</kbd> cancels the shape that you are drawing. Select <strong>Edit</strong> and click a shape to change it: drag a round handle to move a corner, or the square one to move the whole shape. <kbd>Delete</kbd> removes it, and <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undoes any step. <strong>Save</strong> keeps the sketch in this
        browser. <strong>Export</strong> writes the sketch to a <code>.geojson</code> file.
      </p>
    </div>
  );
}
