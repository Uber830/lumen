import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Screen shortcuts; each says what it opens and what it is for, so nobody has to guess. */
export type ActionItem = {
  to: string;
  label: string;
  hint: string;
  icon: LucideIcon;
};

export function ActionList({ items, className }: { items: ActionItem[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-2", className)}>
      {items.map((item) => (
        <li key={item.to}>
          <Link
            to={item.to}
            className="flex items-center gap-[11px] rounded-idx border border-border bg-secondary px-[10px] py-[9px] transition-colors hover:border-input"
          >
            <item.icon className="size-[17px] shrink-0 opacity-85" strokeWidth={1.9} aria-hidden />
            <span className="min-w-0 flex-1 text-left">
              <b className="block text-[13.2px] font-medium text-foreground">{item.label}</b>
              <span className="block text-[11.6px] text-muted-foreground">{item.hint}</span>
            </span>
            <ChevronRight
              className="size-[15px] shrink-0 text-muted-foreground"
              strokeWidth={1.9}
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A row link to another view, in the accent colour: it is a link, not a button. */
export function LinkAction({
  to,
  children,
  title,
}: {
  to: string;
  children: ReactNode;
  /** What the link does, for the reader who cannot see it. */
  title?: string;
}) {
  return (
    <Link
      to={to}
      title={title}
      className="inline-flex items-center gap-1.5 rounded-idx px-[9px] py-1 text-[12.8px] font-semibold text-primary transition-colors hover:bg-primary-soft"
    >
      {children}
    </Link>
  );
}

/** A row button in LinkAction's clothes: it opens a sheet over the list, not another view. */
export function ActionButton({
  children,
  onClick,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="inline-flex items-center gap-1.5 rounded-idx px-[9px] py-1 text-[12.8px] font-semibold text-primary transition-colors hover:bg-primary-soft"
    >
      {children}
    </button>
  );
}
