import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { loginHref, siteHref } from "@/features/site/app-url";

describe("siteHref", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("leaves the anchors and the mail addresses alone", () => {
    expect(siteHref("#indice")).toBe("#indice");
    expect(siteHref("mailto:hola@lumen.co")).toBe("mailto:hola@lumen.co");
  });

  it("keeps the relative sign-in when the build does not say where the app is", () => {
    vi.stubEnv("VITE_APP_URL", "");

    expect(loginHref()).toBe("/login");
    expect(siteHref("/login")).toBe("/login");
  });

  it("sends the sign-in to the application when the build says which host it is", () => {
    // The site can be published apart from the application, and a relative
    // /login does not exist there.
    vi.stubEnv("VITE_APP_URL", "https://app.example/");

    expect(loginHref()).toBe("https://app.example/login");
    expect(siteHref("/login")).toBe("https://app.example/login");
  });
});
