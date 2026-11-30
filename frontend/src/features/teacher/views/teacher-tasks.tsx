import { useRouteContext } from "@tanstack/react-router";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import {
  ActionButton,
  Button,
  Chip,
  EmptyState,
  PageHeader,
  Pagination,
  SectionCard,
  SearchField,
  Toolbar,
} from "@/components/ui-kit";
import { StatusBadge } from "@/components/status-badge";
import { ActivityTable, SegmentedTabs } from "@/features/teacher/activities/activity-table";
import { TaskReview } from "@/features/teacher/activities/task-review";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { usePaginated } from "@/features/teacher/use-paginated";
import { useTaskSubmissionsSummary } from "@/features/teacher/use-task-submissions";
import { useTasks } from "@/lib/storage/hooks";
import type { ActivityColumn, SegmentTab } from "@/features/teacher/types";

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
  const { session } = useRouteContext({ from: "/docente/tareas/" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const tasks = useTasks(schoolId);

  const [tab, setTab] = useState("pending");
  const [course, setCourse] = useState("all");
  const [query, setQuery] = useState("");
  // La tarea que se está leyendo, si hay alguna.
  const [reviewId, setReviewId] = useState<string | null>(null);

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
    const search = query.trim().toLowerCase();
    return base.filter((task) => {
      const label = byCourseSubject.get(task.course_subject_id);
      if (course !== "all" && label?.course_name !== course) return false;
      if (!search) return true;
      return (
        task.title.toLowerCase().includes(search) ||
        (label?.subject_name ?? "").toLowerCase().includes(search) ||
        (label?.course_name ?? "").toLowerCase().includes(search)
      );
    });
  }, [tab, pendingTasks, gradedTasks, byCourseSubject, course, query]);

  // The list is cut in pages, the same way the lists of the admin are.
  const { visible: visibleRows, page, pageCount, total, pageSize, setPage } = usePaginated(visible);

  // La tarea que se está leyendo.
  const reviewed = useMemo(
    () => myTasks.find((item) => item.id === reviewId) ?? null,
    [myTasks, reviewId],
  );

  // El curso de cada materia, para el roster de la hoja.
  const courseIdOf = (courseSubjectId: string) =>
    myCourseSubjects.items.find((item) => item.id === courseSubjectId)?.course_id ?? "";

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

          <SearchField
            value={query}
            onChange={(value) => {
              setQuery(value);
              // A new search starts again on the first page.
              setPage(1);
            }}
            placeholder="Buscar tarea"
            label="Buscar tarea"
            className="w-full max-w-[240px]"
          />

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
            <Chip tone="muted">
              {visible.length} {visible.length === 1 ? "tarea" : "tareas"}
            </Chip>
            {tab === "pending" ? (
              <Button icon={Plus} to="/docente/tareas/nueva">
                Nueva tarea
              </Button>
            ) : null}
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
            title={
              query.trim()
                ? "Sin resultados"
                : tab === "graded"
                  ? "Nada calificado todavía"
                  : "No hay tareas por calificar"
            }
            description={
              query.trim()
                ? "Ninguna tarea coincide con la búsqueda. Probá con otro texto o quitá el filtro de curso."
                : tab === "graded"
                  ? "Cuando califiques una entrega, la tarea queda acá con su nota."
                  : "Esta lista se llena cuando tus estudiantes entregan: ahí ves qué respondieron y qué está mal."
            }
          />
        ) : (
          <ActivityTable
            caption="Las tareas de tus cursos, con las entregas que esperan por nota."
            columns={COLUMNS}
            rows={visibleRows.map((task) => {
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
                <span key="acciones" className="flex items-center justify-end gap-1.5">
                  {/*
                    One action, not two: the sheet that opens is the
                    same one, and from there the teacher grades. The
                    label says what waits for them, and the number of
                    deliveries is already in the "Entregas" column.
                  */}
                  <ActionButton onClick={() => setReviewId(task.id)}>
                    {isPending ? "Calificar" : "Ver"}
                  </ActionButton>
                </span>,
              ];
            })}
          />
        )}
        <Pagination
          page={page}
          pageCount={pageCount}
          total={total}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </SectionCard>

      {reviewed ? (
        <TaskReview
          open
          onClose={() => setReviewId(null)}
          taskId={reviewed.id}
          taskTitle={reviewed.title}
          maxScore={reviewed.max_score !== null ? Number(reviewed.max_score) : null}
          attachmentPath={reviewed.attachment_path}
          attachmentName={reviewed.attachment_name}
          attachmentType={reviewed.attachment_type}
          courseId={courseIdOf(reviewed.course_subject_id)}
          courseLabel={(() => {
            const label = byCourseSubject.get(reviewed.course_subject_id);
            return `${label?.course_name ?? ""} · ${label?.subject_name ?? ""}`;
          })()}
          schoolId={schoolId}
          description={reviewed.description}
        />
      ) : null}
    </>
  );
}
