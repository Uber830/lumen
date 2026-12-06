import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";

import { mount } from "../../support/render";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
  });

  it("renders the same markup the server sent", () => {
    // The stored preference lives in the browser: if the first render read it, the client
    // HTML would differ from the server one and React would report a hydration mismatch.
    const html = renderToString(<ThemeToggle />);

    expect(html).toContain("Tema: Sistema");
    expect(html).not.toContain("Tema: Claro");
  });

  it("picks up the stored preference after the mount", async () => {
    // The other half of the contract: the preference is applied one tick later.
    const { container, cleanup } = await mount(<ThemeToggle />);

    expect(container.innerHTML).toContain("Tema: Claro");

    await cleanup();
  });

  it("spells the theme out in the sidebar variant", async () => {
    // The icon alone is not enough to tell the themes apart.
    const { container, cleanup } = await mount(<ThemeToggle variant="menu" />);

    expect(container.textContent).toContain("Tema");
    expect(container.textContent).toContain("Claro");

    await cleanup();
  });
});
