// The sheet of credentials: the paper the school hands to its people. The PIN travels only in
// the answer that creates the account, so the administrator prints the sheet and gives it in
// person. The teachers and the students share it, because the sheet is the same: the school,
// the name, the role, the username and the PIN.

import { Printer, X } from "lucide-react";
import { useEffect } from "react";

import {
  Button,
  PanelTable,
  SectionCard,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";

import { CopyButton } from "./access-data";

/** The class the body wears while the sheet is on screen: only it prints. */
const PRINT_BODY_CLASS = "printing-credentials";

export type CredentialRow = {
  /** The name of the person. */
  fullName: string;
  /** The role in the school: "Docente", "Estudiante"... */
  role: string;
  /** The text the person signs in with. */
  username: string;
  /** The PIN, in clear. It is shown only once. */
  pin: string;
};

export function CredentialSheet({
  rows,
  schoolName,
  subject,
  onHide,
}: {
  rows: CredentialRow[];
  /** The school of every row: the session of the administrator carries it. */
  schoolName: string;
  /** What the sheet holds: "docentes", "estudiantes"... */
  subject: string;
  onHide: () => void;
}) {
  // While the sheet is on screen, the print shows the sheet alone: the rest of the panel stays
  // in the page but does not go to the paper.
  const printing = rows.length > 0;
  useEffect(() => {
    if (!printing) return;
    document.body.classList.add(PRINT_BODY_CLASS);
    return () => document.body.classList.remove(PRINT_BODY_CLASS);
  }, [printing]);

  if (!printing) return null;

  return (
    <div data-print-target>
      <SectionCard
        title="Credenciales de acceso"
        description={`${rows.length} ${subject} de ${schoolName}. El PIN se muestra una sola vez: imprimí la hoja y entregala en persona.`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={Printer}
              className="print:hidden"
              onClick={() => window.print()}
            >
              Imprimir
            </Button>
            <Button variant="ghost" size="sm" icon={X} className="print:hidden" onClick={onHide}>
              Ocultar
            </Button>
          </>
        }
        bodyClassName="p-0"
        className="print:rounded-none print:border-0 print:shadow-none"
      >
        <TableShell className="print:overflow-visible">
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">
              Credenciales de acceso: colegio, nombre, rol, usuario y PIN
            </caption>
            <thead>
              <tr>
                <th scope="col" className={tableHeadClass}>
                  Colegio
                </th>
                <th scope="col" className={tableHeadClass}>
                  Nombre
                </th>
                <th scope="col" className={tableHeadClass}>
                  Rol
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
                <tr key={row.username}>
                  <td className={tableCellClass}>{schoolName}</td>
                  <td className={tableCellClass}>{row.fullName}</td>
                  <td className={tableCellClass}>{row.role}</td>
                  <td className="font-mono text-[12.4px]">{row.username}</td>
                  <td className="font-mono text-[12.4px]">
                    <span className="inline-flex items-center gap-2">
                      {row.pin}
                      <CopyButton value={row.pin} prompt="Copiá el PIN:" className="print:hidden" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </PanelTable>
        </TableShell>
      </SectionCard>
    </div>
  );
}
