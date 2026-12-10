import type { Dispatch, FormEvent, SetStateAction } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Select } from "@/components/select-field";
import { Button } from "@/components/ui-kit";
import type { CourseSubjectsResult } from "@/features/academics/hooks";
import type { InviteUserMutation } from "@/lib/users/invitations";

type TeacherCreateDialogProps = {
  open: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
  onCreate: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  fullName: string;
  setFullName: Dispatch<SetStateAction<string>>;
  username: string;
  setUsername: Dispatch<SetStateAction<string>>;
  newCourseSubjectId: string;
  setNewCourseSubjectId: Dispatch<SetStateAction<string>>;
  courseSubjects: CourseSubjectsResult;
  invite: InviteUserMutation;
};

export function TeacherCreateDialog({
  open,
  setOpen,
  onCreate,
  fullName,
  setFullName,
  username,
  setUsername,
  newCourseSubjectId,
  setNewCourseSubjectId,
  courseSubjects,
  invite,
}: TeacherCreateDialogProps) {
  return (
    <>
      {/* The form lives in a modal: the list of the teachers does not
          move when the admin opens it. */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nuevo docente</DialogTitle>
            <DialogDescription>
              Entra con el acceso pendiente hasta que le asignes un curso.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-3" onSubmit={onCreate}>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Nombre completo
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Lucia Ferreyra"
                className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Usuario
              </span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={40}
                pattern="[a-z0-9._-]{3,40}"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="lucia.ferreyra"
                className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Minúsculas, números, punto, guion y guion bajo. Es con este texto que la persona
                entra.
              </p>
            </label>
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Curso y materia
              </span>
              <div className="mt-1.5">
                <Select
                  value={newCourseSubjectId}
                  onChange={setNewCourseSubjectId}
                  options={(courseSubjects.data ?? []).map((courseSubject) => ({
                    value: courseSubject.id,
                    label: `${courseSubject.course_name} · ${courseSubject.subject_name}`,
                  }))}
                  placeholder="7° A · Matemáticas"
                  emptyLabel="Todavía no hay materias ofrecidas en los cursos"
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Sin asignación el docente entra con el acceso pendiente.
              </p>
            </label>
            {invite.error && (
              <p role="alert" className="text-[13px] text-destructive">
                {invite.error.message}
              </p>
            )}
            <DialogFooter>
              <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={invite.isPending}>
                {invite.isPending ? "Creando..." : "Crear docente"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
