/**
 * Delivery Riders — the React version of delivery-riders.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";
import { registerRoutingProvider } from "@nika-js/onlymap";

type LngLat = [number, number];
type Fix = { lng: number; lat: number; bearing: number };

// The routing provider. This is the only code that knows about OSRM.
// If the OSRM demo server does not answer, it returns a straight line between the endpoints. The page then still works.
registerRoutingProvider("osrm", {
  async computeRoute({ waypoints, profile }, opts) {
    const line = (coords: LngLat[]) => ({ geometry: { type: "LineString" as const, coordinates: coords }, distanceMeters: NaN, durationSec: NaN });
    try {
      const coords = waypoints.map((w) => `${w.lng},${w.lat}`).join(";");
      const res = await fetch(`https://router.project-osrm.org/route/v1/${profile ?? "driving"}/${coords}?geometries=geojson&overview=full`, { signal: opts?.signal });
      const json = await res.json();
      if (json.code !== "Ok" || !json.routes?.[0]) throw new Error(json.code ?? "no route");
      const r = json.routes[0];
      return {
        geometry: r.geometry, distanceMeters: r.distance, durationSec: r.duration,
        legs: r.legs.map((l: { distance: number; duration: number }) => ({ distanceMeters: l.distance, durationSec: l.duration })),
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      return line(waypoints.map((w): LngLat => [w.lng, w.lat]));
    }
  },
});

// Three trips across San Francisco (SoMa → Sunset, North Beach → Mission, Marina → Embarcadero).
const RIDERS = [
  { id: "amber", name: "Amber", color: "#f59e0b", casing: "#1c1917", origin: [-122.4034, 37.7756] as LngLat, destination: [-122.4531, 37.7702] as LngLat },
  { id: "cyan", name: "Cyan", color: "#22d3ee", casing: "#0c1a1e", origin: [-122.4104, 37.8025] as LngLat, destination: [-122.4213, 37.7588] as LngLat },
  { id: "violet", name: "Violet", color: "#a78bfa", casing: "#171528", origin: [-122.4462, 37.7996] as LngLat, destination: [-122.3971, 37.7898] as LngLat },
];
// A new position every 1.5 s, at 110 m/s: much faster than a real e-bike, so the demo moves quickly.
const TICK_MS = 1500;
const SPEED_MPS = 110;

// The distance in metres between two points (haversine formula).
const metersBetween = ([lng1, lat1]: LngLat, [lng2, lat2]: LngLat) => {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR, dLng = (lng2 - lng1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
};
// The compass bearing from one point to the next, in degrees.
const bearingBetween = ([lng1, lat1]: LngLat, [lng2, lat2]: LngLat) => {
  const toR = Math.PI / 180;
  const y = Math.sin((lng2 - lng1) * toR) * Math.cos(lat2 * toR);
  const x = Math.cos(lat1 * toR) * Math.sin(lat2 * toR) - Math.sin(lat1 * toR) * Math.cos(lat2 * toR) * Math.cos((lng2 - lng1) * toR);
  return (Math.atan2(y, x) / toR + 360) % 360;
};
/** The position and bearing at `meters` along the path. */
function along(coords: LngLat[], cum: number[], meters: number): Fix {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < meters) i++;
  const span = cum[i] - cum[i - 1] || 1;
  const t = Math.min(1, Math.max(0, (meters - cum[i - 1]) / span));
  const [ax, ay] = coords[i - 1], [bx, by] = coords[i];
  return { lng: ax + (bx - ax) * t, lat: ay + (by - ay) * t, bearing: bearingBetween(coords[i - 1], coords[i]) };
}

/**
 * Moves one rider along its route at a constant speed. Every TICK_MS it gives a new fix (position and bearing)
 * and the part of the trip that is complete. In a real app, point the Tracking layer's `data` at a wss:// stream
 * or a polled endpoint instead.
 */
function useRide(route: LngLat[] | undefined, start: LngLat) {
  const [ride, setRide] = useState<{ fix: Fix[]; progress: number }>({ fix: [{ lng: start[0], lat: start[1], bearing: 0 }], progress: 0 });
  useEffect(() => {
    if (!route) return;
    const cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + metersBetween(route[i - 1], route[i]));
    const total = cum[cum.length - 1];
    let travelled = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      // Each tick makes a new array, so the layer's data changes. interpolateMs moves the marker smoothly between fixes.
      setRide({ fix: [along(route, cum, travelled)], progress: Math.min(1, travelled / total) });
      if (travelled >= total) {
        timer = setTimeout(() => ((travelled = 0), tick()), 4000); // Delivered: wait 4 s, then start again.
        return;
      }
      travelled = Math.min(total, travelled + SPEED_MPS * (TICK_MS / 1000));
      timer = setTimeout(tick, TICK_MS);
    };
    tick();
    return () => clearTimeout(timer);
  }, [route]);
  return ride;
}

// How far each rider is along its trip, from 0 to 1, by rider id.
type Progress = Record<string, number>;
/** One Route layer and one Tracking layer for each rider, in the same colour. A Tracking layer shows ONE item, so a fleet needs one layer for each rider. */
function Rider({ rider, route, setProgress }: { rider: (typeof RIDERS)[number]; route: LngLat[] | undefined; setProgress: (fn: (p: Progress) => Progress) => void }) {
  const { fix, progress } = useRide(route, rider.origin);
  // Progress comes from the simulation, not from layer data. It goes to the panel as ordinary React state.
  useEffect(() => setProgress((p) => ({ ...p, [rider.id]: progress })), [progress, rider.id, setProgress]);
  return (
    <>
      {/* You give only the origin and destination. The "osrm" provider calculates the street route.
          tail="dim" with progressFrom is the OPERATOR view: the part of the route behind the rider becomes darker. */}
      <OmLayer id={`route-${rider.id}`} type="Route" color={rider.color} casingColor={rider.casing} tail="dim" progressFrom={`rider-${rider.id}`}
        provider="osrm" origin={rider.origin} destination={rider.destination} />
      <OmLayer id={`rider-${rider.id}`} type="Tracking" data={fix} getPosition="[$lng,$lat]" icon="motorcycle" size={36} color={rider.color} interpolateMs={1400} />
    </>
  );
}

// Dark colours for the built-in widgets.
const THEME = {
  "--om-widget-bg": "#11141b", "--om-widget-fg": "#f4f7fc", "--om-widget-muted": "#8a93a5", "--om-widget-border": "#252c38", "--om-widget-hover-bg": "#1c222b",
} as CSSProperties;
// The style of the riders panel.
const PANEL: CSSProperties = {
  width: 252, background: "rgba(17,20,27,.92)", color: "#eef2f8", border: "1px solid #252c38", borderRadius: 9, padding: "12px 14px",
  font: "13px/1.5 system-ui, sans-serif",
};

export default function DeliveryRiders() {
  // The street route of each rider, from the map's onRouteResolved event. The simulation does not fetch anything itself.
  const [routes, setRoutes] = useState<Record<string, LngLat[]>>({});
  const [progress, setProgress] = useState<Progress>({});

  return (
    <OmMap center={[-122.426, 37.777]} zoom={13} basemap="dark-matter" style={{ height: "100vh", colorScheme: "dark", ...THEME }}
      onRouteResolved={(layerId, route) => {
        const id = layerId.replace(/^route-/, "");
        const coords = route.geometry?.coordinates;
        if (coords) setRoutes((r) => (r[id] ? r : { ...r, [id]: coords })); // Keep only the first route for each rider.
      }}>
      {RIDERS.map((rider) => (
        <Rider key={rider.id} rider={rider} route={routes[rider.id]} setProgress={setProgress} />
      ))}

      {/* The panel with a progress bar for each rider. */}
      <OmWidget position="top-left">
        <section style={PANEL} aria-live="polite">
          <h3 style={{ margin: "0 0 6px", font: "650 14px system-ui, sans-serif", color: "#22d3ee" }}>Delivery Riders</h3>
          <p style={{ margin: "0 0 8px", color: "#8a93a5" }}>
            Three riders with <code>icon="motorcycle"</code> markers. Each rider has its own <code>Tracking</code> layer and moves on its own.{" "}
            <code>tail="dim"</code> darkens the part of the route behind each rider. This is the operator view of a trip.
          </p>
          {RIDERS.map((rider) => (
            <div key={rider.id} style={{ display: "flex", alignItems: "center", gap: 8, margin: "6px 0" }}>
              <i style={{ width: 9, height: 9, borderRadius: "50%", flex: "none", background: rider.color }} />
              <span style={{ flex: 1, color: "#8a93a5" }}>{rider.name}</span>
              <div style={{ flex: 2, height: 5, borderRadius: 3, background: "#252c38", overflow: "hidden" }}>
                <i style={{ display: "block", height: "100%", borderRadius: 3, background: rider.color, width: `${Math.round((progress[rider.id] ?? 0) * 100)}%` }} />
              </div>
            </div>
          ))}
        </section>
      </OmWidget>
    </OmMap>
  );
}
