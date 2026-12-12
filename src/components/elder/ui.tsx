import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const base =
  "inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl px-5 py-2 text-lg font-bold leading-tight transition-colors focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring disabled:opacity-60 [&_svg]:size-7 [&_svg]:shrink-0";

export const btn = {
  primary: cn(base, "bg-primary text-primary-foreground hover:bg-primary/90"),
  outline: cn(base, "border-2 border-primary bg-card text-foreground hover:bg-secondary"),
  danger: cn(base, "bg-emergency text-emergency-foreground hover:bg-emergency/90"),
  dangerDeep: cn(base, "bg-emergency-deep text-emergency-foreground hover:bg-emergency-deep/90"),
  safe: cn(base, "bg-safe text-safe-foreground hover:bg-safe/90"),
  mic: cn(base, "bg-mic text-mic-foreground hover:bg-mic/90"),
};

export const cardCls = "rounded-3xl border-2 border-border bg-card p-5 shadow-card sm:p-6";

export function PageTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h1 className="flex items-center gap-3 text-3xl font-bold leading-tight [&_svg]:size-9 [&_svg]:shrink-0">
      {icon}
      <span>{children}</span>
    </h1>
  );
}

export function Pill({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        base,
        "rounded-full border-2 px-4 text-base",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-secondary",
      )}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}
