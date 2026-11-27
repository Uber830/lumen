import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/ui-kit";
import { LibraryGrid } from "@/features/resources/library-grid";

export const Route = createFileRoute("/estudiante/biblioteca")({
  head: () => ({
    meta: [
      { title: "Biblioteca — Lumen" },
      {
        name: "description",
        content: "Los recursos que publicó el equipo de Lumen, para leer y para jugar aquí mismo.",
      },
      { property: "og:title", content: "Biblioteca — Lumen" },
      {
        property: "og:description",
        content: "Recursos del equipo de Lumen disponibles para tu colegio.",
      },
    ],
  }),
  component: EstudianteBiblioteca,
});

export function EstudianteBiblioteca() {
  return (
    <>
      <PageHeader
        title="Biblioteca"
        subtitle="Todos los recursos publicados por el equipo de Lumen: se leen en la app y los simuladores se juegan aquí mismo."
      />

      <LibraryGrid actionLabel="Abrir" />
    </>
  );
}
