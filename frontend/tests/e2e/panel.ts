import { expect, type Page } from "@playwright/test";

/** The wait of the panel: the pages are hydrated and the data arrives. */
export const READY = { timeout: 20_000 };

export type PanelAccount = { email: string; password: string };

/**
 * The login form arrives server-rendered: a value written before React hydrates it never reaches
 * the state, the submit button stays disabled and the click waits until the timeout. The button
 * is the signal that the state took the values, so the fields are written again until it answers.
 */
export async function fillLogin(page: Page, account: PanelAccount) {
  const email = page.getByLabel(/Correo institucional/i);
  const password = page.getByLabel(/^Contraseña$/i);
  const submit = page.getByRole("button", { name: /Entrar/i });

  await expect(async () => {
    await email.fill(account.email);
    await password.fill(account.password);
    await expect(submit).toBeEnabled({ timeout: 1_000 });
  }).toPass({ timeout: READY.timeout });
}

export async function login(page: Page, account: PanelAccount, panel: RegExp) {
  await page.goto("/login");
  await fillLogin(page, account);
  await page.getByRole("button", { name: /Entrar/i }).click();
  await page.waitForURL(panel);
}

export async function openPanel(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}
