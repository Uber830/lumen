import { Link, useRouteContext } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  GraduationCap,
  Info,
  Medal,
  Users,
} from "lucide-react";
import { useMemo } from "react";

import {
  ActionList,
  Button,
  Callout,
  Chip,
  EmptyHint,
  LinkAction,
  MiniStat,
  PageHeader,
  RowLine,
  RowList,
  SectionCard,
  StatCard,
} from "@/components/ui-kit";
import { useAcademicPeriods } from "@/features/academics/hooks";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";
import { useGroupGrades } from "@/features/teacher/use-group-grades";
import { useTeacherEvaluations } from "@/features/teacher/use-evaluations";
import { useLibrary } from "@/lib/library/library";
import { useTasks } from "@/lib/storage/hooks";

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
  const areas = library.data?.areas ?? [];
  const toReview = tasksToGrade.length + evaluationsToGrade.length;

  const firstName = firstNameOf(
    session.profile?.given_name ?? null,
    session.profile?.full_name ?? null,
  );

  // What is waiting for a grade: the tasks and the evaluations of the
  // teacher, with the number of deliveries that still have no note.
  //
  // The block shows only the first few: it is a doorway, not the list.
  // The whole list lives in Tareas and in Evaluaciones.
  const waiting = [
    ...tasksToGrade.map((task) => ({
      key: task.id,
      title: task.title,
      detail: task.course_subject_label,
      count: task.pending_submissions,
      to: "/docente/tareas",
      moduleLabel: "Ir a Tareas",
    })),
    ...evaluationsToGrade.map((evaluation) => ({
      key: evaluation.id,
      title: evaluation.title,
      detail: `${evaluation.subject_name} · ${evaluation.course_name}`,
      count: evaluation.pending_attempts,
      to: "/docente/evaluaciones",
      moduleLabel: "Ir a Evaluaciones",
    })),
  ]
    .sort((a, b) => b.count - a.count)
    .slice(0, 2);

  // How many more are waiting behind the two the block shows.
  const waitingTotal =
    tasksToGrade.reduce((sum, task) => sum + task.pending_submissions, 0) +
    evaluationsToGrade.reduce((sum, evaluation) => sum + evaluation.pending_attempts, 0);

  return (
    <>
      <PageHeader
        title={firstName ? `Hola, ${firstName}` : "Mi inicio"}
        subtitle={`Tenés ${resources} recursos en la biblioteca y ${toReview} ${toReview === 1 ? "cosa" : "cosas"} por revisar esta semana.`}
      />

      {/*
        The band of figures. Four columns on the wide screens.
        There are seven cards, so the second row keeps one empty
        column: that space is reserved, on purpose, for the card
        that comes later. Do not "fix" it by moving a card.
      */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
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
          delta="con preguntas y explicación"
          icon={Medal}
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

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard
          title="Material de tus cursos"
          description="Habilitado por el equipo editorial y publicado"
          actions={
            <Link to="/docente/biblioteca">
              <Button variant="ghost" size="sm">
                Ver la biblioteca
                <ChevronRight className="size-[15.5px]" strokeWidth={1.9} aria-hidden />
              </Button>
            </Link>
          }
        >
          <MiniStat
            icon={BookOpen}
            title={`${resources} recursos listos para usar`}
            description={`${areas.length} ${areas.length === 1 ? "área" : "áreas"} · se leen dentro de la app, sin descargar`}
          />

          {areas.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {areas.slice(0, 4).map((area) => (
                <Chip key={area} tone="muted">
                  {area}
                </Chip>
              ))}
              {areas.length > 4 ? <Chip tone="muted">+{areas.length - 4} áreas</Chip> : null}
            </div>
          ) : null}

          <Callout
            tone="info"
            icon={Info}
            title="El material lo carga el equipo editorial de Lumen"
            className="mt-4"
          >
            Lo que ves es todo lo que tu colegio puede usar. Si falta algo para tus cursos,
            escríbele a tu coordinador.
          </Callout>
        </SectionCard>

        <SectionCard
          title="Tu semana"
          description="Agenda rápida"
          actions={
            <Link to="/docente/clases">
              <Button variant="ghost" size="sm">
                Ver mis clases
                <ChevronRight className="size-[15.5px]" strokeWidth={1.9} aria-hidden />
              </Button>
            </Link>
          }
        >
          {subjects.length === 0 ? (
            <EmptyHint>
              Todavía no tenés cursos asignados. El administrador del colegio te asigna los cursos y
              las materias que das.
            </EmptyHint>
          ) : (
            <RowList>
              {subjects.map((subject) => (
                <RowLine
                  key={subject.id}
                  title={`Clase ${subject.course_name} — ${subject.subject_name}`}
                  detail={`${subject.enrolled_students} estudiantes · ${periodName ?? "Periodo vigente"}`}
                />
              ))}
              <RowLine
                title="Entrega de notas"
                detail={`${periodName ?? "Periodo vigente"} · la fecha la fija la coordinación`}
              />
            </RowList>
          )}
        </SectionCard>
      </div>

      {/*
        The two blocks of the foot have the same height: the grid
        stretches them, so the list of what waits for a grade and the
        shortcuts read as two halves of the same band.
      */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SectionCard title="Acciones rápidas" description="Atajos de alta frecuencia">
          <ActionList
            items={[
              {
                to: "/docente/biblioteca",
                label: "Abrir la biblioteca",
                hint: "El material publicado para tus cursos",
                icon: BookOpen,
              },
              {
                to: "/docente/clases",
                label: "Ver mis clases",
                hint: "Cursos, estudiantes y material de cada uno",
                icon: GraduationCap,
              },
              {
                to: "/docente/tareas",
                label: "Calificar tareas",
                hint: "Las entregas que esperan por nota",
                icon: ClipboardList,
              },
              {
                to: "/docente/calificaciones",
                label: "Cargar notas",
                hint: "La grilla del periodo, como una planilla",
                icon: FileCheck2,
              },
            ]}
          />
        </SectionCard>

        <SectionCard title="Esperando tu nota" description="Lo que hay que calificar">
          {waiting.length === 0 ? (
            <EmptyHint>
              No hay entregas esperando por nota. Cuando tus estudiantes entreguen, aparecen acá.
            </EmptyHint>
          ) : (
            <>
              <RowList>
                {waiting.map((item) => (
                  <RowLine
                    key={item.key}
                    title={item.title}
                    detail={item.detail}
                    className="last:border-b-0"
                  >
                    <Chip tone="warn" dot>
                      {item.count} sin nota
                    </Chip>
                    {/*
                      The button that takes the teacher to the module
                      where that work is: the list of the tasks, or the
                      list of the evaluations.
                    */}
                    <LinkAction to={item.to} title={item.moduleLabel}>
                      Ir
                      <ChevronRight className="size-[13.5px]" strokeWidth={1.9} aria-hidden />
                    </LinkAction>
                  </RowLine>
                ))}
              </RowList>

              {/*
                The block shows two, and the foot says how many are
                behind them: the whole list is in Tareas and en
                Evaluaciones.
              */}
              <p className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border pt-3 text-[12.2px] text-muted-foreground">
                <span>
                  {waitingTotal} {waitingTotal === 1 ? "entrega espera" : "entregas esperan"} por
                  nota.
                </span>
                <LinkAction to="/docente/tareas" title="Ver todas las tareas por calificar">
                  Ver todas
                </LinkAction>
              </p>
            </>
          )}
        </SectionCard>
      </div>

      {/* The foot of the view: the state of the system, so that a page
          is never a blank rectangle. */}
      <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
        <span>Las cifras se cuentan en el servidor al abrir la vista.</span>
      </p>
    </>
  );
}
