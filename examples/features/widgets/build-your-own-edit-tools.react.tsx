/**
 * Build your own edit tools — the React version of build-your-own-edit-tools.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget, OmHandle, type OmMapHandle, type FeatureRow, type HandleContext } from "@nika-js/onlymap/react";

type LngLat = [number, number];
type Pick = { layer: string; index: number };

// --- Small geometry helpers. They belong to this page; none of them is library API. ---
const M = 111319.49; // metres per degree of latitude
const toMetres = (origin: LngLat, p: LngLat): LngLat => [(p[0] - origin[0]) * M * Math.cos((origin[1] * Math.PI) / 180), (p[1] - origin[1]) * M];
const toLngLat = (origin: LngLat, m: LngLat): LngLat => [origin[0] + m[0] / (M * Math.cos((origin[1] * Math.PI) / 180)), origin[1] + m[1] / M];
const distance = (a: LngLat, b: LngLat) => Math.hypot(...toMetres(a, b));
const bearing = (from: LngLat, to: LngLat) => {
  const [e, n] = toMetres(from, to);
  return (Math.atan2(e, n) * 180) / Math.PI;
};
const destination = (from: LngLat, deg: number, metres: number) => toLngLat(from, [Math.sin((deg * Math.PI) / 180) * metres, Math.cos((deg * Math.PI) / 180) * metres]);
const ringOf = (f: FeatureRow) => (f.geometry as unknown as { coordinates: LngLat[][] }).coordinates[0];
const pointOf = (f: FeatureRow) => (f.geometry as unknown as { coordinates: LngLat }).coordinates;
const prop = (f: FeatureRow, key: string) => Number(f.properties?.[key]);
const centreOf = (f: FeatureRow): LngLat => {
  const ring = ringOf(f).slice(0, -1);
  return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
};
const circle = (centre: LngLat, metres: number) => ({
  type: "Feature" as const,
  geometry: { type: "LineString", coordinates: Array.from({ length: 65 }, (_, i) => [...destination(centre, (i * 360) / 64, metres), 0]) },
});
const withProperties = (f: FeatureRow, properties: Record<string, unknown>): FeatureRow => ({ ...f, properties: { ...f.properties, ...properties } });
const feature = (properties: Record<string, unknown>, geometry: FeatureRow["geometry"]): FeatureRow => ({ type: "Feature", properties, geometry });
const box = (w: number, s: number, e: number, n: number) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]];

// The catchment: a point with a `radius` property, drawn as a circle with that radius in metres. To resize it, change the property, not the shape.
const CATCHMENT = [feature({ name: "Noise catchment", radius: 50 }, { type: "Point", coordinates: [13.4034, 52.4735] })];
const PIPELINE: LngLat[] = [[13.3996, 52.4731], [13.4006, 52.4729], [13.4016, 52.4731], [13.4026, 52.4728], [13.404, 52.4729]];
const PIPELINE_DATA = { type: "FeatureCollection", features: [feature({ name: "Main" }, { type: "LineString", coordinates: PIPELINE })] };
const VALVES = [feature({ name: "Valve V1", chainage: 71 }, { type: "Point", coordinates: [13.4006, 52.4729] })];
// Flat footprints with a `height` property. The layer extrudes each one by its height, so raising a building is also a property change.
const BUILDINGS = [
  feature({ name: "Block A", height: 18, heading: 0 }, { type: "Polygon", coordinates: box(13.4002, 52.4742, 13.4009, 52.47448) }),
  feature({ name: "Block B", height: 30, heading: 0 }, { type: "Polygon", coordinates: box(13.4013, 52.47395, 13.40175, 52.4744) }),
  feature({ name: "Block C", height: 9, heading: 0 }, { type: "Polygon", coordinates: box(13.40215, 52.47425, 13.403, 52.47446) }),
  feature({ name: "Block D", height: 12, heading: 0 }, { type: "Polygon", coordinates: box(13.4006, 52.4734, 13.4012, 52.47372) }),
];

/** The nearest point on a line to `p`, and how far along the line it is. */
function nearestOnLine(line: LngLat[], p: LngLat) {
  let best: { d: number; point: LngLat; chainage: number } | null = null;
  let along = 0;
  for (let i = 1; i < line.length; i++) {
    const b = toMetres(line[i - 1], line[i]);
    const q = toMetres(line[i - 1], p);
    const length = Math.hypot(...b);
    const t = Math.min(1, Math.max(0, (q[0] * b[0] + q[1] * b[1]) / (length * length)));
    const d = Math.hypot(q[0] - b[0] * t, q[1] - b[1] * t);
    if (!best || d < best.d) best = { d, point: toLngLat(line[i - 1], [b[0] * t, b[1] * t]), chainage: along + length * t };
    along += length;
  }
  return best!;
}

/**
 * Gets the feature that a handle sits on. When a handle has a `target`, its `at`, `guide` and `look.label`
 * functions get the current feature. During a drag, that is the preview of the drag. So each handle follows
 * the shape that it moves. `committed` is the copy in your state, used before the layer's rows arrive.
 */
const on = (committed: FeatureRow) => (ctx: HandleContext): FeatureRow => ctx.feature ?? committed;

// --- Tools 1 and 2: extrude and rotate a building. ---
function BuildingTools({ target, committed }: { target: Pick; committed: FeatureRow }) {
  const f = on(committed);
  const ringRadius = (b: FeatureRow) => Math.max(...ringOf(b).map((p) => distance(centreOf(b), p))) + 12;
  return (
    <>
      {/* Extrude: one handle on the roof. It moves up and down in 3 m steps (one storey), for each drag step and each arrow-key press. */}
      <OmHandle group="tool" target={target} axis="up" step={3} name="Building height" at={(c) => [...centreOf(f(c)), prop(f(c), "height")]}
        look={{ color: "#ffb020", label: (c) => `${prop(f(c), "height")} m · ${Math.round(prop(f(c), "height") / 3)} storeys` }}
        // `start` is the feature when the drag began. `value` is the distance in metres along the axis since then.
        onDrag={({ start, value }) => withProperties(start!, { height: Math.min(120, Math.max(3, prop(start!, "height") + value)) })} />
      {/* Rotate: a handle that stays on a ring around the building, a quarter turn from its heading. Hold Shift to turn in 15° steps. */}
      <OmHandle group="tool" target={target} axis="ground" snap={false} name="Building rotation"
        at={(c) => destination(centreOf(f(c)), prop(f(c), "heading") + 90, ringRadius(f(c)))}
        look={{ color: "#7ee0c2", shape: "diamond", label: (c) => (c.dragging ? `${Math.round(prop(f(c), "heading"))}°` : "") }}
        guide={(c) => circle(centreOf(f(c)), ringRadius(f(c)))}
        onDrag={({ start, position, keys }) => {
          const centre = centreOf(start!);
          let heading = bearing(centre, [position[0], position[1]]) - 90;
          if (keys.shift) heading = Math.round(heading / 15) * 15;
          const turn = ((heading - prop(start!, "heading")) * Math.PI) / 180;
          // Turn the footprint in metres around its centre, so it keeps its shape at any latitude.
          const ring = ringOf(start!).map((p) => {
            const [e, n] = toMetres(centre, p);
            return toLngLat(centre, [e * Math.cos(turn) + n * Math.sin(turn), n * Math.cos(turn) - e * Math.sin(turn)]);
          });
          return { ...withProperties(start!, { heading }), geometry: { type: "Polygon", coordinates: [ring] } };
        }} />
    </>
  );
}

// --- Tool 3: radius. Two handles on one feature. Each handle follows the other. ---
function CatchmentTools({ target, committed }: { target: Pick; committed: FeatureRow }) {
  const f = on(committed);
  const rimBearing = useRef(90);
  const rim = (c: HandleContext) => destination(pointOf(f(c)), rimBearing.current, prop(f(c), "radius"));
  return (
    <>
      {/* The centre handle uses the map's `snap` setting, like the built-in tools. */}
      <OmHandle group="tool" target={target} axis="ground" name="Catchment centre" at={(c) => pointOf(f(c))} look={{ color: "#5ac8fa", shape: "square" }}
        onDrag={({ start, position }) => ({ ...start!, geometry: { type: "Point", coordinates: [position[0], position[1]] } })} />
      <OmHandle group="tool" target={target} axis="ground" snap={false} name="Catchment radius" at={rim}
        look={{ color: "#5ac8fa", label: (c) => `${prop(f(c), "radius")} m` }}
        guide={(c) => ({ type: "Feature", geometry: { type: "LineString", coordinates: [pointOf(f(c)), rim(c)] } })}
        onDrag={({ start, position }) => {
          rimBearing.current = bearing(pointOf(start!), [position[0], position[1]]);
          const radius = Math.round(distance(pointOf(start!), [position[0], position[1]]) / 10) * 10; // 10 m steps
          return withProperties(start!, { radius: Math.min(400, Math.max(30, radius)) });
        }} />
    </>
  );
}

// --- Tool 4: slide along a line. This page's own maths keeps the valve on the line. ---
function ValveTool({ target, committed }: { target: Pick; committed: FeatureRow }) {
  const f = on(committed);
  return (
    <OmHandle group="tool" target={target} axis="ground" snap={false} name="Valve position" at={(c) => pointOf(f(c))}
      look={{ color: "#ff78a0", label: (c) => `${Math.round(prop(f(c), "chainage"))} m along` }}
      onDrag={({ start, position }) => {
        const hit = nearestOnLine(PIPELINE, [position[0], position[1]]);
        return { ...withProperties(start!, { chainage: hit.chainage }), geometry: { type: "Point", coordinates: hit.point } };
      }} />
  );
}

const PANEL: CSSProperties = {
  background: "rgba(18,20,26,.94)", color: "#e8ebf2", padding: "11px 13px", borderRadius: 8, font: "12px/1.5 system-ui, sans-serif",
  width: "min(300px, calc(100vw - 48px))", boxSizing: "border-box",
};
const KBD: CSSProperties = { font: "11px ui-monospace, Menlo, monospace", background: "#1b1f28", border: "1px solid #2f3542", borderRadius: 4, padding: "0 4px", color: "#c8d0e0" };
const B: CSSProperties = { color: "#fff", fontWeight: 600 };
const THEME = {
  "--om-widget-bg": "#12141a", "--om-widget-fg": "#f2f4f8", "--om-widget-muted": "#8a90a0", "--om-widget-border": "#262a34", "--om-widget-hover-bg": "#1b1f28",
} as CSSProperties;

export default function BuildYourOwnEditTools() {
  const map = useRef<OmMapHandle>(null);
  // The three editable layers are controlled. Each edit (a released handle, an undo) comes back through onEdit.
  const [catchment, setCatchment] = useState(CATCHMENT);
  const [valves, setValves] = useState(VALVES);
  const [buildings, setBuildings] = useState(BUILDINGS);
  // The feature whose tool is open. One building starts open, so the handles show at once.
  const [open, setOpen] = useState<Pick | null>({ layer: "buildings", index: 1 });

  // The page decides what opens a tool. Here, it is a click on a feature. A click on an empty part of the map closes the tool.
  const onMapPoint = (coordinate: LngLat | null, kind: "click" | "hover") => {
    const m = map.current;
    if (kind !== "click" || !coordinate || !m) return;
    const pixel = m.project(coordinate);
    const pick = pixel ? m.pickAt(pixel, { layers: ["buildings", "catchment", "valves"] }) : null;
    setOpen(pick ? { layer: pick.layerId, index: pick.index } : null);
  };

  return (
    // doubleClickZoom={false}: a double-click does not zoom this map. The page can use it, and the map does not zoom while a reader edits a shape.
    <OmMap ref={map} center={[13.4018, 52.4737]} zoom={17} pitch={50} bearing={-15} basemap="dark-matter" doubleClickZoom={false}
      onMapPoint={onMapPoint} style={{ height: "100vh", colorScheme: "dark", ...THEME }}>
      <OmLayer id="catchment" type="GeoJsonLayer" label="Catchment" data={catchment} editable onEdit={setCatchment} pickable
        stroked filled pointRadiusUnits="meters" getPointRadius="$radius" getFillColor={[90, 200, 250, 36]} getLineColor={[90, 200, 250]} lineWidthMinPixels={2} />
      {/* The pipeline is not editable. The valve slides ALONG it. */}
      <OmLayer id="pipeline" type="GeoJsonLayer" label="Pipeline" data={PIPELINE_DATA} getLineColor={[255, 120, 160]} lineWidthMinPixels={3} />
      <OmLayer id="valves" type="GeoJsonLayer" label="Valve" data={valves} editable onEdit={setValves} pickable
        stroked filled getFillColor={[255, 120, 160]} getLineColor={[255, 255, 255]} pointRadiusMinPixels={7} lineWidthMinPixels={2} />
      <OmLayer id="buildings" type="GeoJsonLayer" label="Buildings" data={buildings} editable onEdit={setBuildings} pickable
        extruded filled getElevation="$height" getFillColor={[236, 196, 120]} getLineColor={[60, 50, 30]} />

      {/* The handles of the open tool. Each handle's `target` is a feature of an editable layer. A drag shows a preview on
          the layer. When you release it, the change is ONE undo step. Escape cancels the drag. Handles are real buttons:
          Tab moves to them, and the arrow keys move them. */}
      {open?.layer === "buildings" && buildings[open.index] && <BuildingTools key={open.index} target={open} committed={buildings[open.index]} />}
      {open?.layer === "catchment" && catchment[open.index] && <CatchmentTools target={open} committed={catchment[open.index]} />}
      {open?.layer === "valves" && valves[open.index] && <ValveTool target={open} committed={valves[open.index]} />}

      <OmWidget type="undo-redo" position="top-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget position="top-left">
        <div style={PANEL}>
          <strong style={{ color: "#ffb020" }}>Four tools that this page builds</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 16 }}>
            <li style={{ margin: "3px 0" }}><b style={B}>Click a building.</b> Drag the top handle to raise it. Drag the ring handle to turn it.</li>
            <li style={{ margin: "3px 0" }}><b style={B}>Click the blue circle.</b> Drag its edge to change its size. Drag its centre to move it.</li>
            <li style={{ margin: "3px 0" }}><b style={B}>Click the pink valve.</b> Drag it along the pipeline.</li>
          </ul>
          <div style={{ marginTop: 7, color: "#8a90a0" }}>
            <kbd style={KBD}>Esc</kbd> cancels a drag · <kbd style={KBD}>⌘/Ctrl</kbd> <kbd style={KBD}>Z</kbd> undoes a change · <kbd style={KBD}>Tab</kbd>, then the arrow keys, move a handle ·{" "}
            <kbd style={KBD}>Shift</kbd> turns in 15° steps
          </div>
        </div>
      </OmWidget>
    </OmMap>
  );
}
