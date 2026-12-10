// The registry of the modules: the groups of screens that a role opens from the same
// place. The rail, the page of the modules and the routes read this list, so there
// is one source of truth for what a module is and what is inside it.

import {
  BarChart3,
  BookOpen,
  Brain,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  Layers,
  MessageSquare,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** The role that opens the modules. The platform and the administrator have
 * their own panels, with their own screens. */
export type ModuleRole = "docente" | "estudiante";

export type ModuleSection = {
  /** The key of the section inside the module: it goes in the address. */
  key: string;
  label: string;
  /** What the section is, in one line. */
  description: string;
  icon: LucideIcon;
};

export type AppModule = {
  /** The name of the module. */
  name: string;
  /** The slug: it is the segment of the route inside the role. */
  slug: string;
  /** The route of the module inside the role. */
  path: string;
  /** What the module is, in one line. */
  description: string;
  icon: LucideIcon;
  /** The screens of the module, in the order they are shown. */
  sections: ModuleSection[];
};

const LLMS_SECTIONS_DOCENTE: ModuleSection[] = [
  {
    key: "tareas",
    label: "Tareas",
    description: "Publicá tareas y calificá las entregas.",
    icon: ClipboardList,
  },
  {
    key: "evaluaciones",
    label: "Evaluaciones",
    description: "Armá evaluaciones y revisá las respuestas.",
    icon: FileCheck2,
  },
  {
    key: "calificaciones",
    label: "Calificaciones",
    description: "Cargá y ajustá las notas de cada materia.",
    icon: BarChart3,
  },
];

const LLMS_SECTIONS_ESTUDIANTE: ModuleSection[] = [
  {
    key: "tareas",
    label: "Tareas",
    description: "Entregá tus trabajos y revisa lo que ya entregaste.",
    icon: ClipboardList,
  },
  {
    key: "evaluaciones",
    label: "Evaluaciones",
    description: "Rendí tus exámenes y revisa las notas.",
    icon: ClipboardCheck,
  },
  {
    key: "calificaciones",
    label: "Calificaciones",
    description: "Tus notas por materia, de un periodo o de todo el año.",
    icon: BarChart3,
  },
];

/** The modules of each role. The rail, the page of the modules and the pages
 * of the modules read this list. */
export const MODULES: Record<ModuleRole, AppModule[]> = {
  docente: [
    {
      name: "LLMs",
      slug: "llms",
      path: "/docente/llms",
      description: "El trabajo de tus cursos: las tareas, las evaluaciones y las calificaciones.",
      icon: Brain,
      sections: LLMS_SECTIONS_DOCENTE,
    },
    {
      name: "Biblioteca",
      slug: "biblioteca",
      path: "/docente/biblioteca",
      description: "El material habilitado para tu colegio.",
      icon: BookOpen,
      sections: [
        {
          key: "materiales",
          label: "Materiales",
          description: "Lo que el equipo de plataforma habilitó.",
          icon: BookOpen,
        },
      ],
    },
    {
      name: "Mis clases",
      slug: "clases",
      path: "/docente/clases",
      description: "Los cursos en los que das clase.",
      icon: Layers,
      sections: [
        {
          key: "cursos",
          label: "Cursos",
          description: "Tus cursos y las materias de cada uno.",
          icon: Layers,
        },
      ],
    },
    {
      name: "Mensajes",
      slug: "chat",
      path: "/docente/chat",
      description: "Las conversaciones con tu colegio.",
      icon: MessageSquare,
      sections: [
        {
          key: "conversaciones",
          label: "Conversaciones",
          description: "Los mensajes de tu colegio.",
          icon: MessageSquare,
        },
      ],
    },
  ],
  estudiante: [
    {
      name: "LLMs",
      slug: "llms",
      path: "/estudiante/llms",
      description: "El trabajo de tus materias: las tareas, las evaluaciones y las calificaciones.",
      icon: Brain,
      sections: LLMS_SECTIONS_ESTUDIANTE,
    },
    {
      name: "Biblioteca",
      slug: "biblioteca",
      path: "/estudiante/biblioteca",
      description: "El material habilitado para tu colegio.",
      icon: BookOpen,
      sections: [
        {
          key: "materiales",
          label: "Materiales",
          description: "Lo que el equipo de plataforma habilitó.",
          icon: BookOpen,
        },
      ],
    },
    {
      name: "Mis materias",
      slug: "materias",
      path: "/estudiante/materias",
      description: "Las materias en las que estás matriculado.",
      icon: Layers,
      sections: [
        {
          key: "materias",
          label: "Materias",
          description: "Tus materias y lo que hay en cada una.",
          icon: Layers,
        },
      ],
    },
    {
      name: "Mensajes",
      slug: "chat",
      path: "/estudiante/chat",
      description: "Las conversaciones con tu colegio.",
      icon: MessageSquare,
      sections: [
        {
          key: "conversaciones",
          label: "Conversaciones",
          description: "Los mensajes de tu colegio.",
          icon: MessageSquare,
        },
      ],
    },
  ],
};

/** The modules of a role, in the order they are shown. */
export function modulesFor(role: ModuleRole): AppModule[] {
  return MODULES[role];
}

/** The module of a slug, when the role has it. */
export function moduleBySlug(role: ModuleRole, slug: string): AppModule | undefined {
  return MODULES[role].find((module) => module.slug === slug);
}

/** The address of a section inside its module. A module with one screen opens that
 * screen; a module with several opens the section in the address. */
export function sectionPath(module: AppModule, section: ModuleSection): string {
  if (module.sections.length === 1) return module.path;
  return `${module.path}?seccion=${section.key}`;
}

/** The section of a module, when it has it. */
export function sectionByKey(module: AppModule, key: string): ModuleSection | undefined {
  return module.sections.find((section) => section.key === key);
}
