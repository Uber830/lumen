import { Outlet, createFileRoute } from "@tanstack/react-router";

/**
 * The evaluations of the teacher: a layout with the list as index and creation as child.
 */
export const Route = createFileRoute("/docente/evaluaciones")({
  component: EvaluacionesLayout,
});

function EvaluacionesLayout() {
  return <Outlet />;
}
