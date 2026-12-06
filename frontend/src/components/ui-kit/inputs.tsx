import type { ReactNode } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Table tabs as a segmented control, not a dropdown: states show at once, each with its count. */
type SegmentOption = {
  id: string;
  label: string;
  count?: number;
};

export function SegmentedControl({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: SegmentOption[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex items-center gap-1 rounded-idx border border-border bg-muted p-1",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-idx px-3 py-1.5 text-[12.6px] font-medium transition-colors",
            value === option.id
              ? "bg-card text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
          {option.count !== undefined && (
            <span className="font-mono text-[11.6px]">{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Table toolbar: search, filters, counter; the panel's search lives here, not in the top bar. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2.5 border-b border-border bg-card px-[18px] py-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The search field of a toolbar. */
export function SearchField({
  value,
  onChange,
  placeholder = "Buscar",
  className,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  label?: string;
}) {
  return (
    <label className={cn("flex h-9 items-center gap-2 rounded-idx bg-card px-3", className)}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinecap="round"
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span className="sr-only">{label ?? placeholder}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
    </label>
  );
}

/** Toolbar filter: list drawn in the panel, type-ahead + arrows kept, announced as a combobox. */
export function SelectField({
  value,
  onChange,
  options,
  label,
  className,
}: {
  /** What is chosen right now. */
  value: string;
  /** The reader chose something else. */
  onChange: (value: string) => void;
  /** The choices. The first one is usually the one that filters nothing. */
  options: { id: string; label: string }[];
  /** What the filter is about, for the reader who cannot see it. */
  label: string;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn("w-auto min-w-[9rem]", className)}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
