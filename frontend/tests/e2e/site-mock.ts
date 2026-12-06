import type { Page } from "@playwright/test";

import { signedInSession } from "../support/session-fixture";
import { siteFixture } from "../support/site-fixture";

/** The e2e job does not run the backend, so the test checks the page only. */
export async function mockSite(page: Page) {
  await page.route("**/v1/public/site", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Cache-Control": "public, max-age=300" },
      body: JSON.stringify(siteFixture),
    });
  });
}

export async function stubLogin(
  page: Page,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  await page.route("**/v1/auth/login", async (route) => {
    await route.fulfill({
      status,
      contentType: "application/json",
      headers,
      body: JSON.stringify(body),
    });
  });
}

/** The panel it lands on is a stub: the navigation is what these tests check. */
export async function stubSignedInTeacher(page: Page) {
  await stubLogin(page, 200, signedInSession());
  await page.route("**/docente", async (route) => {
    await route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Panel</h1>" });
  });
}
