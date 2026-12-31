import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { AppFrame } from "@/components/app-frame";
import { AppText } from "@/components/app-text";
import { ScreenHeader } from "@/components/screen-header";
import { useTranslation } from "@/hooks/use-translation";
import { useAppTheme } from "@/hooks/use-app-theme";
import { guide } from "@/lib/help-guide";
import { helpCenterContent } from "@/lib/help-center-content";
export default function HelpArticle() {
  const router = useRouter(),
    { slug } = useLocalSearchParams<{ slug: string }>(),
    { language } = useTranslation(),
    h = useAppTheme();
  const group = guide(language).find((g) => g.articles.some((a) => a.slug === slug));
  const article = group?.articles.find((a) => a.slug === slug);
  return (
    <AppFrame>
      <ScreenHeader
        title={group?.title ?? helpCenterContent[language].title}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/help-center" as never))}
      />
      <View
        style={{
          padding: 20,
          gap: 22,
          borderRadius: 24,
          backgroundColor: h.mode === "dark" ? "#282d3a" : "white",
          borderWidth: 1,
          borderColor: h.border,
        }}
      >
        <AppText variant="title">
          {article?.title ??
            { ru: "Статья не найдена", uz: "Maqola topilmadi", en: "Article not found" }[language]}
        </AppText>
        {article?.steps.map((text, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 12 }}>
            <View
              style={{
                width: 29,
                height: 29,
                borderRadius: 11,
                backgroundColor: "#efeaff",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText variant="label" color="#6540c7">
                {i + 1}
              </AppText>
            </View>
            <AppText style={{ flex: 1, fontSize: 16, lineHeight: 25 }}>{text}</AppText>
          </View>
        ))}
      </View>
    </AppFrame>
  );
}
