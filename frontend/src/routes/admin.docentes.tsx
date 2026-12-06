import { createFileRoute } from "@tanstack/react-router";

import { DocentesPage } from "@/features/admin/screens/admin-teachers";

export const Route = createFileRoute("/admin/docentes")({
  head: () => ({
    meta: [
      { title: "Docentes — Lumen" },
      {
        name: "description",
        content: "Alta, búsqueda y gestión de docentes del colegio.",
      },
      { property: "og:title", content: "Docentes — Lumen" },
      {
        property: "og:description",
        content: "Administra el plantel docente de tu institución.",
      },
    ],
  }),
  component: DocentesPage,
});
