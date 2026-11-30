// =============================================================================
// The review of a task.
// -----------------------------------------------------------------------------
// The teacher reads the delivery of a student and, at the foot of the
// sheet, turns it into a grade. These tests check the two things that
// changed: the material that travels with the task, and the action that
// grades the delivery.
// =============================================================================

import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TaskReview } from "@/features/teacher/activities/task-review";

const { mutateAsyncMock } = vi.hoisted(() => ({ mutateAsyncMock: vi.fn() }));

vi.mock("@/components/dialog", () => ({
  Dialog: ({ open, children }: { open?: boolean; children: React.ReactNode }) =>
    open === false ? null : <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));

vi.mock("@/features/teacher/use-course-roster", () => ({
  useCourseRoster: () => ({
    students: [{ studentId: "s1", name: "Mateo Acosta", email: null }],
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@/features/teacher/use-review", () => ({
  useTaskDeliveries: () => ({
    data: [
      {
        id: "sub1",
        school_id: "s1",
        task_id: "t1",
        student_id: "s1",
        body: "1) 1/2 + 1/4 = 3/4",
        file_path: null,
        status: "submitted",
        submitted_at: "2026-01-02T00:00:00Z",
        grade: null,
        feedback: null,
        graded_by: null,
        graded_at: null,
        created_at: "2026-01-02T00:00:00Z",
        updated_at: "2026-01-02T00:00:00Z",
      },
    ],
    isLoading: false,
    isError: false,
    error: null,
  }),
}));

vi.mock("@/lib/storage/hooks", () => ({
  useGradeSubmission: () => ({
    mutateAsync: mutateAsyncMock,
    isPending: false,
    isError: false,
  }),
}));

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(element: React.ReactNode): Promise<string> {
  const container = await renderContainer(element);
  return container.textContent ?? "";
}

async function renderContainer(element: React.ReactNode): Promise<HTMLDivElement> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  return container;
}

/** The button whose text says what the teacher wants to do. */
function buttonOf(container: HTMLElement, text: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll("button")].find((button) =>
    button.textContent?.includes(text),
  );
}

/** Write in an input the way the teacher does. */
async function type(container: HTMLElement, selector: string, value: string): Promise<void> {
  const input = container.querySelector<HTMLInputElement>(selector);
  if (!input) return;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function sheet(props: Partial<React.ComponentProps<typeof TaskReview>> = {}) {
  return (
    <TaskReview
      open
      onClose={() => {}}
      taskId="t1"
      taskTitle="Taller de fracciones"
      maxScore={20}
      attachmentPath="class-content/s1/cs1/taller-fracciones.txt"
      attachmentName="taller-fracciones.txt"
      attachmentType="text/plain"
      courseId="c1"
      courseLabel="7° A · Matemáticas"
      schoolId="s1"
      description="Resolvé los puntos 1 a 3."
      {...props}
    />
  );
}

describe("the review of a task", () => {
  beforeEach(() => {
    mutateAsyncMock.mockReset();
  });

  it("shows the delivery of the student", async () => {
    const text = await render(sheet());

    expect(text).toContain("Lo que entregó");
    expect(text).toContain("1/2 + 1/4 = 3/4");
  });

  it("shows the material the teacher gave to the course", async () => {
    const text = await render(sheet());

    expect(text).toContain("Material que le entregaste");
    expect(text).toContain("taller-fracciones.txt");
  });

  it("offers to grade the student that is being read", async () => {
    const text = await render(sheet());

    expect(text).toContain("Calificar a Mateo Acosta");
  });

  it("tells the teacher when the note is not a number", async () => {
    const container = await renderContainer(sheet());

    await act(async () => {
      buttonOf(container, "Calificar a Mateo Acosta")?.click();
    });

    await type(container, "#nota", "-5");

    await act(async () => {
      buttonOf(container, "Guardar la nota")?.click();
    });

    // The teacher is told why nothing was saved, and nothing was sent.
    expect(container.textContent).toContain("mayor o igual a cero");
    expect(mutateAsyncMock).not.toHaveBeenCalled();
  });
});
