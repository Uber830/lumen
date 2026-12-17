// The address of the application, where the session lives.
//
// The public site is published in Azure Static Web Apps and the application in
// an App Service: two hosts. The sign-in lives in the application, so the
// links to it point there when the build says which host that is, and stay
// relative when it does not.

/** The host of the application, without the trailing slash. */
function appUrl(): string {
  return (import.meta.env.VITE_APP_URL ?? "").replace(/\/$/, "");
}

/** Where the sign-in is. */
export function loginHref(): string {
  const app = appUrl();
  return app ? `${app}/login` : "/login";
}

/** A link of the copy that points to the sign-in goes to the application: the copy is edited
 * from the database, where the host of the deployment is not known. */
export function siteHref(href: string): string {
  return href === "/login" ? loginHref() : href;
}
