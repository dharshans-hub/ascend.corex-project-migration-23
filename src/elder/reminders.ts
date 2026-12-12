import { isRecord } from "./json";

export const REMINDERS_STORAGE = "elderbuddy_reminders";
export const DOSE_HISTORY_STORAGE = "elderbuddy_dose_history";
export type MedicineReminder = {
  id: string;
  name: string;
  time: string;
  instructions: string;
  takenOn: string;
  snoozeUntil: number;
};
export type DoseRecord = {
  reminderId: string;
  medicineName: string;
  time: string;
  day: string;
  takenAt: number;
};
export function dayOf(now: number): string {
  const date = new Date(now);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
export function reminderState(
  reminder: MedicineReminder,
  now: number,
): "taken" | "snoozed" | "due" | "upcoming" {
  if (reminder.takenOn === dayOf(now)) return "taken";
  if (reminder.snoozeUntil > now) return "snoozed";
  if (reminder.snoozeUntil > 0 && dayOf(reminder.snoozeUntil) === dayOf(now)) return "due";
  const [hours, minutes] = reminder.time.split(":").map(Number);
  const date = new Date(now);
  return date.getHours() * 60 + date.getMinutes() >= (hours ?? 0) * 60 + (minutes ?? 0)
    ? "due"
    : "upcoming";
}
export function takeReminder(reminder: MedicineReminder, now: number): MedicineReminder {
  return { ...reminder, takenOn: dayOf(now), snoozeUntil: 0 };
}
export function snoozeReminder(reminder: MedicineReminder, now: number): MedicineReminder {
  return { ...reminder, snoozeUntil: now + 10 * 60 * 1000 };
}
export function validReminder(value: unknown): value is MedicineReminder {
  if (!isRecord(value)) return false;
  const r = value;
  return (
    typeof r["id"] === "string" &&
    typeof r["name"] === "string" &&
    r["name"].trim().length > 0 &&
    typeof r["time"] === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(r["time"]) &&
    typeof r["instructions"] === "string" &&
    typeof r["takenOn"] === "string" &&
    typeof r["snoozeUntil"] === "number" &&
    Number.isFinite(r["snoozeUntil"])
  );
}
export function validDoseRecord(value: unknown): value is DoseRecord {
  if (!isRecord(value)) return false;
  const r = value;
  return (
    typeof r["reminderId"] === "string" &&
    typeof r["medicineName"] === "string" &&
    r["medicineName"].trim().length > 0 &&
    typeof r["time"] === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(r["time"]) &&
    typeof r["day"] === "string" &&
    /^\d{4}-\d{1,2}-\d{1,2}$/.test(r["day"]) &&
    typeof r["takenAt"] === "number" &&
    Number.isFinite(r["takenAt"]) &&
    r["takenAt"] >= 0
  );
}
export function recordTakenDose(
  history: DoseRecord[],
  reminder: MedicineReminder,
  now: number,
): DoseRecord[] {
  const day = dayOf(now);
  if (history.some((record) => record.reminderId === reminder.id && record.day === day))
    return history;
  return [
    ...history,
    {
      reminderId: reminder.id,
      medicineName: reminder.name,
      time: reminder.time,
      day,
      takenAt: now,
    },
  ];
}
export function migrateTakenDoses(
  reminders: MedicineReminder[],
  history: DoseRecord[],
): DoseRecord[] {
  return reminders.reduce((records, reminder) => {
    if (
      !reminder.takenOn ||
      records.some((record) => record.reminderId === reminder.id && record.day === reminder.takenOn)
    )
      return records;
    return [
      ...records,
      {
        reminderId: reminder.id,
        medicineName: reminder.name,
        time: reminder.time,
        day: reminder.takenOn,
        takenAt: 0,
      },
    ];
  }, history);
}
export function dosesOnDay(history: DoseRecord[], day: string): DoseRecord[] {
  return history.filter((record) => record.day === day);
}
function shiftDay(now: number, amount: number): number {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + amount);
  return date.getTime();
}
export function recentDays(now: number, count = 7): number[] {
  const length = Math.max(0, Math.floor(count));
  return Array.from({ length }, (_, index) => shiftDay(now, index - length + 1));
}
export function doseStreak(history: DoseRecord[], now: number): number {
  const days = new Set(history.map((record) => record.day));
  let cursor = shiftDay(now, days.has(dayOf(now)) ? 0 : -1);
  let streak = 0;
  while (days.has(dayOf(cursor))) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}
