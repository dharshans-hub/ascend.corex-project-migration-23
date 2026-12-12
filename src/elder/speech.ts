// Browser-only helpers: call from effects and event handlers, never during render.

let availableVoices: SpeechSynthesisVoice[] = [];
let speechSequence = 0;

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

export type SpeakOptions = { onStart?: () => void; onEnd?: () => void };

/** Every spoken reply uses normal 1x speed and replaces the previous utterance. */
export function speak(text: string, locale: string, options: SpeakOptions = {}): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const sequence = ++speechSequence;
  const synth = window.speechSynthesis;
  synth.cancel();
  refreshVoices();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale;
  u.rate = 1.0;
  const wanted = locale.toLowerCase().replace("_", "-");
  const base = wanted.slice(0, 2);
  const voice =
    availableVoices.find((v) => v.lang.toLowerCase().replace("_", "-") === wanted) ??
    availableVoices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(base));
  if (voice) u.voice = voice;
  const finish = () => {
    if (sequence === speechSequence) options.onEnd?.();
  };
  u.addEventListener("end", finish, { once: true });
  u.addEventListener("error", finish, { once: true });
  options.onStart?.();
  synth.speak(u);
  return true;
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
  return Ctor ? new Ctor() : null;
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
