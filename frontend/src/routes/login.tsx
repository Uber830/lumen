import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { LoginPage } from "@/features/site/components/login-page";
import {
  destinationForContext,
  destinationForSession,
  safeNext,
} from "@/features/site/destination";
import { useSiteContent } from "@/features/site/use-site-content";
import { getCurrentSession } from "@/lib/auth/functions";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Iniciar sesión — Lumen" },
      {
        name: "description",
        content: "Accede a tu colegio en Lumen como admin, docente o estudiante.",
      },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "Iniciar sesión — Lumen" },
      {
        property: "og:description",
        content: "Acceso unificado para administradores, docentes y estudiantes.",
      },
    ],
  }),
  component: LoginRoute,
});

function LoginRoute() {
  /** `next` comes from the URL, not `validateSearch`: declaring it there would require
   * the search params. */
  const [next] = useState<string | undefined>(() =>
    typeof window === "undefined"
      ? undefined
      : (new URLSearchParams(window.location.search).get("next") ?? undefined),
  );
  const site = useSiteContent();
  const contactEmail = site.data?.contact_email ?? "";
  const [checking, setChecking] = useState(true);

  // A person who is already signed in does not need this form: they go straight to their
  // panel. The check asks the server (the session lives in a cookie it cannot read), and
  // the site published as static files has no server to ask: there the form is shown.
  useEffect(() => {
    let alive = true;
    void getCurrentSession()
      .then((session) => {
        if (!alive || !session) return;
        // A full load, so the panel starts with the session it needs.
        window.location.assign(safeNext(next) ?? destinationForContext(session));
      })
      .catch(() => {
        // Without a server there is no session to look for.
      })
      .finally(() => {
        if (alive) setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, [next]);

  /** Where the user lands: `next` wins when local; absolute URLs are ignored. */
  function onSignedIn(session: Parameters<typeof destinationForSession>[0]) {
    const target = safeNext(next) ?? destinationForSession(session);
    // A full load, so the panel starts with the session it needs.
    window.location.assign(target);
  }

  if (checking) return <CheckingSession />;

  return <LoginPage onSignedIn={onSignedIn} contactEmail={contactEmail} />;
}

/** The screen while the session is looked for: it lasts as long as the answer. */
function CheckingSession() {
  return (
    <div className="idx-site min-h-screen">
      <main className="flex min-h-screen items-center justify-center px-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-3">
          Comprobando la sesión…
        </p>
      </main>
    </div>
  );
}
