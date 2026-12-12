// SOS escalation rules: contact ladder, timing and share links. No browser APIs here.

import type { LatLng } from "./geo";
import { isRecord } from "./json";
import { hospitalsWithin } from "./outing";

export type Contact = { name: string; phone: string };
export type Step = {
  kind: "contact" | "hospital" | "ambulance";
  slot: number;
  name: string;
  phone: string;
  /** Distance to a hospital step; 0 for the others. */
  meters: number;
};

export const MAX_CONTACTS = 3;
export const ESCALATE_SECONDS = 20;
export const DEMO_SECONDS = 20;

const EMPTY: Contact = { name: "", phone: "" };

export function cleanPhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

function asContact(v: unknown): Contact {
  if (!isRecord(v)) return { ...EMPTY };
  const o = v;
  return {
    name: typeof o["name"] === "string" ? o["name"] : "",
    phone: typeof o["phone"] === "string" ? o["phone"] : "",
  };
}

/** Always three slots; an older single family contact becomes Contact 1. */
export function normalizeContacts(saved: unknown, legacy: unknown): Contact[] {
  const list = Array.isArray(saved) ? saved.slice(0, MAX_CONTACTS).map(asContact) : [];
  if (!list.some((c) => cleanPhone(c.phone))) {
    const old = asContact(legacy);
    if (cleanPhone(old.phone)) list[0] = old;
  }
  while (list.length < MAX_CONTACTS) list.push({ ...EMPTY });
  return list;
}

/** Saved contacts in priority order, then 108 ambulance as the last step. */
export function escalationLadder(contacts: Contact[]): Step[] {
  const steps: Step[] = [];
  contacts.slice(0, MAX_CONTACTS).forEach((c, i) => {
    const phone = cleanPhone(c.phone);
    if (phone)
      steps.push({ kind: "contact", slot: i + 1, name: c.name.trim() || phone, phone, meters: 0 });
  });
  steps.push({ kind: "ambulance", slot: 4, name: "", phone: "108", meters: 0 });
  return steps;
}

export function nextStepIndex(ladder: Step[], index: number): number {
  return Math.min(index + 1, ladder.length - 1);
}

export function whatsappUrl(phone: string, text: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

// --- Calling modes -------------------------------------------------------

/** "demo" simulates every call on screen; "real" opens the phone dialer for each step. */
export type SosMode = "demo" | "real";

export const SOS_MODE_KEY = "elderbuddy_sos_mode";
/** Pause between "no answer" and the next call in demo mode. */
export const CUT_PAUSE_MS = 1500;

/** Demo mode is the default until the caregiver picks real dialing. */
export function parseSosMode(raw: unknown): SosMode {
  return raw === "real" ? "real" : "demo";
}

/** Seconds a step waits for an answer before moving on. */
export function ringSeconds(mode: SosMode): number {
  return mode === "demo" ? DEMO_SECONDS : ESCALATE_SECONDS;
}

/** Shown only in demo mode when nothing is saved, so the demo always has three people to call. */
export const SAMPLE_CONTACTS: readonly Contact[] = [
  { name: "Ravi (Son)", phone: "99999 00001" },
  { name: "Lakshmi (Daughter)", phone: "99999 00002" },
  { name: "Dr. Kumar (Neighbour)", phone: "99999 00003" },
];

export function hasSavedContacts(contacts: Contact[]): boolean {
  return contacts.some((c) => cleanPhone(c.phone) !== "");
}

/** Saved contacts always win. Samples fill in for the demo only and are never dialled for real. */
export function ladderFor(contacts: Contact[], mode: SosMode): { ladder: Step[]; sample: boolean } {
  if (mode === "real" || hasSavedContacts(contacts))
    return { ladder: escalationLadder(contacts), sample: false };
  return { ladder: escalationLadder([...SAMPLE_CONTACTS]), sample: true };
}

/** 8 -> "00:08" for the call timer. */
export function callClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

// --- Smart ambulance -----------------------------------------------------

/** Hospital ambulances tried before 108. */
export const AMBULANCE_HOSPITALS = 2;

/**
 * Nearest hospital within 10 km, then the 2nd nearest, then 108.
 * With no hospital in range, or no known position, 108 is the only step.
 */
export function ambulanceLadder(pos: LatLng | null): Step[] {
  const near = pos ? hospitalsWithin(pos).slice(0, AMBULANCE_HOSPITALS) : [];
  const steps: Step[] = near.map((n, i) => ({
    kind: "hospital",
    slot: i + 1,
    name: n.hospital.name,
    phone: cleanPhone(n.hospital.phone),
    meters: n.meters,
  }));
  steps.push({ kind: "ambulance", slot: near.length + 1, name: "", phone: "108", meters: 0 });
  return steps;
}
