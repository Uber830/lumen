// =============================================================================
// The menu of the student.
// -----------------------------------------------------------------------------
// The groups say what the section is about: the school the student belongs
// to and the follow-up of their own academic record.
//
// This file is the menu of the student as it is today; the role is being
// rebuilt in its own branch.
// =============================================================================

import {
  BarChart3,
  BookOpen,
  ClipboardList,
  FileCheck2,
  FolderOpen,
  MessageSquare,
  Target,
} from "lucide-react";

import type { NavGroup } from "./types";

export const NAV_ESTUDIANTE: NavGroup[] = [
  {
    label: "Mi colegio",
    items: [
      { label: "Mis clases", to: "/estudiante", icon: BookOpen },
      { label: "Materiales", to: "/estudiante/materiales", icon: FolderOpen },
      { label: "Evaluaciones", to: "/estudiante/evaluaciones", icon: FileCheck2 },
      { label: "Tareas", to: "/estudiante/tareas", icon: ClipboardList },
      { label: "Mis notas", to: "/estudiante/notas", icon: BarChart3 },
      { label: "Mensajes", to: "/estudiante/chat", icon: MessageSquare },
    ],
  },
  {
    label: "Pruebas",
    items: [{ label: "Simulacros ICFES", to: "/estudiante/icfes", icon: Target, icfes: true }],
  },
];
