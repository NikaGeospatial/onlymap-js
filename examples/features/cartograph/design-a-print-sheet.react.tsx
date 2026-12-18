/**
 * Design a print sheet: the React version of design-a-print-sheet.html.
 * Install: npm install @nika-js/onlymap react react-dom
 */
import { useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer } from "@nika-js/onlymap/react";
import { OmCartograph, OmFrame, OmText, OmLegend, OmLegendRow, OmGraticule, OmShape, OmScalebar, OmNorth, OmImage, type OmCartographHandle } from "@nika-js/onlymap/react/cartograph";

const PARCELS = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { name: "Lot 12", zone: "Residential", area_m2: 4820 }, geometry: { type: "Polygon", coordinates: [[[103.804, 1.312], [103.8092, 1.312], [103.8092, 1.3168], [103.804, 1.3168], [103.804, 1.312]]] } },
    { type: "Feature", properties: { name: "Lot 13", zone: "Commercial", area_m2: 7310 }, geometry: { type: "Polygon", coordinates: [[[103.81, 1.3122], [103.8168, 1.3122], [103.8168, 1.3175], [103.81, 1.3175], [103.81, 1.3122]]] } },
    { type: "Feature", properties: { name: "Lot 14", zone: "Industrial", area_m2: 11240 }, geometry: { type: "Polygon", coordinates: [[[103.8046, 1.305], [103.8135, 1.305], [103.8135, 1.3108], [103.8046, 1.3108], [103.8046, 1.305]]] } },
    { type: "Feature", properties: { name: "Lot 15", zone: "Residential", area_m2: 3960 }, geometry: { type: "Polygon", coordinates: [[[103.8146, 1.3048], [103.8192, 1.3048], [103.8192, 1.3094], [103.8146, 1.3094], [103.8146, 1.3048]]] } },
  ],
};
const ROADS = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { ref: "A1" }, geometry: { type: "LineString", coordinates: [[103.802, 1.3115], [103.821, 1.3118]] } },
    { type: "Feature", properties: { ref: "B2" }, geometry: { type: "LineString", coordinates: [[103.8096, 1.303], [103.8099, 1.319]] } },
  ],
};
// A small georeferenced aerial image for the static frame. The frame places it by its corners.
const AERIAL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAFiklEQVR4nO3cPXLbQAwFYJ3TTW7g2o2b1GrS5Diq1ehOKZRh6F3g4eEBpChHM1tkYmp/Pi33j4ROt+vllUA63a6Xj/MPOf3+9XFPt+tl+Xclmfl8fv40LwYVY9q1zt9LJaC5YUPuXUBeqgANX0A/0Nwwr4ztgIARbhfWeXs/v72fS0DzLQCAUkwDUJiDAAR07jTrpACZBYRAJNMaiPx4CsjTmWlEIK+A2/Uy5y4YmWNZmAMJlNX5C4RHO7IAE0hgknsiBprHhJDmCxBjhAsAQDwTf6uGt9sC5NEwOl+AgBHDHwJ5RkPigcKeOP9nVmcEMo3IzskAMUZZIM9oBhJ0DKCFySwVFPBAIJMJzIa8jguU1TkC0GC0tKuikwAKyzgCEJPP5kBeRk8BlNVhgZgytFnMHFxfQK4OuZL+nkAhDR5cW4COO0iTOng33wK01TRfAQI686IUL/DIFI5lIpC3emaMPCCSZr2HwkWHNHNP1Izul6HdfB3I1MFb4vsmUzDCt2qKaX1BcB7EGw1AXtXDM4N1fXimcCyT71YdCOzmZZ0QiH8uAMbW1N16eviDp4On+MiV5J9njWzfYU4C19XA064wO5tdMg3kGQ1Amg4JFN5fjQ8ynw+oPgY9HkjW4Q/bQ6MWoI/zj+DQHvfwrYGYclPTfAmITMwg3QLE65hGnbfYwYHIZYt35LofEK5c7yANCjWXo3PRnUDhlMl8jY1AXqHMacFSej+Q2Ty+e7csFL0DM3LnPdRHHjdiID4t9cNA/KPt+ciVPLjRgMJBTQead/OgJ2Kj9TXrfFJHf4NR9ijZS6dlF17RWXbzoZF5imgCZXWGVtzzKep8AeKZzJp50KkRcWmYpjMDeRXgu8IIxBilgHijdcP+LyDGaN0wWecoQPhMWgBaX9kLJAxAQ24i0JyXN0g/EEibwoYMlUHaTHi5sA/QkI82zSMgWQcDpSoqAw0lVtZBNhDTMAGIn78qQHOJLSvpf2NQsVUeEJPPkJsAZJbIvEjOGI1bDb5Jc8NknTmfog4Ayp7GvZ6LEc/Fsjtvswu0nL8MPVHoOObZdqUfxe9Jk7k3BtR5E4o5mXiVJ2NQckCpo7+hAAaI7InhzBLqaECmUSJWgznoSgGZRlqsxpxzM5CsUwTybtWizvcHSj0m3ByoopMCmttj3mIpIK9WnYN0XWeLsPBK9xGmebRQfAGB3rpt3Lywd9kNiNEpDdJD/+wNC09lJQB5OvO6VASa797GsHAhkxSQqePtadJA3sA2PM/SmGRoHiilk4t6xsN+NizcS5WoZwzkVR4fpyT2YrgALSy8AoSNyDfVwvMmFigs4CnCwlM/KWAApcLChbj5x4aF98TNr5lSBfBnye1AzEucw/VkVcWw8ErcvAbEfBYAyTpPAySsHvaOm+/6YYGNbrHZyFuRbwUUlnGcuPknBgoHjnrc/CY96JWC52LmOqh3kA47Djk9k90HH5uIt5i8RAyBSBoTiGTC+VSMgt08bxSGhfPnOOEgyPTHMOqZnFJy8WJZIK8ZoDgv2sesQ70nhr2+FLOKgcyWhCcqYdQzmbI90ZtnqTNppqOCN9V4HT6oVwbKxlelgTyj8E17Ric86GoBIo3uVzYA3RN+w4zU2Q0oZFqu2RBo/ZFjAvXEzdeBeJ39gcJ09Lj5owOROrv9sAAeL7YCMpvhfWBPILJok+kxYeGgfu1jEE9jGh09LLw4iwk6Q7lyuxQgryrDVqMLCBRNnsMVg3pHIO/P+IsyN6t1I+2wXQAie6IS9WxW0QyKGerErCfksPA5HMqsg7IXq+vwQb3heiJ8kZw08n5LJNsbcmHhoGbMj7yZRsNfK3Hz69K7fjQ3EXGIq8UcdzBDZjFufnMgYLQnkKyzB5BnJAOlIvSOBvQHQTbS9p1NEYYAAAAASUVORK5CYII=";
const LOGO = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 40'><rect width='100' height='40' rx='4' fill='%23170d19'/><text x='50' y='26' font-family='system-ui,sans-serif' font-size='16' font-weight='600' fill='%23eba941' text-anchor='middle'>SURVEY</text></svg>";

// The map fills its frame. The frame sets the size from its millimetre box.
const FILL: CSSProperties = { position: "absolute", inset: 0 };
const TOOL: CSSProperties = { font: "inherit", padding: "6px 12px", border: "1px solid #c9c4bc", borderRadius: 6, background: "#fff", cursor: "pointer" };

export default function DesignAPrintSheet() {
  const sheet = useRef<OmCartographHandle>(null);
  const [cvd, setCvd] = useState("");

  const exportPng = async () => {
    const { blob } = await sheet.current!.export({ dpi: 300 });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "survey-sheet.png";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div style={{ minHeight: "100vh", boxSizing: "border-box", background: "#e9e6ea", padding: 16, font: "13px/1.5 system-ui, sans-serif" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "0 0 12px", flexWrap: "wrap" }}>
        <button style={TOOL} onClick={() => void exportPng()}>Export PNG (300 dpi)</button>
        <button style={TOOL} onClick={() => void sheet.current?.print()}>Print / PDF</button>
        <label>
          Colour-vision check{" "}
          <select style={TOOL} value={cvd} onChange={(e) => setCvd(e.target.value)}>
            <option value="">off</option>
            {["deuteranopia", "protanopia", "tritanopia", "achromatopsia"].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <span style={{ color: "#5b5560" }}>The sheet below is laid out in millimetres. Print makes an A3 page at true size.</span>
      </div>

      <OmCartograph ref={sheet} cartographId="cg-demo" size="A3" orientation="landscape" theme="minimal" title="Parcel survey — Jurong East"
        attribution="© Survey Department 2026" dpi={300} colorProfile="sRGB" allowUrlActions cvd={cvd || undefined}
        style={{ boxShadow: "0 6px 28px rgba(23, 13, 25, 0.18)" }}>
        <OmText id="title" kind="title" x={10} y={8} w={250} h={12}>{"{{title}}"}</OmText>
        <OmText id="sub" x={10} y={20} w={250} h={6} fontSize={9}>{"Sheet 1 of 1 · surveyed {{date}} · {{frame.main.crs}}"}</OmText>

        {/* LIVE frame: a React map. The FRAME sets its camera. */}
        <OmFrame id="main" x={24} y={28} w={236} h={196} center={[103.8106, 1.311]} zoom={14.4} bearing={0} pitch={0}>
          <OmMap basemap="none" style={{ ...FILL, background: "#f4f2ee" }}>
            <OmLayer id="parcels" type="GeoJsonLayer" label="Parcels" data={PARCELS} filled stroked
              getFillColor="$zone == 'Residential' ? '#7a9a3f' : $zone == 'Commercial' ? '#d9a441' : $zone == 'Industrial' ? '#6a8caf' : '#bbbbbb'"
              getLineColor={[40, 40, 40]} lineWidthMinPixels={1} opacity={0.85} />
            <OmLayer id="roads" type="GeoJsonLayer" label="Roads" data={ROADS} getLineColor={[141, 132, 120]} lineWidthMinPixels={3} />
          </OmMap>
        </OmFrame>
        <OmGraticule id="grid" for="main" x={24} y={28} w={236} h={196} interval={0.005} kind="solid" labels="outside" format="dms" />

        {/* LOCATOR INSET: the same parcels at a wider extent. overviewOf draws the outline of the main frame on it. */}
        <OmFrame id="locator" x={270} y={28} w={60} h={48} center={[103.8106, 1.311]} zoom={10.6} overviewOf="main" overviewStroke="#c1121f">
          <OmMap basemap="none" style={{ ...FILL, background: "#eceae6" }}>
            <OmLayer id="ctx" type="GeoJsonLayer" color="#c9c4bc" data={PARCELS} filled />
          </OmMap>
        </OmFrame>
        <OmText id="locator-cap" x={270} y={77} w={60} h={5} fontSize={6.5}>Locator. The red box shows the main map.</OmText>

        {/* DERIVED legend: the rows come from the map's own layers. */}
        <OmLegend id="legend" for="main" x={270} y={84} w={60} h={62} title="Legend" />

        {/* STATIC frame: a georeferenced raster, placed by its corners. It has no live map. */}
        <OmFrame id="aerial" mode="static" x={270} y={150} w={60} h={46} crs="EPSG:3857"
          corners={[[103.804, 1.318], [103.8192, 1.318], [103.8192, 1.304], [103.804, 1.304]]}>
          <img alt="Aerial imagery" src={AERIAL} />
        </OmFrame>
        <OmText id="aerial-cap" x={270} y={197} w={60} h={5} fontSize={6.5}>Static frame: a georeferenced raster</OmText>
        {/* A static frame has no layers to make legend rows from. So the rows are written here. */}
        <OmLegend id="aerial-legend" for="aerial" derived={false} x={270} y={203} w={60} h={21} title="Land cover">
          <OmLegendRow label="Vegetation" color="#788c5f" shape="polygon" />
          <OmLegendRow label="Built-up" color="#7d7d82" shape="polygon" />
          <OmLegendRow label="Water" color="#5a6e8c" shape="polygon" />
        </OmLegend>

        <OmShape id="highlight" kind="rect" x={24} y={28} w={236} h={196} fill="none" stroke="#170d19" strokeWidth={0.5} />
        <OmScalebar id="bar" for="main" x={10} y={230} w={72} h={10} kind="double" units="metric" segments={4} />
        <OmNorth id="north" for="main" x={238} y={226} w={16} h={18} kind="rose" />
        <OmImage id="logo" x={270} y={228} w={40} h={16} fit="contain" src={LOGO} />
        <OmText id="credit" kind="attribution" x={10} y={246} w={250} h={6}>{"Scale 1:{{frame.main.scale}} at A3 · {{attribution}} · rendered with @nika-js/onlymap/cartograph"}</OmText>
      </OmCartograph>
    </div>
  );
}
