// The menu of the student.
// Two groups: what the school gives (library shelf, enrolled subjects) and what the student
// owes (tasks handed in with a file, evaluations answered in the app, grades, conversations).
// "Materiales" is not an entry: `/estudiante/materiales` works, but nothing links to it yet.

import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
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
    ],
  },
  {
    label: "Seguimiento",
    items: [
      { label: "Tareas", to: "/estudiante/tareas", icon: ClipboardList },
      { label: "Evaluaciones", to: "/estudiante/evaluaciones", icon: ClipboardCheck },
      { label: "Calificaciones", to: "/estudiante/calificaciones", icon: BarChart3 },
      { label: "Mensajes", to: "/estudiante/chat", icon: MessageSquare },
    ],
  },
];
