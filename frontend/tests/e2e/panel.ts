import type { Page } from "@playwright/test";

/** The wait of the panel: the pages are hydrated and the data arrives. */
export const READY = { timeout: 20_000 };

export type PanelAccount = { email: string; password: string };

export async function login(page: Page, account: PanelAccount, panel: RegExp) {
  await page.goto("/login");
  // The form is controlled: the values only reach the state when the page is hydrated, so the wait
  // is part of the login.
  await page.waitForLoadState("networkidle");
  const email = page.getByLabel(/Correo institucional/i);
  await email.click();
  await email.fill(account.email);
  await page.getByLabel(/^Contraseña$/i).fill(account.password);
  await page.getByRole("button", { name: /Entrar/i }).click();
  await page.waitForURL(panel);
}

export async function openPanel(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}
