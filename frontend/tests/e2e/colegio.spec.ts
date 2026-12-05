import { expect, test } from "@playwright/test";

import { SCHOOL_ADMIN as ADMIN } from "./credentials";
import { login, openPanel, READY } from "./panel";

test.describe("el panel del colegio", () => {
  test("la sesión del administrador abre su panel", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);

    await expect(page.getByRole("heading", { name: "Panel del colegio" })).toBeVisible(READY);
    // The top bar shows the school and the period, not a search.
    await expect(page.getByText("Colegio Sagrado Corazón").first()).toBeVisible(READY);
  });

  test("la biblioteca solo muestra el material habilitado del colegio", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);
    await openPanel(page, "/admin/contenido");

    // The library is a shelf of resources: each one is a card with its
    // cover, its name and the button that opens it.
    const tarjetas = page.locator("ul li article");
    await expect(tarjetas.first()).toBeVisible(READY);
    await expect(tarjetas.first().getByRole("button", { name: /^Ver/ })).toBeVisible();
    // The filters of the shelf: the search, the area and the audience.
    await expect(page.getByLabel(/Buscar por título/i)).toBeVisible();
    await expect(page.getByLabel(/Filtrar por área/i)).toBeVisible();
    await expect(page.getByLabel(/Filtrar por destinatario/i)).toBeVisible();
    // The view is read only: the school does not upload nor publish.
    await expect(page.getByRole("button", { name: /Subir|Publicar/i })).toHaveCount(0);
  });

  test("el módulo de ICFES avisa que viene en camino", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);
    await openPanel(page, "/admin/icfes-colegio");

    await expect(page.getByRole("heading", { name: "ICFES" })).toBeVisible(READY);
    // The module is still being tuned: the panel says so instead of
    // showing half-made simulations.
    await expect(page.getByText("Próximamente")).toBeVisible(READY);
  });

  test("el soporte abre una solicitud con su hilo", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);
    await openPanel(page, "/admin/soporte");

    await expect(page.getByRole("heading", { name: "Soporte" })).toBeVisible(READY);
    // The list is long and cut in pages, like the one of Asignaciones:
    // the footer shows even when everything fits in one page.
    await expect(page.getByText(/Mostrando/)).toBeVisible(READY);

    await page
      .getByRole("button", { name: /Enviar solicitud/i })
      .first()
      .click();
    await page.getByLabel(/Asunto/i).fill("Solicitud de la prueba e2e");
    await page.getByLabel(/Mensaje/i).fill("Los docentes de 7° A no ven el material de ciencias.");
    await page
      .getByRole("button", { name: /Enviar solicitud/i })
      .last()
      .click();

    await expect(page.getByText("Solicitud de la prueba e2e").first()).toBeVisible(READY);
  });
});
