// =============================================================================
// The route of the student.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { StudentHome } from "@/features/student/screens/student-home";

export const Route = createFileRoute("/estudiante/")({
  head: () => ({
    meta: [
      { title: "Mi inicio — Lumen" },
      {
        name: "description",
        content: "Tu promedio, tus tareas pendientes y lo último que leíste.",
      },
      { property: "og:title", content: "Mi inicio — Lumen" },
      {
        property: "og:description",
        content: "Resumen de tu día: promedio, tareas pendientes y lo último que leíste.",
      },
    ],
  }),
  component: StudentHome,
});
