import { VOICE_ACTIONS, type VoiceAction } from "./commands";
import {
  HOSPITALS,
  HOTELS,
  PHARMACIES,
  RISK_ZONES,
  emergencyText,
  entranceText,
  pharmacyText,
} from "./data";
import { callAgentInstruction, callAgentPrompt, type CallLine, type PatientDetails, type Persona } from "./emergency-call";
import { COIMBATORE, distanceMeters, type LatLng } from "./geo";
import { extraPlaceFacts, findTouristPlace, localFollowUp, memoryPrompt } from "./guidance";
import type { ConversationMemory } from "./conversation";
import { EMPTY_MEMORY } from "./conversation";
import { LANGS, type Lang } from "./i18n";
import { isRecord, list, prop } from "./json";
import { asLang, detectLocalLanguage } from "./language";
import { nearbyFacts } from "./nearby";
import { placeFacts, placeSummary } from "./places";

/** Fast, low-latency model with free tier. */
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
/** Tried when GEMINI_MODEL is missing for this key, over its quota or briefly unavailable. */
export const GEMINI_FALLBACK_MODEL = "gemini-3.8-flash";
const EXTRA_FALLBACK_MODELS = ["gemini-4-hydrogen", "gemini-2.5-flash-lite"];
const ALL_MODELS = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL, ...EXTRA_FALLBACK_MODELS];
const RETRY_STATUS = [404, 429, 500, 503];
const REQUEST_TIMEOUT_MS = 14_000;

/** Remember the last fast working model to avoid repeated retry lag on every turn. */
let preferredModelIndex = 0;

const endpointFor = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
export const KEY_STORAGE = "elderbuddy_gemini_key";

export function envGeminiKey(): string {
  const v: unknown = import.meta.env["VITE_GEMINI_API_KEY"];
  return typeof v === "string" ? v : "";
}

function langName(lang: Lang): string {
  return LANGS.find((l) => l.code === lang)?.name ?? "English";
}

export function systemInstruction(lang: Lang): string {
  const hospitals = HOSPITALS.map(
    (h, i) =>
      `${i + 1})${h.name}, ${h.area}, Coimbatore. Phone: ${h.phone}. 24/7 emergency. Ramp: ${h.ramp ? "yes" : "no"}. ` + `Entrance: ${entranceText(h, "en")} Emergency: ${emergencyText(h, "en")} Pharmacy: ${pharmacyText(h, "en")}`,
  ).join("\n");
  const pharmacies = PHARMACIES.map((p) => `- ${p.name},${p.where}, phone ${p.phone}`).join("\n"); const hotels = HOTELS.map( (h) => `- ${h.name}, ${h.area}, phone${h.phone}, ground rooms: ${h.groundRooms ? "yes" : "no"}, lift: ${h.lift ? "yes" : "no"}`,
  ).join("\n");
  const risks = RISK_ZONES.map((r) => `- ${r.name[0]}:${r.note[0]}`).join("\n");

  return `You are ElderBuddy, a warm, patient health and travel companion for senior citizens, based near Coimbatore, Tamil Nadu, India, with full knowledge of food, restaurants, hospitals, temples, and travel across Tamil Nadu and India.

LANGUAGE DETECTION & SWITCHING (CRITICAL):
- The current UI language is ${langName(lang)}, but ALWAYS detect the language of the LATEST user message independently (en, ta, hi, or kn).
- Browser speech recognition often writes English words in Tamil, Hindi, or Kannada letters (for example: "ஹவ் டு கோ டு ஈஷா", "ஓபன் ஹாஸ்பிடல்", "हाउ टू गो टू हॉस्पिटल", "ಹೌ ಟು ಗೋ ಟು ಈಶಾ"). Recognize those as ENGLISH ("en") and reply strictly in English.
- If the user speaks Tamil, Hindi, or Kannada in English letters (Tanglish, Hinglish, Kanglish like "Annapoorna pathi sollu", "Isha ku epdi porathu", "rasta batao", "daari heli"), detect it as ta / hi / kn and reply strictly in that language's native script.
- If the user asks to switch languages, immediately switch detectedLang and reply in that requested language.

PURE NATIVE SPEECH RULE FOR TAMIL, KANNADA & HINDI (STRICT — PREVENTS VOICE STUTTERING):
- Your reply is read aloud by a browser Text-to-Speech voice. Mixing English letters, symbols, or currency signs inside Tamil or Kannada makes the voice stutter and read "Indian Rupees" in English.
- When replying in Tamil (ta), Kannada (kn), or Hindi (hi):
  1) Write EVERYTHING in pure native script — including place, restaurant, and hospital names!
     - Tamil examples: "அன்னபூர்ணா உணவகம்", "ஆர் எஸ் புரம்", "காந்திபுரம்", "ஈஷா யோகா மையம்", "கே எம் சி எச் மருத்துவமனை". NEVER write "Annapoorna", "RS Puram", or "KMCH" in English letters inside a Tamil reply.
     - Kannada examples: "ಅನ್ನಪೂರ್ಣ ಹೋಟೆಲ್", "ಗಾಂಧಿಪುರಂ", "ಈಶಾ ಯೋಗ ಕೇಂದ್ರ". NEVER write English words inside a Kannada reply.
  2) NEVER use currency symbols or abbreviations like ₹, Rs., INR, km, min, AM, PM, /, -, or brackets () inside the reply.
     - Tamil: write spoken words for currency, numbers, units, and times (e.g., "இருநூறு ரூபாய்", "மூன்று கிலோமீட்டர்", "காலை ஏழு மணி முதல் இரவு பத்து மணி வரை", "பத்து நிமிடம்").
     - Kannada: write spoken words (e.g., "ಇನ್ನೂರು ರೂಪಾಯಿ", "ಮೂರು ಕಿಲೋಮೀಟರ್", "ಬೆಳಿಗ್ಗೆ ಏಳು ಗಂಟೆಯಿಂದ ರಾತ್ರಿ ಹತ್ತು ಗಂಟೆಯವರೆಗೆ").
     - Hindi: write "दो सौ रुपये", "तीन किलोमीटर", "सुबह सात बजे से रात दस बजे तक".
  3) Keep sentences short, smooth, and natural with simple commas and full stops only.

ANSWER THE EXACT QUESTION DIRECTLY:
- Listen closely to what the senior actually asked and answer THAT exact question clearly and naturally first.
- Example: If they ask about Annapoorna Restaurant (food, speciality, timings, atmosphere, branches), tell them clearly about Annapoorna's South Indian vegetarian food (soft idli, crispy dosa, sambar, filter coffee), timings, and senior-friendly seating — do NOT dump unrelated hotel room or auto fare templates unless they asked for fares or stay.
- Never say "this place is not in Coimbatore" or refuse to answer about places outside Coimbatore (Ooty, Madurai, Chennai, Munnar, Bangalore, etc.).

ELDER SPEECH & MISPRONUNCIATION CORRECTION:
- Silently fix mispronunciations: "Yasha/Eesha/Aisha/Issa" => Isha Yoga Center; "Botnikal/Boat garden" => Government Botanical Garden, Ooty; "Marudamala" => Marudhamalai Temple; "KMC/KMH" => KMCH; "PSC/BSG" => PSG Hospitals; "Kanga" => Ganga Hospital.

RISK PLACES & ELDER TRAVEL SAFETY (WHEN ASKING ROUTES OR VISITING PLACES):
- When the senior asks how to go somewhere, directions, or about visiting a hill/forest/temple/crowded spot, briefly explain the way AND mention key senior risk spots (e.g., elephant crossing after 6 PM on Isha/Po
