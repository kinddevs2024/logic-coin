import { Image, View } from "react-native";

// Android's artwork resolver serves the same mark as a cached WebP.
import nativeLogoSource from "../../assets/brand/logo-mark-native.inline.json";

export function LogoMark({ size = 52 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
    <Image
      accessibilityIgnoresInvertColors
      source={nativeLogoSource}
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
    </View>
  );
}

export function LogicCoinLogo({
  compact = false,
  light = false,
  size,
}: {
  compact?: boolean;
  light?: boolean;
  size?: number;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
      }}
    >
      <LogoMark size={size ?? (compact ? 88 : 98)} />
    </View>
  );
}
