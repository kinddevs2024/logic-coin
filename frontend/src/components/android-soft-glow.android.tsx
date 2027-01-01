import { memo, useId, useMemo } from "react";
import { Image, type ImageSourcePropType } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import type { AndroidSoftGlowProps } from "./android-soft-glow";
import { createSoftGlow } from "@/lib/soft-glow";

const ambientMasks: Partial<Record<number, ImageSourcePropType>> = {
  190: require("../../assets/ambient-glow/disc-190.png"),
  270: require("../../assets/ambient-glow/disc-270.png"),
  320: require("../../assets/ambient-glow/disc-320.png"),
  440: require("../../assets/ambient-glow/disc-440.png"),
  520: require("../../assets/ambient-glow/disc-520.png"),
};

/** Soft alpha edges instead of an unblurred solid circle on Android. */
export const AndroidSoftGlow = memo(function AndroidSoftGlow({
  color,
  diameter,
  blurRadius,
}: AndroidSoftGlowProps) {
  const id = useId().replace(/:/g, "");
  const { padding, size, stops } = useMemo(
    () => createSoftGlow(diameter, blurRadius),
    [diameter, blurRadius],
  );

  const mask = blurRadius === 46 ? ambientMasks[diameter] : undefined;
  if (mask) {
    return (
      <Image
        source={mask}
        accessible={false}
        fadeDuration={0}
        resizeMode="stretch"
        style={{ position: "absolute", left: -padding, top: -padding, width: size, height: size, tintColor: color }}
      />
    );
  }

  return (
    <Svg
      pointerEvents="none"
      accessible={false}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ position: "absolute", left: -padding, top: -padding }}
    >
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          {stops.map(({ offset, opacity }) => (
            <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
          ))}
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
});
