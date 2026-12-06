import { createFileRoute } from "@tanstack/react-router";

import { Materia } from "@/features/teacher/views/teacher-subject";

export const Route = createFileRoute("/docente/materia")({
  validateSearch: (search: Record<string, unknown>): { materia?: string } => ({
    // The class that is opened: "Mis clases" sends the teacher to the
    // matter they picked, not to the first one of the list.
    materia: typeof search.materia === "string" ? search.materia : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Materia — Lumen" },
      {
        name: "description",
        content: "Contenido, tareas, evaluaciones, estudiantes y calificaciones de la materia.",
      },
      { property: "og:title", content: "Materia — Lumen" },
      {
        property: "og:description",
        content: "Panel completo de la materia para el docente.",
      },
    ],
  }),
  component: Materia,
});
