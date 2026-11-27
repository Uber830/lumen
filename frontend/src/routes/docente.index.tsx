// =============================================================================
// The route of the teacher.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { TeacherHome } from "@/features/teacher/screens/teacher-home";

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
