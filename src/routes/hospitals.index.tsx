import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Accessibility,
  Ambulance,
  ChevronRight,
  Hospital,
  Phone,
  Pill as PillIcon,
  Search,
  Siren,
} from "lucide-react";

import { useApp } from "@/components/elder/AppProvider";
import { PageTitle, Pill, btn, cardCls } from "@/components/elder/ui";
import { HOSPITALS } from "@/elder/data";
import { cn } from "@/lib/utils";

const TITLE = "Hospitals & Ambulance in Coimbatore — ElderBuddy";
const DESC =
  "10 Coimbatore hospitals with one-tap ambulance numbers, wheelchair ramps, emergency wards and 24/7 ground-floor pharmacies.";

type HospitalSearch = { q?: string; f?: string };

export const Route = createFileRoute("/hospitals/")({
  validateSearch: (search: Record<string, unknown>): HospitalSearch => {
    const q = search["q"];
    const f = search["f"];
    return {
      ...(typeof q === "string" && q ? { q } : {}),
      ...(typeof f === "string" && f ? { f } : {}),
    };
  },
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
  component: HospitalsPage,
});

function HospitalsPage() {
  const { t } = useApp();
  const { q = "", f = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const flags = new Set(f.split(",").filter(Boolean));

  const update = (next: { q?: string; flags?: Set<string> }) => {
    const nq = next.q ?? q;
    const nf = [...(next.flags ?? flags)].join(",");
    void navigate({
      to: ".",
      replace: true,
      search: { ...(nq ? { q: nq } : {}), ...(nf ? { f: nf } : {}) },
    });
  };
  const toggle = (flag: string) => {
    const next = new Set(flags);
    if (next.has(flag)) next.delete(flag);
    else next.add(flag);
    update({ flags: next });
  };

  const needle = q.trim().toLowerCase();
  const list = HOSPITALS.filter(
    (h) =>
      (!needle || `${h.name} ${h.area}`.toLowerCase().includes(needle)) &&
      (!flags.has("e") || h.emergency247) &&
      (!flags.has("r") || h.ramp) &&
      (!flags.has("p") || h.groundPharmacy),
  );

  return (
    <div className="flex flex-col gap-5">
      <PageTitle icon={<Hospital aria-hidden />}>{t("hospitals")}</PageTitle>

      <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border-2 border-input bg-card px-4 focus-within:ring-4 focus-within:ring-ring">
        <Search className="size-7" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => update({ q: e.target.value })}
          aria-label={t("search")}
          placeholder={t("search")}
          className="min-h-14 min-w-0 bg-transparent text-xl focus-visible:outline-hidden"
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <Pill active={flags.has("e")} onClick={() => toggle("e")} icon={<Siren aria-hidden />}>
          {t("f24")}
        </Pill>
        <Pill
          active={flags.has("r")}
          onClick={() => toggle("r")}
          icon={<Accessibility aria-hidden />}
        >
          {t("fRamp")}
        </Pill>
        <Pill active={flags.has("p")} onClick={() => toggle("p")} icon={<PillIcon aria-hidden />}>
          {t("fPharm")}
        </Pill>
      </div>

      {list.length === 0 && <p className="text-xl font-bold">{t("noResults")}</p>}

      <ul className="grid gap-4">
        {list.map((h) => (
          <li key={h.id} className={cardCls} data-testid="hospital-card">
            <h2 className="text-2xl font-bold leading-tight">{h.name}</h2>
            <p className="text-lg text-muted-foreground">{h.area}</p>
            <ul className="mt-2 flex flex-wrap gap-2 text-base font-bold">
              {h.emergency247 && <Tag icon={<Siren aria-hidden />}>{t("f24")}</Tag>}
              {h.ramp && <Tag icon={<Accessibility aria-hidden />}>{t("fRamp")}</Tag>}
              {h.groundPharmacy && <Tag icon={<PillIcon aria-hidden />}>{t("fPharm")}</Tag>}
            </ul>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <a href={`tel:${h.phone.replace(/[^\d+]/g, "")}`} className={btn.danger}>
                <Ambulance aria-hidden />
                <span>
                  {t("ambulance")}: {h.phone}
                </span>
              </a>
              <Link to="/hospitals/$id" params={{ id: h.id }} className={btn.primary}>
                <ChevronRight aria-hidden />
                <span>{t("viewDetails")}</span>
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <a href="tel:108" className={cn(btn.outline, "self-start")}>
        <Phone aria-hidden />
        <span>{t("call108Short")}</span>
      </a>
    </div>
  );
}

function Tag({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-accent-foreground [&_svg]:size-5">
      {icon}
      <span>{children}</span>
    </li>
  );
}
