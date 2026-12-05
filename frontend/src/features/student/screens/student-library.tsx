// The library of the student.
// The screen lives here and not in the route file so the router can split it.

import { PageHeader } from "@/components/ui-kit";
import { LibraryGrid } from "@/features/resources/library-grid";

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
