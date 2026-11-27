// =============================================================================
// The menu of the teacher.
// -----------------------------------------------------------------------------
// The groups say what the section is about: the work of the day and the
// tests of the school.
//
// This file is the menu of the teacher as it is today; the role is being
// rebuilt in its own branch.
// =============================================================================

import {
  BarChart3,
  BookOpen,
  FileCheck2,
  ListChecks,
  MessageSquare,
  PieChart,
  Target,
} from "lucide-react";

import type { NavGroup } from "./types";

export const NAV_DOCENTE: NavGroup[] = [
  {
    label: "Mi trabajo",
    items: [
      { label: "Mis materias", to: "/docente", icon: BookOpen },
      { label: "Materia", to: "/docente/materia", icon: FileCheck2 },
      { label: "Calificaciones", to: "/docente/calificaciones", icon: BarChart3 },
      { label: "Mensajes", to: "/docente/chat", icon: MessageSquare },
    ],
  },
  {
    label: "Pruebas",
    items: [
      { label: "Banco ICFES", to: "/docente/icfes", icon: ListChecks, icfes: true },
      { label: "Simulacros ICFES", to: "/docente/icfes-simulacros", icon: Target, icfes: true },
      {
        label: "Resultados ICFES",
        to: "/docente/icfes-resultados",
        icon: PieChart,
        icfes: true,
      },
    ],
  },
];
