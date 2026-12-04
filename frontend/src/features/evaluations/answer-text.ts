// =============================================================================
// The answers of an evaluation, in words.
// -----------------------------------------------------------------------------
// An evaluation has three kinds of question and each one is answered in its
// own way: a multiple choice is a letter, a true/false is a word and an open
// question is what the student wrote. The truth of the evaluation is
// written the same way.
//
// The two sides of a question (what the student answered and what the truth
// is) are read here, so the teacher who grades and the student who reads
// their result see the same thing said the same way.
// =============================================================================

import type { EvaluationAnswerKey, EvaluationQuestion } from "@/lib/api/types";

/** The letters of the options, in order. */
export const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** What the student answered, in words. */
export function readAnswer(
  question: EvaluationQuestion,
  answer:
    | {
        closed_answer: number | null;
        closed_boolean: boolean | null;
        text_answer: string | null;
        closed_options?: number[] | null;
      }
    | undefined,
): string | null {
  if (!answer) return null;

  if (question.kind === "multiple_choice") {
    if (answer.closed_answer === null) return null;
    const option = question.options?.[answer.closed_answer];
    return option
      ? `${LETTERS[answer.closed_answer] ?? answer.closed_answer + 1}. ${option}`
      : `Opción ${answer.closed_answer + 1}`;
  }

  if (question.kind === "multiple") {
    // The set is read in the order of the options, so the answer of the
    // student and the truth can be compared as they are written.
    const marked = [...(answer.closed_options ?? [])].sort((a, b) => a - b);
    if (marked.length === 0) return null;
    return marked
      .map((index) => {
        const option = question.options?.[index];
        return option ? `${LETTERS[index] ?? index + 1}. ${option}` : `Opción ${index + 1}`;
      })
      .join("  ·  ");
  }

  if (question.kind === "true_false") {
    if (answer.closed_boolean === null) return null;
    return answer.closed_boolean ? "Verdadero" : "Falso";
  }

  return answer.text_answer?.trim() ? answer.text_answer.trim() : null;
}

/** The truth behind the question, in words. */
export function readKey(
  question: EvaluationQuestion,
  key: EvaluationAnswerKey | undefined,
): string | null {
  if (!key) return null;

  if (question.kind === "multiple_choice") {
    if (key.closed_answer === null) return null;
    const option = question.options?.[key.closed_answer];
    return option
      ? `${LETTERS[key.closed_answer] ?? key.closed_answer + 1}. ${option}`
      : `Opción ${key.closed_answer + 1}`;
  }

  if (question.kind === "multiple") {
    const right = [...(key.closed_options ?? [])].sort((a, b) => a - b);
    if (right.length === 0) return null;
    return right
      .map((index) => {
        const option = question.options?.[index];
        return option ? `${LETTERS[index] ?? index + 1}. ${option}` : `Opción ${index + 1}`;
      })
      .join("  ·  ");
  }

  if (question.kind === "true_false") {
    if (key.closed_boolean === null) return null;
    return key.closed_boolean ? "Verdadero" : "Falso";
  }

  return key.model_answer?.trim() ? key.model_answer.trim() : null;
}

/**
 * Why the truth is the truth, in the words of the teacher.
 *
 * It is optional: a question can be right without saying why.
 */
export function readExplanation(key: EvaluationAnswerKey | undefined): string | null {
  const explanation = key?.explanation?.trim();
  return explanation ? explanation : null;
}
