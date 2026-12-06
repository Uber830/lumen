import { createFileRoute } from "@tanstack/react-router";

import { SoportePage } from "@/features/admin/screens/admin-support";

export const Route = createFileRoute("/admin/soporte")({
  head: () => ({
    meta: [
      { title: "Soporte — Lumen" },
      {
        name: "description",
        content: "Envía una solicitud al equipo de Lumen y sigue aquí la respuesta.",
      },
      { property: "og:title", content: "Soporte — Lumen" },
      {
        property: "og:description",
        content: "El canal de ayuda entre el colegio y el equipo de plataforma.",
      },
    ],
  }),
  component: SoportePage,
});
