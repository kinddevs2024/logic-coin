import { unzlibSync } from "fflate";
import { fromByteArray, toByteArray } from "base64-js";
import artwork from "./home-gift-pixels.json";
import { recolorGiftPixels } from "./gift-colors";
import { encodeGiftPng } from "./gift-png";

const decoded: Partial<Record<"open" | "closed", Uint8Array>> = {};
const cache = new Map<string, string>();
// Metro supplies a versioned URL on Android. Other platforms keep their
// existing synchronous pixels. A failed download leaves the ordinary gift.
type Pixels = typeof artwork;
const source: Pixels | { uri: string } = artwork as Pixels | { uri: string };
let sources: Pixels | undefined = "uri" in source ? undefined : source;
let loading: Promise<void> | undefined;
export async function loadGiftPixels() {
  if (sources || !("uri" in source)) return;
  loading ??= fetch(source.uri).then(async response => {
    if (!response.ok) throw Error("Gift image unavailable");
    const data: Pixels = await response.json();
    for (const state of [data.open, data.closed]) {
      if (state.width !== 216 || state.height !== 216 || typeof state.rgba !== "string") throw Error("Invalid gift pixels");
    }
    sources = data;
  }).finally(() => { loading = undefined; });
  return loading;
}
export function themedGiftSource(state: "open" | "closed", colors: [string, string]) {
  if (!sources) throw Error("Gift pixels not ready");
  const key = [state, ...colors].join(":");
  const cached = cache.get(key);
  if (cached) return { uri: cached };
  const image = sources[state];
  const original = decoded[state] ??= unzlibSync(toByteArray(image.rgba));
  const data = recolorGiftPixels(original, colors);
  const uri = "data:image/png;base64," + fromByteArray(encodeGiftPng(image.width, image.height, data));
  // Bound memory when users try many custom photo palettes.
  if (cache.size >= 12) cache.delete(cache.keys().next().value!);
  cache.set(key, uri);
  return { uri };
}
