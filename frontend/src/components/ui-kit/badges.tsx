import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Row status: dot plus label, never colour alone, so it also works without seeing colours. */
type ChipTone = "ok" | "warn" | "danger" | "info" | "teal" | "muted";

const chipTones: Record<ChipTone, string> = {
  ok: "border-success/30 bg-success-soft text-success",
  warn: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-destructive/30 bg-destructive-soft text-destructive",
  info: "border-primary/30 bg-primary-soft text-primary",
  teal: "border-primary/30 bg-primary-soft text-primary",
  muted: "border-border bg-muted text-muted-foreground",
};

export function Chip({
  children,
  tone = "muted",
  dot = false,
  className,
}: {
  children: ReactNode;
  tone?: ChipTone;
  /** The dot that says the state without depending on the colour. */
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-idx border px-[9px] py-[3px] text-[11.8px] font-medium",
        chipTones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/** A piece's state as a pill with a dot and its name, the chip of the design system. */
type StatusTone = "muted" | "success" | "warning" | "danger" | "info";

const statusTones: Record<StatusTone, ChipTone> = {
  muted: "muted",
  success: "ok",
  warning: "warn",
  danger: "danger",
  info: "info",
};

export function StatusPill({
  label,
  tone = "muted",
  className,
}: {
  /**
   * The text of the pill. It can carry an icon next to the word: the
   * pill is a state, and some states are told with a mark.
   */
  label: ReactNode;
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <Chip tone={statusTones[tone]} dot className={className}>
      {label}
    </Chip>
  );
}

/** A neutral tag: the type of a material, a school code. */
export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-idx bg-muted px-[9px] py-[3px] text-[11.8px] font-medium text-muted-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The "+3" counter of extra schools; given an onClick it opens the full list. */
export function ExtraCount({
  count,
  onClick,
  title,
}: {
  count: number;
  onClick?: () => void;
  /** What the counter opens: "Ver los 3 colegio(s) que también tienen acceso". */
  title?: string;
}) {
  if (count <= 0) return null;
  const style =
    "inline-flex items-center rounded-idx bg-primary-soft px-[9px] py-[3px] font-mono text-[11.8px] font-semibold text-primary";
  if (!onClick) {
    return <span className={style}>+{count}</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? `Ver los ${count} colegio(s) que también tienen acceso`}
      className={cn(style, "transition-opacity hover:opacity-80")}
    >
      +{count}
    </button>
  );
}
