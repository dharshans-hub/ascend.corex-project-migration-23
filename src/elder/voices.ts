// Which device voice speaks for whom. No browser APIs here, so the rules are testable.

export type VoiceLike = { name: string; lang: string };
export type VoiceRole = "buddy" | "son" | "daughter" | "third" | "dispatcher";
/** Speed is always 1x; only the speaker, pitch and loudness change. */
export type VoiceProfile = { role?: VoiceRole; pitch?: number; volume?: number };

const NATURAL = /natural|neural|online|enhanced|premium/i;
const FEMALE =
  /female|woman|zira|heera|kalpana|veena|priya|swara|lekha|aditi|raveena|neerja|pallavi|sapna|vani|kajal|samantha|google/i;
const MALE = /\bmale\b|\bman\b|ravi|hemant|prabhat|madhur|valluvar|rishi|kumar|aarav|gagan|david|mark|daniel/i;

const norm = (s: string) => s.toLowerCase().replace("_", "-");

function genderOf(voice: VoiceLike): "male" | "female" | null {
  if (MALE.test(voice.name)) return "male";
  return FEMALE.test(voice.name) ? "female" : null;
}

/** Voices for the language, warmest first: exact Indian locale, then natural/neural, Google, Microsoft. */
export function rankVoices<V extends VoiceLike>(voices: readonly V[], locale: string): V[] {
  const wanted = norm(locale);
  const base = wanted.slice(0, 2);
  const score = (v: V) =>
    (norm(v.lang) === wanted ? 100 : 0) +
    (NATURAL.test(v.name) ? 30 : 0) +
    (/google/i.test(v.name) ? 20 : 0) +
    (/microsoft/i.test(v.name) ? 15 : 0) +
    (/india/i.test(v.name) ? 5 : 0);
  return voices.filter((v) => norm(v.lang).startsWith(base)).toSorted((a, b) => score(b) - score(a));
}

/**
 * One voice per speaker, different whenever the device has enough of them. Undefined means the
 * device has no voice for the language and the browser picks its own.
 */
export function castVoices<V extends VoiceLike>(
  voices: readonly V[],
  locale: string,
): Record<VoiceRole, V | undefined> {
  const ranked = rankVoices(voices, locale);
  const used: V[] = [];
  const take = (gender: "male" | "female" | null) => {
    const free = ranked.filter((v) => !used.includes(v));
    const pick =
      (gender ? free.find((v) => genderOf(v) === gender) : undefined) ??
      free.find((v) => genderOf(v) === null) ??
      free[0] ??
      ranked[0];
    if (pick) used.push(pick);
    return pick;
  };
  const son = take("male");
  const daughter = take("female");
  const dispatcher = take("male");
  const third = take(null);
  return { buddy: ranked[0], son, daughter, dispatcher, third };
}
