import LiquidGlass from "liquid-glass-react";
import { memo, useEffect, useState, type CSSProperties } from "react";
import type { NavigationGlassProps } from "./navigation-glass";
import { useAppTheme } from "@/hooks/use-app-theme";

const fixed = { x: 0, y: 0 };

// The carousel supplies motion. Keep refraction independent of the hit targets.
// https://github.com/rdev/liquid-glass-react and https://kube.io/blog/liquid-glass-css-svg/
export const NavigationGlass = memo(function NavigationGlass({
  width,
  height,
  variant = "bar",
}: NavigationGlassProps) {
  const theme = useAppTheme();
  const dark = theme.mode === "dark",
    lens = variant === "lens";
  const [refract, setRefract] = useState(false);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)");
    const update = () =>
      setRefract(
        !reduced.matches &&
          /Chrome|Chromium|Edg\//.test(navigator.userAgent) &&
          !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
      );
    update();
    reduced.addEventListener("change", update);
    return () => reduced.removeEventListener("change", update);
  }, []);
  return (
    <div
      aria-hidden="true"
      className="logic-nav-glass"
      data-variant={variant}
      data-theme={dark ? "dark" : "light"}
      style={{ "--accent": String(theme.primary), "--base": String(theme.background) } as CSSProperties}
    >
      {lens && refract && width > 2 && height > 2 ? (
        <LiquidGlass
          key={Math.round(width) + "x" + Math.round(height)}
          className="logic-nav-refraction"
          mode="shader"
          displacementScale={Math.min(22, height * 0.36)}
          blurAmount={0.03}
          saturation={162}
          aberrationIntensity={0.55}
          elasticity={0}
          cornerRadius={Math.min(width, height) / 2}
          globalMousePos={fixed}
          mouseOffset={fixed}
          padding="0"
          style={{ position: "absolute", top: "50%", left: "50%", width, height }}
        >
          <div style={{ width, height }} />
        </LiquidGlass>
      ) : null}
      <div className="logic-nav-glass-rim" />
    </div>
  );
});
