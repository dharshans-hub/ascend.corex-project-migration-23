import { bestAliasMatch } from "./correction";
import { CHAIN_PHARMACY_PINS, HOSPITALS, HOTELS } from "./data";
import { COIMBATORE, distanceMeters, type LatLng } from "./geo";
import { TOURIST_PLACES } from "./guidance";
import { list, prop } from "./json";
import { NEARBY_PLACES } from "./nearby";

/** A place a route can end at; markerId is set when the map already shows a pin for it. */
export type Destination = LatLng & { name: string; markerId: string | null };
export type RoadRoute = { points: LatLng[]; meters: number; seconds: number };

/** Sent as the destination when the user asked for a route without naming a place. */
export const NEAREST = "nearest";

// Names as speech recognition writes them in Tamil, Hindi and Kannada script.
const NATIVE_ALIASES: Record<string, string[]> = {
  kmch: ["கேஎம்சிஎச்", "கேஎம்சிஹெச்", "கோவை மெடிக்கல்", "केएमसीएच", "ಕೆಎಂಸಿಎಚ್"],
  psg: ["பிஎஸ்ஜி", "पीएसजी", "ಪಿಎಸ್ಜಿ", "ಪಿಎಸ್‌ಜಿ"],
  kg: ["கேஜி", "केजी", "ಕೆಜಿ"],
  ganga: ["கங்கா", "गंगा", "ಗಂಗಾ"],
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

const PLACES: { place: Destination; aliases: string[] }[] = [
  // The owner's exact positions for places to visit, hotels, pharmacies and restaurants come first.
  ...NEARBY_PLACES.filter((p) => p.category !== "hospital").map((p) => ({
    place: { name: p.name, lat: p.lat, lng: p.lng, markerId: null },
    aliases: [p.name, ...p.aliases],
  })),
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
    aliases: [p.name, ...p.aliases],
  })),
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
  "vazhi",
  "vali kaatu",
  "poganum",
  "ponum",
  "poganam",
  "rasta",
  "raasta",
  "jaana hai",
  "jana hai",
  "le chalo",
  "daari",
  "dhaari",
  "hogabeku",
  "hogbeku",
  "வழி",
  "பாதை",
  "போகணும்",
  "போக வேண்டும்",
  "செல்ல வேண்டும்",
  "போக",
  "சுற்றி பார்க்க",
  "रास्ता",
  "रास्ते",
  "मार्ग",
  "जाना है",
  "घूमने जाना",
  "ले चलो",
  "ದಾರಿ",
  "ಮಾರ್ಗ",
  "ಹೋಗಬೇಕು",
  "ಭೇಟಿ",
];

/** True for "KMCH route kaatu", "PSG vazhi sollu", "रास्ता दिखाओ", "ದಾರಿ ತೋರಿಸಿ" and similar. */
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

/** Look up any other Coimbatore place by name with the free OpenStreetMap search. */
async function geocode(query: string): Promise<Destination | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&viewbox=76.80,11.25,77.25,10.85&bounded=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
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
  return {
    name: text("name") || text("display_name").split(",")[0] || query,
    lat,
    lng,
    markerId: null,
  };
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
  return `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
}

/** The real driving route by road from the free OSRM service. */
export async function fetchRoute(from: LatLng, to: LatLng): Promise<RoadRoute> {
  const res = await fetch(osrmUrl(from, to));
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
  return { points, meters: distance, seconds: duration };
}

export function routeMinutes(seconds: number): number {
  return Math.max(1, Math.round(seconds / 60));
}

export function googleNavUrl(to: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}&travelmode=driving`;
}
