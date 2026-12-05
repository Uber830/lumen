import { expect, test } from "@playwright/test";

import { mockSite } from "./site-mock";

test.describe("landing", () => {
  test.beforeEach(async ({ page }) => {
    await mockSite(page);
  });

  test("renders the blocks of the index", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "El material de su colegio,",
    );
    await expect(page.getByRole("heading", { name: "El catálogo de material" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Cómo el colegio pone en marcha su material" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Quién usa Lumen y hasta dónde" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Preguntas frecuentes" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Veamos su colegio/ })).toBeVisible();
  });

  test("does not publish the platform role nor the coverage by size", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("PLATAFORMA")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Cobertura por tamaño de colegio" }),
    ).toHaveCount(0);
  });

  test("shows the catalog with its states written out", async ({ page }) => {
    await page.goto("/");

    const table = page.getByRole("table").first();
    await expect(table.getByRole("columnheader", { name: "Ref." })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Área" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Estado" })).toBeVisible();
    const stateColumn = table.getByRole("cell", { name: "Publicado" }).first();
    await expect(stateColumn).toBeVisible();
    await expect(table.getByText("En revisión").last()).toBeVisible();
  });

  test("opens and closes a question", async ({ page }) => {
    await page.goto("/");

    const questions = page.getByRole("group");
    await expect(questions.first()).toHaveAttribute("open", "");
    await expect(questions.nth(1)).not.toHaveAttribute("open", "");

    await questions.nth(1).getByText("¿Qué pasa cuando un material cambia?").click();
    await expect(questions.nth(1)).toHaveAttribute("open", "");
  });

  test("does not scroll sideways on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("follows the theme of the reader", async ({ page }) => {
    await page.goto("/");

    const toggle = page.getByRole("button", { name: /Tema:/ });
    await expect(toggle).toBeVisible();

    // System → light → dark.
    await toggle.click();
    await toggle.click();

    await expect(page.locator("html")).toHaveClass(/dark/);

    const background = await page.evaluate(() => {
      const site = document.querySelector(".idx-site");
      return site ? getComputedStyle(site).backgroundColor : "";
    });
    expect(background).toBe("rgb(11, 14, 20)");
  });

  test("is reachable with the keyboard from the skip link", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeFocused();
  });
});
