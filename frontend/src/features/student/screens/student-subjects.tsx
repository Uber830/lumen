// =============================================================================
// The subjects of the student.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
//
// This is the index of the academic life of the student: what he studies,
// who teaches it, how he is doing and what he still owes in each one.
//
// The numbers of the last column are the way into the lists where that
// work is done: the count of the tasks opens the tasks of the subject and
// the count of the evaluations opens the evaluations of the subject. The
// index is not a summary that leaves the reader stuck: every figure is a
// door.
// =============================================================================

import { useRouteContext } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { GraduationCap } from "lucide-react";

import {
  ButtonLink,
  Chip,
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
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  averageOfRowInPeriod,
  currentPeriodName,
  deliveredTaskIds,
  pendingEvaluations,
  teacherOfSubject,
} from "@/features/student/student-data";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { useMyTeachers } from "@/features/student/use-my-teachers";
import { useStudentEvaluations } from "@/features/student/use-evaluations";
import type { SubjectOverview } from "@/features/student/types";
import { formatNumber } from "@/lib/format";
import { useStudentGrades } from "@/lib/grades/student";
import { useTasks } from "@/lib/storage/hooks";

export function EstudianteMaterias() {
  const { session } = useRouteContext({ from: "/estudiante/materias" });
  const schoolId = session.primarySchoolId;
  const studentId = session.user.id;

  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState("all");

  const subjects = useMySubjects(schoolId, studentId);
  const teachers = useMyTeachers(schoolId);
  const grades = useStudentGrades(schoolId, studentId);
  const periods = useAcademicPeriods(schoolId);
  const tasks = useTasks(schoolId);
  const submissions = useMySubmissions(schoolId);
  const evaluations = useStudentEvaluations(schoolId, studentId);

  const periodName = useMemo(
    () => currentPeriodName(periods.data ?? []) ?? grades.data?.periods.at(-1)?.name ?? null,
    [periods.data, grades.data],
  );

  const courses = useMemo(() => {
    const names = new Map<string, string>();
    for (const subject of subjects.items) names.set(subject.course_id, subject.course_name);
    return [...names.entries()].map(([id, name]) => ({ id, name }));
  }, [subjects.items]);

  const rows = useMemo<SubjectOverview[]>(() => {
    const delivered = deliveredTaskIds(submissions.data ?? []);
    const owedEvaluations = pendingEvaluations(evaluations.data ?? []);
    const gradeBySubject = new Map(
      (grades.data?.rows ?? []).map((row) => [row.course_subject_id, row]),
    );

    return subjects.items.map((subject) => {
      const row = gradeBySubject.get(subject.id);
      const teacher = teacherOfSubject(teachers.data ?? [], subject.subject_name);
      return {
        id: subject.id,
        course_id: subject.course_id,
        subject_name: subject.subject_name,
        course_name: subject.course_name,
        subject_area: subject.subject_area,
        teacher: teacher?.full_name ?? null,
        average: row ? averageOfRowInPeriod(row, periodName) : null,
        pendingTasks: (tasks.data ?? []).filter(
          (task) => task.course_subject_id === subject.id && !delivered.has(task.id),
        ).length,
        pendingEvaluations: owedEvaluations.filter(
          (evaluation) => evaluation.course_subject_id === subject.id,
        ).length,
      };
    });
  }, [
    subjects.items,
    teachers.data,
    grades.data,
    periodName,
    tasks.data,
    submissions.data,
    evaluations.data,
  ]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (courseId !== "all" && row.course_id !== courseId) return false;
      if (!needle) return true;
      return (
        row.subject_name.toLowerCase().includes(needle) ||
        row.course_name.toLowerCase().includes(needle) ||
        (row.teacher?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [rows, query, courseId]);

  const pendingTotal = useMemo(
    () => rows.reduce((total, row) => total + row.pendingTasks + row.pendingEvaluations, 0),
    [rows],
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

  return (
    <>
      <PageHeader
        title="Mis materias"
        subtitle="Las materias en las que estás matriculado: quién las da, cómo vas y qué te falta entregar."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar por materia o docente"
            label="Buscar por materia o docente"
            className="w-full max-w-[280px]"
          />

          <SelectField
            value={courseId}
            onChange={setCourseId}
            label="Filtrar por curso"
            options={[
              { id: "all", label: "Todos los cursos" },
              ...courses.map((course) => ({ id: course.id, label: course.name })),
            ]}
          />

          <div className="ml-auto flex items-center gap-2">
            {pendingTotal > 0 ? (
              <Chip tone="warn">{pendingTotal} por entregar</Chip>
            ) : (
              <Chip tone="ok">Todo al día</Chip>
            )}
            <Chip tone="muted">{rows.length} materias</Chip>
          </div>
        </Toolbar>

        {subjects.isError ? (
          <p role="alert" className="px-[18px] py-6 text-[13px] text-destructive">
            {subjects.error?.message ?? "No se pudieron cargar tus materias."}
          </p>
        ) : subjects.isLoading ? (
          <div className="px-[18px] py-4" aria-hidden>
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-4 py-[11px]">
                <span className="h-[11px] w-[180px] animate-pulse rounded bg-muted" />
                <span className="h-[11px] w-[140px] animate-pulse rounded bg-muted" />
                <span className="h-[11px] w-[60px] animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="Todavía no estás en ninguna materia"
            description="El colegio te inscribe en un curso y, con el, llegan tus materias, tus docentes y tus tareas."
          />
        ) : (
          <>
            <TableShell>
              <PanelTable className="w-full border-collapse">
                <caption className="sr-only">
                  Tus materias, con su docente, tu promedio y lo que te falta entregar en cada una
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={tableHeadClass}>
                      Materia
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Docente
                    </th>
                    <th scope="col" className={`${tableHeadClass} text-right`}>
                      Promedio
                    </th>
                    <th scope="col" className={tableHeadClass}>
                      Te falta entregar
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => {
                    const pending = row.pendingTasks + row.pendingEvaluations;
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-muted">
                        <td className={tableCellClass}>
                          <p className="font-medium text-foreground">{row.subject_name}</p>
                          <p className="text-[12px] text-muted-foreground">{row.course_name}</p>
                        </td>
                        <td className={tableCellClass}>
                          {row.teacher ?? <span className="text-muted-foreground">—</span>}
                        </td>
                        <td
                          className={`${tableCellClass} text-right font-mono text-[12.6px] text-foreground`}
                        >
                          {formatNumber(row.average)}
                        </td>
                        <td className={tableCellClass}>
                          {pending === 0 ? (
                            <span className="text-[12.5px] text-muted-foreground">
                              Nada pendiente
                            </span>
                          ) : (
                            <span className="flex flex-wrap items-center gap-2">
                              {row.pendingTasks > 0 ? (
                                <ButtonLink
                                  to="/estudiante/tareas"
                                  search={{ materia: row.id }}
                                  size="xs"
                                >
                                  {row.pendingTasks} {row.pendingTasks === 1 ? "tarea" : "tareas"}
                                </ButtonLink>
                              ) : null}
                              {row.pendingEvaluations > 0 ? (
                                <ButtonLink
                                  to="/estudiante/evaluaciones"
                                  search={{ materia: row.id }}
                                  size="xs"
                                >
                                  {row.pendingEvaluations}{" "}
                                  {row.pendingEvaluations === 1 ? "evaluación" : "evaluaciones"}
                                </ButtonLink>
                              ) : null}
                            </span>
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
                Ninguna materia coincide con la búsqueda.
              </p>
            ) : null}
          </>
        )}
      </SectionCard>

      <p className="mt-4 text-[12.5px] text-muted-foreground">
        El promedio es el del periodo vigente. Al hacer clic en una tarea o en una evaluación vas
        directo a la lista de esa materia.
      </p>
    </>
  );
}
