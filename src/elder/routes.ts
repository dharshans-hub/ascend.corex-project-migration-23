import { bestAliasMatch } from "./correction";
import { CHAIN_PHARMACY_PINS, HOSPITALS, HOTELS } from "./data";
import { COIMBATORE, distanceMeters, type LatLng } from "./geo";
import { TOURIST_PLACES } from "./guidance";
import { list, prop } from "./json";
import { NEARBY_PLACES } from "./nearby";

/** A place a route can end at; markerId is set when the map already shows a pin for it. */
export type Destination = LatLng & { name: string; markerId: string | null };
export type StepKind = "start" | "left" | "right" | "straight" | "uturn" | "round" | "arrive";
export type RouteStep = { kind: StepKind; road: string; meters: number };
/** `approx` marks a straight-line estimate used when the road service cannot be reached. */
export type RoadRoute = { points: LatLng[]; meters: number; seconds: number; steps: RouteStep[]; approx?: boolean };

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
  // Places that have no pin of their own on the map: restaurants and the rest of the nearby list.
  ...NEARBY_PLACES.filter((p) => p.category !== "hospital").map((p) => ({
    place: { name: p.name, lat: p.lat, lng: p.lng, markerId: null },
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

const NOMINATIM = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in";

async function search(url: string, query: string): Promise<Destination | null> {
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
  return { name: text("name") || text("display_name").split(",")[0] || query, lat, lng, markerId: null };
}

/** Any real place by name with the free OpenStreetMap search: around Coimbatore first, then all of India. */
async function geocode(query: string): Promise<Destination | null> {
  const q = encodeURIComponent(query);
  return (
    (await search(`${NOMINATIM}&viewbox=76.60,11.35,77.35,10.75&bounded=1&q=${q}`, query)) ??
    (await search(`${NOMINATIM}&q=${q}`, query))
  );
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
