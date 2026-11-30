import { createFileRoute } from "@tanstack/react-router";

import { NuevaTarea } from "@/features/teacher/views/teacher-new-task";

export const Route = createFileRoute("/docente/tareas/nueva")({
  head: () => ({
    meta: [
      { title: "Nueva tarea — Lumen" },
      {
        name: "description",
        content: "El módulo de creación de una tarea: los datos, las consignas y los criterios.",
      },
      { property: "og:title", content: "Nueva tarea — Lumen" },
      {
        property: "og:description",
        content: "Escribí la tarea y mirá cómo la va a leer el estudiante.",
      },
    ],
  }),
  component: NuevaTarea,
});
