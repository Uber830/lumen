import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { SchoolMember } from "@/features/academics/types";
import { MemberManageDialog } from "@/features/admin/member-manage-dialog";

import { mount } from "../../../support/render";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
}));

vi.mock("@/lib/users/invitations", () => ({
  useUpdateMembership: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
    error: null,
  }),
  useCreateActivationLink: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
    error: null,
  }),
  activationLink: (token: string) => `http://localhost/activar?token=${token}`,
}));

function member(overrides: Partial<SchoolMember> = {}): SchoolMember {
  return {
    membership_id: "membership-1",
    school_id: "school-1",
    user_id: "user-1",
    role: "teacher",
    is_primary: true,
    joined_at: "2026-11-01T00:00:00Z",
    full_name: "Docente Pendiente",
    email: "pendiente@colegio.edu",
    phone: null,
    avatar_url: null,
    revoked_at: null,
    account_activated: false,
    ...overrides,
  };
}

function render(props: Partial<React.ComponentProps<typeof MemberManageDialog>> = {}) {
  return mount(
    <MemberManageDialog
      member={member()}
      roleLabel="docente"
      onClose={() => {}}
      onEdit={() => {}}
      {...props}
    />,
  );
}

describe("MemberManageDialog", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    mocks.mutateAsync.mockClear();
  });

  it("does not keep a link: it offers to generate one", async () => {
    // The link is not stored, so the admin always asks for a new one.
    const { container, cleanup } = await render();

    expect(container.textContent).toContain("Enlace de activación");
    expect(container.textContent).toContain("Generar enlace de activación");
    expect(container.textContent).not.toContain("token-123");

    await cleanup();
  });

  it("hides the link once the account is activated", async () => {
    const { container, cleanup } = await render({
      member: member({ account_activated: true }),
    });

    expect(container.textContent).not.toContain("Enlace de activación");

    await cleanup();
  });

  it("shows the link right after it is generated", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({ activation_token: "token-nuevo" });

    const { container, cleanup } = await render();

    const button = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Generar enlace de activación",
    );
    await act(async () => {
      button?.click();
    });

    expect(container.textContent).toContain("token-nuevo");

    await cleanup();
  });

  it("shows the data of the person and the access", async () => {
    const { container, cleanup } = await render({
      member: member({
        access: "activado",
        courses: ["7° A"],
        subjects: ["Matemáticas"],
      }),
    });

    expect(container.textContent).toContain("Correo");
    expect(container.textContent).toContain("Ingreso");
    expect(container.textContent).toContain("Acceso");
    expect(container.textContent).toContain("Activado");
    expect(container.textContent).toContain("Estado");
    expect(container.textContent).toContain("Acceso al material");

    await cleanup();
  });

  it("does not show the courses of the person", async () => {
    // The courses and the subjects of a teacher are changed in the
    // assign view: in this drawer there is nothing to change.
    const { container, cleanup } = await render({
      member: member({
        access: "activado",
        courses: ["7° A"],
        subjects: ["Matemáticas"],
      }),
    });

    expect(container.textContent).not.toContain("Curso · Materia");
    expect(container.textContent).not.toContain("7° A");
    expect(container.textContent).not.toContain("Matemáticas");

    await cleanup();
  });

  it("offers to edit and to turn the access off", async () => {
    const { container, cleanup } = await render();

    const buttons = Array.from(container.querySelectorAll("button")).map((b) => b.textContent);
    expect(buttons).toContain("Cerrar");
    expect(buttons).toContain("Editar");
    expect(buttons).toContain("Desactivar acceso");

    await cleanup();
  });
});
