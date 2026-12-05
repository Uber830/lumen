import { expect, test } from "@playwright/test";

import { SEED_LOGIN } from "./credentials";
import { stubLogin, stubSignedInTeacher } from "./site-mock";

test.describe("login", () => {
  test("answers wrong credentials with a generic message", async ({ page }) => {
    await stubLogin(page, 401, {
      detail: "El correo o la contraseña no coinciden.",
      code: "invalid_credentials",
    });

    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Correo institucional").fill("ana@colegio.edu.co");
    await page.getByLabel("Contraseña", { exact: true }).fill("incorrecta");
    await page.getByRole("button", { name: "Entrar" }).click();

    const alert = page.getByRole("alert");
    await expect(alert).toContainText("El correo o la contraseña no coinciden.");
    // The message never says whether the account exists.
    await expect(alert).not.toContainText("ana@colegio.edu.co");
  });

  test("counts down when the attempts run out", async ({ page }) => {
    await stubLogin(
      page,
      429,
      { detail: "Demasiados intentos.", code: "rate_limited", retry_after: 120 },
      { "Retry-After": "120" },
    );

    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Correo institucional").fill("ana@colegio.edu.co");
    await page.getByLabel("Contraseña", { exact: true }).fill(SEED_LOGIN);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByRole("alert")).toContainText("Demasiados intentos");
    await expect(page.getByRole("alert")).toContainText("2 minutos");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeDisabled();
  });

  test("sends each role to its own panel", async ({ page }) => {
    await stubSignedInTeacher(page);

    await page.goto("/login");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Correo institucional").fill("ana@colegio.edu.co");
    await page.getByLabel("Contraseña", { exact: true }).fill(SEED_LOGIN);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/docente$/);
  });

  test("ignores a next parameter that leaves the site", async ({ page }) => {
    await stubSignedInTeacher(page);

    await page.goto("/login?next=https://evil.example/steal");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Correo institucional").fill("ana@colegio.edu.co");
    await page.getByLabel("Contraseña", { exact: true }).fill(SEED_LOGIN);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/docente$/);
  });
});
