/**
 * 3D snapping & cutting tools — the React version of 3d-snapping-cutting-tools.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useState } from "react";
import { OmMap, OmLayer, OmWidget, OmOverlay, OmDraw, OmDrawToolbar } from "@nika-js/onlymap/react";
import type { ClipBox } from "@nika-js/onlymap";

export default function SnappingCuttingTools() {
  // The clip box is state. The clip-box panel reports each change (a field edit, a face-handle drag, Clear). The map draws the box that we pass.
  const [clipBox, setClipBox] = useState<ClipBox | null>(null);
  const [clipBoxEditing, setClipBoxEditing] = useState(false);

  return (
    <OmMap center={[-71.06088722277778, 42.3598175]} zoom={19.4} pitch={58} bearing={30} basemap="dark-matter" lighting={{ preset: "studio" }}
      // Snapping: a new vertex locks onto the nearest corner, edge or edge midpoint within 20 px, on the model's wall outlines too. Hold Space to place a vertex without snapping.
      snap="vertex edge midpoint" snapTolerance={20} validate
      clipBox={clipBox} clipBoxEditing={clipBoxEditing} onClipBoxChange={setClipBox}
      style={{ height: "100vh" }}>
      {/* The buildingSMART Medical-Dental Clinic, read from the .ifc file in the browser. There is no terrain: the
          model gives no height above a vertical datum, so over a real DEM it would sit under the ground at Z=0.
          pickable="3d" finds the real surface under the cursor, so a hover shows a real height. */}
      <OmLayer id="clinic" type="BIMLayer" src="/dev/data/ifc-clinic/Clinic_Architectural.ifc"
        label="Medical-Dental Clinic — architectural (IFC 2x3)" featureFilterField="ifcClass" ghostOpacity={0.15} pickable="3d" />

      <OmWidget type="feature-inspector" layer="clinic" position="top-left" title="Element" fields={["ifcClass", "material", "container", "netVolume"]} />

      {/* Region export: outline a footprint, and the tool downloads the 3D content inside it as a GLB file. */}
      <OmDraw target="export-region" fillColor={[13, 148, 136, 89]} lineColor={[13, 148, 136, 255]} />
      <OmDrawToolbar target="export-region" modes={["polygon"]} export3d="glb" position="top-start" />

      {/* The clip box. "Show clip box" puts it at these corners, where it cuts through the upper floors. Drag the 6 face handles, or type values in Min/Max.
          "Invert" shows the part outside the box. "Highlight" dims that part instead of removing it. */}
      <OmWidget type="clip-box" position="top-end" title="Clip Box" default-min="[-71.06135, 42.35955, 0]" default-max="[-71.06042, 42.36008, 6]"
        onClipBoxChange={setClipBox} onClipBoxEditingChange={setClipBoxEditing} />

      <OmWidget type="zoom-controls" position="bottom-right" />
      <OmWidget type="attribution" text="Model: buildingSMART Medical-Dental Clinic (CC-BY 4.0)" position="bottom-left" />

      {/* Z-picking: the elevation of the surface under the cursor. Hovering past the building shows nothing, not a wrong 0. */}
      <OmOverlay anchorFrom="selection" selectionType="hover" layer="clinic" anchorOffset="top-left" interactive={false}>
        {(sel) =>
          sel ? (
            <div style={{ background: "#14161c", color: "#5eead4", border: "1px solid #2c3040", padding: "4px 8px", borderRadius: 4, font: "12px system-ui, sans-serif" }}>
              Elevation: {sel.coordinate?.[2] !== undefined ? sel.coordinate[2].toFixed(2) : ""} m
            </div>
          ) : null
        }
      </OmOverlay>
    </OmMap>
  );
}
