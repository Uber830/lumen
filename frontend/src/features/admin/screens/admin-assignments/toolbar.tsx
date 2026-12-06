import type { Dispatch, SetStateAction } from "react";

import type { SelectOption } from "@/components/select-field";
import { Chip, Toolbar } from "@/components/ui-kit";
import type { useSchoolCourseOptions } from "@/lib/school/community";
import type { useSchoolAssignments } from "@/lib/school/cycles";

type AssignmentsToolbarProps = {
  teacherFilter: string;
  setTeacherFilter: Dispatch<SetStateAction<string>>;
  teacherOptions: SelectOption[];
  courseFilter: string;
  setCourseFilter: Dispatch<SetStateAction<string>>;
  courses: ReturnType<typeof useSchoolCourseOptions>;
  assignments: ReturnType<typeof useSchoolAssignments>;
  totalAssignments: number;
};

export function AssignmentsToolbar({
  teacherFilter,
  setTeacherFilter,
  teacherOptions,
  courseFilter,
  setCourseFilter,
  courses,
  assignments,
  totalAssignments,
}: AssignmentsToolbarProps) {
  return (
    <Toolbar>
      <select
        value={teacherFilter}
        onChange={(event) => setTeacherFilter(event.target.value)}
        aria-label="Filtrar por docente"
        className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
      >
        <option value="all">Todos los docentes</option>
        {teacherOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <select
        value={courseFilter}
        onChange={(event) => setCourseFilter(event.target.value)}
        aria-label="Filtrar por curso"
        className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
      >
        <option value="all">Todos los cursos</option>
        {(courses.data ?? []).map((course) => (
          <option key={course.id} value={course.id}>
            {course.name}
          </option>
        ))}
      </select>

      <div className="ml-auto">
        <Chip tone="muted">
          {assignments.data
            ? `${assignments.data.total} docente(s) · ${totalAssignments} asignación(es)`
            : "—"}
        </Chip>
      </div>
    </Toolbar>
  );
}
