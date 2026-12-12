import { createContext, useContext } from "react";

import type { DoseRecord, MedicineReminder } from "@/elder/reminders";

export type ReminderContextValue = {
  reminders: MedicineReminder[];
  history: DoseRecord[];
  now: number;
  storageFailed: boolean;
  add: (name: string, time: string, instructions: string) => void;
  remove: (id: string) => void;
  take: (id: string) => void;
  snooze: (id: string) => void;
};

// Keep context identity outside the hot-reloaded provider component.
export const ReminderContext = createContext<ReminderContextValue | null>(null);

export function useReminders(): ReminderContextValue {
  const context = useContext(ReminderContext);
  if (!context) throw new Error("ReminderProvider required");
  return context;
}
