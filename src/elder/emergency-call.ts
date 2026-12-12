// Demo emergency call rules: who picks up, which voice speaks, and what the AI responder says.
// No browser APIs here, so every rule is testable.

import type { Lang } from "./i18n";
import { fill } from "./sos";
import type { VoiceProfile, VoiceRole } from "./voices";

export type CallRole = "family" | "ambulance";

/** A ringing step that will answer connects after this many seconds. */
export const PICKUP_RING_SECONDS = 4;
/** Seconds the responder waits for the elder to speak before checking in / reading out details. */
export const CALL_LISTEN_SECONDS = 20;
/** Extra seconds to wait after calling out "Hello? Hello?" when an elder goes silent mid-call. */
export const FAINT_CHECK_SECONDS = 4;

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

const PITCH: Record<Persona, number> = { son: 0.88, daughter: 1.2, third: 1.04, dispatcher: 0.94 };

/** Each responder has their own voice and pitch at 1x speed; the details broadcast is low, loud and commanding. */
export function personaProfile(persona: Persona, bold = false): VoiceProfile {
  return bold
    ? { role: persona === "dispatcher" ? "son" : "dispatcher", pitch: 0.82, volume: 1.0 }
    : { role: persona, pitch: PITCH[persona], volume: 1.0 };
}

type Four = Record<Lang, string>;

export const CALL_COPY = {
  connectedFamily: {
    en: "Connected — Family member answered",
    ta: "இணைந்தது — குடும்பத்தினர் பதில் அளித்தார்",
    hi: "कनेक्टेड — परिवार के सदस्य ने उत्तर दिया",
    kn: "ಸಂಪರ್ಕಗೊಂಡಿದೆ — ಕುಟುಂಬದವರು ಉತ್ತರಿಸಿದರು",
  },
  connectedAmbulance: {
    en: "Connected — Emergency Dispatcher",
    ta: "இணைந்தது — அவசர பணியாளர்",
    hi: "कनेक्टेड — आपातकालीन डिस्पैचर",
    kn: "ಸಂಪರ್ಕಗೊಂಡಿದೆ — ತುರ್ತು ನಿಯೋಜಕರು",
  },
  greetingFamily: {
    en: "Mom, Dad, it's {desk}. Please don't worry at all, I am right here with you. Take a slow breath and tell me what's happening.",
    ta: "அம்மா, அப்பா, நான் {desk} பேசுறேன். கொஞ்சம் கூட பயப்படாதீங்க, நான் உங்ககூடவே இருக்கேன். மெதுவா மூச்சு விட்டுட்டு, இப்போ உங்களுக்கு என்ன பண்ணுது சொல்லுங்க?",
    hi: "माँ, पापा, मैं {desk} बोल रहा हूँ। बिल्कुल मत घबराइए, मैं आपके साथ हूँ। आराम से साँस लीजिए और बताइए अभी क्या हो रहा है?",
    kn: "ಅಮ್ಮ, ಅಪ್ಪ, ನಾನು {desk} ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ. ಸ್ವಲ್ಪವೂ ಭಯಪಡಬೇಡಿ, ನಾನು ನಿಮ್ಮ ಜೊತೆಯಲ್ಲೇ ಇದ್ದೇನೆ. ನಿಧಾನವಾಗಿ ಉಸಿರಾಡಿ, ಈಗ ನಿಮಗೆ ಏನಾಗುತ್ತಿದೆ ಹೇಳಿ?",
  },
  greetingSon: {
    en: "Mom, Dad, it's your son {desk}. Please don't be scared, I'm right here with you. Sit down gently and tell me what happened.",
    ta: "அம்மா, அப்பா, நான் உங்க பையன் {desk} பேசுறேன். கொஞ்சம் கூட பயப்படாதீங்க, நான் உங்ககூடவே இருக்கேன். மெதுவா உட்கார்ந்துக்கோங்க, இப்போ உங்களுக்கு என்ன பண்ணுது சொல்லுங்க?",
    hi: "माँ, पापा, मैं आपका बेटा {desk} बोल रहा हूँ। बिल्कुल चिंता मत कीजिए, मैं आपके साथ हूँ। आराम से बैठ जाइए और बताइए क्या हुआ?",
    kn: "ಅಮ್ಮ, ಅಪ್ಪ, ನಾನು ನಿಮ್ಮ ಮಗ {desk} ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ. ಸ್ವಲ್ಪವೂ ಹೆದರಬೇಡಿ, ನಾನು ನಿಮ್ಮ ಜೊತೆಗಿದ್ದೇನೆ. ನಿಧಾನವಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ, ಈಗ ಏನಾಯಿತು ಹೇಳಿ?",
  },
  greetingDaughter: {
    en: "Mom, Dad, it's your daughter {desk}. Please don't worry at all, I'm right here with you. Sit comfortably and tell me how you're feeling.",
    ta: "அம்மா, அப்பா, நான் உங்க பொண்ணு {desk} பேசுறேன். கொஞ்சம் கூட பயப்படாதீங்க, நான் உங்ககூடவே இருக்கேன். மெதுவா உட்கார்ந்துக்கோங்க, இப்போ உங்களுக்கு எப்படி இருக்கு சொல்லுங்க?",
    hi: "माँ, पापा, मैं आपकी बेटी {desk} बोल रही हूँ। बिल्कुल मत घबराइए, मैं आपके साथ हूँ। आराम से बैठ जाइए और बताइए अभी कैसा लग रहा है?",
    kn: "ಅಮ್ಮ, ಅಪ್ಪ, ನಾನು ನಿಮ್ಮ ಮಗಳು {desk} ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ. ಸ್ವಲ್ಪವೂ ಭಯಪಡಬೇಡಿ, ನಾನು ನಿಮ್ಮ ಜೊತೆಯಲ್ಲೇ ಇದ್ದೇನೆ. ಆರಾಮಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ, ಈಗ ನಿಮಗೆ ಹೇಗನಿಸುತ್ತಿದೆ ಹೇಳಿ?",
  },
  greetingThird: {
    en: "Hello, this is {desk}. Don't worry, you are not alone—I am right here on the line. Tell me gently what happened.",
    ta: "வணக்கம், நான் {desk} பேசுறேன். பயப்படாதீங்க, நீங்க தனியா இல்லை. மெதுவா சொல்லுங்க, இப்போ என்ன ஆச்சு?",
    hi: "नमस्ते, मैं {desk} बोल रहा हूँ। घबराइए मत, आप अकेले नहीं हैं। आराम से बताइए, क्या हुआ है?",
    kn: "ನಮಸ್ಕಾರ, ನಾನು {desk} ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ. ಭಯಪಡಬೇಡಿ, ನೀವು ಒಂಟಿಯಾಗಿಲ್ಲ. ನಿಧಾನವಾಗಿ ಹೇಳಿ, ಏನಾಯಿತು?",
  },
  greetingAmbulance: {
    en: "{desk} emergency help here. You are safe with us—I already have your live location and Medical ID. Please tell me what happened.",
    ta: "{desk} அவசர உதவி மையம் பேசுகிறோம். பயப்படாதீங்க, உங்கள் இருப்பிடமும் மருத்துவ விவரங்களும் எங்களுக்கு கிடைத்துவிட்டன. இப்போ உங்களுக்கு என்ன பண்ணுது சொல்லுங்க?",
    hi: "{desk} आपातकालीन मदद से बोल रहे हैं। आप सुरक्षित हैं, आपका स्थान और मेडिकल आईडी हमें मिल गई है। बताइए अभी क्या तकलीफ़ है?",
    kn: "{desk} ತುರ್ತು ಸಹಾಯ ಕೇಂದ್ರದಿಂದ ಮಾತನಾಡುತ್ತಿದ್ದೇವೆ. ಭಯಪಡಬೇಡಿ, ನಿಮ್ಮ ಸ್ಥಳ ಮತ್ತು ಮೆಡಿಕಲ್ ಐಡಿ ನಮಗೆ ಸಿಕ್ಕಿದೆ. ಈಗ ನಿಮಗೆ ಏನಾಗುತ್ತಿದೆ ಹೇಳಿ?",
  },
  helloCheckFamily: {
    en: "Hello? Hello? Mom, Dad, are you there? Please talk to me!",
    ta: "ஹலோ? ஹலோ? அம்மா, அப்பா, கேக்குதா? பேசுங்க!",
    hi: "हेलो? हेलो? माँ, पापा, क्या आप सुन रहे हैं? प्लीज़ बोलिए!",
    kn: "ಹಲೋ? ಹಲೋ? ಅಮ್ಮ, ಅಪ್ಪ, ಕೇಳಿಸ್ತಿದೆಯಾ? ದಯವಿಟ್ಟು ಮಾತನಾಡಿ!",
  },
  helloCheckAmbulance: {
    en: "Hello? Hello? Sir, Ma'am, can you hear me? Please respond!",
    ta: "ஹலோ? ஹலோ? சார், மேடம், கேக்குதா? பதில் சொல்லுங்க!",
    hi: "हेलो? हेलो? सर, मैडम, क्या आप मेरी आवाज़ सुन रहे हैं? कृपया जवाब दीजिए!",
    kn: "ಹಲೋ? ಹಲೋ? ಸರ್, ಮೇಡಂ, ನನ್ನ ಧ್ವನಿ ಕೇಳಿಸ್ತಿದೆಯಾ? ದಯವಿಟ್ಟು ಉತ್ತರಿಸಿ!",
  },
  faintDispatch: {
    en: "No response detected. Ambulance and emergency help have been dispatched immediately to {address}. Ending call now so help reaches you fast.",
    ta: "பதில் இல்லை. {address} இடத்திற்கு ஆம்புலன்ஸும் அவசர உதவியும் உடனடியாக கிளம்பிவிட்டது. உதவி விரைவாக வர அழைப்பு இப்போது முடிவடைகிறது.",
    hi: "कोई जवाब नहीं मिला। {address} पर एम्बुलेंस और आपातकालीन मदद तुरंत भेज दी गई है। कॉल अब समाप्त की जा रही है।",
    kn: "ಯಾವುದೇ ಪ್ರತಿಕ್ರಿಯೆ ಸಿಗಲಿಲ್ಲ. {address} ಗೆ ಆಂಬ್ಯುಲೆನ್ಸ್ ಮತ್ತು ತುರ್ತು ಸಹಾಯ ತಕ್ಷಣ ಹೊರಟಿದೆ. ಕರೆ ಈಗ ಮುಕ್ತಾಯವಾಗುತ್ತಿದೆ.",
  },
  faintBanner: {
    en: "Ambulance Dispatched to {address} — Call Ended",
    ta: "{address} இடத்திற்கு ஆம்புலன்ஸ் கிளம்பிவிட்டது — அழைப்பு முடிந்தது",
    hi: "{address} पर एम्बुलेंस भेज दी गई — कॉल समाप्त",
    kn: "{address} ಗೆ ಆಂಬ್ಯುಲೆನ್ಸ್ ಹೊರಟಿದೆ — ಕರೆ ಮುಕ್ತಾಯವಾಗಿದೆ",
  },
  goodbyeFamily: {
    en: "Take care Mom, Dad. Please stay seated safely—I am on my way to you right now.",
    ta: "பத்திரமா உட்கார்ந்துக்கோங்க அம்மா, அப்பா. கொஞ்சம் கூட கவலைப்படாதீங்க, நான் இப்போவே கிளம்பி வந்துட்டு இருக்கேன்.",
    hi: "ध्यान रखिए माँ, पापा। आराम से सुरक्षित बैठिए, मैं बस अभी आपके पास पहुँच रहा हूँ।",
    kn: "ಸುರಕ್ಷಿತವಾಗಿ ಕುಳಿತುಕೊಳ್ಳಿ ಅಮ್ಮ, ಅಪ್ಪ. ಚಿಂತೆ ಮಾಡಬೇಡಿ, ನಾನು ಈಗಲೇ ನಿಮ್ಮ ಹತ್ತಿರ ಬರುತ್ತಿದ್ದೇನೆ.",
  },
  goodbyeAmbulance: {
    en: "Ambulance is already on the way to {address}. Please stay seated and keep your phone nearby.",
    ta: "{address} இடத்திற்கு ஆம்புலன்ஸ் வந்துகொண்டிருக்கிறது. பாதுகாப்பாக உட்கார்ந்து போனை பக்கத்தில் வையுங்கள்.",
    hi: "एम्बुलेंस {address} के लिए निकल चुकी है। सुरक्षित बैठें और फ़ोन पास रखें।",
    kn: "ಆಂಬ್ಯುಲೆನ್ಸ್ ಈಗಾಗಲೇ {address} ಗೆ ಬರುತ್ತಿದೆ. ಸುರಕ್ಷಿತವಾಗಿ ಕುಳಿತು ಫೋನ್ ಹತ್ತಿರ ಇಟ್ಟುಕೊಳ್ಳಿ.",
  },
  broadcast: {
    en: "Emergency automated alert. The caller is unable to respond. Patient {name}, age {age}, Blood Group {blood}. Critical allergies: {allergies}. Medical conditions: {conditions}. Current medications: {meds}. Implants: {devices}. Live GPS location: {address}. Emergency triggered at {time}.",
    ta: "அவசர தானியங்கி எச்சரிக்கை. அழைப்பவரால் பதில் சொல்ல முடியவில்லை. நோயாளி {name}, வயது {age}, இரத்த வகை {blood}. முக்கிய ஒவ்வாமைகள்: {allergies}. மருத்துவ நிலைகள்: {conditions}. தற்போதைய மருந்துகள்: {meds}. உள்வைப்புகள்: {devices}. நேரடி GPS இருப்பிடம்: {address}. அவசரம் தொடங்கிய நேரம் {time}.",
    hi: "आपातकालीन स्वचालित अलर्ट। कॉलर जवाब देने में असमर्थ है। मरीज़ {name}, उम्र {age}, रक्त समूह {blood}। गंभीर एलर्जी: {allergies}। बीमारियाँ: {conditions}। वर्तमान दवाइयाँ: {meds}। इम्प्लांट: {devices}। लाइव GPS स्थान: {address}। आपातकाल {time} पर शुरू हुआ।",
    kn: "ತುರ್ತು ಸ್ವಯಂಚಾಲಿತ ಎಚ್ಚರಿಕೆ. ಕರೆ ಮಾಡಿದವರು ಉತ್ತರಿಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ. ರೋಗಿ {name}, ವಯಸ್ಸು {age}, ರಕ್ತ ಗುಂಪು {blood}. ಗಂಭೀರ ಅಲರ್ಜಿಗಳು: {allergies}. ವೈದ್ಯಕೀಯ ಸ್ಥಿತಿಗಳು: {conditions}. ಈಗಿನ ಔಷಧಿಗಳು: {meds}. ಇಂಪ್ಲಾಂಟ್‌ಗಳು: {devices}. ನೇರ GPS ಸ್ಥಳ: {address}. ತುರ್ತು ಪ್ರಾರಂಭವಾದ ಸಮಯ {time}.",
  },
  confirm: {
    en: "All medical details and exact GPS location received. Help and ambulance are dispatched to {address} immediately.",
    ta: "அனைத்து மருத்துவ விவரங்களும் சரியான GPS இருப்பிடமும் கிடைத்தன. உதவியும் ஆம்புலன்ஸும் உடனே {address} க்கு அனுப்பப்பட்டுள்ளன.",
    hi: "सभी मेडिकल विवरण और सटीक GPS स्थान मिल गए। मदद और एम्बुलेंस तुरंत {address} भेजी जा रही है।",
    kn: "ಎಲ್ಲಾ ವೈದ್ಯಕೀಯ ವಿವರಗಳು ಮತ್ತು ನಿಖರ GPS ಸ್ಥಳ ಸಿಕ್ಕಿದೆ. ಸಹಾಯ ಮತ್ತು ಆಂಬ್ಯುಲೆನ್ಸ್ ತಕ್ಷಣ {address} ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.",
  },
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

export const greetingText = (lang: Lang, role: CallRole, desk: string, persona?: Persona) => {
  if (role === "ambulance" || persona === "dispatcher") return callText(lang, "greetingAmbulance", { desk });
  if (persona === "son") return callText(lang, "greetingSon", { desk });
  if (persona === "daughter") return callText(lang, "greetingDaughter", { desk });
  if (persona === "third") return callText(lang, "greetingThird", { desk });
  return callText(lang, "greetingFamily", { desk });
};

export const helloCheckText = (lang: Lang, role: CallRole) =>
  callText(lang, role === "ambulance" ? "helloCheckAmbulance" : "helloCheckFamily");

export const faintDispatchText = (lang: Lang, address: string) =>
  callText(lang, "faintDispatch", { address });

export const faintBannerText = (lang: Lang, address: string) =>
  callText(lang, "faintBanner", { address });

export const goodbyeText = (lang: Lang, role: CallRole, address: string) =>
  callText(lang, role === "ambulance" ? "goodbyeAmbulance" : "goodbyeFamily", { address });

export type CallLine = { who: "you" | "agent"; text: string };

const LANG_NAME: Record<Lang, string> = { en: "English", ta: "Tamil", hi: "Hindi", kn: "Kannada" };

const WHO: Record<Persona, string> = {
  son: "You are the elder's deeply loving, respectful son answering their SOS call. Address them warmly as Mom/Dad (அம்மா/அப்பா in Tamil, माँ/पापा in Hindi, ಅಮ್ಮ/ಅಪ್ಪ in Kannada). Never sound rude, abrupt, bossy, or robotic—speak with genuine affection, gentleness, and care.",
  daughter: "You are the elder's deeply loving, respectful daughter answering their SOS call. Address them warmly as Mom/Dad (அம்மா/அப்பா in Tamil, माँ/पापा in Hindi, ಅಮ್ಮ/ಅಪ್ಪ in Kannada). Never sound rude, abrupt, bossy, or robotic—speak with genuine warmth, patience, and love.",
  third: "You are a warm, respectful neighbour and close family friend answering an elderly person's SOS call. Be gentle, reassuring, and practical.",
  dispatcher: "You are a calm, kind, reassuring 108 emergency ambulance dispatcher. Speak clearly and respectfully without sounding harsh or robotic.",
};

/** Instructions for the AI responder; it answers in JSON {"reply","detectedLang","shouldEnd"}. */
export function callAgentInstruction(persona: Persona, lang: Lang): string {
  return `${WHO[persona]} This is an ElderBuddy live emergency call. Speak in natural, warm, everyday spoken language. Detect the language of the elder's latest words (English, Tamil or Tanglish, Hindi or Hinglish, Kannada or Kanglish) and reply ONLY in that language using its native script; current language is ${LANG_NAME[lang]}. STRICT ANTI-REPETITION RULE: Read the CALL TRANSCRIPT and NEVER repeat any sentence or phrase you already said—do NOT keep repeating "I am coming", "stay calm", or "ambulance is dispatched" on every turn. Directly respond to the elder's exact latest words with fresh, specific, caring guidance (e.g., sitting safely, sipping water if safe, unlocking the door, checking who is nearby, confirming landmark/ETA, or referencing their Medical ID allergies/conditions/meds when relevant). Ask at most ONE short new question that has not been answered yet. If the elder clearly says they are okay, done, or says goodbye/thank you ("okay", "bye", "thank you", "seri vaanga", "pothum", "theek hai"), give one warm closing line and set "shouldEnd": true; otherwise set "shouldEnd": false. Keep reply to 1-2 short natural spoken sentences, no markdown. Return JSON only: {"reply":"...","detectedLang":"en|ta|hi|kn","shouldEnd":false}.`;
}

export function callAgentPrompt(input: {
  history: readonly CallLine[];
  said: string;
  details: PatientDetails;
}): string {
  const d = input.details;
  const lines = input.history.slice(-10).map((l) => `${l.who === "you" ? "ELDER" : "RESPONDER"}: ${l.text}`);
  const alreadySaid = input.history
    .filter((l) => l.who === "agent")
    .slice(-5)
    .map((l) => `- ${l.text}`)
    .join("\n");

  return `LIVE GPS ADDRESS: ${d.address}\nTRIGGERED: ${d.time}\nMEDICAL ID: name ${d.name}, age ${d.age}, blood ${d.blood}, allergies ${d.allergies}, conditions ${d.conditions}, medications ${d.meds}, implants ${d.devices}\n\nALREADY SAID BY YOU (DO NOT REPEAT THESE):\n${alreadySaid || "- (none yet)"}\n\nCALL TRANSCRIPT:\n${lines.join("\n")}\n\nELDER JUST SAID: ${input.said}`;
}
