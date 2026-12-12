// Demo emergency call rules: who picks up, which voice speaks, and what the AI responder says.
// No browser APIs here, so every rule is testable.

import type { Lang } from "./i18n";
import { fill } from "./sos";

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

export type VoiceStyle = { pitch: number; rate: number; volume: number };

/** Family sounds warmer, the dispatcher calmer; the details broadcast is lower and bolder. */
export function voiceStyle(role: CallRole, bold = false): VoiceStyle {
  if (bold) return { pitch: 0.85, rate: 1.0, volume: 1.0 };
  return role === "family"
    ? { pitch: 1.12, rate: 1.0, volume: 1.0 }
    : { pitch: 0.9, rate: 1.0, volume: 1.0 };
}

type VoiceLike = { name: string; lang: string };

const FEMALE = /female|woman|zira|heera|kalpana|veena|priya|swara|lekha|aditi|raveena|neerja|pallavi|sapna|vani|kajal|samantha|google/i;
const MALE = /\bmale\b|\bman\b|ravi|hemant|prabhat|madhur|valluvar|rishi|kumar|aarav|gagan|david|mark|daniel/i;

const norm = (s: string) => s.toLowerCase().replace("_", "-");

/** Family and dispatcher voices for one locale; they differ whenever the device has two. */
export function pickCallVoices<V extends VoiceLike>(
  voices: readonly V[],
  locale: string,
): { family: V | undefined; ambulance: V | undefined } {
  const wanted = norm(locale);
  const base = wanted.slice(0, 2);
  let pool = voices.filter((v) => norm(v.lang) === wanted);
  if (!pool.length) pool = voices.filter((v) => norm(v.lang).startsWith(base));
  if (!pool.length) return { family: undefined, ambulance: undefined };
  const family = pool.find((v) => FEMALE.test(v.name) && !MALE.test(v.name)) ?? pool[0];
  const others = pool.filter((v) => v !== family);
  const ambulance =
    others.find((v) => MALE.test(v.name)) ?? others.find((v) => !FEMALE.test(v.name)) ?? others[0] ?? family;
  return { family, ambulance };
}

type Four = Record<Lang, string>;

export const CALL_COPY = {
  connectedFamily: { en: "Connected — Family member answered", ta: "இணைந்தது — குடும்பத்தினர் பதில் அளித்தார்", hi: "कनेक्टेड — परिवार के सदस्य ने उत्तर दिया", kn: "ಸಂಪರ್ಕಗೊಂಡಿದೆ — ಕುಟುಂಬದವರು ಉತ್ತರಿಸಿದರು" },
  connectedAmbulance: { en: "Connected — Emergency Dispatcher", ta: "இணைந்தது — அவசர பணியாளர்", hi: "कनेक्टेड — आपातकालीन डिस्पैचर", kn: "ಸಂಪರ್ಕಗೊಂಡಿದೆ — ತುರ್ತು ನಿಯೋಜಕರು" },
  greetingFamily: { en: "Hello, it's {desk}. I got your SOS alert. I am here with you. Tell me what happened.", ta: "வணக்கம், நான் {desk}. உங்கள் SOS எச்சரிக்கை கிடைத்தது. நான் உங்களுடன் இருக்கிறேன். என்ன நடந்தது என்று சொல்லுங்கள்.", hi: "नमस्ते, मैं {desk} हूँ। आपका SOS अलर्ट मिल गया। मैं आपके साथ हूँ। बताइए क्या हुआ?", kn: "ನಮಸ್ಕಾರ, ನಾನು {desk}. ನಿಮ್ಮ SOS ಎಚ್ಚರಿಕೆ ಸಿಕ್ಕಿದೆ. ನಾನು ನಿಮ್ಮ ಜೊತೆ ಇದ್ದೇನೆ. ಏನಾಯಿತು ಹೇಳಿ." },
  greetingAmbulance: { en: "{desk} emergency dispatch. Stay calm. I am receiving your location and Medical ID. Tell me what happened.", ta: "{desk} அவசர பணியகம். அமைதியாக இருங்கள். உங்கள் இருப்பிடமும் மருத்துவ அடையாளமும் கிடைக்கின்றன. என்ன நடந்தது என்று சொல்லுங்கள்.", hi: "{desk} आपातकालीन डिस्पैच। शांत रहें। आपका स्थान और मेडिकल आईडी मिल रही है। बताइए क्या हुआ?", kn: "{desk} ತುರ್ತು ನಿಯೋಜನೆ. ಶಾಂತವಾಗಿರಿ. ನಿಮ್ಮ ಸ್ಥಳ ಮತ್ತು ಮೆಡಿಕಲ್ ಐಡಿ ಸಿಗುತ್ತಿದೆ. ಏನಾಯಿತು ಹೇಳಿ." },
  replyFamily: { en: "Don't worry, I'm coming to {address}. I've told the ambulance too. Stay where you are and keep talking to me.", ta: "கவலைப்படாதீர்கள், நான் {address} க்கு வருகிறேன். ஆம்புலன்ஸுக்கும் சொல்லிவிட்டேன். அங்கேயே இருங்கள், என்னிடம் பேசிக்கொண்டே இருங்கள்.", hi: "चिंता मत कीजिए, मैं {address} आ रहा हूँ। एम्बुलेंस को भी बता दिया है। वहीं रहिए और मुझसे बात करते रहिए।", kn: "ಚಿಂತಿಸಬೇಡಿ, ನಾನು {address} ಗೆ ಬರುತ್ತಿದ್ದೇನೆ. ಆಂಬ್ಯುಲೆನ್ಸ್‌ಗೂ ತಿಳಿಸಿದ್ದೇನೆ. ಅಲ್ಲೇ ಇರಿ, ನನ್ನ ಜೊತೆ ಮಾತನಾಡುತ್ತಿರಿ." },
  replyAmbulance: { en: "Understood. An ambulance is on the way to {address}. Sit or lie down, do not walk, and keep the phone near you.", ta: "புரிந்தது. ஆம்புலன்ஸ் {address} க்கு வருகிறது. உட்காருங்கள் அல்லது படுத்துக்கொள்ளுங்கள், நடக்காதீர்கள், தொலைபேசியை அருகில் வைத்திருங்கள்.", hi: "समझ गया। एम्बुलेंस {address} के लिए निकल चुकी है। बैठ जाइए या लेट जाइए, चलिए मत, और फ़ोन पास रखिए।", kn: "ಅರ್ಥವಾಯಿತು. ಆಂಬ್ಯುಲೆನ್ಸ್ {address} ಗೆ ಬರುತ್ತಿದೆ. ಕುಳಿತುಕೊಳ್ಳಿ ಅಥವಾ ಮಲಗಿ, ನಡೆಯಬೇಡಿ, ಫೋನ್ ಹತ್ತಿರ ಇಟ್ಟುಕೊಳ್ಳಿ." },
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
  tap: { en: "Tap to Speak", ta: "பேச தட்டவும்", hi: "बोलने के लिए टैप करें", kn: "ಮಾತನಾಡಲು ಒತ್ತಿರಿ" },
  endCall: { en: "End Call", ta: "அழைப்பை முடி", hi: "कॉल समाप्त करें", kn: "ಕರೆ ಮುಗಿಸಿ" },
  micBlocked: { en: "Microphone is not available. Tap to Speak, or wait — details will be shared automatically.", ta: "ஒலிவாங்கி கிடைக்கவில்லை. பேச தட்டவும், அல்லது காத்திருங்கள் — விவரங்கள் தானாகப் பகிரப்படும்.", hi: "माइक्रोफ़ोन उपलब्ध नहीं है। बोलने के लिए टैप करें, या रुकिए — विवरण अपने आप साझा होंगे।", kn: "ಮೈಕ್ರೋಫೋನ್ ಲಭ್ಯವಿಲ್ಲ. ಮಾತನಾಡಲು ಒತ್ತಿರಿ, ಅಥವಾ ಕಾಯಿರಿ — ವಿವರಗಳು ಸ್ವಯಂ ಹಂಚಿಕೆಯಾಗುತ್ತವೆ." },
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
/** Used when no AI key is saved, or the AI call fails: the elder is never left in silence. */
export const localCallReply = (lang: Lang, role: CallRole, address: string) =>
  callText(lang, role === "family" ? "replyFamily" : "replyAmbulance", { address });

export type CallLine = { who: "you" | "agent"; text: string };

const LANG_NAME: Record<Lang, string> = { en: "English", ta: "Tamil", hi: "Hindi", kn: "Kannada" };

/** Instructions for the AI responder; it answers in JSON {"reply","language"}. */
export function callAgentInstruction(role: CallRole, lang: Lang): string {
  const who =
    role === "family"
      ? "You are a caring family member who just answered an elderly relative's SOS call. Speak warmly, reassure, say you are coming."
      : "You are a calm, authoritative 108 emergency ambulance dispatcher. Give short, clear safety instructions and confirm the ambulance.";
  return `${who} This is an ElderBuddy demo call. Detect the language of the elder's latest words (English, Tamil or Tanglish, Hindi or Hinglish, Kannada or Kanglish) and reply ONLY in that language using its native script; the current call language is ${LANG_NAME[lang]}. Keep it to 1-3 short spoken sentences, no markdown. Use the location and Medical ID when relevant (allergies, conditions). Return JSON only: {"reply":"...","language":"en|ta|hi|kn"}.`;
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
