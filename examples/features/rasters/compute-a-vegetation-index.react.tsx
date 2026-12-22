/**
 * Compute a vegetation index — the React version of compute-a-vegetation-index.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmOverlay, OmWidget } from "@nika-js/onlymap/react";
import type { ValidationResult } from "@nika-js/onlymap";

// A formula that a "Try" button puts in the box, with its legend label and optional preset or value range.
type Example = { text: string; label: string; index?: string; min?: number; max?: number };
// VARI uses the index="vari" preset, which sets its own range of -0.5 to 0.5.
// Green leaf sets a range with min and max. Redness has no range, so the colours cover the values in the image.
const EXAMPLES: Record<string, Example> = {
  vari: { text: "($green - $red) / ($green + $red - $blue)", label: "Vegetation (VARI)", index: "vari" },
  gli: { text: "(2 * $green - $red - $blue) / (2 * $green + $red + $blue)", label: "Green leaf index", min: -0.1, max: 0.2 },
  redness: { text: "$red / ($green + $blue + 1)", label: "Redness" },
  picture: { text: "", label: "The picture" },
};
const COLORMAPS = ["rdylgn", "viridis", "magma", "spectral", "rdbu", "gray"];

// Styles for the panel.
const PANEL: CSSProperties = { background: "rgba(18,20,26,.94)", color: "#e8ebf2", padding: "11px 13px", borderRadius: 8, font: "12px/1.5 system-ui, sans-serif", width: "min(350px, calc(100vw - 48px))", boxSizing: "border-box" };
const CODE: CSSProperties = { color: "#c8d0e0", font: "11.5px ui-monospace, Menlo, monospace" };
const CONTROL: CSSProperties = { font: "12px system-ui, sans-serif", padding: "3px 8px", border: "1px solid #2f3542", borderRadius: 6, background: "#1b1f28", color: "#e8ebf2", cursor: "pointer" };

export default function ComputeAVegetationIndex() {
  // The text in the formula box.
  const [input, setInput] = useState(EXAMPLES.vari.text);
  // The formula on the map. It changes a moment after you stop typing, or at once when you click a "Try" button.
  const [applied, setApplied] = useState<{ text: string; example?: Example }>({ text: EXAMPLES.vari.text, example: EXAMPLES.vari });
  const [colormap, setColormap] = useState("rdylgn");
  // The latest validation report. It tells us if the formula has a mistake.
  const [report, setReport] = useState<ValidationResult | null>(null);

  // Wait 350 ms after the last key press, then draw the formula.
  useEffect(() => {
    if (input === applied.text) return;
    const timer = setTimeout(() => setApplied({ text: input }), 350);
    return () => clearTimeout(timer);
  }, [input, applied.text]);

  const ex = applied.example;
  const formula = applied.text.trim();
  const drawn = Boolean(ex?.index || formula);
  // A mistake in the formula, if there is one.
  const problem = report?.errors.find((e) => e.element === "OmLayer#index" && (e.attribute === "expr" || e.attribute === "index"));

  return (
    // validate="silent": the map checks the layer and sends the report to onValidation. The panel shows a formula's mistake under the box.
    <OmMap center={[-112.15, 36.175]} zoom={9.6} basemap="dark-matter" style={{ height: "100vh" }} validate="silent" onValidation={setReport}>
      <OmLayer id="index" type="COGLayer" src="/dev/data/truecolor.tif" bandNames="red,green,blue" pickable
        label={ex?.label ?? (formula ? "Your formula" : "The picture")}
        {...(ex?.index ? { index: ex.index } : formula ? { expr: formula } : null)}
        {...(ex?.min !== undefined ? { min: ex.min, max: ex.max } : null)}
        {...(drawn ? { colormap } : null)} />

      {/* Click a pixel to see the value on the map and each band's value. */}
      <OmOverlay anchorFrom="selection" layer="index" selectionType="click">
        {(sel) => {
          const o = sel?.object as Record<string, unknown> | undefined;
          return o ? (
            <div style={{ background: "rgba(18,20,26,.92)", color: "#e8ebf2", padding: "6px 9px", borderRadius: 6, font: "12px/1.4 system-ui, sans-serif" }}>
              <strong>{String(o.value)}</strong>
              <br />R {String(o.band_red)} · G {String(o.band_green)} · B {String(o.band_blue)}
            </div>
          ) : null;
        }}
      </OmOverlay>
      <OmWidget type="legend" title="Layers" position="top-right" />
      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget position="bottom-left">
        <div style={PANEL}>
          <strong style={{ color: "#7ee0c2" }}>Band math playground</strong>
          <details open style={{ margin: "4px 0 8px", color: "#b0b6c4" }}>
            <summary style={{ cursor: "pointer", color: "#8a90a0" }}>How to write a formula</summary>
            <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
              <li>Bands by name: <code style={CODE}>$red</code> <code style={CODE}>$green</code> <code style={CODE}>$blue</code>, or by number: <code style={CODE}>$1</code> <code style={CODE}>$2</code> <code style={CODE}>$3</code>.</li>
              <li>Numbers, <code style={CODE}>+ - * /</code> and parentheses: <code style={CODE}>($green - $red) / ($green + $red)</code>.</li>
              <li>Functions: <code style={CODE}>Math.abs</code> <code style={CODE}>Math.min</code> <code style={CODE}>Math.max</code> <code style={CODE}>Math.sqrt</code> <code style={CODE}>Math.pow</code> <code style={CODE}>Math.log</code> <code style={CODE}>Math.exp</code> and <code style={CODE}>clamp(x, lo, hi)</code>.</li>
              <li>If the result is not a valid number (for example, division by zero or the square root of a negative number), the pixel is transparent.</li>
              <li>The colour ramp covers the range of values that your formula gives. Click a pixel to see its value.</li>
            </ul>
          </details>
          <input aria-label="Band math formula" spellCheck={false} autoComplete="off" placeholder="Empty: the image's own colours"
            value={input} onChange={(e) => setInput(e.target.value)} aria-invalid={problem ? "true" : "false"}
            style={{ width: "100%", boxSizing: "border-box", font: "13px ui-monospace, Menlo, monospace", padding: "6px 8px", border: `1px solid ${problem ? "#ff7b72" : "#2f3542"}`, borderRadius: 6, background: "#0d0f14", color: "#f2f4f8", outline: "none" }} />
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, marginTop: 7 }}>
            <span style={{ color: "#8a90a0", marginRight: 2 }}>Try</span>
            {(["vari", "gli", "redness", "picture"] as const).map((key) => (
              <button key={key} style={CONTROL} onClick={() => { setInput(EXAMPLES[key].text); setApplied({ text: EXAMPLES[key].text, example: EXAMPLES[key] }); }}>
                {{ vari: "VARI", gli: "Green leaf", redness: "Redness", picture: "The picture" }[key]}
              </button>
            ))}
            <select aria-label="Colour ramp" style={CONTROL} value={colormap} onChange={(e) => setColormap(e.target.value)}>
              {COLORMAPS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div aria-live="polite" style={{ marginTop: 7, minHeight: "1.5em", color: problem ? "#ff9a92" : "#8a90a0" }}>
            {problem ? (
              <>
                {problem.message}
                <span style={{ display: "block", color: "#8a90a0" }}>{problem.fix}</span>
              </>
            ) : ex?.index ? (
              `The index="${ex.index}" preset. Edit the formula to write your own.`
            ) : formula ? (
              "Drawn. Click a pixel to read its value."
            ) : (
              "No formula: the image's own colours."
            )}
          </div>
        </div>
      </OmWidget>
    </OmMap>
  );
}
