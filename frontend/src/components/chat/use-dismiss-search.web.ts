import { useEffect } from "react";
export function useDismissSearch(open: boolean, close: () => void, id = "chat-list-search") {
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("#"+id)) close();
    };
    document.addEventListener("click", dismiss);
    return () => document.removeEventListener("click", dismiss);
  }, [open, close, id]);
}
