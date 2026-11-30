// =============================================================================
// The shared pieces of the tables of the teacher.
// -----------------------------------------------------------------------------
// The tasks and the evaluations are the same screen with another name:
// a segmented toggle, a filter by course and a table. These pieces are
// that screen, so they live here and both routes use them.
// =============================================================================

import type { ReactNode } from "react";

import {
  PanelTable,
  SegmentedControl,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import type { ActivityColumn, SegmentTab } from "@/features/teacher/types";

/**
 * The toggle of the tabs of a table.
 *
 * The two tabs of the table of the teacher are the work that waits and the
 * work that is done, so the count of each one is on the button.
 */
export function SegmentedTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: SegmentTab[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <SegmentedControl
      options={tabs}
      value={value}
      onChange={onChange}
      ariaLabel="Estado de las actividades"
    />
  );
}

/**
 * The table of the activities of a teacher.
 *
 * The head is the band of ink of the design system and the caption
 * describes the table for the screen reader.
 */
export function ActivityTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: ActivityColumn[];
  rows: ReactNode[][];
}) {
  return (
    <TableShell>
      <PanelTable className="w-full border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={tableHeadClass}
                style={column.width ? { width: column.width } : undefined}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, rowIndex) => (
            <tr key={rowIndex} className="transition-colors hover:bg-primary-soft">
              {cells.map((cell, cellIndex) => (
                <td key={cellIndex} className={tableCellClass}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </PanelTable>
    </TableShell>
  );
}
