import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Card indicator: the accent colours the bottom line and the icon, the number is what matters. */
const statAccents = {
  primary: "var(--accent-solid)",
  success: "var(--ok-fg)",
  warning: "var(--warn-fg)",
  danger: "var(--bad-fg)",
  teal: "var(--ink)",
  muted: "var(--ink-2)",
} as const;

type StatTone = keyof typeof statAccents;

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  tone = "primary",
  loading = false,
}: {
  label: string;
  value: string;
  /** The line under the number: what the number means. */
  delta?: ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
  /** While the number is on its way, the card shows its own shape. */
  loading?: boolean;
}) {
  const accent = statAccents[tone];
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-border bg-card px-[18px] py-[17px]"
      style={{ "--acc": accent } as React.CSSProperties}
    >
      {/* The mark of the card: a line of the colour of the figure along
          the bottom edge. It is the only thing that tells one figure from
          another before the reader reads a word, so it never disappears. */}
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[2px] opacity-85"
        style={{ background: accent }}
      />
      <div className="mb-2.5 flex items-center justify-between gap-2.5">
        <p className="text-[12.6px] font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <span
            className="grid size-8 shrink-0 place-items-center rounded-idx bg-secondary"
            style={{ color: accent }}
          >
            <Icon className="size-4" strokeWidth={1.9} aria-hidden />
          </span>
        )}
      </div>
      {loading ? (
        <>
          <span className="block h-[26px] w-[62px] animate-pulse rounded-lg bg-muted" aria-hidden />
          <span
            className="mt-[7px] block h-[11px] w-[128px] animate-pulse rounded bg-muted"
            aria-hidden
          />
        </>
      ) : (
        <>
          <p className="text-[29px] font-bold leading-[1.05] tracking-[-0.03em]">{value}</p>
          {delta && <p className="mt-[3px] text-[12px] text-muted-foreground">{delta}</p>}
        </>
      )}
    </div>
  );
}

/** A card's short figure: icon for the subject, the figure, and text saying what it means. */
export function MiniStat({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-[13px]">
      <span className="grid size-10 shrink-0 place-items-center rounded-idx bg-primary-soft text-primary">
        <Icon className="size-[19px]" strokeWidth={1.9} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[14.4px] font-semibold text-foreground">{title}</p>
        {description && <p className="mt-px text-[12.2px] text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

/** The skeleton of the figures of the panel. */
export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-2xl border border-border bg-card p-5">
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-7 w-16 animate-pulse rounded bg-muted" />
          <div className="mt-3 h-3 w-28 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

/** A bar with its figure, to compare states or areas; sub-line and trailing note explain it. */
export function MeterRow({
  label,
  value,
  max,
  display,
  hint,
  trailing,
}: {
  label: string;
  value: number;
  max: number;
  display?: string;
  /** The line under the label: what the figure is made of. */
  hint?: ReactNode;
  /** What goes next to the figure: the share of the scale it reaches. */
  trailing?: ReactNode;
}) {
  const percent = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    // On the phone the bar goes under the row: the label needs its width to
    // say what the figure is, and the bar needs its width to say how much
    // of the scale it reaches. From the tablet they share the line.
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-1 text-sm sm:grid-cols-[minmax(0,180px)_1fr_auto] sm:gap-y-0">
      <span className="order-1 min-w-0">
        <span className="block truncate">{label}</span>
        {hint ? (
          <span className="block truncate text-[11.8px] text-muted-foreground">{hint}</span>
        ) : null}
      </span>
      <span className="order-3 col-span-2 h-2 overflow-hidden rounded-full bg-muted sm:order-2 sm:col-span-1">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${percent}%` }}
          aria-hidden
        />
      </span>
      <span className="order-2 text-right font-mono text-xs text-muted-foreground sm:order-3">
        {display ?? value}
        {trailing}
      </span>
    </div>
  );
}
