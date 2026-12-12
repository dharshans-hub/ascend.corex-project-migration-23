import { describe, expect, it } from "vitest";
import {
  dayOf,
  doseStreak,
  dosesOnDay,
  migrateTakenDoses,
  recentDays,
  recordTakenDose,
  reminderState,
  snoozeReminder,
  takeReminder,
  validReminder,
  type MedicineReminder,
} from "@/elder/reminders";
import { matchCommand } from "@/elder/commands";
const medicine: MedicineReminder = {
  id: "one",
  name: "Prescribed medicine",
  time: "08:00",
  instructions: "",
  takenOn: "",
  snoozeUntil: 0,
};
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
describe("daily medicine reminders", () => {
  it("becomes due at the scheduled local time", () => {
    expect(reminderState(medicine, at(12, 7, 59))).toBe("upcoming");
    expect(reminderState(medicine, at(12, 8))).toBe("due");
  });
  it("Taken suppresses today's reminder", () => {
    expect(reminderState(takeReminder(medicine, at(12, 8)), at(12, 9))).toBe("taken");
  });
  it("Taken resets on the next day", () => {
    expect(reminderState(takeReminder(medicine, at(12, 8)), at(13, 8))).toBe("due");
  });
  it("snoozes for exactly ten minutes", () => {
    const snoozed = snoozeReminder(medicine, at(12, 8));
    expect(reminderState(snoozed, at(12, 8, 9))).toBe("snoozed");
    expect(reminderState(snoozed, at(12, 8, 10))).toBe("due");
  });
  it("rejects invalid stored schedules", () => {
    expect(validReminder(medicine)).toBe(true);
    expect(validReminder({ ...medicine, time: "25:90" })).toBe(false);
    expect(validReminder({ ...medicine, name: " " })).toBe(false);
  });
  it("honors ten-minute snooze even before the scheduled time", () => {
    const snoozed = snoozeReminder(medicine, at(12, 7));
    expect(reminderState(snoozed, at(12, 7, 10))).toBe("due");
    expect(reminderState(snoozed, at(13, 7))).toBe("upcoming");
  });
  it("keeps each day's taken dose when later days are recorded", () => {
    const first = recordTakenDose([], medicine, at(12, 8));
    const next = recordTakenDose(first, medicine, at(13, 8));
    expect(dosesOnDay(next, dayOf(at(12, 8)))).toHaveLength(1);
    expect(dosesOnDay(next, dayOf(at(13, 8)))).toHaveLength(1);
  });
  it("does not record the same scheduled dose twice in one day", () => {
    const first = recordTakenDose([], medicine, at(12, 8));
    expect(recordTakenDose(first, medicine, at(12, 9))).toHaveLength(1);
  });
  it("migrates an existing taken marker into the daily log", () => {
    const taken = takeReminder(medicine, at(12, 8));
    expect(dosesOnDay(migrateTakenDoses([taken], []), dayOf(at(12, 8)))).toHaveLength(1);
  });
  it("counts consecutive days and lets an unmarked today preserve yesterday's streak", () => {
    let history = recordTakenDose([], medicine, at(10, 8));
    history = recordTakenDose(history, medicine, at(11, 8));
    expect(doseStreak(history, at(12, 9))).toBe(2);
    history = recordTakenDose(history, medicine, at(12, 9));
    expect(doseStreak(history, at(12, 10))).toBe(3);
  });
  it("stops the streak at a day without a marked dose", () => {
    const history = recordTakenDose([], medicine, at(10, 8));
    expect(doseStreak(history, at(12, 9))).toBe(0);
  });
  it("returns seven recent days ending today", () => {
    const days = recentDays(at(12, 9));
    expect(days).toHaveLength(7);
    expect(dayOf(days[0] ?? 0)).toBe(dayOf(at(6, 9)));
    expect(dayOf(days[6] ?? 0)).toBe(dayOf(at(12, 9)));
  });
  it.each(["Open reminders", "Medicine reminder", "நினைவூட்டல்", "ಜ್ಞಾಪನೆ"])(
    "navigates to reminders for %s",
    (text) => {
      expect(matchCommand(text)).toBe("reminders");
    },
  );
});
