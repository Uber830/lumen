// =============================================================================
// The menu of the administrator of a school.
// -----------------------------------------------------------------------------
// The groups say what the section is about: the operation of the day, the
// academic structure, the configuration of the school and the support.
// =============================================================================

import {
  BookOpen,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Palette,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";

import type { NavGroup } from "./types";

export const NAV_ADMIN: NavGroup[] = [
  {
    label: "Operación",
    items: [
      { label: "Dashboard", to: "/admin", icon: LayoutDashboard },
      {
        label: "Biblioteca",
        to: "/admin/contenido",
        icon: BookOpen,
        badgeSource: "material",
      },
    ],
  },
  {
    label: "Gestión académica",
    items: [
      { label: "Docentes", to: "/admin/docentes", icon: Users },
      { label: "Estudiantes", to: "/admin/estudiantes", icon: GraduationCap },
      { label: "Cursos y materias", to: "/admin/cursos", icon: BookOpen },
      { label: "Asignaciones", to: "/admin/asignaciones", icon: ClipboardList },
      { label: "Períodos", to: "/admin/periodos", icon: CalendarRange },
      {
        // The simulators of the school are the ones the platform
        // enabled: the school activates them by course. Authoring
        // exams is not the college's business.
        label: "ICFES",
        to: "/admin/icfes-colegio",
        icon: Target,
        icfes: true,
      },
    ],
  },
  {
    label: "Configuración",
    items: [
      { label: "Personalización", to: "/admin/personalizacion", icon: Palette },
      { label: "Administradores", to: "/admin/administradores", icon: ShieldCheck },
    ],
  },
  {
    label: "Apoyo",
    items: [{ label: "Soporte", to: "/admin/soporte", icon: Inbox, badgeSource: "support" }],
  },
];
