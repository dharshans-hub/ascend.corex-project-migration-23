import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  Accessibility,
  Ambulance,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  DoorOpen,
  ImageOff,
  MapPin,
  Phone,
  Pill as PillIcon,
  Siren,
  Volume2,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import entranceImg from "@/assets/hospital-entrance.jpg.asset.json";
import emergencyImg from "@/assets/hospital-emergency.jpg.asset.json";
import pharmacyImg from "@/assets/hospital-pharmacy.jpg.asset.json";
import { useApp } from "@/components/elder/AppProvider";
import { btn, cardCls } from "@/components/elder/ui";
import { emergencyText, entranceText, findHospital, pharmacyText } from "@/elder/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/hospitals/$id")({
  loader: ({ params }) => {
    const h = findHospital(params.id);
    if (!h) throw notFound();
    return { name: h.name, area: h.area, phone: h.phone };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Hospital — ElderBuddy" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} — Ambulance & Ground Floor Guide | ElderBuddy`;
    const desc = `${loaderData.name}, ${loaderData.area}, Coimbatore. Ambulance ${loaderData.phone}. Entrance, emergency ward and 24/7 pharmacy locations.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: HospitalPage,
  notFoundComponent: Missing,
  errorComponent: Missing,
});

function Missing() {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-2xl font-bold">{t("notFound")}</p>
      <Link to="/hospitals" className={btn.primary}>
        <ArrowLeft aria-hidden />
        <span>{t("hospitals")}</span>
      </Link>
    </div>
  );
}

function PhotoCard({
  src,
  icon,
  title,
  text,
  sample,
}: {
  src: string;
  icon: ReactNode;
  title: string;
  text: string;
  sample: string;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <article className="overflow-hidden rounded-3xl border-2 border-border bg-card shadow-card">
      <div className="relative aspect-[4/3] bg-secondary">
        {broken ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="size-12" aria-hidden />
            <span className="text-lg font-bold">{title}</span>
          </div>
        ) : (
          <img
            src={src}
            alt={title}
            width={960}
            height={720}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover"
          />
        )}
        {!broken && (
          <span className="absolute bottom-2 right-2 rounded-full bg-card px-3 py-1 text-sm font-bold">
            {sample}
          </span>
        )}
      </div>
      <div className="p-5">
        <h2 className="flex items-center gap-2 text-xl font-bold leading-tight [&_svg]:size-7 [&_svg]:shrink-0">
          {icon}
          <span>{title}</span>
        </h2>
        <p className="mt-2 text-lg leading-relaxed">{text}</p>
      </div>
    </article>
  );
}

function HospitalPage() {
  const { id } = Route.useParams();
  const { t, lang, say } = useApp();
  const [step, setStep] = useState(0);
  const h = findHospital(id);
  if (!h) return <Missing />;

  const entrance = entranceText(h, lang);
  const emergency = emergencyText(h, lang);
  const pharmacy = pharmacyText(h, lang);
  const liftText = {
    en: "Lifts are beside the Help Desk in the main lobby.",
    ta: "லிஃப்ட்கள் முதன்மை வரவேற்பறையில் உதவி மையம் அருகே உள்ளன.",
    hi: "लिफ्ट मुख्य लॉबी में सहायता केंद्र के पास हैं।",
    kn: "ಲಿಫ್ಟ್‌ಗಳು ಮುಖ್ಯ ಲಾಬಿಯಲ್ಲಿ ಸಹಾಯ ಕೇಂದ್ರದ ಬಳಿ ಇವೆ.",
  }[lang];
  const gateText = {
    en: `Enter through Gate ${h.gate}.`,
    ta: `வாயில் ${h.gate} வழியாக நுழையுங்கள்.`,
    hi: `गेट ${h.gate} से प्रवेश करें।`,
    kn: `ದ್ವಾರ ${h.gate} ಮೂಲಕ ಒಳಗೆ ಬನ್ನಿ.`,
  }[lang];

  const steps = [
    { icon: <DoorOpen aria-hidden />, label: t("wGate"), text: gateText },
    { icon: <Accessibility aria-hidden />, label: t("wRamp"), text: entrance },
    { icon: <Siren aria-hidden />, label: t("wEmergency"), text: emergency },
    { icon: <PillIcon aria-hidden />, label: t("wPharmacy"), text: pharmacy },
    { icon: <ArrowUpDown aria-hidden />, label: t("wLift"), text: liftText },
  ];
  const current = steps[step] ?? steps[0];

  const readAll = () =>
    say(
      `${h.name}, ${h.area}. ${t("ambulance")}: ${h.phone}. ${t("entrance")}: ${entrance} ${t("emergencyWard")}: ${emergency} ${t("pharmacy247")}: ${pharmacy}`,
    );

  return (
    <div className="flex flex-col gap-5">
      <Link to="/hospitals" className={cn(btn.outline, "self-start")}>
        <ArrowLeft aria-hidden />
        <span>{t("back")}</span>
      </Link>
      <header>
        <h1 className="text-3xl font-bold leading-tight">{h.name}</h1>
        <p className="mt-1 flex items-center gap-2 text-xl text-muted-foreground">
          <MapPin className="size-6 shrink-0" aria-hidden />
          <span>{h.area}, Coimbatore</span>
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <a
          href={`tel:${h.phone.replace(/[^\d+]/g, "")}`}
          className={cn(btn.danger, "min-h-20 text-xl sm:col-span-2")}
        >
          <Ambulance aria-hidden />
          <span>
            {t("callAmbulance")} — {h.phone}
          </span>
        </a>
        <a href="tel:108" className={btn.dangerDeep}>
          <Phone aria-hidden />
          <span>{t("call108Short")}</span>
        </a>
        <button type="button" onClick={readAll} className={btn.primary}>
          <Volume2 aria-hidden />
          <span>{t("readAloud")}</span>
        </button>
        <Link to="/map" search={{ focus: h.id }} className={cn(btn.outline, "sm:col-span-2")}>
          <MapPin aria-hidden />
          <span>{t("showOnMap")}</span>
        </Link>
      </div>

      <section className={cardCls} aria-label={t("wayfinding")}>
        <h2 className="text-2xl font-bold">{t("wayfinding")}</h2>
        <ol className="mt-4 flex flex-wrap items-stretch gap-2">
          {steps.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={i === step}
                onClick={() => {
                  setStep(i);
                  say(`${s.label}. ${s.text}`);
                }}
                className={cn(
                  "flex min-h-24 w-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center text-base font-bold leading-tight focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring [&_svg]:size-8",
                  i === step
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary text-foreground hover:bg-accent",
                )}
              >
                {s.icon}
                <span>{s.label}</span>
              </button>
              {i < steps.length - 1 && (
                <ArrowRight className="size-6 shrink-0 text-muted-foreground" aria-hidden />
              )}
            </li>
          ))}
        </ol>
        {current && (
          <p
            className="mt-4 rounded-2xl bg-secondary p-4 text-xl leading-relaxed"
            data-testid="way-text"
          >
            <strong>{current.label}:</strong> {current.text}
          </p>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <PhotoCard
          src={entranceImg.url}
          icon={<DoorOpen aria-hidden />}
          title={t("entrance")}
          text={entrance}
          sample={t("illustration")}
        />
        <PhotoCard
          src={emergencyImg.url}
          icon={<Siren aria-hidden />}
          title={t("emergencyWard")}
          text={emergency}
          sample={t("illustration")}
        />
        <PhotoCard
          src={pharmacyImg.url}
          icon={<PillIcon aria-hidden />}
          title={t("pharmacy247")}
          text={pharmacy}
          sample={t("illustration")}
        />
      </div>
      <p className="text-base font-bold text-muted-foreground">{t("guideNote")}</p>
    </div>
  );
}
