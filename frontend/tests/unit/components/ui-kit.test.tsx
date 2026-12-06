import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import {
  CollapsibleCard,
  Pagination,
  PanelTable,
  RowLine,
  RowList,
  SegmentedControl,
} from "@/components/ui-kit";

import { mount } from "../../support/render";

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("CollapsibleCard", () => {
  it("folds the body away and opens it again", async () => {
    const onToggle = vi.fn();
    const { container, cleanup } = await mount(
      <CollapsibleCard title="Nuevo curso" open onToggle={onToggle}>
        <p>El formulario</p>
      </CollapsibleCard>,
    );

    expect(container.textContent).toContain("El formulario");

    // Clicking the title folds the body away.
    await act(async () => {
      container.querySelector("button")?.click();
    });

    expect(onToggle).toHaveBeenCalledTimes(1);

    await cleanup();
  });

  it("keeps the title visible when it is folded", async () => {
    const { container, cleanup } = await mount(
      <CollapsibleCard title="Nueva materia" open={false} onToggle={() => {}}>
        <p>El formulario</p>
      </CollapsibleCard>,
    );

    expect(container.textContent).toContain("Nueva materia");
    expect(container.textContent).not.toContain("El formulario");
    expect(container.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");

    await cleanup();
  });
});

describe("Pagination", () => {
  it("says how many rows are shown and moves between pages", async () => {
    const onPageChange = vi.fn();
    const { container, cleanup } = await mount(
      <Pagination page={2} pageCount={3} total={25} pageSize={10} onPageChange={onPageChange} />,
    );

    expect(container.textContent).toContain("11");
    expect(container.textContent).toContain("20");
    expect(container.textContent).toContain("25");
    expect(container.textContent).toContain("Página 2 de 3");

    const next = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent === "Siguiente",
    );
    await act(async () => {
      next?.click();
    });
    expect(onPageChange).toHaveBeenCalledWith(3);

    await cleanup();
  });

  it("hides itself when everything fits in one page", async () => {
    const { container, cleanup } = await mount(
      <Pagination page={1} pageCount={1} total={3} pageSize={10} onPageChange={() => {}} />,
    );

    expect(container.textContent).toBe("");

    await cleanup();
  });
});

describe("PanelTable", () => {
  it("labels each cell with the column it belongs to", async () => {
    const { container, cleanup } = await mount(
      <PanelTable className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col">Material</th>
            <th scope="col">Área</th>
            <th scope="col">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Guide de álgebra</td>
            <td>Matemáticas</td>
            <td>
              <button type="button">Ver</button>
            </td>
          </tr>
        </tbody>
      </PanelTable>,
    );

    const cells = container.querySelectorAll("tbody td");
    expect(cells).toHaveLength(3);
    expect(cells[0].getAttribute("data-label")).toBe("Material");
    expect(cells[1].getAttribute("data-label")).toBe("Área");
    // The label of a column that is hidden behind a screen reader only
    // span is read the same way.
    expect(cells[2].getAttribute("data-label")).toBe("Acciones");

    await cleanup();
  });
});

describe("RowLine", () => {
  it("carries the title, the detail and what goes at its right", async () => {
    const { container, cleanup } = await mount(
      <RowList>
        <RowLine title="Clase 7° A — Matemáticas" detail="31 estudiantes">
          <span>3 sin nota</span>
        </RowLine>
      </RowList>,
    );

    expect(container.textContent).toContain("Clase 7° A — Matemáticas");
    expect(container.textContent).toContain("31 estudiantes");
    expect(container.textContent).toContain("3 sin nota");

    await cleanup();
  });
});

describe("SegmentedControl", () => {
  it("marks the state it shows and reports the change", async () => {
    const onChange = vi.fn();
    const { container, cleanup } = await mount(
      <SegmentedControl
        options={[
          { id: "pending", label: "Por calificar", count: 4 },
          { id: "graded", label: "Calificadas", count: 7 },
        ]}
        value="pending"
        onChange={onChange}
        ariaLabel="Estado de las actividades"
      />,
    );

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs).toHaveLength(2);
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(tabs[1]?.getAttribute("aria-selected")).toBe("false");
    expect(container.textContent).toContain("Por calificar");
    expect(container.textContent).toContain("4");

    await act(async () => {
      tabs[1]?.click();
    });
    expect(onChange).toHaveBeenCalledWith("graded");

    await cleanup();
  });
});
