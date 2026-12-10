import { expect, type Page } from "@playwright/test";

/** The wait of the panel: the pages are hydrated and the data arrives. */
export const READY = { timeout: 20_000 };

export type PanelAccount = { username: string; code: string; pin: string };

/**
 * The login form arrives server-rendered: a value written before React hydrates it never reaches
 * the state, the submit button stays disabled and the click waits until the timeout. The button
 * is the signal that the state took the values, so the fields are written again until it answers.
 */
export async function fillLogin(page: Page, account: PanelAccount) {
  const username = page.getByLabel(/^Usuario$/i);
  const code = page.getByLabel(/Código del colegio/i);
  const pin = page.getByLabel(/^PIN$/i);
  const submit = page.getByRole("button", { name: /Entrar/i });

  await expect(async () => {
    await username.fill(account.username);
    await code.fill(account.code);
    await pin.fill(account.pin);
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
