export const VOICE_ACTIONS = [
  "OPEN_HOME",
  "OPEN_HOSPITALS",
  "OPEN_MAP",
  "OPEN_PLACES",
  "SHOW_ROUTE",
  "OPEN_MEDICINE",
  "OPEN_LIVE_CAMERA",
  "CAPTURE_MEDICINE",
  "OPEN_REMINDERS",
  "OPEN_SETTINGS",
  "CALL_108",
  "SOS_FAMILY",
  "TOGGLE_LARGE_TEXT",
  "TOGGLE_HIGH_CONTRAST",
  "NONE",
] as const;

export type VoiceAction = (typeof VOICE_ACTIONS)[number];
export type LocalVoiceAction = Exclude<VoiceAction, "NONE"> | "GO_BACK";
export type VoiceCommand =
  | "reminders"
  | "hospitals"
  | "ambulance"
  | "scan"
  | "capture"
  | "map"
  | "places"
  | "back"
  | "home"
  | "emergency"
  | "settings"
  | "largeText"
  | "highContrast";

// Explicit emergencies always win before any navigation command.
const PRIORITY_EMERGENCY_GROUPS: [VoiceCommand, string[]][] = [
  [
    "ambulance",
    [
      "ambulance",
      "aambulans",
      "108",
      "one zero eight",
      "call 108",
      "ஆம்புலன்ஸ்",
      "ஆம்புலென்ஸ்",
      "அவசர ஊர்தி",
      "108 கூப்பிடு",
      "108 போடு",
      "ಆಂಬುಲೆನ್ಸ್",
      "ಆಂಬ್ಯುಲೆನ್ಸ್",
      "एम्बुलेंस",
      "ऐम्बुलेंस",
      "108 बुलाओ",
      "108 कॉल",
    ],
  ],
  [
    "emergency",
    [
      "emergency",
      "sos",
      "sos family",
      "call family",
      "alert family",
      "call son",
      "call daughter",
      "save me",
      "kaapaathu",
      "kapathu",
      "avasaram",
      "avasarama",
      "veetuku call",
      "family ku call",
      "அவசரம்",
      "அவசர",
      "காப்பாத்து",
      "வீட்டுக்கு கால்",
      "குடும்பத்துக்கு கால்",
      "ತುರ್ತು",
      "ಮನೆಗೆ ಕಾಲ್",
      "आपातकाल",
      "एसओएस",
      "बचाओ",
      "बचावो",
      "परिवार को कॉल",
    ],
  ],
];

// Accessibility and navigation commands (checked before generic "help" so "help me open hospitals" works).
const NAVIGATION_GROUPS: [VoiceCommand, string[]][] = [
  [
    "largeText",
    [
      "large text",
      "bigger text",
      "increase text",
      "big text",
      "large font",
      "big font",
      "bigger font",
      "larger font",
      "periya ezhuthu",
      "periya eluthu",
      "ezhuthu perisu",
      "eluthu perisu",
      "பெரிய எழுத்து",
      "எழுத்து பெரிது",
      "எழுத்து பெருசு",
      "ದೊಡ್ಡ ಅಕ್ಷರ",
      "बड़े अक्षर",
      "अक्षर बड़े",
      "बड़ा टेक्स्ट",
      "टेक्स्ट बड़ा",
    ],
  ],
  [
    "highContrast",
    [
      "high contrast",
      "contrast",
      "adhiga thelivu",
      "அதிக தெளிவு",
      "கான்ட்ராஸ்ட்",
      "தெளிவா காட்டு",
      "ಹೆಚ್ಚು ಸ್ಪಷ್ಟ",
      "ಕಾಂಟ್ರಾಸ್ಟ್",
      "कॉन्ट्रास्ट",
      "कंट्रास्ट",
      "अधिक कंट्रास्ट",
      "तेज कंट्रास्ट",
    ],
  ],
  [
    "capture",
    [
      "capture",
      "take photo",
      "click photo",
      "take picture",
      "snap",
      "scan now",
      "photo edu",
      "photo edunga",
      "ippo scan",
      "புகைப்படம் எடு",
      "போட்டோ எடு",
      "இப்போது ஸ்கேன்",
      "இப்போ ஸ்கேன்",
      "फोटो लो",
      "फोटो लें",
      "फोटो खींचो",
      "अभी स्कैन",
      "ಫೋಟೋ ತೆಗೆ",
      "ಫೋಟೋ ತೆಗೆಯಿರಿ",
      "ಈಗ ಸ್ಕ್ಯಾನ್",
    ],
  ],
  [
    "reminders",
    [
      "reminder",
      "reminders",
      "schedule",
      "alarm",
      "pill time",
      "medicine time",
      "maathirai time",
      "marundhu time",
      "ninaivootal",
      "ninaivoottal",
      "நினைவூட்ட",
      "ஞாபகப்படுத்து",
      "அட்டவணை",
      "ரிமைண்டர்",
      "மாத்திரை நேரம்",
      "மருந்து நேரம்",
      "ಜ್ಞಾಪನೆ",
      "ವೇಳಾಪಟ್ಟಿ",
      "ರಿಮೈಂಡರ್",
      "ಮಾತ್ರೆ ಸಮಯ",
      "रिमाइंडर",
      "याद दिलाओ",
      "अनुसूची",
      "समय सारणी",
      "दवा का समय",
    ],
  ],
  [
    "scan",
    [
      "scan",
      "scanner",
      "scanning",
      "camera",
      "live camera",
      "medicine",
      "tablet",
      "tablets",
      "pill",
      "pills",
      "marundhu",
      "maathirai",
      "mathirai",
      "dawai",
      "dawa",
      "goli",
      "மருந்து",
      "மாத்திரை",
      "ஸ்கேன்",
      "கேமரா",
      "ಔಷಧಿ",
      "ಔಷಧ",
      "ಮಾತ್ರೆ",
      "ಸ್ಕ್ಯಾನ್",
      "ಕ್ಯಾಮೆರಾ",
      "दवाई",
      "दवा",
      "गोली",
      "स्कैन",
      "कैमरा",
      "औषधि",
    ],
  ],
  [
    "hospitals",
    [
      "hospital",
      "hospitals",
      "clinic",
      "pharmacy",
      "medical shop",
      "doctor",
      "maruthuvamanai",
      "aaspathiri",
      "aspathiri",
      "aspathri",
      "marundhagam",
      "dawakhana",
      "aspatal",
      "மருத்துவமனை",
      "ஆஸ்பத்திரி",
      "ஹாஸ்பிடல்",
      "கிளினிக்",
      "மருந்தகம்",
      "டாக்டர்",
      "ಆಸ್ಪತ್ರೆ",
      "ವೈದ್ಯರು",
      "ಮೆಡಿಕಲ್",
      "अस्पताल",
      "हॉस्पिटल",
      "हस्पताल",
      "आस्पताल",
      "दवाखाना",
      "डॉक्टर",
    ],
  ],
  [
    "places",
    [
      "places to visit",
      "nearby places",
      "places",
      "tourist",
      "tourism",
      "sightseeing",
      "sutrula",
      "suttrula",
      "paarkka vendiya",
      "parkka vendiya",
      "சுற்றுலா",
      "பார்க்க வேண்டிய",
      "இடங்கள்",
      "ಪ್ರವಾಸ",
      "ನೋಡಬೇಕಾದ",
      "ಸ್ಥಳಗಳು",
      "पर्यटन",
      "घूमने",
    ],
  ],
  [
    "map",
    [
      "map",
      "maps",
      "live location",
      "my location",
      "where am i",
      "naan enga",
      "enga irukken",
      "location kaattu",
      "naksha",
      "வரைபடம்",
      "மேப்",
      "லொகேஷன்",
      "எங்க இருக்கேன்",
      "இடம் காட்டு",
      "ನಕ್ಷೆ",
      "ಮ್ಯಾಪ್",
      "ಲೊಕೇಶನ್",
      "नक्शा",
      "नक्शे",
      "मैप",
      "मानचित्र",
      "मैं कहाँ हूँ",
    ],
  ],
  [
    "settings",
    [
      "settings",
      "setting",
      "caregiver",
      "family settings",
      "family number",
      "change language",
      "language settings",
      "amaippu",
      "mozhi maathu",
      "அமைப்பு",
      "அமைப்புகள்",
      "செட்டிங்ஸ்",
      "மொழி மாற்று",
      "குடும்ப அமைப்பு",
      "ಸೆಟ್ಟಿಂಗ್",
      "ಸೆಟ್ಟಿಂಗ್ಸ್",
      "ಭಾಷೆ ಬದಲಿಸಿ",
      "सेटिंग",
      "सेटिंग्स",
      "देखभाल",
      "भाषा बदलो",
    ],
  ],
  [
    "home",
    [
      "home",
      "home screen",
      "main screen",
      "main menu",
      "mugappu",
      "mukappu",
      "home po",
      "home ponga",
      "முகப்பு",
      "ஹோம்",
      "ಮುಖಪುಟ",
      "ಹೋಮ್",
      "होम",
      "मुखपृष्ठ",
      "मुख्य पृष्ठ",
    ],
  ],
  [
    "back",
    [
      "go back",
      "back",
      "previous",
      "pinnaadi",
      "pinnadi",
      "thirumbu",
      "thirumbi po",
      "பின்",
      "பின்னால்",
      "திரும்ப",
      "திரும்பு",
      "ಹಿಂದೆ",
      "ಹಿಂತಿರುಗಿ",
      "पीछे",
      "वापस",
    ],
  ],
];

// Standalone distress cries trigger SOS only when not paired with a screen name (e.g. "help me open hospitals").
const FALLBACK_HELP_WORDS = [
  "help me",
  "help",
  "udhavi",
  "udavi",
  "madad",
  "sahaya",
  "உதவி",
  "ಸಹಾಯ",
  "मदद",
];

// Informational question cues should go to the AI assistant unless paired with a clear UI command verb.
const QUESTION_CUES = [
  "what",
  "why",
  "how",
  "when",
  "which",
  "can i",
  "should i",
  "is it safe",
  "side effect",
  "dosage",
  "dose",
  "enna",
  "ethuku",
  "yethukku",
  "epdi",
  "eppadi",
  "eppo",
  "saapidalam",
  "podalam",
  "என்ன",
  "எப்படி",
  "எப்போ",
  "ஏன்",
  "kya",
  "kyun",
  "kaise",
  "kab",
  "क्या",
  "क्यों",
  "कैसे",
  "कब",
  "yenu",
  "yaake",
  "hege",
  "ಏನು",
  "ಯಾಕೆ",
  "ಹೇಗೆ",
];

const UI_ACTION_VERBS = [
  "open",
  "show",
  "go to",
  "start",
  "turn on",
  "toggle",
  "scan",
  "camera",
  "capture",
  "take photo",
  "photo edu",
  "thira",
  "kaattu",
  "kattu",
  "pannu",
  "pannunga",
  "ponga",
  "edu",
  "edunga",
  "திற",
  "காட்டு",
  "எடு",
  "ஸ்கேன்",
  "kholo",
  "dikhao",
  "chalao",
  "खोलो",
  "दिखाओ",
  "tere",
  "torisu",
  "ತೆರೆ",
  "ತೋರಿಸು",
];

// Prevents "my back hurts" / "back pain" from triggering GO_BACK.
const BACK_PAIN_WORDS = ["pain", "hurt", "hurts", "hurting", "ache", "vali", "dard", "novu", "வலி", "दर्द", "ನೋವು"];

// Route requests with a destination ("route to Gandhipuram") should pass to assistant.ts for SHOW_ROUTE.
const ROUTE_WORDS = ["route", "direction", "directions", "navigate", "vazhi sollu", "வழி சொல்லு", "रास्ता बताओ", "ದಾರಿ ಹೇಳಿ"];

const MAX_COMMAND_WORDS = 7;

const isLatin = (s: string) => /^[\x20-\x7e]+$/.test(s);

function hasPhrase(paddedText: string, phrase: string): boolean {
  if (!isLatin(phrase)) return paddedText.includes(phrase);
  return phrase.length <= 4
    ? paddedText.includes(` ${phrase} `)
    : paddedText.includes(` ${phrase}`);
}

/**
 * Matches spoken commands in English, Tamil, Tanglish, Hindi, and Kannada.
 * Emergencies always win first; real informational questions pass through to the AI router.
 */
export function matchCommand(utterance: string): VoiceCommand | null {
  const clean = utterance
    .toLowerCase()
    .replace(/[.,!?।|"'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;

  const words = clean.split(" ");
  if (words.length > MAX_COMMAND_WORDS) return null;

  const padded = ` ${clean} `;

  // 1. Always match explicit emergencies first (ambulance / SOS / call family).
  for (const [command, phrases] of PRIORITY_EMERGENCY_GROUPS) {
    if (phrases.some((p) => hasPhrase(padded, p))) return command;
  }

  // 2. Let destination route queries ("route to Apollo hospital") go to assistant.ts (SHOW_ROUTE).
  if (ROUTE_WORDS.some((w) => hasPhrase(padded, w)) && words.length >= 3) {
    return null;
  }

  // 3. Let pure informational questions ("what medicine for fever") go to the AI assistant.
  const isQuestion = QUESTION_CUES.some((q) => hasPhrase(padded, q));
  const hasActionVerb = UI_ACTION_VERBS.some((v) => hasPhrase(padded, v));

  // 4. Match navigation & accessibility commands.
  for (const [command, phrases] of NAVIGATION_GROUPS) {
    if (!phrases.some((p) => hasPhrase(padded, p))) continue;
    if (command === "back" && BACK_PAIN_WORDS.some((w) => hasPhrase(padded, w))) continue;
    if (isQuestion && !hasActionVerb && (command === "scan" || command === "hospitals" || command === "places")) {
      return null;
    }
    return command;
  }

  // 5. Fallback generic distress cries ("help", "help me", "udhavi", "madad").
  if (FALLBACK_HELP_WORDS.some((w) => hasPhrase(padded, w))) {
    return "emergency";
  }

  return null;
}

export function actionForCommand(command: VoiceCommand): LocalVoiceAction {
  switch (command) {
    case "home":
      return "OPEN_HOME";
    case "hospitals":
      return "OPEN_HOSPITALS";
    case "map":
      return "OPEN_MAP";
    case "places":
      return "OPEN_PLACES";
    case "scan":
      return "OPEN_LIVE_CAMERA";
    case "capture":
      return "CAPTURE_MEDICINE";
    case "reminders":
      return "OPEN_REMINDERS";
    case "settings":
      return "OPEN_SETTINGS";
    case "ambulance":
      return "CALL_108";
    case "emergency":
      return "SOS_FAMILY";
    case "largeText":
      return "TOGGLE_LARGE_TEXT";
    case "highContrast":
      return "TOGGLE_HIGH_CONTRAST";
    case "back":
      return "GO_BACK";
  }
}
