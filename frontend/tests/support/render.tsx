import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

/**
 * Mount `element` in the document: no Testing Library; `cleanup` is an arrow, safe to destructure.
 */
export async function mount(element: ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  let takenDown = false;
  const cleanup = async () => {
    if (takenDown) return;
    takenDown = true;
    await act(async () => {
      root.unmount();
    });
    container.remove();
  };

  return { container, cleanup };
}

/** Mount `element`, read the text it drew and take it down. */
export async function mountText(element: ReactNode): Promise<string> {
  const { container, cleanup } = await mount(element);
  const text = container.textContent ?? "";
  await cleanup();
  return text;
}
