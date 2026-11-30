import { useRouteContext } from "@tanstack/react-router";
import { FileCheck2, Plus } from "lucide-react";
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
import { EvaluationReview } from "@/features/teacher/activities/evaluation-review";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { usePaginated } from "@/features/teacher/use-paginated";
import { useTeacherEvaluations } from "@/features/teacher/use-evaluations";
import type { ActivityColumn, SegmentTab } from "@/features/teacher/types";

/** The date of a due date, as the table shows it. */
function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-CO");
}

const COLUMNS: ActivityColumn[] = [
  { header: "Evaluación" },
  { header: "Curso", width: "120px" },
  { header: "Entregas", width: "120px" },
  { header: "Vence", width: "110px" },
  { header: "Preguntas", width: "110px" },
  { header: "Estado", width: "130px" },
  { header: "", width: "160px" },
];

export function Evaluaciones() {
  const { session } = useRouteContext({ from: "/docente/evaluaciones/" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const evaluations = useTeacherEvaluations(schoolId);

  const [tab, setTab] = useState("pending");
  const [course, setCourse] = useState("all");
  const [query, setQuery] = useState("");
  // La evaluación que se está leyendo, si hay alguna.
  const [reviewId, setReviewId] = useState<string | null>(null);

  const courses = useMemo(
    () => [...new Set(myCourseSubjects.items.map((item) => item.course_name))],
    [myCourseSubjects.items],
  );

  // The state of an evaluation comes from its attempts: the ones that
  // are not graded yet are work that waits.
  const gradedEvaluations = useMemo(
    () =>
      evaluations.items.filter(
        (evaluation) => evaluation.attempts > 0 && evaluation.pending_attempts === 0,
      ),
    [evaluations.items],
  );
  const pendingEvaluations = useMemo(
    () =>
      evaluations.items.filter(
        (evaluation) => evaluation.pending_attempts > 0 || evaluation.attempts === 0,
      ),
    [evaluations.items],
  );

  const tabs: SegmentTab[] = [
    { id: "pending", label: "Por calificar", count: pendingEvaluations.length },
    { id: "graded", label: "Calificadas", count: gradedEvaluations.length },
  ];

  const visible = useMemo(() => {
    const base = tab === "graded" ? gradedEvaluations : pendingEvaluations;
    const search = query.trim().toLowerCase();
    return base.filter((evaluation) => {
      if (course !== "all" && evaluation.course_name !== course) return false;
      if (!search) return true;
      return (
        evaluation.title.toLowerCase().includes(search) ||
        evaluation.subject_name.toLowerCase().includes(search) ||
        evaluation.course_name.toLowerCase().includes(search)
      );
    });
  }, [tab, pendingEvaluations, gradedEvaluations, course, query]);

  // The list is cut in pages, the same way the lists of the admin are.
  const { visible: visibleRows, page, pageCount, total, pageSize, setPage } = usePaginated(visible);

  // La evaluación que se está leyendo.
  const reviewed = useMemo(
    () => evaluations.items.find((item) => item.id === reviewId) ?? null,
    [evaluations.items, reviewId],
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
        title="Evaluaciones"
        subtitle="Las evaluaciones que creás para tus cursos: preguntas con su respuesta correcta y su puntaje. Tus estudiantes las responden dentro de la app y vos calificás las preguntas abiertas."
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
            placeholder="Buscar evaluación"
            label="Buscar evaluación"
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
              {visible.length} {visible.length === 1 ? "evaluación" : "evaluaciones"}
            </Chip>
            {tab === "pending" ? (
              <Button icon={Plus} to="/docente/evaluaciones/nueva">
                Nueva evaluación
              </Button>
            ) : null}
          </div>
        </Toolbar>

        {evaluations.isLoading ? (
          <p className="px-[18px] py-6 text-sm text-muted-foreground">
            Cargando tus evaluaciones...
          </p>
        ) : evaluations.isError ? (
          <p role="alert" className="px-[18px] py-6 text-sm text-destructive">
            {evaluations.error?.message ?? "No se pudieron cargar tus evaluaciones."}
          </p>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title={
              query.trim()
                ? "Sin resultados"
                : tab === "graded"
                  ? "Nada calificado todavía"
                  : "No hay evaluaciones por calificar"
            }
            description={
              query.trim()
                ? "Ninguna evaluación coincide con la búsqueda. Probá con otro texto o quitá el filtro de curso."
                : tab === "graded"
                  ? "Cuando califiques las respuestas abiertas, la evaluación queda acá con su nota."
                  : "Esta lista se llena cuando tus estudiantes responden: ahí ves qué contestaron y qué está mal."
            }
          />
        ) : (
          <ActivityTable
            caption="Las evaluaciones de tus cursos, con las entregas que esperan por nota."
            columns={COLUMNS}
            rows={visibleRows.map((evaluation) => {
              const isPending = evaluation.pending_attempts > 0;
              const isGraded = evaluation.attempts > 0 && !isPending;

              return [
                <span key="evaluacion" className="block">
                  <span className="block font-medium">{evaluation.title}</span>
                  <span className="block text-[12px] text-muted-foreground">
                    {evaluation.subject_name}
                  </span>
                </span>,
                <span key="curso" className="text-muted-foreground">
                  {evaluation.course_name || "—"}
                </span>,
                <span key="entregas">
                  <span className="font-mono">{evaluation.attempts}</span>
                  {isPending ? (
                    <span className="ml-1.5 text-[12px] text-warning">
                      · {evaluation.pending_attempts} sin nota
                    </span>
                  ) : null}
                </span>,
                <span key="vence" className="text-muted-foreground">
                  {formatDate(evaluation.due_at)}
                </span>,
                <span key="preguntas">
                  <span className="font-mono">{evaluation.questions}</span>
                  <span className="ml-1.5 text-[12px] text-muted-foreground">
                    {evaluation.questions === 1 ? "pregunta" : "preguntas"}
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
                  {/* One action, not two: the sheet is the same one. */}
                  <ActionButton onClick={() => setReviewId(evaluation.id)}>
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
        <EvaluationReview
          open
          onClose={() => setReviewId(null)}
          evaluationId={reviewed.id}
          evaluationTitle={reviewed.title}
          courseId={courseIdOf(reviewed.course_subject_id)}
          courseLabel={`${reviewed.course_name} · ${reviewed.subject_name}`}
          schoolId={schoolId}
          description={reviewed.description}
        />
      ) : null}
    </>
  );
}
