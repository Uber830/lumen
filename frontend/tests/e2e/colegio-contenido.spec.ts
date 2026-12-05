import { expect, test } from "@playwright/test";

import { SCHOOL_ADMIN as ADMIN } from "./credentials";
import { login, openPanel, READY } from "./panel";

test.describe("el contenido del colegio", () => {
  test("el colegio carga un recurso propio y lo ve en la biblioteca", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);
    await openPanel(page, "/admin/contenido");

    // 1. The administrator loads a resource of the school.
    await page
      .getByRole("button", { name: /Cargar recurso/i })
      .first()
      .click();
    const modal = page.getByRole("dialog").last();
    await expect(modal.getByRole("heading", { name: /Cargar un recurso/i })).toBeVisible(READY);
    await modal.locator("input[type=file]").setInputFiles({
      name: "manual-e2e.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 contenido de prueba"),
    });
    await modal.getByLabel(/Título/i).fill("Manual de convivencia e2e");
    await modal.getByLabel(/Tipo/i).selectOption("Documento");
    await modal.getByLabel(/Área/i).selectOption("Convivencia");
    // The audience is the decision of the school.
    await modal.getByLabel(/Va dirigido a/i).selectOption("admins");
    await modal.getByRole("button", { name: /Cargar el recurso/i }).click();
    await expect(modal).toBeHidden(READY);

    // 2. The resource is in the library, with its origin and its audience.
    const tarjeta = page.locator("ul li article").filter({ hasText: "Manual de convivencia e2e" });
    await expect(tarjeta.first()).toBeVisible(READY);
    await expect(tarjeta.first()).toContainText("Cargado por el colegio");
    await expect(tarjeta.first()).toContainText("Solo administradores");

    // 3. The file is seen inside the platform.
    await tarjeta.first().getByRole("button", { name: /^Ver/ }).click();
    const visor = page.getByRole("dialog").last();
    await expect(visor.getByRole("heading", { name: "Manual de convivencia e2e" })).toBeVisible(
      READY,
    );
    await expect(visor.locator("iframe")).toHaveCount(1);
    await page.keyboard.press("Escape");

    // 4. The school changes the values of its own resource with the pencil.
    await tarjeta
      .first()
      .getByRole("button", { name: /^Editar/ })
      .click();
    const editor = page.getByRole("dialog").last();
    await expect(editor.getByRole("heading", { name: /Editar el recurso/i })).toBeVisible(READY);
    await editor.getByLabel(/Título/i).fill("Manual de convivencia e2e editado");
    await editor.getByRole("button", { name: /Guardar cambios/i }).click();
    await expect(editor).toBeHidden(READY);
    const editada = page
      .locator("ul li article")
      .filter({ hasText: "Manual de convivencia e2e editado" });
    await expect(editada.first()).toBeVisible(READY);

    // 5. The characteristics of the file are in the card of the piece.
    await editada
      .first()
      .getByRole("button", { name: /Características/ })
      .click();
    const ficha = page.getByRole("dialog").last();
    await expect(ficha.getByText("Características del archivo")).toBeVisible(READY);
    await expect(ficha.getByText("manual-e2e.pdf")).toBeVisible(READY);
    await page.keyboard.press("Escape");

    // 6. The school removes its own resource.
    await editada
      .first()
      .getByRole("button", { name: /Quitar/ })
      .click();
    const confirmacion = page.getByRole("dialog").last();
    await confirmacion.getByRole("button", { name: /Quitar el recurso/i }).click();
    await expect(editada).toHaveCount(0, { timeout: 10_000 });
  });
});
