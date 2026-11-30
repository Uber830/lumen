// =============================================================================
// The panel of messages.
// -----------------------------------------------------------------------------
// The rules that this file watches:
//
//   - the thread reads like a chat: the oldest message is the first one
//     and the newest one is the last, right above the field of writing;
//   - the field of writing is a box that grows, because a message is
//     not always one line.
// =============================================================================

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SessionContext } from "@/lib/auth/functions";

const session: SessionContext = {
  user: { id: "u1", email: "docente@sagcor.edu.co" },
  profile: null,
  memberships: [],
  platformRole: null,
  primarySchoolId: "s1",
  currentPeriod: null,
  permissions: [],
  school: null,
};

// The server sends the messages the newest first, the way it sends any
// list of the newest things.
const messages = [
  {
    id: "m2",
    conversation_id: "c1",
    sender_id: "u2",
    body: "El segundo mensaje",
    sent_at: "2026-03-02T10:00:00Z",
    sender_name: "Ana Restrepo",
  },
  {
    id: "m1",
    conversation_id: "c1",
    sender_id: "u1",
    body: "El primer mensaje",
    sent_at: "2026-03-01T10:00:00Z",
    sender_name: "Julio Ramírez",
  },
];

vi.mock("@tanstack/react-router", () => ({
  useRouteContext: () => ({ session }),
  Link: ({ children }: { children?: unknown }) => children,
}));

vi.mock("@/lib/storage/hooks", () => ({
  useChatConversations: () => ({
    data: [{ id: "c1", title: "Ana Restrepo", kind: "direct", updated_at: "2026-03-02T10:00:00Z" }],
    isLoading: false,
    error: null,
  }),
  useChatMessages: () => ({ data: messages, isLoading: false, error: null }),
  useSendChatMessage: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/features/chat/use-conversations", () => ({
  useCreateChatConversation: () => ({ mutateAsync: vi.fn(), isPending: false, isError: false }),
}));

// React needs to know it is running inside a test to allow `act`.
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The screens that are still mounted, so that they can be taken down. */
const containers: { container: HTMLElement; root: ReturnType<typeof createRoot> }[] = [];

afterEach(async () => {
  for (const { container, root } of containers.splice(0)) {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
});

/** Render the panel and return its container, still mounted. */
async function render(): Promise<HTMLElement> {
  const { ChatPanel } = await import("@/components/chat-panel");
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(<ChatPanel session={session} />);
  });

  containers.push({ container, root });
  return container;
}

describe("the panel of messages", () => {
  it("reads the thread from the oldest message to the newest one", async () => {
    const container = await render();

    const cuerpos = Array.from(container.querySelectorAll("p")).map((p) => p.textContent);
    const primero = cuerpos.findIndex((t) => t === "El primer mensaje");
    const segundo = cuerpos.findIndex((t) => t === "El segundo mensaje");

    expect(primero).toBeGreaterThan(-1);
    expect(segundo).toBeGreaterThan(-1);
    // The oldest one is the first of the thread, the newest one is the
    // last: the one that is next to the field of writing.
    expect(primero).toBeLessThan(segundo);
  });

  it("has a field of writing that grows, and not a single line", async () => {
    const container = await render();

    const campo = container.querySelector("textarea");
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute("rows")).toBe("3");
    expect(campo?.getAttribute("aria-label")).toBe("Mensaje");
  });
});
