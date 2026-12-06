import { describe, expect, it } from "vite-plus/test";

import { emptyQuestion, KIND_LABELS, questionComplete } from "@/features/teacher/evaluation-draft";

describe("the draft of a question", () => {
  it("starts empty, of the first kind", () => {
    const question = emptyQuestion();
    expect(question.prompt).toBe("");
    expect(question.options).toEqual(["", ""]);
    expect(question.points).toBe("1");
    expect(KIND_LABELS[question.kind]).toBe("Opción múltiple");
  });

  it("is not ready without an enunciado", () => {
    const question = emptyQuestion();
    expect(questionComplete(question)).toBe(false);

    question.prompt = "¿Cuánto es 2 + 2?";
    expect(questionComplete(question)).toBe(false);
  });

  it("is ready when it has its enunciado and its options", () => {
    const question = emptyQuestion();
    question.prompt = "¿Cuánto es 2 + 2?";
    question.options = ["3", "4"];
    expect(questionComplete(question)).toBe(true);
  });

  it("is not ready when an option is empty", () => {
    const question = emptyQuestion();
    question.prompt = "¿Cuánto es 2 + 2?";
    question.options = ["3", ""];
    expect(questionComplete(question)).toBe(false);
  });

  it("is ready when the answer of a true/false question is chosen", () => {
    const question = emptyQuestion("true_false");
    question.prompt = "Los números impares son divisibles por dos.";
    expect(questionComplete(question)).toBe(true);
  });

  it("needs the expected answer of an open question", () => {
    const question = emptyQuestion("open");
    question.prompt = "Explica cómo llegaste al resultado.";
    expect(questionComplete(question)).toBe(false);

    question.modelAnswer = "Hice la cuenta paso a paso.";
    expect(questionComplete(question)).toBe(true);
  });

  it("has a name for the question with several correct answers", () => {
    expect(KIND_LABELS.multiple).toBe("Varias correctas");
  });

  it("needs at least one correct option in a question with several correct answers", () => {
    const question = emptyQuestion("multiple");
    question.prompt = "¿Cuáles de estos son números primos?";
    question.options = ["2", "4", "7"];
    expect(questionComplete(question)).toBe(false);

    question.correctOptions = [0, 2];
    expect(questionComplete(question)).toBe(true);
  });

  it("is not ready when a correct option does not exist", () => {
    const question = emptyQuestion("multiple");
    question.prompt = "¿Cuáles de estos son números primos?";
    question.options = ["2", "4", "7"];
    question.correctOptions = [0, 9];
    expect(questionComplete(question)).toBe(false);
  });
});
