import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { SiteThemeToggle } from "@/features/site/components/site-theme-toggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";

import { mount } from "../../../../support/render";

async function render() {
  const { container, cleanup } = await mount(<SiteThemeToggle />);
  const button = container.querySelector("button")!;
  const label = () => button.getAttribute("aria-label") ?? "";
  const click = async () => {
    await act(async () => {
      button.click();
    });
  };

  return { label, click, cleanup };
}

describe("SiteThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("cycles through the three preferences", async () => {
    const { label, click, cleanup } = await render();

    expect(label()).toContain("Sistema");

    await click();
    expect(label()).toContain("Claro");

    await click();
    expect(label()).toContain("Oscuro");

    await cleanup();
  });

  it("applies and remembers the choice", async () => {
    const { click, cleanup } = await render();

    await click();
    await click();

    // The dark theme is on, and it survives a reload.
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    await cleanup();
  });

  it("says which theme it is, not only with an icon", async () => {
    const { label, cleanup } = await render();

    expect(label()).toContain("Tema:");
    expect(label()).toContain("Cambiar el tema.");

    await cleanup();
  });
});
