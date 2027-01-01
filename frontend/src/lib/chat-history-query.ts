import { infiniteQueryOptions, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { chatApi, type ChatItem } from "./chat-api";
import { catchUpChatHead, type ChatHistoryPage } from "./chat-sync";

export function chatHistoryOptions(client: QueryClient, token: string, id: string, search: string) {
  const queryKey = ["chat-messages", token, id, search] as const;
  return infiniteQueryOptions({
    queryKey,
    queryFn: ({ pageParam }) => {
      if (pageParam !== undefined || search) return chatApi.messages(token, id, pageParam, search || undefined);
      const cached = client.getQueryData<InfiniteData<ChatHistoryPage<ChatItem>>>(queryKey);
      return catchUpChatHead(before => chatApi.messages(token, id, before), cached?.pages[0]);
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: last => last.before ?? undefined,
    staleTime: 3000,
  });
}
