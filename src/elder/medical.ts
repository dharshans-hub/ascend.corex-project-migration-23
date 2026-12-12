// Medical ID vault rules: the record shape, safe reading of saved data, lists and photo sizing.

import type { StrKey } from "./i18n";
import { isRecord, list, prop } from "./json";

export const MEDICAL_KEY = "elderbuddy_medical";
/** Photos are saved apart from the text, so a full device never loses the written record. */
export const MEDICAL_FILES_KEY = "elderbuddy_medical_files";

export const BLOOD_GROUPS: readonly string[] = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export type Choice = { id: string; key: StrKey };

export const CONDITIONS: readonly Choice[] = [
  { id: "diabetes", key: "condDiabetes" },
  { id: "hypertension", key: "condHypertension" },
  { id: "heart", key: "condHeart" },
  { id: "asthma", key: "condAsthma" },
  { id: "kidney", key: "condKidney" },
  { id: "stroke", key: "condStroke" },
  { id: "arthritis", key: "condArthritis" },
];

export const DEVICES: readonly Choice[] = [
  { id: "pacemaker", key: "devPacemaker" },
  { id: "stent", key: "devStent" },
  { id: "joint", key: "devJoint" },
  { id: "hearing", key: "devHearing" },
  { id: "pump", key: "devPump" },
  { id: "walking", key: "devWalking" },
];

/** Stored by English name, shown in the language's own script. */
export const LANGUAGE_CHOICES: readonly { id: string; label: string }[] = [
  { id: "Tamil", label: "தமிழ்" },
  { id: "English", label: "English" },
  { id: "Hindi", label: "हिन्दी" },
  { id: "Kannada", label: "ಕನ್ನಡ" },
  { id: "Malayalam", label: "മലയാളം" },
  { id: "Telugu", label: "తెలుగు" },
];

export type Gender = "" | "male" | "female" | "other";

export type MedicalRecord = {
  name: string;
  age: string;
  gender: Gender;
  bloodGroup: string;
  language: string;
  conditions: string[];
  otherConditions: string[];
  allergies: string[];
  medications: string[];
  devices: string[];
  otherDevices: string[];
  doctorName: string;
  doctorPhone: string;
  hospital: string;
  abhaId: string;
  insurance: string;
};

/** `name` is the report's title; `date` is the report's own day as YYYY-MM-DD, or "" when unknown. */
export type MedicalFile = {
  id: string;
  name: string;
  date: string;
  dataUrl: string;
  addedAt: number;
};

export const MAX_FILES = 6;
export const MAX_ITEMS = 20;
export const MAX_ITEM_LENGTH = 80;
export const MAX_TITLE_LENGTH = 60;
/** Longest side of a saved photo, and its JPEG quality: readable, yet small enough to store. */
export const PHOTO_MAX_PX = 1100;
export const PHOTO_QUALITY = 0.6;

export function emptyRecord(): MedicalRecord {
  return {
    name: "",
    age: "",
    gender: "",
    bloodGroup: "",
    language: "",
    conditions: [],
    otherConditions: [],
    allergies: [],
    medications: [],
    devices: [],
    otherDevices: [],
    doctorName: "",
    doctorPhone: "",
    hospital: "",
    abhaId: "",
    insurance: "",
  };
}

/** Subramanian, 72, male, O+, Type 2 Diabetes and Hypertension, Penicillin allergy. */
export const SAMPLE_RECORD: MedicalRecord = {
  ...emptyRecord(),
  name: "Subramanian",
  age: "72",
  gender: "male",
  bloodGroup: "O+",
  language: "Tamil",
  conditions: ["hypertension"],
  otherConditions: ["Type 2 Diabetes"],
  allergies: ["Penicillin"],
  medications: ["Metformin 500mg", "Amlodipine 5mg"],
};

function text(v: unknown, key: string): string {
  const value = prop(v, key);
  return typeof value === "string" ? value : "";
}

function texts(v: unknown, key: string): string[] {
  return list(prop(v, key))
    .filter((x): x is string => typeof x === "string" && x.trim() !== "")
    .slice(0, MAX_ITEMS);
}

function known(v: unknown, key: string, choices: readonly Choice[]): string[] {
  return texts(v, key).filter((id) => choices.some((c) => c.id === id));
}

/** Reads whatever was saved; missing or damaged parts become empty instead of crashing. */
export function parseRecord(saved: unknown): MedicalRecord {
  if (!isRecord(saved)) return emptyRecord();
  const gender = text(saved, "gender");
  const blood = text(saved, "bloodGroup");
  return {
    name: text(saved, "name"),
    age: text(saved, "age"),
    gender: gender === "male" || gender === "female" || gender === "other" ? gender : "",
    bloodGroup: BLOOD_GROUPS.includes(blood) ? blood : "",
    language: text(saved, "language"),
    conditions: known(saved, "conditions", CONDITIONS),
    otherConditions: texts(saved, "otherConditions"),
    allergies: texts(saved, "allergies"),
    medications: texts(saved, "medications"),
    devices: known(saved, "devices", DEVICES),
    otherDevices: texts(saved, "otherDevices"),
    doctorName: text(saved, "doctorName"),
    doctorPhone: text(saved, "doctorPhone"),
    hospital: text(saved, "hospital"),
    abhaId: text(saved, "abhaId"),
    insurance: text(saved, "insurance"),
  };
}

/** A real calendar day written as YYYY-MM-DD, or "" for anything else. */
export function reportDay(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return "";
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(year, month - 1, day);
  const real = d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
  return real ? value : "";
}

function two(n: number): string {
  return String(n).padStart(2, "0");
}

/** The device's own calendar day as YYYY-MM-DD. */
export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** A report's day as people read it, e.g. "05 Dec 2026"; "" when no day was saved. */
export function reportDateLabel(date: string, locale: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(reportDay(date));
  if (!m) return "";
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** A report's title: what was typed, else the photo's file name. */
export function reportTitle(typed: string, fileName: string): string {
  const title = typed.trim().replace(/\s+/g, " ").slice(0, MAX_TITLE_LENGTH);
  return title || fileName;
}

/** Keeps only real saved photos. */
export function parseFiles(saved: unknown): MedicalFile[] {
  const files: MedicalFile[] = [];
  for (const item of list(saved)) {
    const id = text(item, "id");
    const dataUrl = text(item, "dataUrl");
    const addedAt = prop(item, "addedAt");
    if (!id || !dataUrl.startsWith("data:image/")) continue;
    files.push({
      id,
      name: text(item, "name"),
      date: reportDay(text(item, "date")),
      dataUrl,
      addedAt: typeof addedAt === "number" ? addedAt : 0,
    });
  }
  return files.slice(0, MAX_FILES);
}

export function isEmptyRecord(r: MedicalRecord): boolean {
  return Object.values(r).every((v) => (typeof v === "string" ? v.trim() === "" : v.length === 0));
}

/** Adds a typed entry: trimmed, no repeats (ignoring capitals), at most 20 per list. */
export function addItem(items: string[], raw: string): string[] {
  const value = raw.trim().replace(/\s+/g, " ").slice(0, MAX_ITEM_LENGTH);
  if (!value || items.length >= MAX_ITEMS) return items;
  if (items.some((i) => i.toLowerCase() === value.toLowerCase())) return items;
  return [...items, value];
}

export function toggleItem(items: string[], id: string): string[] {
  return items.includes(id) ? items.filter((i) => i !== id) : [...items, id];
}

/** Shrinks a photo so its longest side is at most `max`; small photos keep their size. */
export function fitSize(width: number, height: number, max: number): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) };
}

/** Chosen quick-select entries by their shown name, followed by the typed ones. */
export function chosenNames(
  ids: string[],
  choices: readonly Choice[],
  custom: string[],
  t: (key: StrKey) => string,
): string[] {
  return [...choices.filter((c) => ids.includes(c.id)).map((c) => t(c.key)), ...custom];
}
