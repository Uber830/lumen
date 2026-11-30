// =============================================================================
// The pieces of a file: the zone where the file is chosen and the row
// that shows the one that was chosen.
// -----------------------------------------------------------------------------
// The zone is the same in every module that accepts a file: a dashed
// frame, the icon of the upload, the name of the file and the promise of
// what the server accepts. The row that follows is the file itself: its
// type in a square of its own, its name and how heavy it is.
// =============================================================================

import { Upload } from "lucide-react";
import { useRef } from "react";

import { fileSizeLabel } from "@/features/teacher/activities/file-format";
import { cn } from "@/lib/utils";

/**
 * The zone where the file is chosen.
 *
 * It is a button, not a drop target that only works with the mouse:
 * the keyboard reaches it and the file picker opens with the same key.
 */
export function FileDrop({
  fileName,
  hint,
  accept,
  onSelect,
  className,
}: {
  /** The name of the file that was chosen, if there is one. */
  fileName?: string | null;
  /** What the server accepts. */
  hint?: string;
  accept?: string;
  onSelect: (file: File) => void;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className={cn("rounded-idx border border-border", className)}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex w-full items-center gap-[11px] rounded-idx bg-muted/30 px-[14px] py-[13px] text-left transition-colors hover:border-primary/45 hover:bg-primary-soft/40"
      >
        <Upload className="size-[19px] shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
        <span className="min-w-0">
          <span className="block truncate text-[12.8px] font-medium">
            {fileName || "Adjuntar un archivo"}
          </span>
          {hint ? <span className="block text-[11.6px] text-muted-foreground">{hint}</span> : null}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onSelect(file);
          // The same file can be chosen again after it is removed.
          event.target.value = "";
        }}
      />
    </div>
  );
}

/** The row of the file that was chosen. */
export function FileChip({
  name,
  size,
  type,
  detail,
  className,
}: {
  name: string;
  /** The size of the file, in bytes. */
  size?: number;
  /** The type of the file, for the square that names it. */
  type?: string;
  /** What the file is, next to its name. */
  detail?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-[11px] rounded-idx border border-border bg-muted/30 px-3 py-[10px]",
        className,
      )}
    >
      <span className="grid size-[34px] shrink-0 place-items-center rounded-idx bg-secondary font-mono text-[10px] font-medium text-muted-foreground">
        {type ?? "FILE"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{name}</span>
        <span className="block truncate text-[11.6px] text-muted-foreground">
          {detail}
          {size !== undefined ? `${detail ? " · " : ""}${fileSizeLabel(size)}` : ""}{" "}
        </span>
      </span>
    </div>
  );
}
