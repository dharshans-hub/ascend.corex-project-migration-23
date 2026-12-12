import { Check, MapPin } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { medicalLines, stampLabel } from "@/elder/alerts";
import { localCallTurn } from "@/elder/call-engine";
import {
  CALL_LISTEN_SECONDS,
  broadcastText,
  callText,
  confirmText,
  greetingText,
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

type Status = "greeting" | "listening" | "thinking" | "speaking" | "broadcast";
type Row = CallLine & { id: number };
type Props = { persona: Persona; desk: string; address: string; pos: LatLng | null; firedAt: number };

/**
 * A connected practice call that runs by itself: the responder greets, the microphone opens with
 * a 20-second countdown, every spoken sentence gets a spoken answer, and silence makes the app
 * read the Medical ID and location aloud. There is nothing to press; End Call lives in the dialog.
 */
export function CallSession({ persona, desk, address, pos, firedAt }: Props) {
  const { lang, effectiveKey } = useApp();
  const { record } = useMedicalVault();
  const [callLang, setCallLang] = useState<Lang>(lang);
  const [status, setStatus] = useState<Status>("greeting");
  const [left, setLeft] = useState(CALL_LISTEN_SECONDS);
  const [heard, setHeard] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [shared, setShared] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [micOff, setMicOff] = useState(false);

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
  const live = useRef({ detailsFor, key: effectiveKey, lang });
  useLayoutEffect(() => {
    live.current = { detailsFor, key: effectiveKey, lang };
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
    let sharedOnce = false;
    let micDead = false;
    let listeningNow = false;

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
    function openMic() {
      timers.retry = null;
      if (!alive() || !listeningNow) return;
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
        // The elder is talking: the auto-share countdown is cancelled.
        if (result.text) stopTick();
        if (result.final) rec.stop();
      });
      rec.addEventListener("error", (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return;
        micDead = true;
        setMicOff(true);
      });
      rec.addEventListener("end", () => {
        if (recRef.current !== rec || !alive()) return;
        recRef.current = null;
        const said = latestTranscriptRef.current.trim();
        if (said) void turn(said);
        // Browsers close a quiet microphone after a few seconds: keep it open for the whole window.
        else if (listeningNow && !micDead) timers.retry = window.setTimeout(openMic, 300);
      });
      try {
        rec.start();
      } catch {
        micDead = true;
        setMicOff(true);
      }
    }
    function listen() {
      if (!alive()) return;
      listeningNow = true;
      setStatus("listening");
      setHeard("");
      if (!sharedOnce) {
        let remaining = CALL_LISTEN_SECONDS;
        setLeft(remaining);
        timers.tick = window.setInterval(() => {
          remaining -= 1;
          setLeft(Math.max(0, remaining));
          if (remaining <= 0) void broadcast();
        }, 1000);
      }
      openMic();
    }
    async function turn(said: string) {
      closeMic();
      stopTick();
      setStatus("thinking");
      setHeard("");
      switchTo(detectLocalLanguage(said));
      const before = history;
      add("you", said);
      let reply = "";
      const { key, detailsFor: details } = live.current;
      if (key) {
        try {
          const answer = await askCallAgent(key, language, persona, { history: before, said, details: details(language) });
          if (!alive()) return;
          switchTo(answer.language);
          reply = answer.reply;
        } catch {
          // No network or quota: the built-in conversation answers instead.
        }
      }
      if (!reply) {
        const local = localCallTurn({ said, lang: language, persona, address: details(language).address, asked });
        reply = local.reply;
        asked = local.asked;
      }
      setStatus("speaking");
      await sayAs(reply);
      listen();
    }
    async function broadcast() {
      sharedOnce = true;
      setShared(true);
      setStatus("broadcast");
      const details = live.current.detailsFor(language);
      await sayAs(broadcastText(language, details), true);
      if (!alive()) return;
      setStatus("speaking");
      await sayAs(confirmText(language, details.address));
      listen();
    }

    void sayAs(greetingText(language, roleOf(persona), desk)).then(listen);
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
      closeMic();
      stopTick();
      stopSpeaking();
    };
  }, [persona, desk]);

  const c = (key: CallCopyKey, vars: Record<string, string | number> = {}) => callText(callLang, key, vars);
  const d = detailsFor(callLang);
  const counting = status === "listening" && !shared;
  const statusText =
    status === "listening"
      ? counting
        ? c("listening", { s: left })
        : c("listeningOn")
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
      className="grid gap-3 rounded-3xl border-2 border-green-400 bg-green-950 p-4 text-left"
    >
      <div
        role="status"
        data-testid="call-status"
        className={cn(
          "rounded-2xl px-4 py-3 text-xl font-bold",
          status === "broadcast" ? "bg-yellow-300 text-black" : "bg-neutral-900 text-green-200",
        )}
      >
        <p>{statusText}</p>
        {counting && (
          <span className="mt-2 block h-3 overflow-hidden rounded-full bg-neutral-700" aria-hidden>
            <span
              className="block h-full bg-yellow-300 transition-all"
              style={{ width: `${(left / CALL_LISTEN_SECONDS) * 100}%` }}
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
              className={cn("rounded-2xl p-3 text-base", row.who === "you" ? "bg-neutral-800" : "bg-neutral-900 text-green-100")}
            >
              <b>{row.who === "you" ? c("you") : c(roleOf(persona) === "family" ? "family" : "dispatcher")}:</b> {row.text}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
