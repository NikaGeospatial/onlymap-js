/**
 * Routing and tracking — the React version of routing-and-tracking.html.
 * npm install @nika-js/onlymap react react-dom
 */
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { OmMap, OmLayer, OmWidget } from "@nika-js/onlymap/react";

type LngLat = [number, number];

// A real street path in San Francisco (a few blocks of Market St).
const PATH: LngLat[] = [
  [-122.4194, 37.7749], [-122.4186, 37.7756], [-122.4178, 37.7763],
  [-122.417, 37.777], [-122.4162, 37.7777], [-122.4154, 37.7784],
  [-122.4146, 37.7791], [-122.4138, 37.7798], [-122.413, 37.7805],
];
const ROUTE = { type: "LineString" as const, coordinates: PATH };

const THEME = {
  "--om-widget-bg": "#11141b", "--om-widget-fg": "#f4f7fc", "--om-widget-muted": "#8a93a5",
  "--om-widget-border": "#252c38", "--om-widget-hover-bg": "#1c222b",
} as CSSProperties;

function bearingBetween([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const rad = Math.PI / 180;
  const y = Math.sin((lng2 - lng1) * rad) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lng2 - lng1) * rad);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export default function RoutingAndTracking() {
  // A simulated live GPS feed. It moves along the same path as the route, one vertex each 1.4 s.
  // A real app would send the positions over wss:// with registerSource.
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((i) => (i + 1) % PATH.length), 1400);
    return () => clearInterval(timer);
  }, []);
  // One row: the rider's latest position. Make a new array for each position, so the layer knows that the rider moved.
  const fix = useMemo(() => {
    const [lng, lat] = PATH[step];
    return [{ lng, lat, bearing: step === 0 ? 45 : bearingBetween(PATH[step - 1], PATH[step]) }];
  }, [step]);

  return (
    <OmMap center={[-122.4165, 37.7785]} zoom={14.5} basemap="dark-matter" style={{ height: "100vh", ...THEME }}>
      {/* A Route with its geometry given, so no network request is necessary. follow="fit-route" fits the camera to it.
          tail="none" with progressFrom gives the customer view: the line disappears behind the rider. */}
      <OmLayer id="trip" type="Route" follow="fit-route" tail="none" progressFrom="rider" geometry={ROUTE} />
      {/* The tracked rider. It moves between two positions in interpolateMs. follow="follow" moves the camera with it. */}
      <OmLayer id="rider" type="Tracking" data={fix} getPosition="[$lng, $lat]" follow="follow" interpolateMs={1200} pickable />

      <OmWidget position="top-left">
        <section style={{ width: 260, background: "rgba(17,20,27,.92)", color: "#eef2f8", border: "1px solid #252c38", borderRadius: 9, padding: "12px 14px", font: "13px/1.5 system-ui, sans-serif" }}>
          <h3 style={{ margin: "0 0 6px", font: "650 14px system-ui, sans-serif", color: "#22d3ee" }}>Routing &amp; Tracking</h3>
          <p style={{ margin: 0, color: "#8a93a5" }}>
            The blue line is a <code>Route</code> layer. Its geometry is given, and the camera fits to it. The glowing arrow is a <code>Tracking</code> layer.
            It moves smoothly between simulated GPS positions. The route uses <code>tail="none"</code>, so the line disappears behind the rider. Only the
            trip ahead stays on the map.
          </p>
        </section>
      </OmWidget>
    </OmMap>
  );
}
