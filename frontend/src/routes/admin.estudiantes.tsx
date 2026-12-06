import { createFileRoute } from "@tanstack/react-router";

import { EstudiantesPage } from "@/features/admin/screens/admin-students";

export const Route = createFileRoute("/admin/estudiantes")({
  head: () => ({
    meta: [
      { title: "Estudiantes — Lumen" },
      {
        name: "description",
        content: "Matrícula, búsqueda y control de acceso de los estudiantes del colegio.",
      },
      { property: "og:title", content: "Estudiantes — Lumen" },
      {
        property: "og:description",
        content: "Administra la matrícula de tu institución.",
      },
    ],
  }),
  component: EstudiantesPage,
});
