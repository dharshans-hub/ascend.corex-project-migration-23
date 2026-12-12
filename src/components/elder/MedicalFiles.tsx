import { Camera, FileImage, Trash2, X, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { localeOf } from "@/elder/i18n";
import {
  MAX_FILES,
  MAX_TITLE_LENGTH,
  PHOTO_MAX_PX,
  PHOTO_QUALITY,
  fitSize,
  isoDay,
  reportDateLabel,
  reportDay,
  reportTitle,
  type MedicalFile,
} from "@/elder/medical";
import { fill } from "@/elder/sos";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { Section, field } from "./MedicalParts";
import { btn } from "./ui";

/** Shrinks a photo to a small JPEG so several fit in this device's storage. */
function compress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.addEventListener("load", () => {
      URL.revokeObjectURL(url);
      const { w, h } = fitSize(img.naturalWidth, img.naturalHeight, PHOTO_MAX_PX);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("No canvas"));
        return;
      }
      context.fillStyle = "#fff";
      context.fillRect(0, 0, w, h);
      context.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY));
    });
    img.addEventListener("error", () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unreadable image"));
    });
    img.src = url;
  });
}

export function MedicalFiles({
  files,
  saveFiles,
}: {
  files: MedicalFile[];
  saveFiles: (next: MedicalFile[]) => boolean;
}) {
  const { t, lang } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<MedicalFile | null>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const full = files.length >= MAX_FILES;

  // Today's date is only known on the device, so it is filled in after the screen appears.
  useEffect(() => setDate(isoDay(new Date())), []);

  const add = async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const dataUrl = await compress(file);
      const now = Date.now();
      const added = [
        ...files,
        {
          id: `file-${now}-${files.length}`,
          name: reportTitle(title, file.name),
          date: reportDay(date),
          dataUrl,
          addedAt: now,
        },
      ];
      if (saveFiles(added)) setTitle("");
      else setError(t("medFileFail"));
    } catch {
      setError(t("medFileFail"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section icon={<FileImage aria-hidden />} title={t("medFiles")} hint={t("medFilesHint")}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={t("medAddPhoto")}
        data-testid="medical-file-input"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (picked) void add(picked);
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-lg font-bold">
          {t("medReportTitle")}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={MAX_TITLE_LENGTH}
            placeholder={t("medReportTitleEg")}
            autoComplete="off"
            data-testid="medical-report-title"
            className={field}
          />
        </label>
        <label className="grid gap-1 text-lg font-bold">
          {t("medReportDate")}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            data-testid="medical-report-date"
            className={field}
          />
        </label>
      </div>
      <button
        type="button"
        onClick={() => {
          if (full) setError(fill(t("medFileLimit"), { n: MAX_FILES }));
          else input.current?.click();
        }}
        disabled={busy}
        className={cn(btn.primary, "min-h-16 text-xl")}
      >
        <Camera aria-hidden />
        <span>{t("medAddPhoto")}</span>
      </button>
      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-warning p-3 text-lg font-bold text-warning-foreground"
        >
          {error}
        </p>
      )}
      {files.length === 0 ? (
        <p className="text-lg text-muted-foreground">{t("medNoFiles")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="medical-files">
          {files.map((f) => (
            <li key={f.id} className="flex flex-col gap-2 rounded-2xl bg-secondary p-2">
              <button
                type="button"
                onClick={() => setOpen(f)}
                aria-label={`${t("medZoom")}: ${f.name}`}
                className="relative block overflow-hidden rounded-xl focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
              >
                <img
                  src={f.dataUrl}
                  alt={f.name}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
                <span className="absolute right-2 bottom-2 flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <ZoomIn className="size-6" aria-hidden />
                </span>
              </button>
              <div className="min-w-0 px-1">
                <p className="text-lg font-bold leading-tight break-words">{f.name}</p>
                {f.date && (
                  <p className="text-base text-muted-foreground">
                    {reportDateLabel(f.date, localeOf(lang))}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => saveFiles(files.filter((x) => x.id !== f.id))}
                aria-label={`${t("medDelete")}: ${f.name}`}
                className={cn(btn.outline, "mt-auto min-h-12 px-3 text-base")}
              >
                <Trash2 aria-hidden />
                <span>{t("medDelete")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <PhotoViewer file={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}

/** Full-screen photo; a tap switches between the whole photo and a zoomed view you can scroll. */
export function PhotoViewer({ file, onClose }: { file: MedicalFile; onClose: () => void }) {
  const { t } = useApp();
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Close only the photo, not the window it was opened from.
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={file.name}
      data-testid="medical-viewer"
      data-zoomed={zoomed ? "true" : "false"}
      className="fixed inset-0 z-[1300] flex flex-col bg-black text-white"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
        <p className="min-w-0 text-lg font-bold">{t("medZoomHint")}</p>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-14 shrink-0 items-center gap-2 rounded-2xl border-2 border-white px-4 text-lg font-bold focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-white"
        >
          <X className="size-7" aria-hidden />
          <span>{t("close")}</span>
        </button>
      </div>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-auto",
          !zoomed && "flex items-center justify-center",
        )}
      >
        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          aria-label={t("medZoom")}
          className={cn(
            "block",
            zoomed ? "w-[250%] cursor-zoom-out" : "h-full w-full cursor-zoom-in",
          )}
        >
          <img
            src={file.dataUrl}
            alt={file.name}
            className={
              zoomed ? "block w-full max-w-none" : "mx-auto max-h-full max-w-full object-contain"
            }
          />
        </button>
      </div>
    </div>
  );
}
