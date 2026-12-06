import { ClipboardList, GraduationCap, Link2 } from "lucide-react";
import type { Dispatch, FormEvent, SetStateAction } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Select, type SelectOption } from "@/components/select-field";
import { Button } from "@/components/ui-kit";
import type { useCreateTeacherAssignment } from "@/features/academics/hooks";

type AssignmentFormDialogProps = {
  formOpen: boolean;
  setFormOpen: Dispatch<SetStateAction<boolean>>;
  fixedTeacher: { id: string; name: string } | null;
  setFixedTeacher: Dispatch<SetStateAction<{ id: string; name: string } | null>>;
  teacherId: string;
  setTeacherId: Dispatch<SetStateAction<string>>;
  teacherOptions: SelectOption[];
  noTeachers: boolean;
  courseSubjectId: string;
  setCourseSubjectId: Dispatch<SetStateAction<string>>;
  courseSubjectOptions: SelectOption[];
  noCourseSubjects: boolean;
  createAssignment: ReturnType<typeof useCreateTeacherAssignment>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  pending: boolean;
};

export function AssignmentFormDialog({
  formOpen,
  setFormOpen,
  fixedTeacher,
  setFixedTeacher,
  teacherId,
  setTeacherId,
  teacherOptions,
  noTeachers,
  courseSubjectId,
  setCourseSubjectId,
  courseSubjectOptions,
  noCourseSubjects,
  createAssignment,
  onSubmit,
  pending,
}: AssignmentFormDialogProps) {
  return (
    <>
      {/* The form lives in a modal: the list of the assignments does not
          move when the admin opens it. */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setFixedTeacher(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[16px]">
              {fixedTeacher ? `Asignar otra materia a ${fixedTeacher.name}` : "Nueva asignación"}
            </DialogTitle>
            <DialogDescription>
              La asignación habilita el acceso del docente al material de esa materia.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-3" onSubmit={onSubmit}>
            <div className="grid gap-3 md:grid-cols-2">
              {fixedTeacher ? (
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Docente
                  </span>
                  <div className="mt-1.5 rounded-idx border border-input bg-secondary px-3 py-2 text-[13px] font-medium">
                    {fixedTeacher.name}
                  </div>
                  <span className="mt-1.5 block text-xs text-muted-foreground">
                    El docente de la fila: la materia es la que se elige.
                  </span>
                </label>
              ) : (
                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Docente
                  </span>
                  <div className="mt-1.5">
                    <Select
                      value={teacherId}
                      onChange={setTeacherId}
                      options={teacherOptions}
                      placeholder={noTeachers ? "No hay docentes" : "Elige un docente"}
                      emptyLabel="Todavía no hay docentes en el colegio"
                    />
                  </div>
                </label>
              )}
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Curso · Materia
                </span>
                <div className="mt-1.5">
                  <Select
                    value={courseSubjectId}
                    onChange={setCourseSubjectId}
                    options={courseSubjectOptions}
                    placeholder={
                      noCourseSubjects ? "No hay materias de cursos" : "Elige curso y materia"
                    }
                    emptyLabel="Todavía no hay materias ofrecidas en los cursos"
                  />
                </div>
              </label>
            </div>

            {noTeachers && (
              <p className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning-foreground">
                <GraduationCap className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Todavía no hay docentes. Crea uno desde <strong>Docentes</strong> para poder
                  asignarlo.
                </span>
              </p>
            )}

            {noCourseSubjects && (
              <p className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning-foreground">
                <ClipboardList className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  No hay materias ofrecidas en los cursos. Vas a <strong>Cursos y materias</strong>{" "}
                  para crear una y ofrecerla en un curso.
                </span>
              </p>
            )}

            {createAssignment.error && (
              <p role="alert" className="text-[13px] text-destructive">
                {createAssignment.error.message}
              </p>
            )}

            <DialogFooter>
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setFixedTeacher(null);
                }}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                icon={Link2}
                disabled={pending || !teacherId || !courseSubjectId}
              >
                {pending ? "Guardando..." : "Asignar la materia"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
