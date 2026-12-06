import { Search } from "lucide-react";

import { Chip, Toolbar } from "@/components/ui-kit";
import type { useSchoolCourseOptions, useSchoolTeachers } from "@/lib/school/community";

type TeachersToolbarProps = {
  query: string;
  applyQuery: (value: string) => void;
  status: string;
  applyStatus: (value: string) => void;
  courseId: string;
  applyCourse: (value: string) => void;
  courses: ReturnType<typeof useSchoolCourseOptions>;
  teachers: ReturnType<typeof useSchoolTeachers>;
  total: number;
};

export function TeachersToolbar({
  query,
  applyQuery,
  status,
  applyStatus,
  courseId,
  applyCourse,
  courses,
  teachers,
  total,
}: TeachersToolbarProps) {
  return (
    <Toolbar>
      <div className="relative w-full max-w-[280px]">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-[15px] -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.9}
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(event) => applyQuery(event.target.value)}
          placeholder="Buscar por nombre o correo"
          aria-label="Buscar por nombre o correo"
          className="w-full rounded-idx border border-input bg-card py-2 pl-9 pr-3 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
        />
      </div>

      <select
        value={status}
        onChange={(event) => applyStatus(event.target.value)}
        aria-label="Filtrar por estado"
        className="rounded-idx border border-input bg-card px-3 py-2 text-[13px] outline-none transition-colors focus:border-ring"
      >
        <option value="all">Todos los estados</option>
        <option value="activo">Activos</option>
        <option value="inactivo">Inactivos</option>
      </select>

      <select
        value={courseId}
        onChange={(event) => applyCourse(event.target.value)}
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
        <Chip tone="muted">{teachers.data ? `${total} docentes` : "—"}</Chip>
      </div>
    </Toolbar>
  );
}
