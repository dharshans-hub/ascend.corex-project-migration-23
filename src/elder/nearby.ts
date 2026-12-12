// One Coimbatore list for "what is near me": places to visit, hotels, hospitals, pharmacies and
// restaurants, with distance sorting and a forgiving name matcher. No browser APIs here.

import { levenshtein, normalizeSpoken } from "./correction";
import { COIMBATORE, distanceMeters, type LatLng } from "./geo";

export type Category = "tourist" | "restaurant" | "hotel" | "hospital" | "pharmacy";
export type RiskTag =
  | "stairs"
  | "heat"
  | "slippery"
  | "crowd"
  | "traffic"
  | "forest"
  | "lift"
  | "queue"
  | "spice"
  | "standing"
  | "emergency";

export type NearbyPlace = LatLng & {
  id: string;
  category: Category;
  name: string;
  area: string;
  /** Elder notes and risks, spoken and shown in the active language. */
  tags: RiskTag[];
  wheelchair: boolean;
  /** Half names, mispronunciations and Tamil, Hindi and Kannada spellings. */
  aliases: string[];
  /** Id of the richer place-to-visit entry with translated safety details, when there is one. */
  guide?: string;
};

const place = (
  id: string,
  category: Category,
  name: string,
  lat: number,
  lng: number,
  area: string,
  tags: RiskTag[],
  wheelchair: boolean,
  aliases: string[],
  guide?: string,
): NearbyPlace => ({ id, category, name, lat, lng, area, tags, wheelchair, aliases, ...(guide ? { guide } : {}) });

// Positions and areas come from the owner's list. Risk notes and wheelchair access are sample
// content to confirm with each place.
export const NEARBY_PLACES: NearbyPlace[] = [
  place("t-isha", "tourist", "Isha Yoga Center", 10.976, 76.7351, "Velliangiri Foothills", ["heat", "crowd"], true, ["isha", "adiyogi", "adi yogi", "yash", "yasha", "eesha", "aisha", "issa", "ஈஷா", "இஷா", "ஆதியோகி", "ईशा", "आदियोगी", "ಈಶಾ", "ಆದಿಯೋಗಿ"], "guide_isha"),
  place("t-marudhamalai", "tourist", "Marudhamalai Temple", 11.0462, 76.852, "Marudhamalai", ["stairs", "crowd"], false, ["marud", "marudamalai", "maruthamalai", "marudamala", "maruda", "மருதமலை", "मरुदमलै", "मरुधमलाई", "ಮರುಧಮಲೈ"], "guide_marudhamalai"),
  place("t-voc", "tourist", "VOC Park", 11.0056, 76.9685, "Gopalapuram", ["crowd", "traffic"], true, ["voc", "v o c", "vo see", "விஓசி", "வோசி", "वीओसी", "ವಿಒಸಿ"], "guide_voc"),
  place("t-racecourse", "tourist", "Race Course Walking Track", 11.0018, 76.9765, "Race Course", ["heat", "traffic"], true, ["race course", "racecourse", "ரேஸ் கோர்ஸ்", "रेस कोर्स", "ರೇಸ್ ಕೋರ್ಸ್"], "guide_racecourse"),
  place("t-perur", "tourist", "Perur Pateeswarar Temple", 10.9756, 76.9154, "Perur", ["crowd", "standing"], true, ["perur", "perur temple", "patteeswarar", "பேரூர்", "पेरूर", "ಪೇರೂರು"], "cbe_04"),
  place("t-siruvani", "tourist", "Siruvani Waterfalls", 10.941, 76.687, "Siruvani", ["slippery", "forest"], false, ["siruvani", "sirvani", "சிறுவாணி", "सिरुवानी", "ಸಿರುವಾಣಿ"], "guide_siruvani"),
  place("t-kutralam", "tourist", "Kovai Kutralam", 10.9403, 76.6881, "Siruvani Rd", ["slippery", "forest", "stairs"], false, ["kovai kutralam", "kutralam", "kutraalam", "courtallam", "குற்றாலம்", "कुट्रालम", "ಕುಟ್ರಾಲಂ"], "cbe_03"),
  place("t-gedee", "tourist", "Gedee Car Museum", 11.0079, 76.9781, "Avinashi Rd", ["standing", "traffic"], true, ["gedee", "g d", "gd museum", "car museum", "ஜீடி", "जीडी", "ಜಿಡಿ"], "guide_gedee"),
  place("t-brookefields", "tourist", "Brookefields Mall", 11.0086, 76.9597, "RS Puram", ["crowd", "lift"], true, ["brookefields", "brookfield", "brooks", "புரூக்ஃபீல்ட்ஸ்", "ब्रूकफील्ड्स", "ಬ್ರೂಕ್‌ಫೀಲ್ಡ್ಸ್"], "guide_brookefields"),
  place("t-tnau", "tourist", "TNAU Botanical Garden", 11.0123, 76.9355, "Lawley Rd", ["heat", "slippery"], true, ["tnau", "botanical garden", "தாவரவியல் பூங்கா", "बॉटनिकल गार्डन", "ಬೊಟಾನಿಕಲ್ ಗಾರ್ಡನ್"], "cbe_02"),

  place("r-annapoorna", "restaurant", "Annapoorna Gowrishankar", 11.0091, 76.9515, "RS Puram", ["crowd", "spice"], true, ["annap", "annapoorna", "annapurna", "அன்னபூர்ணா", "अन्नपूर्णा", "ಅನ್ನಪೂರ್ಣ"]),
  place("r-anandhaas", "restaurant", "Shree Anandhaas", 11.0175, 76.9674, "Gandhipuram", ["crowd", "spice"], true, ["anandhaas", "anandas", "anandhas", "ஆனந்தாஸ்", "आनंदास", "ಆನಂದಾಸ್"]),
  place("r-haribhavanam", "restaurant", "Haribhavanam", 11.0218, 77.0021, "Peelamedu", ["crowd", "spice"], true, ["hari bhavanam", "haribhavan", "hari bhavan", "ஹரிபவனம்", "हरिभवनम", "ಹರಿಭವನಂ"]),
  place("r-kuppanna", "restaurant", "Junior Kuppanna", 11.0124, 76.9625, "Ram Nagar", ["crowd", "spice"], true, ["kuppanna", "kuppana", "குப்பண்ணா", "कुप्पन्ना", "ಕುಪ್ಪಣ್ಣ"]),
  place("r-a2b", "restaurant", "Adyar Ananda Bhavan A2B", 11.0255, 77.0128, "Avinashi Rd", ["crowd", "spice"], true, ["a2b", "a 2 b", "adyar ananda bhavan", "ananda bhavan", "ஏ2பி", "ஆனந்த பவன்", "ए2बी", "ಎ2ಬಿ"]),
  place("r-saravana", "restaurant", "Saravana Bhavan", 11.016, 76.9658, "Cross Cut Rd", ["crowd", "spice"], true, ["saravana", "sarvana", "saravana bhavan", "சரவண பவன்", "सरवणा भवन", "ಸರವಣ ಭವನ"]),

  place("h-residency", "hotel", "The Residency Towers", 11.011, 76.9822, "Avinashi Rd", ["lift", "traffic"], true, ["resid", "residency", "ரெசிடென்சி", "रेजिडेंसी", "ರೆಸಿಡೆನ್ಸಿ"]),
  place("h-vivanta", "hotel", "Vivanta Coimbatore", 11.0005, 76.9736, "Race Course", ["lift"], true, ["vivan", "vivanta", "விவாண்டா", "विवांता", "ವಿವಾಂತ"]),
  place("h-zone", "hotel", "Zone by The Park", 11.0156, 76.9854, "Avinashi Rd", ["lift", "traffic"], true, ["zone by the park", "zone hotel"]),
  place("h-kiscol", "hotel", "Hotel Kiscol Grands", 11.0128, 76.9612, "Ram Nagar", ["lift", "crowd"], true, ["kisc", "kiscol", "kiskol", "கிஸ்கால்", "किस्कोल", "ಕಿಸ್ಕಾಲ್"]),
  place("h-cag", "hotel", "Hotel CAG Pride", 11.0195, 76.9721, "New Siddhapudur", ["lift", "traffic"], true, ["cag", "c a g", "cag pride", "சிஏஜி", "सीएजी", "ಸಿಎಜಿ"]),
  place("h-gokulam", "hotel", "Gokulam Park", 11.0558, 77.0581, "Chinniyampalayam", ["lift"], true, ["gokulam", "gokul", "கோகுலம்", "गोकुलम", "ಗೋಕುಲಂ"]),
  place("h-fairfield", "hotel", "Fairfield by Marriott", 11.0315, 77.0372, "Airport Rd", ["lift"], true, ["fairfield", "marriott", "ஃபேர்ஃபீல்ட்", "फेयरफील्ड", "ಫೇರ್‌ಫೀಲ್ಡ್"]),
  place("h-meridien", "hotel", "Le Meridien", 11.0695, 77.0928, "Neelambur", ["lift", "traffic"], true, ["meridien", "meridian", "le meridien", "மெரிடியன்", "मेरिडियन", "ಮೆರಿಡಿಯನ್"]),
  place("h-annapoorna", "hotel", "Sree Annapoorna Lodging", 11.0089, 76.9518, "RS Puram", ["stairs", "crowd"], false, ["annapoorna lodging", "annapoorna lodge", "annapurna lodge"]),

  place("hs-ganga", "hospital", "Ganga Hospital", 11.0282, 76.9502, "Saibaba Colony", ["emergency", "lift"], true, ["gang", "ganga", "கங்கா", "गंगा", "ಗಂಗಾ"]),
  place("hs-psg", "hospital", "PSG Hospitals", 11.0183, 77.0076, "Peelamedu", ["emergency", "lift"], true, ["psg", "p s g", "பிஎஸ்ஜி", "पीएसजी", "ಪಿಎಸ್‌ಜಿ"]),
  place("hs-kmch", "hospital", "KMCH", 11.041, 77.0405, "Avinashi Rd", ["emergency", "lift"], true, ["kmch", "k m c h", "kovai medical", "கேஎம்சிஎச்", "केएमसीएच", "ಕೆಎಂಸಿಎಚ್"]),
  place("hs-kg", "hospital", "KG Hospital", 10.9998, 76.9708, "Arts College Rd", ["emergency", "lift"], true, ["kg hospital", "k g hospital", "கேஜி", "केजी", "ಕೆಜಿ"]),
  place("hs-ramakrishna", "hospital", "Sri Ramakrishna Hospital", 11.0226, 76.9782, "Siddhapudur", ["emergency", "lift"], true, ["ramakrishna", "ramakrishnan", "ராமகிருஷ்ணா", "रामकृष्ण", "ರಾಮಕೃಷ್ಣ"]),
  place("hs-royalcare", "hospital", "Royal Care Hospital", 11.0645, 77.0882, "Neelambur", ["emergency", "lift"], true, ["royal care", "royalcare", "ராயல் கேர்", "रॉयल केयर", "ರಾಯಲ್ ಕೇರ್"]),
  place("hs-gem", "hospital", "GEM Hospital", 11.0012, 76.9936, "Ramanathapuram", ["emergency", "lift"], true, ["gem hospital", "gem", "ஜெம்", "जेम", "ಜೆಮ್"]),
  place("hs-aravind", "hospital", "Aravind Eye Hospital", 11.0398, 77.0361, "Avinashi Rd", ["queue", "lift"], true, ["aravind", "arvind", "eye hospital", "அரவிந்த்", "अरविंद", "ಅರವಿಂದ್"]),
  place("hs-cmch", "hospital", "CMCH", 10.9965, 76.9699, "Trichy Rd", ["emergency", "queue", "crowd"], true, ["cmch", "c m c h", "government hospital", "medical college hospital", "சிஎம்சிஎச்", "அரசு மருத்துவமனை", "सरकारी अस्पताल", "ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ"]),

  place("ph-apollo", "pharmacy", "Apollo Pharmacy", 11.0072, 76.9554, "RS Puram", ["queue"], true, ["apol", "apollo", "அப்போலோ", "अपोलो", "ಅಪೋಲೋ"]),
  place("ph-medplus", "pharmacy", "MedPlus Pharmacy", 11.0185, 76.9688, "Gandhipuram", ["queue", "traffic"], true, ["medplus", "med plus", "மெட்பிளஸ்", "मेडप्लस", "ಮೆಡ್‌ಪ್ಲಸ್"]),
  place("ph-thulasi", "pharmacy", "Thulasi Pharmacy", 11.0045, 76.9742, "Race Course", ["queue"], true, ["thulasi", "tulasi", "tulsi", "துளசி", "तुलसी", "ತುಳಸಿ"]),
  place("ph-wellness", "pharmacy", "Wellness Forever", 11.0241, 76.9985, "Peelamedu", ["queue"], true, ["wellness", "wellness forever", "வெல்னஸ்", "वेलनेस", "ವೆಲ್‌ನೆಸ್"]),
  place("ph-janaushadhi", "pharmacy", "Jan Aushadhi Kendra", 10.9981, 76.969, "Town Hall", ["queue", "crowd"], true, ["jan aushadhi", "janaushadhi", "jan aushadi", "generic medicine", "ஜன் ஔஷதி", "जन औषधि", "ಜನ ಔಷಧಿ"]),
];

export function nearbyById(id: string): NearbyPlace | null {
  return NEARBY_PLACES.find((p) => p.id === id) ?? null;
}

/** Straight-line distance in km between the user and a place (haversine). */
export function getDistanceKm(userLat: number, userLng: number, itemLat: number, itemLng: number): number {
  return distanceMeters({ lat: userLat, lng: userLng }, { lat: itemLat, lng: itemLng }) / 1000;
}

export type NearbyHit = { place: NearbyPlace; km: number };
export type NearbyResult = { category: Category; hits: NearbyHit[]; fromCentre: boolean };

/** Every place of the category measured from the live position (city centre without GPS), nearest first. */
export function nearestIn(category: Category, pos: LatLng | null, count = 4): NearbyResult {
  const from = pos ?? COIMBATORE;
  const hits = NEARBY_PLACES.filter((p) => p.category === category)
    .map((p) => ({ place: p, km: getDistanceKm(from.lat, from.lng, p.lat, p.lng) }))
    .toSorted((a, b) => a.km - b.km)
    .slice(0, count);
  return { category, hits, fromCentre: pos === null };
}

const isLatin = (s: string) => /^[\x20-\x7e]+$/.test(s);

/** Latin phrases must stand alone as words; Indian-script phrases may carry a suffix. */
function hasPhrase(text: string, phrase: string): boolean {
  return isLatin(phrase) ? ` ${text} `.includes(` ${phrase} `) : text.includes(phrase);
}

// Checked in this order: "medical shop" is a pharmacy, and food words win over "hotel".
const CATEGORY_WORDS: [Category, string[]][] = [
  ["pharmacy", ["pharmacy", "pharmacies", "medical shop", "medical store", "medicine shop", "chemist", "marundhu kadai", "marundhu", "dawai", "dawa", "aushadhi", "மருந்து கடை", "மருந்தகம்", "மருந்து", "மெடிக்கல்", "दवा", "दवाई", "फार्मेसी", "मेडिकल", "ಔಷಧಿ", "ಔಷಧ", "ಮೆಡಿಕಲ್"]],
  ["hospital", ["hospital", "hospitals", "clinic", "aaspathiri", "aspathiri", "aspatal", "aaspathre", "aspatre", "மருத்துவமனை", "ஆஸ்பத்திரி", "अस्पताल", "हॉस्पिटल", "ಆಸ್ಪತ್ರೆ"]],
  ["restaurant", ["restaurant", "restaurants", "food", "eat", "lunch", "dinner", "breakfast", "tiffin", "meals", "sapadu", "saapadu", "sappadu", "khana", "oota", "உணவகம்", "சாப்பாடு", "உணவு", "சாப்பிட", "रेस्टोरेंट", "खाना", "भोजन", "ಊಟ", "ರೆಸ್ಟೋರೆಂಟ್"]],
  ["hotel", ["hotel", "hotels", "stay", "room", "rooms", "lodge", "lodging", "thanga", "விடுதி", "ஹோட்டல்", "தங்க", "होटल", "ठहरने", "रुकने", "ಹೋಟೆಲ್", "ವಸತಿ"]],
  ["tourist", ["tourist", "tourist spot", "tourist spots", "sightseeing", "place to visit", "places to visit", "visit", "park", "temple", "kovil", "koil", "mandir", "ghumne", "devasthana", "சுற்றுலா", "பார்க்க", "கோவில்", "கோயில்", "பூங்கா", "पर्यटन", "घूमने", "मंदिर", "ಪ್ರವಾಸ", "ನೋಡಲು", "ದೇವಸ್ಥಾನ"]],
];
const NEAR_WORDS = ["near", "nearby", "nearest", "closest", "close", "close by", "around", "pakkathula", "pakkathil", "pakkam", "arugil", "kitta", "paas", "nazdeek", "najdik", "kareeb", "hatthira", "hattira", "sameepa", "where", "enga", "enge", "kahan", "kaha", "elli", "any", "suggest", "அருகில்", "அருகிலுள்ள", "பக்கத்தில்", "பக்கத்துல", "பக்கம்", "எங்க", "எங்கே", "पास", "नज़दीक", "नजदीक", "करीब", "कहाँ", "कहां", "ಹತ್ತಿರ", "ಸಮೀಪ", "ಎಲ್ಲಿ"];
// These ask for a road route, which the map screen answers.
const ROUTE_WORDS = ["route", "directions", "direction", "navigate", "take me", "vazhi", "rasta", "raasta", "daari", "dhaari", "வழி", "रास्ता", "ದಾರಿ"];

function categoryIn(text: string): Category | null {
  return CATEGORY_WORDS.find(([, words]) => words.some((w) => hasPhrase(text, w)))?.[0] ?? null;
}

/** "nearby hotels", "pakkathula hotel enga irukku", "पास में अस्पताल" and similar, in any of the four languages. */
export function nearbyIntent(utterance: string): Category | null {
  const text = normalizeSpoken(utterance);
  if (ROUTE_WORDS.some((w) => hasPhrase(text, w))) return null;
  if (!NEAR_WORDS.some((w) => hasPhrase(text, w))) return null;
  return categoryIn(text);
}

// Words that say what kind of place it is, not which one.
const GENERIC = new Set(["the", "sri", "sree", "shree", "hotel", "hospital", "hospitals", "temple", "park", "mall", "pharmacy", "center", "museum", "walking", "track", "garden", "lodging", "grands", "kendra", "forever", "coimbatore", "junior", "waterfalls", "yoga", "race", "course", "care", "royal", "bhavan", "ananda", "towers", "pride", "zone", "kovai", "medical", "medicine", "college", "government", "generic", "lodge", "plus"]);
// Everyday words that happen to start a place name ("sir" is not Siruvani, "kis hotel" is not Kiscol).
const NOT_A_NAME = new Set(["the", "and", "for", "per", "peru", "well", "sir", "fair", "kis", "meri", "anna", "can", "you", "how", "gan", "mar", "res"]);

const NAME_WORDS = new Map(
  NEARBY_PLACES.map((p) => [
    p.id,
    [p.name, ...p.aliases]
      .flatMap((alias) => normalizeSpoken(alias).split(" "))
      .filter((w) => isLatin(w) && w.length >= 4 && !GENERIC.has(w)),
  ]),
);

function wordScore(token: string, word: string): number {
  if (token === word) return 1;
  if (token.length >= 3 && word.length > token.length && word.startsWith(token)) return 0.9 + token.length / 1000;
  const allowed = word.length >= 7 ? 2 : word.length >= 5 ? 1 : 0;
  // Speech slips keep the first sound: "illness" is not Wellness.
  if (!allowed || token.length < 4 || token[0] !== word[0]) return 0;
  const distance = levenshtein(token, word);
  return distance <= allowed ? 0.8 - distance / 100 : 0;
}

/**
 * The place a sentence means, from a full name, a half word of 3+ letters ("marud", "resid"),
 * a small spelling slip (up to 2 letters on long names) or a known mispronunciation ("yasha").
 */
export function resolvePlace(utterance: string): NearbyPlace | null {
  const text = normalizeSpoken(utterance);
  if (!text) return null;
  const tokens = text.split(" ").filter((t) => isLatin(t) && !NOT_A_NAME.has(t) && !GENERIC.has(t));
  const wanted = categoryIn(text);
  let best: NearbyPlace | null = null;
  let bestScore = 0;
  for (const p of NEARBY_PLACES) {
    let score = 0;
    for (const alias of [p.name, ...p.aliases]) {
      const phrase = normalizeSpoken(alias);
      if (phrase && hasPhrase(text, phrase)) score = Math.max(score, 1 + phrase.length / 1000);
    }
    if (score === 0) {
      for (const word of NAME_WORDS.get(p.id) ?? [])
        for (const token of tokens) score = Math.max(score, wordScore(token, word));
    }
    if (score === 0) continue;
    if (wanted === p.category) score += 0.05;
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return bestScore >= 0.75 ? best : null;
}

/** Compact, nearest-first facts for the AI, so it never invents a distance. */
export function matchesPrompt(result: NearbyResult): string {
  return result.hits
    .map((h, i) => `${i + 1}) ${h.place.name}, ${h.place.area} — ${h.km.toFixed(1)} km, wheelchair access: ${h.place.wheelchair ? "yes" : "limited"}`)
    .join("\n");
}

export function nearbyFacts(): string {
  return NEARBY_PLACES.map((p) => `- [${p.category}] ${p.name}, ${p.area} (${p.lat}, ${p.lng})`).join("\n");
}
