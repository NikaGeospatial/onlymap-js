/**
 * Build a map story — the React version of build-a-map-story.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmStory, OmStoryPlayer, useOmStory, type StoryDescriptor } from "@nika-js/onlymap/react";

// Theme colors. CSS custom properties pass into the widgets' shadow roots, so this one block styles every built-in widget.
const THEME = {
  "--om-widget-bg": "#14161c", "--om-widget-fg": "#f8fafc", "--om-widget-muted": "#8b93a7",
  "--om-widget-border": "#2c3040", "--om-widget-hover-bg": "#22262f", "--om-widget-accent": "#22d3ee",
} as CSSProperties;
const C = { bg: "#14161c", fg: "#f8fafc", muted: "#8b93a7", border: "#2c3040", accent: "#22d3ee", shadow: "0 12px 38px rgba(0, 0, 0, .62)", code: "#0b0e14", tag: "#7dd3fc", attr: "#c4b5fd", val: "#86efac", key: "#fbbf24" };

const CARD: CSSProperties = { boxSizing: "border-box", background: C.bg, color: C.fg, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", boxShadow: C.shadow, font: "13px system-ui, sans-serif" };
const PRE: CSSProperties = { margin: 0, padding: "10px 12px", borderRadius: 8, overflow: "auto", whiteSpace: "pre-wrap", background: C.code, border: `1px solid ${C.border}`, font: "11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace" };
const H3: CSSProperties = { margin: "0 0 4px", fontSize: 14, color: C.accent };

/**
 * The tour. The steps run in order.
 * `parallel` starts a step at the same time as the step before it. This lets a card fade in during a camera move.
 * `interrupt: "pause"` pauses the story when the viewer touches the map.
 */
const TOUR: StoryDescriptor = {
  id: "tour",
  interrupt: "pause",
  steps: [
    // Show the chapter card. Draw the outlines of all three districts at the same time.
    { action: "toggle-layer", layer: "regions", visible: true },
    { trace: true, duration: "3s", layer: "regions", featureId: "north-beach", parallel: true },
    { trace: true, duration: "3s", layer: "regions", featureId: "mission", parallel: true },
    { trace: true, duration: "3s", layer: "regions", featureId: "sunset", parallel: true },
    { action: "show-overlay", target: "chapter", duration: "3s", parallel: true },
    // Hide the chapter card. Show a detail card over each district.
    { action: "hide-overlay", target: "chapter", duration: "1s" },
    { action: "show-overlay", target: "detail-north-beach" },
    { action: "show-overlay", target: "detail-mission", parallel: true },
    { action: "show-overlay", target: "detail-sunset", parallel: true },
    // Fly to each district in turn. At the first district, tilt the camera, turn it right, then left, then level it.
    { action: "zoom-to-feature", layer: "regions", featureId: "north-beach", curve: true, duration: "2500ms" },
    { action: "show-overlay", target: "camera-control-card", duration: "2500ms", parallel: true },
    { action: "hide-overlay", target: "detail-north-beach", parallel: true },
    { action: "hide-overlay", target: "camera-control-card" },
    { action: "fly-to", pitch: 45, duration: "1400ms" },
    { action: "show-overlay", target: "viewing-angle-card", duration: "1400ms", parallel: true },
    { action: "fly-to", bearing: 28, duration: "1600ms" },
    { action: "fly-to", bearing: -28, duration: "2400ms" },
    { action: "fly-to", bearing: 0, duration: "1600ms" },
    { action: "fly-to", pitch: 0, bearing: 0, duration: "1200ms" },
    { action: "hide-overlay", target: "viewing-angle-card", parallel: true },
    { action: "zoom-to-feature", layer: "regions", featureId: "mission", curve: true, duration: "2500ms" },
    { action: "show-overlay", target: "camera-smoothing-mission", duration: "4500ms", parallel: true },
    { action: "hide-overlay", target: "camera-smoothing-mission" },
    { action: "zoom-to-feature", layer: "regions", featureId: "sunset", curve: true, duration: "2500ms" },
    { action: "show-overlay", target: "camera-smoothing-sunset", duration: "4000ms", parallel: true },
    { action: "hide-overlay", target: "camera-smoothing-sunset" },
    // Hide the cards and the districts. Fly back to the first view. Then add the bike racks one at a time.
    { action: "hide-overlay", target: "detail-north-beach" },
    { action: "hide-overlay", target: "detail-mission", parallel: true },
    { action: "hide-overlay", target: "detail-sunset", parallel: true },
    { action: "fly-to", center: [-122.45, 37.773], zoom: 11.3, curve: true, duration: "3s", parallel: true },
    { action: "toggle-layer", layer: "regions", visible: false },
    { action: "show-overlay", target: "layers-hidden-card", duration: "2200ms", parallel: true },
    { action: "hide-overlay", target: "layers-hidden-card" },
    { action: "toggle-layer", layer: "bikes", visible: true },
    { populate: true, duration: "3s", layer: "bikes", parallel: true },
    { action: "show-overlay", target: "points-card", duration: "3s", parallel: true },
    { action: "hide-overlay", target: "points-card" },
    { action: "show-overlay", target: "end-card" },
  ],
};

// Colored spans for the code samples in the cards. The colors match the HTML version.
const Tag = ({ children }: { children: ReactNode }) => <span style={{ color: C.tag }}>{children}</span>;
const Attr = ({ children }: { children: ReactNode }) => <span style={{ color: C.attr }}>{children}</span>;
const Val = ({ children }: { children: ReactNode }) => <span style={{ color: C.val }}>{children}</span>;
const Key = ({ children }: { children: ReactNode }) => <span style={{ color: C.key, fontWeight: 700 }}>{children}</span>;

/** A card with a short explanation on the left and the step's code on the right. */
function CodeCard({ title, text, width = 520, shift, children }: { title?: string; text: ReactNode; width?: number; shift?: string; children: ReactNode }) {
  return (
    <div style={{ ...CARD, display: "grid", gridTemplateColumns: "minmax(155px,.8fr) minmax(255px,1.2fr)", gap: 14, alignItems: "center", width: `min(${width}px, calc(100vw - 56px))`, transform: shift }}>
      <div>
        {title && <h3 style={H3}>{title}</h3>}
        {text}
      </div>
      <pre style={PRE}><code>{children}</code></pre>
    </div>
  );
}

/** A card over one district. It shows the properties of that district's feature. */
function DistrictCard({ id, visible }: { id: string; visible: boolean }) {
  return (
    // Anchored to a feature: the card stays on that district when the camera moves.
    <OmOverlay anchorLayer="regions" anchorFeatureId={id} anchorOffset="center" visible={visible}>
      {(sel) => {
        const o = sel?.object as { properties?: Record<string, unknown> } & Record<string, unknown> | undefined;
        const p = o?.properties ?? o;
        if (!p) return null;
        const row = (label: string, value: ReactNode) => (
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16, marginTop: 3, color: C.muted }}>
            <span>{label}</span><span style={{ color: C.fg, fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{value}</span>
          </div>
        );
        return (
          <div style={{ ...CARD, padding: "13px 16px", minWidth: 190 }}>
            <h3 style={{ ...H3, margin: "0 0 7px" }}>{String(p.name)}</h3>
            {row("Population", String(p.population))}
            {row("Area", `${String(p.area_km2)} km²`)}
            {row("Founded", String(p.founded))}
          </div>
        );
      }}
    </OmOverlay>
  );
}

/** All the story's cards. `useOmStory().overlays` tells which cards the steps have made visible. */
function TourCards({ bearing }: { bearing: number }) {
  const { overlays } = useOmStory("tour");
  const on = (id: string) => overlays[id] ?? false;
  const ABOVE_SF: [number, number] = [-122.45, 37.8];
  return (
    <>
      {/* Anchored to a coordinate: this card is about all three districts, not one. */}
      <OmOverlay anchor={ABOVE_SF} visible={on("chapter")}>
        <CodeCard title="The districts" text="Three districts from a plain GeoJSON file. Each district draws its outline on the map.">
          {"{ "}<Key>trace</Key>: <Val>true</Val>, <Attr>duration</Attr>: <Val>"3s"</Val>,{"\n  "}<Attr>layer</Attr>: <Val>"regions"</Val>, <Attr>featureId</Attr>: <Val>"north-beach"</Val>{" }"}
        </CodeCard>
      </OmOverlay>

      <DistrictCard id="north-beach" visible={on("detail-north-beach")} />
      <DistrictCard id="mission" visible={on("detail-mission")} />
      <DistrictCard id="sunset" visible={on("detail-sunset")} />

      <OmOverlay anchor={ABOVE_SF} visible={on("points-card")}>
        <CodeCard title="Point layers too" text="A point layer can appear one point at a time. Each bike rack drops onto the map in turn.">
          {"{ "}<Key>populate</Key>: <Val>true</Val>, <Attr>duration</Attr>: <Val>"3s"</Val>,{"\n  "}<Attr>layer</Attr>: <Val>"bikes"</Val>, <Key>parallel</Key>: <Val>true</Val>{" }"}
        </CodeCard>
      </OmOverlay>

      {/* These cards show the step that moves the camera, while the camera moves. */}
      <OmOverlay anchorLayer="regions" anchorFeatureId="north-beach" visible={on("camera-control-card")}>
        <CodeCard title="Camera control" width={540} text="Name a feature, and the camera moves to show it. You do not calculate coordinates or zoom.">
          {"{ "}<Attr>action</Attr>: <Key>"zoom-to-feature"</Key>,{"\n  "}<Attr>layer</Attr>: <Val>"regions"</Val>, <Attr>featureId</Attr>: <Val>"north-beach"</Val>,{"\n  "}<Key>curve</Key>: <Val>true</Val>{" }"}
        </CodeCard>
      </OmOverlay>
      <OmOverlay anchorLayer="regions" anchorFeatureId="north-beach" visible={on("viewing-angle-card")}>
        <CodeCard title="Camera angles" width={540} text="Use `pitch` to tilt the camera and `bearing` to turn it. Positive turns east, negative turns west.">
          {/* The bearing in the sample changes with the camera, so the sample always matches the map. */}
          {"{ "}<Attr>action</Attr>: <Key>"fly-to"</Key>,{"\n  "}<Attr>pitch</Attr>: <Val>45</Val>, <Attr>bearing</Attr>: <Val>{bearing}</Val>{" }"}
        </CodeCard>
      </OmOverlay>

      {/* `shift` moves each card off its district, so the district stays visible. */}
      <OmOverlay anchorLayer="regions" anchorFeatureId="mission" anchorOffset="center" visible={on("camera-smoothing-mission")}>
        <CodeCard width={470} shift="translate(min(380px, 30vw), 100px)" text="The move is smooth by default. With `curve`, the camera zooms out and then back in.">
          {"{ "}<Attr>action</Attr>: <Key>"zoom-to-feature"</Key>, <Attr>duration</Attr>: <Val>"2500ms"</Val>,{"\n  "}<Attr>featureId</Attr>: <Val>"mission"</Val>, <Key>curve</Key>: <Val>true</Val>{" }"}
        </CodeCard>
      </OmOverlay>
      <OmOverlay anchorLayer="regions" anchorFeatureId="sunset" anchorOffset="center" visible={on("camera-smoothing-sunset")}>
        <CodeCard width={470} shift="translate(max(-380px, -30vw), 100px)" text="The move is smooth by default. With `curve`, the camera zooms out and then back in.">
          {"{ "}<Attr>action</Attr>: <Key>"zoom-to-feature"</Key>, <Attr>duration</Attr>: <Val>"2500ms"</Val>,{"\n  "}<Attr>featureId</Attr>: <Val>"sunset"</Val>, <Key>curve</Key>: <Val>true</Val>{" }"}
        </CodeCard>
      </OmOverlay>

      <OmOverlay anchor={ABOVE_SF} visible={on("layers-hidden-card")}>
        <CodeCard text="A step can also hide a layer. Use this to clear the view.">
          {"{ "}<Attr>action</Attr>: <Key>"toggle-layer"</Key>,{"\n  "}<Attr>layer</Attr>: <Val>"regions"</Val>, <Attr>visible</Attr>: <Val>false</Val>{" }"}
        </CodeCard>
      </OmOverlay>
      <OmOverlay anchor={ABOVE_SF} visible={on("end-card")}>
        <CodeCard text={<span style={{ fontSize: 14 }}>Install OnlyMapJS from npm: <span style={{ color: C.accent, fontWeight: 700 }}>@nika-js/onlymap</span></span>}>
          <span style={{ color: C.key }}>npm install</span> <span style={{ color: C.val, fontWeight: 700 }}>@nika-js/onlymap</span>
        </CodeCard>
      </OmOverlay>
    </>
  );
}

export default function BuildAMapStory() {
  const [bearing, setBearing] = useState(0);
  return (
    // The first view shows all three districts. The tour comes back to it at the end.
    <OmMap center={[-122.45, 37.773]} zoom={11.3} basemap="dark-matter" style={{ height: "100vh", ...THEME }}
      onViewStateChange={(view) => setBearing(Math.round(view.bearing ?? 0))}>
      {/* Both layers start hidden. The story's steps show them. A step's change goes on top of these props; it does not change your state. */}
      <OmLayer id="regions" type="GeoJsonLayer" data="/dev/data/sf-districts.geojson" label="SF districts" color="#22d3ee"
        filled stroked pickable visible={false} getFillColor={[34, 211, 238, 70]} getLineColor={[103, 232, 249]} lineWidthMinPixels={2} />
      <OmLayer id="bikes" type="ScatterplotLayer" data="/dev/data/bikes.json" label="Bike racks" color="#fbbf24" visible={false}
        getPosition="[$lon, $lat]" getRadius="scale($size, sqrt, [3, 30], domain=[0, 100])" radiusUnits="pixels" pickable />

      <OmStory story={TOUR} />
      <TourCards bearing={bearing} />

      {/* The title is a widget, so it stays in its corner. The cards move with the map. */}
      <OmWidget position="top-left" order={-10}>
        <div style={{ padding: "11px 15px", border: `1px solid ${C.border}`, borderRadius: 12, background: "rgba(20,22,28,.86)", color: C.fg, boxShadow: C.shadow, font: "650 15px/1.25 system-ui, sans-serif", letterSpacing: ".01em", backdropFilter: "blur(10px)" }}>
          San Francisco, three districts
          <span style={{ display: "block", marginTop: 3, font: "11px/1.3 system-ui, sans-serif", letterSpacing: ".08em", textTransform: "uppercase", color: C.accent }}>A map story</span>
        </div>
      </OmWidget>
      {/* The play and pause controls. To make your own controls, use useOmStory(). */}
      <OmStoryPlayer story="tour" position="bottom-left" />
      <OmWidget type="legend" title="Layers" position="top-right" />
    </OmMap>
  );
}
