import { ShieldCheck, Siren } from "lucide-react";

import { fill } from "@/elder/sos";

import { useApp } from "./AppProvider";
import { useOuting } from "./outing-context";

/** Full-screen "Are you okay?" check with a 20-second countdown. */
export function OutingCheckIn() {
  const { t } = useApp();
  const { alert, secondsLeft, confirmSafe, needHelp, place } = useOuting();
  if (!alert) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="eb-checkin-title"
      data-testid="outing-checkin"
      className="fixed inset-0 z-[1190] overflow-y-auto bg-black text-white"
    >
      <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-5 p-5 text-center">
        <h2 id="eb-checkin-title" className="text-5xl font-bold leading-tight">
          {t("outingAsk")}
        </h2>
        {place && <p className="text-xl text-neutral-300">{place}</p>}
        <p
          role="timer"
          data-testid="outing-countdown"
          className="mx-auto flex size-36 items-center justify-center rounded-full border-8 border-yellow-300 text-6xl font-bold tabular-nums"
        >
          {secondsLeft}
        </p>
        <p className="text-2xl font-bold text-yellow-200">
          {fill(t("outingCountdown"), { s: secondsLeft })}
        </p>
        <button
          type="button"
          onClick={confirmSafe}
          data-testid="outing-safe"
          className="flex min-h-32 items-center justify-center gap-4 rounded-3xl bg-green-500 px-4 text-4xl font-bold text-black focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-white"
        >
          <ShieldCheck className="size-12 shrink-0" aria-hidden />
          <span>{t("outingSafe")}</span>
        </button>
        <button
          type="button"
          onClick={needHelp}
          className="flex min-h-20 items-center justify-center gap-3 rounded-3xl bg-red-600 px-4 text-2xl font-bold text-white focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-white"
        >
          <Siren className="size-8 shrink-0" aria-hidden />
          <span>{t("outingHelp")}</span>
        </button>
      </div>
    </div>
  );
}
