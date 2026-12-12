import { Check, MapPin, PhoneOff } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { medicalLines, stampLabel } from "@/elder/alerts";
import { isClosingIntent, localCallTurn } from "@/elder/call-engine";
import {
  CALL_LISTEN_SECONDS,
  FAINT_CHECK_SECONDS,
  broadcastText,
  callText,
  confirmText,
  faintBannerText,
  faintDispatchText,
  goodbyeText,
  greetingText,
  helloCheckText,
  personaProfile,
  roleOf,
  type CallCopyKey,
  type CallLine,
  type PatientDetails,
  type Persona,
} from "@/elder/emergency-call";
import { askCallAgent } from "@/elder/gemini";
import type { LatLng } from "@/elder/geo";
import { localeOf, tr, type Lang } from "@/elder/i18n";
import { detectLocalLanguage } from "@/elder/language";
import { coordsLabel, mapsPinUrl } from "@/elder/outing";
import { createRecognition, speakText, stopSpeaking, transcriptOf, type Recognition } from "@/elder/speech";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { useMedicalVault } from "./useMedicalVault";

type Status = "greeting" | "listening" | "checking" | "thinking" | "speaking" | "broadcast" | "ended";
type Row = CallLine & { id: number };
type Props = {
  persona: Persona;
  desk: string;
  address: string;
  pos: LatLng | null;
  firedAt: number;
  onAutoEnd?: () => void;
};

/** Seconds of silence after the elder has already spoken before checking if they fainted. */
const MID_CALL_SILENCE_SECONDS = 12;

/**
 * A connected emergency call that runs automatically:
 * - Greets warmly in the responder's persona (Son / Daughter / Friend / Dispatcher)
 * - Listens and responds without repeating old lines
 * - Detects silence / fainting ("Hello? Hello?" -> 4s check -> Medical ID broadcast -> Ambulance dispatch -> Auto-end)
 * - Ends smoothly when the elder says okay / thank you / bye
 */
export function CallSession({ persona, desk, address, pos, firedAt, onAutoEnd }: Props) {
  const { lang, effectiveKey } = useApp();
  const { record } = useMedicalVault();
  const [callLang, setCallLang] = useState<Lang>(lang);
  const [status, setStatus] = useState<Status>("greeting");
  const [left, setLeft] = useState(CALL_LISTEN_SECONDS);
  const [windowSecs, setWindowSecs] = useState(CALL_LISTEN_SECONDS);
  const [heard, setHeard] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [shared, setShared] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [micOff, setMicOff] = useState(false);
  const [endBanner, setEndBanner] = useState("");

  const detailsFor = (l: Lang): PatientDetails => {
    const m = medicalLines(record, (k) => tr(l, k));
    return {
      name: m.name,
      age: m.age,
      blood: m.blood,
      allergies: m.allergies,
      conditions: m.conditions,
      meds: m.meds,
      devices: m.devices,
      address: address || (pos ? coordsLabel(pos) : tr(l, "emLocationUnknown")),
      time: stampLabel(firedAt, localeOf(l)),
    };
  };

  const live = useRef({ detailsFor, key: effectiveKey, lang, onAutoEnd });
  useLayoutEffect(() => {
    live.current = { detailsFor, key: effectiveKey, lang, onAutoEnd };
  });

  const sessionRef = useRef(0);
  const mountedRef = useRef(false);
  const recRef = useRef<Recognition | null>(null);
  const timersRef = useRef<{ tick: number | null; retry: number | null }>({ tick: null, retry: null });
  const latestTranscriptRef = useRef("");

  useEffect(() => {
    mountedRef.current = true;
    sessionRef.current += 1;
    const session = sessionRef.current;
    const timers = timersRef.current;
    const alive = () => mountedRef.current && session === sessionRef.current;

    let language = live.current.lang;
    let history: Row[] = [];
    let asked: number[] = [];
    let hadSpoken = false;
    let sharedOnce = false;
    let callEnded = false;
    let micDead = false;
    let listeningNow = false;
    let currentWindow = CALL_LISTEN_SECONDS;
    let currentExpire: (() => void) | null = null;

    function stopTick() {
      if (timers.tick !== null) window.clearInterval(timers.tick);
      timers.tick = null;
    }

    function closeMic() {
      listeningNow = false;
      if (timers.retry !== null) window.clearTimeout(timers.retry);
      timers.retry = null;
      const rec = recRef.current;
      recRef.current = null;
      rec?.abort();
    }

    function add(who: CallLine["who"], text: string) {
      history = [...history, { id: history.length, who, text }];
      setRows(history);
    }

    function switchTo(next: Lang | null) {
      if (!next || next === language) return;
      language = next;
      setCallLang(next);
      setSwitched(true);
    }

    /** The responder's own voice, or the low commanding voice for the details broadcast. */
    function sayAs(text: string, bold = false) {
      closeMic();
      stopTick();
      add("agent", text);
      return speakText(text, language, personaProfile(persona, bold));
    }

    function finishCall(banner: string) {
      if (!alive()) return;
      callEnded = true;
      closeMic();
      stopTick();
      setHeard("");
      setEndBanner(banner);
      setStatus("ended");
      live.current.onAutoEnd?.();
    }

    function startCountdown(seconds: number, onExpire: () => void) {
      stopTick();
      currentWindow = seconds;
      currentExpire = onExpire;
      let remaining = seconds;
      setWindowSecs(seconds);
      setLeft(remaining);
      timers.tick = window.setInterval(() => {
        remaining -= 1;
        setLeft(Math.max(0, remaining));
        if (remaining <= 0) {
          stopTick();
          onExpire();
        }
      }, 1000);
    }

    function openMic() {
      timers.retry = null;
      if (!alive() || !listeningNow || callEnded) return;
      const rec = createRecognition();
      if (!rec) {
        micDead = true;
        setMicOff(true);
        return;
      }
      recRef.current = rec;
      rec.lang = localeOf(language);
      rec.interimResults = true;
      rec.continuous = false;
      latestTranscriptRef.current = "";
      rec.addEventListener("result", (e) => {
        const result = transcriptOf(e);
        latestTranscriptRef.current = result.text;
        setHeard(result.text);
        // The elder is talking: pause the silence / faint countdown.
        if (result.text.trim()) stopTick();
        if (result.final) rec.stop();
      });
      rec.addEventListener("error", (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return;
        micDead = true;
        setMicOff(true);
      });
      rec.addEventListener("end", () => {
        if (recRef.current !== rec || !alive() || callEnded) return;
        recRef.current = null;
        const said = latestTranscriptRef.current.trim();
        if (said) {
          void turn(said);
        } else if (listeningNow && !micDead) {
          // If interim noise paused the timer without producing speech, resume the countdown.
          if (timers.tick === null && currentExpire) {
            startCountdown(currentWindow, currentExpire);
          }
          timers.retry = window.setTimeout(openMic, 300);
        }
      });
      try {
        rec.start();
      } catch {
        micDead = true;
        setMicOff(true);
      }
    }

    function listen() {
      if (!alive() || callEnded) return;
      listeningNow = true;
      setStatus("listening");
      setHeard("");
      const waitSeconds = hadSpoken ? MID_CALL_SILENCE_SECONDS : CALL_LISTEN_SECONDS;
      startCountdown(waitSeconds, () => {
        void checkIfFainted();
      });
      openMic();
    }

    /** Calls out "Hello? Hello?" and waits 4 seconds before auto-broadcasting and ending the call. */
    async function checkIfFainted() {
      if (!alive() || callEnded) return;
      closeMic();
      stopTick();
      setStatus("checking");
      setHeard("");
      await sayAs(helloCheckText(language, roleOf(persona)));
      if (!alive() || callEnded) return;

      listeningNow = true;
      setStatus("checking");
      setHeard("");
      startCountdown(FAINT_CHECK_SECONDS, () => {
        void broadcastAndEnd();
      });
      openMic();
    }

    async function turn(said: string) {
      if (!alive() || callEnded) return;
      closeMic();
      stopTick();
      hadSpoken = true;
      setStatus("thinking");
      setHeard("");
      switchTo(detectLocalLanguage(said));

      const before = history;
      add("you", said);

      let reply = "";
      let shouldEnd = isClosingIntent(said);
      const { key, detailsFor: details } = live.current;

      if (key) {
        try {
          const answer = await askCallAgent(key, language, persona, {
            history: before,
            said,
            details: details(language),
          });
          if (!alive() || callEnded) return;
          switchTo(answer.language);
          reply = answer.reply;
          if ((answer as { shouldEnd?: boolean }).shouldEnd) {
            shouldEnd = true;
          }
        } catch {
          // No network or quota: the built-in conversation answers instead.
        }
      }

      if (!reply) {
        const local = localCallTurn({
          said,
          lang: language,
          persona,
          address: details(language).address,
          asked,
        });
        reply = local.reply;
        asked = local.asked;
        if (local.closing) shouldEnd = true;
      }

      setStatus("speaking");
      const currentDetails = details(language);
      if (shouldEnd) {
        await sayAs(reply || goodbyeText(language, roleOf(persona), currentDetails.address));
        finishCall(confirmText(language, currentDetails.address));
        return;
      }

      await sayAs(reply);
      listen();
    }

    async function broadcastAndEnd() {
      if (!alive() || callEnded) return;
      closeMic();
      stopTick();
      sharedOnce = true;
      setShared(true);
      setStatus("broadcast");
      const details = live.current.detailsFor(language);
      await sayAs(broadcastText(language, details), true);
      if (!alive() || callEnded) return;
      setStatus("speaking");
      await sayAs(faintDispatchText(language, details.address));
      finishCall(faintBannerText(language, details.address));
    }

    void sayAs(greetingText(language, roleOf(persona), desk, persona)).then(listen);

    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
      callEnded = true;
      closeMic();
      stopTick();
      stopSpeaking();
    };
  }, [persona, desk]);

  const c = (key: CallCopyKey, vars: Record<string, string | number> = {}) => callText(callLang, key, vars);
  const d = detailsFor(callLang);
  const counting = status === "listening" || status === "checking";
  const statusText =
    status === "ended"
      ? endBanner || c("shared")
      : status === "checking"
        ? c("listening", { s: left })
        : status === "listening"
          ? c("listening", { s: left })
          : status === "thinking"
            ? c("thinking")
            : status === "broadcast"
              ? c("noResponse")
              : c("greeting");

  const sharedRows: [string, string][] = [
    [c("location"), d.address],
    [c("time"), d.time],
    [tr(callLang, "medBlood"), d.blood],
    [tr(callLang, "medAllergies"), d.allergies],
    [c("conditions"), d.conditions],
    [tr(callLang, "medMeds"), d.meds],
  ];

  return (
    <section
      data-testid="call-session"
      data-status={status}
      data-persona={persona}
      className={cn(
        "grid gap-3 rounded-3xl border-2 p-4 text-left",
        status === "ended" ? "border-red-400 bg-neutral-950" : "border-green-400 bg-green-950",
      )}
    >
      <div
        role="status"
        data-testid="call-status"
        className={cn(
          "rounded-2xl px-4 py-3 text-xl font-bold",
          status === "ended"
            ? "bg-red-700 text-white"
            : status === "broadcast" || status === "checking"
              ? "bg-yellow-300 text-black"
              : "bg-neutral-900 text-green-200",
        )}
      >
        <p className="flex items-center gap-2">
          {status === "ended" && <PhoneOff className="size-6 shrink-0" aria-hidden />}
          <span>{statusText}</span>
        </p>
        {counting && (
          <span className="mt-2 block h-3 overflow-hidden rounded-full bg-neutral-700" aria-hidden>
            <span
              className="block h-full bg-yellow-300 transition-all"
              style={{ width: `${(left / Math.max(1, windowSecs)) * 100}%` }}
            />
          </span>
        )}
        {heard && (
          <p data-testid="call-heard" className="mt-2 text-lg font-normal text-white">
            {heard}
          </p>
        )}
      </div>

      {switched && (
        <p className="justify-self-start rounded-full border-2 border-green-300 px-4 py-1 text-base font-bold text-green-100">
          {c("switched")}
        </p>
      )}
      {micOff && (
        <p role="alert" className="text-lg font-bold text-yellow-200">
          {c("micBlocked")}
        </p>
      )}
      {shared && (
        <div data-testid="call-shared" className="grid gap-2 rounded-2xl bg-neutral-900 p-3">
          <h3 className="text-xl font-bold text-green-300">{c("shared")}</h3>
          {sharedRows.map(([label, value]) => (
            <p key={label} className="flex items-start gap-2 text-base">
              <Check className="mt-0.5 size-5 shrink-0 text-green-400" aria-hidden />
              <span>
                <b>{label}:</b> {value}
              </span>
            </p>
          ))}
          {pos && (
            <a
              href={mapsPinUrl(pos)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-base font-bold text-green-200 underline"
            >
              <MapPin className="size-5 shrink-0" aria-hidden />
              <span>{c("pin")}</span>
            </a>
          )}
        </div>
      )}
      {rows.length > 0 && (
        <ol className="grid gap-2" data-testid="call-transcript">
          {rows.map((row) => (
            <li
              key={row.id}
              className={cn(
                "rounded-2xl p-3 text-base",
                row.who === "you" ? "bg-neutral-800" : "bg-neutral-900 text-green-100",
              )}
            >
              <b>{row.who === "you" ? c("you") : c(roleOf(persona) === "family" ? "family" : "dispatcher")}:</b>{" "}
              {row.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
