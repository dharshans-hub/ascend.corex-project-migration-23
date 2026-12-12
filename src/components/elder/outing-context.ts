import { createContext, useContext } from "react";

import type { AlertEntry } from "@/elder/alerts";
import type { Hospital } from "@/elder/data";
import type { LatLng } from "@/elder/geo";
import type { Landmark } from "@/elder/outing";

export type GpsState = "locating" | "live" | "fallback";
export type Fix = LatLng & { accuracy: number | null; time: number };
export type Monitor = {
  start: LatLng;
  /** False while the start point is only the fallback city centre. */
  anchored: boolean;
  startedAt: number;
  lastCheckIn: number;
  tripped: boolean;
};
export type OutingAlert = { endsAt: number };
export type SosReason = "missed" | "zone" | "help";
export type SosInfo = LatLng & { place: string; time: number; reason: SosReason };

export type OutingCtx = {
  enable: () => void;
  gps: GpsState;
  busy: boolean;
  here: Fix | null;
  address: string;
  landmark: Landmark | null;
  /** Landmark and address together, or the coordinates when neither is known. */
  place: string;
  refresh: () => void;
  radius: number;
  setRadius: (r: number) => void;
  monitor: Monitor | null;
  moved: number;
  hospital: { hospital: Hospital; meters: number } | null;
  startMonitor: () => void;
  stopMonitor: () => void;
  alert: OutingAlert | null;
  secondsLeft: number;
  simulate: () => void;
  confirmSafe: () => void;
  needHelp: () => void;
  sosInfo: SosInfo | null;
  /** Recent SOS and ambulance presses, newest first, kept on this device. */
  alerts: AlertEntry[];
  logAlert: (entry: AlertEntry) => void;
};

// Keep context identity outside the hot-reloaded provider component.
export const OutingContext = createContext<OutingCtx | null>(null);

export function useOuting(): OutingCtx {
  const ctx = useContext(OutingContext);
  if (!ctx) throw new Error("OutingProvider required");
  return ctx;
}
