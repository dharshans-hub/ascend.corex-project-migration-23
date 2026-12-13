import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BellRing,
  Check,
  IdCard,
  KeyRound,
  Map as MapIcon,
  Save,
  Trash2,
  User,
  Users,
  Volume2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { useApp } from "@/components/elder/AppProvider";
import { SosModeToggle, useSosMode } from "@/components/elder/SosMode";
import { PageTitle, btn, cardCls } from "@/components/elder/ui";
import { envGeminiKey } from "@/elder/gemini";
import type { Lang, StrKey } from "@/elder/i18n";
import { SAMPLE_CONTACTS, hasSavedContacts, normalizeContacts, type Contact } from "@/elder/sos";
import { honorificFor, speakAlertText, speakText, type VoiceGender } from "@/elder/speech";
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
const DEMO_PROFILE_KEY = "elderbuddy_profile";

type SeniorProfile = {
  name: string;
  age: number;
  bloodGroup: string;
  address: string;
  conditions: string;
  emergencyContact: string;
};

const DEFAULT_DEMO_PROFILE: SeniorProfile = {
  name: "Ramasamy S.",
  age: 72,
  bloodGroup: "O+",
  address: "RS Puram, Coimbatore, Tamil Nadu",
  conditions: "BP & Diabetes (Daily Meds)",
  emergencyContact: "Arjun (Son) - +91 98422 11088",
};

function readStoredProfile(): SeniorProfile {
  try {
    const raw = window.localStorage.getItem(DEMO_PROFILE_KEY);
    if (!raw) return DEFAULT_DEMO_PROFILE;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_DEMO_PROFILE;
    const obj = parsed as Partial<SeniorProfile>;
    return {
      name: typeof obj.name === "string" && obj.name.trim() ? obj.name : DEFAULT_DEMO_PROFILE.name,
      age: typeof obj.age === "number" && obj.age > 0 ? obj.age : DEFAULT_DEMO_PROFILE.age,
      bloodGroup:
        typeof obj.bloodGroup === "string" && obj.bloodGroup.trim()
          ? obj.bloodGroup
          : DEFAULT_DEMO_PROFILE.bloodGroup,
      address:
        typeof obj.address === "string" && obj.address.trim()
          ? obj.address
          : DEFAULT_DEMO_PROFILE.address,
      conditions:
        typeof obj.conditions === "string" && obj.conditions.trim()
          ? obj.conditions
          : DEFAULT_DEMO_PROFILE.conditions,
      emergencyContact:
        typeof obj.emergencyContact === "string" && obj.emergencyContact.trim()
          ? obj.emergencyContact
          : DEFAULT_DEMO_PROFILE.emergencyContact,
    };
  } catch {
    return DEFAULT_DEMO_PROFILE;
  }
}

function pickupSampleText(lang: Lang, gender: VoiceGender): string {
  const title = honorificFor(gender, lang);
  switch (lang) {
    case "ta":
      return `${title}, வணக்கம். உங்கள் பயணம் மற்றும் மருந்து விவரங்களுக்கு நான் உதவ தயாராக உள்ளேன்.`;
    case "hi":
      return `${title}, नमस्ते। मैं आपकी यात्रा और दवा की जानकारी में मदद करने के लिए तैयार हूँ।`;
    case "kn":
      return `${title}, ನಮಸ್ಕಾರ. ನಿಮ್ಮ ಪ್ರಯಾಣ ಮತ್ತು ಔಷಧಿ ವಿವರಗಳಿಗೆ ಸಹಾಯ ಮಾಡಲು ನಾನು ಸಿದ್ಧವಾಗಿದ್ದೇನೆ.`;
    default:
      return `${title}, hello. I am ready to help with your route, Uber pickup, and medicines.`;
  }
}

function alertSampleText(lang: Lang, gender: VoiceGender, profile: SeniorProfile): string {
  const title = honorificFor(gender, lang);
  switch (lang) {
    case "ta":
      return `${title}, உங்களிடம் இருந்து பதில் இல்லை. ${profile.name} அவர்களின் நேரடி இருப்பிடம் மற்றும் ${profile.bloodGroup} மருத்துவ விவரங்களை அவசர தொடர்பு ${profile.emergencyContact} அவர்களுக்கு தானாக பகிர்கிறேன்.`;
    case "hi":
      return `${title}, आपकी ओर से कोई जवाब नहीं मिला। ${profile.name} की लाइव लोकेशन और मेडिकल जानकारी ${profile.emergencyContact} को अपने आप भेजी जा रही है।`;
    case "kn":
      return `${title}, ನಿಮ್ಮಿಂದ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ${profile.name} ಅವರ ಲೈವ್ ಲೊಕೇಶನ್ ಮತ್ತು ವೈದ್ಯಕೀಯ ವಿವರಗಳನ್ನು ${profile.emergencyContact} ಅವರಿಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ.`;
    default:
      return `${title}, no reply detected. Automatically sharing ${profile.name}'s live location and medical profile (${profile.bloodGroup}, ${profile.address}) with ${profile.emergencyContact}.`;
  }
}

const field =
  "min-h-14 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-lg focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring";

function CaregiverPage() {
  const { lang, t, apiKey, setApiKey, contacts, setContacts, spots, removeSpot } = useApp();
  const [key, setKey] = useState("");
  const [draft, setDraft] = useState<Contact[]>(() => normalizeContacts(null, null));
  const [profile, setProfile] = useState<SeniorProfile>(DEFAULT_DEMO_PROFILE);
  const [testGender, setTestGender] = useState<VoiceGender>("male");
  const { mode, setMode } = useSosMode();
  const [savedMark, setSavedMark] = useState<"" | "key" | "family" | "profile">("");

  // Saved values arrive from the device after the page loads.
  useEffect(() => setKey(apiKey), [apiKey]);
  useEffect(() => setDraft(contacts), [contacts]);
  useEffect(() => setProfile(readStoredProfile()), []);

  const edit = (i: number, patch: Partial<Contact>) =>
    setDraft((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="flex flex-col gap-5">
      <PageTitle icon={<Users aria-hidden />}>{t("settings")}</PageTitle>

      {/* Pre-filled Senior Demo User Profile */}
      <form
        className={cardCls}
        onSubmit={(e) => {
          e.preventDefault();
          try {
            window.localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(profile));
          } catch {
            // Storage full or blocked.
          }
          setSavedMark("profile");
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <User className="size-7 shrink-0" aria-hidden />
            <span>Senior User Profile</span>
          </h2>
          <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-primary">
            Demo Ready · {profile.bloodGroup}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-base font-bold">
            Full Name
            <input
              value={profile.name}
              onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
              maxLength={60}
              className={field}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-base font-bold">
              Age
              <input
                type="number"
                min={40}
                max={110}
                value={profile.age || ""}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, age: Number(e.target.value) || 0 }))
                }
                className={field}
              />
            </label>
            <label className="grid gap-1 text-base font-bold">
              Blood Group
              <input
                value={profile.bloodGroup}
                onChange={(e) => setProfile((p) => ({ ...p, bloodGroup: e.target.value }))}
                maxLength={10}
                className={field}
              />
            </label>
          </div>
          <label className="grid gap-1 text-base font-bold sm:col-span-2">
            Home Address
            <input
              value={profile.address}
              onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
              maxLength={120}
              className={field}
            />
          </label>
          <label className="grid gap-1 text-base font-bold sm:col-span-2">
            Medical Conditions / Allergies
            <input
              value={profile.conditions}
              onChange={(e) => setProfile((p) => ({ ...p, conditions: e.target.value }))}
              maxLength={140}
              className={field}
            />
          </label>
        </div>

        <button type="submit" className={cn(btn.primary, "mt-4")}>
          {savedMark === "profile" ? <Check aria-hidden /> : <Save aria-hidden />}
          <span>{savedMark === "profile" ? t("saved") : t("save")}</span>
        </button>
      </form>

      {/* Voice Honorific & Distinct Alert Voice Tester */}
      <section className={cardCls}>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Volume2 className="size-7 shrink-0" aria-hidden />
          <span>Voice Check (Sir / Madam & Auto-Share)</span>
        </h2>
        <p className="mt-2 text-base text-muted-foreground">
          Voice pitch auto-detects Sir or Madam during speech. Use these buttons to preview the
          normal pickup voice vs. the distinct no-reply auto-share alert voice.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTestGender("male")}
            className={testGender === "male" ? btn.primary : btn.outline}
          >
            Male ({honorificFor("male", lang)})
          </button>
          <button
            type="button"
            onClick={() => setTestGender("female")}
            className={testGender === "female" ? btn.primary : btn.outline}
          >
            Female ({honorificFor("female", lang)})
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              void speakText(pickupSampleText(lang, testGender), lang, {
                mode: "normal",
                pitch: 1.08,
              })
            }
            className={btn.primary}
          >
            <Volume2 aria-hidden />
            <span>Test Pickup Voice</span>
          </button>
          <button
            type="button"
            onClick={() => void speakAlertText(alertSampleText(lang, testGender, profile), lang)}
            className={btn.outline}
          >
            <AlertTriangle aria-hidden />
            <span>Test Auto-Share Alert Voice</span>
          </button>
        </div>
      </section>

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
