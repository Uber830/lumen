// =============================================================================
// The route of the student.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { Calificaciones } from "@/features/student/screens/student-grades";

export const Route = createFileRoute("/estudiante/calificaciones")({
  head: () => ({
    meta: [
      { title: "Calificaciones — Lumen" },
      {
        name: "description",
        content: "Tus notas por materia: de un periodo o de todo el año.",
      },
      { property: "og:title", content: "Calificaciones — Lumen" },
      {
        property: "og:description",
        content: "Promedios por materia y el trabajo que te calificaron.",
      },
    ],
  }),
  component: Calificaciones,
});
