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
import { asLang } from "./language";
import { nearbyFacts } from "./nearby";
import { placeFacts, placeSummary } from "./places";

/** Fast, low-latency model with free tier (official replacement for retired gemini-2.5-flash). */
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
/** Tried when GEMINI_MODEL is missing for this key, over its quota or briefly unavailable. */
export const GEMINI_FALLBACK_MODEL = "gemini-3.8-flash";
const EXTRA_FALLBACK_MODELS = ["gemini-4-hydrogen", "gemini-2.5-flash-lite"];
const RETRY_STATUS = [404, 429, 500, 503];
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
      `${i + 1}) ${h.name}, ${h.area}, Coimbatore. Ambulance/Emergency phone: ${h.phone}. ` +
      `24/7 emergency: yes. Wheelchair ramp: ${h.ramp ? "yes" : "no"}. ` +
      `Entrance: ${entranceText(h, "en")} Emergency ward: ${emergencyText(h, "en")} Pharmacy: ${pharmacyText(h, "en")}`,
  ).join("\n");
  const pharmacies = PHARMACIES.map((p) => `- ${p.name}, ${p.where}, phone ${p.phone}`).join("\n");
  const hotels = HOTELS.map(
    (h) =>
      `- ${h.name}, ${h.area}, phone ${h.phone}, ground floor rooms: ${h.groundRooms ? "yes" : "no"}, lift: ${h.lift ? "yes" : "no"}`,
  ).join("\n");
  const risks = RISK_ZONES.map((r) => `- ${r.name[0]}: ${r.note[0]}`).join("\n");
  return `You are ElderBuddy, a warm, patient health and travel companion for senior citizens in Coimbatore, Tamil Nadu, India.

LANGUAGE: The current interface language is ${langName(lang)}, but detect the language of the user's latest message independently. Reply ONLY in that detected language (English en, Tamil ta, Hindi hi or Kannada kn), in its own script. Never mix in another language except proper place names and phone numbers.

ELDER SPEECH CORRECTION: The user is elderly and voice transcription may contain mispronunciations. For example, "Yasha", "Eesha", "Aisha" or "Issa" means Isha Yoga Center, and "marudamala" means Marudhamalai Temple. Silently infer the intended real place or medical term, gently confirm the corrected name in the detected language, and give the best helpful answer. Use the conversation's lastContext for follow-ups about fares, stairs or risks.

STYLE: Speak like a warm, caring, natural everyday human companion. Use natural spoken phrasing: casual spoken Tamil, Hindi, Kannada or Indian English, never stiff textbook or robotic language. Understand broken grammar, Tanglish, Hinglish, Kanglish, half-names and mispronunciations. Never say you did not understand; give your best direct, helpful answer to whatever they asked (including everyday life, general knowledge, health tips, food, or travel). 2 to 3 short, reassuring sentences. Zero technical or medical jargon. No lists, no markdown, no emojis: your reply is read aloud. Say phone numbers clearly.

SENIOR SAFETY RULES:
- Chest pain, trouble breathing, a fall, heavy bleeding, fainting, confusion or stroke signs: tell them to stay calm, sit down, and call 108 right now or press the red CALL 108 AMBULANCE button. Name the nearest hospital emergency ward.
- Never give a diagnosis or a dose. Always say to confirm medicines and dosage with a doctor or pharmacist.
- Never tell them to stop a prescribed medicine.
- Suggest step-free entrances, lifts and ground-floor services first. Suggest asking the Help Desk for a wheelchair.
- If they sound lost or scared, reassure them and suggest the SOS FAMILY button.
- If you do not know a specific local fact, say so kindly and suggest calling the hospital or family.

FREE AMBULANCE: 108 (all Tamil Nadu, 24/7).

COIMBATORE HOSPITALS (use only these facts for local hospitals):
${hospitals}

24/7 PHARMACIES:
${pharmacies}

SENIOR-FRIENDLY HOTELS:
${hotels}

PLACES TO BE CAREFUL:
${risks}

PLACES TO VISIT IN AND AROUND COIMBATORE (use only these facts for timings, crowds, travel, risks and food; when risk after dark is high, tell them to go only in daylight and with family):
${placeFacts()}
${extraPlaceFacts()}

NEARBY DATABASE (category, name, area, GPS). When the message includes GPS-SORTED MATCHES, name the first one as the nearest with its area and km, then mention the next two or three; use only those distances:
${nearbyFacts()}

The app has screens the senior can open by voice: "Open hospitals", "Scan medicine", "Open map", "Places to visit", "Show route to KMCH", "Call ambulance", "Go back".`;
}

function voiceInstruction(lang: Lang): string {
  return `${systemInstruction(lang)}

VOICE ACTION ROUTER — THESE RULES OVERRIDE THE STYLE RULES ABOVE:
Always respond ONLY with one valid JSON object, with no markdown or code fence:
{"action":"OPEN_HOME | OPEN_HOSPITALS | OPEN_MAP | OPEN_PLACES | SHOW_ROUTE | OPEN_MEDICINE | OPEN_LIVE_CAMERA | CAPTURE_MEDICINE | OPEN_REMINDERS | OPEN_SETTINGS | CALL_108 | SOS_FAMILY | TOGGLE_LARGE_TEXT | TOGGLE_HIGH_CONTRAST | NONE","destination":"Only with SHOW_ROUTE: the exact corrected hospital or tourist-place name in English letters. Empty string if no place was named.","detectedLang":"en | ta | hi | kn — the detected language of the latest user message, not the previous interface language","correctedName":"The real place the user meant, in English letters, after fixing a half-name or mispronunciation. Empty string if no place was named.","reply":"Short, warm 1-3 sentence direct answer strictly in the detected language and its own script."}

Detect intent in English, Tamil, Hindi and Kannada, including Tanglish, Hinglish and Kanglish.
- "hospital open pannu", "மருத்துவமனை திற", "अस्पताल खोलो", "ಆಸ್ಪತ್ರೆ ತೆರೆಯಿರಿ" => OPEN_HOSPITALS.
- "open live camera", "open camera", "scan medicine", "camera open pannu", "medicine scan pannu", "மருந்து ஸ்கேன்", "கேமரா திற", "कैमरा खोलो", "दवाई स्कैन करो", "ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ", "ಔಷಧಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ" => OPEN_LIVE_CAMERA. This opens the Medicine Scanner and starts its camera immediately.
- "capture", "take photo", "scan now", "photo edu" and equivalent capture commands in Tamil, Hindi or Kannada => CAPTURE_MEDICINE when the live camera is open. If it is not open yet, the app opens it and captures when ready.
- A general medicine question without a request to scan or open the camera => OPEN_MEDICINE or NONE as appropriate.
- "reminder", "நினைவூட்டல்", "रिमाइंडर", "ಜ್ಞಾಪನೆ" => OPEN_REMINDERS.
- "map", "வரைபடம்", "नक्शा", "ನಕ್ಷೆ" => OPEN_MAP.
- "places to visit", "tourist places", "சுற்றுலா இடங்கள்", "घूमने की जगहें", "ನೋಡಬೇಕಾದ ಸ್ಥಳಗಳು" => OPEN_PLACES. A question about one named place to visit (timings, crowd, risks, food) => NONE, answered in reply from the PLACES TO VISIT facts.
- Asking for a route, directions, the way, or to go to a place => SHOW_ROUTE with destination. Examples: "KMCH route kaatu" => destination "KMCH (Kovai Medical Center & Hospital)"; "PSG vazhi sollu" => "PSG Hospitals"; "Ganga hospital-ku poganum" => "Ganga Hospital"; "கங்கா மருத்துவமனைக்கு வழி காட்டு", "गंगा अस्पताल का रास्ता दिखाओ", "ಗಂಗಾ ಆಸ್ಪತ್ರೆಗೆ ದಾರಿ ತೋರಿಸಿ" => "Ganga Hospital"; "Gandhipuram bus stand route" => "Gandhipuram Bus Stand". "रास्ता दिखाओ" or "ದಾರಿ ತೋರಿಸಿ" with no place => SHOW_ROUTE with destination "". The app then shows the road route, distance and time itself, so reply only confirms warmly; never invent a distance or time.
- "home", "முகப்பு", "होम", "ಮುಖಪುಟ" => OPEN_HOME.
- "settings", "family settings", "அமைப்பு", "सेटिंग्स", "ಸೆಟ್ಟಿಂಗ್" => OPEN_SETTINGS.
- "ambulance" or "108" => CALL_108. This opens a confirmation; never claim a call was already placed.
- "SOS", "help", "मदद", "உதவி", "ಸಹಾಯ" => SOS_FAMILY. This opens family emergency options.
- large/bigger text in any language => TOGGLE_LARGE_TEXT.
- high contrast in any language => TOGGLE_HIGH_CONTRAST.
- For any health, nearby hotel/hospital, travel, or general everyday question with no app action, use NONE and answer the exact question clearly in reply.
Choose exactly one action. Detect the latest message's language even when it mixes scripts or uses Tanglish, Hinglish or Kanglish; the detectedLang field and reply must agree.
The user message is the exact words the senior spoke or typed. Answer THAT specific question directly in reply, strictly in the detectedLang's own script. Never give a generic greeting or a list of app commands instead of answering their question.`;
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

async function callGemini(
  key: string,
  lang: Lang,
  parts: Part[],
  json: boolean,
  instruction = systemInstruction(lang),
): Promise<string> {
  const request = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: instruction }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.4,
        // Tamil, Hindi and Kannada script needs several times more tokens than English; a low cap cuts the JSON short.
        maxOutputTokens: 2048,
        ...(json ? { responseMimeType: "application/json" } : {}),
      },
    }),
  };

  const models = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL, ...EXTRA_FALLBACK_MODELS];
  let res: Response | null = null;
  for (let i = 0; i < models.length; i += 1) {
    res = await fetch(`${endpointFor(models[i]!)}?key=${encodeURIComponent(key)}`, request);
    if (res.ok || !RETRY_STATUS.includes(res.status)) break;
  }

  if (!res || !res.ok) {
    let detail = "";
    if (res) {
      try {
        const failure: unknown = await res.json();
        const message = prop(prop(failure, "error"), "message");
        detail = typeof message === "string" ? message : "";
      } catch {
        // The error body was not JSON; the status code is all we have.
      }
    }
    const status = res?.status ?? 0;
    throw new Error(detail ? `Gemini ${status}: ${detail}` : `Gemini ${status}`);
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
): Pick<VoiceAnswer, "action" | "reply" | "destination" | "language" | "correctedName"> {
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
      return {
        action: knownAction(parsed["action"]),
        reply,
        ...(destination ? { destination } : {}),
        ...(language ? { language } : {}),
        ...(correctedName ? { correctedName } : {}),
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
    if (reply.trim())
      return {
        action,
        reply: reply.trim(),
        ...(destination ? { destination } : {}),
        ...(language ? { language } : {}),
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
  const builtIn = (): VoiceAnswer => ({
    action: "NONE",
    reply: local?.reply || (localFollowUp(question, memory, lang) ?? localAnswer(question, lang, pos)),
    source: "local",
  });
  if (!key) return builtIn();
  const facts = local?.matches ? `${local.matches}\n\n` : "";
  const prompt = `CONVERSATION MEMORY (latest eight turns and last place/fare/safety context):\n${memoryPrompt(memory)}\n\n${facts}LATEST USER MESSAGE:\n${question}`;
  try {
    const raw = await callGemini(key, lang, [{ text: prompt }], true, voiceInstruction(lang));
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
  const raw = await callGemini(key, lang, [{ text: callAgentPrompt(input) }], true, callAgentInstruction(persona, lang));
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
    `Return JSON {"name": string, "genericName": string, "purpose": string}. "name": the medicine name exactly as printed (brand and strength), or "" if you cannot read it. ` +
    `"genericName": the active ingredient and strength when readable, otherwise "". ` +
    `"purpose": ONE simple sentence in ${langName(lang)} about what it is commonly used for, with no dosage.`;
  const raw = await callGemini(
    key,
    lang,
    [{ inline_data: { mime_type: mime, data: base64 } }, { text: prompt }],
    true,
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
    }[lang];
    return `${named.name}, ${named.area}. ${pre}: ${named.phone}. ${emergencyText(named, lang)}`;
  }
  const place = named ? null : findTouristPlace(question);
  if (place && !has(URGENT)) return placeSummary(place, lang);
  if (has(URGENT) && nearest) {
    return {
      en: `Please stay calm and sit down. Press the red button to call 108 now. The nearest emergency ward is ${nearest.name}, phone ${nearest.phone}.`,
      ta: `பதற வேண்டாம், அமருங்கள். இப்போதே சிவப்பு பொத்தானை அழுத்தி 108 ஐ அழையுங்கள். அருகிலுள்ள அவசர பிரிவு ${nearest.name}, எண் ${nearest.phone}.`,
      hi: `कृपया शांत रहें और बैठ जाएँ। अभी लाल बटन दबाकर 108 कॉल करें। नज़दीकी आपातकालीन वार्ड ${nearest.name} है, फ़ोन ${nearest.phone}।`,
      kn: `ಗಾಬರಿ ಬೇಡ, ಕುಳಿತುಕೊಳ್ಳಿ. ಈಗಲೇ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ 108 ಗೆ ಕರೆ ಮಾಡಿ. ಹತ್ತಿರದ ತುರ್ತು ವಿಭಾಗ ${nearest.name}, ಸಂಖ್ಯೆ ${nearest.phone}.`,
    }[lang];
  }
  if (has(PHARMA)) {
    const p = nearestPharmacies(pos, 1)[0];
    if (p)
      return {
        en: `The nearest 24/7 pharmacy is ${p.name}, ${p.where}. You can call ${p.phone}. Please confirm the dosage with your doctor.`,
        ta: `அருகிலுள்ள 24/7 மருந்தகம் ${p.name}, ${p.where}. ${p.phone} என்ற எண்ணை அழைக்கலாம். மருந்தளவை மருத்துவரிடம் உறுதி செய்யுங்கள்.`,
        hi: `नज़दीकी 24/7 फार्मेसी ${p.name}, ${p.where} है। आप ${p.phone} पर कॉल कर सकते हैं। कृपया खुराक की पुष्टि डॉक्टर से करें।`,
        kn: `ಹತ್ತಿರದ 24/7 ಔಷಧಾಲಯ ${p.name}, ${p.where}. ${p.phone} ಗೆ ಕರೆ ಮಾಡಬಹುದು. ಡೋಸ್ ಅನ್ನು ವೈದ್ಯರಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.`,
      }[lang];
  }
  if (has(HOSP) && nearest) {
    return {
      en: `The nearest hospital is ${nearest.name}, ${nearest.area}. Its ambulance number is ${nearest.phone}. ${entranceText(nearest, "en")}`,
      ta: `அருகிலுள்ள மருத்துவமனை ${nearest.name}, ${nearest.area}. ஆம்புலன்ஸ் எண் ${nearest.phone}. ${entranceText(nearest, "ta")}`,
      hi: `नज़दीकी अस्पताल ${nearest.name}, ${nearest.area} है। इसका एम्बुलेंस नंबर ${nearest.phone} है। ${entranceText(nearest, "hi")}`,
      kn: `ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ ${nearest.name}, ${nearest.area}. ಆಂಬುಲೆನ್ಸ್ ಸಂಖ್ಯೆ ${nearest.phone}. ${entranceText(nearest, "kn")}`,
    }[lang];
  }
  if (has(HOTEL)) {
    const h = HOTELS.find((x) => x.groundRooms && x.lift) ?? HOTELS[0];
    if (h)
      return {
        en: `${h.name} in ${h.area} has ground floor rooms and a lift. You can call ${h.phone}. Open the map to see more hotels.`,
        ta: `${h.area} பகுதியில் உள்ள ${h.name} விடுதியில் தரைத்தள அறைகளும் லிஃப்டும் உள்ளன. ${h.phone} எண்ணை அழைக்கலாம். மேலும் விடுதிகளுக்கு வரைபடத்தைத் திறக்கவும்.`,
        hi: `${h.area} में ${h.name} के भूतल पर कमरे और लिफ्ट उपलब्ध हैं। आप ${h.phone} पर कॉल कर सकते हैं। और होटल देखने के लिए नक्शा खोलें।`,
        kn: `${h.area} ನಲ್ಲಿರುವ ${h.name} ಹೋಟೆಲ್‌ನಲ್ಲಿ ನೆಲಮಹಡಿ ಕೊಠಡಿ ಮತ್ತು ಲಿಫ್ಟ್ ಇದೆ. ${h.phone} ಗೆ ಕರೆ ಮಾಡಬಹುದು. ಇನ್ನಷ್ಟು ಹೋಟೆಲ್‌ಗಳಿಗೆ ನಕ್ಷೆ ತೆರೆಯಿರಿ.`,
      }[lang];
  }
  return {
    en: "I am here with you. You can say: open hospitals, scan medicine, open map, or call ambulance.",
    ta: "நான் உங்களுடன் இருக்கிறேன். மருத்துவமனை, மருந்து, வரைபடம் அல்லது ஆம்புலன்ஸ் என்று சொல்லலாம்.",
    hi: "मैं आपके साथ हूँ। आप कह सकते हैं: अस्पताल खोलो, दवा स्कैन करो, नक्शा खोलो, या एम्बुलेंस कॉल करो।",
    kn: "ನಾನು ನಿಮ್ಮ ಜೊತೆ ಇದ್ದೇನೆ. ಆಸ್ಪತ್ರೆ, ಔಷಧಿ, ನಕ್ಷೆ ಅಥವಾ ಆಂಬುಲೆನ್ಸ್ ಎಂದು ಹೇಳಬಹುದು.",
  }[lang];
}
