import type { Lang } from "./i18n";

const SCRIPT_RANGES: { lang: Lang; pattern: RegExp }[] = [
  { lang: "ta", pattern: /[\u0B80-\u0BFF]/g },
  { lang: "hi", pattern: /[\u0900-\u097F]/g },
  { lang: "kn", pattern: /[\u0C80-\u0CFF]/g },
];

const ROMAN_HINTS: Record<Lang, string[]> = {
  en: ["how", "what", "where", "when", "please", "hospital", "hotel", "near", "nearby", "nearest", "closest", "route", "price", "cost", "stairs", "visit", "ola", "uber"],
  ta: ["epdi", "eppadi", "yeppadi", "porathu", "poganum", "pokkanum", "enga", "enge", "irukku", "yeruku", "sollu", "venum", "kovil", "sapadu", "udhavi", "marundhu", "aaspathiri", "pakkathula", "pakkam", "hotel", "valikkuthu", "mayakkam", "vazhi", "kaatu", "evlo", "evalavu"],
  hi: ["kaise", "kaisa", "jana", "jaana", "kahan", "kahaa", "hai", "madad", "batao", "dawai", "aspatal", "paas", "dard", "dikhao", "kitna", "rasta", "raasta"],
  kn: ["hege", "hogodu", "hogabeku", "hogbeku", "elli", "ellide", "ide", "heli", "beku", "sahaya", "aaspathre", "hatthira", "novu", "daari", "dhaari", "torisi", "eshtu"],
};

/** Fast on-device detection. Null means that Gemini should decide from the whole message. */
export function detectLocalLanguage(input: string): Lang | null {
  let scriptWinner: Lang | null = null;
  let scriptCount = 0;
  for (const { lang, pattern } of SCRIPT_RANGES) {
    const count = input.match(pattern)?.length ?? 0;
    if (count > scriptCount) {
      scriptWinner = lang;
      scriptCount = count;
    }
  }
  if (scriptWinner) return scriptWinner;

  const text = ` ${input.toLowerCase().replace(/[.,!?।]/g, " ").replace(/\s+/g, " ").trim()} `;
  let winner: Lang | null = null;
  let best = 0;
  for (const lang of ["en", "ta", "hi", "kn"] as const) {
    const score = ROMAN_HINTS[lang].filter((word) => text.includes(` ${word} `)).length;
    if (score > best) {
      winner = lang;
      best = score;
    }
  }
  return winner;
}

export function asLang(value: unknown): Lang | null {
  return value === "en" || value === "ta" || value === "hi" || value === "kn" ? value : null;
}
