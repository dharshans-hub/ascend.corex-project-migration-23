// What the voice assistant can work out on the device, before or without the AI.

import type { ConversationMemory, LastContext } from "./conversation";
import { isUrgent, localAnswer } from "./gemini";
import type { LatLng } from "./geo";
import { guidanceForNearby, guidanceForText, localFollowUp, touristPlaceById } from "./guidance";
import { tr, type Lang, type StrKey } from "./i18n";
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
  // A health emergency always gets the calm 108 answer, never a list of places.
  if (isUrgent(text)) return { nearby: null, context: null, reply: localAnswer(text, lang, pos), matches: "" };

  const category = nearbyIntent(text);
  if (category) {
    const nearby = nearestIn(category, pos);
    const first = nearby.hits[0];
    return {
      nearby,
      context: first ? guidanceForNearby(first.place, pos, lang) : null,
      reply: nearbyReply(nearby, lang),
      matches: `GPS-SORTED ${category.toUpperCase()} MATCHES (nearest first):\n${matchesPrompt(nearby)}`,
    };
  }

  const context = guidanceForText(text, pos, lang);
  if (!context) {
    return { nearby: null, context: null, reply: localFollowUp(text, memory, lang) ?? localAnswer(text, lang, pos), matches: "" };
  }
  const item = resolvePlace(text);
  const guide = touristPlaceById(item?.guide ?? context.placeId);
  const line = fill(tr(lang, "nearPlaceSpoken"), { name: context.placeName, area: context.area, km: context.distanceKm.toFixed(1) });
  return {
    nearby: null,
    context,
    reply: guide ? `${line} ${visitTip(guide, lang)}` : line,
    matches: `MATCHED PLACE: ${context.placeName}, ${context.area} — ${context.distanceKm.toFixed(1)} km away`,
  };
}
