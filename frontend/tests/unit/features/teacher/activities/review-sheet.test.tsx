// The review sheet of the teacher: the frame of the review (the students
// with their state, the one being read, the actions of the foot) and
// nothing that does not belong to it.

import { describe, expect, it, vi } from "vite-plus/test";

import { ReviewSheet } from "@/features/teacher/activities/review-sheet";

import { mountText } from "../../../../support/render";

vi.mock("@/components/dialog", () => ({
  Dialog: ({ open, children }: { open?: boolean; children: React.ReactNode }) =>
    open === false ? null : <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));

const STUDENTS = [
  { id: "s1", name: "Mateo Acosta", state: "pending" as const },
  { id: "s2", name: "Mariana Jansen", state: "graded" as const, detail: "4.5" },
];

describe("the review sheet", () => {
  it("shows the students of the course with their state", async () => {
    const text = await mountText(
      <ReviewSheet
        open
        onClose={() => {}}
        title="Taller de fracciones"
        kind="Tarea"
        state="Por calificar"
        courseLabel="7° A · Matemáticas"
        students={STUDENTS}
        currentId="s1"
        onSelectStudent={() => {}}
      >
        <p>La entrega del estudiante</p>
      </ReviewSheet>,
    );

    expect(text).toContain("Taller de fracciones");
    expect(text).toContain("Por calificar");
    expect(text).toContain("7° A · Matemáticas");
    expect(text).toContain("Mateo Acosta");
    expect(text).toContain("Mariana Jansen");
    expect(text).toContain("La entrega del estudiante");
  });

  it("does not show what else the student owes", async () => {
    const text = await mountText(
      <ReviewSheet
        open
        onClose={() => {}}
        title="Taller de fracciones"
        kind="Tarea"
        state="Por calificar"
        courseLabel="7° A · Matemáticas"
        students={STUDENTS}
        currentId="s1"
        onSelectStudent={() => {}}
      >
        <p>La entrega del estudiante</p>
      </ReviewSheet>,
    );

    expect(text).not.toContain("pendiente");
  });

  it("shows the actions of the foot", async () => {
    const text = await mountText(
      <ReviewSheet
        open
        onClose={() => {}}
        title="Taller de fracciones"
        kind="Tarea"
        state="Por calificar"
        courseLabel="7° A · Matemáticas"
        students={STUDENTS}
        currentId="s1"
        onSelectStudent={() => {}}
        footer={<button type="button">Calificar a Mateo Acosta</button>}
      >
        <p>La entrega del estudiante</p>
      </ReviewSheet>,
    );

    expect(text).toContain("Calificar a Mateo Acosta");
  });
});
