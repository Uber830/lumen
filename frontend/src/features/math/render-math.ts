// KaTeX draws the formulas, so a fraction reads as a fraction, not as a soup of slashes.

import katex from "katex";

/** The formulas of a text: `$$...$$` on its own line, `$...$` inside the sentence.
 * A dollar that opens no formula is left alone: a price is not mathematics. */
const MATH = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** KaTeX never throws here: a wrong formula shows as written, in red, instead of
 * breaking the page. */
export function renderMath(source: string): string {
  let html = "";
  let last = 0;

  for (const match of source.matchAll(MATH)) {
    html += escapeHtml(source.slice(last, match.index));

    const display = match[1] !== undefined;
    const expression = display ? match[1] : match[2];

    try {
      html += katex.renderToString(expression, {
        displayMode: display,
        throwOnError: false,
        output: "html",
        strict: "ignore",
      });
    } catch {
      html += escapeHtml(match[0]);
    }

    last = match.index + match[0].length;
  }

  html += escapeHtml(source.slice(last));
  return html;
}
