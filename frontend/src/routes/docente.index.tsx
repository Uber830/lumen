import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { BarChart3, BookOpen, ClipboardList, FileCheck2, GraduationCap, Users } from "lucide-react";
import { useMemo } from "react";

import { EmptyHint, PageHeader, SectionCard, StatCard } from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useGroupGrades } from "@/features/teacher/use-group-grades";
import { useTeacherEvaluations } from "@/features/teacher/use-evaluations";
import { useLibrary } from "@/lib/library/library";
import { useTasks } from "@/lib/storage/hooks";

export const Route = createFileRoute("/docente/")({
  head: () => ({
    meta: [
      { title: "Mi inicio — Lumen" },
      {
        name: "description",
        content:
          "Tu resumen del día: recursos de la biblioteca, entregas por calificar y tus cursos.",
      },
      { property: "og:title", content: "Mi inicio — Lumen" },
      {
        property: "og:description",
        content: "Lo que tenés por revisar y las clases que das, en una sola pantalla.",
      },
    ],
  }),
  component: TeacherHome,
});

/** The average of the group, as the card shows it. */
function averageLabel(average: number | null): string {
  if (average === null) return "—";
  return average.toFixed(1).replace(".", ",");
}

/** The first name of the teacher, for the greeting. */
function firstNameOf(given: string | null, full: string | null): string {
  if (given) return given;
  if (full) return full.split(" ")[0];
  return "";
}

export function TeacherHome() {
  const { session } = useRouteContext({ from: "/docente/" });
  const schoolId = session.primarySchoolId;
  const teacherId = session.user.id;

  const myCourseSubjects = useMyCourseSubjects(schoolId, teacherId);
  const tasks = useTasks(schoolId);
  const evaluations = useTeacherEvaluations(schoolId);
  const library = useLibrary({ q: "", area: "all", page: 1 });
  const periods = useAcademicPeriods(schoolId);

  const courseSubjectIds = useMemo(
    () => myCourseSubjects.items.map((courseSubject) => courseSubject.id),
    [myCourseSubjects.items],
  );

  // The period the school is in: the average of the group is the one of it.
  const periodId = periods.data?.find((period) => period.is_current)?.id ?? null;
  const periodName = periods.data?.find((period) => period.is_current)?.name ?? null;

  const groupGrades = useGroupGrades(courseSubjectIds, periodId);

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

  const subjects = myCourseSubjects.items;
  const courseNames = [...new Set(subjects.map((subject) => subject.course_name))];
  const totalStudents = subjects.reduce((sum, subject) => sum + subject.enrolled_students, 0);

  const myTasks = (tasks.data ?? []).filter((task) =>
    courseSubjectIds.includes(task.course_subject_id),
  );
  const tasksToGrade = myTasks.filter((task) => task.pending_submissions > 0);
  const deliveriesWithoutGrade = myTasks.reduce((sum, task) => sum + task.pending_submissions, 0);

  const evaluationsToGrade = evaluations.items.filter(
    (evaluation) => evaluation.pending_attempts > 0,
  );

  const resources = library.data?.total ?? 0;
  const areas = library.data?.areas.length ?? 0;
  const toReview = tasksToGrade.length + evaluationsToGrade.length;

  const firstName = firstNameOf(
    session.profile?.given_name ?? null,
    session.profile?.full_name ?? null,
  );

  return (
    <>
      <PageHeader
        title={firstName ? `Hola, ${firstName}` : "Mi inicio"}
        subtitle={`Tenés ${resources} recursos en la biblioteca y ${toReview} ${toReview === 1 ? "cosa" : "cosas"} por revisar esta semana.`}
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Recursos en tu biblioteca"
          value={String(resources)}
          delta="publicados por el equipo de Lumen"
          icon={BookOpen}
          tone="primary"
          loading={library.isLoading}
        />
        <StatCard
          label="Tareas por calificar"
          value={String(tasksToGrade.length)}
          delta="en tus cursos"
          icon={ClipboardList}
          tone="warning"
          loading={tasks.isLoading}
        />
        <StatCard
          label="Evaluaciones por calificar"
          value={String(evaluationsToGrade.length)}
          delta="con preguntas y puntos"
          icon={FileCheck2}
          tone="warning"
          loading={evaluations.isLoading}
        />
        <StatCard
          label="Entregas sin nota"
          value={String(deliveriesWithoutGrade)}
          delta="estudiantes que ya entregaron"
          icon={Users}
          tone="warning"
          loading={tasks.isLoading}
        />
        <StatCard
          label="Cursos a tu cargo"
          value={String(courseNames.length)}
          delta={courseNames.join(" · ")}
          icon={GraduationCap}
          tone="teal"
          loading={myCourseSubjects.isLoading}
        />
        <StatCard
          label="Estudiantes a tu cargo"
          value={String(totalStudents)}
          delta="en los cursos del periodo"
          icon={Users}
          tone="teal"
          loading={myCourseSubjects.isLoading}
        />
        <StatCard
          label="Promedio del grupo"
          value={averageLabel(groupGrades.average)}
          delta="de tus cursos en el periodo"
          icon={BarChart3}
          tone="success"
          loading={groupGrades.isLoading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard
          title="Material de tus cursos"
          description="Habilitado por el equipo editorial y publicado"
          actions={
            <Link
              to="/docente/biblioteca"
              className="inline-flex items-center gap-[7px] whitespace-nowrap rounded-idx border border-transparent bg-primary px-[15px] py-2 text-[13.2px] font-medium text-primary-foreground transition-[background] hover:bg-primary/90"
            >
              Ver la biblioteca
            </Link>
          }
        >
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-idx bg-secondary text-primary">
              <BookOpen className="size-5" strokeWidth={1.9} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[14.5px] font-semibold">{resources} recursos listos para usar</p>
              <p className="text-[12.5px] text-muted-foreground">
                {areas} {areas === 1 ? "área" : "áreas"} · se leen dentro de la app, sin descargar
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Tu semana"
          description="Agenda rápida"
          actions={
            <Link
              to="/docente/clases"
              className="inline-flex items-center gap-[7px] whitespace-nowrap rounded-idx border border-input bg-card px-[15px] py-2 text-[13.2px] font-medium text-foreground transition-colors hover:bg-secondary"
            >
              Ver mis clases
            </Link>
          }
        >
          {subjects.length === 0 ? (
            <EmptyHint>
              Todavía no tenés cursos asignados. El administrador del colegio te asigna los cursos y
              las materias que das.
            </EmptyHint>
          ) : (
            <ul className="flex flex-col">
              {subjects.map((subject) => (
                <li
                  key={subject.id}
                  className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.8px] font-medium">
                      Clase {subject.course_name} — {subject.subject_name}
                    </p>
                    <p className="truncate text-[12px] text-muted-foreground">
                      {periodName ?? "Periodo vigente"}
                    </p>
                  </div>
                </li>
              ))}
              <li className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.8px] font-medium">Entrega de notas</p>
                  <p className="truncate text-[12px] text-muted-foreground">
                    {periodName ? `Cierre de ${periodName}` : "Cierre del periodo vigente"}
                  </p>
                </div>
              </li>
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}
