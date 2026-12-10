import { describe, expect, it } from "vite-plus/test";

import { AccessDataCard } from "@/features/platform/access-data-card";

import { mount } from "../../../support/render";

const DATA = {
  username: "coordinacion.colegio",
  pin: "LUMEN2",
  accessCode: "485213",
};

describe("AccessDataCard", () => {
  it("shows the three credentials of the school", async () => {
    const { container, cleanup } = await mount(<AccessDataCard data={DATA} />);

    expect(container.textContent).toContain("Datos de acceso");
    expect(container.textContent).toContain("Usuario");
    expect(container.textContent).toContain("coordinacion.colegio");
    expect(container.textContent).toContain("PIN");
    expect(container.textContent).toContain("LUMEN2");
    expect(container.textContent).toContain("Código del colegio");
    expect(container.textContent).toContain("485213");
    // The PIN travels once: the card says it.
    expect(container.textContent).toContain("una sola vez");

    await cleanup();
  });

  it("offers a button to copy each value", async () => {
    const { container, cleanup } = await mount(<AccessDataCard data={DATA} />);

    const labels = Array.from(container.querySelectorAll("button")).map((button) =>
      button.getAttribute("aria-label"),
    );
    expect(labels).toContain("Copiar Usuario");
    expect(labels).toContain("Copiar PIN");
    expect(labels).toContain("Copiar Código del colegio");

    await cleanup();
  });
});
