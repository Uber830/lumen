// =============================================================================
// The route of the student.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { Evaluaciones } from "@/features/student/screens/student-evaluations";

export const Route = createFileRoute("/estudiante/evaluaciones")({
  head: () => ({
    meta: [
      { title: "Evaluaciones — Lumen" },
      {
        name: "description",
        content: "Evaluaciones pendientes y resueltas, con interfaz de examen y temporizador.",
      },
      { property: "og:title", content: "Evaluaciones — Lumen" },
      {
        property: "og:description",
        content: "Rendí tus exámenes online desde cualquier dispositivo.",
      },
    ],
  }),
  // The list can be opened for one subject: "Mis materias" sends the
  // student here with the subject already chosen.
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  component: Evaluaciones,
});
