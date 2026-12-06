import { GraduationCap, Plus } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import {
  Button,
  Chip,
  EmptyState,
  Pagination,
  PanelTable,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { SelectBox } from "@/features/admin/bulk-bar";
import { type SchoolMemberRow } from "@/lib/school/community";
import { formatShortDate } from "@/lib/school/material";

import type { StudentsQuery } from "./types";

type StudentsListProps = {
  students: StudentsQuery;
  picked: string[];
  setPicked: Dispatch<SetStateAction<string[]>>;
  setSelectedStudent: Dispatch<SetStateAction<SchoolMemberRow | null>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setPage: Dispatch<SetStateAction<number>>;
};

const StudentsList = ({
  students,
  picked,
  setPicked,
  setSelectedStudent,
  setOpen,
  setPage,
}: StudentsListProps) => (
  <>
    {students.isError ? (
      <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
        {students.error.message}
      </p>
    ) : students.isLoading ? (
      <div className="px-[18px] py-4" aria-hidden>
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-4 py-[11px]">
            <span className="h-[11px] w-[180px] animate-pulse rounded bg-muted" />
            <span className="h-[11px] w-[150px] animate-pulse rounded bg-muted" />
            <span className="h-[11px] w-[90px] animate-pulse rounded bg-muted" />
            <span className="h-[18px] w-[74px] animate-pulse rounded-idx bg-muted" />
          </div>
        ))}
      </div>
    ) : (students.data?.items.length ?? 0) === 0 ? (
      <EmptyState
        icon={GraduationCap}
        title="Sin resultados"
        description="Ajusta los filtros o matricula al primer estudiante del colegio."
        action={
          <Button icon={Plus} onClick={() => setOpen(true)}>
            Nuevo estudiante
          </Button>
        }
      />
    ) : (
      <>
        <TableShell>
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">
              Estudiantes del colegio, con su curso, su acceso y su promedio
            </caption>
            <thead>
              <tr>
                <th scope="col" className={`${tableHeadClass} w-[38px]`}>
                  <SelectBox
                    checked={
                      (students.data?.items.length ?? 0) > 0 &&
                      picked.length === students.data?.items.length
                    }
                    onChange={(checked) =>
                      setPicked(
                        checked ? (students.data?.items ?? []).map((row) => row.membership_id) : [],
                      )
                    }
                    label="Seleccionar todos los estudiantes"
                  />
                </th>
                <th scope="col" className={tableHeadClass}>
                  Estudiante
                </th>
                <th scope="col" className={tableHeadClass}>
                  Curso
                </th>
                <th scope="col" className={tableHeadClass}>
                  Ingreso
                </th>
                <th scope="col" className={tableHeadClass}>
                  Acceso
                </th>
                <th scope="col" className={`${tableHeadClass} text-right`}>
                  Promedio
                </th>
                <th scope="col" className={tableHeadClass}>
                  Estado
                </th>
                <th scope="col" className={`${tableHeadClass} text-right`}>
                  Acción
                </th>
              </tr>
            </thead>
            <tbody>
              {(students.data?.items ?? []).map((student) => (
                <tr key={student.membership_id} className="transition-colors hover:bg-muted">
                  <td className={tableCellClass}>
                    <SelectBox
                      checked={picked.includes(student.membership_id)}
                      onChange={(checked) =>
                        setPicked((current) =>
                          checked
                            ? [...current, student.membership_id]
                            : current.filter((id) => id !== student.membership_id),
                        )
                      }
                      label={`Seleccionar a ${student.full_name ?? "el estudiante"}`}
                    />
                  </td>
                  <td className={tableCellClass}>
                    <p className="font-medium text-foreground">{student.full_name ?? "—"}</p>
                    <p className="text-[12px] text-muted-foreground">
                      {student.email ?? "Sin correo"}
                    </p>
                  </td>
                  <td className={tableCellClass}>
                    {student.courses.length > 0 ? (
                      student.courses.join(" · ")
                    ) : (
                      <span className="text-muted-foreground">Sin curso</span>
                    )}
                  </td>
                  <td className={`${tableCellClass} font-mono text-[12.4px] text-foreground`}>
                    {formatShortDate(student.joined_at)}
                  </td>
                  <td className={tableCellClass}>
                    <Chip tone={student.access === "activado" ? "ok" : "warn"} dot>
                      {student.access === "activado" ? "Activado" : "Sin activar"}
                    </Chip>
                  </td>
                  <td
                    className={`${tableCellClass} text-right font-mono text-[12.6px] text-foreground`}
                  >
                    {student.average === null || student.average === undefined
                      ? "—"
                      : student.average.toFixed(2)}
                  </td>
                  <td className={tableCellClass}>
                    <Chip tone={student.status === "activo" ? "teal" : "muted"} dot>
                      {student.status === "activo" ? "Activo" : "Inactivo"}
                    </Chip>
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedStudent(student)}>
                      Gestionar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </PanelTable>
        </TableShell>

        <Pagination
          page={students.data?.page ?? 1}
          pageCount={students.data?.pages ?? 0}
          total={students.data?.total ?? 0}
          pageSize={students.data?.per_page ?? 10}
          onPageChange={setPage}
        />
      </>
    )}
  </>
);

export { StudentsList };
