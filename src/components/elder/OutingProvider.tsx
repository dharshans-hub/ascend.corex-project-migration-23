import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { ALERTS_KEY, parseAlerts, upsertAlert, type AlertEntry } from "@/elder/alerts";
import { COIMBATORE, distanceMeters, type LatLng } from "@/elder/geo";
import {
  CHECKIN_SECONDS,
  DEFAULT_RADIUS,
  GPS_OPTIONS,
  REGEOCODE_M,
  checkInDue,
  coordsLabel,
  fetchAddress,
  hospitalWithin,
  landmarkNear,
  leftSafeZone,
} from "@/elder/outing";
import { stopSpeaking } from "@/elder/speech";

import { useApp } from "./AppProvider";
import {
  OutingContext,
  type Fix,
  type GpsState,
  type Monitor,
  type OutingAlert,
  type OutingCtx,
  type SosInfo,
  type SosReason,
} from "./outing-context";

export function OutingProvider({ children }: { children: ReactNode }) {
  const { lang, t, say, dialog, setDialog } = useApp();
  const [wanted, setWanted] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [gps, setGps] = useState<GpsState>("locating");
  const [busy, setBusy] = useState(false);
  const [fix, setFix] = useState<Fix | null>(null);
  const [fallbackAt, setFallbackAt] = useState(0);
  const [address, setAddress] = useState("");
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [monitor, setMonitor] = useState<Monitor | null>(null);
  const [alert, setAlert] = useState<OutingAlert | null>(null);
  const [now, setNow] = useState(0);
  const [sosInfo, setSosInfo] = useState<SosInfo | null>(null);
  const [alerts, setAlerts] = useState<AlertEntry[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ALERTS_KEY);
      const saved: unknown = raw ? JSON.parse(raw) : null;
      setAlerts(parseAlerts(saved));
    } catch {
      // Unreadable history: start a fresh list.
    }
  }, []);

  const logAlert = useCallback((entry: AlertEntry) => {
    setAlerts((prev) => {
      const next = upsertAlert(prev, entry);
      try {
        window.localStorage.setItem(ALERTS_KEY, JSON.stringify(next));
      } catch {
        // Storage full or blocked: the alert still shows for this visit.
      }
      return next;
    });
  }, []);

  // Continuous GPS, started once the home card asks for it.
  useEffect(() => {
    if (!wanted) return;
    const fail = () => {
      setBusy(false);
      setFallbackAt(Date.now());
      // A passing timeout keeps the last real fix; only a first failure shows the fallback.
      setGps((g) => (g === "live" ? g : "fallback"));
    };
    if (!("geolocation" in navigator)) {
      fail();
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setBusy(false);
        setFix({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null,
          time: Date.now(),
        });
        setGps("live");
      },
      fail,
      GPS_OPTIONS,
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [wanted, nonce]);

  const here = useMemo<Fix | null>(() => {
    if (gps === "live" && fix) return fix;
    if (gps === "fallback") return { ...COIMBATORE, accuracy: null, time: fallbackAt };
    return null;
  }, [gps, fix, fallbackAt]);

  // Street address from OpenStreetMap, looked up again only after real movement.
  const lookedUp = useRef<{ pos: LatLng; key: string } | null>(null);
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!here) return;
    const key = `${lang}:${nonce}:${gps}`;
    const last = lookedUp.current;
    if (last && last.key === key && distanceMeters(last.pos, here) < REGEOCODE_M) return;
    lookedUp.current = { pos: { lat: here.lat, lng: here.lng }, key };
    lookup.current?.abort();
    const ctl = new AbortController();
    lookup.current = ctl;
    fetchAddress(here, lang, ctl.signal)
      .then((line) => {
        if (!ctl.signal.aborted) setAddress(line);
      })
      .catch(() => {
        // Offline or blocked: the card keeps showing coordinates.
        if (!ctl.signal.aborted) setAddress("");
      });
  }, [here, lang, nonce, gps]);
  useEffect(() => () => lookup.current?.abort(), []);

  const landmark = useMemo(() => (here ? landmarkNear(here) : null), [here]);
  const hospital = useMemo(() => (here ? hospitalWithin(here) : null), [here]);
  const moved = monitor && here ? distanceMeters(monitor.start, here) : 0;
  const place = useMemo(() => {
    const parts = [landmark?.name ?? "", address].filter((p) => p !== "");
    if (parts.length) return parts.join(" — ");
    return here ? coordsLabel(here) : "";
  }, [landmark, address, here]);

  const launchSos = useCallback(
    (reason: SosReason) => {
      const p = here ?? COIMBATORE;
      const time = Date.now();
      stopSpeaking();
      setSosInfo({ lat: p.lat, lng: p.lng, place, time, reason });
      setAlert(null);
      setMonitor((m) => (m ? { ...m, lastCheckIn: time } : m));
      setDialog("sos");
    },
    [here, place, setDialog],
  );
  const launchRef = useRef(launchSos);
  useLayoutEffect(() => {
    launchRef.current = launchSos;
  });

  const openAlert = useCallback(() => {
    const n = Date.now();
    setNow(n);
    setAlert({ endsAt: n + CHECKIN_SECONDS * 1000 });
    say(t("outingAskSay"));
  }, [say, t]);
  const openRef = useRef(openAlert);
  useLayoutEffect(() => {
    openRef.current = openAlert;
  });

  // Safe area: leaving it alerts the family at once.
  useEffect(() => {
    if (!monitor || gps !== "live" || !fix) return;
    if (!monitor.anchored) {
      setMonitor({ ...monitor, start: { lat: fix.lat, lng: fix.lng }, anchored: true });
      return;
    }
    const far = distanceMeters(monitor.start, fix);
    if (leftSafeZone(far, radius, fix.accuracy)) {
      if (!monitor.tripped) {
        setMonitor({ ...monitor, tripped: true });
        launchRef.current("zone");
      }
    } else if (monitor.tripped && far <= radius) setMonitor({ ...monitor, tripped: false });
  }, [fix, gps, monitor, radius]);

  const ticking = monitor !== null || alert !== null;
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [ticking]);

  // Periodic "Are you safe?" check-ins, and the 20-second wait for an answer.
  useEffect(() => {
    if (!now) return;
    if (alert) {
      if (now >= alert.endsAt) launchRef.current("missed");
      return;
    }
    if (monitor && dialog === "none" && checkInDue(monitor.lastCheckIn, now)) openRef.current();
  }, [now, alert, monitor, dialog]);

  useEffect(() => {
    if (dialog === "none") setSosInfo(null);
  }, [dialog]);

  const enable = useCallback(() => setWanted(true), []);
  const refresh = useCallback(() => {
    setBusy(true);
    setNonce((n) => n + 1);
  }, []);
  const startMonitor = useCallback(() => {
    const n = Date.now();
    const p = here ?? COIMBATORE;
    setNow(n);
    setMonitor({
      start: { lat: p.lat, lng: p.lng },
      anchored: gps === "live",
      startedAt: n,
      lastCheckIn: n,
      tripped: false,
    });
  }, [here, gps]);
  const stopMonitor = useCallback(() => {
    stopSpeaking();
    setMonitor(null);
    setAlert(null);
  }, []);
  const confirmSafe = useCallback(() => {
    const n = Date.now();
    stopSpeaking();
    setAlert(null);
    setMonitor((m) => (m ? { ...m, lastCheckIn: n } : m));
  }, []);
  const needHelp = useCallback(() => launchSos("help"), [launchSos]);

  const secondsLeft = alert ? Math.max(0, Math.ceil((alert.endsAt - now) / 1000)) : 0;

  const value = useMemo<OutingCtx>(
    () => ({
      enable,
      gps,
      busy,
      here,
      address,
      landmark,
      place,
      refresh,
      radius,
      setRadius,
      monitor,
      moved,
      hospital,
      startMonitor,
      stopMonitor,
      alert,
      secondsLeft,
      simulate: openAlert,
      confirmSafe,
      needHelp,
      sosInfo,
      alerts,
      logAlert,
    }),
    [
      enable,
      gps,
      busy,
      here,
      address,
      landmark,
      place,
      refresh,
      radius,
      monitor,
      moved,
      hospital,
      startMonitor,
      stopMonitor,
      alert,
      secondsLeft,
      openAlert,
      confirmSafe,
      needHelp,
      sosInfo,
      alerts,
      logAlert,
    ],
  );

  return <OutingContext.Provider value={value}>{children}</OutingContext.Provider>;
}
