import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { EvaluationResult } from "@/features/student/evaluation-result";
import type { AttemptReviewItem } from "@/features/student/use-evaluations";

// One question of a graded attempt: the student chose the second option
// and the teacher wrote why it is the right one.
const items: AttemptReviewItem[] = [
  {
    question: {
      id: "q1",
      school_id: "s1",
      evaluation_id: "e1",
      position: 1,
      kind: "multiple_choice",
      prompt: "¿Cuál es el resultado de 2 + 2?",
      options: ["3", "4", "5", "6"],
      points: "2",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    answer: {
      id: "a1",
      school_id: "s1",
      attempt_id: "at1",
      question_id: "q1",
      closed_answer: 1,
      closed_boolean: null,
      text_answer: null,
      closed_options: null,
      points_awarded: "2",
      graded_by: "u9",
      graded_at: "2026-02-10T00:00:00Z",
      feedback: "Buen razonamiento.",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    key: {
      id: "k1",
      school_id: "s1",
      evaluation_id: "e1",
      question_id: "q1",
      closed_answer: 1,
      closed_boolean: null,
      model_answer: null,
      closed_options: null,
      explanation: "Porque sumar dos dos da cuatro.",
      points: "2",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  },
];

async function render(element: React.ReactNode): Promise<string> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  const text = container.textContent ?? "";

  await act(async () => {
    root.unmount();
  });
  container.remove();

  return text;
}

/**
 * Draws the sheet and leaves it on the screen, so the test can press
 * its buttons and read what the sheet says after each press.
 */
async function renderLive(element: React.ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  const press = async (name: string) => {
    const button = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.trim() === name,
    );
    if (!button) throw new Error(`the sheet has no button named "${name}"`);
    await act(async () => {
      button.click();
    });
  };

  const cleanup = async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  };

  return { text: () => container.textContent ?? "", press, cleanup };
}

describe("the result of an evaluation", () => {
  it("shows the question, the answer of the student, the truth and why", async () => {
    const text = await render(<EvaluationResult items={items} graded score="2" maxScore="2" />);

    // The question, in the format it was asked.
    expect(text).toContain("¿Cuál es el resultado de 2 + 2?");
    // What the student answered.
    expect(text).toContain("Tu respuesta");
    expect(text).toContain("B. 4");
    // The truth.
    expect(text).toContain("Respuesta correcta");
    expect(text).toContain("B. 4");
    // Why the truth is the truth.
    expect(text).toContain("Por qué");
    expect(text).toContain("Porque sumar dos dos da cuatro.");
    // The comment of the teacher on that answer.
    expect(text).toContain("Buen razonamiento.");
    // The score, written the way the list of evaluations writes it.
    expect(text).toContain("2.0 / 2");
  });

  it("says that the teacher is still reviewing when the truth is not there yet", async () => {
    const withoutTruth: AttemptReviewItem[] = [{ ...items[0], key: null }];
    const text = await render(
      <EvaluationResult items={withoutTruth} graded={false} score={null} maxScore={null} />,
    );

    expect(text).toContain("todavía la está revisando");
    // The question and the answer of the student are there.
    expect(text).toContain("¿Cuál es el resultado de 2 + 2?");
    expect(text).toContain("Tu respuesta");
    // The truth is not.
    expect(text).not.toContain("Respuesta correcta");
    // The question is not judged yet.
    expect(text).toContain("En revisión");
  });

  it("shows one question at a time and moves between them", async () => {
    const dos: AttemptReviewItem[] = [
      items[0],
      {
        ...items[0],
        question: { ...items[0].question, id: "q2", position: 2, prompt: "¿Y cuánto es 3 + 3?" },
      },
    ];

    const sheet = await renderLive(<EvaluationResult items={dos} graded score="2" maxScore="2" />);

    // Only the first question is on the screen.
    expect(sheet.text()).toContain("¿Cuál es el resultado de 2 + 2?");
    expect(sheet.text()).not.toContain("¿Y cuánto es 3 + 3?");
    expect(sheet.text()).toContain("Pregunta 1 de 2");

    // The next one comes with the button of the foot.
    await sheet.press("Siguiente");
    expect(sheet.text()).toContain("¿Y cuánto es 3 + 3?");
    expect(sheet.text()).not.toContain("¿Cuál es el resultado de 2 + 2?");
    expect(sheet.text()).toContain("Pregunta 2 de 2");

    // And the reader goes back.
    await sheet.press("Anterior");
    expect(sheet.text()).toContain("¿Cuál es el resultado de 2 + 2?");

    await sheet.cleanup();
  });

  it("says that an open question was read by the teacher", async () => {
    const open: AttemptReviewItem[] = [
      {
        ...items[0],
        question: { ...items[0].question, kind: "open", options: null },
        answer: { ...items[0].answer!, closed_answer: null, text_answer: "La mitad de cuatro." },
        key: { ...items[0].key!, closed_answer: null, model_answer: "La mitad de cuatro." },
      },
    ];
    const text = await render(<EvaluationResult items={open} graded score="2" maxScore="2" />);

    expect(text).toContain("Revisada por tu docente");
  });
});
