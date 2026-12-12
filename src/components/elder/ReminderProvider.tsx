import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DOSE_HISTORY_STORAGE,
  REMINDERS_STORAGE,
  dayOf,
  migrateTakenDoses,
  recordTakenDose,
  reminderState,
  snoozeReminder,
  takeReminder,
  validDoseRecord,
  validReminder,
  type DoseRecord,
  type MedicineReminder,
} from "@/elder/reminders";
import { useApp } from "./app-context";
import { ReminderContext } from "./reminder-context";

export { useReminders } from "./reminder-context";
export function ReminderProvider({ children }: { children: ReactNode }) {
  const { say, t } = useApp();
  const [reminders, setReminders] = useState<MedicineReminder[]>([]);
  const [history, setHistory] = useState<DoseRecord[]>([]);
  const [now, setNow] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const announced = useRef(new Set<string>());
  useEffect(() => {
    let savedReminders: MedicineReminder[] = [];
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(REMINDERS_STORAGE) ?? "[]");
      if (Array.isArray(saved)) savedReminders = saved.filter(validReminder);
      setReminders(savedReminders);
    } catch {
      setStorageFailed(true);
    }
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(DOSE_HISTORY_STORAGE) ?? "[]");
      const savedHistory = Array.isArray(saved) ? saved.filter(validDoseRecord) : [];
      setHistory(migrateTakenDoses(savedReminders, savedHistory));
    } catch {
      setStorageFailed(true);
    }
    setNow(Date.now());
    setLoaded(true);
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    const refresh = () => setNow(Date.now());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(REMINDERS_STORAGE, JSON.stringify(reminders));
      localStorage.setItem(DOSE_HISTORY_STORAGE, JSON.stringify(history));
    } catch {
      setStorageFailed(true);
    }
  }, [loaded, reminders, history]);
  useEffect(() => {
    if (!loaded || !now) return;
    const due = reminders
      .filter((r) => reminderState(r, now) === "due")
      .filter((r) => !announced.current.has(`${r.id}:${dayOf(now)}:${r.snoozeUntil}`));
    if (!due.length) return;
    due.forEach((r) => announced.current.add(`${r.id}:${dayOf(now)}:${r.snoozeUntil}`));
    say(`${t("reminderDue")}: ${due.map((r) => r.name).join(", ")}. ${t("doctorNote")}`);
  }, [reminders, loaded, now, say, t]);
  const update = (id: string, action: "take" | "snooze") => {
    const current = Date.now();
    setNow(current);
    const selected = reminders.find((r) => r.id === id);
    if (action === "take" && selected)
      setHistory((prev) => recordTakenDose(prev, selected, current));
    setReminders((prev) =>
      prev.map((r) =>
        r.id !== id ? r : action === "take" ? takeReminder(r, current) : snoozeReminder(r, current),
      ),
    );
  };
  return (
    <ReminderContext.Provider
      value={{
        reminders,
        history,
        now,
        storageFailed,
        add: (name, time, instructions) => {
          const r = {
            id: crypto.randomUUID(),
            name: name.trim(),
            time,
            instructions: instructions.trim(),
            takenOn: "",
            snoozeUntil: 0,
          };
          if (validReminder(r)) setReminders((prev) => [...prev, r]);
        },
        remove: (id) => setReminders((prev) => prev.filter((r) => r.id !== id)),
        take: (id) => update(id, "take"),
        snooze: (id) => update(id, "snooze"),
      }}
    >
      {children}
    </ReminderContext.Provider>
  );
}
