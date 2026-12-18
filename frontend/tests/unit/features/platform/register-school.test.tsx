import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { RegisterSchool } from "@/features/platform/register-school";

import { typeInto } from "../../../support/dom";
import { mount } from "../../../support/render";

const post = vi.fn();

vi.mock("@/lib/api/client", () => ({
  api: {
    get: async () => [],
    post: (path: string, body: unknown) => post(path, body),
  },
  apiBaseUrl: "http://api.test",
}));

const SCHOOL_ID = "22222222-2222-2222-2222-222222222222";

async function render() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const { cleanup } = await mount(
    <QueryClientProvider client={client}>
      <RegisterSchool open onClose={() => {}} />
    </QueryClientProvider>,
  );

  // The dialog is drawn in a portal: it lives in the document, not in the container.
  return { panel: document.body, cleanup };
}

async function click(panel: HTMLElement, label: string) {
  const button = Array.from(panel.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  if (!button) throw new Error(`No se encontró el botón "${label}"`);
  await act(async () => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function inputOf(panel: HTMLElement, placeholder: string): HTMLInputElement {
  const input = panel.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`);
  if (!input) throw new Error(`No se encontró el campo "${placeholder}"`);
  return input;
}

describe("el alta de un colegio", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    post.mockReset();
    post.mockImplementation(async (path: string) => {
      if (path === "/v1/platform/schools") {
        return {
          school_id: SCHOOL_ID,
          admin_user_id: null,
          admin_username: null,
          admin_pin: null,
          access_code: "485213",
        };
      }
      return {
        user_id: "33333333-3333-3333-3333-333333333333",
        username: "lucia.ferreyra",
        pin: "LUMEN2",
        admin_role: "principal",
      };
    });
  });

  it("pide solo los datos del colegio", async () => {
    const { panel, cleanup } = await render();

    expect(panel.textContent).toContain("Nombre del colegio");
    // El alta no pregunta por el administrador: el equipo solo escribe lo que sabe.
    expect(panel.textContent).not.toContain("Nombre del administrador");

    await cleanup();
  });

  it("el colegio se registra sin administrador", async () => {
    const { panel, cleanup } = await render();

    await typeInto(inputOf(panel, "Colegio o instituto"), "El Roble");
    await click(panel, "Registrar colegio");

    // El cuerpo no lleva administrador: el equipo solo escribe lo que sabe.
    expect(post).toHaveBeenCalledWith("/v1/platform/schools", {
      school_name: "El Roble",
      short_code: "El Roble",
      city: null,
    });

    await cleanup();
  });

  it("después de registrarlo, pide el administrador y dice que el colegio está cerrado", async () => {
    const { panel, cleanup } = await render();

    await typeInto(inputOf(panel, "Colegio o instituto"), "Colegio del Roble");
    await click(panel, "Registrar colegio");

    expect(panel.textContent).toContain("Colegio registrado");
    expect(panel.textContent).toContain("Nombre del administrador");
    // Sin administrador el colegio está cerrado: nadie entra.
    expect(panel.textContent).toContain("está cerrado");

    await cleanup();
  });

  it("el administrador se crea con el nombre, y el backend propone el usuario", async () => {
    const { panel, cleanup } = await render();

    await typeInto(inputOf(panel, "Colegio o instituto"), "Colegio del Roble");
    await click(panel, "Registrar colegio");

    await typeInto(inputOf(panel, "Lucía Ferreyra"), "Lucía Ferreyra");
    await click(panel, "Crear el administrador");

    expect(post).toHaveBeenCalledWith(`/v1/platform/schools/${SCHOOL_ID}/admin`, {
      admin_name: "Lucía Ferreyra",
      admin_username: null,
    });

    // La tarjeta de acceso: el usuario y el PIN, y se muestran una sola vez.
    expect(panel.textContent).toContain("lucia.ferreyra");
    expect(panel.textContent).toContain("LUMEN2");

    await cleanup();
  });

  it("ofrece entrar como administrador cuando el colegio lo pide", async () => {
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const { panel, cleanup } = await render();

    await typeInto(inputOf(panel, "Colegio o instituto"), "Colegio del Roble");
    await click(panel, "Registrar colegio");

    expect(panel.textContent).toContain("Entrar como administrador");

    await typeInto(inputOf(panel, "Motivo de la ayuda"), "El colegio pidió cargar sus estudiantes");
    await click(panel, "Entrar como administrador");

    expect(post).toHaveBeenCalledWith(`/v1/platform/schools/${SCHOOL_ID}/admin-session`, {
      reason: "El colegio pidió cargar sus estudiantes",
    });
    // La sesión cambió el alcance: la página se carga de nuevo.
    expect(assign).toHaveBeenCalledWith("/admin");

    assign.mockRestore();
    await cleanup();
  });

  it("el equipo puede escribir el usuario", async () => {
    const { panel, cleanup } = await render();

    await typeInto(inputOf(panel, "Colegio o instituto"), "Colegio del Roble");
    await click(panel, "Registrar colegio");

    await typeInto(inputOf(panel, "Lucía Ferreyra"), "Lucía Ferreyra");
    await typeInto(inputOf(panel, "lucia.ferreyra"), "coordinacion.lucia");
    await click(panel, "Crear el administrador");

    expect(post).toHaveBeenCalledWith(`/v1/platform/schools/${SCHOOL_ID}/admin`, {
      admin_name: "Lucía Ferreyra",
      admin_username: "coordinacion.lucia",
    });

    await cleanup();
  });
});
