import { act } from "react";

/** Let the pending promises settle: React Query resolves in a microtask, then renders. */
export async function flush(times = 3) {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/** React ignores the value it holds, so use the native setter. */
export async function typeInto(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value");
  // The setter needs `this` to be the input, so it is called with `call`.
  // oxlint-disable-next-line typescript/unbound-method
  const setter = descriptor?.set;

  await act(async () => {
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
