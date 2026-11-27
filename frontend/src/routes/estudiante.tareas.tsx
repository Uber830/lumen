// =============================================================================
// The route of the student.
// -----------------------------------------------------------------------------
// The route file only declares the route and the metadata of the page: the
// screen lives in its own module, so the router can split it.
// =============================================================================

import { createFileRoute } from "@tanstack/react-router";

import { Tareas } from "@/features/student/screens/student-tasks";

export const Route = createFileRoute("/estudiante/tareas")({
  head: () => ({
    meta: [
      { title: "Tareas — Lumen" },
      {
        name: "description",
        content: "Los trabajos y las evaluaciones de tus docentes, y el estado de cada entrega.",
      },
      { property: "og:title", content: "Tareas — Lumen" },
      {
        property: "og:description",
        content: "Entrega tus trabajos y rendí tus evaluaciones.",
      },
    ],
  }),
  component: Tareas,
});
