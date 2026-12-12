// What the voice assistant can work out on the device, before or without the AI.

import type { ConversationMemory, LastContext } from "./conversation";
import { isUrgent, localAnswer } from "./gemini";
import type { LatLng } from "./geo";
import { guidanceForNearby, guidanceForText, localFollowUp, touristPlaceById } from "./guidance";
import { tr, type Lang, type StrKey } from "./i18n";
import { detectLocalLanguage } from "./language";
import { matchesPrompt, nearbyIntent, nearestIn, resolvePlace, type Category, type NearbyResult } from "./nearby";
import { placeDetails } from "./place-details";
import { fill } from "./sos";
import type { TouristPlace } from "./tourist-places";

export const CATEGORY_LABEL: Record<Category, StrKey> = {
  tourist: "catTourist",
  restaurant: "catRestaurant",
  hotel: "catHotel",
  hospital: "catHospital",
  pharmacy: "catPharmacy",
};

export type LocalPlan = {
  /** Nearest-first list when the user asked what is near them. */
  nearby: NearbyResult | null;
  /** Fares and safety for the named place, or for the nearest one. */
  context: LastContext | null;
  /** A natural answer in the active language that needs no AI. */
  reply: string;
  /** Facts for the AI so its answer uses the same places and distances. */
  matches: string;
};

const LANG_LABEL: Record<Lang, string> = {
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
  kn: "Kannada",
};

// Cities outside Coimbatore so "hotels in Ooty" or "hospitals in Chennai" do not return local Coimbatore hits.
const OTHER_CITIES = [
  "ooty", "udhagamandalam", "coonoor", "kodaikanal", "munnar", "valparai", "yercaud",
  "chennai", "madurai", "trichy", "tiruchirappalli", "salem", "erode", "karur", "dindigul",
  "tiruppur", "tirupur", "vellore", "thanjavur", "tanjore", "kanyakumari", "rameswaram",
  "tuticorin", "thoothukudi", "tirunelveli", "hosur", "kanchipuram", "pondicherry", "puducherry",
  "bangalore", "bengaluru", "mysore", "mysuru", "mangalore", "mangaluru", "hubli", "coorg", "kodagu",
  "kochi", "cochin", "trivandrum", "thiruvananthapuram", "calicut", "kozhikode", "thrissur", "palakkad", "kerala",
  "hyderabad", "tirupati", "vijayawada", "visakhapatnam", "mumbai", "pune", "delhi", "new delhi",
  "kolkata", "jaipur", "agra", "goa", "varanasi", "ahmedabad",
  "ஊட்டி", "சென்னை", "மதுரை", "திருச்சி", "சேலம்", "ஈரோடு", "கரூர்", "திண்டுக்கல்",
  "திருப்பூர்", "கொடைக்கானல்", "பெங்களூர்", "மைசூர்", "கொச்சி", "கேரளா", "திருப்பதி", "டெல்லி", "மும்பை",
  "चेन्नई", "मदुरै", "बेंगलुरु", "बैंगलोर", "मैसूर", "कोच्चि", "केरल", "हैदराबाद", "दिल्ली", "मुंबई", "ऊटी",
  "ಚೆನ್ನೈ", "ಬೆಂಗಳೂರು", "ಮೈಸೂರು", "ಮಂಗಳೂರು", "ಊಟಿ", "ಕೇರಳ", "ಹೈದರಾಬಾದ್", "ದೆಹಲಿ",
];

const NEAR_ME_CUES = [
  "near me", "nearby", "nearest", "closest", "around me", "around here", "near here",
  "pakkathula", "pakkam", "en pakkam", "inga pakkathula",
  "பக்கத்துல", "பக்கத்தில்", "அருகில்",
  "mere paas", "paas mein", "aaspas", "पास", "नजदीक",
  "nanna hatthira", "hatthira", "hattira", "ಹತ್ತಿರ",
];

const isLatin = (s: string) => /^[\x20-\x7e]+$/.test(s);

function hasAnyPhrase(normalized: string, phrases: string[]): boolean {
  const padded = ` ${normalized} `;
  return phrases.some((p) => (isLatin(p) ? padded.includes(` ${p} `) : normalized.includes(p)));
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,!?।|"'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function nearbyReply(result: NearbyResult, lang: Lang): string {
  const [first, ...rest] = result.hits;
  if (!first) return "";
  const lead = fill(tr(lang, "nearSpoken"), {
    cat: tr(lang, CATEGORY_LABEL[result.category]),
    name: first.place.name,
    area: first.place.area,
    km: first.km.toFixed(1),
  });
  if (!rest.length) return lead;
  const others = rest.map((h) => `${h.place.name}, ${h.km.toFixed(1)} ${tr(lang, "kmUnit")}`).join("; ");
  return `${lead} ${fill(tr(lang, "nearOthers"), { list: others })}`;
}

function visitTip(place: TouristPlace, lang: Lang): string {
  const d = placeDetails(place, lang);
  return `${tr(lang, "placeTimings")}: ${d.timings}. ${tr(lang, "placeQuiet")}: ${d.quiet}.`;
}

export function planLocal(text: string, lang: Lang, pos: LatLng | null, memory: ConversationMemory): LocalPlan {
  // Always answer in the exact language the user spoke in this turn.
  const replyLang: Lang = detectLocalLanguage(text) ?? lang;

  // A health emergency always gets the calm 108 answer, never a list of places.
  if (isUrgent(text)) return { nearby: null, context: null, reply: localAnswer(text, replyLang, pos), matches: "" };

  const normalized = normalizeText(text);
  const asksOtherCity = hasAnyPhrase(normalized, OTHER_CITIES) && !hasAnyPhrase(normalized, NEAR_ME_CUES);

  const category = asksOtherCity ? null : nearbyIntent(text);
  if (category) {
    const nearby = nearestIn(category, pos);
    const first = nearby.hits[0];
    return {
      nearby,
      context: first ? guidanceForNearby(first.place, pos, replyLang) : null,
      reply: nearbyReply(nearby, replyLang),
      matches: `REPLY LANGUAGE: ${LANG_LABEL[replyLang]}.\nGPS-SORTED ${category.toUpperCase()} MATCHES (nearest first):\n${matchesPrompt(nearby)}`,
    };
  }

  const context = asksOtherCity ? null : guidanceForText(text, pos, replyLang);
  if (!context) {
    const followUp = localFollowUp(text, memory, replyLang);
    if (followUp) {
      return {
        nearby: null,
        context: null,
        reply: followUp,
        matches: `REPLY LANGUAGE: ${LANG_LABEL[replyLang]}.`,
      };
    }
    return {
      nearby: null,
      context: null,
      reply: localAnswer(text, replyLang, pos),
      matches: [
        `REPLY LANGUAGE: ${LANG_LABEL[replyLang]} (reply strictly in this language).`,
        "OPEN LOCATION / GENERAL QUERY: This place or topic is not in the saved Coimbatore local list.",
        "State clearly where the place actually is located (city/district/state), key elder-friendly details, and how to reach it if asked.",
        "NEVER say 'this is not in Coimbatore' or refuse to answer because it is outside Coimbatore.",
      ].join("\n"),
    };
  }

  const item = resolvePlace(text);
  const guide = touristPlaceById(item?.guide ?? context.placeId);
  const line = fill(tr(replyLang, "nearPlaceSpoken"), {
    name: context.placeName,
    area: context.area,
    km: context.distanceKm.toFixed(1),
  });
  return {
    nearby: null,
    context,
    reply: guide ? `${line} ${visitTip(guide, replyLang)}` : line,
    matches: `REPLY LANGUAGE: ${LANG_LABEL[replyLang]}.\nMATCHED PLACE: ${context.placeName}, ${context.area} — ${context.distanceKm.toFixed(1)} km away`,
  };
}
