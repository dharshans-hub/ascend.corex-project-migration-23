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

const SPOKEN_WORDS: Record<
  Lang,
  {
    rupees: string;
    to: string;
    km: string;
    min: string;
    hr: string;
    allDay: string;
    and: string;
    am: string;
    pm: string;
  }
> = {
  en: {
    rupees: "rupees",
    to: "to",
    km: "kilometers",
    min: "minutes",
    hr: "hours",
    allDay: "24 hours",
    and: "and",
    am: "A M",
    pm: "P M",
  },
  ta: {
    rupees: "ரூபாய்",
    to: "முதல்",
    km: "கிலோமீட்டர்",
    min: "நிமிடம்",
    hr: "மணி நேரம்",
    allDay: "இருபத்தி நான்கு மணி நேர",
    and: "மற்றும்",
    am: "காலை",
    pm: "மாலை",
  },
  hi: {
    rupees: "रुपये",
    to: "से",
    km: "किलोमीटर",
    min: "मिनट",
    hr: "घंटे",
    allDay: "चौबीस घंटे",
    and: "और",
    am: "सुबह",
    pm: "शाम",
  },
  kn: {
    rupees: "ರೂಪಾಯಿ",
    to: "ರಿಂದ",
    km: "ಕಿಲೋಮೀಟರ್",
    min: "ನಿಮಿಷ",
    hr: "ಗಂಟೆ",
    allDay: "ಇಪ್ಪತ್ತನಾಲ್ಕು ಗಂಟೆ",
    and: "ಮತ್ತು",
    am: "ಬೆಳಿಗ್ಗೆ",
    pm: "ಸಂಜೆ",
  },
};

/** Clean currency symbols, units, and punctuation so Tamil/Kannada TTS never stutters or says "Indian Rupees". */
function prepareSpeechText(raw: string, lang: Lang): string {
  const w = SPOKEN_WORDS[lang];
  let s = raw
    // Remove markdown, emojis, and stray symbols that break Indian TTS voices.
    .replace(/[*#_~`[\]{}|<>]/g, " ")
    .replace(/\(([^)]*)\)/g, ", $1, ")
    // Currency ranges first: "₹150-₹250" or "Rs. 150 - 250"
    .replace(/(?:₹|Rs\.?|INR)\s*(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(?:₹|Rs\.?|INR)?\s*(\d+(?:\.\d+)?)/gi, `$1 ${w.to} $2 ${w.rupees}`)
    // Single currency amounts: "₹200", "Rs. 200", "INR 200"
    .replace(/(?:₹|Rs\.?|INR)\s*(\d+(?:\.\d+)?)/gi, `$1 ${w.rupees}`)
    .replace(/₹/g, ` ${w.rupees} `)
    // Common abbreviations & units
    .replace(/\b24\s*\/\s*7\b/g, w.allDay)
    .replace(/(\d+(?:\.\d+)?)\s*km\b/gi, `$1 ${w.km}`)
    .replace(/(\d+(?:\.\d+)?)\s*(?:mins?|minutes?)\b/gi, `$1 ${w.min}`)
    .replace(/(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\b/gi, `$1 ${w.hr}`)
    .replace(/(\d{1,2}(?::\d{2})?)\s*a\.?m\.?\b/gi, lang === "en" ? `$1 ${w.am}` : `${w.am} $1`)
    .replace(/(\d{1,2}(?::\d{2})?)\s*p\.?m\.?\b/gi, lang === "en" ? `$1 ${w.pm}` : `${w.pm} $1`)
    .replace(/\s*&\s*/g, ` ${w.and} `)
    // Replace dashes between words with commas for natural pauses (keep phone number spacing clean)
    .replace(/\s*[–—]\s*/g, ", ")
    .replace(/\s+-\s+/g, ", ")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

  if (lang !== "en") {
    // Prevent "·" bullet dividers from causing awkward pauses in Tamil/Kannada/Hindi.
    s = s.replace(/·/g, ", ");
  }
  return s;
}

/** Split long replies into short sentences so Chrome Tamil/Kannada voices do not stutter or cut off. */
function splitSpeechChunks(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?।])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return text ? [text] : [];
  return parts;
}

function speakChunk(
  synth: SpeechSynthesis,
  chunk: string,
  locale: string,
  lang: Lang,
  voice: SpeechSynthesisVoice | undefined,
  profile: VoiceProfile,
  sequence: number,
): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (sequence !== speechSequence) {
      resolve("stopped");
      return;
    }
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = locale;
    u.rate = lang === "ta" || lang === "kn" ? 0.94 : 1.0;
    u.pitch = profile.pitch ?? 1.0;
    u.volume = profile.volume ?? 1.0;
    if (voice) u.voice = voice;

    let settled = false;
    let timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(sequence === speechSequence ? "done" : "stopped");
    };
    timer = window.setTimeout(finish, Math.max(4500, chunk.length * 115));
    u.addEventListener("end", finish, { once: true });
    u.addEventListener("error", finish, { once: true });
    synth.speak(u);
  });
}

/**
 * The one way the app talks: smooth native phrasing, the warmest voice the device has for the
 * language, the microphone paused, and any earlier speech cancelled.
 */
export async function speakText(
  text: string,
  lang: Lang,
  profile: VoiceProfile = {},
): Promise<SpeakResult> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return "unsupported";
  const cleaned = prepareSpeechText(text, lang);
  if (!cleaned) return "done";

  const sequence = ++speechSequence;
  const synth = window.speechSynthesis;
  pauseRecognition();
  synth.cancel();
  refreshVoices();

  const locale = localeOf(lang);
  const voice = castVoices(availableVoices, locale)[profile.role ?? "buddy"];
  const chunks = splitSpeechChunks(cleaned);

  for (const chunk of chunks) {
    const result = await speakChunk(synth, chunk, locale, lang, voice, profile, sequence);
    if (result !== "done") return result;
  }
  return sequence === speechSequence ? "done" : "stopped";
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
