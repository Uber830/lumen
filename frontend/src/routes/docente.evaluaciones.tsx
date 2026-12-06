import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/docente/evaluaciones")({
  component: EvaluacionesLayout,
});

function EvaluacionesLayout() {
  return <Outlet />;
}
