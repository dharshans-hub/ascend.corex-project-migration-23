import { bestAliasMatch } from "./correction";
import type { ConversationMemory, LastContext, VoiceTurn } from "./conversation";
import { HOSPITALS } from "./data";
import { COIMBATORE, distanceMeters, kmLabel, type LatLng } from "./geo";
import { tr, type Lang } from "./i18n";
import { placeDetails } from "./place-details";
import { VISIT_PLACES, placeSummary } from "./places";
import { fareRange } from "./rides";
import { estimateRideFares } from "./rides";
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

export function guidanceForPlace(place: TouristPlace, position: LatLng | null, lang: Lang): LastContext {
  const from = position ?? COIMBATORE;
  const distanceKm = distanceMeters(from, place) / 1000;
  const nearest = HOSPITALS.toSorted((a, b) => distanceMeters(place, a) - distanceMeters(place, b))[0];
  const translated = placeDetails(place, lang);
  const placeRisks = place.localSafety?.[lang] ?? translated.risks;
  const access = place.localAccess?.[lang] ?? tr(lang, "accessGeneric");
  const hospital = nearest
    ? fill(tr(lang, "nearestHospitalDistance"), {
        name: nearest.name,
        km: kmLabel(distanceMeters(place, nearest)),
      })
    : "";
  return {
    placeId: place.id,
    placeName: place.name,
    from,
    fromCentre: position === null,
    distanceKm,
    fares: estimateRideFares(distanceKm),
    safetyRisks: [...placeRisks, access, ...(hospital ? [hospital] : [])],
  };
}

export function guidanceForText(text: string, position: LatLng | null, lang: Lang): LastContext | null {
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
    const place = touristPlaceById(context.placeId);
    return place ? `${placeSummary(place, lang)} ${guidanceSpeech(context, lang)}` : null;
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
