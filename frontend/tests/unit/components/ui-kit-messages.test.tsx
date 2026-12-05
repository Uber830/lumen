import { beforeEach, describe, expect, it } from "vite-plus/test";

import { Callout, EmptyHint, EmptyState } from "@/components/ui-kit";

import { mount } from "../../support/render";

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("EmptyState", () => {
  it("says what happened, why and what to do", async () => {
    const { container, cleanup } = await mount(
      <EmptyState
        title="Sin material en el catálogo"
        description="Los filtros no encontraron nada."
        action={<button type="button">Quitar los filtros</button>}
      />,
    );

    expect(container.textContent).toContain("Sin material en el catálogo");
    expect(container.textContent).toContain("Los filtros no encontraron nada.");
    expect(container.textContent).toContain("Quitar los filtros");

    await cleanup();
  });
});

describe("EmptyHint", () => {
  it("accepts a plain text as the explanation", async () => {
    const { container, cleanup } = await mount(<EmptyHint>Aún no hay docentes.</EmptyHint>);

    expect(container.textContent).toContain("Aún no hay docentes.");

    await cleanup();
  });
});

describe("Callout", () => {
  it("says the title and the explanation, with the icon", async () => {
    const { container, cleanup } = await mount(
      <Callout tone="info" title="El material lo carga Lumen">
        Escríbele a tu coordinador si falta algo.
      </Callout>,
    );

    expect(container.textContent).toContain("El material lo carga Lumen");
    expect(container.textContent).toContain("Escríbele a tu coordinador");
    expect(container.querySelector("svg")).not.toBeNull();

    await cleanup();
  });
});
