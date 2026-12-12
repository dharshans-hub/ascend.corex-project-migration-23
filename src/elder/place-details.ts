import { PLACE_DETAILS_HI } from "./place-details-hi";
import { PLACE_DETAILS_KN } from "./place-details-kn";
import { PLACE_DETAILS_TA } from "./place-details-ta";
import type { VisitPlace } from "./places";
import type { Lang } from "./i18n";

/** One eatery's translated wording: what it is known for and what kind of place it is. */
export type LocalFood = { specialty: string; type: string };

/** A place's details as written for one language. */
export type PlaceDetails = {
  timings: string;
  quiet: string;
  travel: string;
  risks: string[];
  food: LocalFood[];
};

/** Details ready to show: the eatery's own name plus the translated wording. */
export type LocalizedPlace = Omit<PlaceDetails, "food"> & {
  food: { name: string; specialty: string; type: string }[];
};

const TABLES: Record<Exclude<Lang, "en">, Record<string, PlaceDetails>> = {
  ta: PLACE_DETAILS_TA,
  hi: PLACE_DETAILS_HI,
  kn: PLACE_DETAILS_KN,
};

/**
 * A place's details in the asked language. Anything missing falls back to the
 * owner's English wording, so a half-translated place still reads correctly.
 */
export function placeDetails(p: VisitPlace, lang: Lang): LocalizedPlace {
  const english: PlaceDetails = {
    timings: p.timings,
    quiet: p.quiet,
    travel: p.travel,
    risks: p.risks,
    food: p.food.map((f) => ({ specialty: f.specialty, type: f.type })),
  };
  const merged = (t: PlaceDetails): LocalizedPlace => ({
    timings: t.timings || english.timings,
    quiet: t.quiet || english.quiet,
    travel: t.travel || english.travel,
    risks: t.risks.length > 0 ? t.risks : english.risks,
    food: english.food.map((f, i) => ({
      name: p.food[i]?.name ?? "",
      specialty: t.food[i]?.specialty || f.specialty,
      type: t.food[i]?.type || f.type,
    })),
  });
  if (lang === "en") return merged(english);
  const t = TABLES[lang][p.id];
  return merged(t ?? english);
}
