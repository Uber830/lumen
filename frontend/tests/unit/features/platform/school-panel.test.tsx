import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { SchoolPanel } from "@/features/platform/school-panel";
import type { SchoolDetail } from "@/lib/platform/types";

import { typeInto } from "../../../support/dom";
import { mount } from "../../../support/render";

const mocks = vi.hoisted(() => ({
  startSession: vi.fn(),
  closeSession: vi.fn(),
  eraseSchool: vi.fn(),
  detail: null as unknown,
}));

vi.mock("@/lib/platform/hooks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/platform/hooks")>();
  return {
    ...actual,
    useSchool: () => ({ data: mocks.detail }),
    useSetSchoolMaterialAccess: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useIssueSchoolAdminPin: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useCreateSchoolAdmin: () => ({
      mutateAsync: vi.fn(),
      isPending: false,
      reset: vi.fn(),
    }),
    useStartAdminSession: () => ({
      mutateAsync: mocks.startSession,
      isPending: false,
      reset: vi.fn(),
    }),
    useCloseAdminSession: () => ({ mutateAsync: mocks.closeSession, isPending: false }),
    useDeleteSchool: () => ({
      mutateAsync: mocks.eraseSchool,
      isPending: false,
      reset: vi.fn(),
    }),
  };
});

const SCHOOL_ID = "44444444-4444-4444-4444-444444444444";

function detail(overrides: Partial<SchoolDetail> = {}): SchoolDetail {
  return {
    id: SCHOOL_ID,
    name: "Colegio del Roble",
    short_code: "ROB",
    city: "Bogotá",
    status: "active",
    access_code: "485213",
    students: 0,
    teachers: 0,
    covered: 0,
    total: 0,
    admins: [],
    admin_sessions: [],
    catalog: [],
    ...overrides,
  };
}

async function render() {
  const { cleanup } = await mount(<SchoolPanel schoolId={SCHOOL_ID} onClose={() => {}} />);
  // The panel is drawn in a portal: it lives in the document, not in the container.
  return { panel: document.body, cleanup };
}

function buttonOf(panel: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(panel.querySelectorAll("button")).find((candidate) =>
    candidate.textContent?.includes(text),
  );
  if (!button) throw new Error(`No se encontró el botón "${text}"`);
  return button;
}

function inputOf(panel: HTMLElement, label: string): HTMLInputElement {
  const input = panel.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (!input) throw new Error(`No se encontró el campo "${label}"`);
  return input;
}

describe("el panel del colegio en la consola de plataforma", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    mocks.startSession.mockReset();
    mocks.closeSession.mockReset();
    mocks.eraseSchool.mockReset();
    mocks.detail = detail();
  });

  it("ofrece la ayuda: entrar como administrador del colegio", async () => {
    const { panel, cleanup } = await render();

    expect(panel.textContent).toContain("Ayuda al colegio");
    expect(panel.textContent).toContain("Entrar como administrador");
    // Sin motivo la ayuda no se abre: el motivo va al caso de la auditoría.
    expect(buttonOf(panel, "Entrar como administrador").disabled).toBe(true);

    await cleanup();
  });

  it("abre la ayuda con el motivo del caso", async () => {
    mocks.startSession.mockResolvedValue({
      membership_id: "m1",
      school_id: SCHOOL_ID,
      expires_at: "2026-12-18T18:00:00Z",
    });
    const { panel, cleanup } = await render();

    await typeInto(inputOf(panel, "Motivo de la ayuda"), "El colegio pidió cargar sus estudiantes");
    await act(async () => {
      buttonOf(panel, "Entrar como administrador").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(mocks.startSession).toHaveBeenCalledWith({
      schoolId: SCHOOL_ID,
      reason: "El colegio pidió cargar sus estudiantes",
    });

    await cleanup();
  });

  it("muestra quién está dentro y deja salir del colegio", async () => {
    mocks.detail = detail({
      admin_sessions: [
        {
          membership_id: "m1",
          school_id: SCHOOL_ID,
          user_id: "u1",
          username: "super",
          full_name: "Equipo Lumen",
          expires_at: "2026-12-18T18:00:00Z",
          reason: "El colegio pidió cargar sus estudiantes",
          state: "activo",
        },
      ],
    });
    const { panel, cleanup } = await render();

    expect(panel.textContent).toContain("Equipo Lumen");
    expect(panel.textContent).toContain("Salir del colegio");

    await act(async () => {
      buttonOf(panel, "Salir del colegio").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(mocks.closeSession).toHaveBeenCalledWith("m1");

    await cleanup();
  });

  it("borra el colegio solo cuando se escribe su nombre", async () => {
    mocks.eraseSchool.mockResolvedValue({ school_id: SCHOOL_ID });
    const { panel, cleanup } = await render();

    await act(async () => {
      buttonOf(panel, "Borrar el colegio").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    const erase = buttonOf(panel, "Borrar para siempre");
    expect(erase.disabled).toBe(true);

    await typeInto(inputOf(panel, "El nombre del colegio"), "Colegio del Roble");
    await act(async () => {
      buttonOf(panel, "Borrar para siempre").dispatchEvent(
        new MouseEvent("click", { bubbles: true }),
      );
    });

    expect(mocks.eraseSchool).toHaveBeenCalledWith({ schoolId: SCHOOL_ID, confirm: true });

    await cleanup();
  });
});
