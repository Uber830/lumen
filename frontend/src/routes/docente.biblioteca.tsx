import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/ui-kit";
import { LibraryGrid } from "@/features/resources/library-grid";

export const Route = createFileRoute("/docente/biblioteca")({
  head: () => ({
    meta: [
      { title: "Biblioteca — Lumen" },
      {
        name: "description",
        content: "Los recursos que publicó el equipo de Lumen y que el colegio tiene habilitados.",
      },
      { property: "og:title", content: "Biblioteca — Lumen" },
      {
        property: "og:description",
        content: "Los recursos de la biblioteca se leen dentro de la app, sin descargar.",
      },
    ],
  }),
  component: Biblioteca,
});

export function Biblioteca() {
  return (
    <>
      <PageHeader
        title="Biblioteca"
        subtitle="Los recursos que publicó el equipo de Lumen y que tu colegio tiene habilitados. Se leen dentro de la app y los simuladores se juegan aquí mismo."
      />

      {/* The shelf of the library: the teacher reads it, it does not manage it. */}
      <LibraryGrid actionLabel="Ver" />
    </>
  );
}
