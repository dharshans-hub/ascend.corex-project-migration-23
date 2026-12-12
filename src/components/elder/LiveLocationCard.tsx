import {
  Copy,
  Hospital,
  LocateFixed,
  MapPin,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ALERT_LABEL, stampLabel } from "@/elder/alerts";
import { localeOf } from "@/elder/i18n";
import {
  CHECKIN_EVERY_MINUTES,
  SAFE_RADII,
  coordsLabel,
  mapsPinUrl,
  movedLabel,
  smsUrl,
} from "@/elder/outing";
import { cleanPhone, fill, whatsappUrl } from "@/elder/sos";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { useOuting } from "./outing-context";
import { btn } from "./ui";

const small =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-primary-foreground bg-card px-4 py-2 text-base font-bold leading-tight text-foreground hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring disabled:opacity-60 [&_svg]:size-5 [&_svg]:shrink-0";

export function LiveLocationCard() {
  const { t, lang } = useApp();
  const { enable, gps, busy, here, address, landmark, place, refresh, alerts } = useOuting();
  const lastAlert = alerts[0];
  const [note, setNote] = useState("");

  useEffect(() => enable(), [enable]);
  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(""), 4000);
    return () => window.clearTimeout(id);
  }, [note]);

  const share = async () => {
    if (!here) return;
    const text = fill(t("liveLocShareText"), { place, url: mapsPinUrl(here) });
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setNote(t("liveLocCopied"));
    } catch (err) {
      // Closing the share sheet is not a failure.
      if (!(err instanceof DOMException && err.name === "AbortError"))
        setNote(t("liveLocCopyFail"));
    }
  };

  const time = (ts: number) =>
    new Date(ts).toLocaleString(localeOf(lang), { dateStyle: "medium", timeStyle: "medium" });

  return (
    <section
      aria-labelledby="eb-live-title"
      data-testid="live-location"
      data-gps={gps}
      className="flex flex-col gap-4 rounded-3xl border-2 border-primary bg-primary p-5 text-primary-foreground shadow-card"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 id="eb-live-title" className="flex min-w-0 items-center gap-2 text-2xl font-bold">
          <MapPin className="size-8 shrink-0" aria-hidden />
          <span>{t("liveLocTitle")}</span>
        </h2>
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-sm font-bold",
            gps === "live" ? "bg-safe text-safe-foreground" : "bg-warning text-warning-foreground",
          )}
        >
          {t(gps === "live" ? "liveLocLive" : gps === "fallback" ? "liveLocSample" : "liveLocWait")}
        </span>
      </div>

      {!here ? (
        <p className="text-xl font-bold" role="status">
          {t("liveLocFinding")}
        </p>
      ) : (
        <div className="grid gap-1">
          {landmark && (
            <p className="text-lg font-bold">{fill(t("liveLocNear"), { name: landmark.name })}</p>
          )}
          <p className="text-2xl font-bold leading-snug break-words" data-testid="live-address">
            {address || t("liveLocNoAddress")}
          </p>
          <p className="text-lg tabular-nums" data-testid="live-coords">
            {coordsLabel(here)}
            {here.accuracy !== null &&
              ` · ${fill(t("liveLocAccuracy"), { m: Math.round(here.accuracy) })}`}
          </p>
          {here.time > 0 && (
            <p className="text-base opacity-90">
              {t("outingUpdated")}: {time(here.time)}
            </p>
          )}
          {gps === "fallback" && (
            <p className="mt-1 flex items-start gap-2 rounded-2xl bg-warning p-3 text-base font-bold text-warning-foreground">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
              <span>{t("liveLocFallback")}</span>
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={refresh} disabled={busy} className={small}>
          {gps === "fallback" ? <LocateFixed aria-hidden /> : <RefreshCw aria-hidden />}
          <span>{t(gps === "fallback" ? "liveLocRetry" : "liveLocRefresh")}</span>
        </button>
        <button type="button" onClick={() => void share()} disabled={!here} className={small}>
          <Copy aria-hidden />
          <span>{t("liveLocShare")}</span>
        </button>
      </div>
      {note && (
        <p role="status" className="text-base font-bold">
          {note}
        </p>
      )}

      {lastAlert && (
        <p
          data-testid="last-alert"
          className="flex items-start gap-2 rounded-2xl bg-emergency p-3 text-base font-bold text-emergency-foreground"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>
            {fill(t("lastAlert"), {
              type: t(ALERT_LABEL[lastAlert.type]),
              time: stampLabel(lastAlert.time, localeOf(lang)),
            })}
          </span>
        </p>
      )}

      <OutingPanel time={time} />
    </section>
  );
}

function OutingPanel({ time }: { time: (ts: number) => string }) {
  const { t, contacts } = useApp();
  const o = useOuting();
  const on = o.monitor !== null;
  const tripped = o.monitor?.tripped === true;
  const phone = cleanPhone(contacts.find((c) => cleanPhone(c.phone) !== "")?.phone ?? "");
  const message =
    on && o.here
      ? fill(t("outingShareText"), {
          place: o.place,
          time: time(o.here.time),
          url: mapsPinUrl(o.here),
        })
      : "";

  return (
    <div
      data-testid="outing-monitor"
      data-on={on ? "true" : "false"}
      className="flex flex-col gap-4 rounded-2xl bg-card p-4 text-foreground"
    >
      <div className="grid gap-1">
        <h3 className="flex items-center gap-2 text-xl font-bold">
          <ShieldCheck className="size-7 shrink-0 text-mic" aria-hidden />
          <span>{t("outingTitle")}</span>
        </h3>
        <p className="text-base text-muted-foreground">{t("outingHint")}</p>
      </div>

      <div role="group" aria-label={t("outingRadius")} className="grid gap-2">
        <span className="text-base font-bold">{t("outingRadius")}</span>
        <div className="grid grid-cols-2 gap-2">
          {SAFE_RADII.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={o.radius === r}
              onClick={() => o.setRadius(r)}
              className={cn(
                "min-h-14 rounded-2xl border-2 px-3 text-lg font-bold focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring",
                o.radius === r
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {movedLabel(r)}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={on ? o.stopMonitor : o.startMonitor}
        data-testid="outing-toggle"
        className={cn(on ? btn.outline : btn.safe, "min-h-16 text-xl")}
      >
        <ShieldCheck aria-hidden />
        <span>{t(on ? "outingStop" : "outingStart")}</span>
      </button>

      {on && o.here && (
        <>
          <p
            role="status"
            data-testid="outing-badge"
            className={cn(
              "flex items-center gap-3 rounded-2xl p-3 text-xl font-bold",
              tripped ? "bg-emergency text-emergency-foreground" : "bg-safe text-safe-foreground",
            )}
          >
            <span className="relative flex size-4 shrink-0" aria-hidden>
              <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-75 motion-reduce:animate-none" />
              <span className="relative size-4 rounded-full bg-current" />
            </span>
            <span>{t(tripped ? "outingOutside" : "outingActive")}</span>
          </p>
          <dl className="grid gap-2 text-lg">
            <Row label={t("outingArea")} value={o.place} />
            <Row label={t("outingMoved")} value={movedLabel(o.moved)} />
            <Row label={t("outingUpdated")} value={time(o.here.time)} />
            <div className="grid gap-0.5 rounded-xl bg-secondary p-3">
              <dt className="flex items-center gap-2 text-base font-bold text-muted-foreground">
                <Hospital className="size-5 shrink-0" aria-hidden />
                <span>{t("outingHospital")}</span>
              </dt>
              <dd className="font-bold" data-testid="outing-hospital">
                {o.hospital
                  ? `${o.hospital.hospital.name} — ${movedLabel(o.hospital.meters)}`
                  : t("outingNoHospital")}
              </dd>
            </div>
          </dl>
          <p className="text-base text-muted-foreground">
            {fill(t("outingCheckEvery"), { min: CHECKIN_EVERY_MINUTES })}
          </p>
          <div className="grid gap-2">
            <a
              href={whatsappUrl(phone, message)}
              target="_blank"
              rel="noreferrer"
              data-testid="outing-whatsapp"
              className={cn(btn.safe, "min-h-16")}
            >
              <MessageCircle aria-hidden />
              <span>{t("outingShareWa")}</span>
            </a>
            <a href={smsUrl(phone, message)} data-testid="outing-sms" className={btn.outline}>
              <MessageSquareText aria-hidden />
              <span>{t("outingShareSms")}</span>
            </a>
            <button
              type="button"
              onClick={o.simulate}
              data-testid="outing-simulate"
              className={cn(btn.danger, "min-h-16")}
            >
              <TriangleAlert aria-hidden />
              <span>{t("outingSimulate")}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-0.5 rounded-xl bg-secondary p-3">
      <dt className="text-base font-bold text-muted-foreground">{label}</dt>
      <dd className="font-bold break-words">{value}</dd>
    </div>
  );
}
