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

// Order matters: emergency and accessibility commands win before navigation.
const GROUPS: [VoiceCommand, string[]][] = [
  [
    "ambulance",
    [
      "ambulance",
      "108",
      "ஆம்புலன்ஸ்",
      "ஆம்புலென்ஸ்",
      "ಆಂಬುಲೆನ್ಸ್",
      "ಆಂಬ್ಯುಲೆನ್ಸ್",
      "एम्बुलेंस",
      "ऐम्बुलेंस",
    ],
  ],
  [
    "emergency",
    [
      "emergency",
      "sos",
      "help me",
      "help",
      "அவசரம்",
      "அவசர",
      "உதவி",
      "ತುರ್ತು",
      "ಸಹಾಯ",
      "आपातकाल",
      "एसओएस",
      "मदद",
      "बचाओ",
      "बचावो",
    ],
  ],
  [
    "largeText",
    [
      "large text",
      "bigger text",
      "increase text",
      "big text",
      "பெரிய எழுத்து",
      "எழுத்து பெரிது",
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
      "அதிக தெளிவு",
      "கான்ட்ராஸ்ட்",
      "ಹೆಚ್ಚು ಸ್ಪಷ್ಟ",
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
      "scan now",
      "photo edu",
      "photo edunga",
      "புகைப்படம் எடு",
      "போட்டோ எடு",
      "இப்போது ஸ்கேன்",
      "फोटो लो",
      "फोटो लें",
      "फोटो खींचो",
      "अभी स्कैन",
      "ಫೋಟೋ ತೆಗೆ",
      "ಫೋಟೋ ತೆಗೆಯಿರಿ",
      "ಈಗ ಸ್ಕ್ಯಾನ್",
    ],
  ],
  ["back", ["go back", "back", "பின்", "திரும்ப", "ಹಿಂದೆ", "ಹಿಂತಿರುಗಿ", "पीछे", "वापस"]],
  ["home", ["home", "முகப்பு", "ಮುಖಪುಟ", "होम", "मुखपृष्ठ", "मुख्य पृष्ठ"]],
  [
    "reminders",
    [
      "reminder",
      "schedule",
      "நினைவூட்ட",
      "அட்டவணை",
      "ಜ್ಞಾಪನೆ",
      "ವೇಳಾಪಟ್ಟಿ",
      "ರಿಮೈಂಡರ್",
      "रिमाइंडर",
      "याद दिलाओ",
      "अनुसूची",
      "समय सारणी",
    ],
  ],
  [
    "scan",
    [
      "scan",
      "camera",
      "medicine",
      "tablet",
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
    "places",
    [
      "places to visit",
      "places",
      "tourist",
      "sightseeing",
      "சுற்றுலா",
      "பார்க்க வேண்டிய",
      "ಪ್ರವಾಸ",
      "ನೋಡಬೇಕಾದ",
      "पर्यटन",
      "घूमने",
    ],
  ],
  [
    "hospitals",
    [
      "hospital",
      "மருத்துவமனை",
      "ஆஸ்பத்திரி",
      "ಆಸ್ಪತ್ರೆ",
      "अस्पताल",
      "हॉस्पिटल",
      "हस्पताल",
      "आस्पताल",
    ],
  ],
  ["map", ["map", "வரைபடம்", "மேப்", "ನಕ್ಷೆ", "ಮ್ಯಾಪ್", "नक्शा", "नक्शे", "मैप", "मानचित्र"]],
  [
    "settings",
    [
      "settings",
      "caregiver",
      "family",
      "அமைப்பு",
      "குடும்ப",
      "ಸೆಟ್ಟಿಂಗ್",
      "ಕುಟುಂಬ",
      "सेटिंग",
      "सेटिंग्स",
      "देखभाल",
      "परिवार",
    ],
  ],
];

const MAX_COMMAND_WORDS = 4;

/**
 * Short utterances ("Open hospitals", "hospital open pannu", "अस्पताल खोलो")
 * are commands. Longer sentences are questions and go to the AI action router.
 */
export function matchCommand(utterance: string): VoiceCommand | null {
  const text = utterance
    .toLowerCase()
    .replace(/[.,!?।]/g, " ")
    .trim();
  if (!text) return null;
  if (text.split(/\s+/).length > MAX_COMMAND_WORDS) return null;
  for (const [command, words] of GROUPS) {
    if (words.some((w) => text.includes(w))) return command;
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
