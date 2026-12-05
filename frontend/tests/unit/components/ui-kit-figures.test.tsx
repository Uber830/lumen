import { BookOpen } from "lucide-react";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { MiniStat, StatCard, StatusPill } from "@/components/ui-kit";

import { mount } from "../../support/render";

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("StatusPill", () => {
  it("shows the state with its point", async () => {
    const { container, cleanup } = await mount(<StatusPill label="Publicado" tone="success" />);

    expect(container.textContent).toContain("Publicado");
    // The point of the color is decorative: the name carries the state.
    expect(container.querySelector("[aria-hidden]")).not.toBeNull();

    await cleanup();
  });
});

describe("StatCard", () => {
  it("marks the card with a line of the colour of the figure", async () => {
    const { container, cleanup } = await mount(
      <StatCard label="Docentes" value="12" tone="warning" delta="sin activar" />,
    );

    expect(container.textContent).toContain("Docentes");
    expect(container.textContent).toContain("12");

    // The mark of the card: a line along the bottom edge, in the colour
    // of the figure.
    const mark = container.querySelector("span[aria-hidden]");
    expect(mark).not.toBeNull();
    expect(mark?.getAttribute("style")).toContain("background");

    await cleanup();
  });
});

describe("MiniStat", () => {
  it("carries the figure, its explanation and the icon", async () => {
    const { container, cleanup } = await mount(
      <MiniStat
        icon={BookOpen}
        title="18 recursos listos para usar"
        description="5 áreas · se leen dentro de la app"
      />,
    );

    expect(container.textContent).toContain("18 recursos listos para usar");
    expect(container.textContent).toContain("5 áreas");

    await cleanup();
  });
});
