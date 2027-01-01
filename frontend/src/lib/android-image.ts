import { Platform, type ImageProps } from "react-native";

// Fresco's forced software resize can leave local WebP images blank.
// Use draw-time scaling, with no fade-in wait after the bitmap is ready.
export const androidImageProps: Pick<ImageProps, "resizeMethod" | "fadeDuration"> =
  Platform.OS === "android" ? { resizeMethod: "scale", fadeDuration: 0 } : {};
