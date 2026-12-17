/**
 * Compose an atlas plate: the React version of compose-an-atlas-plate.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, type OmMapHandle } from "@nika-js/onlymap/react";
import type { TransformSpec } from "@nika-js/onlymap";
import { OmCartograph, OmFrame, OmText, OmLegend, OmGraticule, OmShape, OmScalebar, OmNorth, type OmCartographHandle, type OmFrameElement } from "@nika-js/onlymap/react/cartograph";

const RIVERS = [
  { name: "Mississippi River", path: [[-95.2, 46.6], [-93.9, 44.9], [-91.2, 43.5], [-90.2, 38.9], [-89.4, 36.6], [-90.9, 32.3], [-91.2, 30.1]] },
  { name: "Missouri River", path: [[-111.5, 45.9], [-107.0, 47.6], [-101.4, 47.1], [-96.4, 42.5], [-94.6, 39.1], [-90.2, 38.8]] },
  { name: "Rio Grande", path: [[-106.6, 35.1], [-106.5, 31.8], [-104.7, 29.4], [-101.4, 29.8], [-99.1, 26.4], [-97.4, 25.9]] },
  { name: "Colorado River", path: [[-106.0, 40.5], [-109.5, 38.5], [-111.5, 36.9], [-114.0, 35.1], [-114.6, 32.7]] },
  { name: "Ohio River", path: [[-80.0, 40.4], [-82.5, 38.7], [-86.1, 37.9], [-88.6, 37.1], [-89.1, 36.9]] },
];
const RANGES = [
  { name: "ROCKY MOUNTAINS", path: [[-113.8, 48.2], [-111.5, 44.5], [-109.6, 40.8], [-107.2, 37.6], [-106.4, 35.4]] },
  { name: "APPALACHIAN MOUNTAINS", path: [[-78.0, 43.4], [-79.4, 40.4], [-81.9, 37.2], [-84.2, 34.9], [-85.6, 33.4]] },
  { name: "SIERRA NEVADA", path: [[-120.8, 40.2], [-119.9, 38.3], [-118.4, 36.6]] },
];

// Geometry transforms. Each list holds the <om-transform> steps of one layer, in order.
// Millimetre lengths use the map's referenceScale.
// VIGNETTE: five coast bands from ONE signed distance field, fading outward.
// LAND: simplify to the page's resolution, then smooth (Chaikin) so the coast is not a chain of straight segments.
const VIGNETTE: TransformSpec[] = [
  { type: "simplify", params: { tolerance: "0.25mm" } },
  { type: "buffer", params: { distance: "0.9mm", repeat: "5", fade: "" } },
];
const LAND: TransformSpec[] = [
  { type: "simplify", params: { tolerance: "0.18mm" } },
  { type: "smooth", params: { iterations: "2" } },
];
// Contour lines traced from the DEM (marching squares over a real elevation grid).
// The bounds are fixed here because a transform runs once, when the data loads. The camera changes on every pan.
const CONTOURS: TransformSpec[] = [{ type: "contour", params: { src: "terrarium", zoom: "10", bounds: "[-105.95,39.42,-105.38,39.82]", interval: "100m" } }];

const SERIF = "ui-serif, Georgia, serif";
const FILL: CSSProperties = { position: "absolute", inset: 0 };
const TOOL: CSSProperties = { font: "inherit", padding: "7px 14px", border: "1px solid #4b443c", borderRadius: 7, background: "#3a342d", color: "#f0eade", cursor: "pointer" };
const PRIMARY: CSSProperties = { ...TOOL, background: "#8c3b2f", borderColor: "#8c3b2f", color: "#fff" };

function download(blobOrText: Blob | string, name: string, type?: string) {
  const blob = typeof blobOrText === "string" ? new Blob([blobOrText], { type }) : blobOrText;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ComposeAnAtlasPlate() {
  const sheet = useRef<OmCartographHandle>(null);
  const main = useRef<OmFrameElement>(null);
  const plate = useRef<OmMapHandle>(null);
  const [status, setStatus] = useState("");

  // Export the plate as SVG: vector lines for geometry layers, and real text for labels.
  const exportSvg = async () => {
    setStatus("Making the SVG…");
    const notices: { message: string }[] = [];
    const svg = (await plate.current!.snapshot({ format: "svg", onNotice: (n) => notices.push(n) })) as string;
    download(svg, "atlas-plate.svg", "image/svg+xml");
    const shapes = (svg.match(/<(path|circle|text)\b/g) || []).length;
    setStatus(`${shapes} editable shapes${notices.length ? ` · ${notices[0].message}` : " · no raster band"}`);
  };
  const freeze = async () => {
    setStatus("Freezing…");
    const ok = await main.current!.freeze({ format: "svg" });
    setStatus(ok ? "Frozen. The frame is now inline vector art, placed by its corners." : "The frame is not ready to freeze yet.");
  };
  const exportPng = async () => {
    setStatus("Rendering at 300 dpi…");
    const { blob, widthPx, heightPx } = await sheet.current!.export({ dpi: 300 });
    download(blob, "atlas-plate.png");
    setStatus(`${widthPx} × ${heightPx} px`);
  };

  return (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", background: "#2b2722", padding: 20, font: "13px/1.55 ui-sans-serif, system-ui, sans-serif", color: "#e8e2d6" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "0 auto 16px", flexWrap: "wrap", maxWidth: "420mm" }}>
        <button style={PRIMARY} onClick={() => void exportSvg()}>Export SVG (vector)</button>
        <button style={TOOL} onClick={() => void freeze()}>Freeze the frame as vector</button>
        <button style={TOOL} onClick={() => void exportPng()}>Export PNG (300 dpi)</button>
        <button style={TOOL} onClick={() => void sheet.current?.print()}>Print / PDF</button>
        <span style={{ color: "#a89f90" }}>Albers Equal Area · relief warped into the plane · coast bands from one distance field</span>
        <span style={{ color: "#d8c9a8", fontVariantNumeric: "tabular-nums" }}>{status}</span>
      </div>

      <OmCartograph ref={sheet} cartographId="cg-atlas" size="A3" orientation="landscape" theme="minimal" title="The Contiguous United States"
        attribution="Relief: Terrarium DEM · Outlines: Natural Earth" dpi={300} colorProfile="sRGB"
        style={{ boxShadow: "0 10px 50px rgba(0,0,0,.5)", margin: "0 auto" }}>
        <OmText id="title" kind="title" x={18} y={12} w={240} h={14}>{"{{title}}"}</OmText>
        <OmText id="sub" x={18} y={26} w={240} h={7} fontSize={9}>{"Albers Equal Area · {{frame.main.crs}} · scale 1:{{frame.main.scale}} at A3"}</OmText>

        {/* The main plate. `crs` draws the whole map in the Albers plane: parallels curve and areas stay true.
            The millimetre lengths in the transforms use `referenceScale`. */}
        <OmFrame ref={main} id="main" x={18} y={38} w={270} h={200} center={[-96.8, 38.6]} zoom={3.78}>
          <OmMap ref={plate} crs="EPSG:5070" referenceScale="1:6500000" basemap="none" style={{ ...FILL, background: "#c9d8dd" }}>
            {/* RELIEF FIRST. Each DEM tile is shaded in its own grid, then warped into the plane.
                sunDatum="sheet" keeps the light from one direction across the plate.
                Geographic north turns 34° from one edge of a CONUS sheet to the other. */}
            <OmLayer id="relief" type="HillshadeLayer" label="Shaded relief" color="#9b968d" src="terrarium"
              sunAzimuth="315 20 135" sunWeight="0.6 0.25 0.15" sunElevation={38} sunDatum="sheet" zFactor={2.1}
              opacity={1} maxZoom={9} zoomOffset={-1} />
            {/* THE COASTAL VIGNETTE. Each band is a different threshold of the same field, so five bands cost the same as one. */}
            <OmLayer id="vignette" type="GeoJsonLayer" label="Coastal vignette" color="#7d9bad" data="/dev/data/world-countries.geojson"
              filled stroked={false} getFillColor="[125,155,173, $_bandOpacity * 165]" transforms={VIGNETTE} />
            {/* The land wash. It is OVER the relief and translucent, so the terrain shows through as a warm tint. */}
            <OmLayer id="land" type="GeoJsonLayer" label="Land" color="#e6d9bd" data="/dev/data/world-countries.geojson"
              filled stroked getFillColor={[226, 206, 166, 88]} getLineColor={[64, 54, 42, 225]} lineWidthMinPixels={0.75} transforms={LAND} />
            {/* CURVED TEXT. Each letter turns to follow the line. The SVG export writes one editable <textPath> per name. */}
            <OmLayer id="river-names" type="TextOnPathLayer" label="Rivers" data={RIVERS} getPath="$path" getText="$name" getSize={10}
              getColor={[52, 84, 112]} fontFamily={SERIF} fontWeight={600} letterSpacing={1.4} offset={5} />
            <OmLayer id="range-names" type="TextOnPathLayer" label="Ranges" data={RANGES} getPath="$path" getText="$name" getSize={12}
              getColor={[92, 66, 44]} fontFamily={SERIF} fontWeight={600} letterSpacing={5} offset={0} />
            <OmLayer id="cities" type="ScatterplotLayer" label="Major cities" color="#8c3b2f" data="/dev/data/us-cities.json"
              getPosition="[$lon,$lat]" getRadius={3.2} radiusUnits="pixels" getFillColor={[140, 59, 47]} stroked
              getLineColor={[244, 239, 228]} lineWidthMinPixels={1} />
            <OmLayer id="city-labels" type="TextLayer" label="City names" color="#1d1a15" data="/dev/data/us-cities.json"
              getPosition="[$lon,$lat]" getText="$name" getSize={11} getColor={[29, 26, 21]} getPixelOffset={[0, -11]} fontFamily={SERIF} />
          </OmMap>
        </OmFrame>
        <OmGraticule id="grid" for="main" x={18} y={38} w={270} h={200} interval={5} kind="solid" labels="outside" format="decimal" />

        {/* DETAIL INSET: contours traced from the DEM. overviewOf draws the inset's outline on the main plate. */}
        <OmFrame id="detail" x={296} y={38} w={82} h={70} center={[-105.68, 39.62]} zoom={9.1} overviewOf="main" overviewStroke="#8c3b2f">
          <OmMap basemap="none" style={{ ...FILL, background: "#efe8da" }}>
            <OmLayer id="detail-relief" type="HillshadeLayer" label="Relief" src="terrarium" sunAzimuth="315" sunElevation={45}
              zFactor={1.1} opacity={0.85} maxZoom={12} />
            <OmLayer id="contours" type="GeoJsonLayer" label="Contours (100 m)" color="#5c4a34"
              getLineColor="[92,74,52, $index ? 210 : 120]" getLineWidth="$index ? 1.6 : 0.8" lineWidthUnits="pixels" transforms={CONTOURS} />
          </OmMap>
        </OmFrame>
        <OmText id="detail-cap" x={296} y={109} w={82} h={9} fontSize={7}>Front Range detail. Contours every 100 m, traced from the DEM. Index lines every 500 m.</OmText>

        <OmLegend id="legend" for="main" x={296} y={122} w={82} h={54} title="Legend" />
        <OmText id="method" x={296} y={180} w={82} h={40} fontSize={7}>
          River and range names follow their lines. On screen, each letter is a separate text instance. In the SVG export, each name is one
          editable &lt;textPath&gt;. The relief is shaded in each tile's own grid, then warped into the Albers plane, so no resampling affects
          the slope. The coastal vignette is five thresholds of one signed distance field. Measured error: 0.042 mm at 300 dpi. The bands
          cannot cross themselves.
        </OmText>

        <OmShape id="keyline" kind="rect" x={18} y={38} w={270} h={200} fill="none" stroke="#1d1a15" strokeWidth={0.4} />
        <OmScalebar id="bar" for="main" x={18} y={244} w={90} h={11} kind="double" units="metric" segments={4} />
        <OmNorth id="north" for="main" x={262} y={242} w={18} h={20} kind="rose" />
        <OmText id="credit" kind="attribution" x={120} y={250} w={170} h={6} fontSize={7}>{"{{attribution}} · composed with @nika-js/onlymap"}</OmText>
      </OmCartograph>
    </div>
  );
}
