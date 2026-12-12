import { isRecord } from "./json";
import type { Lang } from "./i18n";
import type { LatLng } from "./geo";

type Wing = "left" | "right" | "front" | "rear";
type Side = "left" | "right";

export type Hospital = LatLng & {
  id: string;
  short: string;
  name: string;
  area: string;
  phone: string; // ambulance / emergency
  aliases: string[];
  emergency247: boolean;
  ramp: boolean;
  groundPharmacy: boolean;
  gate: number;
  deskMeters: number;
  wing: Wing;
  bayMeters: number;
  pharmacySide: Side;
  counter: number;
};

// Phone numbers come from the owner's brief. Coordinates and floor details are
// approximate sample content to be confirmed with each hospital.
export const HOSPITALS: Hospital[] = [
  {
    id: "kmch",
    short: "KMCH",
    name: "KMCH (Kovai Medical Center & Hospital)",
    area: "Avinashi Rd",
    phone: "0422-4323999",
    aliases: ["kmch", "kovai medical"],
    lat: 11.0403,
    lng: 77.039,
    emergency247: true,
    ramp: true,
    groundPharmacy: true,
    gate: 1,
    deskMeters: 15,
    wing: "left",
    bayMeters: 20,
    pharmacySide: "right",
    counter: 2,
  },
  {
    id: "psg",
    short: "PSG",
    name: "PSG Hospitals",
    area: "Avinashi Rd, Peelamedu",
    phone: "0422-2570170",
    aliases: ["psg"],
    lat: 11.019,
    lng: 77.005,
    emergency247: true,
    ramp: true,
    groundPharmacy: true,
    gate: 2,
    deskMeters: 20,
    wing: "right",
    bayMeters: 15,
    pharmacySide: "left",
    counter: 1,
  },
  {
    id: "kg",
    short: "KG",
    name: "KG Hospital",
    area: "Arts College Rd, Gopalapuram",
    phone: "0422-4042121",
    aliases: ["kg hospital", "kg "],
    lat: 10.9985,
    lng: 76.9665,
    emergency247: true,
    ramp: true,
    groundPharmacy: true,
    gate: 1,
    deskMeters: 10,
    wing: "front",
    bayMeters: 10,
    pharmacySide: "right",
    counter: 1,
  },
  {
    id: "ganga",
    short: "Ganga",
    name: "Ganga Hospital",
    area: "Mettupalayam Rd",
    phone: "0422-2485000",
    aliases: ["ganga"],
    lat: 11.0225,
    lng: 76.948,
    emergency247: true,
    ramp: true,
    groundPharmacy: true,
    gate: 1,
    deskMeters: 12,
    wing: "left",
    bayMeters: 15,
    pharmacySide: "left",
    counter: 3,
  },
  {
    id: "ramakrishna",
    short: "Sri Ramakrishna",
    name: "Sri Ramakrishna Hospital",
    area: "Sarojini Naidu Rd, Siddhapudur",
    phone: "0422-4500000",
    aliases: ["ramakrishna"],
    lat: 11.0222,
    lng: 76.979,
    emergency247: true,
    ramp: true,
    groundPharmacy: false,
    gate: 2,
    deskMeters: 25,
    wing: "right",
    bayMeters: 25,
    pharmacySide: "right",
    counter: 2,
  },
  {
    id: "gknm",
    short: "GKNM",
    name: "GKNM Hospital",
    area: "Netaji Rd, Pappanaickenpalayam",
    phone: "0422-2245000",
    aliases: ["gknm", "kuppuswamy"],
    lat: 11.0115,
    lng: 76.9795,
    emergency247: true,
    ramp: true,
    groundPharmacy: true,
    gate: 1,
    deskMeters: 18,
    wing: "rear",
    bayMeters: 30,
    pharmacySide: "left",
    counter: 1,
  },
  {
    id: "cmch",
    short: "CMCH",
    name: "Coimbatore Medical College Hospital (CMCH)",
    area: "Trichy Rd",
    phone: "0422-2301393",
    aliases: ["cmch", "medical college", "government hospital"],
    lat: 10.996,
    lng: 76.97,
    emergency247: true,
    ramp: false,
    groundPharmacy: true,
    gate: 3,
    deskMeters: 30,
    wing: "front",
    bayMeters: 20,
    pharmacySide: "left",
    counter: 4,
  },
  {
    id: "royalcare",
    short: "Royal Care",
    name: "Royal Care Super Speciality Hospital",
    area: "L&T Rd, Neelambur",
    phone: "108",
    aliases: ["royal care", "royalcare"],
    lat: 11.061,
    lng: 77.085,
    emergency247: true,
    ramp: true,
    groundPharmacy: true,
    gate: 1,
    deskMeters: 15,
    wing: "left",
    bayMeters: 15,
    pharmacySide: "right",
    counter: 1,
  },
  {
    id: "gem",
    short: "GEM",
    name: "GEM Hospital",
    area: "Pankaja Mills Rd, Ramanathapuram",
    phone: "0422-2324105",
    aliases: ["gem hospital", "gem "],
    lat: 10.996,
    lng: 76.985,
    emergency247: true,
    ramp: true,
    groundPharmacy: false,
    gate: 1,
    deskMeters: 10,
    wing: "right",
    bayMeters: 20,
    pharmacySide: "left",
    counter: 2,
  },
  {
    id: "ng",
    short: "NG",
    name: "NG Hospital & Research Centre",
    area: "Trichy Rd, Singanallur",
    phone: "0422-2595963",
    aliases: ["ng hospital", "ng "],
    lat: 10.999,
    lng: 77.026,
    emergency247: true,
    ramp: false,
    groundPharmacy: true,
    gate: 1,
    deskMeters: 12,
    wing: "front",
    bayMeters: 10,
    pharmacySide: "right",
    counter: 1,
  },
];

export function findHospital(id: string): Hospital | undefined {
  return HOSPITALS.find((h) => h.id === id);
}

type Localized = [string, string, string, string];
const WING: Record<Wing, Localized> = {
  left: ["Left Wing", "இடது பக்கம்", "ಎಡ ಭಾಗ", "बायाँ भाग"],
  right: ["Right Wing", "வலது பக்கம்", "ಬಲ ಭಾಗ", "दायाँ भाग"],
  front: ["Front Wing", "முன் பக்கம்", "ಮುಂಭಾಗ", "सामने का भाग"],
  rear: ["Rear Wing", "பின் பக்கம்", "ಹಿಂಭಾಗ", "पिछला भाग"],
};
const SIDE: Record<Side, Localized> = {
  left: ["Left Side", "இடது பக்கம்", "ಎಡ ಬದಿ", "बाईं ओर"],
  right: ["Right Side", "வலது பக்கம்", "ಬಲ ಬದಿ", "दाईं ओर"],
};
const IDX: Record<Lang, 0 | 1 | 2 | 3> = { en: 0, ta: 1, kn: 2, hi: 3 };

export function entranceText(h: Hospital, lang: Lang): string {
  if (lang === "hi")
    return h.ramp
      ? `गेट ${h.gate}, भूतल — सहायता केंद्र तक बिना सीढ़ियों का व्हीलचेयर रैंप। रजिस्ट्रेशन ${h.deskMeters} मीटर अंदर है।`
      : `गेट ${h.gate}, भूतल — 2 छोटी सीढ़ियाँ हैं; व्हीलचेयर के लिए सुरक्षाकर्मी से कहें। रजिस्ट्रेशन ${h.deskMeters} मीटर अंदर है।`;
  if (lang === "ta")
    return h.ramp
      ? `வாயில் ${h.gate}, தரைத்தளம் — உதவி மையம் வரை படியில்லா சக்கர நாற்காலி சாய்வுப் பாதை. பதிவு மையம் ${h.deskMeters} மீ உள்ளே.`
      : `வாயில் ${h.gate}, தரைத்தளம் — 2 சிறிய படிகள் உள்ளன; சக்கர நாற்காலிக்கு காவலரிடம் கேளுங்கள். பதிவு மையம் ${h.deskMeters} மீ உள்ளே.`;
  if (lang === "kn")
    return h.ramp
      ? `ದ್ವಾರ ${h.gate}, ನೆಲಮಹಡಿ — ಸಹಾಯ ಕೇಂದ್ರದವರೆಗೆ ಮೆಟ್ಟಿಲಿಲ್ಲದ ವೀಲ್‌ಚೇರ್ ರ‍್ಯಾಂಪ್. ನೋಂದಣಿ ${h.deskMeters} ಮೀ ಒಳಗೆ.`
      : `ದ್ವಾರ ${h.gate}, ನೆಲಮಹಡಿ — 2 ಸಣ್ಣ ಮೆಟ್ಟಿಲುಗಳಿವೆ; ವೀಲ್‌ಚೇರ್‌ಗಾಗಿ ಭದ್ರತಾ ಸಿಬ್ಬಂದಿಯನ್ನು ಕೇಳಿ. ನೋಂದಣಿ ${h.deskMeters} ಮೀ ಒಳಗೆ.`;
  return h.ramp
    ? `Gate ${h.gate}, Ground Floor — step-free wheelchair ramp directly to the Help Desk. Registration is ${h.deskMeters} m inside.`
    : `Gate ${h.gate}, Ground Floor — 2 low steps; ask security for a wheelchair. Registration is ${h.deskMeters} m inside.`;
}

export function emergencyText(h: Hospital, lang: Lang): string {
  const wing = WING[h.wing][IDX[lang]];
  if (lang === "hi")
    return `भूतल ${wing}, एम्बुलेंस बे से ${h.bayMeters} मीटर — 24/7 आघात और हृदय चिकित्सा।`;
  if (lang === "ta")
    return `தரைத்தளம் ${wing}, ஆம்புலன்ஸ் நிறுத்தத்திலிருந்து ${h.bayMeters} மீ — 24/7 விபத்து & இதய சிகிச்சை.`;
  if (lang === "kn")
    return `ನೆಲಮಹಡಿ ${wing}, ಆಂಬುಲೆನ್ಸ್ ನಿಲ್ದಾಣದಿಂದ ${h.bayMeters} ಮೀ — 24/7 ಅಪಘಾತ ಮತ್ತು ಹೃದಯ ಚಿಕಿತ್ಸೆ.`;
  return `Ground Floor ${wing}, ${h.bayMeters} m from the Ambulance Bay — 24/7 Trauma & Cardiac.`;
}

export function pharmacyText(h: Hospital, lang: Lang): string {
  const side = SIDE[h.pharmacySide][IDX[lang]];
  if (lang === "hi")
    return h.groundPharmacy
      ? `भूतल मुख्य लॉबी, ${side}, काउंटर ${h.counter} — वरिष्ठ नागरिकों के लिए प्राथमिकता कतार। 24/7 खुला।`
      : `पहली मंज़िल, लिफ्ट के पास, काउंटर ${h.counter} — 24/7 खुला। लॉबी से लिफ्ट लें।`;
  if (lang === "ta")
    return h.groundPharmacy
      ? `தரைத்தள முதன்மை வரவேற்பறை, ${side}, கவுண்டர் ${h.counter} — மூத்தோருக்கு முன்னுரிமை வரிசை. 24/7 திறந்திருக்கும்.`
      : `முதல் தளம், லிஃப்ட் அருகில், கவுண்டர் ${h.counter} — 24/7 திறந்திருக்கும். வரவேற்பறையிலிருந்து லிஃப்டில் செல்லுங்கள்.`;
  if (lang === "kn")
    return h.groundPharmacy
      ? `ನೆಲಮಹಡಿ ಮುಖ್ಯ ಲಾಬಿ, ${side}, ಕೌಂಟರ್ ${h.counter} — ಹಿರಿಯರಿಗೆ ಆದ್ಯತೆಯ ಸಾಲು. 24/7 ತೆರೆದಿರುತ್ತದೆ.`
      : `ಮೊದಲ ಮಹಡಿ, ಲಿಫ್ಟ್ ಬಳಿ, ಕೌಂಟರ್ ${h.counter} — 24/7 ತೆರೆದಿರುತ್ತದೆ. ಲಾಬಿಯಿಂದ ಲಿಫ್ಟ್ ಬಳಸಿ.`;
  return h.groundPharmacy
    ? `Ground Floor Main Lobby, ${side}, Counter ${h.counter} — Senior Citizen Priority Queue. Open 24/7.`
    : `First Floor beside the lift, Counter ${h.counter} — open 24/7. Take the lift from the lobby.`;
}

export type Pharmacy = LatLng & { id: string; name: string; where: string; phone: string };

// Chain helpline numbers are sample content: replace with the real branch numbers.
const CHAIN_PHARMACIES: Pharmacy[] = [
  {
    id: "ph-apollo",
    name: "Apollo Pharmacy 24x7",
    where: "DB Road, RS Puram",
    phone: "1860-500-0101",
    lat: 11.0085,
    lng: 76.9495,
  },
  {
    id: "ph-medplus",
    name: "MedPlus 24x7",
    where: "Cross Cut Rd, Gandhipuram",
    phone: "040-67006700",
    lat: 11.0183,
    lng: 76.9665,
  },
];

export const PHARMACIES: Pharmacy[] = [
  ...HOSPITALS.map((h) => ({
    id: h.id,
    name:
      h.id === "kmch"
        ? "KMCH 24x7 Pharmacy"
        : h.id === "psg"
          ? "PSG Pharmacy"
          : `${h.short} Hospital Pharmacy`,
    where: `${h.area} — ${h.groundPharmacy ? "Ground Floor" : "First Floor"}, Counter ${h.counter}`,
    phone: h.phone,
    lat: h.lat,
    lng: h.lng,
  })),
  ...CHAIN_PHARMACIES,
];
export const CHAIN_PHARMACY_PINS = CHAIN_PHARMACIES;

export type Hotel = LatLng & {
  id: string;
  name: string;
  area: string;
  phone: string;
  groundRooms: boolean;
  lift: boolean;
};

// Sample hotel list: access details and phone numbers must be confirmed with each hotel.
export const HOTELS: Hotel[] = [
  {
    id: "ht-residency",
    name: "The Residency Towers",
    area: "Avinashi Rd",
    phone: "0422-2241414",
    groundRooms: false,
    lift: true,
    lat: 11.0055,
    lng: 76.9745,
  },
  {
    id: "ht-heritage",
    name: "Heritage Inn",
    area: "Sivasamy Rd, Ram Nagar",
    phone: "0422-2231451",
    groundRooms: true,
    lift: true,
    lat: 11.0125,
    lng: 76.9625,
  },
  {
    id: "ht-cag",
    name: "CAG Pride",
    area: "Gandhipuram",
    phone: "0422-4317777",
    groundRooms: true,
    lift: true,
    lat: 11.0178,
    lng: 76.969,
  },
  {
    id: "ht-annapoorna",
    name: "Sree Annapoorna Lodging",
    area: "RS Puram",
    phone: "0422-2547722",
    groundRooms: true,
    lift: false,
    lat: 11.0075,
    lng: 76.9505,
  },
  {
    id: "ht-vivanta",
    name: "Vivanta Coimbatore",
    area: "Race Course Rd",
    phone: "0422-6681000",
    groundRooms: false,
    lift: true,
    lat: 11.0015,
    lng: 76.9785,
  },
];

export type RiskZone = LatLng & { id: string; radius: number; name: Localized; note: Localized };

// Sample risk zones for the walk-alert demo.
export const RISK_ZONES: RiskZone[] = [
  {
    id: "rz-gandhipuram",
    lat: 11.0176,
    lng: 76.9674,
    radius: 220,
    name: [
      "Gandhipuram Bus Stand crossing",
      "காந்திபுரம் பேருந்து நிலைய சந்திப்பு",
      "ಗಾಂಧಿಪುರಂ ಬಸ್ ನಿಲ್ದಾಣ ಕ್ರಾಸಿಂಗ್",
      "गांधीपुरम बस स्टैंड क्रॉसिंग",
    ],
    note: [
      "Heavy traffic. Cross only with help.",
      "அதிக போக்குவரத்து. உதவியுடன் மட்டும் கடக்கவும்.",
      "ಹೆಚ್ಚು ವಾಹನ ಸಂಚಾರ. ಸಹಾಯದೊಂದಿಗೆ ಮಾತ್ರ ದಾಟಿ.",
      "भारी यातायात। केवल मदद के साथ सड़क पार करें।",
    ],
  },
  {
    id: "rz-townhall",
    lat: 10.9965,
    lng: 76.9615,
    radius: 250,
    name: [
      "Town Hall market streets",
      "டவுன் ஹால் சந்தை வீதிகள்",
      "ಟೌನ್ ಹಾಲ್ ಮಾರುಕಟ್ಟೆ ಬೀದಿಗಳು",
      "टाउन हॉल बाज़ार की गलियाँ",
    ],
    note: [
      "Very crowded. Hold your bag and walk slowly.",
      "மிகுந்த கூட்டம். பையைப் பிடித்து மெதுவாக நடக்கவும்.",
      "ತುಂಬಾ ಜನಸಂದಣಿ. ಚೀಲ ಹಿಡಿದು ನಿಧಾನವಾಗಿ ನಡೆಯಿರಿ.",
      "बहुत भीड़ है। अपना बैग पकड़ें और धीरे चलें।",
    ],
  },
  {
    id: "rz-ukkadam",
    lat: 10.9905,
    lng: 76.9605,
    radius: 280,
    name: [
      "Ukkadam flyover works",
      "உக்கடம் மேம்பால பணிகள்",
      "ಉಕ್ಕಡಂ ಫ್ಲೈಓವರ್ ಕಾಮಗಾರಿ",
      "उक्कडम फ्लाईओवर निर्माण",
    ],
    note: [
      "Uneven footpath. Watch your step.",
      "சீரற்ற நடைபாதை. கவனமாக அடியெடுக்கவும்.",
      "ಅಸಮ ಕಾಲುದಾರಿ. ಹೆಜ್ಜೆ ಎಚ್ಚರ.",
      "फुटपाथ असमान है। संभलकर चलें।",
    ],
  },
  {
    id: "rz-station",
    lat: 10.9975,
    lng: 76.9665,
    radius: 180,
    name: [
      "Railway Station road crossing",
      "ரயில் நிலைய சாலை சந்திப்பு",
      "ರೈಲು ನಿಲ್ದಾಣ ರಸ್ತೆ ಕ್ರಾಸಿಂಗ್",
      "रेलवे स्टेशन सड़क क्रॉसिंग",
    ],
    note: [
      "Fast vehicles. Use the subway crossing.",
      "வேகமான வாகனங்கள். சுரங்கப்பாதையைப் பயன்படுத்தவும்.",
      "ವೇಗದ ವಾಹನಗಳು. ಸಬ್‌ವೇ ಬಳಸಿ.",
      "तेज़ वाहन आते हैं। सबवे क्रॉसिंग का उपयोग करें।",
    ],
  },
];

export type SpotAlert = LatLng & { id: string; name: string; radius: number };

export function isSpotAlert(value: unknown): value is SpotAlert {
  return (
    isRecord(value) &&
    typeof value["id"] === "string" &&
    typeof value["name"] === "string" &&
    [value["lat"], value["lng"], value["radius"]].every(
      (n) => typeof n === "number" && Number.isFinite(n),
    )
  );
}
