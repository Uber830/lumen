import { createFileRoute } from "@tanstack/react-router";

import { AsignacionesPage } from "@/features/admin/screens/admin-assignments";

export const Route = createFileRoute("/admin/asignaciones")({
  head: () => ({
    meta: [
      { title: "Asignaciones — Lumen" },
      {
        name: "description",
        content:
          "Vincula docentes con cursos y materias. Cada asignación habilita el acceso al contenido.",
      },
      { property: "og:title", content: "Asignaciones — Lumen" },
      {
        property: "og:description",
        content: "Vincula docentes con cursos y materias en pocos clics.",
      },
    ],
  }),
  component: AsignacionesPage,
});
