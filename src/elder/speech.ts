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
export type VoiceGender = "male" | "female";

export type ExtendedVoiceProfile = VoiceProfile & {
  rate?: number;
  mode?: "normal" | "alert";
};

const HONORIFICS: Record<Lang, { male: string; female: string }> = {
  en: { male: "Sir", female: "Madam" },
  ta: { male: "சார்", female: "மேடம்" },
  hi: { male: "सर", female: "मैडम" },
  kn: { male: "ಸರ್", female: "ಮೇಡಂ" },
};

/** Returns Sir/Madam in the active language based on detected or selected gender. */
export function honorificFor(gender: VoiceGender | null | undefined, lang: Lang): string {
  if (!gender) return "";
  return HONORIFICS[lang][gender];
}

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

/** Pick an alternate voice for no-reply auto-share alerts so it sounds distinct from the pickup voice. */
function pickAlertVoice(
  voices: SpeechSynthesisVoice[],
  locale: string,
  primaryVoice: SpeechSynthesisVoice | undefined,
): SpeechSynthesisVoice | undefined {
  const prefix = locale.slice(0, 2).toLowerCase();
  const sameLang = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  const alternate = sameLang.find((v) => v.voiceURI !== primaryVoice?.voiceURI);
  return alternate ?? primaryVoice;
}

function speakChunk(
  synth: SpeechSynthesis,
  chunk: string,
  locale: string,
  lang: Lang,
  voice: SpeechSynthesisVoice | undefined,
  profile: ExtendedVoiceProfile,
  sequence: number,
): Promise<SpeakResult> {
  return new Promise((resolve) => {
    if (sequence !== speechSequence) {
      resolve("stopped");
      return;
    }
    const isAlert = profile.mode === "alert";
    const defaultRate = lang === "ta" ? 1.2 : lang === "kn" ? 1.05 : 1.0;

    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = locale;
    u.rate = profile.rate ?? (isAlert ? Math.max(1.08, defaultRate - 0.05) : defaultRate);
    u.pitch = profile.pitch ?? (isAlert ? 0.82 : 1.02);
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
  profile: ExtendedVoiceProfile = {},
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
  const primaryVoice = castVoices(availableVoices, locale)[profile.role ?? "buddy"];
  const voice =
    profile.mode === "alert" ? pickAlertVoice(availableVoices, locale, primaryVoice) : primaryVoice;
  const chunks = splitSpeechChunks(cleaned);

  for (const chunk of chunks) {
    const result = await speakChunk(synth, chunk, locale, lang, voice, profile, sequence);
    if (result !== "done") return result;
  }
  return sequence === speechSequence ? "done" : "stopped";
}

/** Distinct voice used for no-reply auto-share / emergency alerts (different from normal pickup voice). */
export function speakAlertText(text: string, lang: Lang): Promise<SpeakResult> {
  return speakText(text, lang, { mode: "alert", pitch: 0.82, rate: lang === "ta" ? 1.15 : 1.05 });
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

/**
 * Lightweight pitch-based voice gender monitor (runs safely alongside speech recognition).
 * Estimates fundamental frequency: < 165 Hz -> "male" (Sir), >= 165 Hz -> "female" (Madam).
 */
export function startVoiceGenderMonitor(): { stop: () => VoiceGender | null } {
  if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return { stop: () => null };
  }

  let closed = false;
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let timer = 0;
  const samples: number[] = [];

  const estimatePitch = (buf: Float32Array, sampleRate: number): number | null => {
    let rms = 0;
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    if (rms < 0.015) return null; // Ignore silence / background hum

    const minLag = Math.floor(sampleRate / 320); // ~320 Hz max
    const maxLag = Math.floor(sampleRate / 75);  // ~75 Hz min
    let bestLag = -1;
    let bestCorr = 0;
    for (let lag = minLag; lag <= maxLag && lag < buf.length; lag++) {
      let corr = 0;
      for (let i = 0; i < buf.length - lag; i++) {
        corr += buf[i] * buf[i + lag];
      }
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }
    return bestLag > 0 ? sampleRate / bestLag : null;
  };

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((s) => {
      if (closed) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = s;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(s);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      const buf = new Float32Array(analyser.fftSize);
      timer = window.setInterval(() => {
        if (closed || !ctx) return;
        analyser.getFloatTimeDomainData(buf);
        const hz = estimatePitch(buf, ctx.sampleRate);
        if (hz && hz >= 75 && hz <= 320) samples.push(hz);
      }, 120);
    })
    .catch(() => {
      // Mic busy or denied — safely fall back without affecting speech recognition.
    });

  return {
    stop: () => {
      closed = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
      if (samples.length < 2) return null;
      const sorted = [...samples].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      return median < 165 ? "male" : "female";
    },
  };
}
