import { describe, expect, it } from "vite-plus/test";

import { CredentialSheet, type CredentialRow } from "@/features/admin/credential-sheet";

import { mount } from "../../../support/render";

const ROWS: CredentialRow[] = [
  {
    fullName: "Ana Test",
    role: "Estudiante",
    username: "ana.test",
    pin: "LUMEN2",
  },
  {
    fullName: "Mateo Test",
    role: "Estudiante",
    username: "mateo.test",
    pin: "A1B2C3",
  },
];

describe("CredentialSheet", () => {
  it("shows the school, the name, the role, the username and the PIN of every row", async () => {
    const { container, cleanup } = await mount(
      <CredentialSheet
        rows={ROWS}
        schoolName="Colegio Sagrado Corazón"
        subject="estudiantes"
        onHide={() => {}}
      />,
    );

    expect(container.textContent).toContain("Credenciales de acceso");
    expect(container.textContent).toContain("Colegio Sagrado Corazón");
    expect(container.textContent).toContain("Ana Test");
    expect(container.textContent).toContain("Estudiante");
    expect(container.textContent).toContain("ana.test");
    expect(container.textContent).toContain("LUMEN2");
    expect(container.textContent).toContain("Mateo Test");
    expect(container.textContent).toContain("mateo.test");
    expect(container.textContent).toContain("A1B2C3");

    await cleanup();
  });

  it("offers to print the sheet", async () => {
    const { container, cleanup } = await mount(
      <CredentialSheet
        rows={ROWS}
        schoolName="Colegio Sagrado Corazón"
        subject="estudiantes"
        onHide={() => {}}
      />,
    );

    const buttons = Array.from(container.querySelectorAll("button")).map((b) => b.textContent);
    expect(buttons).toContain("Imprimir");

    await cleanup();
  });

  it("shows nothing when there is nobody", async () => {
    const { container, cleanup } = await mount(
      <CredentialSheet
        rows={[]}
        schoolName="Colegio Sagrado Corazón"
        subject="estudiantes"
        onHide={() => {}}
      />,
    );

    expect(container.textContent).not.toContain("Credenciales de acceso");

    await cleanup();
  });

  it("marks the body while the sheet is on screen, so only it prints", async () => {
    const { cleanup } = await mount(
      <CredentialSheet
        rows={ROWS}
        schoolName="Colegio Sagrado Corazón"
        subject="estudiantes"
        onHide={() => {}}
      />,
    );

    expect(document.body.classList.contains("printing-credentials")).toBe(true);
    expect(document.querySelector("[data-print-target]")).not.toBeNull();

    await cleanup();

    expect(document.body.classList.contains("printing-credentials")).toBe(false);
  });
});
