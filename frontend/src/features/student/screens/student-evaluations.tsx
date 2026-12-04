// =============================================================================
// The evaluations of the student.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
//
// An evaluation is not a task: it is answered inside the app, with a timer
// and a single opportunity. So it has its own screen and its own words:
// "Rendir" and no "Entregar", "En revisión" and no "Entregada". The two
// lists never share a row, so a task never reads as an exam.
// =============================================================================

import { useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, ClipboardCheck, Clock, Loader2, Play, X } from "lucide-react";

import {
  Button,
  Chip,
  Pagination,
  EmptyState,
  PageHeader,
  PanelTable,
  SearchField,
  SectionCard,
  SelectField,
  TableShell,
  Toolbar,
  tableCellClass,
  tableHeadClass,
} from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { EvaluationResult } from "@/features/student/evaluation-result";
import { EvaluationRunner } from "@/features/student/evaluation-runner";
import {
  useAttemptReview,
  useStudentEvaluations,
  type StudentEvaluation,
} from "@/features/student/use-evaluations";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { usePaginated } from "@/lib/use-paginated";

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-CO");
}

/**
 * The state of an evaluation for the student.
 *
 * The words are the ones of an exam, not the ones of a delivery: the
 * student answers, renders and waits for the review.
 */
type EvaluationState = "pendiente" | "en_curso" | "en_revision" | "calificada" | "vencida";

function stateOf(evaluation: StudentEvaluation): EvaluationState {
  const attempt = evaluation.attempt;
  if (!attempt) return "pendiente";
  if (attempt.status === "in_progress") return "en_curso";
  if (attempt.status === "submitted") return "en_revision";
  if (attempt.status === "graded") return "calificada";
  return "vencida";
}

/** The state of an evaluation, in the words and the tone of the reader. */
function statusOf(state: EvaluationState): {
  label: string;
  tone: "ok" | "warn" | "danger" | "info" | "muted";
} {
  switch (state) {
    case "en_curso":
      return { label: "En curso", tone: "warn" };
    case "en_revision":
      return { label: "En revisión", tone: "info" };
    case "calificada":
      return { label: "Calificada", tone: "ok" };
    case "vencida":
      return { label: "Venció", tone: "danger" };
    default:
      return { label: "Pendiente", tone: "muted" };
  }
}

/** The order of the evaluations: the ones that are due first come first. */
function dueValue(dueAt: string | null): number {
  if (!dueAt) return Number.POSITIVE_INFINITY;
  const time = new Date(dueAt).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

export function Evaluaciones() {
  const { session } = useRouteContext({ from: "/estudiante/evaluaciones" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);

  // The subject the list is filtered by lives in the address: the filter
  // can arrive from "Mis materias" and the reader can change it here.
  const navigate = useNavigate({ from: "/estudiante/evaluaciones" });
  const { materia } = useSearch({ from: "/estudiante/evaluaciones" });
  const subjectId = materia ?? "all";

  const evaluations = useStudentEvaluations(schoolId, studentId);
  const subjects = useMySubjects(schoolId, studentId);

  const rows = useMemo(
    () =>
      [...(evaluations.data ?? [])].sort(
        (a, b) => dueValue(a.due_at) - dueValue(b.due_at) || a.title.localeCompare(b.title),
      ),
    [evaluations.data],
  );

  const subjectOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const subject of subjects.items) names.set(subject.id, subject.subject_name);
    for (const row of rows) {
      if (!names.has(row.course_subject_id)) names.set(row.course_subject_id, row.subject_name);
    }
    return [...names.entries()].map(([id, name]) => ({ id, name }));
  }, [subjects.items, rows]);

  // The name of the subject the list is filtered by, when it is filtered.
  const filteredSubject = subjectOptions.find((option) => option.id === subjectId) ?? null;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (subjectId !== "all" && row.course_subject_id !== subjectId) return false;
      if (!needle) return true;
      return (
        row.title.toLowerCase().includes(needle) || row.subject_name.toLowerCase().includes(needle)
      );
    });
  }, [rows, query, subjectId]);

  // The evaluation whose result is being read, and the sheet of it: the
  // questions, the answers of the student and the truth, when the teacher
  // already closed it.
  const result = rows.find((row) => row.id === resultId) ?? null;
  const review = useAttemptReview(result?.attempt?.id ?? null);

  // The list is cut in pages, the same way the lists of the admin are.
  const page = usePaginated(visible);

  if (!schoolId || !studentId) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">No hay colegio activo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu cuenta no está asociada a un colegio.
        </p>
      </div>
    );
  }

  const active = rows.find((row) => row.id === activeId) ?? null;
  if (active) {
    return <EvaluationRunner evaluation={active} onExit={() => setActiveId(null)} />;
  }

  const pending = rows.filter((evaluation) => {
    const state = stateOf(evaluation);
    return state === "pendiente" || state === "en_curso";
  });
  const done = rows.filter((evaluation) => {
    const state = stateOf(evaluation);
    return state === "calificada" || state === "en_revision";
  });

  return (
    <>
      <PageHeader
        title="Evaluaciones"
        subtitle="Los exámenes que te asignan tus docentes. Los respondes dentro de la plataforma."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar por evaluación o materia"
            label="Buscar por evaluación o materia"
            className="w-full max-w-[280px]"
          />

          <SelectField
            value={subjectId}
            onChange={(value) => {
              void navigate({
                to: "/estudiante/evaluaciones",
                search: value === "all" ? {} : { materia: value },
              });
            }}
            label="Filtrar por materia"
            options={[
              { id: "all", label: "Todas las materias" },
              ...subjectOptions.map((subject) => ({ id: subject.id, label: subject.name })),
            ]}
          />

          {filteredSubject ? (
            <span className="inline-flex items-center gap-1.5 rounded-idx bg-primary-soft px-[9px] py-[3px] text-[11.8px] font-medium text-primary">
              {filteredSubject.name}
              <button
                type="button"
                onClick={() => void navigate({ to: "/estudiante/evaluaciones", search: {} })}
                className="inline-flex items-center rounded-idx hover:bg-primary/10"
                title="Ver las evaluaciones de todas las materias"
              >
                <X className="size-3.5" aria-hidden />
                <span className="sr-only">Quitar el filtro de materia</span>
              </button>
            </span>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            {pending.length > 0 ? <Chip tone="warn">{pending.length} por rendir</Chip> : null}
            <Chip tone="muted">{rows.length} evaluaciones</Chip>
          </div>
        </Toolbar>

        {evaluations.isLoading ? (
          <div className="px-[18px] py-4" aria-hidden>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-4 py-[11px]">
                <span className="h-[11px] w-[200px] animate-pulse rounded bg-muted" />
                <span className="h-[11px] w-[130px] animate-pulse rounded bg-muted" />
                <span className="h-[18px] w-[84px] animate-pulse rounded-idx bg-muted" />
              </div>
            ))}
          </div>
        ) : evaluations.error ? (
          <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
            {evaluations.error.message}
          </p>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No hay evaluaciones asignadas"
            description="Cuando tus docentes publiquen un examen, aparecerá aquí con su fecha y su tiempo de duración."
          />
        ) : (
          <>
            <TableShell>
              <PanelTable className="w-full border-collapse">
                <caption className="sr-only">
                  Las evaluaciones de tus docentes, con su fecha y su estado
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={tableHeadClass}>
                      Evaluación
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Materia
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Vence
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
                  {page.visible.map((row) => {
                    const state = stateOf(row);
                    const status = statusOf(state);
                    const attempt = row.attempt;
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-muted">
                        <td className={tableCellClass}>
                          <p className="font-medium text-foreground">{row.title}</p>
                          {row.duration_minutes ? (
                            <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
                              <Clock className="size-3" aria-hidden />
                              {row.duration_minutes} min
                            </p>
                          ) : null}
                        </td>
                        <td className={tableCellClass}>
                          {[row.course_name, row.subject_name].filter(Boolean).join(" - ")}
                        </td>
                        <td className={`${tableCellClass} font-mono text-[12.6px]`}>
                          {formatDate(row.due_at)}
                        </td>
                        <td className={tableCellClass}>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Chip tone={status.tone} dot>
                              {status.label}
                            </Chip>
                            {state === "calificada" && attempt?.score !== null && attempt ? (
                              <span className="font-mono text-[12.6px] text-foreground">
                                {Number(attempt.score).toFixed(1)}
                                {attempt.max_score !== null
                                  ? ` / ${Number(attempt.max_score)}`
                                  : ""}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className={`${tableCellClass} text-right`}>
                          {state === "pendiente" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setActiveId(row.id)}
                              title="Rendir la evaluación"
                            >
                              <Play className="size-3.5" aria-hidden /> Rendir
                            </Button>
                          ) : state === "en_curso" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setActiveId(row.id)}
                              title="Continuar la evaluación"
                            >
                              <Loader2 className="size-3.5" aria-hidden /> Continuar
                            </Button>
                          ) : (
                            <Button variant="ghost" size="sm" onClick={() => setResultId(row.id)}>
                              Ver resultado
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </PanelTable>
            </TableShell>

            {visible.length === 0 ? (
              <p className="px-[18px] py-6 text-[13px] text-muted-foreground">
                Ninguna evaluación coincide con la búsqueda.
              </p>
            ) : null}

            <Pagination
              page={page.page}
              pageCount={page.pageCount}
              total={page.total}
              pageSize={page.pageSize}
              onPageChange={page.setPage}
            />
          </>
        )}
      </SectionCard>

      {done.length > 0 ? (
        <p className="mt-4 flex items-start gap-2 text-[12.5px] text-muted-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          Las preguntas abiertas las corrige tu docente: el puntaje final aparece en Calificaciones.
        </p>
      ) : null}

      {/* The result of an evaluation the student already answered. */}
      <Dialog
        open={result !== null}
        onOpenChange={(next) => (next ? undefined : setResultId(null))}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{result?.title ?? "Evaluación"}</DialogTitle>
            <DialogDescription>
              {[result?.course_name, result?.subject_name].filter(Boolean).join(" - ")}
            </DialogDescription>
          </DialogHeader>

          {review.isLoading ? (
            <p className="text-[13.4px] text-muted-foreground">Cargando tu resultado...</p>
          ) : review.error ? (
            <p role="alert" className="text-[13.4px] text-destructive">
              {review.error.message}
            </p>
          ) : review.data ? (
            <EvaluationResult
              items={review.data.items}
              graded={review.data.graded}
              score={review.data.attempt.score}
              maxScore={review.data.attempt.max_score}
            />
          ) : null}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setResultId(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
