// =============================================================================
// The tasks of the student.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
// =============================================================================

import { useRouteContext } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ClipboardList } from "lucide-react";

import {
  Button,
  Chip,
  EmptyState,
  PageHeader,
  PanelTable,
  SearchField,
  SectionCard,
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
import { EvaluationRunner } from "@/features/student/evaluation-runner";
import { SubmissionDialog } from "@/features/student/submission-dialog";
import type { StudentWorkRow } from "@/features/student/types";
import { useStudentEvaluations } from "@/features/student/use-evaluations";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { useTasks } from "@/lib/storage/hooks";
import type { TaskSubmission } from "@/lib/storage/types";
import type { EvaluationAttempt } from "@/lib/api/types";

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-CO");
}

/** The state of a delivery of a task, in the words the reader knows. */
function taskStatus(submission: TaskSubmission | undefined): {
  label: string;
  tone: StudentWorkRow["statusTone"];
} {
  if (!submission) return { label: "Pendiente", tone: "warn" };
  if (submission.status === "draft") return { label: "Borrador", tone: "muted" };
  if (submission.status === "submitted") return { label: "Entregada", tone: "info" };
  if (submission.status === "graded") return { label: "Calificada", tone: "ok" };
  return { label: "Devuelta", tone: "danger" };
}

/** The state of an attempt of an evaluation. */
function evaluationStatus(attempt: EvaluationAttempt | null): {
  label: string;
  tone: StudentWorkRow["statusTone"];
} {
  if (!attempt) return { label: "Pendiente", tone: "warn" };
  if (attempt.status === "in_progress") return { label: "En curso", tone: "warn" };
  if (attempt.status === "submitted") return { label: "En revisión", tone: "info" };
  if (attempt.status === "graded") return { label: "Calificada", tone: "ok" };
  return { label: "Venció", tone: "danger" };
}

/** The order of the works: the ones that are due first come first. */
function dueValue(dueAt: string | null): number {
  if (!dueAt) return Number.POSITIVE_INFINITY;
  const time = new Date(dueAt).getTime();
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

export function Tareas() {
  const { session } = useRouteContext({ from: "/estudiante/tareas" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const [query, setQuery] = useState("");
  const [subjectId, setSubjectId] = useState("all");
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [activeEvaluationId, setActiveEvaluationId] = useState<string | null>(null);
  const [resultEvaluationId, setResultEvaluationId] = useState<string | null>(null);

  const tasks = useTasks(schoolId);
  const submissions = useMySubmissions(schoolId);
  const evaluations = useStudentEvaluations(schoolId, studentId);
  const subjects = useMySubjects(schoolId, studentId);

  const submissionByTaskId = useMemo(
    () => new Map((submissions.data ?? []).map((submission) => [submission.task_id, submission])),
    [submissions.data],
  );

  const rows = useMemo<StudentWorkRow[]>(() => {
    const list: StudentWorkRow[] = [];

    for (const task of tasks.data ?? []) {
      const submission = submissionByTaskId.get(task.id);
      const status = taskStatus(submission);
      list.push({
        id: task.id,
        title: task.title,
        kind: "Tarea",
        subject: task.course_subject_label,
        courseSubjectId: task.course_subject_id,
        dueAt: task.due_at,
        delivered: Boolean(submission && submission.status !== "draft"),
        hasFile: Boolean(submission?.file_path),
        statusLabel: status.label,
        statusTone: status.tone,
      });
    }

    for (const evaluation of evaluations.data ?? []) {
      const status = evaluationStatus(evaluation.attempt);
      list.push({
        id: evaluation.id,
        title: evaluation.title,
        kind: "Evaluación",
        // The same label the tasks carry: the course and the subject, so
        // the column reads the same way in every row of the table.
        subject: [evaluation.course_name, evaluation.subject_name].filter(Boolean).join(" - "),
        courseSubjectId: evaluation.course_subject_id,
        dueAt: evaluation.due_at,
        delivered: Boolean(
          evaluation.attempt &&
          evaluation.attempt.status !== "in_progress" &&
          evaluation.attempt.status !== "expired",
        ),
        hasFile: false,
        statusLabel: status.label,
        statusTone: status.tone,
      });
    }

    return list.sort(
      (a, b) => dueValue(a.dueAt) - dueValue(b.dueAt) || a.title.localeCompare(b.title),
    );
  }, [tasks.data, evaluations.data, submissionByTaskId]);

  const subjectOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const subject of subjects.items) names.set(subject.id, subject.subject_name);
    for (const row of rows) {
      if (!names.has(row.courseSubjectId)) names.set(row.courseSubjectId, row.subject);
    }
    return [...names.entries()].map(([id, name]) => ({ id, name }));
  }, [subjects.items, rows]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (subjectId !== "all" && row.courseSubjectId !== subjectId) return false;
      if (!needle) return true;
      return row.title.toLowerCase().includes(needle) || row.subject.toLowerCase().includes(needle);
    });
  }, [rows, query, subjectId]);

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

  const activeEvaluation = evaluations.data?.find((row) => row.id === activeEvaluationId) ?? null;
  if (activeEvaluation) {
    return (
      <EvaluationRunner evaluation={activeEvaluation} onExit={() => setActiveEvaluationId(null)} />
    );
  }

  const openTask = (tasks.data ?? []).find((task) => task.id === openTaskId) ?? null;
  const openSubmission = openTask ? (submissionByTaskId.get(openTask.id) ?? null) : null;
  const resultEvaluation = evaluations.data?.find((row) => row.id === resultEvaluationId) ?? null;

  return (
    <>
      <PageHeader title="Tareas" subtitle="Trabajos y evaluaciones asignados por tus docentes." />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar por tarea o materia"
            label="Buscar por tarea o materia"
            className="w-full max-w-[280px]"
          />

          <select
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
            aria-label="Filtrar por materia"
            className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
          >
            <option value="all">Todas las materias</option>
            {subjectOptions.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>

          <div className="ml-auto">
            <Chip tone="muted">{rows.length} trabajos</Chip>
          </div>
        </Toolbar>

        {tasks.isLoading || evaluations.isLoading ? (
          <div className="px-[18px] py-4" aria-hidden>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-4 py-[11px]">
                <span className="h-[11px] w-[200px] animate-pulse rounded bg-muted" />
                <span className="h-[11px] w-[130px] animate-pulse rounded bg-muted" />
                <span className="h-[18px] w-[84px] animate-pulse rounded-idx bg-muted" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No hay trabajos asignados"
            description="Cuando tus docentes publiquen una tarea o una evaluación, aparecerán aquí."
          />
        ) : (
          <>
            <TableShell>
              <PanelTable className="w-full border-collapse">
                <caption className="sr-only">
                  Los trabajos y las evaluaciones de tus docentes, con su fecha y su estado
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={tableHeadClass}>
                      Tarea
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
                  {visible.map((row) => (
                    <tr key={`${row.kind}-${row.id}`} className="transition-colors hover:bg-muted">
                      <td className={tableCellClass}>
                        <p className="font-medium text-foreground">{row.title}</p>
                        <p className="text-[12px] text-muted-foreground">
                          {row.kind}
                          {row.hasFile ? " · con archivo" : ""}
                        </p>
                      </td>
                      <td className={tableCellClass}>{row.subject}</td>
                      <td className={`${tableCellClass} font-mono text-[12.6px]`}>
                        {formatDate(row.dueAt)}
                      </td>
                      <td className={tableCellClass}>
                        <Chip tone={row.statusTone} dot>
                          {row.statusLabel}
                        </Chip>
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        {row.kind === "Tarea" ? (
                          <Button variant="ghost" size="sm" onClick={() => setOpenTaskId(row.id)}>
                            {row.delivered ? "Ver entrega" : "Entregar"}
                          </Button>
                        ) : row.delivered ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setResultEvaluationId(row.id)}
                          >
                            Ver entrega
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setActiveEvaluationId(row.id)}
                          >
                            Responder
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </PanelTable>
            </TableShell>

            {visible.length === 0 ? (
              <p className="px-[18px] py-6 text-[13px] text-muted-foreground">
                Ningún trabajo coincide con la búsqueda.
              </p>
            ) : null}
          </>
        )}
      </SectionCard>

      {/* The delivery of a task: the file and the comment. */}
      {openTask ? (
        <SubmissionDialog
          key={openTask.id}
          task={openTask}
          submission={openSubmission}
          schoolId={schoolId}
          onClose={() => setOpenTaskId(null)}
        />
      ) : null}

      {/* The result of an evaluation the student already handed in. */}
      <Dialog
        open={resultEvaluation !== null}
        onOpenChange={(next) => (next ? undefined : setResultEvaluationId(null))}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{resultEvaluation?.title ?? "Evaluación"}</DialogTitle>
            <DialogDescription>
              {resultEvaluation?.subject_name ?? ""} · Tu entrega de esta evaluación.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-[13.4px]">
            <p className="text-muted-foreground">
              Estado:{" "}
              <span className="text-foreground">
                {evaluationStatus(resultEvaluation?.attempt ?? null).label}
              </span>
            </p>
            {resultEvaluation?.attempt?.score !== null &&
            resultEvaluation?.attempt?.score !== undefined ? (
              <p className="font-mono text-[13px]">
                Puntaje: {Number(resultEvaluation.attempt.score)}
                {resultEvaluation.attempt.max_score !== null
                  ? ` / ${Number(resultEvaluation.attempt.max_score)}`
                  : ""}
              </p>
            ) : (
              <p className="text-muted-foreground">
                El puntaje aparece cuando el docente revisa la evaluación.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResultEvaluationId(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
