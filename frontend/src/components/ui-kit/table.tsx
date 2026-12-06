import { Children, cloneElement, isValidElement, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The table of the panel: the header stays fixed while it scrolls. */
export function TableShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-x-auto", className)}>{children}</div>;
}

/** Header text that labels a row cell; read from the whole subtree, since it may be sr-only. */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(" ");
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode };
    return textOf(props.children);
  }
  return "";
}

/** Panel table; under 768px rows become cards labelled from the header, so a rename covers both. */
export function PanelTable({ children, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  // The caption can come first, so the header and the body are looked
  // for by their type and not by their position.
  const head = Children.toArray(children).find(
    (child) => isValidElement(child) && child.type === "thead",
  );
  const body = Children.toArray(children).find(
    (child) => isValidElement(child) && child.type === "tbody",
  );
  // The caption describes the table for the screen reader.
  const caption = Children.toArray(children).find(
    (child) => isValidElement(child) && child.type === "caption",
  );

  const labels: string[] = [];
  if (isValidElement(head)) {
    const headProps = head.props as { children?: ReactNode };
    Children.forEach(Children.toArray(headProps.children), (row) => {
      if (!isValidElement(row)) return;
      const rowProps = row.props as { children?: ReactNode };
      Children.forEach(Children.toArray(rowProps.children), (cell) => {
        if (!isValidElement(cell)) return;
        const cellProps = cell.props as { children?: ReactNode };
        labels.push(textOf(cellProps.children).trim());
      });
    });
  }

  const labelledBody = isValidElement(body)
    ? cloneElement(
        body as React.ReactElement<{ children?: ReactNode }>,
        undefined,
        (() => {
          const rows = Children.toArray((body.props as { children?: ReactNode }).children);
          return Children.map(rows, (row) => {
            if (!isValidElement(row)) return row;
            const rowProps = row.props as { children?: ReactNode };
            const cells = Children.toArray(rowProps.children);
            let index = 0;
            const labelled = Children.map(cells, (cell) => {
              if (!isValidElement(cell)) return cell;
              const cellProps = cell.props as { "data-label"?: string };
              const label = labels[index] ?? cellProps["data-label"];
              index += 1;
              return cloneElement(cell as React.ReactElement<Record<string, unknown>>, {
                "data-label": label,
              });
            });
            return cloneElement(
              row as React.ReactElement<Record<string, unknown>>,
              undefined,
              labelled,
            );
          });
        })(),
      )
    : body;

  return (
    <table {...props}>
      {caption}
      {head}
      {labelledBody}
    </table>
  );
}

export const tableHeadClass =
  "sticky top-0 z-[1] border-b border-border bg-[var(--head-bg)] px-[14px] py-[11px] text-left font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--head-fg)]";

export const tableCellClass =
  "border-b border-border px-[14px] py-[13px] text-[13.4px] align-middle";

/**
 * The skeleton of a table: it has the shape of the real table, so the
 * page does not jump when the data arrives.
 */
export function SkeletonRows({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-2 p-4" aria-hidden>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4">
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <div
              key={columnIndex}
              className="h-4 animate-pulse rounded bg-muted"
              style={{
                width: columnIndex === 0 ? "34%" : `${Math.max(10, 60 - columnIndex * 8)}%`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
