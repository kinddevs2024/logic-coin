import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { AppText } from "@/components/app-text";
import { chatApi, type ChatRoom } from "@/lib/chat-api";
import { useChatCopy } from "@/lib/chat-copy";
import { useAppStore } from "@/store/app-store";
import { ChatAction, ChatSheet } from "./chat-sheet";

const copy = {
  ru: { title: "Удалить чат", body: "История удалится у вас. Другие участники сохранят свои сообщения." },
  en: { title: "Delete chat", body: "Your chat history will be cleared. Other participants keep their messages." },
  uz: { title: "Suhbatni o‘chirish", body: "Tarix sizda o‘chadi. Boshqa ishtirokchilarning xabarlari saqlanadi." },
};

export function canDeleteChat(room: ChatRoom) {
  return !room.systemKey && !room.isOfficial && room.kind !== "support";
}

export function useChatDeleteCopy() {
  return copy[useAppStore(state => state.language) ?? "uz"];
}

export function ChatDeleteConfirm({ room, token, onClose, onDeleted }: {
  room: ChatRoom;
  token: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const labels = useChatDeleteCopy();
  const c = useChatCopy();
  const client = useQueryClient();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remove = async () => {
    if (pending.current || !canDeleteChat(room)) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await chatApi.deleteForSelf(token, room.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : c.error);
      pending.current = false;
      setBusy(false);
      return;
    }
    // Clear cached history as well, including results for searches within the room.
    const history = { queryKey: ["chat-messages", token, room.id] };
    await client.cancelQueries(history);
    onDeleted();
    client.removeQueries(history);
    void client.invalidateQueries({ queryKey: ["chat-list", token] });
    void client.invalidateQueries({ queryKey: ["chat-search", token] });
  };
  return <ChatSheet title={labels.title} onClose={() => { if (!pending.current) onClose(); }}>
    <AppText muted>{labels.body}</AppText>
    {error ? <AppText accessibilityRole="alert">{error}</AppText> : null}
    <ChatAction title={labels.title} danger disabled={busy} onPress={() => void remove()} />
  </ChatSheet>;
}
