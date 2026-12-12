import { Plus, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { MAX_ITEM_LENGTH, addItem, toggleItem, type Choice } from "@/elder/medical";
import { cn } from "@/lib/utils";

import { useApp } from "./AppProvider";
import { btn, cardCls } from "./ui";

export const field =
  "min-h-16 w-full min-w-0 rounded-2xl border-2 border-input bg-card px-4 text-xl focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring";

export function Section({
  icon,
  title,
  hint,
  danger = false,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={cn(cardCls, "flex flex-col gap-4", danger && "border-4 border-emergency")}>
      <div className="grid gap-1">
        <h2
          className={cn(
            "flex items-center gap-2 text-2xl font-bold [&_svg]:size-8 [&_svg]:shrink-0",
            danger && "text-emergency",
          )}
        >
          {icon}
          <span>{title}</span>
        </h2>
        {hint && <p className="text-lg text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  inputMode,
  maxLength = 80,
  listId,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: "text" | "tel";
  inputMode?: "text" | "numeric" | "tel";
  maxLength?: number;
  listId?: string;
}) {
  return (
    <label className="grid gap-1 text-lg font-bold">
      {label}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type={type}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        list={listId}
        className={field}
      />
    </label>
  );
}

/** Type an entry and press Add (or Enter). */
export function AddBox({ label, onAdd }: { label: string; onAdd: (v: string) => void }) {
  const { t } = useApp();
  const id = useId();
  const [draft, setDraft] = useState("");
  const add = () => {
    if (!draft.trim()) return;
    onAdd(draft);
    setDraft("");
  };
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-lg font-bold">
        {label}
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add();
          }}
          maxLength={MAX_ITEM_LENGTH}
          autoComplete="off"
          className={field}
        />
        <button type="button" onClick={add} className={cn(btn.primary, "min-h-16")}>
          <Plus aria-hidden />
          <span>{t("medAdd")}</span>
        </button>
      </div>
    </div>
  );
}

/** A typed list with a remove button on every row. */
export function ItemList({
  items,
  onChange,
  danger = false,
  testId,
}: {
  items: string[];
  onChange: (next: string[]) => void;
  danger?: boolean;
  testId: string;
}) {
  const { t } = useApp();
  if (!items.length) return null;
  return (
    <ul className="grid gap-2" data-testid={testId}>
      {items.map((item) => (
        <li
          key={item}
          className={cn(
            "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-3",
            danger ? "bg-emergency text-emergency-foreground" : "bg-secondary",
          )}
        >
          <span className="min-w-0 text-xl font-bold break-words">{item}</span>
          <button
            type="button"
            onClick={() => onChange(items.filter((i) => i !== item))}
            aria-label={`${t("remove")}: ${item}`}
            className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl border-2 border-current bg-card px-3 text-base font-bold text-foreground focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
          >
            <X className="size-5 shrink-0" aria-hidden />
            <span>{t("remove")}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Quick-select chips, plus the owner's own entries. */
export function ChipPicker({
  label,
  choices,
  selected,
  onSelected,
  custom,
  onCustom,
  testId,
}: {
  label: string;
  choices: readonly Choice[];
  selected: string[];
  onSelected: (next: string[]) => void;
  custom: string[];
  onCustom: (next: string[]) => void;
  testId: string;
}) {
  const { t } = useApp();
  return (
    <>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2" data-testid={testId}>
        {choices.map((c) => {
          const on = selected.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => onSelected(toggleItem(selected, c.id))}
              className={cn(
                "min-h-14 rounded-full border-2 px-5 text-lg font-bold focus-visible:outline-hidden focus-visible:ring-4 focus-visible:ring-ring",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {t(c.key)}
            </button>
          );
        })}
      </div>
      <ItemList items={custom} onChange={onCustom} testId={`${testId}-custom`} />
      <AddBox label={t("medAddOther")} onAdd={(v) => onCustom(addItem(custom, v))} />
    </>
  );
}
