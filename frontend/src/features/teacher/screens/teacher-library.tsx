// =============================================================================
// The library of the teacher.
// -----------------------------------------------------------------------------
// The screen lives here and not in the route file: the router splits the
// route, and a screen that is not a route can be split with it.
// =============================================================================

import { PageHeader } from "@/components/ui-kit";
import { LibraryGrid } from "@/features/resources/library-grid";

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
