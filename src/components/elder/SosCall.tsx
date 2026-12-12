import { Link } from "@tanstack/react-router";
import { Ambulance, Clock, Hospital, Phone, PhoneForwarded, PhoneOff, Siren, TriangleAlert, UserPlus, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { stampLabel, type AlertType } from "@/elder/alerts";
import { PICKUP_RING_SECONDS, callText, personaFor, pickupStep, roleOf } from "@/elder/emergency-call";
import { COIMBATORE, kmLabel, type LatLng } from "@/elder/geo";
import { localeOf, type StrKey } from "@/elder/i18n";
import { fetchAddress } from "@/elder/outing";
import { playDisconnectBeep, startRingtone } from "@/elder/ringtone";
import { CUT_PAUSE_MS, ambulanceLadder, callClock, cleanPhone, fill, ladderFor, ringSeconds, type SosMode, type Step } from "@/elder/sos";
import { stopSpeaking } from "@/elder/speech";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { CallSession } from "./CallSession";
import { EmergencyHandoff } from "./EmergencyHandoff";
import { SosModeToggle, useSosMode } from "./SosMode";
import { StepDots } from "./SosSteps";
import { useOuting, type SosReason } from "./outing-context";
import { btn } from "./ui";

function dial(phone: string) {
  try {
    window.location.href = `tel:${phone}`;
  } catch {
    // Some browsers refuse tel: links; the on-screen dial button still works.
  }
}

type Phase = "ringing" | "cut" | "ended";
export type EmergencyKind = "sos" | "ambulance";

/** How long the ambulance waits for a GPS fix before deciding without one. */
const LOCATE_WAIT_MS = 4000;

const ROLES: StrKey[] = ["sosRole1", "sosRole2", "sosRole3"];
const OUTING_REASON: Record<SosReason, StrKey> = { missed: "outingSosMissed", zone: "outingSosZone", help: "outingSosHelp" };

export function SosDialog({ kind = "sos" }: { kind?: EmergencyKind }) {
  const { setDialog, contacts, position, t, say, lang } = useApp();
  const { sosInfo, here, gps, logAlert } = useOuting();
  const { mode, setMode, ready } = useSosMode();
  const [pos, setPos] = useState<LatLng | null>(() => {
    if (sosInfo) return { lat: sosInfo.lat, lng: sosInfo.lng };
    if (gps === "live" && here) return { lat: here.lat, lng: here.lng };
    return position;
  });
  const [failed, setFailed] = useState(false);
  const [waited, setWaited] = useState(false);
  const [firedAt, setFiredAt] = useState(0);
  const [address, setAddress] = useState("");
  /** Ambulance only: where the hospital search starts. undefined = still deciding, null = unknown. */
  const [origin, setOrigin] = useState<LatLng | null | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("ringing");
  const [elapsed, setElapsed] = useState(0);
  const [connected, setConnected] = useState(false);
  /** Demo only: the 1-based step that answers this call; 0 until it is drawn. */
  const [target, setTarget] = useState(0);

  // The exact moment the button was pressed.
  useEffect(() => {
    setFiredAt(sosInfo?.time ?? Date.now());
    const id = window.setTimeout(() => setWaited(true), LOCATE_WAIT_MS);
    return () => window.clearTimeout(id);
  }, [sosInfo]);

  useEffect(() => {
    if (kind !== "ambulance" || origin !== undefined || !ready) return;
    if (pos) setOrigin(pos);
    // Without GPS a demo uses the city centre; a real call goes straight to 108.
    else if (failed || waited) setOrigin(mode === "demo" ? COIMBATORE : null);
  }, [kind, origin, ready, pos, failed, waited, mode]);

  const { ladder, sample } = useMemo(() => {
    if (kind === "sos") return ladderFor(contacts, mode);
    return { ladder: origin === undefined ? [] : ambulanceLadder(origin), sample: false };
  }, [kind, contacts, mode, origin]);

  const total = ringSeconds(mode);
  const direct = kind === "ambulance" && ladder.length === 1;
  // Real SOS dialing needs saved contacts; the demo and the ambulance always have someone to call.
  const active =
    ready && (kind === "ambulance" ? ladder.length > 0 : mode === "demo" || ladder.length > 1);
  const step = ladder[index];
  const next = ladder[index + 1];
  const isLast = index >= ladder.length - 1;
  const left = Math.max(0, total - elapsed);
  const alertType: AlertType = kind === "sos" ? "sos" : direct ? "direct108" : "ambulance";

  const nameOf = (s: Step | undefined) =>
    !s ? "" : s.kind === "ambulance" ? t("sosAmbulanceName") : s.name;
  const nextName = nameOf(next);

  const stopRing = useRef<() => void>(() => {});
  const cutTimer = useRef<number | null>(null);
  const dialed = useRef("");
  const clearCutTimer = () => {
    if (cutTimer.current !== null) window.clearTimeout(cutTimer.current);
    cutTimer.current = null;
  };

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setFailed(true);
      return;
    }
    let live = true;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (live) setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        if (live) setFailed(true);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
    return () => {
      live = false;
    };
  }, []);

  const shown = pos ?? (failed || waited ? COIMBATORE : null);
  const shownLat = shown?.lat;
  const shownLng = shown?.lng;

  // Readable street address for the pin.
  useEffect(() => {
    if (shownLat === undefined || shownLng === undefined) return;
    const ctl = new AbortController();
    fetchAddress({ lat: shownLat, lng: shownLng }, lang, ctl.signal)
      .then((line) => {
        if (!ctl.signal.aborted) setAddress(line);
      })
      .catch(() => {
        // Offline: the coordinates and map link are still shown.
      });
    return () => ctl.abort();
  }, [shownLat, shownLng, lang]);

  // Keep this alert in the recent list; it is updated as the location and address arrive.
  const firstHospital = ladder[0]?.kind === "hospital" ? ladder[0].name : "";
  useEffect(() => {
    if (!firedAt || !active) return;
    logAlert({
      id: `alert-${firedAt}`,
      type: alertType,
      time: firedAt,
      lat: shownLat ?? null,
      lng: shownLng ?? null,
      address,
      hospital: firstHospital,
    });
  }, [firedAt, active, alertType, shownLat, shownLng, address, firstHospital, logAlert]);

  const announceFirst = () => {
    const first = ladder[0];
    if (!first) return;
    if (direct) say(t("ambDirectBanner"));
    else if (first.kind === "hospital")
      say(
        fill(t("ambCallingSay"), {
          name: first.name,
          km: kmLabel(first.meters),
          next: nameOf(ladder[1]),
        }),
      );
    else say(fill(t("sosCallingSay"), { name: nameOf(first), next: nameOf(ladder[1]) }));
  };
  const announceFirstRef = useRef(announceFirst);
  useLayoutEffect(() => {
    announceFirstRef.current = announceFirst;
  });

  // Each step: ring on screen (demo) or open the phone dialer (real), and count the seconds.
  useEffect(() => {
    if (!active) return;
    const s = ladder[index];
    if (!s) return;
    setPhase("ringing");
    setElapsed(0);
    setConnected(false);
    if (index === 0) announceFirstRef.current();
    let stop = () => {};
    if (mode === "demo") {
      dialed.current = "";
      stop = startRingtone();
    } else {
      const key = `${index}:${s.phone}`;
      if (dialed.current !== key) {
        dialed.current = key;
        dial(s.phone);
      }
    }
    stopRing.current = stop;
    const id = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => {
      window.clearInterval(id);
      stop();
    };
  }, [active, index, ladder, mode]);

  const go = () => {
    cutTimer.current = null;
    setElapsed(0);
    setIndex(index + 1);
  };

  /** Cut the current call, announce it, and move to the next step after `pause` ms. */
  const cutAndNext = (pause: number) => {
    if (!active || isLast) return;
    clearCutTimer();
    stopRing.current();
    setConnected(false);
    if (mode === "demo") playDisconnectBeep();
    say(fill(t("sosAutoNextSay"), { prev: nameOf(step), next: nextName }));
    if (pause > 0) {
      setPhase("cut");
      cutTimer.current = window.setTimeout(go, pause);
    } else go();
  };
  const cutRef = useRef(cutAndNext);
  useLayoutEffect(() => {
    cutRef.current = cutAndNext;
  });

  // Demo: one of the first three steps answers by itself. Drawn once per call, in an effect.
  useEffect(() => {
    if (active && mode === "demo" && target === 0) setTarget(pickupStep(ladder.length));
  }, [active, mode, target, ladder.length]);

  // The answering step rings briefly, then connects with nothing to press.
  useEffect(() => {
    if (!active || mode !== "demo" || connected || phase !== "ringing" || target === 0) return;
    if (index + 1 < target || elapsed < PICKUP_RING_SECONDS) return;
    stopRing.current();
    stopSpeaking();
    setElapsed(0);
    setConnected(true);
  }, [active, mode, connected, phase, target, index, elapsed]);

  // Nobody answered in time.
  useEffect(() => {
    if (!active || connected || phase !== "ringing" || elapsed < total) return;
    if (!isLast) cutRef.current(mode === "demo" ? CUT_PAUSE_MS : 0);
    else if (mode === "demo") {
      stopRing.current();
      setPhase("ended");
    }
  }, [active, connected, elapsed, isLast, mode, phase, total]);

  // Real mode: the browser cannot hang up a SIM call, so coming back to the app means "call the next one".
  useEffect(() => {
    if (mode !== "real") return;
    const onVis = () => {
      if (document.visibilityState === "visible") cutRef.current(0);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [mode]);

  useEffect(
    () => () => {
      if (cutTimer.current !== null) window.clearTimeout(cutTimer.current);
    },
    [],
  );

  const close = () => {
    clearCutTimer();
    stopRing.current();
    stopSpeaking();
    setDialog("none");
  };
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const skip = () => {
    if (phase === "cut") {
      // Already announced: just drop the pause.
      clearCutTimer();
      setElapsed(0);
      setIndex(index + 1);
    } else cutAndNext(0);
  };

  const switchMode = (m: SosMode) => {
    if (m === mode) return;
    clearCutTimer();
    stopRing.current();
    stopSpeaking();
    setElapsed(0);
    setPhase("ringing");
    setConnected(false);
    setIndex(0);
    setTarget(0);
    setMode(m);
  };

  // Family number for the message: the contact being called, else the first saved one.
  const firstSaved = cleanPhone(contacts.find((c) => cleanPhone(c.phone) !== "")?.phone ?? "");
  const sharePhone =
    kind === "sos" && !sample && step?.kind === "contact" ? step.phone : firstSaved;
  const isAmbulance = step?.kind === "ambulance";
  const persona = step ? personaFor(step) : "dispatcher";
  const roleLabel = !step
    ? ""
    : step.kind === "ambulance"
      ? t("sosAmbulanceName")
      : step.kind === "hospital"
        ? `${t(step.slot === 1 ? "ambNearest" : "ambSecond")} — ${kmLabel(step.meters)} km`
        : t(ROLES[step.slot - 1] ?? "sosRole3");

  const dots =
    kind === "sos"
      ? [1, 2, 3, 4].map((slot) => ({
          slot,
          idx: ladder.findIndex((s) => s.slot === slot),
          label: slot === 4 ? "108" : fill(t("sosContactN"), { n: slot }),
        }))
      : ladder.map((s, i) => ({
          slot: s.slot,
          idx: i,
          label: s.kind === "hospital" ? fill(t("ambHospitalN"), { n: s.slot }) : "108",
        }));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eb-sos-title"
      data-testid="sos-escalation"
      data-kind={kind}
      data-mode={mode}
      data-alert={active ? alertType : ""}
      className="fixed inset-0 z-[1200] overflow-y-auto bg-black text-white"
    >
      <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-4 p-4 sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 id="eb-sos-title" className="flex min-w-0 items-center gap-2 text-3xl font-bold">
            {kind === "sos" ? (
              <Siren className="size-9 shrink-0 text-red-500" aria-hidden />
            ) : (
              <Ambulance className="size-9 shrink-0 text-red-500" aria-hidden />
            )}
            <span className="truncate">{t(kind === "sos" ? "sosTitle" : "ambTitle")}</span>
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label={t("close")}
            className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white"
          >
            <X className="size-8" aria-hidden />
          </button>
        </div>

        {firedAt > 0 && (
          <p
            data-testid="em-triggered"
            className="flex items-center gap-2 rounded-2xl bg-red-700 px-4 py-3 text-lg font-bold tabular-nums"
          >
            <Clock className="size-6 shrink-0" aria-hidden />
            <span>{fill(t("emTriggeredAt"), { time: stampLabel(firedAt, localeOf(lang)) })}</span>
          </p>
        )}

        {direct && (
          <p
            role="alert"
            data-testid="amb-direct"
            className="flex items-start gap-3 rounded-2xl bg-yellow-300 p-4 text-xl font-bold text-black"
          >
            <TriangleAlert className="mt-0.5 size-7 shrink-0" aria-hidden />
            <span>{t("ambDirectBanner")}</span>
          </p>
        )}

        {sosInfo && (
          <div
            data-testid="sos-outing"
            className="grid gap-1 rounded-2xl border-2 border-red-500 bg-red-950 p-4 text-lg"
          >
            <p className="font-bold text-red-200">
              {t("outingSosTitle")}: {t(OUTING_REASON[sosInfo.reason])}
            </p>
            <p className="font-bold break-words">{sosInfo.place}</p>
          </div>
        )}

        <SosModeToggle mode={mode} onChange={switchMode} dark />
        <p className="text-base font-bold text-yellow-200" data-testid="sos-mode-note">
          {t(mode === "demo" ? "sosDemoNote" : "sosRealNote")}
        </p>

        <StepDots
          dots={dots}
          index={index}
          active={active}
          label={t(kind === "sos" ? "sosTitle" : "ambTitle")}
        />

        {!ready ? null : !active || !step ? (
          kind === "ambulance" ? (
            <div className="grid gap-3">
              <p className="text-xl font-bold" role="status">
                {t("sosLocating")}
              </p>
              <a href="tel:108" className={cn(btn.danger, "min-h-20 text-2xl")}>
                <Ambulance aria-hidden />
                <span>{t("call108")}</span>
              </a>
            </div>
          ) : (
            <div className="grid gap-3">
              <p className="text-xl font-bold">{t("noFamily")}</p>
              <Link
                to="/caregiver"
                onClick={() => setDialog("none")}
                className={cn(btn.primary, "min-h-16 text-xl")}
              >
                <UserPlus aria-hidden />
                <span>{t("addFamily")}</span>
              </Link>
              <a href="tel:108" className={cn(btn.danger, "min-h-20 text-2xl")}>
                <Ambulance aria-hidden />
                <span>{t("call108")}</span>
              </a>
            </div>
          )
        ) : (
          <>
            <div
              data-testid="sos-call"
              className="grid justify-items-center gap-2 rounded-3xl border-4 border-yellow-300 bg-neutral-900 p-5 text-center"
            >
              <div className="relative my-5 flex size-32 items-center justify-center">
                {phase === "ringing" && !connected && (
                  <span
                    className="absolute inset-5 animate-ping rounded-full bg-green-500/50 motion-reduce:animate-none"
                    aria-hidden
                  />
                )}
                <span
                  className={cn(
                    "relative flex size-28 items-center justify-center rounded-full text-5xl font-bold text-white",
                    phase === "cut" ? "bg-red-600" : "bg-green-600",
                  )}
                  aria-hidden
                >
                  {phase === "cut" ? (
                    <PhoneOff className="size-14" />
                  ) : isAmbulance ? (
                    <Ambulance className="size-14" />
                  ) : step.kind === "hospital" ? (
                    <Hospital className="size-14" />
                  ) : (
                    (Array.from(step.name.trim())[0] ?? "?").toUpperCase()
                  )}
                </span>
              </div>
              <p className="text-sm font-bold uppercase text-neutral-300" data-testid="sos-role">
                {roleLabel}
                {sample && !isAmbulance ? ` · ${t("sosSample")}` : ""}
              </p>
              <p className="max-w-full text-4xl font-bold break-words" data-testid="sos-call-name">
                {nameOf(step)}
              </p>
              <p className="text-2xl font-bold tabular-nums">{step.phone}</p>
              {connected ? (
                <p role="timer" data-testid="sos-call-status" className="text-2xl font-bold text-green-300 tabular-nums">
                  {callText(lang, roleOf(persona) === "family" ? "connectedFamily" : "connectedAmbulance")} · {callClock(elapsed)}
                </p>
              ) : phase === "cut" ? (
                <p
                  role="status"
                  data-testid="sos-call-status"
                  className="rounded-2xl bg-red-700 px-4 py-2 text-2xl font-bold"
                >
                  {t("sosAutoCut")}
                </p>
              ) : phase === "ended" ? (
                <p role="status" data-testid="sos-call-status" className="text-xl font-bold">
                  {t("sosDemoEnd")}
                </p>
              ) : (
                <p
                  role="timer"
                  data-testid="sos-call-status"
                  className="text-2xl font-bold text-green-300 tabular-nums"
                >
                  {mode === "real" && isLast
                    ? t("sosFinalStep")
                    : `${t(mode === "demo" ? "sosRinging" : "sosCallingNow")} ${callClock(elapsed)}`}
                </p>
              )}
              {!connected && !isLast && phase === "ringing" && (
                <p className="w-full text-lg font-bold" data-testid="sos-countdown">
                  {fill(t("sosCountdown"), { next: nextName, s: left })}
                  <span
                    className="mt-2 block h-3 overflow-hidden rounded-full bg-neutral-700"
                    aria-hidden
                  >
                    <span
                      className="block h-full bg-yellow-300 transition-all"
                      style={{ width: `${(left / total) * 100}%` }}
                    />
                  </span>
                </p>
              )}
            </div>

            {connected && (
              <CallSession key={index} persona={persona} desk={nameOf(step)} address={address} firedAt={firedAt} pos={shown} />
            )}

            <div className="grid gap-3">
              <button
                type="button"
                onClick={close}
                data-testid="sos-end"
                className={cn(
                  "flex min-h-24 items-center justify-center gap-3 rounded-3xl px-4 text-center text-2xl font-bold",
                  mode === "demo" ? "bg-red-600 text-white" : "bg-green-500 text-black",
                )}
              >
                {mode === "demo" ? <PhoneOff className="size-8 shrink-0" aria-hidden /> : <Phone className="size-8 shrink-0" aria-hidden />}
                <span>{mode === "demo" ? callText(lang, "endCall") : t("sosSafe")}</span>
              </button>
              {!isLast && !connected && (
                <button
                  type="button"
                  onClick={skip}
                  className="flex min-h-24 items-center justify-center gap-3 rounded-3xl border-2 border-white bg-neutral-900 px-4 text-center text-2xl font-bold text-white"
                >
                  <PhoneForwarded className="size-8 shrink-0" aria-hidden />
                  <span>{t("sosCutNext")}</span>
                </button>
              )}
              {(!sample || isAmbulance) && (
                <a
                  href={`tel:${step.phone}`}
                  onClick={() => stopRing.current()}
                  data-testid="sos-dial-real"
                  className="flex min-h-12 items-center justify-center gap-2 justify-self-center rounded-2xl border-2 border-white px-4 text-base font-bold"
                >
                  <Phone className="size-5 shrink-0" aria-hidden />
                  <span>
                    {t("sosDialReal")} — {step.phone}
                  </span>
                </a>
              )}
            </div>
          </>
        )}

        <EmergencyHandoff
          type={alertType}
          firedAt={firedAt}
          pos={shown}
          fallback={!pos && shown !== null}
          address={address}
          phone={sharePhone}
          demo={mode === "demo"}
          shared={active}
          onLeave={close}
        />
      </div>
    </div>
  );
}
