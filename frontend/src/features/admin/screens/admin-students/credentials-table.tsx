// The credentials of the students just created, in a table that prints. The PIN is
// shown once: the administrator prints the sheet and hands it over in person.

import { Printer, X } from "lucide-react";

import {
  Button,
  PanelTable,
  SectionCard,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import type { BulkStudentCreated } from "@/lib/school/bulk";

export function CredentialsTable({
  rows,
  courseLabel,
  onHide,
}: {
  rows: BulkStudentCreated[];
  /** The grade the students belong to. */
  courseLabel: string;
  onHide: () => void;
}) {
  if (rows.length === 0) return null;

  return (
    <SectionCard
      title="Credenciales de acceso"
      description={`${rows.length} estudiantes de ${courseLabel}. Los PIN se muestran una sola vez: imprimí la hoja y entregala con las tarjetas.`}
      actions={
        <>
          <Button variant="outline" size="sm" icon={Printer} onClick={() => window.print()}>
            Imprimir
          </Button>
          <Button variant="ghost" size="sm" icon={X} onClick={onHide}>
            Ocultar
          </Button>
        </>
      }
      bodyClassName="p-0"
      className="print:border-0 print:shadow-none"
    >
      <TableShell>
        <PanelTable className="w-full border-collapse">
          <caption className="sr-only">Credenciales de acceso de los estudiantes creados</caption>
          <thead>
            <tr>
              <th scope="col" className={tableHeadClass}>
                Estudiante
              </th>
              <th scope="col" className={tableHeadClass}>
                Usuario
              </th>
              <th scope="col" className={tableHeadClass}>
                PIN
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.user_id}>
                <td className={tableCellClass}>{row.full_name}</td>
                <td className="font-mono text-[12.4px]">{row.username}</td>
                <td className="font-mono text-[12.4px]">{row.pin}</td>
              </tr>
            ))}
          </tbody>
        </PanelTable>
      </TableShell>
    </SectionCard>
  );
}
