import { FileImage, IdCard, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { StrKey } from "@/elder/i18n";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { MedicalFiles } from "./MedicalFiles";
import { MedicalInfo } from "./MedicalVault";
import { useMedicalVault } from "./useMedicalVault";

type Tab = "info" | "reports";

const TABS: { id: Tab; key: StrKey }[] = [
  { id: "info", key: "medTabInfo" },
  { id: "reports", key: "medTabReports" },
];

/**
 * Medical ID and report photos in one window, opened from the top bar on any screen.
 * It stops above the emergency bar, so 108 and SOS stay one tap away.
 */
export function MedicalModal({ onClose }: { onClose: () => void }) {
  const { t } = useApp();
  const vault = useMedicalVault();
  const [tab, setTab] = useState<Tab>("info");
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = before;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-x-0 top-0 bottom-[5.125rem] z-[1150] flex justify-center bg-black/70 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="eb-medical-modal-title"
        data-testid="medical-modal"
        data-ready={vault.ready}
        className="flex w-full max-w-3xl flex-col overflow-hidden bg-background text-foreground sm:rounded-3xl sm:border-2 sm:border-border"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b-2 border-border bg-card p-3">
          <h2
            id="eb-medical-modal-title"
            className="flex min-w-0 items-center gap-2 text-xl font-bold leading-tight sm:text-2xl"
          >
            <IdCard className="size-8 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 break-words">{t("medHeader")}</span>
          </h2>
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            data-testid="medical-modal-close"
            className="flex min-h-14 shrink-0 items-center gap-2 rounded-2xl border-2 border-border bg-card px-4 text-lg font-bold hover:bg-secondary focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
          >
            <X className="size-7" aria-hidden />
            <span>{t("close")}</span>
          </button>
        </div>
        <div
          role="tablist"
          aria-label={t("medHeader")}
          className="grid grid-cols-2 gap-2 border-b-2 border-border bg-card p-3"
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`eb-medical-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="eb-medical-panel"
              onClick={() => setTab(item.id)}
              className={cn(
                "flex min-h-16 min-w-0 items-center justify-center gap-2 rounded-2xl border-2 px-2 text-center text-lg font-bold leading-tight focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring sm:text-xl [&_svg]:size-7 [&_svg]:shrink-0",
                tab === item.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {item.id === "info" ? <IdCard aria-hidden /> : <FileImage aria-hidden />}
              <span className="min-w-0 break-words">
                {t(item.key)}
                {item.id === "reports" && vault.files.length > 0 && ` (${vault.files.length})`}
              </span>
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="eb-medical-panel"
          aria-labelledby={`eb-medical-tab-${tab}`}
          className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5"
        >
          {tab === "info" ? (
            <MedicalInfo vault={vault} />
          ) : (
            <MedicalFiles files={vault.files} saveFiles={vault.saveFiles} />
          )}
        </div>
      </div>
    </div>
  );
}
