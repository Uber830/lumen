import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { FakeEventSource, openedSource } from "../../../support/fake-event-source";
import { mount } from "../../../support/render";

const mocks = vi.hoisted(() => ({
  refreshSession: vi.fn(async () => true),
}));

// Only the session refresh is faked: the address of the API comes from
// the real module, so a change in its shape (a string that becomes a
// function, say) breaks this test instead of the app.
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, refreshSession: mocks.refreshSession };
});

type StreamModule = typeof import("@/lib/events/event-stream");

// The module keeps its state (the connection, the handlers) in itself,
// so it is reloaded before each test to start from a clean sheet.
let stream: StreamModule;
const mounted: (() => Promise<void>)[] = [];

beforeEach(async () => {
  vi.resetModules();
  FakeEventSource.instances = [];
  vi.stubGlobal("EventSource", FakeEventSource);
  stream = await import("@/lib/events/event-stream");
});

afterEach(async () => {
  for (const cleanup of mounted.splice(0)) await cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/** Mount a tree and return the way to take it down. */
async function open(node: ReactNode) {
  const { cleanup } = await mount(node);
  mounted.push(cleanup);
  return cleanup;
}

describe("the event stream", () => {
  it("opens the connection with the credentials of the session", async () => {
    function App() {
      stream.useEventStream(true);
      return null;
    }

    await open(createElement(App));

    const { apiBaseUrl } = await import("@/lib/api/client");
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(openedSource().url).toBe(`${apiBaseUrl}/v1/events`);
    expect(openedSource().options?.withCredentials).toBe(true);
  });

  it("does not open the connection when it is not wanted", async () => {
    function App() {
      stream.useEventStream(false);
      return null;
    }

    await open(createElement(App));

    expect(FakeEventSource.instances).toHaveLength(0);
  });

  it("an event reaches the listener of its kind", async () => {
    const received: unknown[] = [];

    function App() {
      stream.useEventStream(true);
      stream.useEvent("notification", (event) => received.push(event));
      return null;
    }

    await open(createElement(App));

    openedSource().emit(JSON.stringify({ type: "notification", data: { kind: "chat_message" } }));

    expect(received).toEqual([{ type: "notification", data: { kind: "chat_message" } }]);
  });

  it("an event of another kind is not heard", async () => {
    const received: unknown[] = [];

    function App() {
      stream.useEventStream(true);
      stream.useEvent("chat.message", (event) => received.push(event));
      return null;
    }

    await open(createElement(App));

    openedSource().emit(JSON.stringify({ type: "notification", data: {} }));

    expect(received).toEqual([]);
  });

  it("a frame that is not ours is ignored", async () => {
    const received: unknown[] = [];

    function App() {
      stream.useEventStream(true);
      stream.useEvent("notification", (event) => received.push(event));
      return null;
    }

    await open(createElement(App));

    expect(() => openedSource().emit("not json")).not.toThrow();
    expect(() => openedSource().emit(JSON.stringify({ data: {} }))).not.toThrow();
    expect(received).toEqual([]);
  });

  it("a listener that fails does not stop the others", async () => {
    const received: string[] = [];

    function Broken() {
      stream.useEvent("notification", () => {
        throw new Error("boom");
      });
      return null;
    }

    function Working() {
      stream.useEvent("notification", () => received.push("ok"));
      return null;
    }

    function App() {
      stream.useEventStream(true);
      return createElement("div", null, createElement(Broken), createElement(Working));
    }

    await open(createElement(App));

    expect(() =>
      openedSource().emit(JSON.stringify({ type: "notification", data: {} })),
    ).not.toThrow();
    expect(received).toEqual(["ok"]);
  });

  it("the connection is shared and lives until the last one lets go", async () => {
    function First() {
      stream.useEventStream(true);
      return null;
    }

    function Second() {
      stream.useEventStream(true);
      return null;
    }

    const takeDown = await open(
      createElement("div", null, createElement(First), createElement(Second)),
    );

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(openedSource().closed).toBe(false);

    await takeDown();
    expect(openedSource().closed).toBe(true);
  });

  it("a listener is removed when its component goes away", async () => {
    function App() {
      stream.useEvent("notification", () => undefined);
      return null;
    }

    const takeDown = await open(createElement(App));
    expect(stream.listenerCount("notification")).toBe(1);

    await takeDown();
    expect(stream.listenerCount("notification")).toBe(0);
  });
});
