import { createFileRoute } from "@tanstack/react-router";

import { AdministradoresPage } from "@/features/admin/screens/admin-admins";

export const Route = createFileRoute("/admin/administradores")({
  head: () => ({
    meta: [
      { title: "Administradores — Lumen" },
      {
        name: "description",
        content: "El equipo de administradores del colegio, con su rango y sus permisos.",
      },
      { property: "og:title", content: "Administradores — Lumen" },
      {
        property: "og:description",
        content: "Administra el equipo de administradores de tu institución.",
      },
    ],
  }),
  component: AdministradoresPage,
});
