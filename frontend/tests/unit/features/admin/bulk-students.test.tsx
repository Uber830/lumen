import { describe, expect, it } from "vite-plus/test";

import { CredentialsTable } from "@/features/admin/screens/admin-students/credentials-table";
import { parseNames } from "@/lib/school/bulk";

import { mount } from "../../../support/render";

const ROWS = [
  {
    user_id: "u1",
    membership_id: "m1",
    full_name: "Ana Test",
    username: "ana.test",
    pin: "LUMEN2",
  },
  {
    user_id: "u2",
    membership_id: "m2",
    full_name: "Mateo Test",
    username: "mateo.test",
    pin: "A1B2C3",
  },
];

describe("parseNames", () => {
  it("takes one name per line and leaves the empty ones out", () => {
    expect(parseNames("Ana Test\n\n  Mateo Test  \n")).toEqual(["Ana Test", "Mateo Test"]);
  });

  it("gives an empty list when there is nothing written", () => {
    expect(parseNames("   \n\n")).toEqual([]);
  });
});

describe("CredentialsTable", () => {
  it("shows the credentials of every student", async () => {
    const { container, cleanup } = await mount(
      <CredentialsTable rows={ROWS} courseLabel="7° A" onHide={() => {}} />,
    );

    expect(container.textContent).toContain("Credenciales de acceso");
    expect(container.textContent).toContain("7° A");
    expect(container.textContent).toContain("Ana Test");
    expect(container.textContent).toContain("ana.test");
    expect(container.textContent).toContain("LUMEN2");
    expect(container.textContent).toContain("Mateo Test");
    expect(container.textContent).toContain("mateo.test");
    expect(container.textContent).toContain("A1B2C3");

    await cleanup();
  });

  it("offers to print the sheet", async () => {
    const { container, cleanup } = await mount(
      <CredentialsTable rows={ROWS} courseLabel="7° A" onHide={() => {}} />,
    );

    const buttons = Array.from(container.querySelectorAll("button")).map((b) => b.textContent);
    expect(buttons).toContain("Imprimir");

    await cleanup();
  });

  it("shows nothing when there is no student", async () => {
    const { container, cleanup } = await mount(
      <CredentialsTable rows={[]} courseLabel="7° A" onHide={() => {}} />,
    );

    expect(container.textContent).not.toContain("Credenciales de acceso");

    await cleanup();
  });
});
