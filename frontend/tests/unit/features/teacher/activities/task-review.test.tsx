// The review of a task: the material that travels with the task and the
// action that grades the delivery at the foot of the sheet.

import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { TaskReview } from "@/features/teacher/activities/task-review";

import { typeInto } from "../../../../support/dom";
import { mount, mountText } from "../../../../support/render";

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

async function renderContainer(element: React.ReactNode): Promise<HTMLElement> {
  const { container } = await mount(element);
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
  if (input) await typeInto(input, value);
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
    const text = await mountText(sheet());

    expect(text).toContain("Lo que entregó");
    expect(text).toContain("1/2 + 1/4 = 3/4");
  });

  it("shows the material the teacher gave to the course", async () => {
    const text = await mountText(sheet());

    expect(text).toContain("Material que le entregaste");
    expect(text).toContain("taller-fracciones.txt");
  });

  it("offers to grade the student that is being read", async () => {
    const text = await mountText(sheet());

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
