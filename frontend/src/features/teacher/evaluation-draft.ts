// =============================================================================
// The draft of an evaluation: the questions that are being written.
// -----------------------------------------------------------------------------
// The draft lives in the browser until the teacher publishes it. It is
// a plain shape, so the module of creation can draw it, count it and
// send it to the API without asking the API for anything.
// =============================================================================

import type { EvaluationKind } from "@/lib/api/types";

/** One question of an evaluation that is being written. */
export type QuestionDraft = {
  kind: EvaluationKind;
  prompt: string;
  /** The options of a multiple-choice question. */
  options: string[];
  /** The index of the correct option, for a multiple-choice question. */
  correct: number;
  /**
   * The indexes of the correct options, for a question with several
   * correct answers.
   */
  correctOptions: number[];
  /** The correct value, for a true/false question. */
  boolean: boolean;
  /** The expected answer, for an open question. */
  modelAnswer: string;
  /**
   * Why the correct answer is the correct one, in a sentence. It is
   * optional, and the student reads it in the result of the evaluation.
   */
  explanation: string;
  points: string;
};

/** The name of each kind of question. */
export const KIND_LABELS: Record<EvaluationKind, string> = {
  multiple_choice: "Opción múltiple",
  multiple: "Varias correctas",
  true_false: "Verdadero o falso",
  open: "Abierta",
};

/** What the student does with each kind of question. */
export const KIND_HINTS: Record<EvaluationKind, string> = {
  multiple_choice: "Una sola opción es la correcta",
  multiple: "El estudiante marca todas las opciones que son correctas",
  true_false: "El estudiante elige entre dos",
  open: "El estudiante escribe la respuesta",
};

/** A question that has just been added: empty, of the first kind. */
export function emptyQuestion(kind: EvaluationKind = "multiple_choice"): QuestionDraft {
  return {
    kind,
    prompt: "",
    options: ["", ""],
    correct: 0,
    correctOptions: [],
    boolean: true,
    modelAnswer: "",
    explanation: "",
    points: "1",
  };
}

/**
 * Whether the question is ready to be published.
 *
 * A question is ready when it has an enunciado, a puntaje and the
 * answer that the student will be compared with.
 */
export function questionComplete(question: QuestionDraft): boolean {
  if (!question.prompt.trim()) return false;

  const points = Number(question.points);
  if (!Number.isFinite(points) || points < 0) return false;

  if (question.kind === "multiple_choice") {
    if (question.options.some((option) => !option.trim())) return false;
    return question.correct < question.options.length;
  }
  if (question.kind === "multiple") {
    if (question.options.some((option) => !option.trim())) return false;
    // At least one option has to be right, and every one of them has to
    // exist in the list of options.
    if (question.correctOptions.length === 0) return false;
    return question.correctOptions.every((index) => index < question.options.length);
  }
  if (question.kind === "true_false") return true;
  return question.modelAnswer.trim().length > 0;
}
