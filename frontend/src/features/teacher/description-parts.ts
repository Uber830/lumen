// =============================================================================
// A description that carries two parts.
// -----------------------------------------------------------------------------
// Some content is written in two blocks: the consignas and the criteria
// of a task, the consignas and the rubric of an evaluation. The API
// keeps one text, so the two blocks are joined by a heading.
//
// The reader splits the text with this same function, so both sides
// agree on where one ends and the other begins.
// =============================================================================

/**
 * The description with its two parts.
 *
 * It returns null when there is nothing to write: a piece of content
 * without text is a piece of content without description, not one with
 * an empty description.
 */
export function composeDescription(first: string, second: string, heading: string): string | null {
  const instructions = first.trim();
  const criteria = second.trim();

  if (!instructions && !criteria) return null;
  if (!criteria) return instructions;
  if (!instructions) return `${heading}\n${criteria}`;
  return `${instructions}\n\n${heading}\n${criteria}`;
}

/** The two parts of a description. */
export function splitDescription(
  description: string | null | undefined,
  heading: string,
): { first: string; second: string } {
  if (!description) return { first: "", second: "" };

  const separator = `\n\n${heading}\n`;
  const at = description.indexOf(separator);
  if (at !== -1) {
    return {
      first: description.slice(0, at).trim(),
      second: description.slice(at + separator.length).trim(),
    };
  }

  // A description that has only the second part starts with the heading.
  const onlySecond = description.trimStart();
  const start = `${heading}\n`;
  if (onlySecond.startsWith(start)) {
    return { first: "", second: onlySecond.slice(start.length).trim() };
  }

  return { first: description.trim(), second: "" };
}
