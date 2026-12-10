import { createFileRoute } from "@tanstack/react-router";

import { ModuleList } from "@/features/modules/module-list";

export const Route = createFileRoute("/docente/modulos")({
  head: () => ({
    meta: [
      { title: "Módulos — Lumen" },
      { name: "description", content: "Los módulos del docente y las pantallas de cada uno." },
      { property: "og:title", content: "Módulos — Lumen" },
      { property: "og:description", content: "Los módulos que tienes abiertos." },
    ],
  }),
  component: ModulosDocente,
});

function ModulosDocente() {
  return <ModuleList role="docente" />;
}
