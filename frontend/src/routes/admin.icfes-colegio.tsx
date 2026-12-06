import { createFileRoute } from "@tanstack/react-router";

import { IcfesColegioPage } from "@/features/admin/screens/admin-icfes";

export const Route = createFileRoute("/admin/icfes-colegio")({
  head: () => ({
    meta: [
      { title: "ICFES — Lumen" },
      {
        name: "description",
        content:
          "Simulacros que el equipo de Lumen habilitó para tu colegio. Tú decides en qué cursos se activan y hasta cuándo.",
      },
      { property: "og:title", content: "ICFES — Lumen" },
      {
        property: "og:description",
        content: "Simulacros habilitados para tu colegio y sus resultados.",
      },
    ],
  }),
  component: IcfesColegioPage,
});
