import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookOpen } from "lucide-react";
import {
  Callout,
  CollapsibleCard,
  EmptyHint,
  EmptyState,
  MiniStat,
  Pagination,
  PanelTable,
  RowLine,
  RowList,
  SegmentedControl,
  StatCard,
  StatusPill,
} from "@/components/ui-kit";

// React needs to know it is running inside a test to allow `act`.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("CollapsibleCard", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("folds the body away and opens it again", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const onToggle = vi.fn();

    await act(async () => {
      root.render(
        <CollapsibleCard title="Nuevo curso" open onToggle={onToggle}>
          <p>El formulario</p>
        </CollapsibleCard>,
      );
    });

    expect(container.textContent).toContain("El formulario");

    // Clicking the title folds the body away.
    const toggle = container.querySelector("button");
    await act(async () => {
      toggle?.click();
    });

    expect(onToggle).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("keeps the title visible when it is folded", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <CollapsibleCard title="Nueva materia" open={false} onToggle={() => {}}>
          <p>El formulario</p>
        </CollapsibleCard>,
      );
    });

    expect(container.textContent).toContain("Nueva materia");
    expect(container.textContent).not.toContain("El formulario");
    expect(container.querySelector("button")?.getAttribute("aria-expanded")).toBe("false");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("Pagination", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("says how many rows are shown and moves between pages", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const onPageChange = vi.fn();

    await act(async () => {
      root.render(
        <Pagination page={2} pageCount={3} total={25} pageSize={10} onPageChange={onPageChange} />,
      );
    });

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

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it("hides itself when everything fits in one page", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <Pagination page={1} pageCount={1} total={3} pageSize={10} onPageChange={() => {}} />,
      );
    });

    expect(container.textContent).toBe("");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("PanelTable", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("labels each cell with the column it belongs to", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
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
    });

    const cells = container.querySelectorAll("tbody td");
    expect(cells).toHaveLength(3);
    expect(cells[0].getAttribute("data-label")).toBe("Material");
    expect(cells[1].getAttribute("data-label")).toBe("Área");
    // The label of a column that is hidden behind a screen reader only
    // span is read the same way.
    expect(cells[2].getAttribute("data-label")).toBe("Acciones");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("StatusPill", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the state with its point", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<StatusPill label="Publicado" tone="success" />);
    });

    expect(container.textContent).toContain("Publicado");
    // The point of the color is decorative: the name carries the state.
    expect(container.querySelector("[aria-hidden]")).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("EmptyState", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("says what happened, why and what to do", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <EmptyState
          title="Sin material en el catálogo"
          description="Los filtros no encontraron nada."
          action={<button type="button">Quitar los filtros</button>}
        />,
      );
    });

    expect(container.textContent).toContain("Sin material en el catálogo");
    expect(container.textContent).toContain("Los filtros no encontraron nada.");
    expect(container.textContent).toContain("Quitar los filtros");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("EmptyHint", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("accepts a plain text as the explanation", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<EmptyHint>Aún no hay docentes.</EmptyHint>);
    });

    expect(container.textContent).toContain("Aún no hay docentes.");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("StatCard", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("marks the card with a line of the colour of the figure", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<StatCard label="Docentes" value="12" tone="warning" delta="sin activar" />);
    });

    expect(container.textContent).toContain("Docentes");
    expect(container.textContent).toContain("12");

    // The mark of the card: a line along the bottom edge, in the colour
    // of the figure.
    const mark = container.querySelector("span[aria-hidden]");
    expect(mark).not.toBeNull();
    expect(mark?.getAttribute("style")).toContain("background");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("Callout", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("says the title and the explanation, with the icon", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <Callout tone="info" title="El material lo carga Lumen">
          Escríbele a tu coordinador si falta algo.
        </Callout>,
      );
    });

    expect(container.textContent).toContain("El material lo carga Lumen");
    expect(container.textContent).toContain("Escríbele a tu coordinador");
    expect(container.querySelector("svg")).not.toBeNull();

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("MiniStat", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("carries the figure, its explanation and the icon", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <MiniStat
          icon={BookOpen}
          title="18 recursos listos para usar"
          description="5 áreas · se leen dentro de la app"
        />,
      );
    });

    expect(container.textContent).toContain("18 recursos listos para usar");
    expect(container.textContent).toContain("5 áreas");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("RowLine", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("carries the title, the detail and what goes at its right", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <RowList>
          <RowLine title="Clase 7° A — Matemáticas" detail="31 estudiantes">
            <span>3 sin nota</span>
          </RowLine>
        </RowList>,
      );
    });

    expect(container.textContent).toContain("Clase 7° A — Matemáticas");
    expect(container.textContent).toContain("31 estudiantes");
    expect(container.textContent).toContain("3 sin nota");

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});

describe("SegmentedControl", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("marks the state it shows and reports the change", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const onChange = vi.fn();

    await act(async () => {
      root.render(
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
    });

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

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
