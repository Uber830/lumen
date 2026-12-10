// The bulk creation of the students of a grade: the administrator picks the grade
// and writes the names, one per line. The backend answers with the credentials
// of each one.

import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Select } from "@/components/select-field";
import type { SelectOption } from "@/components/select-field";
import { Button } from "@/components/ui-kit";
import {
  parseNames,
  useBulkCreateStudents,
  type BulkStudentCreated,
  type BulkStudentInput,
} from "@/lib/school/bulk";

export function BulkStudentsDialog({
  open,
  setOpen,
  courseOptions,
  onCreated,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  courseOptions: SelectOption[];
  onCreated: (rows: BulkStudentCreated[], courseId: string) => void;
}) {
  const bulk = useBulkCreateStudents();

  const [courseId, setCourseId] = useState("");
  const [names, setNames] = useState("");

  const students: BulkStudentInput[] = parseNames(names).map((full_name) => ({ full_name }));
  const ready = courseId !== "" && students.length > 0;

  function reset() {
    setCourseId("");
    setNames("");
    bulk.reset();
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    try {
      const result = await bulk.mutateAsync({ course_id: courseId, students });
      onCreated(result.created, courseId);
      reset();
      setOpen(false);
    } catch {
      // Surfaced below through bulk.error.
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        setOpen(next);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Alta masiva de estudiantes</DialogTitle>
          <DialogDescription>
            Elige el grado y escribe los nombres, uno por línea. Cada estudiante entra con su
            usuario y su PIN.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-3" onSubmit={onSubmit}>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Curso
            </span>
            <div className="mt-1.5">
              <Select
                value={courseId}
                onChange={setCourseId}
                options={courseOptions}
                placeholder="Elige el grado"
                emptyLabel="Todavía no hay cursos"
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Todos los estudiantes de la lista quedan matriculados en este grado.
            </p>
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Nombres
            </span>
            <textarea
              required
              rows={8}
              value={names}
              onChange={(event) => setNames(event.target.value)}
              placeholder={"Ana Restrepo\nMateo Rojas\nLucia Ferreyra"}
              className="mt-1.5 w-full rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {students.length === 0
                ? "Un nombre por línea."
                : `${students.length} estudiante(s). El usuario se arma con el nombre.`}
            </p>
          </label>

          {bulk.error && (
            <p role="alert" className="text-[13px] text-destructive">
              {bulk.error.message}
            </p>
          )}

          <DialogFooter>
            <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!ready || bulk.isPending}>
              {bulk.isPending ? "Creando..." : "Crear estudiantes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
