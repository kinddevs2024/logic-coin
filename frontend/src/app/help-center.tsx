import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, TextInput, View, StyleSheet } from "react-native";
import { AppFrame } from "@/components/app-frame";
import { AppText } from "@/components/app-text";
import { ScreenHeader } from "@/components/screen-header";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/hooks/use-app-theme";
import { helpCenterContent } from "@/lib/help-center-content";
import { guide, helpLabels } from "@/lib/help-guide";
import { stepTo } from "@/components/petpal";

const colors = ["#6950de", "#1876c4", "#9743b1", "#078263", "#c55529", "#16839b", "#ac4779"];
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/['ʻ’‘]/g, "")
    .trim();
export default function HelpCenter() {
  const router = useRouter(),
    { language } = useTranslation(),
    theme = useAppTheme();
  const [tour, caption, hint, empty, topics, clear] = helpLabels(language);
  const [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState("");
  const all = useMemo(() => guide(language), [language]);
  const term = clean(query);
  const groups = all
    .map((g, i) => ({
      ...g,
      color: colors[i]!,
      articles: g.articles.filter((a) =>
        clean([g.title, a.title, ...a.steps].join(" ")).includes(term),
      ),
    }))
    .filter((g) => g.articles.length);
  const surface = theme.mode === "dark" ? "#282d3a" : "#ffffff";
  return (
    <AppFrame scrollProps={{ keyboardShouldPersistTaps: "handled" }}>
      <ScreenHeader
        title={helpCenterContent[language].title}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
      />
      <View style={{ gap: 14, paddingBottom: 44 }}>
        <Pressable
          testID="help-replay"
          accessibilityRole="button"
          accessibilityLabel={tour}
          onPress={() => {
            stepTo(1);
            try {
              sessionStorage.setItem("petpal-replay", "1");
            } catch {}
            router.dismissTo("/(tabs)");
          }}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
          <LinearGradient
            colors={["#6554eb", "#9856f7", "#d48afa"]}
            start={{ x: 0, y: 0.7 }}
            end={{ x: 1, y: 0.25 }}
            style={[s.row, { minHeight: 122, borderRadius: 26, padding: 20, overflow: "hidden" }]}
          >
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {Array.from({ length: 56 }, (_, i) => {
                const x = (i * 37.73 + 3) % 100,
                  y = (i * 57.13 + i * i * 3.47) % 100,
                  d = (i % 4) + 1;
                return (
                  <View
                    key={i}
                    style={{
                      position: "absolute",
                      left: (x + "%") as `${number}%`,
                      top: (y + "%") as `${number}%`,
                      width: d,
                      height: d,
                      borderRadius: 3,
                      backgroundColor: "white",
                      opacity: x < 68 && y > 16 && y < 86 ? 0.14 : 0.75,
                    }}
                  />
                );
              })}
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <AppText
                color="#fff"
                style={{ fontSize: 21, lineHeight: 26, fontWeight: "800", letterSpacing: -0.6 }}
              >
                {tour}
              </AppText>
              <AppText color="#fff" style={{ fontSize: 14, lineHeight: 19 }}>
                {caption}
              </AppText>
            </View>
            <View
              style={[
                s.disk,
                {
                  width: 58,
                  height: 58,
                  borderRadius: 29,
                  backgroundColor: "#ffffff36",
                  borderWidth: 1,
                  borderColor: "#ffffff88",
                },
              ]}
            >
              <View
                style={[s.disk, { width: 44, height: 44, borderRadius: 22, backgroundColor: "white" }]}
              >
                <Ionicons name="play" color="#8150eb" size={23} style={{ marginLeft: 3 }} />
              </View>
            </View>
          </LinearGradient>
        </Pressable>
        <View
          style={[
            s.row,
            {
              backgroundColor: surface,
              borderRadius: 19,
              paddingHorizontal: 16,
              borderWidth: 1,
              borderColor: theme.border,
            },
          ]}
        >
          <Ionicons name="search-outline" size={21} color={String(theme.textMuted)} />
          <TextInput
            testID="help-search"
            accessibilityLabel={hint}
            placeholder={hint}
            placeholderTextColor={theme.textMuted}
            value={query}
            onChangeText={setQuery}
            maxLength={100}
            style={{ color: theme.text, fontSize: 16, height: 50, flex: 1, minWidth: 0 }}
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={clear}
              hitSlop={8}
              onPress={() => setQuery("")}
            >
              <Ionicons name="close-circle" size={22} color={String(theme.textMuted)} />
            </Pressable>
          )}
        </View>
        {!term && (
          <AppText variant="heading" style={{ marginTop: 6 }}>
            {topics}
          </AppText>
        )}
        {!groups.length && <AppText muted>{empty}</AppText>}
        {groups.map((g) => {
          const open = expanded === g.id || !!term;
          const title = (
            <>
              <View
                style={[s.disk, { backgroundColor: g.color + (theme.mode === "dark" ? "46" : "16") }]}
              >
                <Ionicons name={g.icon} size={22} color={theme.mode === "dark" ? "#fff" : g.color} />
              </View>
              <AppText variant="label" style={{ flex: 1, fontSize: 16 }}>
                {g.title}
              </AppText>
            </>
          );
          return (
            <View
              key={g.id}
              style={{
                backgroundColor: surface,
                borderRadius: 21,
                borderColor: theme.border,
                borderWidth: 1,
              }}
            >
              {term ? (
                <View style={[s.row, s.pad]}>{title}</View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={g.title}
                  accessibilityState={{ expanded: open }}
                  style={[s.row, s.pad]}
                  onPress={() => setExpanded(open ? "" : g.id)}
                >
                  {title}
                  <Ionicons
                    name={open ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={String(theme.textMuted)}
                  />
                </Pressable>
              )}
              {open &&
                g.articles.map((a) => (
                  <Pressable
                    key={a.slug}
                    accessibilityRole="link"
                    onPress={() =>
                      router.push({
                        pathname: "/help-article/[slug]",
                        params: { slug: a.slug },
                      } as never)
                    }
                    style={({ pressed }) => [
                      s.row,
                      {
                        paddingVertical: 16,
                        marginHorizontal: 17,
                        opacity: pressed ? 0.6 : 1,
                        borderTopWidth: 1,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <AppText style={{ flex: 1 }}>{a.title}</AppText>
                    <Ionicons name="chevron-forward" size={16} color={String(theme.textMuted)} />
                  </Pressable>
                ))}
            </View>
          );
        })}
      </View>
    </AppFrame>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  pad: { padding: 13, paddingRight: 17 },
  disk: { width: 42, height: 42, borderRadius: 15, alignItems: "center", justifyContent: "center" },
});
