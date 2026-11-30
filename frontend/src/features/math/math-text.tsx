// =============================================================================
// The text that carries formulas.
// -----------------------------------------------------------------------------
// A teacher writes a question and, when the question is about algebra
// or geometry, writes LaTeX inside it:
//
//     ¿Cuánto vale $\frac{1}{2} + \frac{1}{4}$?
//     Resolvé $3x - 7 = 14$ y mostrá el procedimiento.
//
// The formulas are drawn with KaTeX: the fraction is a fraction, the
// root is a root and the letters are the letters of mathematics, not
// a soup of slashes and underscores.
//
// The text that is not a formula keeps being text: it is escaped and
// shown as it was written.
// =============================================================================

import { useMemo } from "react";

import "katex/dist/katex.min.css";

import { renderMath } from "@/features/math/render-math";
import { cn } from "@/lib/utils";

/** A text with its formulas, drawn. */
export function MathText({
  text,
  className,
}: {
  /** The text the teacher wrote. */
  text: string;
  className?: string;
}) {
  const html = useMemo(() => renderMath(text), [text]);
  // A formula on its own line is a block: it needs a block of its own.
  const display = text.includes("$$");

  if (display) {
    return (
      <div className={cn("math-text", className)} dangerouslySetInnerHTML={{ __html: html }} />
    );
  }

  return <span className={cn("math-text", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
