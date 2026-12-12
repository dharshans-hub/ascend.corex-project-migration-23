import type { Lang } from "./i18n";
import type { LatLng } from "./geo";
import type { RideEstimate } from "./rides";

export type VoiceTurn = { question: string; reply: string; lang: Lang };

export type LastContext = {
  placeId: string;
  placeName: string;
  area: string;
  /** Where the ride ends. */
  to: LatLng;
  from: LatLng;
  fromCentre: boolean;
  distanceKm: number;
  fares: RideEstimate[];
  safetyRisks: string[];
};

export type ConversationMemory = {
  voiceHistory: VoiceTurn[];
  lastContext: LastContext | null;
};

export const EMPTY_MEMORY: ConversationMemory = { voiceHistory: [], lastContext: null };

/** Keep only the latest eight user/assistant turns for short follow-up context. */
export function appendVoiceTurn(history: VoiceTurn[], turn: VoiceTurn): VoiceTurn[] {
  return [...history, turn].slice(-8);
}
