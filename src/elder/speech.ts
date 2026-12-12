// Browser-only helpers: call from effects and event handlers, never during render.

import { localeOf, type Lang } from "./i18n";
import { castVoices, type VoiceProfile } from "./voices";

let availableVoices: SpeechSynthesisVoice[] = [];
let speechSequence = 0;
let activeRecognition: Recognition | null = null;

function refreshVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  availableVoices = window.speechSynthesis.getVoices();
}

/** Keep the voice list current; Chrome and mobile browsers often load it asynchronously. */
export function listenForVoiceChanges(): () => void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return () => {};
  const synth = window.speechSynthesis;
  refreshVoices();
  synth.addEventListener("voiceschanged", refreshVoices);
  return () => synth.removeEventListener("voiceschanged", refreshVoices);
}

export type SpeakResult = "done" | "stopped" | "unsupported";

/**
 * The one way the app talks: 1x speed, the warmest voice the device has for the language, the
 * microphone paused, and any earlier speech cancelled. The promise always settles, even on
 * browsers that never report the end of speech: "done" when this text finished (or its safety
 * time ran out), "stopped" when newer speech or stopSpeaking() replaced it.
 */
export function speakText(text: string, lang: Lang, profile: VoiceProfile = {}): Promise<SpeakResult> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve("unsupported");
  const sequence = ++speechSequence;
  const synth = window.speechSynthesis;
  pauseRecognition();
  synth.cancel();
  refreshVoices();
  const locale = localeOf(lang);
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale;
  u.rate = 1.0;
  u.pitch = profile.pitch ?? 1.0;
  u.volume = profile.volume ?? 1.0;
  const voice = castVoices(availableVoices, locale)[profile.role ?? "buddy"];
  if (voice) u.voice = voice;
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(sequence === speechSequence ? "done" : "stopped");
    };
    timer = window.setTimeout(finish, Math.max(4000, text.length * 95));
    u.addEventListener("end", finish, { once: true });
    u.addEventListener("error", finish, { once: true });
    synth.speak(u);
  });
}

export function stopSpeaking(): void {
  speechSequence += 1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

type RecResult = { isFinal: boolean; 0: { transcript: string } };
type RecEvent = { resultIndex: number; results: ArrayLike<RecResult> };
export type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  addEventListener: {
    (type: "result", listener: (e: RecEvent) => void): void;
    (type: "error", listener: (e: { error: string }) => void): void;
    (type: "end", listener: () => void): void;
  };
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function isRecognitionCtor(value: unknown): value is new () => Recognition {
  return typeof value === "function";
}

export function createRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const Ctor = [
    Reflect.get(window, "SpeechRecognition"),
    Reflect.get(window, "webkitSpeechRecognition"),
  ].find(isRecognitionCtor);
  activeRecognition = Ctor ? new Ctor() : null;
  return activeRecognition;
}

/** The app never listens to its own voice: the open microphone is closed before it speaks. */
function pauseRecognition(): void {
  const rec = activeRecognition;
  activeRecognition = null;
  try {
    rec?.abort();
  } catch {
    // Already stopped.
  }
}

export function transcriptOf(e: RecEvent): { text: string; final: boolean } {
  let text = "";
  let final = false;
  for (let i = 0; i < e.results.length; i++) {
    const r = e.results[i];
    if (!r) continue;
    text += r[0].transcript;
    if (r.isFinal) final = true;
  }
  return { text: text.trim(), final };
}
