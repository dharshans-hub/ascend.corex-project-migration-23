import type { Lang } from "./i18n";

const SCRIPT_RANGES: { lang: Lang; pattern: RegExp }[] = [
  { lang: "ta", pattern: /[\u0B80-\u0BFF]/g },
  { lang: "hi", pattern: /[\u0900-\u097F]/g },
  { lang: "kn", pattern: /[\u0C80-\u0CFF]/g },
];

const ROMAN_HINTS: Record<Lang, string[]> = {
  en: [
    "how",
    "what",
    "where",
    "when",
    "please",
    "hospital",
    "route",
    "price",
    "cost",
    "stairs",
    "visit",
    "ola",
    "uber",
  ],
  ta: ["epdi", "eppadi", "poganum", "pokkanum", "kovil", "udhavi", "enga", "enge", "vazhi", "kaatu", "sollu", "evlo", "evalavu"],
  hi: ["kaise", "kaisa", "jana hai", "jaana hai", "madad", "kahan", "kahaa", "dikhao", "batao", "kitna", "rasta", "raasta"],
  kn: ["hege", "hogodu", "hogabeku", "hogbeku", "sahaya", "elli", "ellide", "daari", "dhaari", "torisi", "heli", "eshtu"],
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
