// The text that carries formulas.
// A teacher writes LaTeX inside a question ("Resolvé $3x - 7 = 14$"). KaTeX
// draws the formulas, and the text that is not a formula is escaped and shown
// as it was written.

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
