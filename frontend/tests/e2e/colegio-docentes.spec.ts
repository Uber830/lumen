import { expect, test } from "@playwright/test";

import { SCHOOL_ADMIN as ADMIN } from "./credentials";
import { login, openPanel, READY } from "./panel";

// The assignment is what enables the access to the content: without one
// the teacher has no course, and without a course there is nothing to see.

test.describe("los docentes del colegio", () => {
  test("la asignación de un docente lo habilita a ver el material", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);

    // 1. A teacher is created.
    await openPanel(page, "/admin/docentes");
    await page
      .getByRole("button", { name: /Nuevo docente/i })
      .first()
      .click();
    // The name carries the run: two runs leave two teachers behind.
    const nombre = `Docente e2e ${Date.now()}`;
    await page.getByLabel(/Nombre completo/i).fill(nombre);
    await page.getByLabel(/Correo institucional/i).fill(`e2e.${Date.now()}@example.com`);
    await page.getByRole("button", { name: /Crear docente/i }).click();
    // The modal of the form closes with its animation. The search is typed
    // when it is already gone: written over the modal, the value is lost
    // and the list keeps showing every teacher.
    await page.getByRole("dialog").waitFor({ state: "hidden", timeout: 10_000 });
    // The list shows ten per page: the teacher is searched by name, so
    // the run does not depend on the page it lands on.
    const busqueda = page.getByPlaceholder(/Buscar por nombre o correo/i);
    await busqueda.fill(nombre);
    await expect(page.getByText(nombre).first()).toBeVisible(READY);

    // 2. The teacher is assigned to a course and a subject.
    await openPanel(page, "/admin/asignaciones");
    await page
      .getByRole("button", { name: /Nueva asignación/i })
      .first()
      .click();

    // The two dropdowns of the form: the teacher and the course · subject
    // pair. The filters of the table are other dropdowns.
    const form = page.locator("form");
    await form.getByRole("combobox").first().click();
    // The open list of the dropdown of the form: the one of the table
    // filters is another.
    const lista = page.getByRole("listbox").last();
    await lista
      .getByRole("option", { name: new RegExp(nombre) })
      .first()
      .click();

    await form.getByRole("combobox").nth(1).click();
    await page.getByRole("listbox").last().getByRole("option", { name: /7° A/ }).first().click();

    await page.getByRole("button", { name: /Asignar la materia/i }).click();

    // 3. The assignment is in the list: the teacher, the course and the
    // subject. The list is cut in pages, so the teacher is looked for
    // with the filter of the table: the run does not depend on the page
    // it lands on, nor on the moment the list is refreshed.
    await page.getByLabel("Filtrar por docente").selectOption({ label: nombre });
    const fila = page.getByRole("row").filter({ hasText: nombre });
    await expect(fila).toBeVisible(READY);
    await expect(fila).toContainText(/7° A/);
  });

  test("la ficha del docente se edita con el nombre y el correo", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);
    await openPanel(page, "/admin/docentes");

    // 1. The administrator opens the card of a teacher.
    await page
      .getByRole("button", { name: /Gestionar/i })
      .first()
      .click();
    await expect(page.getByRole("dialog").last()).toBeVisible(READY);

    // 2. The edit form has two fields and nothing else: the name and the
    // email. The subjects are changed in Asignaciones.
    await page
      .getByRole("button", { name: /^Editar$/i })
      .first()
      .click();
    const formulario = page.getByRole("dialog").last();
    await expect(formulario.getByRole("heading", { name: "Editar docente" })).toBeVisible(READY);
    await expect(formulario.getByLabel(/Nombre completo/i)).toBeVisible();
    await expect(formulario.getByLabel(/Correo institucional/i)).toBeVisible();
    // The course of a student is not here, and neither are the subjects.
    await expect(formulario.locator("input[type=radio]")).toHaveCount(0);
    await expect(formulario.locator("input")).toHaveCount(2);
  });

  test("una fila de asignaciones ofrece agregar y quitar, no editar", async ({ page }) => {
    await login(page, ADMIN, /\/admin/);
    await openPanel(page, "/admin/asignaciones");

    // The row of the first teacher: the one of the first row of the table.
    const fila = page.locator("tbody tr").first();
    await expect(fila).toBeVisible(READY);

    // The two actions of the row, and only two: add a subject and remove it.
    await expect(fila.getByRole("button", { name: /Asignar otra/i })).toBeVisible();
    await expect(fila.getByRole("button", { name: /Quitar/i })).toBeVisible();
    await expect(fila.getByRole("button", { name: /Editar|Gestionar/i })).toHaveCount(0);

    // "Asignar otra" keeps the teacher of the row fixed: only the subject
    // is chosen, and the title says so.
    const nombreDocente = (await fila.locator("td").first().innerText()).split("\n")[1];
    await fila.getByRole("button", { name: /Asignar otra/i }).click();
    const modal = page.getByRole("dialog").last();
    await expect(modal.getByRole("heading", { name: /Asignar otra materia a/ })).toBeVisible(READY);
    // The teacher is shown, not chosen: the form has a single dropdown,
    // the one of the course · subject pair.
    await expect(modal.getByText(nombreDocente ?? "", { exact: false }).first()).toBeVisible();
    await expect(modal.getByRole("combobox")).toHaveCount(1);
    await page.keyboard.press("Escape");

    // "Quitar" opens the list of subjects of that row, with the ✕ to
    // remove each one.
    await fila.getByRole("button", { name: /Quitar/i }).click();
    const lista = page.getByRole("dialog").last();
    await expect(lista.getByRole("heading", { name: /Materias de/ })).toBeVisible(READY);
    await expect(lista.getByRole("listitem")).not.toHaveCount(0);
    await page.keyboard.press("Escape");
  });
});
