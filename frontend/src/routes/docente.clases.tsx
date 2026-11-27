import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { useMemo, useState } from "react";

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
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useGroupGrades } from "@/features/teacher/use-group-grades";
import { useCourseSubjectContentCounts } from "@/features/teacher/use-course-content";

export const Route = createFileRoute("/docente/clases")({
  head: () => ({
    meta: [
      { title: "Mis clases — Lumen" },
      {
        name: "description",
        content: "Los cursos y las materias a tu cargo en el periodo vigente.",
      },
      { property: "og:title", content: "Mis clases — Lumen" },
      {
        property: "og:description",
        content: "Cada clase con sus estudiantes, su material y el promedio del grupo.",
      },
    ],
  }),
  component: Clases,
});

/** The average of a course subject, as the table shows it. */
function averageLabel(average: number | null): string {
  if (average === null) return "—";
  return average.toFixed(1).replace(".", ",");
}

export function Clases() {
  const { session } = useRouteContext({ from: "/docente/clases" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const periods = useAcademicPeriods(schoolId);

  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("all");

  // The period the school is in: the average of the group is the one of it.
  const periodId = periods.data?.find((period) => period.is_current)?.id ?? null;

  const courseSubjectIds = useMemo(
    () => myCourseSubjects.items.map((courseSubject) => courseSubject.id),
    [myCourseSubjects.items],
  );

  const groupGrades = useGroupGrades(courseSubjectIds, periodId);
  const contentCounts = useCourseSubjectContentCounts(courseSubjectIds);

  const courses = useMemo(
    () => [...new Set(myCourseSubjects.items.map((item) => item.course_name))],
    [myCourseSubjects.items],
  );

  const rows = useMemo(() => {
    const search = query.trim().toLowerCase();
    return myCourseSubjects.items.filter((item) => {
      if (course !== "all" && item.course_name !== course) return false;
      if (!search) return true;
      return (
        item.course_name.toLowerCase().includes(search) ||
        item.subject_name.toLowerCase().includes(search)
      );
    });
  }, [myCourseSubjects.items, query, course]);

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
        title="Mis clases"
        subtitle="Los cursos y las materias a tu cargo en el periodo vigente, con el material que tenés listo y el promedio de cada grupo."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <Toolbar>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar curso o materia"
            label="Buscar curso o materia"
            className="w-full max-w-[280px]"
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

          <div className="ml-auto">
            <Chip tone="muted">{rows.length} clases</Chip>
          </div>
        </Toolbar>

        {myCourseSubjects.isLoading ? (
          <p className="px-[18px] py-6 text-sm text-muted-foreground">Cargando tus clases...</p>
        ) : myCourseSubjects.isError ? (
          <p role="alert" className="px-[18px] py-6 text-sm text-destructive">
            {myCourseSubjects.error?.message ?? "No se pudieron cargar tus clases."}
          </p>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={
              myCourseSubjects.items.length === 0 ? "Todavía no tenés clases" : "Sin resultados"
            }
            description={
              myCourseSubjects.items.length === 0
                ? "El administrador del colegio te asigna los cursos y las materias que das. Cuando lo haga, aparecen aquí."
                : "Ajusta la búsqueda o el filtro de curso para ver tus clases."
            }
          />
        ) : (
          <TableShell>
            <PanelTable className="w-full border-collapse">
              <caption className="sr-only">
                Las clases a tu cargo, con sus estudiantes, su material y el promedio del grupo.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={tableHeadClass}>
                    Curso
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Materia
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Estudiantes
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Material
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Promedio
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    <span className="sr-only">Acción</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-primary-soft">
                    <td className={tableCellClass}>
                      <span className="font-medium">{item.course_name}</span>
                    </td>
                    <td className={tableCellClass}>
                      <span className="text-muted-foreground">{item.subject_name}</span>
                    </td>
                    <td className={tableCellClass}>
                      <span className="font-mono">{item.enrolled_students}</span>
                    </td>
                    <td className={tableCellClass}>
                      <span className="font-mono">
                        {contentCounts.byCourseSubject[item.id] ?? 0}
                      </span>
                    </td>
                    <td className={tableCellClass}>
                      <span className="font-mono">
                        {averageLabel(groupGrades.byCourseSubject[item.id]?.average ?? null)}
                      </span>
                    </td>
                    <td className={tableCellClass}>
                      <Link
                        to="/docente/materia"
                        className="text-[13px] font-semibold text-primary hover:underline"
                      >
                        Ver
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </PanelTable>
          </TableShell>
        )}
      </SectionCard>
    </>
  );
}
