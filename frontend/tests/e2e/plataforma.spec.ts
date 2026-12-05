import { expect, test, type Page } from "@playwright/test";

import { TEAM } from "./credentials";
import { login, openPanel, READY } from "./panel";

// The panel of the platform: the support desk answers from the case, the
// library says what can be done with a piece, and the upload assistant
// asks who is going to see it.

/**
 * A piece of the platform with its own file: the seeded catalog carries the rows of the files,
 * not the files themselves. Created through the API of the session and removed at the end.
 */
async function crearPiezaConArchivo(page: Page, titulo: string): Promise<string> {
  const api = process.env.VITE_API_URL ?? "http://localhost:8010";
  const id = await page.evaluate(
    async ({ api, titulo }) => {
      const cuerpo = new FormData();
      cuerpo.append(
        "file",
        new File([new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52])], "guia-plataforma.pdf", {
          type: "application/pdf",
        }),
      );
      const subido = await fetch(`${api}/v1/platform/uploads`, {
        method: "POST",
        body: cuerpo,
        credentials: "include",
      });
      const archivo = await subido.json();

      const creado = await fetch(`${api}/v1/platform/catalog`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: titulo,
          type: "Guía",
          area: "Convivencia",
          grades: [],
          origin: "upload",
          file_id: archivo.file_id,
          all_schools: true,
        }),
      });
      return (await creado.json()).id as string;
    },
    { api, titulo },
  );
  return id;
}

test.describe("el panel de la plataforma", () => {
  test("la mesa de soporte responde desde el caso y abre conversaciones", async ({ page }) => {
    await login(page, TEAM, /\/super/);
    await openPanel(page, "/super/soporte");

    await expect(page.getByRole("heading", { name: "Soporte y auditoría" })).toBeVisible(READY);

    // The list is cut in pages, like the one of the school.
    await expect(page.getByText(/Mostrando/)).toBeVisible(READY);

    // The table does not answer: the reply is written in the case, which
    // opens from the row.
    const filas = page.locator("table tbody tr");
    await expect(filas.first()).toBeVisible(READY);
    await expect(filas.first().getByRole("button", { name: /^Responder/i })).toHaveCount(0);

    await filas.first().getByRole("button").first().click();
    const caso = page.getByRole("dialog").last();
    await expect(caso.getByRole("button", { name: /^Responder/i })).toBeVisible(READY);
    await page.keyboard.press("Escape");

    // And the team can start the conversation with a school.
    await page
      .getByRole("button", { name: /Enviar solicitud/i })
      .first()
      .click();
    const modal = page.getByRole("dialog").last();
    await expect(modal.getByRole("heading", { name: /Enviar solicitud/i })).toBeVisible(READY);
    await expect(modal.getByLabel(/Colegio/i)).toBeVisible();
    await expect(modal.getByLabel(/Asunto/i)).toBeVisible();
    await expect(modal.getByLabel(/Mensaje/i)).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("la biblioteca muestra el recurso, lo edita y lo resume", async ({ page }) => {
    await login(page, TEAM, /\/super/);

    // The piece of the test has a real file: the seeded one does not, and
    // its preview would have nothing to show.
    const titulo = `Pieza de la biblioteca e2e ${Date.now()}`;
    const id = await crearPiezaConArchivo(page, titulo);

    await openPanel(page, "/super/catalogo");

    const tarjeta = page.locator("ul li article").filter({ hasText: titulo }).first();
    await expect(tarjeta).toBeVisible(READY);

    // The three controls are only the icon: the card does not lose the
    // space with the names.
    await expect(tarjeta.getByRole("button")).toHaveCount(3);

    // The eye: the piece is seen before deciding anything about it.
    await tarjeta.getByRole("button", { name: /^Ver/ }).click();
    const vista = page.getByRole("dialog").last();
    await expect(vista.getByRole("heading", { level: 2 })).toBeVisible(READY);
    // The file is shown: an image, a frame or a video.
    await expect(vista.locator("img, iframe, video")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);

    // The pencil: the values are changed there.
    await tarjeta.getByRole("button", { name: /^Editar/ }).click();
    const editor = page.getByRole("dialog").last();
    await expect(editor.getByLabel(/Título/i)).toBeVisible();
    await expect(editor.getByLabel(/Tipo/i)).toBeVisible();
    await expect(editor.getByLabel(/Área/i)).toBeVisible();
    await expect(editor.getByLabel(/Visible para/i)).toBeVisible();
    await expect(editor.getByRole("button", { name: /Guardar cambios/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);

    // Gestionar: the summary of the piece, with no fields to change.
    await tarjeta.getByRole("button", { name: /^Gestionar/ }).click();
    const panel = page.getByRole("dialog").last();
    // The title of the panel is the only level-two heading: the others
    // are the sections inside.
    await expect(panel.getByRole("heading", { level: 2 })).toBeVisible(READY);
    await expect(panel.locator("input, select, textarea")).toHaveCount(0);
    await expect(panel.getByText(/Estado del material/i)).toBeVisible();
    await expect(panel.getByText(/Colegios con acceso/i)).toBeVisible();
    await page.keyboard.press("Escape");

    // The piece of the test is a draft: it can be deleted.
    const borrada = await page.evaluate(
      async ({ api, id }) => {
        const respuesta = await fetch(`${api}/v1/platform/catalog/${id}`, {
          method: "DELETE",
          credentials: "include",
        });
        return respuesta.status;
      },
      { api: process.env.VITE_API_URL ?? "http://localhost:8010", id },
    );
    expect(borrada).toBe(204);
  });

  test("el asistente pregunta a qué colegios va el recurso", async ({ page }) => {
    await login(page, TEAM, /\/super/);
    await openPanel(page, "/super/catalogo");

    await page
      .getByRole("button", { name: /Cargar recurso/i })
      .first()
      .click();
    const asistente = page.getByRole("dialog").last();
    await expect(asistente.getByRole("heading", { name: /Cargar contenido/i })).toBeVisible(READY);

    // An external link needs no file.
    await asistente.getByRole("button", { name: /Enlazar contenido externo/i }).click();
    await asistente.getByLabel(/URL del recurso/i).fill("https://example.com/recursos/convivencia");
    await asistente.getByRole("button", { name: /Continuar/i }).click();

    // The decision comes before the list of schools.
    await expect(asistente.getByRole("button", { name: /Todos los colegios/i })).toBeVisible(READY);
    await expect(asistente.getByRole("button", { name: /Ciertos colegios/i })).toBeVisible(READY);

    // With "todos" the list of schools is not shown.
    await expect(asistente.getByRole("button", { name: /Colegio Sagrado Corazón/i })).toHaveCount(
      0,
    );

    // With "ciertos" it appears.
    await asistente.getByRole("button", { name: /Ciertos colegios/i }).click();
    await expect(asistente.getByRole("button", { name: /Colegio Sagrado Corazón/i })).toBeVisible(
      READY,
    );
    await page.keyboard.press("Escape");
  });
});
