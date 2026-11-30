import { Outlet, createFileRoute } from "@tanstack/react-router";

/**
 * The evaluations of the teacher.
 *
 * It is a layout: the list is its index and the module of creation is
 * its child, the same way the tasks are.
 */
export const Route = createFileRoute("/docente/evaluaciones")({
  component: EvaluacionesLayout,
});

function EvaluacionesLayout() {
  return <Outlet />;
}
