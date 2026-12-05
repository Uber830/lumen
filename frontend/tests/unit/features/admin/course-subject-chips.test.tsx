import { act } from "react";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { CourseSubjectChips, type CourseSubjectItem } from "@/features/admin/course-subject-chips";

import { mount } from "../../../support/render";

function items(count: number): CourseSubjectItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `cs-${index}`,
    label: `6to A · Materia ${index + 1}`,
  }));
}

function render(props: React.ComponentProps<typeof CourseSubjectChips>) {
  return mount(<CourseSubjectChips {...props} />);
}

describe("the courses and subjects of a teacher", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the first one and counts the rest", async () => {
    const { container, cleanup } = await render({ items: items(5) });

    expect(container.textContent).toContain("6to A · Materia 1");
    // The second one is only in the counter.
    expect(container.textContent).not.toContain("6to A · Materia 2");
    expect(container.textContent).toContain("+4");

    await cleanup();
  });

  it("does not count what fits", async () => {
    const { container, cleanup } = await render({ items: items(1) });

    expect(container.textContent).toContain("6to A · Materia 1");
    expect(container.textContent).not.toContain("+");

    await cleanup();
  });

  it("counts from the second one", async () => {
    const { container, cleanup } = await render({ items: items(2) });

    expect(container.textContent).toContain("6to A · Materia 1");
    expect(container.textContent).not.toContain("6to A · Materia 2");
    expect(container.textContent).toContain("+1");

    await cleanup();
  });

  it("says when the teacher has no course", async () => {
    const { container, cleanup } = await render({ items: [] });

    expect(container.textContent).toContain("Sin curso");

    await cleanup();
  });

  it("opens the whole list when the counter is clicked", async () => {
    const { container, cleanup } = await render({
      items: items(5),
      who: "Lucia Ferreyra",
    });

    const counter = Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.includes("+4"),
    );
    expect(counter).toBeDefined();

    await act(async () => {
      counter?.click();
    });

    // The modal lives in a portal: it is in the document, not in the
    // container of the component.
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("Cursos y materias de Lucia Ferreyra");
    expect(dialog?.textContent).toContain("6to A · Materia 5");

    await cleanup();
  });
});
