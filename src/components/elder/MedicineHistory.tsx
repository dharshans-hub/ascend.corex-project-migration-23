import { CheckCircle2, Flame, Minus } from "lucide-react";

import { dayOf, doseStreak, dosesOnDay, recentDays } from "@/elder/reminders";
import { localeOf } from "@/elder/i18n";
import { useApp } from "./AppProvider";
import { useReminders } from "./ReminderProvider";
import { cardCls } from "./ui";

export function MedicineHistory() {
  const { lang, t } = useApp();
  const { history, now } = useReminders();
  if (!now) return null;

  const days = recentDays(now);
  const streak = doseStreak(history, now);
  const locale = localeOf(lang);
  const loggedDays = days
    .map((at) => ({ at, doses: dosesOnDay(history, dayOf(at)) }))
    .filter((entry) => entry.doses.length > 0)
    .toReversed();

  return (
    <section className="grid gap-4" aria-labelledby="dose-history-heading">
      <div>
        <h2 id="dose-history-heading" className="text-2xl font-bold">
          {t("historyTitle")}
        </h2>
        <p className="mt-1 text-lg text-muted-foreground">{t("historySub")}</p>
      </div>

      <div className={`${cardCls} flex items-center gap-4`}>
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Flame className="size-9" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-3xl font-bold">
            {streak} {t(streak === 1 ? "daySingular" : "dayPlural")}
          </p>
          <p className="text-xl font-bold text-mic">{t("currentStreak")}</p>
          <p className="mt-1 text-muted-foreground">{t("streakHint")}</p>
        </div>
      </div>

      <div className={cardCls}>
        <h3 className="text-xl font-bold">{t("weekView")}</h3>
        <ol className="mt-4 grid grid-cols-7 gap-1 sm:gap-2" aria-label={t("weekView")}>
          {days.map((at) => {
            const day = dayOf(at);
            const doses = dosesOnDay(history, day);
            const fullDate = new Intl.DateTimeFormat(locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
            }).format(at);
            return (
              <li
                key={day}
                className="flex min-w-0 flex-col items-center gap-2 rounded-2xl border-2 border-border bg-secondary/60 px-1 py-3 text-center"
                aria-label={`${fullDate}: ${doses.length} ${t(doses.length === 1 ? "dose" : "doses")}`}
              >
                <time dateTime={day} className="grid gap-1">
                  <span className="text-sm font-bold">
                    {new Intl.DateTimeFormat(locale, { weekday: "short" }).format(at)}
                  </span>
                  <span className="text-xl font-bold">
                    {new Intl.DateTimeFormat(locale, { day: "numeric" }).format(at)}
                  </span>
                </time>
                {doses.length > 0 ? (
                  <CheckCircle2 className="size-7 shrink-0 text-safe" aria-hidden />
                ) : (
                  <Minus className="size-7 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className="text-xs font-bold leading-tight sm:text-sm">
                  {doses.length} {t(doses.length === 1 ? "dose" : "doses")}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className={cardCls}>
        <h3 className="text-xl font-bold">{t("dailyLog")}</h3>
        {!loggedDays.length && (
          <p className="mt-3 text-lg text-muted-foreground">{t("noHistory")}</p>
        )}
        {loggedDays.length > 0 && (
          <ol className="mt-4 grid gap-4">
            {loggedDays.map(({ at, doses }) => (
              <li
                key={dayOf(at)}
                className="border-b-2 border-border pb-4 last:border-b-0 last:pb-0"
              >
                <h4 className="text-lg font-bold">
                  {new Intl.DateTimeFormat(locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  }).format(at)}
                </h4>
                <ul className="mt-2 grid gap-2">
                  {doses.map((dose) => (
                    <li
                      key={dose.reminderId}
                      className="flex items-center gap-3 rounded-2xl bg-secondary p-3"
                    >
                      <CheckCircle2 className="size-7 shrink-0 text-safe" aria-hidden />
                      <span className="min-w-0 grow break-words text-lg font-bold">
                        {dose.medicineName}
                      </span>
                      <span className="shrink-0 font-mono text-lg text-mic">{dose.time}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
