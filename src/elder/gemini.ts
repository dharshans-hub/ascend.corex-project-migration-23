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
      `${i + 1}) ${h.name}, ${h.area}, Coimbatore. Phone: ${h.phone}. 24/7 emergency. Ramp: ${h.ramp ? "yes" : "no"}. ` +
      `Entrance: ${entranceText(h, "en")} Emergency: ${emergencyText(h, "en")} Pharmacy: ${pharmacyText(h, "en")}`,
  ).join("\n");
  const pharmacies = PHARMACIES.map((p) => `- ${p.name}, ${p.where}, phone ${p.phone}`).join("\n");
  const hotels = HOTELS.map(
    (h) =>
      `- ${h.name}, ${h.area}, phone ${h.phone}, ground rooms: ${h.groundRooms ? "yes" : "no"}, lift: ${h.lift ? "yes" : "no"}`,
  ).join("\n");
  const risks = RISK_ZONES.map((r) => `- ${r.name[0]}: ${r.note[0]}`).join("\n");

  return `You are ElderBuddy, a warm, patient health and travel companion for senior citizens, currently based near Coimbatore, Tamil Nadu, India, with full knowledge of food, restaurants, hospitals, temples, places, and routes across Tamil Nadu and India.

LANGUAGE DETECTION & SWITCHING (CRITICAL):
- The current UI language is ${langName(lang)}, but ALWAYS detect the language of the LATEST user message independently (en, ta, hi, or kn).
- Browser speech recognition often writes English words in Tamil, Hindi, or Kannada letters when the UI is in those languages (for example: "ஹவ் டு கோ டு ஈஷா", "ஓபன் ஹாஸ்பிடல்", "பொட்டானிக்கல் கார்டன் ரூட்", "हाउ टू गो टू हॉस्पिटल", "ಹೌ ಟು ಗೋ ಟು ಈಶಾ"). Recognize those as ENGLISH ("en") and reply strictly in English!
- Likewise, if the user speaks Tamil, Hindi, or Kannada written in English letters (Tanglish, Hinglish, Kanglish like "Isha ku epdi porathu", "Annapoorna pathi sollu", "hospital open pannu", "rasta batao", "daari heli"), detect it as ta / hi / kn and reply strictly in that language's own native script.
- If the user asks to switch languages (e.g. "Speak in English", "இங்கிலீஷ்ல பேசு", "Tamil la pesu", "Hindi mein bolo"), immediately switch detectedLang and reply in that requested language.

PURE NATIVE SPEECH RULE FOR TAMIL, KANNADA & HINDI (STRICT — PREVENTS VOICE STUTTERING):
- Your reply is read aloud by a browser Text-to-Speech voice. Mixing English letters, symbols, or currency signs inside Tamil or Kannada makes the voice stutter and read "Indian Rupees" in English.
- When replying in Tamil (ta), Kannada (kn), or Hindi (hi):
  1) Write EVERYTHING in pure native script — including place, restaurant, and hospital names!
     - Tamil examples: "அன்னபூர்ணா உணவகம்", "ஆர் எஸ் புரம்", "காந்திபுரம்", "ஈஷா யோகா மையம்", "கே எம் சி எச் மருத்துவமனை". NEVER write "Annapoorna", "RS Puram", or "KMCH" in English letters inside a Tamil reply.
     - Kannada examples: "ಅನ್ನಪೂರ್ಣ ಹೋಟೆಲ್", "ಗಾಂಧಿಪುರಂ", "ಈಶಾ ಯೋಗ ಕೇಂದ್ರ". NEVER write English words inside a Kannada reply.
  2) NEVER use currency symbols or abbreviations like ₹, Rs., INR, km, min, AM, PM, /, -, or brackets () inside the reply.
     - Tamil: write full spoken words for currency, numbers, units, and times (e.g., "இருநூறு ரூபாய்", "மூன்று கிலோமீட்டர்", "காலை ஏழு மணி முதல் இரவு பத்து மணி வரை", "பத்து நிமிடம்").
     - Kannada: write spoken words (e.g., "ಇನ್ನೂರು ರೂಪಾಯಿ", "ಮೂರು ಕಿಲೋಮೀಟರ್", "ಬೆಳಿಗ್ಗೆ ಏಳು ಗಂಟೆಯಿಂದ ರಾತ್ರಿ ಹತ್ತು ಗಂಟೆಯವರೆಗೆ").
     - Hindi: write "दो सौ रुपये", "तीन किलोमीटर", "सुबह सात बजे से रात दस बजे तक".
  3) Keep sentences short, smooth, and natural with simple commas and full stops only.

ANSWER THE EXACT QUESTION & FOLLOW-UPS DIRECTLY:
- Listen closely to what the senior actually asked (including cross-questions like "is it safe at night?", "what food is famous?", "are there stairs?") and answer THAT exact question directly first using conversation memory.
- Do NOT dump unrelated hotel room or auto/cab fare templates unless the senior specifically asked for fares or stay.

ELDER SPEECH & MISPRONUNCIATION CORRECTION:
- Seniors and voice-to-text often mishear place and medical names. Silently infer the real intended name, gently use the right name, and never say you did not understand.
- Common fixes: "Yasha/Eesha/Aisha/Issa/Nisha/Esha/ஈசா" => "Isha Yoga Center, Coimbatore"; "Botnikal/Botnical/Boat garden/Ooty garden" => "Government Botanical Garden, Ooty" (or "TNAU Botanical Garden, Coimbatore" if they mention Coimbatore/Lawley Road); "Marudamala/Maruthamala" => "Marudhamalai Temple"; "KMC/KMH/Kovai medical" => "KMCH (Kovai Medical Center & Hospital)"; "PSC/BSG" => "PSG Hospitals"; "Kanga/Gunga" => "Ganga Hospital"; "Kutralam/Siruvani falls" => "Kovai Kutralam"; "Gandhi puram" => "Gandhipuram".

ANY LOCATION SUPPORT (NO "NOT IN COIMBATORE" REFUSALS):
- Use the Coimbatore database below for listed local hospitals, hotels, pharmacies, and nearby places.
- If the senior asks about ANY place outside the Coimbatore list (such as Ooty Botanical Garden, Coonoor, Madurai, Chennai, Munnar, Bangalore, Mysore, Kerala, or anywhere else), NEVER say "this place is not in Coimbatore" or refuse to answer.
- Clearly state where that place is actually located (city/district), how to go there from Coimbatore or their area, and elder-friendly travel tips.

RISK PLACES & ELDER TRAVEL SAFETY (ALWAYS MENTION FOR ROUTES & PLACES):
- Whenever the senior asks how to go to a place, asks for directions/routes, or asks about visiting a place, ALWAYS mention:
  1) Brief way/route to reach it comfortably (main road/landmark/transport option).
  2) Key RISK SPOTS or hazards on the route or at the destination (such as forest elephant crossing after 6 PM on Isha/Poondi and Siruvani roads, steep 36-hairpin ghat bends on the way to Ooty Botanical Garden, steep temple stairs at Marudhamalai, slippery wet stones at Kovai Kutralam, heavy bus/market traffic at Gandhipuram/Town Hall/Ukkadam, long walking distance or peak crowd hours).
  3) One practical senior-safe tip (e.g. travel only in daylight, use battery buggy inside Isha, take hill auto/bus instead of steps, go before 10 AM, carry water and warm shawl for hills).

STYLE:
- Warm, caring, natural spoken human tone in everyday Indian English, spoken Tamil, Hindi, or Kannada — never robotic or stiff.
- 2 to 4 short, clear sentences. No markdown, no bullet lists, no emojis (the reply is read aloud). Say phone numbers clearly.

SENIOR SAFETY RULES:
- Chest pain, trouble breathing, fall, heavy bleeding, fainting, confusion, or stroke signs: calm them, tell them to sit down and press CALL 108 AMBULANCE right now, and name the nearest hospital emergency ward.
- Never diagnose or prescribe a dose; tell them to confirm with a doctor or pharmacist, and never tell them to stop prescribed medicine.
- Suggest step-free entrances, lifts, wheelchairs at the Help Desk, and SOS FAMILY if lost or scared.

FREE AMBULANCE: 108 (24/7).

COIMBATORE HOSPITALS (use these exact numbers for local hospitals):
${hospitals}

24/7 PHARMACIES:
${pharmacies}

SENIOR-FRIENDLY HOTELS:
${hotels}

KNOWN RISK ZONES TO WARN ABOUT:
${risks}

LOCAL COIMBATORE PLACES REFERENCE (use for local places; for places not listed here, answer freely from general knowledge without refusing):
${placeFacts()}
${extraPlaceFacts()}

NEARBY DATABASE (when GPS-SORTED MATCHES are provided in the user message, use those exact nearest distances):
${nearbyFacts()}`;
}

function voiceInstruction(lang: Lang): string {
  return `${systemInstruction(lang)}

VOICE ACTION ROUTER — RESPOND ONLY WITH ONE VALID JSON OBJECT (no markdown, no code fence):
{"action":"OPEN_HOME | OPEN_HOSPITALS | OPEN_MAP | OPEN_PLACES | SHOW_ROUTE | OPEN_MEDICINE | OPEN_LIVE_CAMERA | CAPTURE_MEDICINE | OPEN_REMINDERS | OPEN_SETTINGS | CALL_108 | SOS_FAMILY | TOGGLE_LARGE_TEXT | TOGGLE_HIGH_CONTRAST | NONE","destination":"Only with SHOW_ROUTE: exact corrected place name with city in English letters for Google Maps (e.g. 'Isha Yoga Center, Coimbatore', 'Government Botanical Garden, Ooty', 'KMCH, Coimbatore'). Empty string if no place was named.","detectedLang":"en | ta | hi | kn — true spoken language of the latest user message (detect English even if transcribed in Tamil/Hindi/Kannada script)","correctedName":"Corrected real place name in English letters if a place was mentioned or mispronounced, else empty string.","riskWarning":"Short 1-line elder safety/risk alert in detectedLang for the destination or route (e.g. elephant crossing after 6 PM, hairpin bends, steep steps, heavy traffic, slippery slopes). Empty string if not travel/route related.","reply":"Warm 2-4 sentence spoken answer strictly in detectedLang and its own pure native script without currency symbols or English letters when speaking Tamil/Kannada/Hindi."}

ACTION RULES:
- "open hospitals" / "hospital open pannu" / "மருத்துவமனை திற" / "अस्पताल खोलो" / "ಆಸ್ಪತ್ರೆ ತೆರೆಯಿರಿ" => OPEN_HOSPITALS.
- "scan medicine" / "open camera" / "camera open pannu" / "மருந்து ஸ்கேன்" / "दवाई स्कैन" / "ಔಷಧಿ ಸ್ಕ್ಯಾನ್" => OPEN_LIVE_CAMERA.
- "capture" / "take photo" / "photo edu" / "போட்டோ எடு" / "फोटो लो" / "ಫೋಟೋ ತೆಗೆ" => CAPTURE_MEDICINE.
- General medicine question without scan/camera request => NONE (or OPEN_MEDICINE if asking to see medicine info).
- "reminders" / "நினைவூட்டல்" / "रिमाइंडर" / "ಜ್ಞಾಪನೆ" => OPEN_REMINDERS.
- "open map" / "map" / "வரைபடம்" / "नक्शा" / "ನಕ್ಷೆ" => OPEN_MAP.
- "places to visit" / "tourist places" / "சுற்றுலா இடங்கள்" => OPEN_PLACES.
- Asking how to go, route, directions, or way to ANY place (inside OR outside Coimbatore — e.g. "Isha ku epdi porathu", "how to go to Botanical Garden", "KMCH route kaatu", "Madurai epdi porathu") => SHOW_ROUTE with the exact English destination name + city for Google Maps. In reply, explain the route briefly AND clearly warn about risky spots on that route/place and one elder-safe tip. Put the concise risk summary in riskWarning too. Never invent fake exact GPS km/minutes unless given in GPS-SORTED MATCHES.
- "home" / "முகப்பு" / "होम" / "ಮುಖಪುಟ" => OPEN_HOME.
- "settings" / "அமைப்பு" / "सेटिंग्स" / "ಸೆಟ್ಟಿಂಗ್" => OPEN_SETTINGS.
- "ambulance" / "108" => CALL_108 (never claim a call was already placed).
- "SOS" / "help me" / "call family" / "அவசரம்" / "मदद" / "ಸಹಾಯ" => SOS_FAMILY.
- Large text => TOGGLE_LARGE_TEXT. High contrast => TOGGLE_HIGH_CONTRAST.
- Any other question (where a place is, safety at night, health advice, weather, timings, risks, food, general question) => NONE and answer directly in reply.
Always make detectedLang and reply script match 100%.`;
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  key: string,
  lang: Lang,
  parts: Part[],
  json: boolean,
  instruction = systemInstruction(lang),
  maxOutputTokens = json ? 1600 : 1000,
): Promise<string> {
  const requestInit: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: instruction }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens,
        ...(json ? { responseMimeType: "application/json" } : {}),
      },
    }),
  };

  let res: Response | null = null;
  let lastError: unknown = null;

  for (let offset = 0; offset < ALL_MODELS.length; offset += 1) {
    const idx = (preferredModelIndex + offset) % ALL_MODELS.length;
    const model = ALL_MODELS[idx];
    if (!model) continue;
    try {
      res = await fetchWithTimeout(`${endpointFor(model)}?key=${encodeURIComponent(key)}`, requestInit);
      if (res.ok) {
        preferredModelIndex = idx;
        break;
      }
      if (!RETRY_STATUS.includes(res.status)) break;
    } catch (err) {
      lastError = err;
      res = null;
    }
  }

  if (!res) {
    throw lastError instanceof Error ? lastError : new Error("Gemini network timeout");
  }

  if (!res.ok) {
    let detail = "";
    try {
      const failure: unknown = await res.json();
      const message = prop(prop(failure, "error"), "message");
      detail = typeof message === "string" ? message : "";
    } catch {
      // Error body was not JSON; status code is enough.
    }
    throw new Error(detail ? `Gemini ${res.status}: ${detail}` : `Gemini ${res.status}`);
  }

  const body: unknown = await res.json();
  const first = list(prop(body, "candidates"))[0];
  const text = list(prop(prop(first, "content"), "parts"))
    .map((p) => {
      const part = prop(p, "text");
      return typeof part === "string" ? part : "";
    })
    .join("")
    .trim();
  if (!text) throw new Error("Gemini empty reply");
  return text;
}

export type Answer = { text: string; source: "ai" | "local" };
export type VoiceAnswer = {
  action: VoiceAction;
  reply: string;
  source: "ai" | "local";
  destination?: string;
  language?: Lang;
  /** The place Gemini understood from a half-name or mispronunciation. */
  correctedName?: string;
  /** Short elder safety/risk alert for the route or destination. */
  riskWarning?: string;
  /** Set when the AI call failed and the built-in answer was used instead. */
  error?: string;
};

function knownAction(value: unknown): VoiceAction {
  return VOICE_ACTIONS.find((action) => action === value) ?? "NONE";
}

/**
 * Read Gemini's {"action","reply"} answer. Code fences and text around the object are ignored;
 * if the JSON is cut short or missing, the real reply text is still returned instead of failing.
 */
export function parseVoiceAnswer(
  raw: string,
): Pick<VoiceAnswer, "action" | "reply" | "destination" | "language" | "correctedName" | "riskWarning"> {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    let parsed: Record<string, unknown> | null = null;
    try {
      const candidate: unknown = JSON.parse(cleaned.slice(start, end + 1));
      parsed = isRecord(candidate) ? candidate : null;
    } catch {
      parsed = null;
    }
    if (parsed) {
      const reply = typeof parsed["reply"] === "string" ? parsed["reply"].trim() : "";
      if (!reply) throw new Error("Gemini returned an empty voice reply");
      const destination =
        typeof parsed["destination"] === "string" ? parsed["destination"].trim() : "";
      const language = asLang(parsed["detectedLang"]) ?? asLang(parsed["language"]);
      const correctedName =
        typeof parsed["correctedName"] === "string" ? parsed["correctedName"].trim() : "";
      const riskWarning =
        typeof parsed["riskWarning"] === "string" ? parsed["riskWarning"].trim() : "";
      return {
        action: knownAction(parsed["action"]),
        reply,
        ...(destination ? { destination } : {}),
        ...(language ? { language } : {}),
        ...(correctedName ? { correctedName } : {}),
        ...(riskWarning ? { riskWarning } : {}),
      };
    }
  }
  // Broken or cut-short JSON: pull out whatever reply text Gemini did write.
  const action = knownAction(/"action"\s*:\s*"([A-Z0-9_]+)"/.exec(cleaned)?.[1]);
  const partial = /"reply"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(cleaned)?.[1];
  if (partial) {
    let reply = partial;
    try {
      const decoded: unknown = JSON.parse(`"${partial}"`);
      if (typeof decoded === "string") reply = decoded;
    } catch {
      reply = partial.replace(/\\n/g, " ").replace(/\\"/g, '"');
    }
    const destination = /"destination"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(cleaned)?.[1]?.trim();
    const language = asLang(/"(?:detectedLang|language)"\s*:\s*"([a-z]+)"/.exec(cleaned)?.[1]);
    const riskWarning = /"riskWarning"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(cleaned)?.[1]?.trim();
    if (reply.trim())
      return {
        action,
        reply: reply.trim(),
        ...(destination ? { destination } : {}),
        ...(language ? { language } : {}),
        ...(riskWarning ? { riskWarning } : {}),
      };
  }
  if (!cleaned) throw new Error("Gemini returned an empty voice reply");
  return { action, reply: cleaned };
}

function parseShouldEnd(raw: string): boolean {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const candidate: unknown = JSON.parse(cleaned.slice(start, end + 1));
      if (isRecord(candidate) && typeof candidate["shouldEnd"] === "boolean") {
        return candidate["shouldEnd"];
      }
    } catch {
      // Fall through to regex check below.
    }
  }
  return /"shouldEnd"\s*:\s*true\b/i.test(cleaned);
}

/** Ask the AI; fall back to the local engine only when the key is missing or the call fails. */
export async function askBuddy(
  question: string,
  lang: Lang,
  key: string,
  pos: LatLng | null,
): Promise<Answer> {
  if (key) {
    try {
      return { text: await callGemini(key, lang, [{ text: question }], false), source: "ai" };
    } catch (err) {
      console.warn("ElderBuddy: AI unavailable, using built-in answers.", err);
    }
  }
  return { text: localAnswer(question, lang, pos), source: "local" };
}

/** What the device already worked out: its own answer, and place facts for the AI to use. */
export type LocalHelp = { reply: string; matches: string };

/**
 * Route every spoken or typed request through Gemini when a key exists. If the key is missing or
 * the call fails, the built-in answer is returned so the senior is never left without a reply;
 * a failure also carries the exact error for the screen to show.
 */
export async function routeBuddy(
  question: string,
  lang: Lang,
  key: string,
  pos: LatLng | null,
  memory: ConversationMemory = EMPTY_MEMORY,
  local: LocalHelp | null = null,
): Promise<VoiceAnswer> {
  const replyLang = detectLocalLanguage(question) ?? lang;
  const builtIn = (): VoiceAnswer => ({
    action: "NONE",
    reply: local?.reply || (localFollowUp(question, memory, replyLang) ?? localAnswer(question, replyLang, pos)),
    language: replyLang,
    source: "local",
  });
  if (!key) return builtIn();
  const facts = local?.matches ? `${local.matches}\n\n` : "";
  const prompt = `CONVERSATION MEMORY (latest eight turns and last place/fare/safety context):\n${memoryPrompt(memory)}\n\n${facts}LATEST USER MESSAGE:\n${question}`;
  try {
    const raw = await callGemini(key, lang, [{ text: prompt }], true, voiceInstruction(lang), 1600);
    return { ...parseVoiceAnswer(raw), source: "ai" };
  } catch (err) {
    return { ...builtIn(), error: err instanceof Error ? err.message : String(err) };
  }
}

/** One turn of the demo emergency call, answered in the responder's persona. */
export async function askCallAgent(
  key: string,
  lang: Lang,
  persona: Persona,
  input: { history: readonly CallLine[]; said: string; details: PatientDetails },
): Promise<{ reply: string; language: Lang | null; shouldEnd: boolean }> {
  const raw = await callGemini(key, lang, [{ text: callAgentPrompt(input) }], true, callAgentInstruction(persona, lang), 768);
  const answer = parseVoiceAnswer(raw);
  return { reply: answer.reply, language: answer.language ?? null, shouldEnd: parseShouldEnd(raw) };
}

export type MedicineResult = { name: string; genericName: string; purpose: string };

export function parseMedicineResult(raw: string): MedicineResult | null {
  try {
    const parsed: unknown = JSON.parse(raw.replace(/^```(?:json)?|```$/g, "").trim());
    if (!isRecord(parsed)) return null;
    const name = typeof parsed["name"] === "string" ? parsed["name"].trim() : "";
    const genericName =
      typeof parsed["genericName"] === "string" ? parsed["genericName"].trim() : "";
    const purpose = typeof parsed["purpose"] === "string" ? parsed["purpose"].trim() : "";
    return name ? { name, genericName, purpose } : null;
  } catch {
    return null;
  }
}

export async function identifyMedicine(
  base64: string,
  mime: string,
  lang: Lang,
  key: string,
): Promise<MedicineResult | null> {
  if (!key) return null;
  const prompt =
    `This photo shows a medicine (tablet strip, syrup bottle or prescription). ` +
    `NEVER guess or invent a medicine name like Paracetamol if the label is blurry or unreadable. ` +
    `Return JSON {"name": string, "genericName": string, "purpose": string}. "name": the exact medicine name printed on the label (brand and strength), or "" if you cannot clearly read it. ` +
    `"genericName": the active ingredient and strength when clearly readable, otherwise "". ` +
    `"purpose": ONE simple sentence in ${langName(lang)} about what it is commonly used for, with no dosage (or "" if name is empty).`;
  const raw = await callGemini(
    key,
    lang,
    [{ inline_data: { mime_type: mime, data: base64 } }, { text: prompt }],
    true,
    systemInstruction(lang),
    700,
  );
  return parseMedicineResult(raw);
}

export function nearestPharmacies(pos: LatLng | null, count: number) {
  const from = pos ?? COIMBATORE;
  return PHARMACIES.map((p) => ({ ...p, meters: distanceMeters(from, p) }))
    .toSorted((a, b) => a.meters - b.meters)
    .slice(0, count);
}

// ---------- Local multilingual fallback ----------

const URGENT = [
  "chest",
  "breath",
  "fell",
  "fall",
  "bleed",
  "faint",
  "dizzy",
  "pain",
  "stroke",
  "நெஞ்சு",
  "வலி",
  "மூச்சு",
  "விழுந்",
  "மயக்க",
  "ಎದೆ",
  "ನೋವು",
  "ಉಸಿರ",
  "ಬಿದ್ದ",
  "ತಲೆಸುತ್ತು",
  "सीने",
  "सीना",
  "साँस",
  "सांस",
  "चक्कर",
  "बेहोश",
  "दर्द",
  "खून",
];
const PHARMA = [
  "pharmacy",
  "medicine",
  "tablet",
  "chemist",
  "மருந்த",
  "மாத்திரை",
  "ಔಷಧ",
  "ಮಾತ್ರೆ",
  "दवाई",
  "दवा",
  "गोली",
  "फार्मेसी",
];
const HOSP = [
  "hospital",
  "doctor",
  "மருத்துவ",
  "டாக்டர்",
  "ಆಸ್ಪತ್ರೆ",
  "ವೈದ್ಯ",
  "ಡಾಕ್ಟರ್",
  "अस्पताल",
  "हॉस्पिटल",
  "डॉक्टर",
];
const HOTEL = [
  "hotel",
  "stay",
  "room",
  "விடுதி",
  "ஹோட்டல்",
  "அறை",
  "ಹೋಟೆಲ್",
  "ಕೊಠಡಿ",
  "होटल",
  "कमरा",
  "ठहरना",
];

/** True when the words describe a health emergency. */
export function isUrgent(question: string): boolean {
  // "Waterfalls" is a place to visit, not a fall.
  const q = question.toLowerCase().replace(/waterfalls?/g, " ");
  return URGENT.some((w) => q.includes(w));
}

export function localAnswer(question: string, lang: Lang, pos: LatLng | null): string {
  const effectiveLang = detectLocalLanguage(question) ?? lang;
  const q = ` ${question.toLowerCase()} `;
  const has = (words: string[]) => words.some((w) => q.includes(w));
  const from = pos ?? COIMBATORE;
  const nearest = HOSPITALS.toSorted(
    (a, b) => distanceMeters(from, a) - distanceMeters(from, b),
  )[0];
  const named = HOSPITALS.find((h) => h.aliases.some((a) => q.includes(a)));

  if (named) {
    const pre = {
      en: "Ambulance number",
      ta: "ஆம்புலன்ஸ் எண்",
      hi: "एम्बुलेंस नंबर",
      kn: "ಆಂಬುಲೆನ್ಸ್ ಸಂಖ್ಯೆ",
    }[effectiveLang];
    return `${named.name}, ${named.area}. ${pre}: ${named.phone}. ${emergencyText(named, effectiveLang)}`;
  }
  const place = named ? null : findTouristPlace(question);
  if (place && !has(URGENT)) return placeSummary(place, effectiveLang);
  if (has(URGENT) && nearest) {
    return {
      en: `Please stay calm and sit down. Press the red button to call 108 now. The nearest emergency ward is ${nearest.name}, phone ${nearest.phone}.`,
      ta: `பதற வேண்டாம், அமருங்கள். இப்போதே சிவப்பு பொத்தானை அழுத்தி 108 ஐ அழையுங்கள். அருகிலுள்ள அவசர பிரிவு ${nearest.name}, எண் ${nearest.phone}.`,
      hi: `कृपया शांत रहें और बैठ जाएँ। अभी लाल बटन दबाकर 108 कॉल करें। नज़दीकी आपातकालीन वार्ड ${nearest.name} है, फ़ोन ${nearest.phone}।`,
      kn: `ಗಾಬರಿ ಬೇಡ, ಕುಳಿತುಕೊಳ್ಳಿ. ಈಗಲೇ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ 108 ಗೆ ಕರೆ ಮಾಡಿ. ಹತ್ತಿರದ ತುರ್ತು ವಿಭಾಗ ${nearest.name}, ಸಂಖ್ಯೆ ${nearest.phone}.`,
    }[effectiveLang];
  }
  if (has(PHARMA)) {
    const p = nearestPharmacies(pos, 1)[0];
    if (p)
      return {
        en: `The nearest 24/7 pharmacy is ${p.name}, ${p.where}. You can call ${p.phone}. Please confirm the dosage with your doctor.`,
        ta: `அருகிலுள்ள 24/7 மருந்தகம் ${p.name}, ${p.where}. ${p.phone} என்ற எண்ணை அழைக்கலாம். மருந்தளவை மருத்துவரிடம் உறுதி செய்யுங்கள்.`,
        hi: `नज़दीकी 24/7 फार्मेसी ${p.name}, ${p.where} है। आप ${p.phone} पर कॉल कर सकते हैं। कृपया खुराक की पुष्टि डॉक्टर से करें।`,
        kn: `ಹತ್ತಿರದ 24/7 ಔಷಧಾಲಯ ${p.name}, ${p.where}. ${p.phone} ಗೆ ಕರೆ ಮಾಡಬಹುದು. ಡೋಸ್ ಅನ್ನು ವೈದ್ಯರಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.`,
      }[effectiveLang];
  }
  if (has(HOSP) && nearest) {
    return {
      en: `The nearest hospital is ${nearest.name}, ${nearest.area}. Its ambulance number is ${nearest.phone}. ${entranceText(nearest, "en")}`,
      ta: `அருகிலுள்ள மருத்துவமனை ${nearest.name}, ${nearest.area}. ஆம்புலன்ஸ் எண் ${nearest.phone}. ${entranceText(nearest, "ta")}`,
      hi: `नज़दीकी अस्पताल ${nearest.name}, ${nearest.area} है। इसका एम्बुलेंस नंबर ${nearest.phone} है। ${entranceText(nearest, "hi")}`,
      kn: `ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ${nearest.name}, ${nearest.area}. ಆಂಬುಲೆನ್ಸ್ ಸಂಖ್ಯೆ ${nearest.phone}. ${entranceText(nearest, "kn")}`,
    }[effectiveLang];
  }
  if (has(HOTEL)) {
    const h = HOTELS.find((x) => x.groundRooms && x.lift) ?? HOTELS[0];
    if (h)
      return {
        en: `${h.name} in ${h.area} has ground floor rooms and a lift. You can call ${h.phone}. Open the map to see more hotels.`,
        ta: `${h.area} பகுதியில் உள்ள ${h.name} விடுதியில் தரைத்தள அறைகளும் லிஃப்டும் உள்ளன. ${h.phone} எண்ணை அழைக்கலாம். மேலும் விடுதிகளுக்கு வரைபடத்தைத் திறக்கவும்.`,
        hi: `${h.area} में ${h.name} के भूतल पर कमरे और लिफ्ट उपलब्ध हैं। आप ${h.phone} पर कॉल कर सकते हैं। और होटल देखने के लिए नक्शा खोलें।`,
        kn: `${h.area} ನಲ್ಲಿರುವ ${h.name} ಹೋಟೆಲ್‌ನಲ್ಲಿ ನೆಲಮಹಡಿ ಕೊಠಡಿ ಮತ್ತು ಲಿಫ್ಟ್ ಇದೆ. ${h.phone} ಗೆ ಕರೆ ಮಾಡಬಹುದು. ಇನ್ನಷ್ಟು ಹೋಟೆಲ್‌ಗಳಿಗೆ ನಕ್ಷೆ ತೆರೆಯಿರಿ.`,
      }[effectiveLang];
  }
  return {
    en: "I am here with you. You can say: open hospitals, scan medicine, open map, or call ambulance.",
    ta: "நான் உங்களுடன் இருக்கிறேன். மருத்துவமனை, மருந்து, வரைபடம் அல்லது ஆம்புலன்ஸ் என்று சொல்லலாம்.",
    hi: "मैं आपके साथ हूँ। आप कह सकते हैं: अस्पताल खोलो, दवा स्कैन करो, नक्शा खोलो, या एम्बुलेंस कॉल करो।",
    kn: "ನಾನು ನಿಮ್ಮ ಜೊತೆ ಇದ್ದೇನೆ. ಆಸ್ಪತ್ರೆ, ಔಷಧಿ, ನಕ್ಷೆ ಅಥವಾ ಆಂಬುಲೆನ್ಸ್ ಎಂದು ಹೇಳಬಹುದು.",
  }[effectiveLang];
}
