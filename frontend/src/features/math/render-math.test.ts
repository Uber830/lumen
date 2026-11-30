// =============================================================================
// The drawing of the formulas.
// -----------------------------------------------------------------------------
// A teacher writes LaTeX inside the text; the app draws it. These tests
// check the three cases that matter: a formula inside the sentence, a
// formula on its own line, and a text that is not a formula at all
// (a price is not mathematics).
// =============================================================================

import { describe, expect, it } from "vitest";

import { renderMath } from "@/features/math/render-math";

describe("renderMath", () => {
  it("draws a formula inside the sentence", () => {
    const html = renderMath("¿Cuál es el resultado de $\\frac{1}{2} + \\frac{1}{4}$?");

    expect(html).toContain("katex");
    expect(html).toContain("¿Cuál es el resultado de ");
    expect(html).not.toContain("\\frac");
  });

  it("draws a formula on its own line", () => {
    const html = renderMath("$$\\sqrt{x^2 + y^2}$$");

    expect(html).toContain("katex-display");
  });

  it("leaves a text without formulas as it was", () => {
    const html = renderMath("Resolvé los puntos 1 a 5.");

    expect(html).toBe("Resolvé los puntos 1 a 5.");
    expect(html).not.toContain("katex");
  });

  it("escapes the characters of the text", () => {
    const html = renderMath("Un <b>texto</b> & otro");

    expect(html).toBe("Un &lt;b&gt;texto&lt;/b&gt; &amp; otro");
  });

  it("does not take a lone dollar for a formula", () => {
    const html = renderMath("Cuesta $5.000 y se paga en dos cuotas");

    expect(html).not.toContain("katex");
    expect(html).toContain("$5.000");
  });

  it("draws a formula that is wrong without breaking the page", () => {
    const html = renderMath("$\\frac{1}{$");

    expect(html.length).toBeGreaterThan(0);
  });
});
