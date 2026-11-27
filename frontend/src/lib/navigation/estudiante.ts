// =============================================================================
// The menu of the student.
// -----------------------------------------------------------------------------
// The groups say what the section is about: the school the student belongs
// to and the follow-up of their own academic record.
//
// The student reads the library of the platform, works on the subjects of
// the period and follows how they are being graded.
// =============================================================================

import {
  BarChart3,
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  Layers,
  MessageSquare,
} from "lucide-react";

import type { NavGroup } from "./types";

export const NAV_ESTUDIANTE: NavGroup[] = [
  {
    label: "Mi colegio",
    items: [
      { label: "Mi inicio", to: "/estudiante", icon: LayoutDashboard },
      { label: "Biblioteca", to: "/estudiante/biblioteca", icon: BookOpen },
      { label: "Mis materias", to: "/estudiante/materias", icon: Layers },
      { label: "Tareas", to: "/estudiante/tareas", icon: ClipboardList },
    ],
  },
  {
    label: "Seguimiento",
    items: [
      { label: "Calificaciones", to: "/estudiante/calificaciones", icon: BarChart3 },
      { label: "Mensajes", to: "/estudiante/chat", icon: MessageSquare },
    ],
  },
];
