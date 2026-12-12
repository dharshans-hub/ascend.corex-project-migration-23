// Live location and Safe Outing Monitor rules. Only fetchAddress touches the network.

import { HOSPITALS, type Hospital } from "./data";
import { distanceMeters, type LatLng } from "./geo";
import type { Lang } from "./i18n";
import { isRecord, prop } from "./json";
import { VISIT_PLACES } from "./places";

export const GPS_OPTIONS = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 };

/** Safe area sizes the elder can pick, in metres. */
export const SAFE_RADII: readonly number[] = [500, 1000];
export const DEFAULT_RADIUS = 500;
/** Seconds to tap "I'm Safe" before the family is alerted. */
export const CHECKIN_SECONDS = 20;
export const CHECKIN_EVERY_MINUTES = 15;
export const HOSPITAL_RANGE_M = 10000;
export const LANDMARK_RANGE_M = 500;
/** Look the address up again only after moving this far. */
export const REGEOCODE_M = 40;

export type Landmark = LatLng & { name: string };

// Popular outing spots that are not in the Places to Visit list. Positions are approximate.
const EXTRA_LANDMARKS: Landmark[] = [
  { name: "VOC Park", lat: 11.0022, lng: 76.9703 },
  { name: "Race Course", lat: 10.9995, lng: 76.9775 },
  { name: "Marudhamalai Temple", lat: 11.0463, lng: 76.8517 },
  { name: "Isha Yoga Center", lat: 10.9725, lng: 76.7405 },
];

export const OUTING_LANDMARKS: Landmark[] = [
  ...EXTRA_LANDMARKS,
  ...VISIT_PLACES.map((p) => ({ name: p.name, lat: p.lat, lng: p.lng })),
];

/** The closest known park, temple or tourist spot within 500 m, if any. */
export function landmarkNear(pos: LatLng): Landmark | null {
  const near = OUTING_LANDMARKS.filter((l) => distanceMeters(pos, l) <= LANDMARK_RANGE_M);
  return near.toSorted((a, b) => distanceMeters(pos, a) - distanceMeters(pos, b))[0] ?? null;
}

/** The nearest hospital, or null when none is within 10 km (108 is the fallback). */
export function hospitalWithin(pos: LatLng): NearHospital | null {
  return hospitalsWithin(pos)[0] ?? null;
}

export type NearHospital = { hospital: Hospital; meters: number };

/** Every hospital within 10 km, nearest first. */
export function hospitalsWithin(pos: LatLng): NearHospital[] {
  return HOSPITALS.map((hospital) => ({ hospital, meters: distanceMeters(pos, hospital) }))
    .filter((n) => n.meters <= HOSPITAL_RANGE_M)
    .toSorted((a, b) => a.meters - b.meters);
}

/** 120 -> "120 m", 1400 -> "1.4 km". */
export function movedLabel(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}

/** Outside only when the GPS error (capped at 100 m) cannot explain the distance. */
export function leftSafeZone(moved: number, radius: number, accuracy: number | null): boolean {
  return moved > radius + Math.min(accuracy ?? 0, 100);
}

export function checkInDue(lastCheckIn: number, now: number): boolean {
  return now - lastCheckIn >= CHECKIN_EVERY_MINUTES * 60_000;
}

export function coordsLabel(pos: LatLng): string {
  return `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`;
}

export function mapsPinUrl(pos: LatLng): string {
  return `https://www.google.com/maps?q=${pos.lat.toFixed(5)},${pos.lng.toFixed(5)}`;
}

export function smsUrl(phone: string, text: string): string {
  return `sms:${phone.replace(/[^\d+]/g, "")}?body=${encodeURIComponent(text)}`;
}

export function reverseUrl(pos: LatLng, lang: Lang): string {
  return `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.lat}&lon=${pos.lng}&zoom=18&accept-language=${lang}`;
}

/** A short street / area / city line from OpenStreetMap's reply; "" when there is none. */
export function addressFromReverse(reply: unknown): string {
  const address = prop(reply, "address");
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = prop(address, k);
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    return "";
  };
  const parts = isRecord(address)
    ? [
        pick("amenity", "tourism", "leisure", "building"),
        pick("road", "pedestrian", "footway"),
        pick("neighbourhood", "suburb", "village", "hamlet"),
        pick("city", "town", "county", "state_district"),
      ].filter((p) => p !== "")
    : [];
  const unique = parts.filter((p, i) => parts.indexOf(p) === i);
  if (unique.length) return unique.join(", ");
  const full = prop(reply, "display_name");
  return typeof full === "string" ? full.split(",").slice(0, 3).join(",").trim() : "";
}

export async function fetchAddress(pos: LatLng, lang: Lang, signal: AbortSignal): Promise<string> {
  const res = await fetch(reverseUrl(pos, lang), {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`Address lookup failed (${res.status})`);
  const reply: unknown = await res.json();
  return addressFromReverse(reply);
}
