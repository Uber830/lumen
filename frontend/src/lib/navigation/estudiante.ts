// =============================================================================
// The menu of the student.
// -----------------------------------------------------------------------------
// The groups say what the section is about: the school the student belongs
// to and the follow-up of their own academic record.
//
// The first group is what the school gives them: the shelf of the library
// and the subjects they are enrolled in. The second is what they owe and
// how they are doing: the tasks they hand in, the evaluations they
// answer, their grades and their conversations.
//
// A task and an evaluation are two different things, so they are two
// different entries: one is handed in with a file, the other is answered
// inside the app.
//
// "Materiales" is not an entry of the menu: the content the teachers post
// on their courses is not something that happens yet, so it does not
// deserve a place in the areas of the student. The route stays and works
// (`/estudiante/materiales`), ready for the moment the feature enters the
// life of the student; nothing of the panel links to it meanwhile.
// =============================================================================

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
