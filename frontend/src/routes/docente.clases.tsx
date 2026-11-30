import { createFileRoute } from "@tanstack/react-router";

import { Clases } from "@/features/teacher/views/teacher-classes";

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
