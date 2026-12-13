import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpDown,
  BedDouble,
  Car,
  Footprints,
  LocateFixed,
  MapPinPlus,
  Map as MapIcon,
  Navigation,
  TriangleAlert,
  X,
} from "lucide-react";
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useApp } from "@/components/elder/AppProvider";
import type { MapMarker, MapZone } from "@/components/elder/MapView";
import { PageTitle, Pill, btn, cardCls } from "@/components/elder/ui";
import { TouristGuidance } from "@/components/elder/TouristGuidance";
import {
  CHAIN_PHARMACY_PINS,
  HOSPITALS,
  HOTELS,
  RISK_ZONES,
  emergencyText,
  entranceText,
} from "@/elder/data";
import { COIMBATORE, distanceMeters, kmLabel, zonesContaining, type LatLng } from "@/elder/geo";
import { guidanceForText, guidanceSpeech } from "@/elder/guidance";
import { VISIT_PLACES, lowLightLabel } from "@/elder/places";
import { placeDetails } from "@/elder/place-details";
import {
  fetchRoute,
  googleNavUrl,
  resolveDestination,
  routeMinutes,
  type Destination,
  type RoadRoute,
} from "@/elder/routes";
import { cn } from "@/lib/utils";

const MapView = lazy(() => import("@/components/elder/MapView"));

const TITLE = "Safety Map of Coimbatore — ElderBuddy";
const DESC =
  "Hospitals, senior-friendly hotels and risk zones on one map, with spoken walk alerts when you come near a place to be careful.";

// `to` is the place a spoken "show route" command asked for.
type MapSearch = { focus?: string; to?: string };

type RouteView =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "failed"; destination: Destination; fromCentre: boolean }
  | { status: "ready"; destination: Destination; road: RoadRoute; fromCentre: boolean };

const NO_ROUTE: LatLng[] = [];

/** Opens Uber app (or mobile web) with current GPS as pickup and the destination pre-filled. */
function uberBookingUrl(dest: Destination): string {
  const params = new URLSearchParams({
    action: "setPickup",
    pickup: "my_location",
    "dropoff[nickname]": dest.name,
    "dropoff[formatted_address]": dest.name,
  });
  if (typeof dest.lat === "number" && typeof dest.lng === "number") {
    params.set("dropoff[latitude]", String(dest.lat));
    params.set("dropoff[longitude]", String(dest.lng));
  }
  return `https://m.uber.com/ul/?${params.toString()}`;
}

/** One GPS reading; null when location is denied, missing or slow. */
function locateOnce(): Promise<LatLng | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}

export const Route = createFileRoute("/map")({
  validateSearch: (search: Record<string, unknown>): MapSearch => {
    const focus = search["focus"];
    const to = search["to"];
    return {
      ...(typeof focus === "string" && focus ? { focus } : {}),
      ...(typeof to === "string" && to ? { to } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapPage,
});

/** Points about 60 m apart from the city centre through every zone, for the indoor walk test. */
function walkPath(stops: LatLng[]): LatLng[] {
  const path: LatLng[] = [];
  let from = COIMBATORE;
  for (const to of stops) {
    const n = Math.max(1, Math.round(distanceMeters(from, to) / 60));
    for (let i = 1; i <= n; i++) {
      path.push({
        lat: from.lat + ((to.lat - from.lat) * i) / n,
        lng: from.lng + ((to.lng - from.lng) * i) / n,
      });
    }
    from = to;
  }
  return path;
}

type HotelFilter = "all" | "ground" | "lift";

function MapPage() {
  const { t, lang, say, spots, addSpot, position, setPosition, lastContext, setTravelContext, reply } = useApp();
  const { focus, to } = Route.useSearch();
  const navigate = Route.useNavigate();
  const idx = lang === "en" ? 0 : lang === "ta" ? 1 : lang === "hi" ? 3 : 2;

  const [tracking, setTracking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [hotelFilter, setHotelFilter] = useState<HotelFilter>("all");
  const [picking, setPicking] = useState(false);
  const [spotName, setSpotName] = useState("");
  const [alert, setAlert] = useState("");
  const [gpsError, setGpsError] = useState(false);

  const zones = useMemo<MapZone[]>(
    () => [
      ...RISK_ZONES.map((z) => ({
        id: z.id,
        lat: z.lat,
        lng: z.lng,
        radius: z.radius,
        kind: "risk" as const,
        title: z.name[idx],
        note: z.note[idx],
      })),
      ...spots.map((s) => ({
        id: s.id,
        lat: s.lat,
        lng: s.lng,
        radius: s.radius,
        kind: "spot" as const,
        title: s.name,
        note: t("familySpot"),
      })),
    ],
    [idx, spots, t],
  );

  const markers = useMemo<MapMarker[]>(
    () => [
      ...HOSPITALS.map((h) => ({
        id: h.id,
        lat: h.lat,
        lng: h.lng,
        kind: h.ramp ? ("hospital" as const) : ("hospital-red" as const),
        title: h.name,
        lines: [entranceText(h, lang), emergencyText(h, lang)],
        phone: h.phone,
        callLabel: t("ambulance"),
      })),
      ...HOTELS.filter(
        (h) => hotelFilter === "all" || (hotelFilter === "ground" ? h.groundRooms : h.lift),
      ).map((h) => ({
        id: h.id,
        lat: h.lat,
        lng: h.lng,
        kind: "hotel" as const,
        title: h.name,
        lines: [
          h.area,
          ...(h.groundRooms ? [t("groundRooms")] : []),
          ...(h.lift ? [t("hasLift")] : []),
        ],
        phone: h.phone,
        callLabel: t("callHotel"),
      })),
      ...CHAIN_PHARMACY_PINS.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        kind: "pharmacy" as const,
        title: p.name,
        lines: [p.where],
        phone: p.phone,
        callLabel: t("callPharmacy"),
      })),
      ...VISIT_PLACES.map((p) => {
        const d = placeDetails(p, lang);
        return {
          id: p.id,
          lat: p.lat,
          lng: p.lng,
          kind: "place" as const,
          title: p.name,
          lines: [
            p.area,
            `${t("placeTimings")}: ${d.timings}`,
            `${t("placeQuiet")}: ${d.quiet}`,
            `${t("placeRisks")}: ${d.risks.join(", ")}`,
            `${t("placeLowLight")}: ${lowLightLabel(p.lowLight, lang)}`,
          ],
        };
      }),
    ],
    [hotelFilter, lang, t],
  );

  // Spoken route: find the place, get the road route from the user's location, draw and read it out.
  const [routeView, setRouteView] = useState<RouteView>({ status: "idle" });
  const routeDeps = useRef({ position, setPosition, say, t, lang, lastContext, setTravelContext });
  useLayoutEffect(() => {
    routeDeps.current = { position, setPosition, say, t, lang, lastContext, setTravelContext };
  });
  useEffect(() => {
    if (to === undefined) {
      setRouteView({ status: "idle" });
      return;
    }
    let cancelled = false;
    setRouteView({ status: "loading" });
    void (async () => {
      const gps = routeDeps.current.position ?? (await locateOnce());
      if (cancelled) return;
      if (gps && !routeDeps.current.position) routeDeps.current.setPosition(gps);
      const from = gps ?? COIMBATORE;
      const destination = await resolveDestination(to, from);
      if (cancelled) return;
      const { say: speakNow, t: text } = routeDeps.current;
      if (!destination) {
        setRouteView({ status: "notFound" });
        speakNow(text("placeNotFound"));
        return;
      }
      const remembered = routeDeps.current.lastContext?.placeName === destination.name ? routeDeps.current.lastContext : null;
      const guidance = remembered ?? guidanceForText(to, gps, routeDeps.current.lang);
      if (guidance && !remembered) routeDeps.current.setTravelContext(guidance);
      const spokenGuidance = guidance ? ` ${guidanceSpeech(guidance, routeDeps.current.lang)}` : "";
      try {
        const road = await fetchRoute(from, destination);
        if (cancelled) return;
        setRouteView({ status: "ready", destination, road, fromCentre: !gps });
        speakNow(
          text("routeSpoken")
            .replace("{name}", destination.name)
            .replace("{km}", kmLabel(road.meters))
            .replace("{min}", String(routeMinutes(road.seconds))) + spokenGuidance,
        );
      } catch {
        if (cancelled) return;
        setRouteView({ status: "failed", destination, fromCentre: !gps });
        speakNow(text("routeFailed") + spokenGuidance);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [to]);
  const routeDestination =
    routeView.status === "ready" || routeView.status === "failed" ? routeView.destination : null;

  // Real GPS
  useEffect(() => {
    if (!tracking) return;
    if (!("geolocation" in navigator)) {
      setGpsError(true);
      setTracking(false);
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGpsError(false);
        setPosition({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        setGpsError(true);
        setTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [tracking, setPosition]);

  // Simulated walk for indoor testing
  const zonesRef = useRef(zones);
  useLayoutEffect(() => {
    zonesRef.current = zones;
  });
  useEffect(() => {
    if (!simulating) return;
    const path = walkPath(zonesRef.current);
    let i = 0;
    setPosition(COIMBATORE);
    const timer = window.setInterval(() => {
      const next = path[i % path.length];
      if (next) setPosition(next);
      i += 1;
    }, 700);
    return () => window.clearInterval(timer);
  }, [simulating, setPosition]);

  // Spoken proximity warnings: once each time a zone is entered.
  const inside = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!position || (!tracking && !simulating)) return;
    const now = zonesContaining(position, zones);
    const entered = now.find((id) => !inside.current.has(id));
    inside.current = new Set(now);
    if (!entered) return;
    const zone = zones.find((z) => z.id === entered);
    if (!zone) return;
    const text = `${t("warnNear")} ${zone.title}. ${zone.note}`;
    setAlert(text);
    say(text);
  }, [position, zones, tracking, simulating, say, t]);

  const onPick = (p: LatLng) => {
    addSpot({ ...p, name: spotName.trim() || t("spotDefault"), radius: 150 });
    setPicking(false);
    setSpotName("");
  };

  return (
    <div className="flex flex-col gap-4">
      <PageTitle icon={<MapIcon aria-hidden />}>{t("map")}</PageTitle>

      {alert && (
        <div
          role="alert"
          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-3xl bg-emergency p-4 text-xl font-bold text-emergency-foreground"
        >
          <TriangleAlert className="size-9" aria-hidden />
          <span data-testid="walk-alert">{alert}</span>
          <button type="button" onClick={() => setAlert("")} className={cn(btn.outline, "px-4")}>
            <X aria-hidden />
            <span>{t("close")}</span>
          </button>
        </div>
      )}
      {gpsError && (
        <p
          role="alert"
          className="rounded-2xl bg-warning p-4 text-lg font-bold text-warning-foreground"
        >
          {t("gpsDenied")}
        </p>
      )}

      {/* Map sits right at the top so the zoomed route and risk zones are visible immediately */}
      <ClientOnly fallback={<MapFallback text={t("mapLoading")} />}>
        <Suspense fallback={<MapFallback text={t("mapLoading")} />}>
          <MapView
            markers={markers}
            zones={zones}
            user={position}
            userLabel={t("you")}
            focusId={focus ?? null}
            picking={picking}
            onPick={onPick}
            destination={routeDestination}
            route={routeView.status === "ready" ? routeView.road.points : NO_ROUTE}
          />
        </Suspense>
      </ClientOnly>

      {routeView.status !== "idle" && (
        <section
          className={cn(cardCls, "flex flex-col gap-3 border-primary")}
          aria-live="polite"
          data-testid="route-panel"
        >
          {routeView.status === "loading" && (
            <p className="text-xl font-bold">{t("routeLoading")}</p>
          )}
          {routeView.status === "notFound" && (
            <p
              role="alert"
              className="rounded-2xl bg-warning p-4 text-lg font-bold text-warning-foreground"
            >
              {t("placeNotFound")}
            </p>
          )}
          {routeDestination && (
            <h2 className="text-2xl font-bold leading-tight">
              <span className="block text-lg text-muted-foreground">{t("routeTo")}</span>
              <span data-testid="route-destination">{routeDestination.name}</span>
            </h2>
          )}
          {routeView.status === "ready" && (
            <p className="text-3xl font-bold" data-testid="route-summary">
              {kmLabel(routeView.road.meters)} {t("kmUnit")} ·{" "}
              {routeMinutes(routeView.road.seconds)} {t("minUnit")}
            </p>
          )}
          {routeView.status === "failed" && (
            <p
              role="alert"
              className="rounded-2xl bg-warning p-4 text-lg font-bold text-warning-foreground"
            >
              {t("routeFailed")}
            </p>
          )}
          {(routeView.status === "ready" || routeView.status === "failed") &&
            routeView.fromCentre && (
              <p className="text-lg text-muted-foreground">{t("routeFromCentre")}</p>
            )}
          {routeDestination && !reply && lastContext?.placeName === routeDestination.name && (
            <TouristGuidance />
          )}
          {routeDestination && (
            <div className="grid gap-3 sm:grid-cols-2">
              <a
                href={googleNavUrl(routeDestination)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(btn.safe, "min-h-20 w-full text-xl [&_svg]:size-8")}
              >
                <Navigation aria-hidden />
                <span>{t("startNav")}</span>
              </a>
              <a
                href={uberBookingUrl(routeDestination)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl bg-neutral-950 px-5 py-4 text-xl font-bold text-white shadow-md transition-colors hover:bg-neutral-800 focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring [&_svg]:size-8"
              >
                <Car aria-hidden />
                <span>Book Uber</span>
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={() => void navigate({ to: ".", search: {} })}
            className={cn(btn.outline, "w-full")}
          >
            <X aria-hidden />
            <span>{t("close")}</span>
          </button>
        </section>
      )}

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-base font-bold">
        <Legend cls="bg-safe" label={t("legendHospital")} />
        <Legend cls="bg-emergency" label={t("legendHospitalRed")} />
        <Legend cls="bg-primary" label={t("legendHotel")} />
        <Legend cls="bg-mic" label={t("legendPharmacy")} />
        <Legend cls="bg-warning" label={t("legendPlace")} />
        <Legend cls="border-2 border-emergency bg-emergency/30" label={t("riskZone")} />
        <Legend cls="border-2 border-warning bg-warning/40" label={t("familySpot")} />
      </ul>

      <div className="flex flex-wrap gap-2">
        <Pill
          active={tracking}
          onClick={() => {
            setSimulating(false);
            setTracking((v) => !v);
          }}
          icon={<LocateFixed aria-hidden />}
        >
          {t("trackMe")}: {tracking ? t("on") : t("off")}
        </Pill>
        <Pill
          active={simulating}
          onClick={() => {
            setTracking(false);
            inside.current = new Set();
            setSimulating((v) => !v);
          }}
          icon={<Footprints aria-hidden />}
        >
          {t("simulateWalk")}: {simulating ? t("on") : t("off")}
        </Pill>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t("hotels")}>
        <Pill
          active={hotelFilter === "all"}
          onClick={() => setHotelFilter("all")}
          icon={<BedDouble aria-hidden />}
        >
          {t("hotelsAll")}
        </Pill>
        <Pill
          active={hotelFilter === "ground"}
          onClick={() => setHotelFilter("ground")}
          icon={<BedDouble aria-hidden />}
        >
          {t("hotelsGround")}
        </Pill>
        <Pill
          active={hotelFilter === "lift"}
          onClick={() => setHotelFilter("lift")}
          icon={<ArrowUpDown aria-hidden />}
        >
          {t("hotelsLift")}
        </Pill>
      </div>

      <section className={cardCls}>
        <h2 className="text-2xl font-bold">{t("addSpot")}</h2>
        {picking ? (
          <p
            role="status"
            className="mt-2 rounded-2xl bg-warning p-4 text-xl font-bold text-warning-foreground"
          >
            {t("tapMapSpot")}
          </p>
        ) : null}
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input
            value={spotName}
            onChange={(e) => setSpotName(e.target.value)}
            aria-label={t("spotName")}
            placeholder={t("spotName")}
            maxLength={60}
            className="min-h-14 min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-lg focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
          />
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            className={picking ? btn.outline : btn.primary}
          >
            {picking ? <X aria-hidden /> : <MapPinPlus aria-hidden />}
            <span>{picking ? t("cancel") : t("addSpot")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

function MapFallback({ text }: { text: string }) {
  return (
    <div className="flex h-[60vh] min-h-96 w-full items-center justify-center rounded-3xl border-2 border-border bg-secondary text-xl font-bold">
      {text}
    </div>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={cn("size-5 shrink-0 rounded-full", cls)} aria-hidden />
      <span>{label}</span>
    </li>
  );
}
