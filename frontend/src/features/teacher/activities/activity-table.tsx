// The shared pieces of the tables of the teacher.
// Tasks and evaluations are one screen under two names: a segmented toggle, a course filter
// and a table. Both routes use these pieces instead of building it twice.

import type { ReactNode } from "react";

import {
  PanelTable,
  SegmentedControl,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import type { ActivityColumn, SegmentTab } from "@/features/teacher/types";

/** The toggle of the tabs: the work that waits and the work that is done, each with its count. */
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

/** The table of the activities of a teacher: band of ink head, caption for the screen reader. */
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
