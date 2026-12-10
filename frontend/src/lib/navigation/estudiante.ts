// The rail of the student. The modules come from the registry: the rail, the page of
// the modules and the pages of the modules read the same list.

import { LayoutDashboard, LayoutGrid } from "lucide-react";

import { moduleBySlug, type ModuleRole } from "./modules";
import type { NavGroup, NavItem } from "./types";

/** The entry of a module of the rail: the registry says how it is called and
 * where it opens. */
function moduleItem(role: ModuleRole, slug: string): NavItem {
  const module = moduleBySlug(role, slug);
  if (!module) {
    throw new Error(`El módulo ${slug} no está en el registro de ${role}.`);
  }
  return { label: module.name, to: module.path, icon: module.icon };
}

export const NAV_ESTUDIANTE: NavGroup[] = [
  {
    label: "Mi colegio",
    items: [
      { label: "Mi inicio", to: "/estudiante", icon: LayoutDashboard },
      moduleItem("estudiante", "llms"),
      moduleItem("estudiante", "biblioteca"),
      moduleItem("estudiante", "materias"),
    ],
  },
  {
    label: "Seguimiento",
    items: [moduleItem("estudiante", "chat")],
  },
  {
    label: "Panel",
    items: [{ label: "Módulos", to: "/estudiante/modulos", icon: LayoutGrid }],
  },
];
