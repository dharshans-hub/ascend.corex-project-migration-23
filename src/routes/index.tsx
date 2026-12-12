import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BellRing,
  Hospital,
  Landmark,
  Map as MapIcon,
  Pill as PillIcon,
  Send,
  Users,
  Volume2,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { useApp } from "@/components/elder/AppProvider";
import { useReminders } from "@/components/elder/ReminderProvider";
import { BigMic } from "@/components/elder/BigMic";
import { LiveLocationCard } from "@/components/elder/LiveLocationCard";
import { btn } from "@/components/elder/ui";
import { cn } from "@/lib/utils";

const TITLE = "ElderBuddy — Health & Travel Companion for Seniors";
const DESC =
  "Tap once and speak in English, Tamil, Hindi or Kannada. Find Coimbatore hospitals, call an ambulance, scan a medicine photo and stay safe on the map.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const tile =
  "flex min-h-40 flex-col items-start justify-between gap-4 rounded-3xl border-2 border-primary bg-card p-5 shadow-card transition-colors hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring";

function Tile({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <>
      <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-mic [&_svg]:size-9">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-tight">{title}</span>
        <span className="block text-lg text-muted-foreground">{sub}</span>
      </span>
    </>
  );
}

function Index() {
  const { t, ask, say } = useApp();
  const { reminders } = useReminders();
  const [typed, setTyped] = useState("");
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 pt-2">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <h1 className="text-3xl font-bold leading-tight">{t("homeHello")}</h1>
          <button
            type="button"
            className={btn.outline}
            onClick={() => say(`${t("homeHello")} ${t("homeHint")}`)}
          >
            <Volume2 aria-hidden />
            <span>{t("readAgain")}</span>
          </button>
        </div>
        <p className="text-xl text-muted-foreground">{t("homeHint")}</p>
        <BigMic />
        <p className="text-center text-lg text-mic">{t("voiceHint")}</p>
        <form
          className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask(typed);
            setTyped("");
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label={t("typeQuestion")}
            placeholder={t("typeQuestion")}
            className="min-h-14 min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-lg focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
          />
          <button type="submit" className={btn.primary}>
            <Send aria-hidden />
            <span>{t("ask")}</span>
          </button>
        </form>
      </section>

      <LiveLocationCard />

      <h2 className="text-2xl font-bold">{t("quickPlaces")}</h2>
      <nav className="grid grid-cols-2 gap-4">
        <Link to="/hospitals" className={tile}>
          <Tile icon={<Hospital aria-hidden />} title={t("hospitals")} sub={t("hospitalsSub")} />
        </Link>
        <Link to="/scan" className={tile}>
          <Tile icon={<PillIcon aria-hidden />} title={t("scan")} sub={t("scanSub")} />
        </Link>
        <Link to="/map" className={tile}>
          <Tile icon={<MapIcon aria-hidden />} title={t("map")} sub={t("mapSub")} />
        </Link>
        <Link to="/caregiver" className={tile}>
          <Tile icon={<Users aria-hidden />} title={t("caregiver")} sub={t("caregiverSub")} />
        </Link>
        <Link
          to="/places"
          className={cn(tile, "col-span-2 min-h-28 flex-row items-center justify-start")}
        >
          <Tile icon={<Landmark aria-hidden />} title={t("places")} sub={t("placesSub")} />
        </Link>
      </nav>
      <Link
        to="/reminders"
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border-2 border-warning bg-warning/20 p-5 text-foreground shadow-card"
      >
        <BellRing className="size-10 shrink-0" aria-hidden />
        <span className="min-w-0">
          <span className="block text-2xl font-bold">{t("reminders")}</span>
          <span className="block text-lg">
            {reminders.length ? t("reminderSub") : t("addReminder")}
          </span>
        </span>
        <ArrowRight className="size-8 shrink-0" aria-hidden />
      </Link>
    </div>
  );
}
