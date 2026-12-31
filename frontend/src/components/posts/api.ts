import { authenticatedRequest } from "@/lib/api";
import { useAppStore } from "@/store/app-store";
export type Person = {
  id: string;
  name: string;
  username?: string;
  avatar?: string;
  subscribed?: boolean;
};
export type Audience = "public" | "followers" | "recipients";
export type Author = Person & { followers: number; following: number; total: number };
export type Entry = {
  id: string;
  author: Person;
  own: boolean;
  demo: boolean;
  sender?: string;
  text: string;
  tags: string[];
  link: string;
  edited: boolean;
  imageKey?: string;
  aspect?: number;
  audience: Audience;
  createdAt: string;
  liked: boolean;
  saved: boolean;
  likes: number;
  comments: number;
};
export type Note = Pick<Entry, "id" | "author" | "text" | "createdAt" | "edited" | "own">;
export type Scope = "for-you" | "liked" | "following" | "saved" | "mine" | "inbox";
export type List = {
  items: Entry[];
  profile?: Author;
  next: number | null;
  before: string;
  me: Person & { restricted: boolean; staff: boolean };
};
export type Draft = { text: string; audience: Audience; image?: string | null };
export const preview = false;

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = useAppStore.getState().accessToken;
  if (!token) throw new Error("authentication_required");
  return authenticatedRequest<T>("/posts" + path, {
    method,
    token,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
export function postLink(id: string) {
  return "https://logic-coin.online/posts?post=" + id;
}
