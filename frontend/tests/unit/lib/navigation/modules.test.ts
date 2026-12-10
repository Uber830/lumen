import { describe, expect, it } from "vite-plus/test";

import { NAV } from "@/lib/navigation";
import {
  MODULES,
  moduleBySlug,
  modulesFor,
  sectionByKey,
  sectionPath,
} from "@/lib/navigation/modules";

/* The registry is the source of truth of the modules: the rail, the page of the
 * modules and the pages of the modules read the same list. */

describe("el registro de módulos", () => {
  it("tiene el módulo LLMs para el docente y para el estudiante", () => {
    for (const role of ["docente", "estudiante"] as const) {
      const llms = moduleBySlug(role, "llms");
      expect(llms).toBeDefined();
      expect(llms?.name).toBe("LLMs");
      expect(llms?.path).toBe(`/${role}/llms`);
    }
  });

  it("el módulo LLMs tiene las tres secciones del trabajo del curso", () => {
    for (const role of ["docente", "estudiante"] as const) {
      const llms = moduleBySlug(role, "llms");
      const keys = (llms?.sections ?? []).map((section) => section.key);
      expect(keys).toEqual(["tareas", "evaluaciones", "calificaciones"]);
    }
  });

  it("cada módulo tiene su página y sus secciones", () => {
    for (const role of ["docente", "estudiante"] as const) {
      for (const module of modulesFor(role)) {
        expect(module.name).toBeTruthy();
        expect(module.path.startsWith(`/${role}/`)).toBe(true);
        expect(module.sections.length).toBeGreaterThan(0);
        for (const section of module.sections) {
          expect(section.label).toBeTruthy();
          expect(section.description).toBeTruthy();
        }
      }
    }
  });

  it("la dirección de una sección lleva al módulo y a la sección", () => {
    const llms = moduleBySlug("docente", "llms")!;
    const tareas = sectionByKey(llms, "tareas")!;
    expect(sectionPath(llms, tareas)).toBe("/docente/llms?seccion=tareas");
  });

  it("un módulo de una sola pantalla abre esa pantalla", () => {
    const biblioteca = moduleBySlug("docente", "biblioteca")!;
    const materiales = sectionByKey(biblioteca, "materiales")!;
    expect(sectionPath(biblioteca, materiales)).toBe("/docente/biblioteca");
  });

  it("no hay dos módulos con el mismo nombre en un rol", () => {
    for (const role of ["docente", "estudiante"] as const) {
      const names = MODULES[role].map((module) => module.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe("el menú con los módulos", () => {
  it("el docente ve LLMs y la página de módulos", () => {
    const paths = NAV.docente.flatMap((group) => group.items.map((item) => item.to));
    expect(paths).toContain("/docente/llms");
    expect(paths).toContain("/docente/modulos");
    // Las tres pantallas del trabajo del curso ya no son entradas sueltas.
    expect(paths).not.toContain("/docente/tareas");
    expect(paths).not.toContain("/docente/evaluaciones");
    expect(paths).not.toContain("/docente/calificaciones");
  });

  it("el estudiante ve LLMs y la página de módulos", () => {
    const paths = NAV.estudiante.flatMap((group) => group.items.map((item) => item.to));
    expect(paths).toContain("/estudiante/llms");
    expect(paths).toContain("/estudiante/modulos");
    expect(paths).not.toContain("/estudiante/tareas");
    expect(paths).not.toContain("/estudiante/evaluaciones");
    expect(paths).not.toContain("/estudiante/calificaciones");
  });
});
