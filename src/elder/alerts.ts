// Recent emergency alerts and the text handed to family and paramedics. No browser APIs here.

import type { LatLng } from "./geo";
import type { StrKey } from "./i18n";
import { list, prop } from "./json";
import { CONDITIONS, DEVICES, chosenNames, type MedicalRecord } from "./medical";
import { coordsLabel, mapsPinUrl } from "./outing";

export type AlertType = "sos" | "ambulance" | "direct108";
export type AlertEntry = {
  id: string;
  type: AlertType;
  /** When the button was pressed. */
  time: number;
  lat: number | null;
  lng: number | null;
  address: string;
  /** First hospital called; "" for SOS Family and direct 108. */
  hospital: string;
};

export const ALERTS_KEY = "elderbuddy_alerts";
export const MAX_ALERTS = 20;

export const ALERT_LABEL: Record<AlertType, StrKey> = {
  sos: "alertSos",
  ambulance: "alertAmbulance",
  direct108: "alertDirect",
};

function alertType(v: unknown): AlertType | null {
  return v === "sos" || v === "ambulance" || v === "direct108" ? v : null;
}

export function parseAlerts(saved: unknown): AlertEntry[] {
  const out: AlertEntry[] = [];
  for (const item of list(saved)) {
    const id = prop(item, "id");
    const type = alertType(prop(item, "type"));
    const time = prop(item, "time");
    const lat = prop(item, "lat");
    const lng = prop(item, "lng");
    const address = prop(item, "address");
    const hospital = prop(item, "hospital");
    if (typeof id !== "string" || !type || typeof time !== "number") continue;
    out.push({
      id,
      type,
      time,
      lat: typeof lat === "number" ? lat : null,
      lng: typeof lng === "number" ? lng : null,
      address: typeof address === "string" ? address : "",
      hospital: typeof hospital === "string" ? hospital : "",
    });
  }
  return out.slice(0, MAX_ALERTS);
}

/** Newest first; the same alert is updated in place as its location and address arrive. */
export function upsertAlert(alerts: AlertEntry[], entry: AlertEntry): AlertEntry[] {
  const rest = alerts.filter((a) => a.id !== entry.id);
  return [entry, ...rest].toSorted((a, b) => b.time - a.time).slice(0, MAX_ALERTS);
}

/** Exact local date and time with seconds, e.g. "12 Dec 2026, 07:15:32 PM". */
export function stampLabel(time: number, locale: string): string {
  return new Date(time)
    .toLocaleString(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
    .replace(/\b(am|pm)\b/, (m) => m.toUpperCase());
}

export type MedicalLines = {
  name: string;
  age: string;
  blood: string;
  conditions: string;
  allergies: string;
  meds: string;
  devices: string;
  doctor: string;
  ids: string;
};

/** The record as short lines; empty parts read "Not set" or "None" in the chosen language. */
export function medicalLines(r: MedicalRecord, t: (key: StrKey) => string): MedicalLines {
  const unset = t("medNotSet");
  const joined = (items: string[]) => (items.length ? items.join(", ") : t("medNone"));
  const doctor = [r.doctorName.trim(), r.doctorPhone.trim()].filter((p) => p !== "");
  const ids = [r.abhaId.trim(), r.insurance.trim()].filter((p) => p !== "");
  return {
    name: r.name.trim() || unset,
    age: r.age.trim() || unset,
    blood: r.bloodGroup || unset,
    conditions: joined(chosenNames(r.conditions, CONDITIONS, r.otherConditions, t)),
    allergies: joined(r.allergies),
    meds: joined(r.medications),
    devices: joined(chosenNames(r.devices, DEVICES, r.otherDevices, t)),
    doctor: doctor.length ? doctor.join(", ") : unset,
    ids: ids.length ? ids.join(" / ") : unset,
  };
}

/** Values for the `handoffText` message. `pos` is null when no usable location is known. */
export function handoffVars(input: {
  type: AlertType;
  time: string;
  pos: LatLng | null;
  address: string;
  record: MedicalRecord;
  t: (key: StrKey) => string;
}): Record<string, string> {
  const { pos, address, t } = input;
  const place = pos
    ? address
      ? `${address} (${coordsLabel(pos)})`
      : coordsLabel(pos)
    : t("emLocationUnknown");
  return {
    type: t(ALERT_LABEL[input.type]),
    time: input.time,
    place,
    url: pos ? mapsPinUrl(pos) : "—",
    ...medicalLines(input.record, t),
  };
}
