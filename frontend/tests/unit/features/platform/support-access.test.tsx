import { act } from "react";
import { describe, expect, it } from "vite-plus/test";

import { AccessTab } from "@/features/platform/screens/platform-support/access-tab";
import type { SchoolSummary, SupportAccess, SupportSchoolView } from "@/lib/platform/types";

import { typeInto } from "../../../support/dom";
import { mount } from "../../../support/render";

const SCHOOLS: SchoolSummary[] = [
  {
    id: "s1",
    name: "Colegio del Roble",
    short_code: "ROB",
    city: "Bogotá",
    status: "active",
    students: 120,
    teachers: 14,
    covered: 3,
    total: 5,
    has_admin: true,
  },
];

const ACCESS: SupportAccess[] = [
  {
    membership_id: "m1",
    school_id: "s1",
    user_id: "u1",
    username: "soporte.test",
    full_name: "Ana Soporte",
    support_until: "2026-12-10T18:00:00Z",
    reason: "Caso SOL-1001: los estudiantes no ven el material",
    status: "activo",
  },
];

const VIEW: SupportSchoolView = {
  school_id: "s1",
  name: "Colegio del Roble",
  short_code: "ROB",
  city: "Bogotá",
  status: "active",
  access_code: "485213",
  students: 120,
  teachers: 14,
  courses: [{ id: "c1", name: "7° A", grade_label: "7°", students: 28 }],
  members: [
    {
      user_id: "u2",
      full_name: "Mateo Docente",
      username: "mateo.test",
      role: "teacher",
      status: "activo",
      joined_at: "2026-01-01T00:00:00Z",
    },
  ],
};

function buttonOf(container: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll("button")].find((button) =>
    button.textContent?.includes(text),
  );
}

function render(props: Partial<React.ComponentProps<typeof AccessTab>> = {}) {
  return mount(
    <AccessTab
      schools={SCHOOLS}
      schoolId="s1"
      onSchoolChange={() => {}}
      access={ACCESS}
      accessLoading={false}
      view={VIEW}
      viewLoading={false}
      onGrant={() => {}}
      granting={false}
      onRevoke={() => {}}
      revoking={false}
      error={null}
      {...props}
    />,
  );
}

describe("la consola del acceso de soporte", () => {
  it("muestra quién entró, por qué y hasta cuándo", async () => {
    const { container, cleanup } = await render();

    expect(container.textContent).toContain("Acceso del equipo al colegio");
    expect(container.textContent).toContain("Ana Soporte");
    expect(container.textContent).toContain("soporte.test");
    expect(container.textContent).toContain("Colegio del Roble");
    expect(container.textContent).toContain("Caso SOL-1001");
    expect(container.textContent).toContain("Activo");

    await cleanup();
  });

  it("muestra la vista de solo lectura del colegio", async () => {
    const { container, cleanup } = await render();

    expect(container.textContent).toContain("Vista de solo lectura");
    expect(container.textContent).toContain("485213");
    expect(container.textContent).toContain("120");
    expect(container.textContent).toContain("7° A");
    expect(container.textContent).toContain("Mateo Docente");
    expect(container.textContent).toContain("Docente");

    await cleanup();
  });

  it("da el acceso con el motivo del caso", async () => {
    const reasons: string[] = [];
    const { container, cleanup } = await render({
      onGrant: (reason: string) => reasons.push(reason),
    });

    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="Motivo del acceso"]',
    );
    expect(input).toBeTruthy();
    await typeInto(input!, "Caso SOL-1001");

    await act(async () => {
      buttonOf(container, "Dar acceso")?.click();
    });

    expect(reasons).toEqual(["Caso SOL-1001"]);

    await cleanup();
  });

  it("no da acceso sin un motivo", async () => {
    const { container, cleanup } = await render();

    const button = buttonOf(container, "Dar acceso");
    expect(button?.disabled).toBe(true);

    await cleanup();
  });

  it("quita el acceso antes de que termine", async () => {
    const revoked: string[] = [];
    const { container, cleanup } = await render({
      onRevoke: (membershipId: string) => revoked.push(membershipId),
    });

    await act(async () => {
      buttonOf(container, "Quitar el acceso de Ana Soporte")?.click();
    });

    expect(revoked).toEqual(["m1"]);

    await cleanup();
  });

  it("pide un colegio antes de mirar", async () => {
    const { container, cleanup } = await render({ schoolId: "", view: null });

    expect(container.textContent).toContain("Elige un colegio");
    expect(buttonOf(container, "Dar acceso")?.disabled).toBe(true);

    await cleanup();
  });
});
