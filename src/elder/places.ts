import { bestAliasMatch } from "./correction";
import type { LatLng } from "./geo";
import { tr, type Lang } from "./i18n";
import { placeDetails } from "./place-details";

export type LowLightRisk = "low" | "medium" | "high";
export type Eatery = { name: string; specialty: string; type: string };
export type VisitPlace = LatLng & {
  id: string;
  name: string;
  area: string;
  /** True when the map position is a nearby estimate, not the looked-up spot. */
  approximate: boolean;
  timings: string;
  quiet: string;
  travel: string;
  risks: string[];
  lowLight: LowLightRisk;
  food: Eatery[];
  /** Other ways the name is spoken or written, including Tamil, Hindi and Kannada script. */
  aliases: string[];
};

// Details come from the owner's list. Map positions were looked up by name on OpenStreetMap.
export const VISIT_PLACES: VisitPlace[] = [
  {
    id: "cbe_01",
    name: "Gass Forest Museum",
    area: "R.S. Puram, Coimbatore",
    lat: 11.0171,
    lng: 76.9459,
    approximate: false,
    timings: "9:00 AM - 1:00 PM & 2:00 PM - 5:00 PM (Closed Sat, Sun & Govt Holidays)",
    quiet: "Weekdays 10:00 AM - 12:00 PM",
    travel: "Central city near Cowley Brown Road; easy cab, auto, or city bus access.",
    risks: ["Indoor wooden stairs/steps", "Occasional school group rush"],
    lowLight: "low",
    food: [
      {
        name: "Sree Annapoorna Sree Gowrishankar",
        specialty: "Ghee Roast, Sambar Idli, Filter Coffee",
        type: "Pure Veg",
      },
      {
        name: "That's Y Food",
        specialty: "North Indian & Continental Family Dining",
        type: "Multi-Cuisine",
      },
      { name: "Bulls & Bears Bistro", specialty: "Specialty Coffee & Pasta", type: "Cafe" },
    ],
    aliases: [
      "gass",
      "forest museum",
      "காஸ்",
      "வன அருங்காட்சியகம்",
      "गैस फॉरेस्ट",
      "ಗ್ಯಾಸ್ ಫಾರೆಸ್ಟ್",
    ],
  },
  {
    id: "cbe_02",
    name: "TNAU Botanical Garden",
    area: "Marudhamalai Road, Coimbatore",
    lat: 11.0169,
    lng: 76.9319,
    approximate: false,
    timings: "8:00 AM - 11:15 AM & 2:00 PM - 4:30 PM (Closed Sundays)",
    quiet: "Weekdays 9:30 AM - 11:00 AM",
    travel: "Approx. 6-7 km from city center; reachable by bus, auto, car, or bike.",
    risks: ["Insect bites", "Slippery wet leaves after rain", "Sun exposure"],
    lowLight: "medium",
    food: [
      {
        name: "Hangouts (Saibaba Colony)",
        specialty: "Dinner Combos & Grills",
        type: "Multi-Cuisine",
      },
      {
        name: "Sree Annapoorna (R.S. Puram)",
        specialty: "South Indian Tiffin & Meals",
        type: "Pure Veg",
      },
      { name: "Arabian Knights", specialty: "Shawarma & Arabian Dishes", type: "Non-Veg" },
    ],
    aliases: ["tnau", "botanical garden", "botanical", "தாவரவியல்", "बॉटनिकल", "ಬೊಟಾನಿಕಲ್"],
  },
  {
    id: "cbe_03",
    name: "Kovai Kutralam Waterfalls",
    area: "Siruvani Foothills / Sadivayal",
    lat: 10.9373,
    lng: 76.6844,
    approximate: false,
    timings: "10:00 AM - 3:00 PM (Closed Mondays; weather-dependent)",
    quiet: "Weekday mornings 10:00 AM - 12:00 PM",
    travel: "Approx. 30-35 km west; forest approach road plus walking trail.",
    risks: ["Sudden water surge", "Slippery rocks", "Wildlife/leeches near forest"],
    lowLight: "high",
    food: [
      {
        name: "Sri Annamaya Restaurant (Siruvani Road)",
        specialty: "Mushroom Roast Dosa & Morning Tiffin",
        type: "Pure Veg",
      },
      {
        name: "Sadivayal Foothill Mess",
        specialty: "Simple South Indian Meals & Tea",
        type: "Local Eatery",
      },
    ],
    aliases: [
      "kovai kutralam",
      "kovai kutralam falls",
      "kutralam",
      "siruvani falls",
      "குற்றாலம்",
      "कुट्रालम",
      "ಕುಟ್ರಾಲಂ",
    ],
  },
  {
    id: "cbe_04",
    name: "Perur Pateeswarar Temple",
    area: "Perur, Coimbatore",
    lat: 10.9762,
    lng: 76.9153,
    approximate: false,
    timings: "6:00 AM - 1:00 PM & 4:00 PM - 9:00 PM",
    quiet: "Weekdays 9:00 AM - 11:00 AM",
    travel: "Approx. 7-8 km southwest of city; frequent buses, autos, and cabs.",
    risks: ["Festival/weekend crowd surge", "Uneven stone floors"],
    lowLight: "low",
    food: [
      {
        name: "Sri Annamaya Restaurant",
        specialty: "Onion Rava Roast & Veg Meals",
        type: "Pure Veg",
      },
      {
        name: "Sree Annapoorna (Town Hall)",
        specialty: "South Indian Tiffin & Filter Coffee",
        type: "Pure Veg",
      },
    ],
    aliases: [
      "perur",
      "pateeswarar",
      "patteeswarar",
      "பேரூர்",
      "பட்டீஸ்வரர்",
      "पेरूर",
      "ಪೇರೂರ್",
      "ಪೇರೂರು",
    ],
  },
  {
    id: "cbe_05",
    name: "Thoonakkadavu Dam",
    area: "Anamalai / Pollachi Belt",
    lat: 10.4342,
    lng: 76.7821,
    approximate: false,
    timings: "7:00 AM - 4:00 PM (Permit/Forest rules apply)",
    quiet: "Weekday early mornings 7:30 AM - 10:00 AM",
    travel: "Approx. 85-100+ km via Pollachi; forest/ghat drive and entry rules apply.",
    risks: ["Wild animals on ghat roads", "Deep reservoir water", "Low mobile signal"],
    lowLight: "high",
    food: [
      {
        name: "Topslip Forest Canteen",
        specialty: "Basic South Indian Meals & Snacks",
        type: "Canteen",
      },
      {
        name: "Hotel Gowrikrishna (Pollachi)",
        specialty: "Full South Indian Veg Meals",
        type: "Pure Veg",
      },
    ],
    aliases: [
      "thoonakkadavu",
      "thunakadavu",
      "thunakkadavu",
      "தூணக்கடவு",
      "तूनक्कडवु",
      "ತೂಣಕ್ಕಡವು",
    ],
  },
  {
    id: "cbe_06",
    name: "Kari Motor Speedway",
    area: "Chettipalayam / Neelambur Belt",
    lat: 10.8997,
    lng: 77.0536,
    approximate: false,
    timings: "9:00 AM - 5:30 PM (Event/session dependent)",
    quiet: "Non-event weekdays during scheduled sessions",
    travel: "Approx. 18-20 km from city; best by car or two-wheeler.",
    risks: ["Track vehicle hazards", "Heat in open areas", "Restricted zones"],
    lowLight: "medium",
    food: [
      {
        name: "Haribhavanam (Avinashi Road)",
        specialty: "Pallipalayam Chicken & Kongu Meals",
        type: "Non-Veg",
      },
      {
        name: "Hotel Junior Kuppanna",
        specialty: "Kongu Mutton Biryani & Nattu Kozhi",
        type: "Non-Veg",
      },
      {
        name: "Van Dough Cafe & Pizzeria",
        specialty: "Pichu Pota Kozhi Pizza & Coffee",
        type: "Cafe",
      },
    ],
    aliases: ["kari motor", "kari speedway", "speedway", "கரி மோட்டார்", "स्पीडवे", "ಸ್ಪೀಡ್‌ವೇ"],
  },
  {
    id: "cbe_07",
    name: "Aliyar Dam",
    area: "Near Pollachi",
    lat: 10.4827,
    lng: 76.9659,
    approximate: false,
    timings: "9:00 AM - 6:00 PM (Last entry 5:30 PM)",
    quiet: "Weekdays 9:00 AM - 11:30 AM",
    travel: "Approx. 65-70 km south; accessible by road via Pollachi.",
    risks: ["Deep water near edges", "Slippery embankments", "Midday heat"],
    lowLight: "high",
    food: [
      {
        name: "Aliyar Dam Roadside Stalls",
        specialty: "Fresh Dam Fish Fry & Snacks",
        type: "Street Food",
      },
      {
        name: "Pollachi Town Restaurants (~20 km)",
        specialty: "Veg & Non-Veg Family Meals",
        type: "Multi-Cuisine",
      },
    ],
    aliases: [
      "aliyar",
      "aliyar dam",
      "azhiyar",
      "ஆழியார்",
      "ஆழியாறு",
      "आलियार",
      "ಆಳಿಯಾರ್",
      "ಆಲಿಯಾರ್",
    ],
  },
  {
    id: "cbe_08",
    name: "Baralikadu Forest Belt",
    area: "Karamadai Range",
    lat: 11.255,
    lng: 76.795,
    approximate: true,
    timings: "8:30 AM - 4:00 PM (Advance booking/Forest Dept schedule)",
    quiet: "Early morning slots",
    travel: "Approx. 35-45 km north near Karamadai; forest range access.",
    risks: ["Wild elephants/fauna", "Stream currents", "Weak network signal"],
    lowLight: "high",
    food: [
      {
        name: "Baralikadu Eco-Tourism Kitchen",
        specialty: "Traditional Tribal/Local Lunch",
        type: "Package Meal",
      },
      {
        name: "Karamadai Highway Mess",
        specialty: "Parotta, Biryani & Tiffin",
        type: "Local Eatery",
      },
    ],
    aliases: ["baralikadu", "baralikkadu", "barlikadu", "பரளிக்காடு", "बरलीकाडु", "ಬರಳಿಕಾಡು"],
  },
  {
    id: "cbe_09",
    name: "Vydehi Falls",
    area: "Narasipuram Foothills",
    lat: 11.0166,
    lng: 76.7348,
    approximate: false,
    timings: "8:00 AM - 3:30 PM (Daytime only; restricted in heavy rain)",
    quiet: "Weekday mornings 8:30 AM - 11:00 AM",
    travel: "Approx. 25-30 km west; includes rocky forest trek.",
    risks: ["Slippery boulders", "Sudden flow changes", "Trail disorientation"],
    lowLight: "high",
    food: [
      {
        name: "Sri Annamaya Restaurant (Siruvani Road)",
        specialty: "South Indian Tiffin & Veg Meals",
        type: "Pure Veg",
      },
      {
        name: "Thondamuthur Local Mess",
        specialty: "Home-style Meals & Tea",
        type: "Local Eatery",
      },
    ],
    aliases: ["vydehi", "vaideki", "vaidehi", "வைதேகி", "वैदेही", "ವೈದೇಹಿ"],
  },
  {
    id: "cbe_10",
    name: "Ukkadam-Valankulam Lake",
    area: "Ukkadam, Coimbatore",
    lat: 10.9835,
    lng: 76.9554,
    approximate: false,
    timings: "6:00 AM - 9:00 PM",
    quiet: "Weekdays 6:30 AM - 8:30 AM",
    travel: "Near Ukkadam hub; easy bus, auto, cab, or bike access.",
    risks: ["Nearby road traffic", "Water edge caution", "Crowded evenings"],
    lowLight: "medium",
    food: [
      {
        name: "All Rise (Cafe Totaram)",
        specialty: "Cold Brew, Soufflés & Cafe Snacks",
        type: "Cafe",
      },
      {
        name: "Abitha Biriyani / HMR (Ukkadam)",
        specialty: "Kovai Chicken & Mutton Biryani",
        type: "Non-Veg",
      },
      {
        name: "Geetha Hotels (Town Hall)",
        specialty: "Ghee Podi Masala Dosa & Veg Meals",
        type: "Pure Veg",
      },
    ],
    aliases: [
      "valankulam",
      "ukkadam lake",
      "valankulam lake",
      "வாலாங்குளம்",
      "உக்கடம் ஏரி",
      "उक्कडम झील",
      "ಉಕ್ಕಡಂ ಕೆರೆ",
    ],
  },
];

/** A place named exactly or with a small speech-recognition error. */
export function findVisitPlace(utterance: string): VisitPlace | null {
  return (
    bestAliasMatch(
      utterance,
      VISIT_PLACES.map((place) => ({ value: place, aliases: [place.name, ...place.aliases] })),
    )?.value ?? null
  );
}

export function lowLightLabel(risk: LowLightRisk, lang: Lang): string {
  return tr(lang, risk === "high" ? "riskHigh" : risk === "medium" ? "riskMedium" : "riskLow");
}

/** Spoken summary used when no AI key is saved: timings, the quiet time, and what to be careful of. */
export function placeSummary(p: VisitPlace, lang: Lang): string {
  const d = placeDetails(p, lang);
  return `${p.name}, ${p.area}. ${tr(lang, "placeTimings")}: ${d.timings}. ${tr(lang, "placeQuiet")}: ${d.quiet}. ${tr(lang, "placeRisks")}: ${d.risks.join(", ")}. ${tr(lang, "placeLowLight")}: ${lowLightLabel(p.lowLight, lang)}.`;
}

/** Plain-English facts for the AI's instructions. */
export function placeFacts(): string {
  return VISIT_PLACES.map(
    (p) =>
      `- ${p.name}, ${p.area}. Open: ${p.timings}. Least crowded: ${p.quiet}. Getting there: ${p.travel} Risks: ${p.risks.join(", ")}. Risk after dark: ${p.lowLight}. ` +
      `Food nearby: ${p.food.map((f) => `${f.name} (${f.specialty}; ${f.type})`).join("; ")}.`,
  ).join("\n");
}
