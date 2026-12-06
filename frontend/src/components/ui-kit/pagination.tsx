import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The page numbers to show: all of them when there are few, and a
 * window around the current one when there are many.
 */
function pageNumbers(page: number, pageCount: number): number[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index + 1);

  const start = Math.min(Math.max(page - 2, 1), pageCount - 4);
  return Array.from({ length: 5 }, (_, index) => start + index);
}

/** Footer of a long list: rows shown and paging; hidden when everything fits in one page. */
export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
  always = false,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** Shows the foot on one page too: server-cut lists say so, and the admin sees the cut. */
  always?: boolean;
}) {
  if (total === 0 || (pageCount <= 1 && !always)) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center gap-3.5 border-t border-border bg-secondary px-4 py-3 text-[12.6px] text-muted-foreground">
      <span>
        Mostrando{" "}
        <b className="font-semibold text-foreground">
          {from}–{to}
        </b>{" "}
        de <b className="font-semibold text-foreground">{total}</b>
      </span>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Página anterior"
          className="grid size-[30px] place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-input hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft className="size-[13px]" strokeWidth={1.9} aria-hidden />
          <span className="sr-only">Anterior</span>
        </button>
        {pageNumbers(page, pageCount).map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => onPageChange(number)}
            aria-current={number === page ? "page" : undefined}
            aria-label={`Ir a la página ${number}`}
            className={cn(
              "grid size-[30px] place-items-center rounded-lg border font-mono text-[12.4px] transition-colors",
              number === page
                ? "border-primary bg-primary text-white"
                : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
            )}
          >
            {number}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Página siguiente"
          className="grid size-[30px] place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-input hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight className="size-[13px]" strokeWidth={1.9} aria-hidden />
          <span className="sr-only">Siguiente</span>
        </button>
        <span className="sr-only" aria-live="polite">
          Página {page} de {pageCount}
        </span>
      </div>
    </div>
  );
}
