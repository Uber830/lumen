import { ClipboardList, Plus, Trash2 } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

import { MemberAvatar } from "@/components/member-avatar";
import {
  Button,
  PanelTable,
  EmptyState,
  TableShell,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import { AssignmentSubjectChips } from "@/features/admin/assignment-subject-chips";
import type { SchoolAssignment } from "@/lib/school/cycles";
import type { SchoolAssignmentsResult } from "@/lib/school/cycles";

type AssignmentGroup = {
  teacherId: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  assignments: SchoolAssignment[];
  visibleMaterialsCount: number;
};

type SubjectsDialog = { teacherId: string; withActions: boolean };

type AssignmentsTableProps = {
  assignments: SchoolAssignmentsResult;
  visibleGroups: AssignmentGroup[];
  subjectsDialog: SubjectsDialog | null;
  setSubjectsDialog: Dispatch<SetStateAction<SubjectsDialog | null>>;
  openCreate: (fixed?: { id: string; name: string }) => void;
  askRemoveAssignment: (assignment: SchoolAssignment) => void;
};

export function AssignmentsTable({
  assignments,
  visibleGroups,
  subjectsDialog,
  setSubjectsDialog,
  openCreate,
  askRemoveAssignment,
}: AssignmentsTableProps) {
  return (
    <>
      {assignments.isError ? (
        <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
          {assignments.error.message}
        </p>
      ) : assignments.isLoading ? (
        <div className="px-[18px] py-4" aria-hidden>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 py-[11px]">
              <span className="h-[11px] w-[190px] animate-pulse rounded bg-muted" />
              <span className="h-[11px] w-[90px] animate-pulse rounded bg-muted" />
              <span className="h-[11px] w-[110px] animate-pulse rounded bg-muted" />
              <span className="h-[18px] w-[92px] animate-pulse rounded-idx bg-muted" />
            </div>
          ))}
        </div>
      ) : (assignments.data?.total ?? 0) === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin asignaciones"
          description="Vincula un docente con un curso y una materia para que tenga acceso al contenido."
          action={
            <Button icon={Plus} onClick={() => openCreate()}>
              Nueva asignación
            </Button>
          }
        />
      ) : (
        <TableShell>
          <PanelTable className="w-full border-collapse">
            <caption className="sr-only">
              Docentes del colegio y las materias que tiene asignadas
            </caption>
            <thead>
              <tr>
                <th scope="col" className={tableHeadClass}>
                  Docente
                </th>
                <th scope="col" className={tableHeadClass}>
                  Materias asignadas
                </th>
                <th scope="col" className={`${tableHeadClass} text-right`}>
                  Material
                </th>
                <th scope="col" className={`${tableHeadClass} text-right`}>
                  Acción
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleGroups.map((group) => (
                <tr key={group.teacherId} className="transition-colors hover:bg-muted">
                  <td className={tableCellClass}>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <MemberAvatar name={group.name} avatarUrl={group.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{group.name}</p>
                        <p className="truncate text-[12px] text-muted-foreground">
                          {group.email ?? "Sin correo"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={tableCellClass}>
                    {/* What the teacher teaches: one chip and the
                        count of the rest, so the person is not
                        repeated and the row does not grow. */}
                    <AssignmentSubjectChips
                      items={group.assignments.map((assignment) => ({
                        id: assignment.id,
                        courseName: assignment.course_name,
                        subjectName: assignment.subject_name,
                      }))}
                      who={group.name}
                      open={subjectsDialog?.teacherId === group.teacherId}
                      onOpenChange={(open) => {
                        if (!open) {
                          setSubjectsDialog(null);
                          return;
                        }
                        setSubjectsDialog({ teacherId: group.teacherId, withActions: false });
                      }}
                      withActions={subjectsDialog?.withActions ?? false}
                      onRemove={(item) => {
                        const assignment = group.assignments.find((one) => one.id === item.id);
                        if (assignment) askRemoveAssignment(assignment);
                      }}
                    />
                  </td>
                  <td
                    className={`${tableCellClass} text-right font-mono text-[12.6px] text-foreground`}
                  >
                    {group.visibleMaterialsCount}
                  </td>
                  <td className={`${tableCellClass} text-right`}>
                    {/* The actions of the row live together: adding
                        a subject and managing the ones it has. */}
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Plus}
                        onClick={() => openCreate({ id: group.teacherId, name: group.name })}
                      >
                        Asignar otra
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        onClick={() =>
                          setSubjectsDialog({ teacherId: group.teacherId, withActions: true })
                        }
                        aria-label={`Quitar las materias de ${group.name}`}
                      >
                        Quitar
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </PanelTable>
        </TableShell>
      )}
    </>
  );
}
