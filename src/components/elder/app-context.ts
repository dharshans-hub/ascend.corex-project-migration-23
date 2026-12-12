import { createContext, useContext } from "react";

import type { LastContext } from "@/elder/conversation";
import type { SpotAlert } from "@/elder/data";
import type { LatLng } from "@/elder/geo";
import type { Contact } from "@/elder/sos";
import type { Lang, StrKey } from "@/elder/i18n";

export type Family = { name: string; phone: string };
export type DialogKind = "none" | "call108" | "sos";

export type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  largeText: boolean;
  toggleLargeText: () => void;
  highContrast: boolean;
  toggleHighContrast: () => void;
  t: (k: StrKey) => string;
  apiKey: string;
  setApiKey: (k: string) => void;
  effectiveKey: string;
  family: Family;
  setFamily: (f: Family) => void;
  contacts: Contact[];
  setContacts: (c: Contact[]) => void;
  spots: SpotAlert[];
  addSpot: (s: Omit<SpotAlert, "id">) => void;
  removeSpot: (id: string) => void;
  position: LatLng | null;
  setPosition: (p: LatLng | null) => void;
  listening: boolean;
  speaking: boolean;
  thinking: boolean;
  voiceExpanded: boolean;
  expandVoice: () => void;
  languageNotice: string;
  lastContext: LastContext | null;
  setTravelContext: (context: LastContext | null) => void;
  transcript: string;
  reply: string;
  replyLocal: boolean;
  notice: string;
  startListening: () => void;
  stopListening: () => void;
  ask: (text: string) => void;
  say: (text: string) => void;
  clearVoice: () => void;
  dialog: DialogKind;
  setDialog: (d: DialogKind) => void;
};

// Keep context identity outside the hot-reloaded provider component.
export const AppContext = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
