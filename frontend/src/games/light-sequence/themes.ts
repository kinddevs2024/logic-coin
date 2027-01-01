import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { ImageSourcePropType } from "react-native";

type Colors = readonly [string, string, string];
type PadColors = readonly [Colors, Colors, Colors, Colors];
type BoardTheme = {
  name: { ru: string; en: string; uz: string };
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  board: ImageSourcePropType;
  litBoard: ImageSourcePropType;
  backdrop: Colors;
  panel: Colors;
  accent: string;
  lights?: PadColors;
};

export const LIGHT_SEQUENCE_THEMES: Record<"classic" | "christmas" | "romantic", BoardTheme> = {
  classic: {
    name: { ru: "Тёмная", en: "Dark", uz: "Qorong‘i" },
    icon: "moon-waning-crescent",
    board: require("../../../assets/light-sequence/board.webp"),
    litBoard: require("../../../assets/light-sequence/lit-board.webp"),
    backdrop: ["#343B3F", "#21272A", "#101416"],
    panel: ["#535A5E", "#30363A", "#1D2225"],
    accent: "#A8EDB6",
    lights: [
      ["#53F89B48", "#30F48A00", "#15FF853F"],
      ["#6EB5FF48", "#4D9DFF00", "#3488FF3F"],
      ["#FFD15948", "#FFC14200", "#FFAB283F"],
      ["#FF71AB48", "#FF599C00", "#FF39903F"],
    ],
  },
  christmas: {
    name: { ru: "Рождество", en: "Christmas", uz: "Rojdestvo" },
    icon: "pine-tree",
    board: require("../../../assets/light-sequence/christmas-board.webp"),
    litBoard: require("../../../assets/light-sequence/christmas-lit-board.webp"),
    backdrop: ["#17342E", "#102821", "#081711"],
    panel: ["#3B6253", "#26483D", "#122D24"],
    accent: "#FFD28A",
  },
  romantic: {
    name: { ru: "Любовь", en: "Love", uz: "Sevgi" },
    icon: "heart-outline",
    board: require("../../../assets/light-sequence/romantic-board.webp"),
    litBoard: require("../../../assets/light-sequence/romantic-lit-board.webp"),
    backdrop: ["#482136", "#2F1426", "#180C17"],
    panel: ["#76445B", "#512F43", "#321D30"],
    accent: "#FFA9CC",
  },
};

export type LightSequenceThemeId = keyof typeof LIGHT_SEQUENCE_THEMES;

export function lightSequenceThemeId(saved: string | undefined): LightSequenceThemeId {
  return saved === "christmas" || saved === "romantic" ? saved : "classic";
}
