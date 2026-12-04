// =============================================================================
// The home of the student.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
//
// The figures of the day are the ones the student can act on: how they
// are doing, what they still owe and what they have to read. A task and
// an evaluation are counted apart and the total says how many of each
// there are, so neither one is mistaken for the other.
//
// The home is the place of the work that is owed. The material of the
// subjects is not here: the card that showed it ("Continúa donde lo
// dejaste") promised a reading that it did not do, and the material is
// not a debt of the student. The screen of the material exists and works
// (`/estudiante/materiales`), but the student does not get into it from
// here while the feature waits for its moment.
// =============================================================================

import { useRouteContext } from "@tanstack/react-router";
import { useMemo } from "react";
import { BookOpen, Clock, GraduationCap } from "lucide-react";

import {
  ButtonLink,
  Chip,
  EmptyHint,
  PageHeader,
  SectionCard,
  StatCard,
} from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  averageOfPeriod,
  currentPeriodName,
  pendingTasks,
  urgencyOf,
} from "@/features/student/student-data";
import { useStudentEvaluations } from "@/features/student/use-evaluations";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { formatNumber } from "@/lib/format";
import { useStudentGrades } from "@/lib/grades/student";
import { useLibrary } from "@/lib/library/library";
import { useTasks } from "@/lib/storage/hooks";

/** The first name, for a friendly greeting. */
function firstName(fullName: string | null | undefined): string {
  if (!fullName) return "";
  return fullName.trim().split(/\s+/)[0] ?? "";
}

export function StudentHome() {
  const { session } = useRouteContext({ from: "/estudiante/" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const tasks = useTasks(schoolId);
  const submissions = useMySubmissions(schoolId);
  const evaluations = useStudentEvaluations(schoolId, studentId);
  const grades = useStudentGrades(schoolId, studentId);
  const periods = useAcademicPeriods(schoolId);
  const library = useLibrary({ q: "", area: "all", page: 1 });

  // The period the school is in: the average of it is the figure the
  // student reads first.
  const periodName = useMemo(
    () => currentPeriodName(periods.data ?? []) ?? grades.data?.periods.at(-1)?.name ?? null,
    [periods.data, grades.data],
  );

  const periodAverage = useMemo(
    () => (periodName ? averageOfPeriod(grades.data?.rows ?? [], periodName) : null),
    [grades.data, periodName],
  );

  const owed = useMemo(
    () => pendingTasks(tasks.data ?? [], submissions.data ?? []),
    [tasks.data, submissions.data],
  );

  // The evaluations the student still has to answer: they are counted
  // apart from the tasks, so the total says what it is made of.
  const owedEvaluations = useMemo(
    () =>
      (evaluations.data ?? []).filter((evaluation) => {
        const attempt = evaluation.attempt;
        if (!attempt) return true;
        return attempt.status === "in_progress";
      }),
    [evaluations.data],
  );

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

  const greeting = firstName(session.profile?.full_name);
  const libraryTotal = library.data?.total ?? 0;
  const pendingTotal = owed.length + owedEvaluations.length;

  // The summary says how many of each thing there are: a task and an
  // evaluation are two different debts and they are never counted as one.
  const summary = (() => {
    const parts: string[] = [];
    if (owed.length > 0) {
      parts.push(`${owed.length} ${owed.length === 1 ? "tarea" : "tareas"} por entregar`);
    }
    if (owedEvaluations.length > 0) {
      parts.push(
        `${owedEvaluations.length} ${owedEvaluations.length === 1 ? "evaluación" : "evaluaciones"} por rendir`,
      );
    }
    const pending = parts.length > 0 ? `Tenés ${parts.join(", ")}` : "No tenés nada pendiente";
    return `${pending} y ${libraryTotal} ${libraryTotal === 1 ? "recurso" : "recursos"} en tu biblioteca.`;
  })();

  return (
    <>
      <PageHeader title={greeting ? `Hola, ${greeting}` : "Mi inicio"} subtitle={summary} />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Promedio del periodo"
          value={formatNumber(periodAverage)}
          delta="en tus materias"
          icon={GraduationCap}
          tone="success"
          loading={grades.isLoading}
        />
        <StatCard
          label="Por entregar"
          value={String(pendingTotal)}
          delta={
            pendingTotal > 0
              ? `${owed.length} ${owed.length === 1 ? "tarea" : "tareas"} · ${owedEvaluations.length} ${
                  owedEvaluations.length === 1 ? "evaluación" : "evaluaciones"
                }`
              : "todo al día"
          }
          icon={Clock}
          tone={pendingTotal > 0 ? "warning" : "success"}
          loading={tasks.isLoading || submissions.isLoading || evaluations.isLoading}
        />
        <StatCard
          label="Recursos en la biblioteca"
          value={String(libraryTotal)}
          delta="disponibles en tu colegio"
          icon={BookOpen}
          tone="primary"
          loading={library.isLoading}
        />
      </div>

      <div className="grid grid-cols-1 gap-4">
        <SectionCard
          title="Lo que tienes que entregar"
          description="Tareas y evaluaciones que tus docentes te asignaron"
          actions={
            <span className="flex shrink-0 items-center gap-2">
              <ButtonLink to="/estudiante/tareas" size="xs">
                Ver tareas
              </ButtonLink>
              <ButtonLink to="/estudiante/evaluaciones" size="xs">
                Ver evaluaciones
              </ButtonLink>
            </span>
          }
          bodyClassName="p-0"
        >
          {tasks.isLoading || submissions.isLoading || evaluations.isLoading ? (
            <p className="px-[18px] py-6 text-[13px] text-muted-foreground">
              Cargando tus trabajos...
            </p>
          ) : pendingTotal === 0 ? (
            <div className="px-[18px] py-5">
              <EmptyHint>No tenés nada pendiente. Todo al día.</EmptyHint>
            </div>
          ) : (
            <>
              {/* The two groups are kept apart: a task is handed in with
                  a file, an evaluation is answered inside the app. */}
              {owed.length > 0 ? (
                <>
                  <p className="px-[18px] pt-3 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">
                    Tareas
                  </p>
                  <ul>
                    {owed.map((task) => {
                      const urgency = urgencyOf(task.due_at);
                      return (
                        <li
                          key={task.id}
                          className="flex items-center gap-3 border-b border-border px-[18px] py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.4px] font-medium text-foreground">
                              {task.title}
                            </p>
                            <p className="truncate text-[12px] text-muted-foreground">
                              {task.course_subject_label}
                            </p>
                          </div>
                          <Chip tone={urgency.tone}>{urgency.label}</Chip>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : null}

              {owedEvaluations.length > 0 ? (
                <>
                  <p className="px-[18px] pt-3 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-muted-foreground">
                    Evaluaciones
                  </p>
                  <ul>
                    {owedEvaluations.map((evaluation) => {
                      const urgency = urgencyOf(evaluation.due_at);
                      return (
                        <li
                          key={evaluation.id}
                          className="flex items-center gap-3 border-b border-border px-[18px] py-3 last:border-b-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.4px] font-medium text-foreground">
                              {evaluation.title}
                            </p>
                            <p className="truncate text-[12px] text-muted-foreground">
                              {[evaluation.course_name, evaluation.subject_name]
                                .filter(Boolean)
                                .join(" - ")}
                            </p>
                          </div>
                          <Chip tone={urgency.tone}>{urgency.label}</Chip>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : null}
            </>
          )}
        </SectionCard>
      </div>
    </>
  );
}
