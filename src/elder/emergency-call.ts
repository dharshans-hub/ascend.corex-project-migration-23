// Demo emergency call rules: who picks up, which voice speaks, and what the AI responder says.
// No browser APIs here, so every rule is testable.

import type { Lang } from "./i18n";
import { fill } from "./sos";
import type { VoiceProfile, VoiceRole } from "./voices";

export type CallRole = "family" | "ambulance";

/** A ringing step that will answer connects after this many seconds. */
export const PICKUP_RING_SECONDS = 4;
/** Seconds the responder waits for the elder to speak before reading out the details. */
export const CALL_LISTEN_SECONDS = 20;

/** 1-based step that answers this session: attempt 1, 2 or 3, never past the ladder's end. */
export function pickupStep(length: number, random: () => number = Math.random): number {
  if (length <= 0) return 0;
  const step = Math.floor(random() * Math.min(3, length)) + 1;
  return Math.min(Math.max(step, 1), length);
}

/** Who answers: Contact 1 sounds like a son, Contact 2 a daughter, Contact 3 a third voice, hospitals and 108 a dispatcher. */
export type Persona = Exclude<VoiceRole, "buddy">;

export function personaFor(step: { kind: "contact" | "hospital" | "ambulance"; slot: number }): Persona {
  if (step.kind !== "contact") return "dispatcher";
  return step.slot === 1 ? "son" : step.slot === 2 ? "daughter" : "third";
}

export const roleOf = (persona: Persona): CallRole => (persona === "dispatcher" ? "ambulance" : "family");

const PITCH: Record<Persona, number> = { son: 0.86, daughter: 1.22, third: 1.05, dispatcher: 0.94 };

/** Each responder has their own voice and pitch at 1x speed; the details broadcast is low, loud and commanding. */
export function personaProfile(persona: Persona, bold = false): VoiceProfile {
  return bold
    ? { role: persona === "dispatcher" ? "son" : "dispatcher", pitch: 0.82, volume: 1.0 }
    : { role: persona, pitch: PITCH[persona], volume: 1.0 };
}

type Four = Record<Lang, string>;

export const CALL_COPY = {
  connectedFamily: { en: "Connected — Family member answered", ta: "இணைந்தது — குடும்பத்தினர் பதில் அளித்தார்", hi: "कनेक्टेड — परिवार के सदस्य ने उत्तर दिया", kn: "ಸಂಪರ್ಕಗೊಂಡಿದೆ — ಕುಟುಂಬದವರು ಉತ್ತರಿಸಿದರು" },
  connectedAmbulance: { en: "Connected — Emergency Dispatcher", ta: "இணைந்தது — அவசர பணியாளர்", hi: "कनेक्टेड — आपातकालीन डिस्पैचर", kn: "ಸಂಪರ್ಕಗೊಂಡಿದೆ — ತುರ್ತು ನಿಯೋಜಕರು" },
  greetingFamily: { en: "Hello, it's {desk}. I got your SOS alert. I am here with you. Tell me what happened.", ta: "வணக்கம், நான் {desk}. உங்கள் SOS எச்சரிக்கை கிடைத்தது. நான் உங்களுடன் இருக்கிறேன். என்ன நடந்தது என்று சொல்லுங்கள்.", hi: "नमस्ते, मैं {desk} हूँ। आपका SOS अलर्ट मिल गया। मैं आपके साथ हूँ। बताइए क्या हुआ?", kn: "ನಮಸ್ಕಾರ, ನಾನು {desk}. ನಿಮ್ಮ SOS ಎಚ್ಚರಿಕೆ ಸಿಕ್ಕಿದೆ. ನಾನು ನಿಮ್ಮ ಜೊತೆ ಇದ್ದೇನೆ. ಏನಾಯಿತು ಹೇಳಿ." },
  greetingAmbulance: { en: "{desk} emergency dispatch. Stay calm. I am receiving your location and Medical ID. Tell me what happened.", ta: "{desk} அவசர பணியகம். அமைதியாக இருங்கள். உங்கள் இருப்பிடமும் மருத்துவ அடையாளமும் கிடைக்கின்றன. என்ன நடந்தது என்று சொல்லுங்கள்.", hi: "{desk} आपातकालीन डिस्पैच। शांत रहें। आपका स्थान और मेडिकल आईडी मिल रही है। बताइए क्या हुआ?", kn: "{desk} ತುರ್ತು ನಿಯೋಜನೆ. ಶಾಂತವಾಗಿರಿ. ನಿಮ್ಮ ಸ್ಥಳ ಮತ್ತು ಮೆಡಿಕಲ್ ಐಡಿ ಸಿಗುತ್ತಿದೆ. ಏನಾಯಿತು ಹೇಳಿ." },
  broadcast: { en: "Emergency automated alert. The caller is unable to respond. Patient {name}, age {age}, Blood Group {blood}. Critical allergies: {allergies}. Medical conditions: {conditions}. Current medications: {meds}. Implants: {devices}. Live GPS location: {address}. Emergency triggered at {time}.", ta: "அவசர தானியங்கி எச்சரிக்கை. அழைப்பவரால் பதில் சொல்ல முடியவில்லை. நோயாளி {name}, வயது {age}, இரத்த வகை {blood}. முக்கிய ஒவ்வாமைகள்: {allergies}. மருத்துவ நிலைகள்: {conditions}. தற்போதைய மருந்துகள்: {meds}. உள்வைப்புகள்: {devices}. நேரடி GPS இருப்பிடம்: {address}. அவசரம் தொடங்கிய நேரம் {time}.", hi: "आपातकालीन स्वचालित अलर्ट। कॉलर जवाब देने में असमर्थ है। मरीज़ {name}, उम्र {age}, रक्त समूह {blood}। गंभीर एलर्जी: {allergies}। बीमारियाँ: {conditions}। वर्तमान दवाइयाँ: {meds}। इम्प्लांट: {devices}। लाइव GPS स्थान: {address}। आपातकाल {time} पर शुरू हुआ।", kn: "ತುರ್ತು ಸ್ವಯಂಚಾಲಿತ ಎಚ್ಚರಿಕೆ. ಕರೆ ಮಾಡಿದವರು ಉತ್ತರಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ರೋಗಿ {name}, ವಯಸ್ಸು {age}, ರಕ್ತ ಗುಂಪು {blood}. ಗಂಭೀರ ಅಲರ್ಜಿಗಳು: {allergies}. ವೈದ್ಯಕೀಯ ಸ್ಥಿತಿಗಳು: {conditions}. ಈಗಿನ ಔಷಧಿಗಳು: {meds}. ಇಂಪ್ಲಾಂಟ್‌ಗಳು: {devices}. ನೇರ GPS ಸ್ಥಳ: {address}. ತುರ್ತು ಪ್ರಾರಂಭವಾದ ಸಮಯ {time}." },
  confirm: { en: "All medical details and exact GPS location received. Help and ambulance are dispatched to {address} immediately.", ta: "அனைத்து மருத்துவ விவரங்களும் சரியான GPS இருப்பிடமும் கிடைத்தன. உதவியும் ஆம்புலன்ஸும் உடனே {address} க்கு அனுப்பப்பட்டுள்ளன.", hi: "सभी मेडिकल विवरण और सटीक GPS स्थान मिल गए। मदद और एम्बुलेंस तुरंत {address} भेजी जा रही है।", kn: "ಎಲ್ಲಾ ವೈದ್ಯಕೀಯ ವಿವರಗಳು ಮತ್ತು ನಿಖರ GPS ಸ್ಥಳ ಸಿಕ್ಕಿದೆ. ಸಹಾಯ ಮತ್ತು ಆಂಬ್ಯುಲೆನ್ಸ್ ತಕ್ಷಣ {address} ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ." },
  greeting: { en: "Responder is speaking…", ta: "பதிலளிப்பவர் பேசுகிறார்…", hi: "उत्तरदाता बोल रहे हैं…", kn: "ಪ್ರತಿಸ್ಪಂದಕರು ಮಾತನಾಡುತ್ತಿದ್ದಾರೆ…" },
  listening: { en: "Listening... Auto-sharing details in {s}s", ta: "கேட்கிறது... {s} விநாடிகளில் விவரங்கள் தானாகப் பகிரப்படும்", hi: "सुन रहे हैं... {s} सेकंड में विवरण अपने आप साझा होंगे", kn: "ಕೇಳುತ್ತಿದೆ... {s} ಸೆಕೆಂಡ್‌ಗಳಲ್ಲಿ ವಿವರಗಳು ಸ್ವಯಂ ಹಂಚಿಕೆಯಾಗುತ್ತವೆ" },
  thinking: { en: "Responder is thinking…", ta: "பதிலளிப்பவர் யோசிக்கிறார்…", hi: "उत्तरदाता सोच रहे हैं…", kn: "ಪ್ರತಿಸ್ಪಂದಕರು ಯೋಚಿಸುತ್ತಿದ್ದಾರೆ…" },
  noResponse: { en: "No Response Detected — Auto-Broadcasting Patient Details", ta: "பதில் இல்லை — நோயாளி விவரங்கள் தானாக ஒலிபரப்பப்படுகின்றன", hi: "कोई जवाब नहीं — मरीज़ का विवरण अपने आप बताया जा रहा है", kn: "ಉತ್ತರ ಸಿಗಲಿಲ್ಲ — ರೋಗಿಯ ವಿವರಗಳನ್ನು ಸ್ವಯಂ ಪ್ರಸಾರ ಮಾಡಲಾಗುತ್ತಿದೆ" },
  shared: { en: "Auto-Shared with Responder", ta: "பதிலளிப்பவருடன் தானாகப் பகிரப்பட்டது", hi: "उत्तरदाता के साथ अपने आप साझा किया गया", kn: "ಪ್ರತಿಸ್ಪಂದಕರೊಂದಿಗೆ ಸ್ವಯಂ ಹಂಚಲಾಗಿದೆ" },
  location: { en: "Location", ta: "இருப்பிடம்", hi: "स्थान", kn: "ಸ್ಥಳ" },
  pin: { en: "Google Maps Pin", ta: "Google Maps குறி", hi: "Google Maps पिन", kn: "Google Maps ಪಿನ್" },
  time: { en: "Trigger Time", ta: "தொடங்கிய நேரம்", hi: "शुरू होने का समय", kn: "ಪ್ರಾರಂಭದ ಸಮಯ" },
  endCall: { en: "End Call", ta: "அழைப்பை முடி", hi: "कॉल समाप्त करें", kn: "ಕರೆ ಮುಗಿಸಿ" },
  micBlocked: { en: "Microphone is not available. Your details will be shared automatically.", ta: "ஒலிவாங்கி கிடைக்கவில்லை. உங்கள் விவரங்கள் தானாகப் பகிரப்படும்.", hi: "माइक्रोफ़ोन उपलब्ध नहीं है। आपका विवरण अपने आप साझा हो जाएगा।", kn: "ಮೈಕ್ರೋಫೋನ್ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ವಿವರಗಳು ಸ್ವಯಂ ಹಂಚಿಕೆಯಾಗುತ್ತವೆ." },
  listeningOn: { en: "Listening… speak any time", ta: "கேட்கிறது… எப்போது வேண்டுமானாலும் பேசுங்கள்", hi: "सुन रहे हैं… कभी भी बोलिए", kn: "ಕೇಳುತ್ತಿದೆ… ಯಾವಾಗ ಬೇಕಾದರೂ ಮಾತನಾಡಿ" },
  conditions: { en: "Conditions", ta: "உடல்நிலைகள்", hi: "बीमारियाँ", kn: "ಆರೋಗ್ಯ ಸ್ಥಿತಿಗಳು" },
  switched: { en: "Call language: English", ta: "அழைப்பு மொழி: தமிழ்", hi: "कॉल की भाषा: हिन्दी", kn: "ಕರೆ ಭಾಷೆ: ಕನ್ನಡ" },
  you: { en: "You", ta: "நீங்கள்", hi: "आप", kn: "ನೀವು" },
  family: { en: "Family", ta: "குடும்பம்", hi: "परिवार", kn: "ಕುಟುಂಬ" },
  dispatcher: { en: "Dispatcher", ta: "பணியாளர்", hi: "डिस्पैचर", kn: "ನಿಯೋಜಕರು" },
} satisfies Record<string, Four>;

export type CallCopyKey = keyof typeof CALL_COPY;
export const callText = (lang: Lang, key: CallCopyKey, vars: Record<string, string | number> = {}) =>
  fill(CALL_COPY[key][lang], vars);

export type PatientDetails = {
  name: string;
  age: string;
  blood: string;
  allergies: string;
  conditions: string;
  meds: string;
  devices: string;
  address: string;
  time: string;
};

export const broadcastText = (lang: Lang, d: PatientDetails) => callText(lang, "broadcast", d);
export const confirmText = (lang: Lang, address: string) => callText(lang, "confirm", { address });
export const greetingText = (lang: Lang, role: CallRole, desk: string) =>
  callText(lang, role === "family" ? "greetingFamily" : "greetingAmbulance", { desk });
export type CallLine = { who: "you" | "agent"; text: string };

const LANG_NAME: Record<Lang, string> = { en: "English", ta: "Tamil", hi: "Hindi", kn: "Kannada" };

const WHO: Record<Persona, string> = {
  son: "You are the elder's son who just answered their SOS call. Talk the way a loving son talks to a parent on the phone.",
  daughter: "You are the elder's daughter who just answered their SOS call. Talk the way a loving daughter talks to a parent on the phone.",
  third: "You are a trusted neighbour and family friend who just answered an elderly person's SOS call. Be warm and practical.",
  dispatcher: "You are a calm, authoritative 108 emergency ambulance dispatcher. Give short, clear safety instructions.",
};

/** Instructions for the AI responder; it answers in JSON {"reply","detectedLang"}. */
export function callAgentInstruction(persona: Persona, lang: Lang): string {
  const promise = persona === "dispatcher" ? "the ambulance is dispatched" : "you are coming right now";
  return `${WHO[persona]} This is an ElderBuddy practice call. Speak in natural, everyday spoken language, never stiff or robotic. Detect the language of the elder's latest words (English, Tamil or Tanglish, Hindi or Hinglish, Kannada or Kanglish) and reply ONLY in that language using its native script; the current call language is ${LANG_NAME[lang]}. Answer what they just said with empathy, reassure them that ${promise}, then ask ONE short helpful follow-up question that the transcript has not already answered (Where are you right now? What happened? Are you sitting safely? Any chest pain or dizziness?). Keep it to 2-3 short spoken sentences, no markdown. Use the live GPS address and Medical ID when relevant (allergies, conditions, medicines). Return JSON only: {"reply":"...","detectedLang":"en|ta|hi|kn"}.`;
}

export function callAgentPrompt(input: {
  history: readonly CallLine[];
  said: string;
  details: PatientDetails;
}): string {
  const d = input.details;
  const lines = input.history.slice(-10).map((l) => `${l.who === "you" ? "ELDER" : "RESPONDER"}: ${l.text}`);
  return `LIVE GPS ADDRESS: ${d.address}\nTRIGGERED: ${d.time}\nMEDICAL ID: name ${d.name}, age ${d.age}, blood ${d.blood}, allergies ${d.allergies}, conditions ${d.conditions}, medications ${d.meds}, implants ${d.devices}\n\nCALL TRANSCRIPT:\n${lines.join("\n")}\n\nELDER JUST SAID: ${input.said}`;
}
