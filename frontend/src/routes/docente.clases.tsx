// =============================================================================
// The route of the teacher.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { Clases } from "@/features/teacher/screens/teacher-classes";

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
