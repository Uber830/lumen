// =============================================================================
// The classes of the teacher.
// -----------------------------------------------------------------------------
// The module is being built: the list of the classes is ready, but it
// waits for the launch to be shown, the same way the ICFES module of
// the platform waits.
//
// When it opens, it says what a class is: a course subject, with the
// students enrolled in it, the material published for it, the work
// waiting for a note and how the group is doing in the period.
// =============================================================================

import { Link, useRouteContext } from "@tanstack/react-router";
import { BookOpen, ChevronRight, ClipboardList, GraduationCap, Info } from "lucide-react";
import { useMemo, useState } from "react";

import {
  Chip,
  EmptyState,
  PageHeader,
  Pagination,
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
import { usePaginated } from "@/features/teacher/use-paginated";
import { useTeacherEvaluations } from "@/features/teacher/use-evaluations";
import { useTasks } from "@/lib/storage/hooks";
import { cn } from "@/lib/utils";

/**
 * The list of the classes is ready, but the module is not published
 * yet: it waits for the launch, the same way the ICFES module of the
 * platform does.
 */
const CLASES_VISIBLES = false;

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
  const tasks = useTasks(schoolId);
  const evaluations = useTeacherEvaluations(schoolId);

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

  /**
   * The deliveries that wait for a note, by course subject: the tasks
   * that were handed in and the evaluations that were answered.
   */
  const pendingByCourseSubject = useMemo(() => {
    const pending: Record<string, number> = {};

    for (const task of tasks.data ?? []) {
      pending[task.course_subject_id] =
        (pending[task.course_subject_id] ?? 0) + task.pending_submissions;
    }

    for (const evaluation of evaluations.items) {
      pending[evaluation.course_subject_id] =
        (pending[evaluation.course_subject_id] ?? 0) + evaluation.pending_attempts;
    }

    return pending;
  }, [tasks.data, evaluations.items]);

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

  // The list is cut in pages, the same way the lists of the admin are.
  const { visible, page, pageCount, total, pageSize, setPage } = usePaginated(rows);

  const isLoading = myCourseSubjects.isLoading || tasks.isLoading || evaluations.isLoading;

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

  if (!CLASES_VISIBLES) return <ClasesProximamente />;

  return (
    <>
      <PageHeader
        title="Mis clases"
        subtitle="Los cursos y las materias a tu cargo en el periodo vigente, con sus estudiantes, su material y el promedio de cada grupo."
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

        {isLoading ? (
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
                    Por calificar
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    Promedio
                  </th>
                  <th scope="col" className={tableHeadClass}>
                    <span className="sr-only">Abrir la clase</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const pending = pendingByCourseSubject[item.id] ?? 0;

                  return (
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
                        {pending > 0 ? (
                          <Chip tone="warn" dot>
                            {pending}
                          </Chip>
                        ) : (
                          <span className="font-mono text-[13.4px] text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className={tableCellClass}>
                        <span className="font-mono">
                          {averageLabel(groupGrades.byCourseSubject[item.id]?.average ?? null)}
                        </span>
                      </td>
                      <td className={cn(tableCellClass, "text-right")}>
                        <Link
                          to="/docente/materia"
                          search={{ materia: item.id }}
                          className="inline-flex items-center gap-1.5 rounded-idx px-[9px] py-1 text-[12.8px] font-semibold text-primary transition-colors hover:bg-primary-soft"
                        >
                          Abrir
                          <ChevronRight className="size-3.5" strokeWidth={1.9} aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </PanelTable>
          </TableShell>
        )}
        <Pagination
          page={page}
          pageCount={pageCount}
          total={total}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </SectionCard>

      {/* The foot of the view: what the list says about the classes. */}
      <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        <GraduationCap className="size-[13px]" strokeWidth={1.9} aria-hidden />
        <span>
          Abrís una clase para ver su contenido, sus tareas, sus estudiantes y su grilla de
          calificaciones.
        </span>
        <ClipboardList className="ml-2 size-[13px]" strokeWidth={1.9} aria-hidden />
        <span>“Por calificar” cuenta las entregas y respuestas que esperan por nota.</span>
      </p>
    </>
  );
}

/**
 * The notice that replaces the list while the module is being tuned.
 *
 * It is the same one the platform shows for the ICFES simulators: the
 * module exists, it is being finished, and meanwhile the work is done
 * from the other views.
 */
function ClasesProximamente() {
  return (
    <>
      <PageHeader
        title="Mis clases"
        subtitle="Los cursos y las materias a tu cargo, con sus estudiantes y su material, están en camino."
      />

      <SectionCard className="overflow-hidden" bodyClassName="p-0">
        <div className="flex flex-col items-center gap-3 px-[18px] py-14 text-center">
          <span className="grid size-12 place-items-center rounded-idx border border-border bg-secondary">
            <GraduationCap className="size-6 text-primary" strokeWidth={1.8} aria-hidden />
          </span>
          <p className="text-[15px] font-semibold text-foreground">Próximamente</p>
          <p className="max-w-md text-[13px] text-muted-foreground">
            Cada clase con su grupo, su material y el trabajo que espera por nota. Te avisamos en
            cuanto esté listo.
          </p>
        </div>

        <p className="flex items-start gap-2 border-t border-border px-[18px] py-3.5 text-[12.5px] text-muted-foreground">
          <Info className="mt-px size-4 shrink-0 text-primary" strokeWidth={1.9} aria-hidden />
          <span>
            Mientras tanto, tu trabajo sigue en <strong>Tareas</strong>,{" "}
            <strong>Evaluaciones</strong> y <strong>Calificaciones</strong>.
          </span>
        </p>
      </SectionCard>
    </>
  );
}
