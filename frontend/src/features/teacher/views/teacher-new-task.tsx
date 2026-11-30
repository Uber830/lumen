// =============================================================================
// The module of creation of a task.
// -----------------------------------------------------------------------------
// It is a page of its own, not a dialog: a task is a piece of content
// that the teacher writes, so it deserves the room to write it.
//
// The page has three columns:
//   1. the data of the task (title, course, due date, material),
//   2. what the student will see, live,
//   3. the editor of the consignas and the criteria.
//
// The middle column is the reason for the module: the teacher reads the
// task as the student will read it, without leaving the page.
// =============================================================================

import { useNavigate, useRouteContext } from "@tanstack/react-router";
import { Check, ClipboardList, Eye, FileText } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Callout, ModuleHead, SectionCard } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Field, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { Select } from "@/components/select-field";
import { fileTypeLabel } from "@/features/teacher/activities/file-format";
import { FileChip, FileDrop } from "@/features/teacher/activities/file-pieces";
import { LocalFile } from "@/features/files/local-file";
import { composeTaskDescription } from "@/features/teacher/task-content";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useCreateTask } from "@/lib/storage/hooks";
import { uploadClassContent } from "@/lib/storage/files";

/** Tomorrow, as the first day a task can be due. */
function tomorrowISO(): string {
  const day = new Date();
  day.setDate(day.getDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** The date of today, at the first minute. */
function todayStart(): Date {
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  return day;
}

export function NuevaTarea() {
  const navigate = useNavigate();
  const { session } = useRouteContext({ from: "/docente/tareas/nueva" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const createTask = useCreateTask(schoolId ?? "");

  const [title, setTitle] = useState("");
  const [courseSubjectId, setCourseSubjectId] = useState("");
  const [dueAt, setDueAt] = useState(tomorrowISO());
  const [maxScore, setMaxScore] = useState("");
  const [consignas, setConsignas] = useState("");
  const [criterios, setCriterios] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [faltantes, setFaltantes] = useState<string[]>([]);
  const [fallo, setFallo] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);

  // The course the teacher writes for. The first one is the one the
  // module opens with, the way the prototype opens it.
  const courses = myCourseSubjects.items;
  const selected = useMemo(
    () => courses.find((item) => item.id === courseSubjectId) ?? courses[0] ?? null,
    [courses, courseSubjectId],
  );
  const effectiveCourseSubjectId = selected?.id ?? "";

  /** What is missing to publish the task. */
  const missing = useMemo(() => {
    const list: string[] = [];
    if (!title.trim()) list.push("Falta el título");
    if (!effectiveCourseSubjectId) list.push("Elegí un curso");
    if (!dueAt) list.push("Falta la fecha límite");
    else if (new Date(dueAt) <= todayStart())
      list.push("La fecha límite tiene que ser una fecha futura");
    if (!consignas.trim()) list.push("Faltan las consignas");
    if (!criterios.trim()) list.push("Faltan los criterios de evaluación");
    return list;
  }, [title, effectiveCourseSubjectId, dueAt, consignas, criterios]);

  async function publish() {
    setFaltantes([]);
    setFallo(null);
    if (missing.length > 0) {
      setFaltantes(missing);
      return;
    }

    // The material of the task travels with the task: it is uploaded
    // to the material of the course and the task keeps its path, so
    // every student of the course subject finds it next to the
    // consignas and the teacher reads it again with the delivery.
    let attachment: {
      path: string;
      name: string;
      type: string;
    } | null = null;

    try {
      if (file) {
        const uploaded = await uploadClassContent({
          courseSubjectId: effectiveCourseSubjectId,
          file,
        });
        attachment = {
          path: uploaded.path,
          name: file.name,
          type: file.type || "application/octet-stream",
        };
      }

      await createTask.mutateAsync({
        title: title.trim(),
        course_subject_id: effectiveCourseSubjectId,
        description: composeTaskDescription(consignas, criterios),
        due_at: dueAt ? new Date(`${dueAt}T23:59:00`).toISOString() : null,
        max_score: maxScore ? Number(maxScore) : null,
        attachment_path: attachment?.path ?? null,
        attachment_name: attachment?.name ?? null,
        attachment_type: attachment?.type ?? null,
      });
    } catch (error) {
      // The upload or the publication failed: the teacher is told, and
      // what they wrote stays on the screen.
      setFallo(error instanceof Error ? error.message : "No se pudo publicar la tarea.");
      return;
    }

    await navigate({ to: "/docente/tareas" });
  }

  if (!schoolId) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">No hay colegio activo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu cuenta no está asociada a un colegio.
        </p>
      </div>
    );
  }

  return (
    <>
      <ModuleHead
        note={
          <>
            <ClipboardList className="size-[14px] text-primary" strokeWidth={1.9} aria-hidden />
            <span className="font-medium text-foreground/80">Módulo de creación</span>
          </>
        }
        noteDetail={`· tarea · ${selected?.course_name ?? "sin curso"}`}
        title="Nueva tarea"
        description="Es contenido tuyo: lo publicas aquí lo ven solo tus estudiantes, lo entregan y tú lo calificas."
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate({ to: "/docente/tareas" })}>
              Descartar
            </Button>
            <Button icon={Check} onClick={publish} disabled={createTask.isPending}>
              Publicar tarea
            </Button>
          </>
        }
      />

      {faltantes.length > 0 ? (
        <Callout
          tone="warning"
          icon={ClipboardList}
          title="Faltan cosas para publicar"
          className="mb-4"
        >
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {faltantes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Callout>
      ) : null}

      {createTask.isError ? (
        <Callout tone="danger" title="No se pudo publicar" className="mb-4">
          {createTask.error.message}
        </Callout>
      ) : fallo ? (
        <Callout tone="danger" title="No se pudo publicar" className="mb-4">
          {fallo}
        </Callout>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[330px_300px_minmax(0,1fr)]">
        {/* Columna 1: los datos de la tarea */}
        <div className="lg:col-start-1 lg:row-start-1 xl:col-start-1">
          <SectionCard
            title="Datos de la tarea"
            description="Lo ve el estudiante junto con sus consignas"
          >
            <div className="space-y-4">
              <Field label="Título *" htmlFor="titulo">
                <TextInput
                  id="titulo"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Ejercicios de ecuaciones de primer grado"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Curso *" htmlFor="curso">
                  <Select
                    id="curso"
                    aria-label="Curso"
                    value={effectiveCourseSubjectId}
                    onChange={setCourseSubjectId}
                    disabled={courses.length === 0}
                    emptyLabel="Sin cursos asignados"
                    options={courses.map((item) => ({
                      value: item.id,
                      label: item.course_name,
                      hint: item.subject_name,
                    }))}
                    className="w-full"
                  />
                </Field>

                <Field label="Fecha límite *" htmlFor="fecha" hint="Solo fechas futuras.">
                  <TextInput
                    id="fecha"
                    type="date"
                    value={dueAt}
                    min={tomorrowISO()}
                    onChange={(event) => setDueAt(event.target.value)}
                  />
                </Field>
              </div>

              <Field
                label="Puntaje máximo"
                htmlFor="puntaje"
                hint="Dejalo vacío si la tarea no se califica con puntos."
              >
                <TextInput
                  id="puntaje"
                  type="number"
                  min={0}
                  value={maxScore}
                  onChange={(event) => setMaxScore(event.target.value)}
                  placeholder="Sin puntaje"
                />
              </Field>

              <Field
                label="Material adjunto"
                hint="La hoja con los ejercicios o actividades que el estudiante resuelve."
              >
                <FileDrop
                  fileName={file?.name ?? null}
                  hint="PDF, documento o imagen · hasta 50 MB"
                  accept="application/pdf,.doc,.docx,.txt,image/*"
                  onSelect={setFile}
                />
              </Field>
            </div>
          </SectionCard>
        </div>

        {/* Columna 2: lo que ve el estudiante */}
        <div className="lg:col-start-1 lg:row-start-2 xl:col-start-2 xl:row-start-1">
          <SectionCard title="Qué ve el estudiante" description="Así le llega la tarea">
            <div className="space-y-3">
              <Callout tone="info" icon={FileText}>
                {consignas.trim() || "Aún no has escrito las consignas."}
              </Callout>
              <Callout tone="success" icon={Check}>
                {criterios.trim() || "Aún no has escrito los criterios de evaluación."}
              </Callout>
              {file ? (
                <>
                  <FileChip
                    name={file.name}
                    size={file.size}
                    type={fileTypeLabel(file)}
                    detail="el material que le llega al estudiante"
                  />
                  <Button variant="outline" size="xs" icon={Eye} onClick={() => setPreview(true)}>
                    Ver el documento
                  </Button>
                </>
              ) : null}
            </div>
          </SectionCard>
        </div>

        {/* Columna 3: el editor */}
        <div className="lg:col-start-2 lg:row-start-1 xl:col-start-3 xl:row-start-1">
          <SectionCard
            title="Consignas y criterios"
            description="El contenido que entregas a tus estudiantes"
          >
            <div className="space-y-4">
              <Field
                label="Consignas *"
                htmlFor="consignas"
                hint="Se muestra tal cual en la app del estudiante."
              >
                <TextArea
                  id="consignas"
                  rows={5}
                  value={consignas}
                  onChange={(event) => setConsignas(event.target.value)}
                  placeholder="Qué debe hacer el estudiante y cómo lo entrega"
                />
              </Field>

              <Field
                label="Criterios de evaluación *"
                htmlFor="criterios"
                hint="Le sirve al estudiante para saber cómo se califica."
              >
                <TextArea
                  id="criterios"
                  rows={5}
                  value={criterios}
                  onChange={(event) => setCriterios(event.target.value)}
                  placeholder="Con qué se revisa: procedimiento, argumentación, presentación…"
                />
              </Field>

              <Button variant="outline" icon={Eye} onClick={() => setPreview(true)}>
                Vista del estudiante
              </Button>
            </div>
          </SectionCard>
        </div>
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Así ve la tarea el estudiante</DialogTitle>
            <DialogDescription>
              Sin el material interno: así le llega al curso, dentro de la app.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <Callout tone="info" icon={FileText}>
              {consignas.trim() || "Aún no hay consignas."}
            </Callout>
            <Callout tone="success" icon={Check}>
              {criterios.trim() || "Aún no hay criterios de evaluación."}
            </Callout>
            {file ? (
              <div className="grid gap-2">
                <p className="font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                  El material que recibe
                </p>
                <LocalFile file={file} />
              </div>
            ) : null}
            <p className="text-[12px] text-muted-foreground">
              La entrega la hace el estudiante dentro de la app; vos la calificás cuando la veas.
            </p>
          </div>

          <DialogFooter>
            <Button variant="primary" onClick={() => setPreview(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
