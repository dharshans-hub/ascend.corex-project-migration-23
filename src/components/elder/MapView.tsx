import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useLayoutEffect, useRef } from "react";

import { COIMBATORE, type LatLng } from "@/elder/geo";

export type MapMarker = LatLng & {
  id: string;
  kind: "hospital" | "hospital-red" | "hotel" | "pharmacy" | "place";
  title: string;
  lines: string[];
  phone?: string;
  callLabel?: string;
};

export type MapZone = LatLng & {
  id: string;
  radius: number;
  kind: "risk" | "spot";
  title: string;
  note: string;
};

type Props = {
  markers: MapMarker[];
  zones: MapZone[];
  user: LatLng | null;
  userLabel: string;
  focusId: string | null;
  picking: boolean;
  onPick: (p: LatLng) => void;
  /** Where the spoken route ends; markerId names an existing pin to open. */
  destination: (LatLng & { name: string; markerId: string | null }) | null;
  /** Road route points from the start to the destination; empty until it is loaded. */
  route: LatLng[];
};

const LETTER: Record<MapMarker["kind"], string> = {
  hospital: "H",
  "hospital-red": "H",
  hotel: "🛏",
  pharmacy: "℞",
  place: "★",
};

function cssColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "red";
}

function popup(title: string, lines: string[], phone?: string, callLabel?: string): HTMLElement {
  const el = document.createElement("div");
  el.className = "eb-popup";
  const h = document.createElement("strong");
  h.textContent = title;
  el.appendChild(h);
  for (const line of lines) {
    const p = document.createElement("div");
    p.textContent = line;
    el.appendChild(p);
  }
  if (phone && callLabel) {
    const a = document.createElement("a");
    a.href = `tel:${phone.replace(/[^\d+]/g, "")}`;
    a.textContent = `${callLabel}: ${phone}`;
    el.appendChild(a);
  }
  return el;
}

export default function MapView({
  markers,
  zones,
  user,
  userLabel,
  focusId,
  picking,
  onPick,
  destination,
  route,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const zoneLayer = useRef<L.LayerGroup | null>(null);
  const userLayer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const byId = useRef(new Map<string, L.Marker>());
  const pickRef = useRef({ picking, onPick });
  useLayoutEffect(() => {
    pickRef.current = { picking, onPick };
  });

  useEffect(() => {
    if (!boxRef.current) return;
    const map = L.map(boxRef.current, { center: [COIMBATORE.lat, COIMBATORE.lng], zoom: 12 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    zoneLayer.current = L.layerGroup().addTo(map);
    routeLayer.current = L.layerGroup().addTo(map);
    markerLayer.current = L.layerGroup().addTo(map);
    userLayer.current = L.layerGroup().addTo(map);
    map.on("click", (e) => {
      if (pickRef.current.picking) pickRef.current.onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markerLayer.current;
    if (!layer) return;
    layer.clearLayers();
    byId.current.clear();
    for (const m of markers) {
      const icon = L.divIcon({
        className: "",
        html: `<div class="eb-pin eb-pin-${m.kind}">${LETTER[m.kind]}</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -16],
      });
      const marker = L.marker([m.lat, m.lng], { icon, title: m.title, alt: m.title })
        .bindPopup(popup(m.title, m.lines, m.phone, m.callLabel), { maxWidth: 280 })
        .addTo(layer);
      byId.current.set(m.id, marker);
    }
  }, [markers]);

  useEffect(() => {
    const layer = zoneLayer.current;
    if (!layer) return;
    layer.clearLayers();
    for (const z of zones) {
      const color = cssColor(z.kind === "risk" ? "--emergency" : "--warning");
      L.circle([z.lat, z.lng], {
        radius: z.radius,
        color,
        weight: 3,
        fillColor: color,
        fillOpacity: 0.25,
      })
        .bindPopup(popup(z.title, [z.note]))
        .addTo(layer);
    }
  }, [zones]);

  useEffect(() => {
    const layer = userLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!user) return;
    const color = cssColor("--ring");
    L.circleMarker([user.lat, user.lng], {
      radius: 11,
      color: cssColor("--card"),
      weight: 4,
      fillColor: color,
      fillOpacity: 1,
    })
      .bindTooltip(userLabel, { permanent: true, direction: "top", offset: [0, -10] })
      .addTo(layer);
  }, [user, userLabel]);

  useEffect(() => {
    if (!focusId) return;
    const marker = byId.current.get(focusId);
    const map = mapRef.current;
    if (!marker || !map) return;
    map.setView(marker.getLatLng(), 15);
    marker.openPopup();
  }, [focusId, markers]);

  // Spoken route: zoom to the destination pin, then draw the bold blue road line once it arrives.
  useEffect(() => {
    const layer = routeLayer.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!destination) return;
    const pin = destination.markerId ? byId.current.get(destination.markerId) : undefined;
    if (pin) pin.openPopup();
    else {
      L.circleMarker([destination.lat, destination.lng], {
        radius: 12,
        color: cssColor("--card"),
        weight: 4,
        fillColor: cssColor("--safe"),
        fillOpacity: 1,
      })
        .bindTooltip(destination.name, { permanent: true, direction: "top", offset: [0, -10] })
        .addTo(layer);
    }
    if (route.length > 1) {
      const line = L.polyline(
        route.map((p): [number, number] => [p.lat, p.lng]),
        {
          color: cssColor("--ring"),
          weight: 8,
          opacity: 0.9,
          lineCap: "round",
          lineJoin: "round",
          className: "eb-route-line",
        },
      ).addTo(layer);
      map.fitBounds(line.getBounds(), { padding: [40, 40] });
    } else {
      map.setView([destination.lat, destination.lng], 15);
    }
  }, [destination, route, markers]);

  return (
    <div
      ref={boxRef}
      data-testid="map"
      className={`isolate z-0 h-[60vh] min-h-96 w-full overflow-hidden rounded-3xl border-2 border-border ${picking ? "cursor-crosshair" : ""}`}
    />
  );
}
