// =============================================================================
// The menu of the platform role.
// -----------------------------------------------------------------------------
// The platform role has no section of plans: the plans of the schools are
// not its business.
// =============================================================================

import { Building2, BookOpen, History, LayoutDashboard, ShieldCheck } from "lucide-react";

import type { NavGroup } from "./types";

export const NAV_SUPER: NavGroup[] = [
  {
    label: "Operación",
    items: [
      { label: "Panel global", to: "/super", icon: LayoutDashboard },
      {
        label: "Colegios",
        to: "/super/colegios",
        icon: Building2,
        badgeSource: "schools",
      },
    ],
  },
  {
    label: "Contenido",
    items: [
      {
        label: "Biblioteca de recursos",
        to: "/super/catalogo",
        icon: BookOpen,
        badgeSource: "materials",
      },
    ],
  },
  {
    label: "Plataforma",
    items: [{ label: "Soporte y auditoría", to: "/super/soporte", icon: History }],
  },
];
