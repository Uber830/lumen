// The rail of the teacher. The modules come from the registry: the rail, the page of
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

export const NAV_DOCENTE: NavGroup[] = [
  {
    label: "Operación",
    items: [
      { label: "Mi inicio", to: "/docente", icon: LayoutDashboard },
      moduleItem("docente", "llms"),
      moduleItem("docente", "biblioteca"),
      moduleItem("docente", "clases"),
    ],
  },
  {
    label: "Comunicación",
    items: [moduleItem("docente", "chat")],
  },
  {
    label: "Panel",
    items: [{ label: "Módulos", to: "/docente/modulos", icon: LayoutGrid }],
  },
];
