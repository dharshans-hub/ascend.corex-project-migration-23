import { BellRing, CheckCircle2, Clock, Pill, Plus, Save, Trash2, Volume2 } from "lucide-react";
import { useState } from "react";
import { reminderState } from "@/elder/reminders";
import { useApp } from "./AppProvider";
import { MedicineHistory } from "./MedicineHistory";
import { useReminders } from "./ReminderProvider";
import { PageTitle, btn, cardCls } from "./ui";

const field =
  "min-h-14 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-lg focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring";
export function MedicineReminders() {
  const { t, say } = useApp();
  const { reminders, now, add, take, snooze, remove, storageFailed } = useReminders();
  const [name, setName] = useState("");
  const [time, setTime] = useState("08:00");
  const [instructions, setInstructions] = useState("");
  return (
    <div className="flex flex-col gap-5">
      <PageTitle icon={<BellRing aria-hidden />}>{t("reminders")}</PageTitle>
      <p className="text-lg text-muted-foreground">{t("reminderLimit")}</p>
      {storageFailed && (
        <p role="alert" className="rounded-2xl bg-warning p-4 text-warning-foreground">
          {t("storageFailed")}
        </p>
      )}
      <section className="grid gap-4" aria-label={t("todaySchedule")}>
        <h2 className="text-2xl font-bold">{t("todaySchedule")}</h2>
        {!reminders.length && <p className={cardCls}>{t("noReminders")}</p>}
        {reminders
          .toSorted((a, b) => a.time.localeCompare(b.time))
          .map((r) => {
            const status = now ? reminderState(r, now) : "upcoming";
            return (
              <article key={r.id} className={cardCls}>
                <div className="flex items-center gap-4">
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Pill className="size-9" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words text-2xl font-bold">{r.name}</h3>
                    <p className="font-mono text-xl text-mic">{r.time}</p>
                  </div>
                </div>
                {r.instructions && (
                  <p className="mt-4 rounded-2xl bg-secondary p-4">{r.instructions}</p>
                )}
                <p role="status" className="mt-4 font-bold text-mic">
                  {t(
                    status === "taken"
                      ? "takenToday"
                      : status === "due"
                        ? "reminderDue"
                        : status === "snoozed"
                          ? "snoozed"
                          : "upcoming",
                  )}
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    className={btn.safe}
                    disabled={status === "taken"}
                    onClick={() => take(r.id)}
                  >
                    <CheckCircle2 aria-hidden />
                    <span>{t("taken")}</span>
                  </button>
                  <button
                    className={btn.outline}
                    disabled={status === "taken"}
                    onClick={() => snooze(r.id)}
                  >
                    <Clock aria-hidden />
                    <span>{t("snooze10")}</span>
                  </button>
                  <button
                    className={btn.primary}
                    onClick={() => say(`${r.name}. ${r.time}. ${r.instructions}`)}
                  >
                    <Volume2 aria-hidden />
                    <span>{t("readAgain")}</span>
                  </button>
                  <button className={btn.outline} onClick={() => remove(r.id)}>
                    <Trash2 aria-hidden />
                    <span>{t("remove")}</span>
                  </button>
                </div>
              </article>
            );
          })}
      </section>
      <MedicineHistory />
      <form
        className={cardCls}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          add(name, time, instructions);
          setName("");
          setInstructions("");
        }}
      >
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Plus aria-hidden />
          {t("addReminder")}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 font-bold">
            {t("medicineName")}
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              className={field}
            />
          </label>
          <label className="grid gap-1 font-bold">
            {t("reminderTime")}
            <input
              required
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={field}
            />
          </label>
        </div>
        <label className="mt-4 grid gap-1 font-bold">
          {t("medicineInstructions")}
          <input
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            maxLength={200}
            className={field}
          />
        </label>
        <p className="mt-3 text-muted-foreground">{t("doctorNote")}</p>
        <button type="submit" className={`${btn.primary} mt-4`}>
          <Save aria-hidden />
          <span>{t("saveReminder")}</span>
        </button>
      </form>
    </div>
  );
}
