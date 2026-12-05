// The drawing of the formulas.
// KaTeX draws the mathematics: the fraction is a fraction and the root is a
// root, not a soup of slashes and underscores. The text that is not a formula
// is escaped and shown as it was written.

import katex from "katex";

/** The formulas of a text: `$$...$$` on its own line, `$...$` inside the sentence. A dollar that
 *  opens no formula is left alone: a price is not mathematics. */
const MATH = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

/** The text that is not a formula, safe to put in the page. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Draw a text with its formulas. KaTeX never throws here: a wrong formula is shown as it was
 *  written, in red, instead of breaking the page. */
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
