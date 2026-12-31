import type { Entry } from "./api";
export type Piece = { text: string; url?: string; tag?: string };
export function splitText(text: string) {
  const parts: Piece[] = [];
  const pattern = /(?:https?:\/\/|www\.)[^\s<>]+|#[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]*/giu;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index;
    const tag = match[0].startsWith("#");
    if (at && /[\p{L}\p{M}\p{N}_]/u.test(text[at - 1])) continue;
    const raw = match[0].replace(/[.,!?;:»”]+$/u, "");
    const label = raw.endsWith(")") && !raw.includes("(") ? raw.slice(0, -1) : raw;
    if (at > last) parts.push({ text: text.slice(last, at) });
    if (tag) parts.push({ text: label, tag: label.slice(1).normalize("NFKC").toLowerCase() });
    else {
      try {
        const url = new URL(/^www\./i.test(label) ? "https://" + label : label);
        if (
          !/^https?:$/.test(url.protocol) ||
          !url.hostname ||
          url.username ||
          url.password ||
          label.includes("\\")
        )
          throw Error();
        parts.push({ text: label, url: url.toString() });
      } catch {
        parts.push({ text: label });
      }
    }
    last = at + label.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
// Preserve legacy links and separately stored tags when editing an older post.
export function bodyText(post: Pick<Entry, "text" | "tags" | "link" | "demo">) {
  const seen = new Set(splitText(post.text).map((item) => item.tag));
  const tags = post.tags
    .filter((tag) => !seen.has(tag))
    .map((tag) => "#" + tag)
    .join("  ");
  return [post.text, post.link && !post.demo && !post.text.includes(post.link) ? post.link : null, tags]
    .filter(Boolean)
    .join("\n");
}
