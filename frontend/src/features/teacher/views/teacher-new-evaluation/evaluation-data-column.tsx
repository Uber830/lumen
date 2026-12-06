import { type Dispatch, type SetStateAction } from "react";

import { Select } from "@/components/select-field";
import { SectionCard } from "@/components/ui-kit";
import { Field, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { useMyCourseSubjects } from "@/features/teacher/use-my-course-subjects";

import { tomorrowISO } from "./dates";

export function EvaluationDataColumn({
  title,
  setTitle,
  effectiveCourseSubjectId,
  setCourseSubjectId,
  courses,
  dueAt,
  setDueAt,
  duration,
  setDuration,
  rubrica,
  setRubrica,
}: {
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  effectiveCourseSubjectId: string;
  setCourseSubjectId: Dispatch<SetStateAction<string>>;
  courses: ReturnType<typeof useMyCourseSubjects>["items"];
  dueAt: string;
  setDueAt: Dispatch<SetStateAction<string>>;
  duration: string;
  setDuration: Dispatch<SetStateAction<string>>;
  rubrica: string;
  setRubrica: Dispatch<SetStateAction<string>>;
}) {
  return (
    <div className="lg:col-start-1 lg:row-start-1 xl:col-start-1">
      <SectionCard
        title="Datos de la evaluación"
        description="Lo ve el estudiante junto con sus preguntas"
      >
        <div className="space-y-4">
          <Field label="Título *" htmlFor="titulo">
            <TextInput
              id="titulo"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ej. Evaluación de periodo 1"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Curso *" htmlFor="curso">
              <Select
                id="curso"
                aria-label="Curso"
                value={effectiveCourseSubjectId}
                onChange={setCourseSubjectId}
                disabled={courses.length === 0}
                emptyLabel="Sin cursos asignados"
                options={courses.map((item) => ({
                  value: item.id,
                  label: item.course_name,
                  hint: item.subject_name,
                }))}
                className="w-full"
              />
            </Field>

            <Field label="Fecha límite *" htmlFor="fecha" hint="Solo fechas futuras.">
              <TextInput
                id="fecha"
                type="date"
                value={dueAt}
                min={tomorrowISO()}
                onChange={(event) => setDueAt(event.target.value)}
              />
            </Field>
          </div>

          <Field
            label="Duración en minutos"
            htmlFor="duracion"
            hint="El tiempo que tiene el estudiante para responder."
          >
            <TextInput
              id="duracion"
              type="number"
              min={1}
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              placeholder="45"
            />
          </Field>

          <Field
            label="Rúbrica de calificación *"
            htmlFor="rubrica"
            hint="Con qué se revisa cada pregunta: procedimiento, argumentación, presentación…"
          >
            <TextArea
              id="rubrica"
              rows={3}
              value={rubrica}
              onChange={(event) => setRubrica(event.target.value)}
              placeholder="Con qué se revisa cada pregunta"
            />
          </Field>
        </div>
      </SectionCard>
    </div>
  );
}
