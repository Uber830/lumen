import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The card of the panel: the title, what it is about and the body. */
export function SectionCard({
  title,
  description,
  actions,
  leading,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  /** What goes before the title: a link to the screen of the block. */
  leading?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border bg-card", className)}>
      {(title || actions || leading) && (
        <div className="flex items-center gap-3 border-b border-border px-[18px] py-[15px]">
          {leading}
          <div className="min-w-0">
            {title && (
              <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
            )}
            {description && (
              <p className="mt-px text-[12.5px] text-muted-foreground">{description}</p>
            )}
          </div>
          {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn("px-[18px] py-[18px]", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Card list rows; the last one drops its rule so the list ends where the content ends. */
export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("flex flex-col", className)}>{children}</ul>;
}

export function RowLine({
  title,
  detail,
  children,
  className,
}: {
  title: ReactNode;
  detail?: ReactNode;
  /** What goes at the right of the row: a figure, a chip, a control. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex items-center gap-4 border-b border-border py-3 last:border-b-0",
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[13.3px] font-medium text-foreground">{title}</span>
        {detail && <span className="mt-px block text-[12px] text-muted-foreground">{detail}</span>}
      </span>
      {children ? (
        <span className="flex shrink-0 items-center gap-2 text-[12px] text-muted-foreground">
          {children}
        </span>
      ) : null}
    </li>
  );
}

/** A card whose body folds away; the title is the toggle, the content returns as it was left. */
export function CollapsibleCard({
  title,
  description,
  open,
  onToggle,
  children,
  className,
}: {
  title: string;
  description?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border bg-card", className)}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-[18px] py-[15px] text-left transition-colors hover:bg-muted"
      >
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
          {description && (
            <p className="mt-px text-[12.5px] text-muted-foreground">{description}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
          strokeWidth={1.9}
          aria-hidden
        />
      </button>
      {open && <div className="px-[18px] py-[18px]">{children}</div>}
    </section>
  );
}
