// The creator and everyone in `memberIds` are members of the thread. The API checks that
// every member belongs to the school, so a conversation never reaches outside the tenant.

import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import type { ChatConversation } from "@/lib/api/types";

const conversationKeys = {
  list: (schoolId: string) => ["chat_conversations", schoolId] as const,
};

export function useCreateChatConversation(
  schoolId: string,
): UseMutationResult<
  ChatConversation,
  Error,
  { title?: string | null; kind?: "direct" | "group"; memberIds: string[] }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ title, kind, memberIds }) =>
      api.post<ChatConversation>("/v1/chat/conversations", {
        title: title ?? null,
        kind: kind ?? "direct",
        member_ids: memberIds,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: conversationKeys.list(schoolId) });
    },
  });
}
