import { bestAliasMatch } from "./correction";
import type { ConversationMemory, LastContext, VoiceTurn } from "./conversation";
import { HOSPITALS } from "./data";
import { COIMBATORE, distanceMeters, kmLabel, type LatLng } from "./geo";
import { tr, type Lang, type StrKey } from "./i18n";
import { nearbyById, resolvePlace, type NearbyPlace, type RiskTag } from "./nearby";
import { placeDetails } from "./place-details";
import { VISIT_PLACES, placeSummary } from "./places";
import { estimateRideFares, fareRange } from "./rides";
import { EXTRA_TOURIST_PLACES, type TouristPlace } from "./tourist-places";
import { fill } from "./sos";

export const TOURIST_PLACES: TouristPlace[] = [...VISIT_PLACES, ...EXTRA_TOURIST_PLACES];

export function findTouristPlace(utterance: string): TouristPlace | null {
  const match = bestAliasMatch(
    utterance,
    TOURIST_PLACES.map((place) => ({ value: place, aliases: [place.name, ...place.aliases] })),
  );
  return match?.value ?? null;
}

export function touristPlaceById(id: string): TouristPlace | null {
  return TOURIST_PLACES.find((place) => place.id === id) ?? null;
}

type Target = LatLng & { id: string; name: string; area: string };

function buildContext(target: Target, risks: string[], position: LatLng | null, lang: Lang, withHospital: boolean): LastContext {
  const from = position ?? COIMBATORE;
  const distanceKm = distanceMeters(from, target) / 1000;
  const nearest = HOSPITALS.toSorted((a, b) => distanceMeters(target, a) - distanceMeters(target, b))[0];
  const hospital =
    withHospital && nearest
      ? fill(tr(lang, "nearestHospitalDistance"), { name: nearest.name, km: kmLabel(distanceMeters(target, nearest)) })
      : "";
  return {
    placeId: target.id,
    placeName: target.name,
    area: target.area,
    to: { lat: target.lat, lng: target.lng },
    from,
    fromCentre: position === null,
    distanceKm,
    fares: estimateRideFares(distanceKm),
    safetyRisks: [...risks, ...(hospital ? [hospital] : [])],
  };
}

function touristRisks(place: TouristPlace, lang: Lang): string[] {
  return [
    ...(place.localSafety?.[lang] ?? placeDetails(place, lang).risks),
    place.localAccess?.[lang] ?? tr(lang, "accessGeneric"),
  ];
}

export function guidanceForPlace(place: TouristPlace, position: LatLng | null, lang: Lang): LastContext {
  return buildContext(place, touristRisks(place, lang), position, lang, true);
}

const TAG_KEY: Record<RiskTag, StrKey> = {
  stairs: "tagStairs", heat: "tagHeat", slippery: "tagSlippery", crowd: "tagCrowd", traffic: "tagTraffic", forest: "tagForest",
  lift: "tagLift", queue: "tagQueue", spice: "tagSpice", standing: "tagStanding", emergency: "tagEmergency",
};

/** Fares from the live position plus elder risk notes for a place in the nearby list. */
export function guidanceForNearby(item: NearbyPlace, position: LatLng | null, lang: Lang): LastContext {
  const guide = item.guide ? touristPlaceById(item.guide) : null;
  const risks = guide
    ? touristRisks(guide, lang)
    : [...item.tags.map((tag) => tr(lang, TAG_KEY[tag])), tr(lang, item.wheelchair ? "tagWheelYes" : "tagWheelNo")];
  return buildContext(item, risks, position, lang, item.category !== "hospital");
}

/** Rebuild a remembered place for a new language or position. */
export function contextById(id: string, position: LatLng | null, lang: Lang): LastContext | null {
  const item = nearbyById(id);
  if (item) return guidanceForNearby(item, position, lang);
  const place = touristPlaceById(id);
  return place ? guidanceForPlace(place, position, lang) : null;
}

/** The nearby list (exact positions, half names) is tried first, then the other places to visit. */
export function guidanceForText(text: string, position: LatLng | null, lang: Lang): LastContext | null {
  const item = resolvePlace(text);
  if (item) return guidanceForNearby(item, position, lang);
  const place = findTouristPlace(text);
  return place ? guidanceForPlace(place, position, lang) : null;
}

export function fareRangeText(context: LastContext, lang: Lang): string {
  const range = fareRange(context.fares);
  return fill(tr(lang, "fareSpoken"), {
    name: context.placeName,
    km: context.distanceKm.toFixed(1),
    min: range.min,
    max: range.max,
  });
}

export function safetyText(context: LastContext, lang: Lang): string {
  return fill(tr(lang, "safetySpoken"), {
    name: context.placeName,
    risks: context.safetyRisks.map((risk) => risk.replace(/[.।]+$/u, "")).join(". "),
  });
}

export function guidanceSpeech(context: LastContext, lang: Lang): string {
  return `${fareRangeText(context, lang)} ${safetyText(context, lang)}`;
}

const FARE_WORDS = ["ola", "uber", "fare", "price", "cost", "charge", "கட்டணம்", "விலை", "எவ்வளவு", "किराया", "कीमत", "कितना", "ಶುಲ್ಕ", "ಬೆಲೆ", "ಎಷ್ಟು"];
const SAFETY_WORDS = ["risk", "safe", "stairs", "steps", "wheelchair", "danger", "பாதுகாப்பு", "படி", "ஆபத்து", "சக்கர", "सुरक्षित", "जोखिम", "सीढ़", "व्हीलचेयर", "ಸುರಕ್ಷಿತ", "ಅಪಾಯ", "ಮೆಟ್ಟಿಲು", "ವೀಲ್"];
const MORE_WORDS = ["more", "tell me", "about it", "there", "இதை", "அங்கு", "மேலும்", "इसके", "वहाँ", "और बताओ", "ಇದರ", "ಅಲ್ಲಿ", "ಹೇಳು"];

function includesAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

/** Direct local answers for the common follow-ups when no Gemini key is saved. */
export function localFollowUp(question: string, memory: ConversationMemory, lang: Lang): string | null {
  const context = memory.lastContext;
  if (!context) return null;
  const text = question.toLowerCase();
  if (includesAny(text, FARE_WORDS)) return fareRangeText(context, lang);
  if (includesAny(text, SAFETY_WORDS)) return safetyText(context, lang);
  if (includesAny(text, MORE_WORDS)) {
    const place = touristPlaceById(nearbyById(context.placeId)?.guide ?? context.placeId);
    return `${place ? `${placeSummary(place, lang)} ` : ""}${guidanceSpeech(context, lang)}`;
  }
  return null;
}

/** Compact JSON-safe memory sent to Gemini with the next question. */
export function memoryPrompt(memory: ConversationMemory): string {
  return JSON.stringify({ voiceHistory: memory.voiceHistory.slice(-8), lastContext: memory.lastContext });
}

export function rememberAnswer(memory: ConversationMemory, question: string, reply: string, lang: Lang): VoiceTurn[] {
  return [...memory.voiceHistory, { question, reply, lang }].slice(-8);
}

export function extraPlaceFacts(): string {
  return EXTRA_TOURIST_PLACES.map(
    (place) =>
      `- ${place.name}, ${place.area}. Open: ${place.timings}. Least crowded: ${place.quiet}. Getting there: ${place.travel} Risks: ${place.risks.join(", ")}. Accessibility: ${place.localAccess?.en ?? "Ask staff for step-free help"}.`,
  ).join("\n");
}
