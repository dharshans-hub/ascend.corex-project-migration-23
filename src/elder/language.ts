import type { Lang } from "./i18n";

const SCRIPT_RANGES: { lang: Lang; pattern: RegExp }[] = [
  { lang: "ta", pattern: /[\u0B80-\u0BFF]/g },
  { lang: "hi", pattern: /[\u0900-\u097F]/g },
  { lang: "kn", pattern: /[\u0C80-\u0CFF]/g },
];

// Checked first so saying "Speak in English" in Tamil or "Tamil la pesu" in English always switches cleanly.
const EXPLICIT_SWITCH: Record<Lang, string[]> = {
  ta: ["in tamil", "speak tamil", "switch to tamil", "tamil la", "tamizh la", "தமிழில்", "தமிழ்ல", "तमिल में", "ತಮಿಳಿನಲ್ಲಿ"],
  hi: ["in hindi", "speak hindi", "switch to hindi", "hindi mein", "hindi me", "hindi la", "हिंदी में", "हिन्दी में", "இந்தியில்", "ಹಿಂದಿಯಲ್ಲಿ"],
  kn: ["in kannada", "speak kannada", "switch to kannada", "kannada dalli", "kannadalli", "kannada la", "ಕನ್ನಡದಲ್ಲಿ", "கன்னடத்தில்", "कन्नड़ में"],
  en: ["in english", "speak english", "switch to english", "english la", "english mein", "english me", "english alli", "ஆங்கிலத்தில்", "இங்கிலீஷ்", "अंग्रेजी में", "इंग्लिश", "ಇಂಗ್ಲಿಷ್"],
};

// Pure Indian romanized words (no English loanwords like "hospital" or "hotel" so Tanglish/Hinglish/Kanglish always beat English).
const INDIAN_ROMAN_HINTS: Record<Exclude<Lang, "en">, string[]> = {
  ta: [
    "epdi", "eppadi", "yeppadi", "eppo", "yeppo", "porathu", "poganum", "pokkanum", "ponga",
    "vaanga", "vanga", "enga", "enge", "irukku", "iruku", "yeruku", "irukken", "iruken",
    "irukaa", "iruka", "sollu", "sollunga", "venum", "vendam", "venaam", "pannu", "pannunga",
    "thira", "thiranga", "kaatu", "kaattu", "kattu", "edu", "edunga", "kovil", "sapadu",
    "saapadu", "udhavi", "udavi", "kaapaathu", "kapathu", "avasaram", "marundhu", "marundhagam",
    "maathirai", "mathirai", "aaspathiri", "aspathiri", "aspathri", "maruthuvamanai",
    "pakkathula", "pakkam", "vali", "valikkuthu", "valikuthu", "mayakkam", "vazhi", "evlo",
    "evalavu", "enna", "yenna", "enaku", "enakku", "yennaku", "naan", "neenga", "illai",
    "seri", "nandri", "vanakkam", "pothum", "podhum", "veedu", "veetla", "thanni", "nenju",
    "moochu", "kaichal", "thalai", "vayiru", "bayam", "pinnadi", "pinnaadi", "thirumbu",
    "periya", "ezhuthu", "eluthu", "ninaivootal", "sutrula", "tamizh", "tamil",
  ],
  hi: [
    "kaise", "kaisa", "kaisi", "jana", "jaana", "kahan", "kahaa", "kaha", "hai", "hain",
    "hoon", "madad", "batao", "bataiye", "dawai", "dawa", "goli", "aspatal", "paas", "dard",
    "dikhao", "dikhaiye", "kholo", "kholiye", "kitna", "kitni", "rasta", "raasta", "chalo",
    "chaliye", "mera", "meri", "mujhe", "aap", "kya", "kyun", "kab", "nahi", "nahin", "haan",
    "theek", "thik", "accha", "shukriya", "dhanyavad", "namaste", "bachao", "ghar", "paani",
    "seene", "seena", "saans", "chakkar", "bukhar", "peeche", "wapas", "hindi",
    "pet dard", "pet mein", "sir dard",
  ],
  kn: [
    "hege", "hogodu", "hogabeku", "hogbeku", "hogi", "banni", "elli", "ellide", "idhe",
    "heli", "helu", "beku", "beda", "sahaya", "aaspathre", "aspathre", "hatthira", "hattira",
    "novu", "daari", "dhaari", "torisi", "torisu", "eshtu", "tere", "tereyi", "naanu",
    "nanage", "neevu", "yenu", "yaake", "yaavaga", "howdu", "dhanyavada", "namaskara",
    "maatre", "aushadhi", "maneyalli", "neeru", "ede", "usiru", "jwara", "hotte", "hinde",
    "kannada", "tale novu", "tale suttu",
  ],
};

// Checked only when zero Indian romanized words were found.
const ENGLISH_HINTS = [
  "how", "what", "where", "when", "which", "please", "open", "show", "find", "take",
  "give", "tell", "need", "want", "help", "hospital", "hospitals", "hotel", "near",
  "nearby", "nearest", "closest", "route", "directions", "price", "cost", "stairs",
  "visit", "medicine", "tablet", "reminder", "reminders", "settings", "emergency",
  "ambulance", "ola", "uber", "thank", "thanks", "hello",
];

const isLatin = (s: string) => /^[\x20-\x7e]+$/.test(s);

function containsPhrase(padded: string, phrase: string): boolean {
  if (!isLatin(phrase)) return padded.includes(phrase);
  return padded.includes(` ${phrase} `);
}

/** Fast on-device detection. Null means that Gemini should decide from the whole message. */
export function detectLocalLanguage(input: string): Lang | null {
  const normalized = input
    .toLowerCase()
    .replace(/[.,!?।|"'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return null;

  const padded = ` ${normalized} `;

  // 1. Explicit language switch requests win first.
  for (const lang of ["ta", "hi", "kn", "en"] as const) {
    if (EXPLICIT_SWITCH[lang].some((phrase) => containsPhrase(padded, phrase))) {
      return lang;
    }
  }

  // 2. Native Indian script wins next.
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

  // 3. Tanglish / Hinglish / Kanglish beats English even when mixed with English nouns.
  let indianWinner: Lang | null = null;
  let indianBest = 0;
  for (const lang of ["ta", "hi", "kn"] as const) {
    const score = INDIAN_ROMAN_HINTS[lang].filter((word) => containsPhrase(padded, word)).length;
    if (score > indianBest) {
      indianWinner = lang;
      indianBest = score;
    }
  }
  if (indianWinner) return indianWinner;

  // 4. Pure English fallback.
  const enScore = ENGLISH_HINTS.filter((word) => containsPhrase(padded, word)).length;
  return enScore > 0 ? "en" : null;
}

export function asLang(value: unknown): Lang | null {
  return value === "en" || value === "ta" || value === "hi" || value === "kn" ? value : null;
}
