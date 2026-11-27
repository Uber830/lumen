import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { GraduationCap } from "lucide-react";

import {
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
import { useAcademicPeriods } from "@/features/academics/hooks";
import {
  averageOfRowInPeriod,
  currentPeriodName,
  deliveredTaskIds,
  teacherOfSubject,
} from "@/features/student/student-data";
import { useMyContent } from "@/features/student/use-my-content";
import { useMySubmissions } from "@/features/student/use-my-submissions";
import { useMySubjects } from "@/features/student/use-my-subjects";
import { useMyTeachers } from "@/features/student/use-my-teachers";
import type { SubjectOverview } from "@/features/student/types";
import { useStudentGrades } from "@/lib/grades/student";
import { useTasks } from "@/lib/storage/hooks";

export const Route = createFileRoute("/estudiante/materias")({
  head: () => ({
    meta: [
      { title: "Mis materias — Lumen" },
      {
        name: "description",
        content: "Tus materias, sus docentes y tus promedios del periodo.",
      },
      { property: "og:title", content: "Mis materias — Lumen" },
      {
        property: "og:description",
        content: "Materias, docentes, promedios y material de cada curso.",
      },
    ],
  }),
  component: EstudianteMaterias,
});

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
  const content = useMyContent(schoolId);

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
        material: (content.data ?? []).filter((item) => item.course_subject_id === subject.id)
          .length,
      };
    });
  }, [
    subjects.items,
    teachers.data,
    grades.data,
    periodName,
    tasks.data,
    submissions.data,
    content.data,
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
        subtitle="Materias, docentes y promedios del periodo vigente."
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

          <select
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            aria-label="Filtrar por curso"
            className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
          >
            <option value="all">Todos los cursos</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>

          <div className="ml-auto">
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
                  Tus materias, con su docente, su promedio, sus tareas pendientes y su material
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
                    <th scope="col" className={`${tableHeadClass} text-right`}>
                      Tareas
                    </th>
                    <th scope="col" className={`${tableHeadClass} text-right`}>
                      Material
                    </th>
                    <th scope="col" className={`${tableHeadClass} text-right`}>
                      Acción
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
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
                        {row.average !== null ? row.average.toFixed(2) : "—"}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-mono text-[12.6px] text-foreground`}
                      >
                        {row.pendingTasks}
                      </td>
                      <td
                        className={`${tableCellClass} text-right font-mono text-[12.6px] text-foreground`}
                      >
                        {row.material}
                      </td>
                      <td className={`${tableCellClass} text-right`}>
                        <Link
                          to="/estudiante/materiales"
                          className="text-[12.6px] font-semibold text-primary hover:underline"
                        >
                          Ver
                        </Link>
                      </td>
                    </tr>
                  ))}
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
    </>
  );
}
