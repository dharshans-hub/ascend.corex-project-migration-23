import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { AlertTriangle, LocateFixed } from "lucide-react";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { COIMBATORE, type LatLng } from "@/elder/geo";
import type { Lang } from "@/elder/i18n";
import { routeRisks, type RouteRisk } from "@/elder/routes";

import { AppContext } from "./app-context";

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

const UI_TEXT: Record<
  Lang,
  {
    zoomBtn: string;
    routeHint: string;
    riskHeader: string;
    highRisk: string;
    caution: string;
    tipLabel: string;
    tapZoom: string;
  }
> = {
  en: {
    zoomBtn: "Zoom to route",
    routeHint: "Follow the highlighted blue route line",
    riskHeader: "Risky Spots on This Route",
    highRisk: "High Risk",
    caution: "Caution",
    tipLabel: "Safe Tip",
    tapZoom: "Tap to zoom on map",
  },
  ta: {
    zoomBtn: "வழியை ஜூம் செய்",
    routeHint: "நீல நிற பாதையில் செல்லவும்",
    riskHeader: "இந்த வழியில் கவனிக்க வேண்டிய அபாய இடங்கள்",
    highRisk: "அதிக அபாயம்",
    caution: "கவனம்",
    tipLabel: "பாதுகாப்பு குறிப்பு",
    tapZoom: "மேப்பில் பார்க்க தொடுங்கள்",
  },
  hi: {
    zoomBtn: "रास्ता ज़ूम करें",
    routeHint: "नीले रंग के रास्ते पर चलें",
    riskHeader: "इस रास्ते पर सावधानी के स्थान",
    highRisk: "अधिक खतरा",
    caution: "सावधानी",
    tipLabel: "सुरक्षा सुझाव",
    tapZoom: "मैप पर देखने के लिए टैप करें",
  },
  kn: {
    zoomBtn: "ದಾರಿ ಜೂಮ್ ಮಾಡಿ",
    routeHint: "ನೀಲಿ ಬಣ್ಣದ ದಾರಿಯಲ್ಲಿ ಹೋಗಿ",
    riskHeader: "ಈ ದಾರಿಯಲ್ಲಿ ಎಚ್ಚರಿಕೆಯ ಸ್ಥಳಗಳು",
    highRisk: "ಹೆಚ್ಚು ಅಪಾಯ",
    caution: "ಎಚ್ಚರಿಕೆ",
    tipLabel: "ಸುರಕ್ಷತಾ ಸಲಹೆ",
    tapZoom: "ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ",
  },
};

function cssColor(name: string, fallback = "#2563eb"): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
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
  const app = useContext(AppContext);
  const lang: Lang = app?.lang ?? "en";
  const voiceExpanded = app?.voiceExpanded ?? false;
  const copy = UI_TEXT[lang];

  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);
  const zoneLayer = useRef<L.LayerGroup | null>(null);
  const riskLayer = useRef<L.LayerGroup | null>(null);
  const userLayer = useRef<L.LayerGroup | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const byId = useRef(new Map<string, L.Marker>());
  const riskMarkers = useRef(new Map<string, L.Marker>());
  const pickRef = useRef({ picking, onPick });
  useLayoutEffect(() => {
    pickRef.current = { picking, onPick };
  });

  const activeRisks = useMemo<RouteRisk[]>(
    () => (destination ? routeRisks(destination, route, lang) : []),
    [destination, route, lang],
  );

  const fitActiveRoute = useCallback(() => {
    const map = mapRef.current;
    if (!map || !destination) return;
    map.invalidateSize();
    if (route.length > 1) {
      const bounds = L.latLngBounds(route.map((p): [number, number] => [p.lat, p.lng]));
      bounds.extend([destination.lat, destination.lng]);
      if (user) bounds.extend([user.lat, user.lng]);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16, animate: true });
      return;
    }
    if (user) {
      const bounds = L.latLngBounds([
        [user.lat, user.lng],
        [destination.lat, destination.lng],
      ]);
      map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15, animate: true });
      return;
    }
    map.flyTo([destination.lat, destination.lng], 15, { duration: 0.6 });
  }, [destination, route, user]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const map = L.map(el, { center: [COIMBATORE.lat, COIMBATORE.lng], zoom: 12 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    zoneLayer.current = L.layerGroup().addTo(map);
    routeLayer.current = L.layerGroup().addTo(map);
    riskLayer.current = L.layerGroup().addTo(map);
    markerLayer.current = L.layerGroup().addTo(map);
    userLayer.current = L.layerGroup().addTo(map);
    map.on("click", (e) => {
      if (pickRef.current.picking) pickRef.current.onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    });
    mapRef.current = map;

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    observer?.observe(el);

    return () => {
      observer?.disconnect();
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
      const color = cssColor(z.kind === "risk" ? "--emergency" : "--warning", "#dc2626");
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
    const color = cssColor("--ring", "#2563eb");
    L.circleMarker([user.lat, user.lng], {
      radius: 11,
      color: cssColor("--card", "#ffffff"),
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
    map.invalidateSize();
    map.flyTo(marker.getLatLng(), 15, { duration: 0.6 });
    marker.openPopup();
  }, [focusId, markers]);

  // Draw the bold road route and automatically zoom the map cleanly onto it.
  useEffect(() => {
    const layer = routeLayer.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!destination) return;

    const pin = destination.markerId ? byId.current.get(destination.markerId) : undefined;
    if (pin) {
      pin.openPopup();
    } else {
      L.circleMarker([destination.lat, destination.lng], {
        radius: 12,
        color: cssColor("--card", "#ffffff"),
        weight: 4,
        fillColor: cssColor("--safe", "#16a34a"),
        fillOpacity: 1,
      })
        .bindTooltip(destination.name, { permanent: true, direction: "top", offset: [0, -10] })
        .addTo(layer);
    }

    if (route.length > 1) {
      const coords = route.map((p): [number, number] => [p.lat, p.lng]);
      // White casing underneath makes the route line stand out on busy map tiles.
      L.polyline(coords, {
        color: "#ffffff",
        weight: 12,
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(layer);
      L.polyline(coords, {
        color: cssColor("--ring", "#2563eb"),
        weight: 7,
        opacity: 1,
        lineCap: "round",
        lineJoin: "round",
        className: "eb-route-line",
      }).addTo(layer);
    }

    fitActiveRoute();
    const settleTimer = window.setTimeout(() => fitActiveRoute(), 280);
    return () => window.clearTimeout(settleTimer);
  }, [destination, route, markers, fitActiveRoute]);

  // Draw red/amber warning zones and markers for risky spots along the active route.
  useEffect(() => {
    const layer = riskLayer.current;
    if (!layer) return;
    layer.clearLayers();
    riskMarkers.current.clear();
    if (!activeRisks.length) return;

    for (const r of activeRisks) {
      const color = r.level === "high" ? "#dc2626" : "#d97706";
      L.circle([r.lat, r.lng], {
        radius: r.level === "high" ? 900 : 450,
        color,
        weight: 3,
        dashArray: "6 6",
        fillColor: color,
        fillOpacity: 0.22,
      })
        .bindPopup(popup(`⚠️ ${r.title}`, [r.warning, `${copy.tipLabel}: ${r.tip}`]), { maxWidth: 290 })
        .addTo(layer);

      const icon = L.divIcon({
        className: "",
        html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:${color};color:#fff;font-size:17px;font-weight:700;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);">⚠</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -16],
      });
      const marker = L.marker([r.lat, r.lng], { icon, title: r.title, alt: r.title })
        .bindTooltip(`⚠ ${r.title}`, { direction: "top", offset: [0, -14] })
        .bindPopup(popup(`⚠️ ${r.title}`, [r.warning, `${copy.tipLabel}: ${r.tip}`]), { maxWidth: 290 })
        .addTo(layer);
      riskMarkers.current.set(r.id, marker);
    }
  }, [activeRisks, copy.tipLabel]);

  // Re-zoom immediately when the voice panel minimizes so the map fills and focuses the route.
  const prevVoiceExpanded = useRef(voiceExpanded);
  useEffect(() => {
    const collapsed = prevVoiceExpanded.current && !voiceExpanded;
    prevVoiceExpanded.current = voiceExpanded;
    if (!collapsed || !destination) return;
    const t1 = window.setTimeout(() => fitActiveRoute(), 140);
    const t2 = window.setTimeout(() => fitActiveRoute(), 450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [voiceExpanded, destination, fitActiveRoute]);

  const focusRisk = useCallback((risk: RouteRisk) => {
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize();
    map.flyTo([risk.lat, risk.lng], 15, { duration: 0.7 });
    riskMarkers.current.get(risk.id)?.openPopup();
  }, []);

  return (
    <div className="space-y-3">
      <div className="relative">
        <div
          ref={boxRef}
          data-testid="map"
          className={`isolate z-0 h-[60vh] min-h-96 w-full overflow-hidden rounded-3xl border-2 border-border ${picking ? "cursor-crosshair" : ""}`}
        />

        {destination && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[400] flex flex-wrap items-center justify-between gap-2">
            <div className="rounded-2xl border border-border bg-card/95 px-3.5 py-2 text-sm font-semibold text-foreground shadow-md backdrop-blur">
              {destination.name} · {copy.routeHint}
            </div>
            <button
              type="button"
              onClick={fitActiveRoute}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-lg hover:opacity-95 focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
            >
              <LocateFixed className="size-4" aria-hidden />
              {copy.zoomBtn}
            </button>
          </div>
        )}
      </div>

      {activeRisks.length > 0 && (
        <section
          aria-label={copy.riskHeader}
          className="space-y-2.5 rounded-3xl border-2 border-amber-500/70 bg-amber-50/90 p-4 text-amber-950 shadow-sm dark:bg-amber-950/40 dark:text-amber-50"
        >
          <div className="flex items-center gap-2 text-base font-bold">
            <AlertTriangle className="size-5 shrink-0 text-red-600 dark:text-amber-400" aria-hidden />
            <span>{copy.riskHeader}</span>
          </div>
          <div className="space-y-2">
            {activeRisks.map((risk) => {
              const high = risk.level === "high";
              return (
                <button
                  key={risk.id}
                  type="button"
                  onClick={() => focusRisk(risk)}
                  className={`block w-full rounded-2xl border-2 p-3 text-left transition hover:opacity-95 focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring ${
                    high
                      ? "border-red-500/80 bg-red-50 text-red-950 dark:bg-red-950/60 dark:text-red-50"
                      : "border-amber-500/70 bg-white/90 text-amber-950 dark:bg-amber-900/40 dark:text-amber-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-bold">{risk.title}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                        high
                          ? "bg-red-600 text-white"
                          : "bg-amber-500 text-amber-950"
                      }`}
                    >
                      {high ? copy.highRisk : copy.caution}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-snug opacity-95">{risk.warning}</p>
                  <p className="mt-1.5 text-sm font-semibold">
                    {copy.tipLabel}: {risk.tip}
                  </p>
                  <span className="mt-1 inline-block text-xs font-semibold underline opacity-80">
                    {copy.tapZoom}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
