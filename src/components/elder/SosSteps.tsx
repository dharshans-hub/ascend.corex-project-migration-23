import { cn } from "@/lib/utils";

export type StepDot = { slot: number; idx: number; label: string };

/** The numbered progress row above the call card; `idx` below 0 marks a skipped slot. */
export function StepDots({
  dots,
  index,
  active,
  label,
}: {
  dots: StepDot[];
  index: number;
  active: boolean;
  label: string;
}) {
  if (!dots.length) return null;
  return (
    <ol className="grid auto-cols-fr grid-flow-col gap-2" aria-label={label}>
      {dots.map(({ slot, idx, label }) => {
        const on = active && idx === index;
        const done = active && idx >= 0 && idx < index;
        const skipped = idx < 0;
        return (
          <li
            key={slot}
            data-testid={`sos-step-${slot}`}
            data-active={on ? "true" : "false"}
            data-done={done ? "true" : "false"}
            aria-current={on ? "step" : undefined}
            className={cn(
              "grid justify-items-center gap-1 text-center",
              (done || skipped) && "text-neutral-400",
            )}
          >
            <span
              className={cn(
                "block h-2 w-full rounded-full",
                on ? "bg-yellow-300" : done ? "bg-green-500" : "bg-neutral-700",
              )}
              aria-hidden
            />
            <span
              className={cn(
                "flex size-11 items-center justify-center rounded-full text-xl font-bold",
                on
                  ? "bg-yellow-300 text-black"
                  : done
                    ? "bg-green-600 text-white"
                    : "bg-neutral-800 text-white",
              )}
            >
              {slot}
            </span>
            <span className={cn("text-sm font-bold leading-tight", skipped && "line-through")}>
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
