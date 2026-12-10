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
  useIssueMemberPin: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: false,
    error: null,
  }),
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
    username: "docente.pendiente",
    email: null,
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

  it("does not keep the PIN: it offers to issue one", async () => {
    // The PIN is not stored, so the admin always asks for a new one.
    const { container, cleanup } = await render();

    expect(container.textContent).toContain("PIN de acceso");
    expect(container.textContent).toContain("Emitir PIN de acceso");
    expect(container.textContent).not.toContain("pin-nuevo");

    await cleanup();
  });

  it("shows the PIN right after it is issued", async () => {
    mocks.mutateAsync.mockResolvedValueOnce({ pin: "pin-nuevo" });

    const { container, cleanup } = await render();

    const button = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Emitir PIN de acceso",
    );
    await act(async () => {
      button?.click();
    });

    expect(container.textContent).toContain("pin-nuevo");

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

    expect(container.textContent).toContain("Usuario");
    expect(container.textContent).toContain("docente.pendiente");
    expect(container.textContent).toContain("Ingreso");
    expect(container.textContent).toContain("Acceso");
    expect(container.textContent).toContain("Activado");
    expect(container.textContent).toContain("Estado");
    expect(container.textContent).toContain("Acceso al material");

    await cleanup();
  });

  it("does not show the courses of the person", async () => {
    // The courses and the subjects of a teacher are changed in the assign view, not here.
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
