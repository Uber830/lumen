import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, Chip, EmptyState, PageHeader, SectionCard, Toolbar } from "@/components/ui-kit";
import { StatusBadge } from "@/components/status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { ActivityTable, SegmentedTabs } from "@/features/teacher/activities/activity-table";
import { Field, SelectInput, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useTaskSubmissionsSummary } from "@/features/teacher/use-task-submissions";
import { useCreateTask, useTasks } from "@/lib/storage/hooks";
import type { ActivityColumn, SegmentTab } from "@/features/teacher/types";

export const Route = createFileRoute("/docente/tareas")({
  head: () => ({
    meta: [
      { title: "Tareas — Lumen" },
      {
        name: "description",
        content: "Las tareas que creás para tus cursos, con las entregas que esperan por nota.",
      },
      { property: "og:title", content: "Tareas — Lumen" },
      {
        property: "og:description",
        content:
          "Publicá una tarea, seguí las entregas y calificá lo que tus estudiantes entregaron.",
      },
    ],
  }),
  component: Tareas,
});

/** The date of a due date, as the table shows it. */
function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-CO");
}

/** An average with the comma of the language. */
function averageLabel(average: number | null): string {
  if (average === null) return "—";
  return average.toFixed(1).replace(".", ",");
}

const COLUMNS: ActivityColumn[] = [
  { header: "Tarea" },
  { header: "Curso", width: "120px" },
  { header: "Entregas", width: "140px" },
  { header: "Vence", width: "110px" },
  { header: "Notas", width: "140px" },
  { header: "Estado", width: "130px" },
  { header: "", width: "160px" },
];

export function Tareas() {
  const { session } = useRouteContext({ from: "/docente/tareas" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const tasks = useTasks(schoolId);
  const createTask = useCreateTask(schoolId ?? "");

  const [tab, setTab] = useState("pending");
  const [course, setCourse] = useState("all");
  const [open, setOpen] = useState(false);

  // The course subject of a task, with the names the table shows.
  const byCourseSubject = useMemo(
    () => new Map(myCourseSubjects.items.map((item) => [item.id, item])),
    [myCourseSubjects.items],
  );

  // The tasks of the course subjects the teacher teaches.
  const myTasks = useMemo(
    () => (tasks.data ?? []).filter((task) => byCourseSubject.has(task.course_subject_id)),
    [tasks.data, byCourseSubject],
  );

  const taskIds = useMemo(() => myTasks.map((task) => task.id), [myTasks]);
  const submissions = useTaskSubmissionsSummary(taskIds);

  const courses = useMemo(
    () => [...new Set(myCourseSubjects.items.map((item) => item.course_name))],
    [myCourseSubjects.items],
  );

  // A task is graded when every delivery of it has a grade.
  const gradedTasks = useMemo(
    () => myTasks.filter((task) => task.total_submissions > 0 && task.pending_submissions === 0),
    [myTasks],
  );
  const pendingTasks = useMemo(
    () => myTasks.filter((task) => !(task.total_submissions > 0 && task.pending_submissions === 0)),
    [myTasks],
  );

  const tabs: SegmentTab[] = [
    { id: "pending", label: "Por calificar", count: pendingTasks.length },
    { id: "graded", label: "Calificadas", count: gradedTasks.length },
  ];

  const visible = useMemo(() => {
    const base = tab === "graded" ? gradedTasks : pendingTasks;
    return base.filter((task) => {
      const label = byCourseSubject.get(task.course_subject_id);
      if (course !== "all" && label?.course_name !== course) return false;
      return true;
    });
  }, [tab, pendingTasks, gradedTasks, byCourseSubject, course]);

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
      <PageHeader
        title="Tareas"
        subtitle="Las tareas que creás para tus cursos: consignas, fecha de entrega y puntaje. Tus estudiantes las entregan dentro de la app y vos las calificás."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} />

          <select
            value={course}
            onChange={(event) => setCourse(event.target.value)}
            aria-label="Filtrar por curso"
            className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
          >
            <option value="all">Todos los cursos</option>
            {courses.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <div className="ml-auto flex items-center gap-2.5">
            <Chip tone="muted">{visible.length} tareas</Chip>
            <Button icon={Plus} onClick={() => setOpen(true)}>
              Nueva tarea
            </Button>
          </div>
        </Toolbar>

        {tasks.isLoading ? (
          <p className="px-[18px] py-6 text-sm text-muted-foreground">Cargando tus tareas...</p>
        ) : tasks.isError ? (
          <p role="alert" className="px-[18px] py-6 text-sm text-destructive">
            {tasks.error.message}
          </p>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={tab === "graded" ? "Nada calificado todavía" : "No hay tareas por calificar"}
            description={
              tab === "graded"
                ? "Cuando califiques una entrega, la tarea queda acá con su nota."
                : "Esta lista se llena cuando tus estudiantes entregan: ahí ves qué respondieron y qué está mal."
            }
          />
        ) : (
          <ActivityTable
            caption="Las tareas de tus cursos, con las entregas que esperan por nota."
            columns={COLUMNS}
            rows={visible.map((task) => {
              const label = byCourseSubject.get(task.course_subject_id);
              const summary = submissions.byTask[task.id];
              const graded = summary?.graded ?? task.total_submissions - task.pending_submissions;
              const total = summary?.total ?? task.total_submissions;
              const isPending = task.pending_submissions > 0;
              const isGraded = total > 0 && !isPending;

              return [
                <span key="tarea" className="block">
                  <span className="block font-medium">{task.title}</span>
                  <span className="block text-[12px] text-muted-foreground">
                    {label?.subject_name ?? task.course_subject_label}
                  </span>
                </span>,
                <span key="curso" className="text-muted-foreground">
                  {label?.course_name ?? "—"}
                </span>,
                <span key="entregas">
                  <span className="font-mono">{total}</span>
                  {isPending ? (
                    <span className="ml-1.5 text-[12px] text-warning">
                      · {task.pending_submissions} sin nota
                    </span>
                  ) : null}
                </span>,
                <span key="vence" className="text-muted-foreground">
                  {formatDate(task.due_at)}
                </span>,
                <span key="notas">
                  <span className="font-mono">
                    {graded} de {total}
                  </span>
                  <span className="ml-1.5 text-[12px] text-muted-foreground">
                    {summary?.average !== undefined && summary.average !== null
                      ? `prom. ${averageLabel(summary.average)}`
                      : "sin notas"}
                  </span>
                </span>,
                <span key="estado">
                  {isPending ? (
                    <StatusBadge tone="warning">Por calificar</StatusBadge>
                  ) : isGraded ? (
                    <StatusBadge tone="success">Calificada</StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">Sin entregas</StatusBadge>
                  )}
                </span>,
                <span key="acciones" className="flex items-center gap-3">
                  <Link
                    to="/docente/materia"
                    className="text-[13px] font-semibold text-primary hover:underline"
                  >
                    Ver
                  </Link>
                  {isPending ? (
                    <Link
                      to="/docente/materia"
                      className="text-[13px] font-semibold text-primary hover:underline"
                    >
                      Calificar {task.pending_submissions}
                    </Link>
                  ) : null}
                </span>,
              ];
            })}
          />
        )}
      </SectionCard>

      <NewTaskDialog
        open={open}
        onClose={() => setOpen(false)}
        courseSubjects={myCourseSubjects.items}
        onCreate={async (input) => {
          await createTask.mutateAsync(input);
          setOpen(false);
        }}
        pending={createTask.isPending}
        error={createTask.error?.message ?? null}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// The form of a new task
// ---------------------------------------------------------------------------

function NewTaskDialog({
  open,
  onClose,
  courseSubjects,
  onCreate,
  pending,
  error,
}: {
  open: boolean;
  onClose: () => void;
  courseSubjects: { id: string; course_name: string; subject_name: string }[];
  onCreate: (input: {
    title: string;
    course_subject_id: string;
    description: string | null;
    due_at: string | null;
    max_score: number | null;
  }) => Promise<void>;
  pending: boolean;
  error: string | null;
}) {
  const [title, setTitle] = useState("");
  const [courseSubjectId, setCourseSubjectId] = useState("");
  const [description, setDescription] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [maxScore, setMaxScore] = useState("");

  const selected = courseSubjects.find((item) => item.id === courseSubjectId) ?? courseSubjects[0];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !selected) return;
    await onCreate({
      title: title.trim(),
      course_subject_id: selected.id,
      description: description.trim() || null,
      due_at: dueAt ? new Date(dueAt).toISOString() : null,
      max_score: maxScore ? Number(maxScore) : null,
    });
    setTitle("");
    setDescription("");
    setDueAt("");
    setMaxScore("");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva tarea</DialogTitle>
          <DialogDescription>
            Es contenido tuyo: la ven solo tus estudiantes, la entregan y vos la calificás.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <Field label="Título">
            <TextInput
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ejercicios de ecuaciones de primer grado"
            />
          </Field>

          <Field label="Materia">
            <SelectInput
              value={selected?.id ?? ""}
              onChange={(event) => setCourseSubjectId(event.target.value)}
              disabled={courseSubjects.length === 0}
            >
              {courseSubjects.length === 0 ? <option value="">Sin materias</option> : null}
              {courseSubjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.subject_name} · {item.course_name}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Consigna" hint="Se muestra tal cual en la app del estudiante.">
            <TextArea
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Qué debe hacer el estudiante y cómo lo entrega"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vence">
              <TextInput
                type="date"
                value={dueAt}
                onChange={(event) => setDueAt(event.target.value)}
              />
            </Field>

            <Field label="Puntaje máximo" hint="La escala del colegio es de 0 a 5.">
              <TextInput
                type="number"
                min={0}
                step="0.1"
                value={maxScore}
                onChange={(event) => setMaxScore(event.target.value)}
                placeholder="5"
              />
            </Field>
          </div>

          {error ? (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !title.trim() || !selected}>
              {pending ? "Creando..." : "Crear tarea"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
