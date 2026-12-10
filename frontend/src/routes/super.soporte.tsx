import { createFileRoute } from "@tanstack/react-router";

import { Soporte } from "@/features/platform/screens/platform-support";

export const Route = createFileRoute("/super/soporte")({
  // The address carries the college the team is looking at:
  // `/super/soporte?school=<id>` opens the console of the access.
  validateSearch: (search: Record<string, unknown>): { school?: string } => ({
    school: typeof search.school === "string" ? search.school : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Soporte y auditoría — Lumen Platform" },
      {
        name: "description",
        content:
          "Casos que llegan de los colegios, con su conversación y el registro de cada respuesta.",
      },
      { property: "og:title", content: "Soporte y auditoría — Lumen Platform" },
      {
        property: "og:description",
        content: "Auditoría de la operación de la biblioteca de recursos.",
      },
    ],
  }),
  component: Soporte,
});
