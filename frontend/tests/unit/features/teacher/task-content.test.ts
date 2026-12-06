import { describe, expect, it } from "vite-plus/test";

import { composeTaskDescription, splitTaskDescription } from "@/features/teacher/task-content";

describe("the content of a task", () => {
  it("keeps the consignas and the criteria apart", () => {
    const description = composeTaskDescription(
      "Resolvé las ecuaciones de la guía.",
      "Procedimiento: cada paso justificado.",
    );

    expect(description).toContain("Resolvé las ecuaciones de la guía.");
    expect(description).toContain("Criterios de evaluación");
    expect(description).toContain("Procedimiento: cada paso justificado.");

    const parts = splitTaskDescription(description);
    expect(parts.consignas).toBe("Resolvé las ecuaciones de la guía.");
    expect(parts.criterios).toBe("Procedimiento: cada paso justificado.");
  });

  it("reads a task that has no criteria as it is", () => {
    expect(composeTaskDescription("Solo consignas", "")).toBe("Solo consignas");
    expect(splitTaskDescription("Solo consignas")).toEqual({
      consignas: "Solo consignas",
      criterios: "",
    });
  });

  it("has no description when there is nothing written", () => {
    expect(composeTaskDescription("   ", "  ")).toBeNull();
    expect(splitTaskDescription(null)).toEqual({ consignas: "", criterios: "" });
  });

  it("keeps only the criteria when there are no consignas", () => {
    const description = composeTaskDescription("", "Solo criterios.");
    expect(description).toBe("Criterios de evaluación\nSolo criterios.");
    expect(splitTaskDescription(description).criterios).toBe("Solo criterios.");
  });
});
