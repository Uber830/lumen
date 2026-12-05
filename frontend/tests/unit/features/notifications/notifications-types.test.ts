import type { UseQueryResult } from "@tanstack/react-query";
import { describe, expectTypeOf, it } from "vite-plus/test";

import type {
  Notification,
  NotificationKind,
  NotificationPreferences,
  UnreadCount,
} from "@/lib/api/types";

// The public surface of the notification hooks, checked as types: the
// shapes the panel and the preferences screen rely on.

describe("the notification kinds", () => {
  it("are the ones the backend produces", () => {
    expectTypeOf<NotificationKind>().toEqualTypeOf<
      | "task_assigned"
      | "task_submitted"
      | "task_graded"
      | "content_published"
      | "chat_message"
      | "support_case_opened"
      | "support_case_replied"
    >();
  });
});

describe("the notification payload", () => {
  it("carries the fields the panel renders", () => {
    expectTypeOf<Notification["id"]>().toBeString();
    expectTypeOf<Notification["kind"]>().toEqualTypeOf<NotificationKind>();
    expectTypeOf<Notification["title"]>().toBeString();
    expectTypeOf<Notification["body"]>().toEqualTypeOf<string | null>();
    expectTypeOf<Notification["link"]>().toEqualTypeOf<string | null>();
    expectTypeOf<Notification["read_at"]>().toEqualTypeOf<string | null>();
    expectTypeOf<Notification["created_at"]>().toBeString();
    expectTypeOf<UnreadCount["unread"]>().toBeNumber();
  });

  it("the hook signatures are the ones the app relies on", () => {
    type UseNotificationsFn = (
      userId: string | null,
      options?: { unreadOnly?: boolean; enabled?: boolean },
    ) => UseQueryResult<Notification[], Error>;

    expectTypeOf<UseNotificationsFn>().returns.toEqualTypeOf<
      UseQueryResult<Notification[], Error>
    >();
  });
});

describe("the preferences", () => {
  it("carry the two channels the user can choose", () => {
    expectTypeOf<NotificationPreferences["preferences"]>().toBeArray();
    expectTypeOf<
      NotificationPreferences["preferences"][number]["kind"]
    >().toEqualTypeOf<NotificationKind>();
    expectTypeOf<NotificationPreferences["preferences"][number]["in_app"]>().toBeBoolean();
    expectTypeOf<NotificationPreferences["preferences"][number]["email"]>().toBeBoolean();
  });
});
