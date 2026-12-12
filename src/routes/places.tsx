import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Clock,
  Landmark,
  MapPin,
  Moon,
  Navigation,
  Route as RouteIcon,
  TriangleAlert,
  Users,
  Utensils,
} from "lucide-react";
import type { ReactNode } from "react";

import { useApp } from "@/components/elder/AppProvider";
import { PageTitle, btn, cardCls } from "@/components/elder/ui";
import { placeDetails } from "@/elder/place-details";
import { VISIT_PLACES, lowLightLabel, type LowLightRisk } from "@/elder/places";
import { cn } from "@/lib/utils";

const TITLE = "Places to Visit around Coimbatore — ElderBuddy";
const DESC =
  "Ten places to visit in and around Coimbatore with opening times, the quietest hours, what to be careful of and good places to eat nearby.";

export const Route = createFileRoute("/places")({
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
  component: PlacesPage,
});

const RISK_CLS: Record<LowLightRisk, string> = {
  low: "bg-secondary text-foreground",
  medium: "bg-warning text-warning-foreground",
  high: "bg-emergency text-emergency-foreground",
};

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 [&_svg]:mt-1 [&_svg]:size-7 [&_svg]:shrink-0 [&_svg]:text-mic">
      {icon}
      <div className="min-w-0">
        <dt className="text-base font-bold text-muted-foreground">{label}</dt>
        <dd className="text-lg leading-snug">{children}</dd>
      </div>
    </div>
  );
}

function PlacesPage() {
  const { t, lang } = useApp();
  return (
    <div className="flex flex-col gap-4">
      <PageTitle icon={<Landmark aria-hidden />}>{t("places")}</PageTitle>
      <ul className="flex flex-col gap-4">
        {VISIT_PLACES.map((p) => {
          const d = placeDetails(p, lang);
          return (
          <li
            key={p.id}
            className={cn(cardCls, "flex flex-col gap-4")}
            data-testid={`place-${p.id}`}
          >
            <div>
              <h2 className="text-2xl font-bold leading-tight">{p.name}</h2>
              <p className="flex items-center gap-2 text-lg text-muted-foreground">
                <MapPin className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0">{p.area}</span>
              </p>
            </div>
            <dl className="flex flex-col gap-3">
              <Fact icon={<Clock aria-hidden />} label={t("placeTimings")}>
                {d.timings}
              </Fact>
              <Fact icon={<Users aria-hidden />} label={t("placeQuiet")}>
                {d.quiet}
              </Fact>
              <Fact icon={<RouteIcon aria-hidden />} label={t("placeTravel")}>
                {d.travel}
              </Fact>
              <Fact icon={<TriangleAlert aria-hidden />} label={t("placeRisks")}>
                <ul className="list-disc pl-5">
                  {d.risks.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </Fact>
              <Fact icon={<Moon aria-hidden />} label={t("placeLowLight")}>
                <span
                  className={cn(
                    "mt-1 inline-block rounded-xl px-3 py-1 font-bold",
                    RISK_CLS[p.lowLight],
                  )}
                >
                  {lowLightLabel(p.lowLight, lang)}
                </span>
              </Fact>
              <Fact icon={<Utensils aria-hidden />} label={t("placeFood")}>
                <ul className="flex flex-col gap-2">
                  {d.food.map((f) => (
                    <li key={f.name}>
                      <span className="font-bold">{f.name}</span>
                      <span className="block text-base text-muted-foreground">
                        {f.specialty} · {f.type}
                      </span>
                    </li>
                  ))}
                </ul>
              </Fact>
            </dl>
            <div className="grid gap-3 sm:grid-cols-2">
              <Link to="/map" search={{ focus: p.id }} className={btn.outline}>
                <MapPin aria-hidden />
                <span>{t("showOnMap")}</span>
              </Link>
              <Link to="/map" search={{ to: p.name }} className={btn.primary}>
                <Navigation aria-hidden />
                <span>{t("showRoute")}</span>
              </Link>
            </div>
          </li>
          );
        })}
      </ul>
    </div>
  );
}
