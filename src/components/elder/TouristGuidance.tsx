import { CarFront, ExternalLink, ShieldAlert } from "lucide-react";

import { olaBookingUrl, uberBookingUrl } from "@/elder/rides";
import { touristPlaceById } from "@/elder/guidance";

import { useApp } from "./AppProvider";
import { btn } from "./ui";
import { cn } from "@/lib/utils";

/** Fare and safety details for the place in the current voice conversation. */
export function TouristGuidance() {
  const { lastContext, t } = useApp();
  if (!lastContext) return null;
  const place = touristPlaceById(lastContext.placeId);
  if (!place) return null;

  return (
    <div className="mt-3 grid gap-3" data-testid="tourist-guidance">
      <section className="rounded-2xl border-2 border-primary bg-card p-4" data-testid="ride-card">
        <h3 className="flex items-center gap-2 text-xl font-bold">
          <CarFront className="size-7 shrink-0 text-mic" aria-hidden />
          <span>{t("bookRide")}</span>
        </h3>
        <p className="mt-2 text-lg font-bold" data-testid="ride-distance">
          {t("estimatedDistance")}: {lastContext.distanceKm.toFixed(1)} {t("kmUnit")}
        </p>
        {lastContext.fromCentre && <p className="mt-1 text-sm text-muted-foreground">{t("fareFromCentre")}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {lastContext.fares.map((fare) => (
            <div key={`${fare.provider}-${fare.model}`} className="rounded-xl bg-secondary p-3 text-center">
              <span className="block text-sm font-bold">{fare.provider}</span>
              <span className="block text-base">{fare.model}</span>
              <span className="mt-1 block text-xl font-bold">₹{fare.amount}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("fareEstimateNote")}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <a href={olaBookingUrl(place)} target="_blank" rel="noopener noreferrer" className={cn(btn.primary, "px-3 text-base")}>
            <span>{t("bookOla")}</span>
            <ExternalLink aria-hidden />
          </a>
          <a href={uberBookingUrl(place)} target="_blank" rel="noopener noreferrer" className={cn(btn.mic, "px-3 text-base")}>
            <span>{t("bookUber")}</span>
            <ExternalLink aria-hidden />
          </a>
        </div>
      </section>

      <section className="rounded-2xl border-2 border-warning bg-warning/20 p-4" data-testid="safety-card">
        <h3 className="flex items-center gap-2 text-xl font-bold">
          <ShieldAlert className="size-7 shrink-0 text-emergency" aria-hidden />
          <span>{t("elderSafety")}</span>
        </h3>
        <ul className="mt-2 list-disc space-y-1 pl-6 text-base leading-relaxed">
          {lastContext.safetyRisks.map((risk) => <li key={risk}>{risk}</li>)}
        </ul>
      </section>
    </div>
  );
}
