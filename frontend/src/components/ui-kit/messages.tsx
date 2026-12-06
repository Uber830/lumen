import { Info } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A note inside a card; the tone says why it is there and the icon says it without colour. */
type CalloutTone = "info" | "success" | "warning" | "danger";

const calloutTones: Record<CalloutTone, string> = {
  info: "border-primary/30 bg-primary-soft text-foreground",
  success: "border-success/30 bg-success-soft text-foreground",
  warning: "border-warning/30 bg-warning-soft text-foreground",
  danger: "border-destructive/30 bg-destructive-soft text-foreground",
};

const calloutIconTones: Record<CalloutTone, string> = {
  info: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-destructive",
};

export function Callout({
  tone = "info",
  icon: Icon = Info,
  title,
  children,
  className,
}: {
  tone?: CalloutTone;
  icon?: LucideIcon;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex gap-[11px] rounded-idx border px-[15px] py-[13px] text-[13.2px]",
        calloutTones[tone],
        className,
      )}
    >
      <Icon
        className={cn("mt-px size-[17px] shrink-0", calloutIconTones[tone])}
        strokeWidth={1.9}
        aria-hidden
      />
      <div className="min-w-0">
        {title && <b className="mb-[2px] block font-semibold">{title}</b>}
        {children}
      </div>
    </div>
  );
}

/** The empty state: icon, cause and way out — never a blank rectangle. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-6 py-11 text-center text-muted-foreground">
      {Icon && (
        <span className="mx-auto mb-3.5 grid size-12 place-items-center rounded-idx bg-secondary">
          <Icon className="size-[22px]" strokeWidth={1.9} aria-hidden />
        </span>
      )}
      <b className="mb-[5px] block text-[14.5px] font-semibold text-foreground">{title}</b>
      {description && <p className="mx-auto max-w-[52ch] text-[13px]">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/**
 * A short message inside a card, for the lists that are empty but do
 * not need a whole empty state.
 */
export function EmptyHint({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
