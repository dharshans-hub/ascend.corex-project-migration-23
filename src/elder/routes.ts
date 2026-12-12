import { bestAliasMatch } from "./correction";
import { CHAIN_PHARMACY_PINS, HOSPITALS, HOTELS } from "./data";
import { COIMBATORE, distanceMeters, type LatLng } from "./geo";
import { TOURIST_PLACES } from "./guidance";
import type { Lang } from "./i18n";
import { list, prop } from "./json";
import { NEARBY_PLACES } from "./nearby";

/** A place a route can end at; markerId is set when the map already shows a pin for it. */
export type Destination = LatLng & { name: string; markerId: string | null };
export type StepKind = "start" | "left" | "right" | "straight" | "uturn" | "round" | "arrive";
export type RouteStep = { kind: StepKind; road: string; meters: number };
/** `approx` marks a straight-line estimate used when the road service cannot be reached. */
export type RoadRoute = { points: LatLng[]; meters: number; seconds: number; steps: RouteStep[]; approx?: boolean };

export type RiskLevel = "high" | "caution";
export type RouteRisk = {
  id: string;
  level: RiskLevel;
  lat: number;
  lng: number;
  title: string;
  warning: string;
  tip: string;
};

/** Sent as the destination when the user asked for a route without naming a place. */
export const NEAREST = "nearest";

// Names as speech recognition writes them in Tamil, Hindi and Kannada script (plus common mispronunciations).
const NATIVE_ALIASES: Record<string, string[]> = {
  kmch: ["கேஎம்சிஎச்", "கேஎம்சிஹெச்", "கோவை மெடிக்கல்", "kmc", "kmh", "केएमसीएच", "ಕೆಎಂಸಿಎಚ್"],
  psg: ["பிஎஸ்ஜி", "psc", "bsg", "पीएसजी", "ಪಿಎಸ್ಜಿ", "ಪಿಎಸ್‌ಜಿ"],
  kg: ["கேஜி", "केजी", "ಕೆಜಿ"],
  ganga: ["கங்கா", "kanga", "gunga", "गंगा", "ಗಂಗಾ"],
  ramakrishna: ["ராமகிருஷ்ணா", "रामकृष्ण", "ರಾಮಕೃಷ್ಣ"],
  gknm: ["ஜிகேஎன்எம்", "जीकेएनएम", "ಜಿಕೆಎನ್ಎಂ"],
  royalcare: ["ராயல் கேர்", "रॉयल केयर", "ರಾಯಲ್ ಕೇರ್"],
  "ht-residency": ["residency"],
  "ht-heritage": ["heritage inn"],
  "ht-cag": ["cag pride"],
  "ht-annapoorna": ["annapoorna"],
  "ht-vivanta": ["vivanta"],
  "ph-apollo": ["apollo"],
  "ph-medplus": ["medplus"],
};

// Extra spoken aliases & mispronunciations attached to matching TOURIST_PLACES entries.
const TOURIST_EXTRA_ALIASES: { match: string; aliases: string[] }[] = [
  {
    match: "isha",
    aliases: [
      "isha", "isha yoga", "isha yoga center", "adiyogi", "yasha", "eesha", "aisha", "issa", "esha", "nisha",
      "ஈஷா", "ஈஷா யோகா", "ஆதியோகி", "ईशा", "ईशा योगा", "ಆದಿಯೋಗಿ", "ಈಶಾ",
    ],
  },
  {
    match: "marudhamalai",
    aliases: [
      "marudhamalai", "marudamala", "maruthamalai", "maruthamala", "மருதமலை", "मरुदमलाई", "ಮರುಧಮಲೈ",
    ],
  },
  {
    match: "kutralam",
    aliases: [
      "kovai kutralam", "kutralam", "siruvani falls", "கோவை குற்றாலம்", "குற்றாலம்", "சிறுவாணி",
    ],
  },
  {
    match: "voc",
    aliases: ["voc park", "voc zoo", "வ.உ.சி பூங்கா", "விஓசி பார்க்"],
  },
  {
    match: "perur",
    aliases: ["perur", "perur temple", "பேரூர்", "பேரூர் கோவில்"],
  },
];

// Popular regional & Tamil Nadu destinations (instant lookup with verified coordinates, zero Nominatim delay).
const EXTRA_DESTINATIONS: { place: Destination; aliases: string[] }[] = [
  {
    place: { name: "Government Botanical Garden, Ooty", lat: 11.4188, lng: 76.7114, markerId: null },
    aliases: [
      "botanical garden", "ooty botanical garden", "government botanical garden", "govt botanical garden",
      "botnikal", "botnical", "botanical", "boat garden", "ooty garden",
      "பொட்டானிக்கல் கார்டன்", "பொட்டானிக்கல்", "தாவரவியல் பூங்கா", "ஊட்டி பூங்கா", "ஊட்டி கார்டன்",
      "बोटैनिकल गार्डन", "ऊटी गार्डन", "ಬೊಟಾನಿಕಲ್ ಗಾರ್ಡನ್", "ಊಟಿ ಗಾರ್ಡನ್",
    ],
  },
  {
    place: { name: "TNAU Botanical Garden, Coimbatore", lat: 11.0155, lng: 76.9317, markerId: null },
    aliases: [
      "tnau botanical garden", "coimbatore botanical garden", "lawley road botanical garden",
      "tnau garden", "agri university garden", "வேளாண்மை பல்கலைக்கழகம்", "கோவை பொட்டானிக்கல்",
    ],
  },
  {
    place: { name: "Isha Yoga Center, Coimbatore", lat: 10.9782, lng: 76.7367, markerId: null },
    aliases: [
      "isha", "isha yoga", "isha yoga center", "adiyogi", "yasha", "eesha", "aisha", "issa", "esha", "nisha",
      "ஈஷா", "ஈஷா யோகா", "ஆதியோகி", "ईशा", "ಈಶಾ",
    ],
  },
  {
    place: { name: "Government Rose Garden, Ooty", lat: 11.4061, lng: 76.7086, markerId: null },
    aliases: ["rose garden", "ooty rose garden", "ரோஸ் கார்டன்", "ரோஜா பூங்கா"],
  },
  {
    place: { name: "Ooty (Udhagamandalam)", lat: 11.4102, lng: 76.695, markerId: null },
    aliases: ["ooty", "udhagamandalam", "ootacamund", "ஊட்டி", "உதகமண்டலம்", "ऊटी", "ಊಟಿ"],
  },
  {
    place: { name: "Coonoor, Nilgiris", lat: 11.353, lng: 76.7959, markerId: null },
    aliases: ["coonoor", "kunoor", "sim's park", "sims park", "குன்னூர்", "कूनूर", "ಕೂನೂರು"],
  },
  {
    place: { name: "Valparai, Coimbatore", lat: 10.327, lng: 76.9554, markerId: null },
    aliases: ["valparai", "வால்பாறை", "वालपराई", "ವಾಲ್ಪಾರೈ"],
  },
  {
    place: { name: "Pollachi", lat: 10.6581, lng: 77.0082, markerId: null },
    aliases: ["pollachi", "பொள்ளாச்சி", "पोल्लाची"],
  },
  {
    place: { name: "Palani Murugan Temple", lat: 10.4391, lng: 77.5209, markerId: null },
    aliases: ["palani", "palani temple", "பழனி", "பழனி கோவில்", "पलानी"],
  },
  {
    place: { name: "Madurai Meenakshi Temple", lat: 9.9195, lng: 78.1193, markerId: null },
    aliases: ["madurai", "meenakshi temple", "மதுரை", "மீனாட்சி அம்மன் கோவில்", "मदुरै"],
  },
  {
    place: { name: "Chennai", lat: 13.0827, lng: 80.2707, markerId: null },
    aliases: ["chennai", "சென்னை", "चेन्नई", "ಚೆನ್ನೈ"],
  },
  {
    place: { name: "Munnar, Kerala", lat: 10.0889, lng: 77.0595, markerId: null },
    aliases: ["munnar", "மூணாறு", "मुन्नार"],
  },
];

function extraTouristAliasesFor(name: string): string[] {
  const lower = name.toLowerCase();
  const out: string[] = [];
  for (const item of TOURIST_EXTRA_ALIASES) {
    if (lower.includes(item.match)) out.push(...item.aliases);
  }
  return out;
}

const PLACES: { place: Destination; aliases: string[] }[] = [
  ...HOSPITALS.map((h) => ({
    place: { name: h.name, lat: h.lat, lng: h.lng, markerId: h.id },
    aliases: [...h.aliases, h.short, ...(NATIVE_ALIASES[h.id] ?? [])],
  })),
  ...[...HOTELS, ...CHAIN_PHARMACY_PINS].map((p) => ({
    place: { name: p.name, lat: p.lat, lng: p.lng, markerId: p.id },
    aliases: [p.name, ...(NATIVE_ALIASES[p.id] ?? [])],
  })),
  ...TOURIST_PLACES.map((p) => ({
    place: { name: p.name, lat: p.lat, lng: p.lng, markerId: p.id },
    aliases: [p.name, ...p.aliases, ...extraTouristAliasesFor(p.name)],
  })),
  // Places that have no pin of their own on the map: restaurants and the rest of the nearby list.
  ...NEARBY_PLACES.filter((p) => p.category !== "hospital").map((p) => ({
    place: { name: p.name, lat: p.lat, lng: p.lng, markerId: null },
    aliases: [p.name, ...p.aliases],
  })),
  ...EXTRA_DESTINATIONS,
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Latin words must stand alone ("ng" is not inside "going"); Indian-script names may carry a suffix. */
function mentions(text: string, alias: string): boolean {
  const word = alias.trim().toLowerCase();
  if (!word) return false;
  if (/^[\x20-\x7e]+$/.test(word))
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(word)}($|[^a-z0-9])`).test(text);
  return text.includes(word);
}

/** Exact names win, then a guarded phonetic/fuzzy match corrects elder speech before routing. */
export function matchDestination(utterance: string): Destination | null {
  const match = bestAliasMatch(
    utterance,
    PLACES.map(({ place, aliases }) => ({ value: place, aliases })),
  );
  return match?.value ?? null;
}

const ROUTE_WORDS = [
  "route",
  "directions",
  "direction",
  "way to",
  "navigate",
  "navigation",
  "take me",
  "visit",
  "visiting",
  "how to go",
  "how do i go",
  "how to reach",
  "epdi porathu",
  "eppadi porathu",
  "yeppadi porathu",
  "epdi povathu",
  "epdi poganum",
  "porathu",
  "povathu",
  "vazhi",
  "vali kaatu",
  "poganum",
  "ponum",
  "poganam",
  "rasta",
  "raasta",
  "kaise jana",
  "kaise jaaye",
  "jaana hai",
  "jana hai",
  "le chalo",
  "daari",
  "dhaari",
  "hege hogodu",
  "hogabeku",
  "hogbeku",
  "வழி",
  "பாதை",
  "எப்படி போறது",
  "எப்படி போவது",
  "எப்படி போகணும்",
  "போறது",
  "போகணும்",
  "போக வேண்டும்",
  "செல்ல வேண்டும்",
  "போக",
  "சுற்றி பார்க்க",
  "रास्ता",
  "रास्ते",
  "मार्ग",
  "कैसे जाएं",
  "कैसे जाना",
  "जाना है",
  "घूमने जाना",
  "ले चलो",
  "ದಾರಿ",
  "ಮಾರ್ಗ",
  "ಹೇಗೆ ಹೋಗೋದು",
  "ಹೋಗಬೇಕು",
  "ಭೇಟಿ",
];

/** True for "KMCH route kaatu", "Isha ku epdi porathu", "Botanical garden எப்படி போறது", etc. */
export function isRouteRequest(utterance: string): boolean {
  const text = utterance.toLowerCase();
  return ROUTE_WORDS.some((w) => mentions(text, w));
}

const FILLER = [
  ...ROUTE_WORDS,
  "show",
  "tell",
  "me",
  "the",
  "to",
  "please",
  "open",
  "map",
  "for",
  "a",
  "i",
  "want",
  "go",
  "need",
  "epdi",
  "eppadi",
  "kaatu",
  "kattu",
  "sollu",
  "pannu",
  "ku",
  "dikhao",
  "batao",
  "torisi",
  "heli",
  "காட்டு",
  "காட்டுங்கள்",
  "சொல்லு",
  "சொல்லுங்கள்",
  "க்கு",
  "दिखाओ",
  "बताओ",
  "मुझे",
  "का",
  "को",
  "ತೋರಿಸಿ",
  "ಹೇಳಿ",
  "ಗೆ",
];

/**
 * What to route to for a spoken sentence, decided on the device: a known place's name, or null when
 * this is not a route request (or the AI should work out the place). Without AI, the leftover words
 * are looked up as a place, and a bare "show the route" means the nearest hospital.
 */
export function localRouteQuery(utterance: string, aiAvailable: boolean): string | null {
  if (!isRouteRequest(utterance)) return null;
  const known = matchDestination(utterance);
  if (known) return known.name;
  if (aiAvailable) return null;
  let rest = ` ${utterance.toLowerCase().replace(/[.,!?।-]/g, " ")} `;
  for (const word of [...FILLER].toSorted((a, b) => b.length - a.length)) {
    rest = /^[\x20-\x7e]+$/.test(word)
      ? rest.replace(new RegExp(` ${escapeRegExp(word)}(?= )`, "g"), " ")
      : rest.split(word).join(" ");
  }
  return rest.replace(/\s+/g, " ").trim() || NEAREST;
}

export function nearestHospital(from: LatLng): Destination {
  const h = HOSPITALS.toSorted((a, b) => distanceMeters(from, a) - distanceMeters(from, b))[0];
  if (!h) return { name: "Coimbatore", ...COIMBATORE, markerId: null };
  return { name: h.name, lat: h.lat, lng: h.lng, markerId: h.id };
}

const NOMINATIM = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in";
const OUTSIDE_COIMBATORE_HINTS = [
  "ooty", "udhagamandalam", "coonoor", "nilgiris", "valparai", "kodaikanal", "munnar",
  "madurai", "chennai", "trichy", "salem", "erode", "karur", "dindigul", "palani",
  "bangalore", "bengaluru", "mysore", "mysuru", "kochi", "kerala", "hyderabad", "delhi", "mumbai",
];

async function fetchWithTimeout(url: string, ms: number, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function search(url: string, query: string): Promise<Destination | null> {
  const res = await fetchWithTimeout(url, 6000, { headers: { Accept: "application/json" } });
  if (!res.ok) return null;
  const rows: unknown = await res.json();
  const row = list(rows)[0];
  const text = (key: string) => {
    const v = prop(row, key);
    return typeof v === "string" ? v : "";
  };
  const lat = Number(text("lat") || Number.NaN);
  const lng = Number(text("lon") || Number.NaN);
  if (!row || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { name: text("name") || text("display_name").split(",")[0] || query, lat, lng, markerId: null };
}

/** Any real place by name with OpenStreetMap search: skips the Coimbatore-only box when another city is named. */
async function geocode(query: string): Promise<Destination | null> {
  const lower = query.toLowerCase();
  const outside = OUTSIDE_COIMBATORE_HINTS.some((city) => lower.includes(city));
  const q = encodeURIComponent(query);
  if (!outside) {
    const localHit = await search(`${NOMINATIM}&viewbox=76.60,11.35,77.35,10.75&bounded=1&q=${q}`, query);
    if (localHit) return localHit;
  }
  const indiaHit = await search(`${NOMINATIM}&q=${q}`, query);
  if (indiaHit) return indiaHit;
  const simplified = query.split(",")[0]?.trim();
  if (simplified && simplified !== query) {
    return search(`${NOMINATIM}&q=${encodeURIComponent(simplified)}`, simplified);
  }
  return null;
}

export async function resolveDestination(query: string, from: LatLng): Promise<Destination | null> {
  const text = query.trim();
  if (!text || text.toLowerCase() === NEAREST) return nearestHospital(from);
  const known = matchDestination(text);
  if (known) return known;
  try {
    return await geocode(text);
  } catch {
    return null;
  }
}

export function osrmUrl(from: LatLng, to: LatLng): string {
  return `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
}

/** The real driving route by road from the free OSRM service (with fast timeout so the UI never hangs). */
export async function fetchRoute(from: LatLng, to: LatLng): Promise<RoadRoute> {
  const res = await fetchWithTimeout(osrmUrl(from, to), 9000);
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const body: unknown = await res.json();
  const code = prop(body, "code");
  const route = list(prop(body, "routes"))[0];
  const distance = prop(route, "distance");
  const duration = prop(route, "duration");
  const points: LatLng[] = [];
  for (const pair of list(prop(prop(route, "geometry"), "coordinates"))) {
    const [lng, lat] = list(pair);
    if (typeof lng === "number" && typeof lat === "number") points.push({ lat, lng });
  }
  if (
    code !== "Ok" ||
    !route ||
    points.length < 2 ||
    typeof distance !== "number" ||
    typeof duration !== "number"
  ) {
    throw new Error(`OSRM ${typeof code === "string" ? code : "no route"}`);
  }
  return { points, meters: distance, seconds: duration, steps: readSteps(route) };
}

function stepKind(type: unknown, modifier: unknown): StepKind {
  const turn = typeof modifier === "string" ? modifier : "";
  if (type === "depart") return "start";
  if (type === "arrive") return "arrive";
  if (type === "roundabout" || type === "rotary") return "round";
  if (turn.includes("uturn")) return "uturn";
  if (turn.includes("left")) return "left";
  if (turn.includes("right")) return "right";
  return "straight";
}

function readSteps(route: unknown): RouteStep[] {
  return list(prop(list(prop(route, "legs"))[0], "steps")).map((step) => {
    const name = prop(step, "name");
    const meters = prop(step, "distance");
    const maneuver = prop(step, "maneuver");
    return {
      kind: stepKind(prop(maneuver, "type"), prop(maneuver, "modifier")),
      road: typeof name === "string" ? name.trim() : "",
      meters: typeof meters === "number" ? meters : 0,
    };
  });
}

/** The few turns worth reading out: the start, the longest named roads in travel order, and the arrival. */
export function keySteps(steps: readonly RouteStep[], max = 5): RouteStep[] {
  const merged: RouteStep[] = [];
  for (const step of steps) {
    if (step.kind === "arrive" || (!step.road && step.kind !== "start")) continue;
    const last = merged.at(-1);
    if (last && last.road === step.road) last.meters += step.meters;
    else merged.push({ ...step });
  }
  const [first, ...rest] = merged;
  if (!first) return [];
  const keep = new Set(rest.toSorted((a, b) => b.meters - a.meters).slice(0, Math.max(0, max - 2)));
  return [first, ...rest.filter((step) => keep.has(step)), { kind: "arrive", road: "", meters: 0 }];
}

/** The named road that carries most of the journey; "" when no road name is known. */
export function mainRoad(steps: readonly RouteStep[]): string {
  const totals = new Map<string, number>();
  for (const step of steps) if (step.road) totals.set(step.road, (totals.get(step.road) ?? 0) + step.meters);
  return [...totals].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/** Offline stand-in: straight-line distance stretched for real roads, at city driving speed. */
export function approxRoute(from: LatLng, to: LatLng): RoadRoute {
  const meters = distanceMeters(from, to) * 1.3;
  return { points: [from, to], meters, seconds: meters / (25000 / 3600), steps: [], approx: true };
}

export function routeMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60));
}

/** Google Maps turn-by-turn link; without `from`, Google starts at the phone's own location. */
export function googleNavUrl(to: LatLng, from: LatLng | null = null): string {
  const origin = from ? `&origin=${from.lat},${from.lng}` : "";
  return `https://www.google.com/maps/dir/?api=1${origin}&destination=${to.lat},${to.lng}&travelmode=driving`;
}

/** The small live route map shown inside the route card. */
export function embedMapUrl(from: LatLng, to: LatLng): string {
  return `https://maps.google.com/maps?saddr=${from.lat},${from.lng}&daddr=${to.lat},${to.lng}&output=embed`;
}

// ---------- Elder Route Risk Zones (shown on MapView & read aloud) ----------

type RiskZoneDef = {
  id: string;
  level: RiskLevel;
  lat: number;
  lng: number;
  radiusMeters: number;
  keywords: string[];
  title: Record<Lang, string>;
  warning: Record<Lang, string>;
  tip: Record<Lang, string>;
};

const ROUTE_RISK_ZONES: RiskZoneDef[] = [
  {
    id: "risk-isha-forest",
    level: "high",
    lat: 10.9782,
    lng: 76.7367,
    radiusMeters: 4500,
    keywords: ["isha", "adiyogi", "poondi", "velliangiri"],
    title: {
      en: "Poondi Forest Road & Long Campus Walk",
      ta: "பூண்டி காட்டுப் பாதை & நீண்ட நடை தூரம்",
      hi: "पूंडी जंगल मार्ग और लंबा पैदल रास्ता",
      kn: "ಪೂಂಡಿ ಅರಣ್ಯ ರಸ್ತೆ ಮತ್ತು ಉದ್ದ ನಡಿಗೆ",
    },
    warning: {
      en: "Wild elephant crossing risk after 6 PM on Poondi forest road, and long walking stretch inside the campus.",
      ta: "மாலை 6 மணிக்கு மேல் பூண்டி காட்டுப் பாதையில் யானை கடக்கும் அபாயம் உள்ளது; உள்ளே நடக்கும் தூரமும் அதிகம்.",
      hi: "शाम 6 बजे के बाद पूंडी जंगल रोड पर हाथी आने का खतरा रहता है और अंदर पैदल दूरी भी अधिक है।",
      kn: "ಸಂಜೆ 6ರ ನಂತರ ಪೂಂಡಿ ಅರಣ್ಯ ರಸ್ತೆಯಲ್ಲಿ ಆನೆ ದಾಟುವ ಅಪಾಯವಿದೆ ಹಾಗೂ ಒಳಗೆ ಹೆಚ್ಚು ನಡೆಯಬೇಕಾಗುತ್ತದೆ.",
    },
    tip: {
      en: "Return before 5:30 PM in daylight and use the free battery buggy inside.",
      ta: "மாலை 5:30க்குள் பகலிலேயே திரும்பவும்; உள்ளே இலவச பேட்டரி வண்டியைப் பயன்படுத்தவும்.",
      hi: "शाम 5:30 से पहले दिन के उजाले में लौटें और अंदर मुफ्त बैटरी गाड़ी लें।",
      kn: "ಸಂಜೆ 5:30ರ ಒಳಗೆ ಹಗಲಿನಲ್ಲೇ ಮರಳಿ ಮತ್ತು ಒಳಗೆ ಉಚಿತ ಬ್ಯಾಟರಿ ಗಾಡಿ ಬಳಸಿ.",
    },
  },
  {
    id: "risk-ooty-ghat",
    level: "high",
    lat: 11.345,
    lng: 76.845,
    radiusMeters: 9000,
    keywords: ["ooty", "botanical garden", "rose garden", "coonoor", "udhagamandalam"],
    title: {
      en: "Kallar–Coonoor Ghat Hairpin Bends",
      ta: "கல்லார்–குன்னூர் மலைப்பாதை கொண்டை ஊசி வளைவுகள்",
      hi: "कल्लार–कूनूर घाट के तीखे मोड़",
      kn: "ಕಲ್ಲಾರ್–ಕೂನೂರು ಘಾಟ್ ತಿರುವುಗಳು",
    },
    warning: {
      en: "Steep ghat road with sharp hairpin bends, fog, and motion sickness risk for seniors.",
      ta: "செங்குத்தான மலைப்பாதை, கூர்மையான வளைவுகள் மற்றும் பனிமூட்டம் காரணமாக தலைசுற்றல் ஏற்படலாம்.",
      hi: "खड़ी पहाड़ी सड़क, तीखे मोड़ और कोहरे के कारण बुजुर्गों को चक्कर आ सकते हैं।",
      kn: "ಕಡಿದಾದ ಘಾಟ್ ರಸ್ತೆ, ತೀಕ್ಷ್ಣ ತಿರುವುಗಳು ಮತ್ತು ಮಂಜಿನಿಂದ ತಲೆಸುತ್ತು ಬರಬಹುದು.",
    },
    tip: {
      en: "Travel in daylight, carry warm clothes and water, and avoid evening fog.",
      ta: "பகலில் பயணிக்கவும்; குளிருக்கு சால்வை, தண்ணீர் எடுத்துச் செல்லவும்.",
      hi: "दिन में यात्रा करें, गर्म कपड़े और पानी साथ रखें।",
      kn: "ಹಗಲಿನಲ್ಲಿ ಪ್ರಯಾಣಿಸಿ, ಬೆಚ್ಚಗಿನ ಬಟ್ಟೆ ಮತ್ತು ನೀರು ತೆಗೆದುಕೊಳ್ಳಿ.",
    },
  },
  {
    id: "risk-ooty-botanical",
    level: "caution",
    lat: 11.4188,
    lng: 76.7114,
    radiusMeters: 1500,
    keywords: ["government botanical garden", "ooty botanical garden", "botanical garden"],
    title: {
      en: "Sloped Lawns & Slippery Wet Paths",
      ta: "சாய்வான நடைபாதை & வழுக்கும் தரை",
      hi: "ढलान वाले रास्ते और फिसलन",
      kn: "ಇಳಿಜಾರು ದಾರಿ ಮತ್ತು ಜಾರುವ ನೆಲ",
    },
    warning: {
      en: "Terraced uphill slopes and damp stone walkways can be slippery, with heavy weekend crowds.",
      ta: "மேடு பள்ளமான பாதைகளும் ஈரமான கற்களும் வழுக்கக்கூடும்; வார இறுதியில் கூட்டமும் அதிகம்.",
      hi: "ऊपरी ढलान और गीले पत्थर फिसलन भरे हो सकते हैं; सप्ताहांत में भीड़ ज्यादा रहती है।",
      kn: "ಮೇಲ್ಮುಖ ದಾರಿಗಳು ಮತ್ತು ತೇವವಾದ ಕಲ್ಲುಗಳು ಜಾರಬಹುದು; ವಾರಾಂತ್ಯದಲ್ಲಿ ಜನಸಂದಣಿ ಹೆಚ್ಚು.",
    },
    tip: {
      en: "Visit before 10 AM, wear non-slip shoes, and rest at the lower lawn benches.",
      ta: "காலை 10 மணிக்குள் செல்லவும்; வழுக்காத செருப்பு அணிந்து கீழ்தள இருக்கைகளில் ஓய்வெடுக்கவும்.",
      hi: "सुबह 10 बजे से पहले जाएं, फिसलन-रहित जूते पहनें और नीचे की बेंचों पर आराम करें।",
      kn: "ಬೆಳಿಗ್ಗೆ 10ರ ಮೊದಲು ಭೇಟಿ ನೀಡಿ, ಜಾರದ ಪಾದರಕ್ಷೆ ಧರಿಸಿ ಮತ್ತು ಕೆಳಗಿನ ಬೆಂಚ್‌ಗಳಲ್ಲಿ ವಿಶ್ರಮಿಸಿ.",
    },
  },
  {
    id: "risk-marudhamalai",
    level: "caution",
    lat: 11.0462,
    lng: 76.8521,
    radiusMeters: 2500,
    keywords: ["marudhamalai", "marudamala"],
    title: {
      en: "Steep Temple Steps & Monkeys",
      ta: "செங்குத்தான படிகள் & குரங்குகள் எச்சரிக்கை",
      hi: "खड़ी सीढ़ियाँ और बंदरों से सावधानी",
      kn: "ಕಡಿದಾದ ಮೆಟ್ಟಿಲುಗಳು ಮತ್ತು ಕೋತಿಗಳ ಎಚ್ಚರಿಕೆ",
    },
    warning: {
      en: "Over 800 steep temple steps are tiring for knees, and monkeys may snatch food bags.",
      ta: "800க்கும் மேற்பட்ட செங்குத்தான படிகள் முட்டி வலி தரலாம்; குரங்குகள் கைப்பைகளைப் பறிக்க வாய்ப்புண்டு.",
      hi: "800 से अधिक खड़ी सीढ़ियाँ घुटनों के लिए कठिन हैं और बंदर खाने के बैग छीन सकते हैं।",
      kn: "800ಕ್ಕೂ ಹೆಚ್ಚು ಕಡಿದಾದ ಮೆಟ್ಟಿಲುಗಳು ಮೊಣಕಾಲಿಗೆ ಕಷ್ಟ; ಕೋತಿಗಳು ಆಹಾರದ ಚೀಲ ಕಸಿಯಬಹುದು.",
    },
    tip: {
      en: "Take the hill bus or auto up to the temple entrance and keep food covered.",
      ta: "படிகளில் ஏறாமல் மலைப்பேருந்து அல்லது ஆட்டோவில் கோவில் வாசல் வரை செல்லவும்.",
      hi: "सीढ़ियों की बजाय हिल बस या ऑटो से ऊपर जाएं और खाना ढककर रखें।",
      kn: "ಮೆಟ್ಟಿಲು ಹತ್ತದೆ ಹಿಲ್ ಬಸ್ ಅಥವಾ ಆಟೋದಲ್ಲಿ ಮೇಲಕ್ಕೆ ಹೋಗಿ.",
    },
  },
  {
    id: "risk-kutralam",
    level: "high",
    lat: 10.9415,
    lng: 76.6889,
    radiusMeters: 3500,
    keywords: ["kutralam", "siruvani"],
    title: {
      en: "Slippery Waterfall Rocks & Forest Zone",
      ta: "வழுக்கும் அருவிப் பாறைகள் & வனப்பகுதி",
      hi: "फिसलन भरी चट्टानें और जंगल क्षेत्र",
      kn: "ಜಾರುವ ಬಂಡೆಗಳು ಮತ್ತು ಅರಣ್ಯ ಪ್ರದೇಶ",
    },
    warning: {
      en: "Mossy wet rocks near the falls cause sudden slips; forest area closes early and has wildlife.",
      ta: "அருவிப் பாறைகள் மிக வழுக்கும்; வனப்பகுதி சீக்கிரம் மூடப்படும் மற்றும் வனவிலங்கு நடமாட்டம் உண்டு.",
      hi: "झरने के पास गीली चट्टानों पर फिसलने का खतरा है; जंगल क्षेत्र जल्दी बंद हो जाता है।",
      kn: "ಜಲಪಾತದ ಬಳಿ ತೇವವಾದ ಬಂಡೆಗಳು ಜಾರುತ್ತವೆ; ಅರಣ್ಯ ಪ್ರದೇಶ ಬೇಗನೆ ಮುಚ್ಚುತ್ತದೆ.",
    },
    tip: {
      en: "Do not step onto wet rocks; stay on the viewing rails and leave before 3:30 PM.",
      ta: "ஈரமான பாறைகளில் ஏற வேண்டாம்; பாதுகாப்பான பகுதியிலிருந்து பார்த்து 3:30க்குள் கிளம்பவும்.",
      hi: "गीली चट्टानों पर न चढ़ें; सुरक्षित रेलिंग के पास रहें और 3:30 बजे से पहले निकलें।",
      kn: "ತೇವವಾದ ಬಂಡೆಗಳ ಮೇಲೆ ಹತ್ತಬೇಡಿ; ಸುರಕ್ಷಿತ ಸ್ಥಳದಿಂದ ನೋಡಿ 3:30ರ ಒಳಗೆ ಮರಳಿ.",
    },
  },
  {
    id: "risk-valparai",
    level: "high",
    lat: 10.327,
    lng: 76.9554,
    radiusMeters: 8000,
    keywords: ["valparai"],
    title: {
      en: "40 Hairpin Bends & Wildlife Crossing",
      ta: "40 கொண்டை ஊசி வளைவுகள் & வனவிலங்குகள்",
      hi: "40 तीखे पहाड़ी मोड़ और वन्यजीव क्षेत्र",
      kn: "40 ಘಾಟ್ ತಿರುವುಗಳು ಮತ್ತು ವನ್ಯಜೀವಿ ವಲಯ",
    },
    warning: {
      en: "Very steep 40-hairpin ghat road with dense fog and elephant/bison crossings after dusk.",
      ta: "40 கொண்டை ஊசி வளைவுகள், அடர்ந்த பனி மற்றும் மாலை நேரத்தில் காட்டுயானை நடமாட்டம் உண்டு.",
      hi: "40 तीखे मोड़, घना कोहरा और शाम को हाथी व जंगली जानवरों का खतरा रहता है।",
      kn: "40 ತೀಕ್ಷ್ಣ ತಿರುವುಗಳು, ದಟ್ಟ ಮಂಜು ಮತ್ತು ಸಂಜೆ ಆನೆಗಳ ಸಂಚಾರವಿರುತ್ತದೆ.",
    },
    tip: {
      en: "Cross the ghat only between 7 AM and 4 PM with an experienced driver.",
      ta: "காலை 7 முதல் மாலை 4 மணிக்குள் மட்டுமே அனுபவமிக்க ஓட்டுநருடன் பயணிக்கவும்.",
      hi: "केवल सुबह 7 से शाम 4 बजे के बीच अनुभवी ड्राइवर के साथ ही यात्रा करें।",
      kn: "ಬೆಳಿಗ್ಗೆ 7 ರಿಂದ ಸಂಜೆ 4 ರ ಒಳಗೆ ಮಾತ್ರ ಅನುಭವಿ ಚಾಲಕರೊಂದಿಗೆ ಪ್ರಯಾಣಿಸಿ.",
    },
  },
  {
    id: "risk-gandhipuram",
    level: "caution",
    lat: 11.0183,
    lng: 76.9674,
    radiusMeters: 900,
    keywords: ["gandhipuram", "town hall", "ukkadam", "oppanakara"],
    title: {
      en: "Heavy Bus & Market Traffic Crossing",
      ta: "அதிக பேருந்து மற்றும் சந்தை போக்குவரத்து நெரிசல்",
      hi: "भारी बस और बाज़ार ट्रैफिक",
      kn: "ಭಾರೀ ಬಸ್ ಮತ್ತು ಮಾರುಕಟ್ಟೆ ಟ್ರಾಫಿಕ್",
    },
    warning: {
      en: "Busy bus lanes and fast-moving two-wheelers make road crossing risky for seniors.",
      ta: "வேகமாகச் செல்லும் பேருந்துகள் மற்றும் இருசக்கர வாகனங்களால் சாலை கடப்பது சிரமம்.",
      hi: "तेज़ बसों और दोपहिया वाहनों के कारण सड़क पार करना बुजुर्गों के लिए कठिन है।",
      kn: "ವೇಗವಾಗಿ ಬರುವ ಬಸ್ ಮತ್ತು ಬೈಕ್‌ಗಳಿಂದ ರಸ್ತೆ ದಾಟುವುದು ಅಪಾಯಕಾರಿ.",
    },
    tip: {
      en: "Ask the auto to drop you right at the gate and cross only at signal crosswalks.",
      ta: "ஆட்டோவை வாசலில் நிறுத்தச் சொல்லி, சிக்னல் உள்ள இடத்தில் மட்டுமே சாலை கடக்கவும்.",
      hi: "ऑटो को सीधे गेट पर रोकने को कहें और केवल सिग्नल पर ही सड़क पार करें।",
      kn: "ಆಟೋವನ್ನು ಗೇಟ್ ಬಳಿಯೇ ನಿಲ್ಲಿಸಲು ಹೇಳಿ ಮತ್ತು ಸಿಗ್ನಲ್‌ನಲ್ಲಿ ಮಾತ್ರ ರಸ್ತೆ ದಾಟಿ.",
    },
  },
];

function routePassesNear(points: readonly LatLng[], zone: LatLng, radiusMeters: number): boolean {
  if (!points.length) return false;
  const stride = Math.max(1, Math.floor(points.length / 80));
  for (let i = 0; i < points.length; i += stride) {
    const pt = points[i];
    if (pt && distanceMeters(pt, zone) <= radiusMeters) return true;
  }
  const last = points[points.length - 1];
  return last ? distanceMeters(last, zone) <= radiusMeters : false;
}

/** Returns localized elder safety warnings for risky spots along the road route or at the destination. */
export function routeRisks(dest: Destination, points: readonly LatLng[], lang: Lang): RouteRisk[] {
  const nameLower = dest.name.toLowerCase();
  const matched: RouteRisk[] = [];
  for (const zone of ROUTE_RISK_ZONES) {
    const byKeyword = zone.keywords.some((k) => nameLower.includes(k));
    const byDestination = distanceMeters(dest, zone) <= zone.radiusMeters;
    const byPath = routePassesNear(points, zone, zone.radiusMeters);
    if (byKeyword || byDestination || byPath) {
      matched.push({
        id: zone.id,
        level: zone.level,
        lat: zone.lat,
        lng: zone.lng,
        title: zone.title[lang],
        warning: zone.warning[lang],
        tip: zone.tip[lang],
      });
    }
  }
  return matched;
}
