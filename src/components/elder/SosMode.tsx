import { useCallback, useEffect, useState } from "react";

import type { StrKey } from "@/elder/i18n";
import { SOS_MODE_KEY, parseSosMode, type SosMode } from "@/elder/sos";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";

/** The saved SOS mode; `ready` turns true once this device's choice has been read. */
export function useSosMode() {
  const [mode, setModeState] = useState<SosMode>("demo");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setModeState(parseSosMode(window.localStorage.getItem(SOS_MODE_KEY)));
    } catch {
      // Storage blocked: stay on the default.
    }
    setReady(true);
  }, []);
  const setMode = useCallback((m: SosMode) => {
    setModeState(m);
    try {
      window.localStorage.setItem(SOS_MODE_KEY, m);
    } catch {
      // The choice still holds for this visit.
    }
  }, []);
  return { mode, setMode, ready };
}

const MODES: { id: SosMode; key: StrKey }[] = [
  { id: "demo", key: "sosModeDemo" },
  { id: "real", key: "sosModeReal" },
];

export function SosModeToggle({
  mode,
  onChange,
  dark = false,
}: {
  mode: SosMode;
  onChange: (m: SosMode) => void;
  dark?: boolean;
}) {
  const { t } = useApp();
  return (
    <div
      role="group"
      aria-label={t("sosModeLabel")}
      data-testid="sos-mode"
      className="grid gap-2 sm:grid-cols-2"
    >
      {MODES.map((m) => {
        const on = mode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(m.id)}
            className={cn(
              "min-h-14 rounded-2xl border-2 px-3 py-2 text-base font-bold leading-tight focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring",
              dark
                ? on
                  ? "border-yellow-300 bg-yellow-300 text-black"
                  : "border-neutral-500 bg-neutral-900 text-white"
                : on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            {t(m.key)}
          </button>
        );
      })}
    </div>
  );
}
