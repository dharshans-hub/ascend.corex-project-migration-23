import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BellRing,
  Check,
  IdCard,
  KeyRound,
  Map as MapIcon,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useApp } from "@/components/elder/AppProvider";
import { SosModeToggle, useSosMode } from "@/components/elder/SosMode";
import { PageTitle, btn, cardCls } from "@/components/elder/ui";
import { envGeminiKey } from "@/elder/gemini";
import type { StrKey } from "@/elder/i18n";
import { SAMPLE_CONTACTS, hasSavedContacts, normalizeContacts, type Contact } from "@/elder/sos";
import { cn } from "@/lib/utils";

const TITLE = "Caregiver Settings — ElderBuddy";
const DESC =
  "Set the family contact for SOS, manage spot alerts and add the AI key. Everything is saved only on this device.";

export const Route = createFileRoute("/caregiver")({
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
  component: CaregiverPage,
});

const ROLES: StrKey[] = ["sosRole1", "sosRole2", "sosRole3"];

const field =
  "min-h-14 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-lg focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring";

function CaregiverPage() {
  const { t, apiKey, setApiKey, contacts, setContacts, spots, removeSpot } = useApp();
  const [key, setKey] = useState("");
  const [draft, setDraft] = useState<Contact[]>(() => normalizeContacts(null, null));
  const { mode, setMode } = useSosMode();
  const [savedMark, setSavedMark] = useState<"" | "key" | "family">("");

  // Saved values arrive from the device after the page loads.
  useEffect(() => setKey(apiKey), [apiKey]);
  useEffect(() => setDraft(contacts), [contacts]);
  const edit = (i: number, patch: Partial<Contact>) =>
    setDraft((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="flex flex-col gap-5">
      <PageTitle icon={<Users aria-hidden />}>{t("settings")}</PageTitle>

      <section className={cardCls}>
        <h2 className="text-2xl font-bold">{t("reminders")}</h2>
        <p className="mt-2 text-muted-foreground">{t("reminderLimit")}</p>
        <Link to="/reminders" className={cn(btn.primary, "mt-4")}>
          <BellRing aria-hidden />
          <span>{t("reminders")}</span>
        </Link>
      </section>

      <section className="rounded-3xl border-2 border-primary bg-primary p-5 text-primary-foreground shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <IdCard className="size-8 shrink-0" aria-hidden />
          <span>{t("medId")}</span>
        </h2>
        <p className="mt-2 text-lg">{t("medIdSub")}</p>
        <Link to="/medical" data-testid="settings-medical" className={cn(btn.outline, "mt-4")}>
          <IdCard aria-hidden />
          <span>{t("medId")}</span>
        </Link>
      </section>

      <form
        className={cardCls}
        onSubmit={(e) => {
          e.preventDefault();
          setContacts(draft.map((c) => ({ name: c.name.trim(), phone: c.phone.trim() })));
          setSavedMark("family");
        }}
      >
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Users className="size-7" aria-hidden />
          <span>{t("sosContactsTitle")}</span>
        </h2>
        {!hasSavedContacts(contacts) && (
          <p className="mt-2 text-lg text-muted-foreground" data-testid="sos-samples-note">
            {t("sosSamplesNote")}
          </p>
        )}
        {draft.map((c, i) => (
          <fieldset
            key={ROLES[i]}
            className="mt-4 rounded-2xl bg-secondary p-3"
            data-testid={`contact-${i + 1}`}
          >
            <legend className="px-1 text-lg font-bold">{t(ROLES[i] ?? "sosRole3")}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-base font-bold">
                {t("familyName")}
                <input
                  value={c.name}
                  onChange={(e) => edit(i, { name: e.target.value })}
                  maxLength={60}
                  autoComplete="off"
                  placeholder={SAMPLE_CONTACTS[i]?.name ?? ""}
                  className={field}
                />
              </label>
              <label className="grid gap-1 text-base font-bold">
                {t("familyPhone")}
                <input
                  value={c.phone}
                  onChange={(e) => edit(i, { phone: e.target.value })}
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  autoComplete="off"
                  placeholder={SAMPLE_CONTACTS[i]?.phone ?? ""}
                  className={field}
                />
              </label>
            </div>
          </fieldset>
        ))}
        <button type="submit" className={cn(btn.primary, "mt-4")}>
          {savedMark === "family" ? <Check aria-hidden /> : <Save aria-hidden />}
          <span>{savedMark === "family" ? t("saved") : t("save")}</span>
        </button>
      </form>

      <section className={cardCls}>
        <h2 className="text-2xl font-bold">{t("sosModeLabel")}</h2>
        <div className="mt-3">
          <SosModeToggle mode={mode} onChange={setMode} />
        </div>
        <p className="mt-3 text-lg text-muted-foreground">
          {t(mode === "demo" ? "sosDemoNote" : "sosRealNote")}
        </p>
      </section>

      <section className={cardCls}>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <BellRing className="size-7" aria-hidden />
          <span>{t("spotAlerts")}</span>
        </h2>
        {spots.length === 0 ? (
          <p className="mt-3 text-lg">{t("noSpots")}</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {spots.map((s) => (
              <li
                key={s.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary p-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xl font-bold">{s.name}</span>
                  <span className="block text-base text-muted-foreground">
                    {s.lat.toFixed(4)}, {s.lng.toFixed(4)} · {s.radius} m
                  </span>
                </span>
                <button type="button" onClick={() => removeSpot(s.id)} className={btn.outline}>
                  <Trash2 aria-hidden />
                  <span>{t("remove")}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Link to="/map" className={cn(btn.primary, "mt-4")}>
          <MapIcon aria-hidden />
          <span>{t("openMap")}</span>
        </Link>
      </section>

      <form
        className={cardCls}
        onSubmit={(e) => {
          e.preventDefault();
          setApiKey(key);
          setSavedMark("key");
        }}
      >
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <KeyRound className="size-7" aria-hidden />
          <span>{t("geminiKey")}</span>
        </h2>
        <p className="mt-2 text-lg text-muted-foreground">
          {envGeminiKey() ? t("keyFromEnv") : t("keyHelp")}
        </p>
        <label className="mt-3 grid gap-1 text-lg font-bold">
          {t("geminiKey")}
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            type="password"
            autoComplete="off"
            spellCheck={false}
            maxLength={200}
            placeholder="AIza…"
            className={field}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="submit" className={btn.primary}>
            {savedMark === "key" ? <Check aria-hidden /> : <Save aria-hidden />}
            <span>{savedMark === "key" ? t("saved") : t("save")}</span>
          </button>
          {apiKey && (
            <button
              type="button"
              onClick={() => {
                setApiKey("");
                setSavedMark("");
              }}
              className={btn.outline}
            >
              <Trash2 aria-hidden />
              <span>{t("remove")}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
