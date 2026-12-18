/**
 * Inspect a BIM model — the React version of inspect-a-bim-model.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OmMap, OmWidget, useOmMap } from "@nika-js/onlymap/react";
import type { ValidationEntry } from "@nika-js/onlymap";

const SAMPLES = [
  { url: "/dev/data/ifc-clinic/Clinic_Architectural.ifc", name: "Clinic_Architectural.ifc", label: "Medical-Dental Clinic — 2,626 elements" },
  { url: "/dev/data/ifc-duplex/Duplex_A_20110907.ifc", name: "Duplex_A_20110907.ifc", label: "Duplex Apartment — a second model to check for clashes" },
];

const THEME = {
  "--om-widget-bg": "#14171c", "--om-widget-fg": "#f2f5f8", "--om-widget-muted": "#808b99",
  "--om-widget-border": "#262c34", "--om-widget-hover-bg": "#1e242c", "--om-widget-accent": "#ff8a3d",
} as CSSProperties;
const BOX: CSSProperties = {
  boxSizing: "border-box", width: 232, display: "grid", gap: 6, padding: "12px 14px", borderRadius: 8,
  background: "var(--om-widget-bg)", border: "1px solid var(--om-widget-border)", boxShadow: "0 10px 28px rgba(0, 0, 0, .28)",
};
const CONTROL: CSSProperties = {
  width: "100%", boxSizing: "border-box", font: "12px system-ui", padding: "4px 6px", borderRadius: 5,
  background: "var(--om-widget-hover-bg)", color: "var(--om-widget-fg)", border: "1px solid var(--om-widget-border)",
};
const NOTE: CSSProperties = { font: "11px/1.35 system-ui", color: "var(--om-widget-accent)", borderLeft: "2px solid var(--om-widget-accent)", paddingLeft: 7, overflowWrap: "anywhere" };

/**
 * Finds the file input of the ifc-loader widget. The loader takes models only from its drop zone and its file
 * input, in React as on <om-map>. So, like the HTML page, this page gives the samples to that input. A sample then
 * goes the same way as a dropped file: the same parse, the same federation and the same row in Models.
 */
function loaderInput(from: Element | null): HTMLInputElement | null {
  const loader = from?.closest("[data-om-widget-layer]")?.querySelector('[data-om-widget-type="ifc-loader"]');
  return loader?.shadowRoot?.querySelector<HTMLInputElement>('input[type="file"]') ?? null;
}

/** The sample models, and the placement notices that the map gave for the models still on it. */
function Samples({ warnings }: { warnings: ValidationEntry[] }) {
  const { layers } = useOmMap(["layers"]);
  const panel = useRef<HTMLDivElement>(null);
  const [choice, setChoice] = useState(SAMPLES[0]);
  // The loader adds each model as a layer with the file name as its label, and × removes it. So a sample is
  // loaded while a layer with its name is on the map. Ask the map each time, so the answer is always current.
  const loaded = (name: string) => layers.some((l) => l.label === name);
  const [busy, setBusy] = useState(false);

  const load = async (sample: (typeof SAMPLES)[number]) => {
    const input = loaderInput(panel.current);
    if (!input || loaded(sample.name) || busy) return;
    setBusy(true);
    try {
      const bytes = await (await fetch(sample.url)).arrayBuffer();
      const files = new DataTransfer();
      files.items.add(new File([bytes], sample.name));
      input.files = files.files;
      input.dispatchEvent(new Event("change"));
    } finally {
      setBusy(false);
    }
  };

  // Load the clinic when the loader has built its panel. Do not wait for the map's ready: with a slow tile server, no model would load.
  useEffect(() => {
    let frame = 0;
    const start = () => (loaderInput(panel.current) ? void load(SAMPLES[0]) : (frame = requestAnimationFrame(start)));
    start();
    return () => cancelAnimationFrame(frame);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on mount

  // Show only the warnings whose layer is still on the map. When you remove a model, its warning goes too.
  const live = warnings.filter((entry) => {
    const id = String(entry.element).split("#")[1];
    return id && layers.some((l) => l.id === id);
  });
  const already = loaded(choice.name);

  return (
    <div ref={panel} style={BOX}>
      <h4 style={{ margin: 0, font: "600 11px/1 system-ui", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--om-widget-muted)" }}>Samples</h4>
      <select style={CONTROL} value={choice.url} onChange={(e) => setChoice(SAMPLES.find((s) => s.url === e.target.value) ?? SAMPLES[0])}>
        {SAMPLES.map((s) => <option key={s.url} value={s.url}>{s.label}</option>)}
      </select>
      <button type="button" style={{ ...CONTROL, cursor: already || busy ? "default" : "pointer", opacity: already || busy ? 0.55 : 1 }}
        disabled={already || busy} onClick={() => void load(choice)}>
        {already ? "Already loaded" : "Load sample"}
      </button>
      <div>{live.map((entry, i) => <div key={i} style={NOTE}>{entry.message}</div>)}</div>
    </div>
  );
}

export default function InspectABimModel() {
  const [warnings, setWarnings] = useState<ValidationEntry[]>([]);

  return (
    // No terrain: no sample gives an OrthogonalHeight, so the models sit at ellipsoidal zero, and a DEM would rise through them.
    // validate="silent" reports problems but draws no badge, so the Samples panel can show them itself.
    <OmMap center={[-71.06088722277778, 42.3598175]} zoom={19.6} pitch={58} bearing={30} basemap="dark-matter"
      lighting={{ preset: "studio" }} terrain={null} validate="silent" onValidation={(r) => setWarnings(r.warnings)}
      style={{ height: "100vh", ...THEME }}>
      {/*
        If you know the model in advance, one layer is the whole map:
        <OmLayer id="clinic" type="BIMLayer" src="/dev/data/ifc-clinic/Clinic_Architectural.ifc" featureFilterField="ifcClass" ghostOpacity={0.15} pickable />
        All the other parts of this page are here only because the VISITOR picks the file.
      */}

      {/* The only way to add models to this map. This browser reads each model, and puts it on its own layer with its own toggle. */}
      {/* Its button says "Add model(s)": the default label of a federated loader. */}
      <OmWidget type="ifc-loader" layer="model" position="top-start" federate title="Models" />
      <OmWidget position="top-start" order={2}>
        <Samples warnings={warnings} />
      </OmWidget>

      {/* The panels below have no `layer`, so they show the model that is selected in the browser panel's own picker. */}
      <OmWidget type="ifc-browser" position="top-end" order={1} rows="7" fields="ifcClass material container spatialPath typePath" scale-fields="netVolume" />
      {/* Inactive until a second model loads. `tolerance` is how many metres two elements must overlap before they count as a clash. */}
      <OmWidget type="ifc-clash" position="top-end" order={2} title="Clashes" tolerance="0" rows="8" />
      <OmWidget type="feature-inspector" position="bottom-start" title="Element" fields="ifcClass material container netVolume" />
      <OmWidget type="zoom-controls" position="bottom-end" />
      <OmWidget type="attribution" position="bottom-center"
        text="Sample models: buildingSMART Community Sample-Test-Files (CC BY 4.0). web-ifc (MPL-2.0) reads the models in your browser." />
    </OmMap>
  );
}
