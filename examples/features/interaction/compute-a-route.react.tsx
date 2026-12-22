/**
 * Compute a route — the React version of compute-a-route.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useRef, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";
import { registerRoutingProvider } from "@nika-js/onlymap";

// Register the free public OSRM demo server as a routing provider. Do this one time, at startup.
// OSRM returns GeoJSON (geometries=geojson), so no decoding is necessary.
// The demo server is for light use only. Before you ship, use a self-hosted server or a provider with an API key.
registerRoutingProvider("osrm", {
  async computeRoute({ waypoints, profile }, opts) {
    const coords = waypoints.map((w) => `${w.lng},${w.lat}`).join(";");
    const res = await fetch(`https://router.project-osrm.org/route/v1/${profile ?? "driving"}/${coords}?geometries=geojson&overview=full`, { signal: opts?.signal });
    if (!res.ok) throw new Error(`OSRM: HTTP ${res.status}`);
    const json = await res.json();
    if (json.code !== "Ok" || !json.routes?.[0]) throw new Error(`OSRM: ${json.code ?? "no route"}`);
    const r = json.routes[0];
    return {
      geometry: r.geometry,
      distanceMeters: r.distance,
      durationSec: r.duration,
      legs: r.legs.map((l: { distance: number; duration: number }) => ({ distanceMeters: l.distance, durationSec: l.duration })),
    };
  },
});

type LngLat = [number, number];

const THEME = {
  "--om-widget-bg": "#11141b", "--om-widget-fg": "#f4f7fc", "--om-widget-muted": "#8a93a5",
  "--om-widget-border": "#252c38", "--om-widget-hover-bg": "#1c222b",
} as CSSProperties;
const PANEL: CSSProperties = {
  width: 250, background: "rgba(17,20,27,.92)", color: "#eef2f8", border: "1px solid #252c38", borderRadius: 9,
  padding: "12px 14px", font: "13px/1.5 system-ui, sans-serif",
};
const ROW: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, margin: "2px 0", color: "#8a93a5" };
const VALUE: CSSProperties = { color: "#f4f7fc", fontVariantNumeric: "tabular-nums" };
const START_HINT = "Click the map to set a new start. Then click again to set the destination. OSRM computes the driving route.";

export default function ComputeARoute() {
  // Only the two endpoints are state. When they change, the Route layer calls the provider again
  // and cancels a request that is still running. follow="fit-route" moves the camera to the new route.
  const [trip, setTrip] = useState<{ origin: LngLat; destination: LngLat }>({ origin: [-122.3937, 37.7955], destination: [-122.4862, 37.7694] });
  const pendingOrigin = useRef<LngLat | null>(null);
  const [hint, setHint] = useState(START_HINT);
  const [route, setRoute] = useState<{ distance: string; duration: string } | null>(null);

  // The first click sets a new origin. The second click sets the destination.
  const onMapPoint = (coordinate: [number, number] | null, kind: "click" | "hover") => {
    if (kind !== "click" || !coordinate) return;
    const rounded: LngLat = [Number(coordinate[0].toFixed(5)), Number(coordinate[1].toFixed(5))];
    if (pendingOrigin.current === null) {
      pendingOrigin.current = rounded;
      setHint("Start is set — now click the destination.");
    } else {
      setTrip({ origin: pendingOrigin.current, destination: rounded });
      pendingOrigin.current = null;
      setHint("Click the map to set a new start. Then click again to set the destination.");
    }
  };

  return (
    <OmMap center={[-122.416, 37.778]} zoom={13.5} basemap="dark-matter" style={{ height: "100vh", ...THEME }} onMapPoint={onMapPoint}
      // The map sends each resolved route here. The readout shows its distance and duration.
      onRouteResolved={(_, { distanceMeters, durationSec }) => {
        if (distanceMeters === undefined || durationSec === undefined || !Number.isFinite(distanceMeters)) return;
        setRoute({
          distance: distanceMeters >= 1000 ? `${(distanceMeters / 1000).toFixed(1)} km` : `${Math.round(distanceMeters)} m`,
          duration: `${Math.round(durationSec / 60)} min`,
        });
      }}>
      {/* You give only the two endpoints. The provider computes the path along the streets. Ferry Building → Golden Gate Park. */}
      <OmLayer id="trip" type="Route" provider="osrm" follow="fit-route" origin={trip.origin} destination={trip.destination} />

      <OmWidget position="top-left">
        <section style={PANEL} aria-live="polite">
          <h3 style={{ margin: "0 0 6px", font: "650 14px system-ui, sans-serif", color: "#22d3ee" }}>Compute a Route</h3>
          <p style={{ margin: "0 0 8px", color: "#8a93a5" }}>{hint}</p>
          <div style={ROW}><span>Distance</span><b style={VALUE}>{route?.distance ?? "—"}</b></div>
          <div style={ROW}><span>Drive time</span><b style={VALUE}>{route?.duration ?? "—"}</b></div>
        </section>
      </OmWidget>
    </OmMap>
  );
}
