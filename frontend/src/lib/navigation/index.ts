import { NAV_ADMIN } from "./admin";
import { NAV_DOCENTE } from "./docente";
import { NAV_ESTUDIANTE } from "./estudiante";
import { NAV_SUPER } from "./super";
import type { AppShellRole, NavGroup, NavItem } from "./types";

export type { AppShellRole, NavItem };

export const NAV: Record<AppShellRole, NavGroup[]> = {
  super: NAV_SUPER,
  admin: NAV_ADMIN,
  docente: NAV_DOCENTE,
  estudiante: NAV_ESTUDIANTE,
};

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

/** Exact comparison: a prefix one would light `/super` and `/super/colegios` at once. */
export function isCurrentPath(pathname: string, to: string): boolean {
  return pathname === to;
}
