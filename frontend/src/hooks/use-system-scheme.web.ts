import { useSyncExternalStore } from "react";

// Share a single media query across the overlay and its scrolling content.
// An appearance change must reach even the cells currently being recycled.
const scheme = typeof window !== "undefined" && window.matchMedia
  ? window.matchMedia("(prefers-color-scheme: dark)")
  : null;

function subscribe(notify: () => void) {
  if (!scheme) return () => {};
  scheme.addEventListener("change", notify);
  return () => scheme.removeEventListener("change", notify);
}

const getScheme = () => scheme?.matches ? "dark" : "light";
export function useColorScheme() {
  return useSyncExternalStore(subscribe, getScheme, () => "light");
}
