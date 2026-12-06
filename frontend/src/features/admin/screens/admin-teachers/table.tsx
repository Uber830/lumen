import { Plus, UserRoundX } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import {
  Button,
  PanelTable,
  Chip,
  EmptyState,
  Pagination,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { SelectBox } from "@/features/admin/bulk-bar";
import { CourseSubjectChips, type CourseSubjectItem } from "@/features/admin/course-subject-chips";
import type { SchoolMemberRow } from "@/lib/school/community";
import type { SchoolTeachersResult } from "@/lib/school/community";
import { formatShortDate } from "@/lib/school/material";

type TeachersTableProps = {
  teachers: SchoolTeachersResult;
  picked: string[];
  setPicked: Dispatch<SetStateAction<string[]>>;
  setOpen: Dispatch<SetStateAction<boolean>>;
  setSelectedTeacher: Dispatch<SetStateAction<SchoolMemberRow | null>>;
  setPage: Dispatch<SetStateAction<number>>;
  courseSubjectsOf: (teacher: SchoolMemberRow) => CourseSubjectItem[];
};

export function TeachersTable({
  teachers,
  picked,
  setPicked,
  setOpen,
  setSelectedTeacher,
  setPage,
  courseSubjectsOf,
}: TeachersTableProps) {
  return (
    <>
      {teachers.isError ? (
        <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
          {teachers.error.message}
        </p>
      ) : teachers.isLoading ? (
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
      ) : (teachers.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={UserRoundX}
          title="Sin resultados"
          description="Ajusta los filtros o registra al primer docente del colegio."
          action={
            <Button icon={Plus} onClick={() => setOpen(true)}>
              Nuevo docente
            </Button>
          }
        />
      ) : (
        <>
          <TableShell>
            <PanelTable className="w-full border-collapse">
              <caption className="sr-only">
                Docentes del colegio, con su curso, su acceso y su estado
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={`${tableHeadClass} w-[38px]`}>
                    <SelectBox
                      checked={
                        (teachers.data?.items.length ?? 0) > 0 &&
                        picked.length === teachers.data?.items.length
                      }
                      onChange={(checked) =>
                        setPicked(
                          checked
                            ? (teachers.data?.items ?? []).map((row) => row.membership_id)
                            : [],
                        )
                      }
                      label="Seleccionar todos los docentes"
                    />
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Docente
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Curso · Materia
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Ingreso
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Acceso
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
                {(teachers.data?.items ?? []).map((teacher) => (
                  <tr key={teacher.membership_id} className="transition-colors hover:bg-muted">
                    <td className={tableCellClass}>
                      <SelectBox
                        checked={picked.includes(teacher.membership_id)}
                        onChange={(checked) =>
                          setPicked((current) =>
                            checked
                              ? [...current, teacher.membership_id]
                              : current.filter((id) => id !== teacher.membership_id),
                          )
                        }
                        label={`Seleccionar a ${teacher.full_name ?? "el docente"}`}
                      />
                    </td>
                    <td className={tableCellClass}>
                      <p className="font-medium text-foreground">{teacher.full_name ?? "—"}</p>
                      <p className="text-[12px] text-muted-foreground">
                        {teacher.email ?? "Sin correo"}
                      </p>
                    </td>
                    <td className={tableCellClass}>
                      <CourseSubjectChips
                        items={courseSubjectsOf(teacher)}
                        who={teacher.full_name ?? "el docente"}
                      />
                    </td>
                    <td className={`${tableCellClass} font-mono text-[12.4px] text-foreground`}>
                      {formatShortDate(teacher.joined_at)}
                    </td>
                    <td className={tableCellClass}>
                      <Chip tone={teacher.access === "activado" ? "ok" : "warn"} dot>
                        {teacher.access === "activado" ? "Activado" : "Sin activar"}
                      </Chip>
                    </td>
                    <td className={tableCellClass}>
                      <Chip tone={teacher.status === "activo" ? "teal" : "muted"} dot>
                        {teacher.status === "activo" ? "Activo" : "Inactivo"}
                      </Chip>
                    </td>
                    <td className={`${tableCellClass} text-right`}>
                      <Button variant="ghost" size="sm" onClick={() => setSelectedTeacher(teacher)}>
                        Gestionar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </PanelTable>
          </TableShell>

          <Pagination
            page={teachers.data?.page ?? 1}
            pageCount={teachers.data?.pages ?? 0}
            total={teachers.data?.total ?? 0}
            pageSize={teachers.data?.per_page ?? 10}
            onPageChange={setPage}
          />
        </>
      )}
    </>
  );
}
