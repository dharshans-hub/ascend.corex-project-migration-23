import { Link, useLocation } from "@tanstack/react-router";
import {
  Ambulance,
  BellRing,
  ChevronUp,
  HeartPulse,
  House,
  IdCard,
  Languages,
  MessageSquareText,
  Mic,
  Settings,
  Siren,
  Square,
  X,
} from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";

import { reminderState } from "@/elder/reminders";
import { useReminders } from "./ReminderProvider";
import { LANGS } from "@/elder/i18n";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { MedicalModal } from "./MedicalModal";
import { OutingCheckIn } from "./OutingCheckIn";
import { SosDialog } from "./SosCall";
import { TouristGuidance } from "./TouristGuidance";
import { btn } from "./ui";

export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const [medicalOpen, setMedicalOpen] = useState(false);
  const openMedical = useCallback(() => setMedicalOpen(true), []);
  const closeMedical = useCallback(() => setMedicalOpen(false), []);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar onMedical={openMedical} />
      <LanguageNotice />
      <main className="mx-auto w-full max-w-5xl px-4 pb-64 pt-5 sm:px-6">
        {!isHome && <HomeButton />}
        {children}
      </main>
      <ReminderAlert />
      <VoiceDock showFloatingMic={!isHome} />
      <EmergencyBar />
      {medicalOpen && <MedicalModal onClose={closeMedical} />}
      <OutingCheckIn />
      <EmergencyDialogs />
    </div>
  );
}

function HomeButton() {
  const { t } = useApp();
  return (
    <Link to="/" className={cn(btn.primary, "mb-4")}>
      <House aria-hidden />
      <span>{t("home")}</span>
    </Link>
  );
}

function TopBar({ onMedical }: { onMedical: () => void }) {
  const { lang, setLang, t } = useApp();
  const tool =
    "flex min-h-14 w-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 text-center text-xs font-bold leading-tight sm:w-auto focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring sm:flex-row sm:gap-2 sm:px-4 sm:text-base [&_svg]:size-6 [&_svg]:shrink-0";
  const toolOn = "border-primary bg-primary text-primary-foreground";
  const toolOff = "border-border bg-card text-foreground hover:bg-secondary";
  return (
    <header className="sticky top-0 z-[1100] border-b-2 border-border bg-card">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-3 py-2 sm:px-6 xl:flex-row xl:items-center xl:gap-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 xl:contents">
          <Link
            to="/"
            className="flex min-h-14 min-w-0 items-center gap-2 rounded-2xl xl:shrink-0 focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground sm:size-12">
              <HeartPulse className="size-6 sm:size-7" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-base font-bold leading-tight sm:text-xl">
                {t("brand")}
              </span>
              <span className="hidden text-sm text-muted-foreground sm:block xl:hidden 2xl:block">
                {t("tagline")}
              </span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2 xl:order-3">
            <Link to="/caregiver" aria-label={t("settings")} className={cn(tool, toolOff)}>
              <Settings aria-hidden />
              <span>{t("settingsShort")}</span>
            </Link>
            <button
              type="button"
              onClick={onMedical}
              aria-haspopup="dialog"
              data-testid="header-medical"
              className={cn(tool, toolOff, "w-24 break-words [&_svg]:size-5 sm:[&_svg]:size-6")}
            >
              <IdCard aria-hidden />
              <span>{t("medHeader")}</span>
            </button>
          </div>
        </div>
        <div
          role="group"
          aria-label={t("language")}
          className="grid grid-cols-4 gap-2 xl:order-2 xl:ml-auto xl:flex"
        >
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              aria-pressed={lang === l.code}
              onClick={() => setLang(l.code)}
              className={cn(
                "flex min-h-14 items-center justify-center gap-2 rounded-full border-2 px-3 text-lg font-bold focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring xl:px-5 [&_svg]:size-5 [&_svg]:shrink-0",
                lang === l.code ? toolOn : toolOff,
              )}
            >
              <Languages aria-hidden />
              <span>{l.label}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}

export function Wave() {
  return (
    <span className="flex h-10 items-center gap-1.5" aria-hidden>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span
          key={i}
          className="eb-wave-bar h-full w-2 rounded-full bg-mic"
          style={{ animationDelay: `${i * 0.11}s` }}
        />
      ))}
    </span>
  );
}

function LanguageNotice() {
  const { languageNotice } = useApp();
  if (!languageNotice) return null;
  return (
    <p role="status" className="pointer-events-none fixed left-1/2 top-20 z-[1200] max-w-[90vw] -translate-x-1/2 rounded-full border-2 border-primary bg-card px-5 py-2 text-center text-base font-bold shadow-card">
      {languageNotice}
    </p>
  );
}

/** Live transcript / answer banner plus the floating one-tap mic. */
function VoiceDock({ showFloatingMic }: { showFloatingMic: boolean }) {
  const {
    listening,
    speaking,
    thinking,
    voiceExpanded,
    expandVoice,
    transcript,
    reply,
    replyLocal,
    notice,
    startListening,
    stopListening,
    clearVoice,
    t,
  } = useApp();
  const open = listening || speaking || thinking || voiceExpanded || notice !== "";

  if (!open && reply) {
    return (
      <section className="fixed inset-x-0 bottom-24 z-[1090] mx-auto w-full max-w-3xl px-3" data-testid="last-answer-bar">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-3xl border-2 border-primary bg-card p-2 shadow-card">
          <button type="button" onClick={expandVoice} className="flex min-h-14 min-w-0 items-center gap-2 rounded-2xl px-3 text-left focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring">
            <ChevronUp className="size-6 shrink-0 text-mic" aria-hidden />
            <span className="min-w-0">
              <span className="block text-xs font-bold text-muted-foreground">{t("lastAnswer")} · {t("expand")}</span>
              <span className="block truncate text-base" data-testid="reply">{reply}</span>
            </span>
          </button>
          <button type="button" onClick={startListening} aria-label={t("askFollowUp")} className={cn(btn.mic, "min-h-14 rounded-2xl px-4")}>
            <Mic aria-hidden />
            <span className="hidden sm:inline">{t("askFollowUp")}</span>
          </button>
        </div>
      </section>
    );
  }

  if (!open) {
    if (!showFloatingMic) return null;
    return (
      <button
        type="button"
        onClick={startListening}
        className="eb-glow fixed bottom-28 right-4 z-[1090] flex size-24 flex-col items-center justify-center gap-0.5 rounded-full bg-mic text-mic-foreground focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring sm:right-8"
      >
        <Mic className="size-9" aria-hidden />
        <span className="max-w-20 text-center text-xs font-bold leading-tight">
          {t("tapSpeak")}
        </span>
      </button>
    );
  }

  return (
    <section
      aria-live="polite"
      className="fixed inset-x-0 bottom-24 z-[1090] mx-auto w-full max-w-3xl px-3"
    >
      <div className="max-h-[45vh] overflow-y-auto rounded-3xl border-2 border-primary bg-card p-4 shadow-card">
        <div className="flex items-center gap-3">
          {listening ? (
            <Wave />
          ) : (
            <MessageSquareText className="size-8 shrink-0 text-mic" aria-hidden />
          )}
          <p className="min-w-0 flex-1 text-xl font-bold">
            {listening ? t("listening") : thinking ? t("thinking") : t("buddySays")}
          </p>
          <button type="button" onClick={clearVoice} className={cn(btn.outline, "px-4")}>
            <X aria-hidden />
            <span>{t("close")}</span>
          </button>
        </div>
        {transcript && (
          <p className="mt-3 text-lg">
            <span className="font-bold text-muted-foreground">{t("youSaid")}: </span>
            <span data-testid="transcript">{transcript}</span>
          </p>
        )}
        {reply && (
          <p
            className="mt-3 rounded-2xl bg-secondary p-4 text-xl leading-relaxed"
            data-testid="reply"
          >
            {reply}
          </p>
        )}
        {reply && replyLocal && (
          <p className="mt-2 text-sm font-bold text-muted-foreground">{t("offlineHelp")}</p>
        )}
        <TouristGuidance />
        {notice && (
          <p
            role="alert"
            className="mt-3 rounded-2xl bg-warning p-4 text-lg font-bold text-warning-foreground"
          >
            {notice}
          </p>
        )}
        <div className="mt-3">
          {listening ? (
            <button type="button" onClick={stopListening} className={cn(btn.primary, "w-full")}>
              <Square aria-hidden />
              <span>{t("stop")}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startListening}
              disabled={thinking}
              className={cn(btn.mic, "w-full")}
            >
              <Mic aria-hidden />
              <span>{t("tapSpeak")}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function EmergencyBar() {
  const { setDialog, t } = useApp();
  return (
    <nav
      aria-label="Emergency"
      className="fixed inset-x-0 bottom-0 z-[1100] border-t-2 border-border bg-background p-2"
    >
      <div className="mx-auto grid w-full max-w-5xl grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setDialog("call108")}
          className={cn(btn.danger, "min-h-16 px-2 text-base sm:text-xl")}
        >
          <Ambulance aria-hidden />
          <span>{t("call108")}</span>
        </button>
        <button
          type="button"
          onClick={() => setDialog("sos")}
          className={cn(btn.dangerDeep, "min-h-16 px-2 text-base sm:text-xl")}
        >
          <Siren aria-hidden />
          <span>{t("sosFamily")}</span>
        </button>
      </div>
    </nav>
  );
}

function EmergencyDialogs() {
  const { dialog } = useApp();
  // Separate keys, so switching between the two starts a fresh call ladder.
  if (dialog === "call108") return <SosDialog key="ambulance" kind="ambulance" />;
  if (dialog === "sos") return <SosDialog key="sos" />;
  return null;
}

function ReminderAlert() {
  const { t } = useApp();
  const { reminders, now } = useReminders();
  const due = now ? reminders.filter((r) => reminderState(r, now) === "due") : [];
  if (!due.length) return null;
  return (
    <Link
      to="/reminders"
      role="status"
      className="fixed bottom-24 left-3 z-[1080] flex min-h-14 max-w-[70vw] items-center gap-3 rounded-2xl border-2 border-warning bg-warning p-3 font-bold text-warning-foreground shadow-card"
    >
      <BellRing className="size-7 shrink-0" aria-hidden />
      <span>
        {t("reminderDue")} · {due.length}
      </span>
    </Link>
  );
}
