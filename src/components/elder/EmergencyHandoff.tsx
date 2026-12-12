import { Link } from "@tanstack/react-router";
import {
  Copy,
  FileImage,
  IdCard,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Volume2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { handoffVars, medicalLines, stampLabel, type AlertType } from "@/elder/alerts";
import type { LatLng } from "@/elder/geo";
import { localeOf } from "@/elder/i18n";
import { isEmptyRecord, type MedicalFile } from "@/elder/medical";
import { coordsLabel, mapsPinUrl, smsUrl } from "@/elder/outing";
import { fill, whatsappUrl } from "@/elder/sos";

import { useApp } from "./AppProvider";
import { PhotoViewer } from "./MedicalFiles";
import { useMedicalVault } from "./useMedicalVault";

const action =
  "flex min-h-16 items-center justify-center gap-3 rounded-3xl px-4 text-center text-xl font-bold focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-white [&_svg]:size-7 [&_svg]:shrink-0";

/** Location, Medical ID and the ready-to-send message shown inside an active SOS or ambulance call. */
export function EmergencyHandoff({
  type,
  firedAt,
  pos,
  fallback,
  address,
  phone,
  demo,
  shared,
  onLeave,
}: {
  type: AlertType;
  firedAt: number;
  /** Where the elder is, or the city-centre stand-in when GPS failed. */
  pos: LatLng | null;
  fallback: boolean;
  address: string;
  /** Family number for WhatsApp and SMS; "" lets the phone ask who to send to. */
  phone: string;
  demo: boolean;
  /** True once the call ladder has started. */
  shared: boolean;
  onLeave: () => void;
}) {
  const { t, say, lang } = useApp();
  const { record, files, ready } = useMedicalVault();
  const [showFiles, setShowFiles] = useState(false);
  const [open, setOpen] = useState<MedicalFile | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(""), 4000);
    return () => window.clearTimeout(id);
  }, [note]);

  const time = firedAt ? stampLabel(firedAt, localeOf(lang)) : "";
  // A stand-in pin is fine for a demo, but is never sent as the real location.
  const usable = pos && (!fallback || demo) ? pos : null;
  const lines = medicalLines(record, t);
  const hasRecord = ready && !isEmptyRecord(record);
  const message = fill(
    t("handoffText"),
    handoffVars({ type, time, pos: usable, address, record, t }),
  );

  const copy = () => {
    navigator.clipboard.writeText(message).then(
      () => setNote(t("emCopied")),
      () => setNote(t("emCopyFail")),
    );
  };

  const rows: [string, string][] = [
    [t("medConditions"), lines.conditions],
    [t("medMeds"), lines.meds],
    [t("medDevices"), lines.devices],
  ];

  return (
    <div className="grid gap-4" data-testid="em-handoff">
      {demo && shared && time && (
        <p
          role="status"
          data-testid="em-demo-toast"
          className="grid gap-2 rounded-2xl border-2 border-green-400 bg-green-950 p-4 text-lg font-bold text-green-100"
        >
          <span>{fill(t("emDemoToast"), { time })}</span>
          {usable && (
            <a
              href={mapsPinUrl(usable)}
              target="_blank"
              rel="noreferrer"
              className="text-white underline underline-offset-4"
            >
              {t("emViewPin")}
            </a>
          )}
        </p>
      )}

      <section
        data-testid="em-location"
        className="grid gap-1 rounded-2xl border-2 border-sky-400 bg-sky-950 p-4 text-lg"
      >
        <h3 className="flex items-center gap-2 text-xl font-bold text-sky-200">
          <MapPin className="size-6 shrink-0" aria-hidden />
          <span>{t(pos ? "emLocationReady" : "sosLocating")}</span>
        </h3>
        {pos && (
          <>
            {address && <p className="font-bold break-words">{address}</p>}
            <p className="tabular-nums">{coordsLabel(pos)}</p>
            {fallback && <p className="font-bold text-yellow-200">{t("sosNoGps")}</p>}
            <a
              href={mapsPinUrl(pos)}
              target="_blank"
              rel="noreferrer"
              data-testid="em-map-link"
              className="font-bold break-all text-white underline underline-offset-4"
            >
              {mapsPinUrl(pos)}
            </a>
          </>
        )}
      </section>

      <section
        data-testid="em-medical"
        className="grid gap-3 rounded-2xl border-2 border-white bg-neutral-900 p-4"
      >
        <h3 className="flex items-center gap-2 text-xl font-bold">
          <IdCard className="size-7 shrink-0" aria-hidden />
          <span>{t("emMedicalTitle")}</span>
        </h3>
        {!hasRecord ? (
          <>
            <p className="text-lg">{t("emNoRecord")}</p>
            <Link to="/medical" onClick={onLeave} className={`${action} border-2 border-white`}>
              <IdCard aria-hidden />
              <span>{t("emAddRecord")}</span>
            </Link>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <p className="text-3xl font-bold leading-tight break-words">{lines.name}</p>
                <p className="text-xl">
                  {t("medAge")}: {lines.age}
                </p>
              </div>
              <p className="grid shrink-0 justify-items-center rounded-2xl bg-red-600 px-4 py-2 text-white">
                <span className="text-sm font-bold">{t("medBlood")}</span>
                <span className="text-4xl font-bold" data-testid="em-blood">
                  {record.bloodGroup || "—"}
                </span>
              </p>
            </div>
            <p
              className="rounded-2xl bg-red-600 p-3 text-xl font-bold text-white uppercase"
              data-testid="em-allergies"
            >
              {t("medAllergies")}: {lines.allergies}
            </p>
            <dl className="grid gap-2 text-lg">
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-base font-bold text-neutral-300">{label}</dt>
                  <dd className="font-bold break-words">{value}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              onClick={() => say(fill(t("medSpeak"), lines))}
              data-testid="em-speak"
              className={`${action} bg-yellow-300 text-black`}
            >
              <Volume2 aria-hidden />
              <span>{t("emSpeak")}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFiles((v) => !v)}
              aria-expanded={showFiles}
              className={`${action} border-2 border-white`}
            >
              <FileImage aria-hidden />
              <span>{t("emViewFiles")}</span>
            </button>
            {showFiles &&
              (files.length === 0 ? (
                <p className="text-lg text-neutral-300">{t("medNoFiles")}</p>
              ) : (
                <ul className="grid grid-cols-3 gap-2" data-testid="em-files">
                  {files.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setOpen(f)}
                        aria-label={`${t("medZoom")}: ${f.name}`}
                        className="block overflow-hidden rounded-xl focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-white"
                      >
                        <img
                          src={f.dataUrl}
                          alt={f.name}
                          className="aspect-square w-full object-cover"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
          </>
        )}
      </section>

      <div className="grid gap-3">
        <a
          href={whatsappUrl(phone, message)}
          target="_blank"
          rel="noreferrer"
          data-testid="sos-whatsapp"
          className={`${action} min-h-20 bg-green-600 text-white`}
        >
          <MessageCircle aria-hidden />
          <span>{t("emShareWa")}</span>
        </a>
        <a
          href={smsUrl(phone, message)}
          data-testid="em-sms"
          className={`${action} bg-blue-600 text-white`}
        >
          <MessageSquareText aria-hidden />
          <span>{t("emShareSms")}</span>
        </a>
        <button
          type="button"
          onClick={copy}
          data-testid="em-copy"
          className={`${action} border-2 border-white`}
        >
          <Copy aria-hidden />
          <span>{t("emCopy")}</span>
        </button>
        {note && (
          <p role="status" className="text-center text-lg font-bold">
            {note}
          </p>
        )}
      </div>

      {open && <PhotoViewer file={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
