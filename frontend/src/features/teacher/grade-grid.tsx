// =============================================================================
// The grade grid of a course subject.
// -----------------------------------------------------------------------------
// One row per enrolled student and three things about their work:
//
//   - **Actividades**: how many of the tasks and evaluations of the
//     subject already carry a note, and how many are still waiting;
//   - **Promedio**: the average of what has been graded, on the
//     Colombian scale (0 to 5), so it can be compared with the note of
//     the period;
//   - **Nota del periodo**: the note the teacher records, the one that
//     is finally published. It saves when the field is left.
//
// The grid is the summary of the work of the course: the sheets of the
// tasks and the evaluations are where the work is read and graded.
// =============================================================================

import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

import { Button, EmptyHint, Pagination, tableHeadClass } from "@/components/ui-kit";
import { useCourseRoster } from "@/features/teacher/use-course-roster";
import { usePaginated } from "@/features/teacher/use-paginated";
import { useTeacherEvaluations } from "@/features/teacher/use-evaluations";
import { StudentGrades } from "@/features/teacher/student-grades";
import { api } from "@/lib/api/client";
import type { EvaluationAttempt } from "@/lib/api/types";
import { useGrades, useRecordGrade } from "@/lib/grades/hooks";
import { useTasks } from "@/lib/storage/hooks";
import type { TaskSubmission } from "@/lib/storage/types";
import { cn } from "@/lib/utils";

/** The grade of one student on one activity. */
type ActivityGrade = {
  /** What the student got. */
  score: number;
  /** What the activity was worth. */
  max: number;
};

export function GradeGrid({
  schoolId,
  courseSubjectId,
  courseId,
  courseName,
  periodId,
  periodName,
}: {
  schoolId: string;
  courseSubjectId: string;
  courseId: string;
  courseName: string;
  periodId: string;
  /** The name of the period, for the sheet of the notes. */
  periodName?: string;
}) {
  const roster = useCourseRoster(schoolId, courseId);
  const grades = useGrades(courseSubjectId, periodId);
  const recordGrade = useRecordGrade();
  const tasks = useTasks(schoolId, courseSubjectId);
  const evaluations = useTeacherEvaluations(schoolId);

  // The student whose notes are being read, if any.
  const [readingId, setReadingId] = useState<string | null>(null);

  // The work of the students of this subject: the deliveries of its
  // tasks and the attempts of its evaluations.
  const taskIds = useMemo(() => (tasks.data ?? []).map((task) => task.id), [tasks.data]);
  const evaluationIds = useMemo(
    () =>
      (evaluations.items ?? [])
        .filter((evaluation) => evaluation.course_subject_id === courseSubjectId)
        .map((evaluation) => evaluation.id),
    [evaluations.items, courseSubjectId],
  );

  const submissions = useQuery({
    queryKey: ["grades", "submissions", courseSubjectId],
    enabled: taskIds.length > 0,
    queryFn: () => api.get<TaskSubmission[]>("/v1/tasks/submissions"),
  });

  const attempts = useQuery({
    queryKey: ["grades", "attempts", courseSubjectId],
    enabled: evaluationIds.length > 0,
    queryFn: () => api.get<EvaluationAttempt[]>("/v1/evaluations/attempts"),
  });

  // The grade already recorded per student for this course subject and period.
  const gradeByStudent = useMemo(() => {
    const map = new Map<string, { id: string; score: string }>();
    for (const g of grades.data ?? []) {
      if (g.academic_period_id === periodId) {
        map.set(g.student_id, { id: g.id, score: g.score });
      }
    }
    return map;
  }, [grades.data, periodId]);

  /**
   * What each student has done: how many activities carry a note and
   * what their average is.
   */
  const progress = useMemo(() => {
    const result = new Map<string, { graded: number; total: number; average: number | null }>();

    for (const student of roster.students) {
      const done: ActivityGrade[] = [];

      for (const submission of submissions.data ?? []) {
        if (!taskIds.includes(submission.task_id)) continue;
        if (submission.student_id !== student.studentId) continue;
        if (submission.grade === null) continue;
        const task = (tasks.data ?? []).find((item) => item.id === submission.task_id);
        const max = task?.max_score ? Number(task.max_score) : 0;
        if (max <= 0) continue;
        done.push({ score: Number(submission.grade), max });
      }

      for (const attempt of attempts.data ?? []) {
        if (!evaluationIds.includes(attempt.evaluation_id)) continue;
        if (attempt.student_id !== student.studentId) continue;
        if (attempt.score === null || attempt.max_score === null) continue;
        const max = Number(attempt.max_score);
        if (max <= 0) continue;
        done.push({ score: Number(attempt.score), max });
      }

      const average =
        done.length > 0
          ? (done.reduce((sum, item) => sum + item.score / item.max, 0) / done.length) * 5
          : null;

      result.set(student.studentId, {
        graded: done.length,
        total: taskIds.length + evaluationIds.length,
        average,
      });
    }

    return result;
  }, [roster.students, submissions.data, attempts.data, tasks.data, taskIds, evaluationIds]);

  // A course has more students than fit on a page: the grid is cut the
  // same way the lists of the admin are.
  const { visible, page, pageCount, total, pageSize, setPage } = usePaginated(roster.students);

  // The student whose notes are being read.
  const reading = useMemo(
    () => roster.students.find((student) => student.studentId === readingId) ?? null,
    [roster.students, readingId],
  );

  const isLoading = roster.isLoading || grades.isLoading || tasks.isLoading;
  const error = roster.error ?? grades.error;

  if (isLoading) {
    return <p className="px-5 py-6 text-sm text-muted-foreground">Cargando grilla...</p>;
  }
  if (error) {
    return (
      <p role="alert" className="px-5 py-6 text-sm text-destructive">
        {error.message}
      </p>
    );
  }
  if (roster.students.length === 0) {
    return (
      <div className="p-5">
        <EmptyHint>
          No hay estudiantes activos inscriptos en {courseName}. Inscribí estudiantes en el curso
          para poder calificarlos.
        </EmptyHint>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">
          Las notas de los estudiantes de {courseName}, en el periodo elegido.
        </caption>
        <thead>
          <tr>
            {/*
              The head is the band of ink of the design system, and the
              first column keeps that band: a cell of another colour
              would carry the light text of the band on a light
              surface, and nobody could read it.
            */}
            <th scope="col" className={cn(tableHeadClass, "left-0 px-5")}>
              Estudiante
            </th>
            <th scope="col" className={tableHeadClass}>
              Actividades
            </th>
            <th scope="col" className={tableHeadClass}>
              Promedio
            </th>
            <th scope="col" className={tableHeadClass}>
              Nota del periodo
            </th>
            <th scope="col" className={cn(tableHeadClass, "right-0 px-5")}>
              <span className="sr-only">Ver las notas</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((student) => {
            const existing = gradeByStudent.get(student.studentId) ?? null;
            const done = progress.get(student.studentId);
            return (
              <GradeRow
                // Remounting when the server score changes re-seeds the
                // input from props without an effect.
                key={`${student.studentId}:${existing?.score ?? ""}`}
                name={student.name}
                existing={existing}
                graded={done?.graded ?? 0}
                activities={done?.total ?? 0}
                average={done?.average ?? null}
                onSave={(score) =>
                  recordGrade.mutate({
                    course_subject_id: courseSubjectId,
                    student_id: student.studentId,
                    academic_period_id: periodId,
                    score,
                  })
                }
                saving={recordGrade.isPending}
                onOpenNotes={() => setReadingId(student.studentId)}
              />
            );
          })}
        </tbody>
      </table>
      <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
        Las notas se guardan al salir del campo (Enter o clic afuera). Escala colombiana: 0 a 5. El
        promedio sale de las tareas y evaluaciones ya calificadas de la materia. Tocá el nombre del
        estudiante para ver de dónde sale cada una de sus notas.
      </p>
      <Pagination
        page={page}
        pageCount={pageCount}
        total={total}
        pageSize={pageSize}
        onPageChange={setPage}
      />

      {reading ? (
        <StudentGrades
          open
          onClose={() => setReadingId(null)}
          studentId={reading.studentId}
          studentName={reading.name}
          courseLabel={courseName}
          periodName={periodName ?? "Periodo"}
          tasks={tasks.data ?? []}
          submissions={submissions.data ?? []}
          attempts={attempts.data ?? []}
          evaluations={evaluations.items}
          periodGrade={gradeByStudent.get(reading.studentId)?.score ?? null}
        />
      ) : null}
    </div>
  );
}

function GradeRow({
  name,
  existing,
  graded,
  activities,
  average,
  onSave,
  saving,
  onOpenNotes,
}: {
  name: string;
  existing: { id: string; score: string } | null;
  graded: number;
  activities: number;
  average: number | null;
  onSave: (score: number) => void;
  saving: boolean;
  onOpenNotes: () => void;
}) {
  const [value, setValue] = useState<string>(existing ? formatScore(existing.score) : "");
  const [invalid, setInvalid] = useState(false);

  function commit() {
    const trimmed = value.trim();
    if (trimmed === "") {
      setInvalid(false);
      return; // Empty means "leave as is"; we do not delete on blur.
    }
    const parsed = Number(trimmed.replace(",", "."));
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 5) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    // Only save when the value actually changed.
    if (!existing || Number(existing.score) !== parsed) {
      onSave(parsed);
    }
  }

  const pending = activities - graded;

  return (
    <tr className="border-t border-border">
      {/*
        The name is the door to the notes of the student: it says which
        activity every one of their notes comes from.
      */}
      <td className="sticky left-0 bg-card px-5 py-2.5">
        <button
          type="button"
          onClick={onOpenNotes}
          title={`Ver las notas de ${name}`}
          className="group flex items-center gap-1.5 text-left font-medium transition-colors hover:text-primary"
        >
          <span>{name}</span>
          <ChevronRight
            className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
            strokeWidth={1.9}
            aria-hidden
          />
        </button>
      </td>
      <td className="px-3 py-2.5">
        <span className="font-mono text-[12.6px]">
          {graded} de {activities}
        </span>
        {pending > 0 ? (
          <span className="ml-1.5 text-[12px] text-warning">· {pending} sin nota</span>
        ) : null}
      </td>
      <td className="px-3 py-2.5">
        {average === null ? (
          <span className="text-[12.6px] text-muted-foreground">—</span>
        ) : (
          <span className="font-mono text-[12.6px]">{average.toFixed(1).replace(".", ",")}</span>
        )}
      </td>
      <td className="px-3 py-2">
        <input
          inputMode="decimal"
          aria-label={`Nota de ${name}`}
          aria-invalid={invalid}
          value={value}
          disabled={saving}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className={
            "w-20 rounded-md border bg-card px-2 py-1.5 text-center text-sm outline-none focus:ring-2 focus:ring-ring disabled:opacity-60 " +
            (invalid ? "border-destructive" : "border-input")
          }
        />
        {invalid ? (
          <span className="mt-1 block text-[11.4px] text-destructive">
            Debe ser un número entre 0 y 5
          </span>
        ) : null}
      </td>
      <td className="px-5 py-2.5 text-right">
        {/*
          The action of the row is the square button of the app: it opens
          the notes of the student over the grid, so it is a button and
          not a link.
        */}
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenNotes}
          title={`Ver las notas de ${name}`}
        >
          Ver notas
        </Button>
      </td>
    </tr>
  );
}

/** Trim trailing zeros from a decimal string: "4.00" -> "4", "3.50" -> "3.5". */
function formatScore(score: string): string {
  const n = Number(score);
  if (Number.isNaN(n)) return score;
  return String(n);
}
