// =============================================================================
// The menu of the teacher.
// -----------------------------------------------------------------------------
// The groups say what the section is about: the operation of the day and the
// communication with the community of the school.
//
// The teacher reads the library of the platform, works on the classes of the
// period and grades what the students hand in.
// =============================================================================

import {
  BarChart3,
  BookOpen,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  Layers,
  MessageSquare,
} from "lucide-react";

import type { NavGroup } from "./types";

export const NAV_DOCENTE: NavGroup[] = [
  {
    label: "Operación",
    items: [
      { label: "Mi inicio", to: "/docente", icon: LayoutDashboard },
      { label: "Biblioteca", to: "/docente/biblioteca", icon: BookOpen },
      { label: "Mis clases", to: "/docente/clases", icon: Layers },
      { label: "Tareas", to: "/docente/tareas", icon: ClipboardList },
      { label: "Evaluaciones", to: "/docente/evaluaciones", icon: FileCheck2 },
    ],
  },
  {
    label: "Comunicación",
    items: [
      { label: "Mensajes", to: "/docente/chat", icon: MessageSquare },
      { label: "Calificaciones", to: "/docente/calificaciones", icon: BarChart3 },
    ],
  },
];
