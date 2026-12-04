// =============================================================================
// The menu of each role.
// -----------------------------------------------------------------------------
// The menu is a list of groups, so the reader sees the areas of the work and
// not a flat list of screens. The roles that share the same areas share the
// same groups.
//
// Each role has its own file: the roles are built in parallel and a file per
// role keeps them from colliding in the merge.
// =============================================================================

import { CreditCard } from "lucide-react";

import { NAV_ADMIN } from "./admin";
import { NAV_DOCENTE } from "./docente";
import { NAV_ESTUDIANTE } from "./estudiante";
import { NAV_SUPER } from "./super";
import type { AppShellRole, NavGroup, NavItem } from "./types";

export type { AppShellRole, NavGroup, NavItem };

/** The menu of each role, in the groups of the areas. */
export const NAV: Record<AppShellRole, NavGroup[]> = {
  super: NAV_SUPER,
  admin: NAV_ADMIN,
  docente: NAV_DOCENTE,
  estudiante: NAV_ESTUDIANTE,
};

/** The note at the foot of the menu: what this role can and cannot do. */
export const ROLE_NOTE: Record<AppShellRole, string> = {
  super: "Cargas los recursos de la biblioteca y decides qué colegio puede ver cada pieza.",
  admin:
    "Administras la comunidad del colegio. La biblioteca la carga el equipo de plataforma y tú ves lo que quedó habilitado.",
  docente: "Consultas el material habilitado para tus cursos.",
  estudiante: "Accedes a las tareas, las evaluaciones y las calificaciones de tus cursos.",
};

export const ROLE_LABEL: Record<AppShellRole, string> = {
  super: "Panel de plataforma",
  admin: "Administración del colegio",
  docente: "Docente",
  estudiante: "Estudiante",
};

/**
 * Whether an entry is the page the reader is on.
 *
 * The comparison is exact. With a prefix comparison (`/super` matches
 * `/super/colegios`) two entries lit up at once and the one the reader
 * had just left kept its block painted, which looked like a leftover
 * shadow.
 */
export function isCurrentPath(pathname: string, to: string): boolean {
  return pathname === to;
}

/** The icon of the plan, used by the entry that opens the plan of the school. */
export const PLAN_ICON = CreditCard;
