import { expect, test } from "@playwright/test";

import { mockSite } from "./site-mock";

test.describe("smoke", () => {
  test("landing page renders with Lumen branding", async ({ page }) => {
    await mockSite(page);
    await page.goto("/");

    await expect(page).toHaveTitle(/Lumen/i);
    await expect(page.getByRole("link", { name: /Lumen/i }).first()).toBeVisible();
  });

  test("login page renders the sign-in form", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: /Iniciar sesión/i })).toBeVisible();
    await expect(page.getByLabel(/^Usuario$/i)).toBeVisible();
    await expect(page.getByLabel(/^PIN$/i)).toBeVisible();
    // The school is not asked for: the username already says where the person enters.
    await expect(page.getByLabel(/Código del colegio/i)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Entrar/i })).toBeVisible();
  });

  test("the login does not offer a self-service registration", async ({ page }) => {
    await page.goto("/login");

    // The schools are onboarded by the platform team: the site only invites to contact them.
    await expect(page.getByRole("link", { name: /Regístrelo/i })).toHaveCount(0);
    await expect(page.getByText(/Solicite su acceso/i)).toBeVisible();
  });
});
