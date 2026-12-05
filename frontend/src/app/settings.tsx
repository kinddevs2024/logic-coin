import { chatPhotoData } from "@/lib/chat-photo-data";
import { AccountPanel, AccountActions } from "@/components/account-panel";
import { useUiCopy , Alert } from "@/components/localized-native";
import { useQueryClient } from "@tanstack/react-query";

import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";


import { AppFrame } from "@/components/app-frame";
import { AppText } from "@/components/app-text";
import { ChoiceChip } from "@/components/choice-chip";
import { GlassSwitch } from "@/components/glass-switch";
import { GlassSurface } from "@/components/glass-surface";
import { ScreenHeader } from "@/components/screen-header";
import { radii, themes, type ThemePreference } from "@/constants/theme";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useTranslation } from "@/hooks/use-translation";
import { pickChatPhoto } from "@/lib/chat-media";
import { meApi } from "@/lib/api";
import { rewardedAds } from "@/lib/rewarded-ad";
import { configureDailyReminder, syncPushNotifications } from "@/lib/notifications";
import { useAppStore } from "@/store/app-store";
import type { Language } from "@/types";

const themeModes: Exclude<ThemePreference,"custom">[] = ["auto", "sky", "dark", "green", "blue", "pink", "graphite"];
const languages: Language[] = ["ru", "uz", "en"];

const appodealTestCopy = {
  ru: { button: "Показать тестовую рекламу Appodeal", loading: "Загрузка тестовой рекламы…", shown: "Тестовая реклама показана", failed: "Тестовый показ не состоялся" },
  uz: { button: "Appodeal sinov reklamasini ko‘rsatish", loading: "Sinov reklamasi yuklanmoqda…", shown: "Sinov reklamasi ko‘rsatildi", failed: "Sinov reklamasi ko‘rsatilmadi" },
  en: { button: "Show Appodeal test ad", loading: "Loading test ad…", shown: "Test ad shown", failed: "Test ad did not show" },
} as const;

const legalCopy = {
  ru: {
    title: "Данные и конфиденциальность",
    privacy: "Политика конфиденциальности",
    deleteAccount: "Удаление аккаунта",
  },
  uz: {
    title: "Ma’lumotlar va maxfiylik",
    privacy: "Maxfiylik siyosati",
    deleteAccount: "Hisobni o‘chirish",
  },
  en: {
    title: "Data and privacy",
    privacy: "Privacy Policy",
    deleteAccount: "Delete account",
  },
} as const;

export default function SettingsScreen() {
  const { copyText, copyContent } = useUiCopy();
  const router = useRouter();
  const theme = useAppTheme();
  const { isDesktop } = useResponsiveLayout();
  const { t, language } = useTranslation();
  const queryClient = useQueryClient();
  const notificationsEnabled = useAppStore(
    (state) => state.notificationsEnabled,
  );
  const notificationTime = useAppStore((state) => state.notificationTime);
  const setNotifications = useAppStore((state) => state.setNotifications);
  const user = useAppStore(state=>state.user);
  const updateUser = useAppStore(state=>state.updateUser);
  const [photoBusy,setPhotoBusy] = useState(false);
  const mode = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const timeFormat = useAppStore((state) => state.timeFormat);
  const setTimeFormat = useAppStore((state) => state.setTimeFormat);
  const setGoal = useAppStore((state) => state.setGoal);
  const goal = useAppStore((state) => state.goalUnits);
  const authMode = useAppStore((state) => state.authMode);
  const accessToken = useAppStore((state) => state.accessToken);
  const [busy, setBusy] = useState(false);
  const [adTestBusy, setAdTestBusy] = useState(false);
  const [adTestResult, setAdTestResult] = useState<"shown" | "failed" | null>(null);
  const adTest = rewardedAds.showAppodealTestInterstitial;
  const adTestCopy = appodealTestCopy[language];
  const authenticated = authMode === "authenticated" && Boolean(accessToken);
  const legal = legalCopy[language];
  const patchPreferences = (
    input: Parameters<typeof meApi.updatePreferences>[0],
  ) => {
    if (!authenticated) return;
    void meApi.updatePreferences(input, accessToken!).catch(() => {});
  };
  const patchProfile = (input: Parameters<typeof meApi.updateProfile>[0]) => {
    if (!authenticated) return;
    void meApi.updateProfile(input, accessToken!).catch(() => {});
  };

  const toggleNotifications = async (enabled: boolean) => {
    setBusy(true);
    try {
      if (accessToken) await syncPushNotifications({ accessToken, enabled, reminderTime: notificationTime, requestPermission: enabled });
      const allowed = await configureDailyReminder(
        enabled,
        notificationTime,
        language,
      );
      const nextEnabled = enabled && allowed;
      setNotifications(nextEnabled);
      patchPreferences({
        notificationsEnabled: nextEnabled,
        dailyReminderEnabled: nextEnabled,
      });
      if (enabled && !allowed) {
        Alert.alert(t("settings.notifications"), t("settings.permissionDenied"));
      }
    } catch {
      setNotifications(false);
      Alert.alert(t("settings.notifications"), t("settings.permissionDenied"));
    } finally {
      setBusy(false);
    }
  };

  const changeTheme = (nextTheme: ThemePreference) => {
    setTheme(nextTheme);
    patchPreferences({ theme: nextTheme });
  };

  const choosePhoto = async () => {
    if(!accessToken){Alert.alert(copyText("Войдите в аккаунт"));return;}
    try {
      const photo=await pickChatPhoto(); if(!photo)return;
      setPhotoBusy(true);
      const preferences=await meApi.themePhoto(await chatPhotoData(photo),accessToken);
      updateUser({preferences}); setTheme("custom");
    } catch {Alert.alert(copyText("Не удалось загрузить фото. Попробуйте ещё раз."));}
    finally {setPhotoBusy(false);}
  };

  const changeLanguage = async (nextLanguage: Language) => {
    setLanguage(nextLanguage);
    if (authenticated && accessToken) {
      try { await meApi.updatePreferences({ language: nextLanguage }, accessToken); }
      catch { Alert.alert(t("settings.language"), copyText("Не удалось сохранить язык. Попробуйте ещё раз.")); }
    }
    await Promise.all(["games", "tasks", "challenges", "bootstrap", "inbox"].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
  };

  const changeGoal = (amount: number) => {
    setGoal(amount);
    patchProfile({ savingsGoalCents: amount });
  };

  return (
    <AppFrame wide>
      <ScreenHeader
        title={t("settings.title")}
        onBack={() => router.canGoBack() ? router.back() : router.replace("/messages")}
      />

      {adTest && (
        <View style={styles.section}>
          <ChoiceChip
            label={adTestBusy ? adTestCopy.loading : adTestCopy.button}
            selected={false}
            onPress={() => {
              if (adTestBusy) return;
              setAdTestBusy(true);
              setAdTestResult(null);
              void adTest()
                .then((shown) => setAdTestResult(shown ? "shown" : "failed"))
                .catch(() => setAdTestResult("failed"))
                .finally(() => setAdTestBusy(false));
            }}
          />
          {adTestResult && <AppText accessibilityLiveRegion="polite">{adTestCopy[adTestResult]}</AppText>}
        </View>
      )}

      <AccountPanel />
      <View
        style={[styles.settingsGrid, isDesktop && styles.settingsGridDesktop]}
      >
        <GlassSurface
          testID="settings-notifications"
          intensity={58}
          variant="strong"
          style={[
            styles.section,
            isDesktop && styles.settingsCardDesktop,
            isDesktop && styles.settingsFullWidthDesktop,
            { borderColor: theme.glassBorder },
          ]}
        >
        <View style={styles.settingRow}>
          <View
            style={[styles.settingIcon, { backgroundColor: theme.primarySoft }]}
          >
            <Ionicons
              name="notifications-outline"
              color={String(theme.primary)}
              size={22}
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="label">{copyContent(t("settings.notifications"))}</AppText>
          </View>
          <GlassSwitch
            accessibilityLabel={copyText(t("settings.notifications"))}
            value={notificationsEnabled}
            disabled={busy}
            onValueChange={(value) => void toggleNotifications(value)}
          />
        </View>
        </GlassSurface>

        <GlassSurface
          testID="settings-appearance"
          intensity={54}
          variant="strong"
          style={[
            styles.blockGlass,
            isDesktop && styles.settingsCardDesktop,
            isDesktop && styles.settingsFullWidthDesktop,
          ]}
        >
        <AppText variant="heading">{copyContent(t("settings.theme"))}</AppText>
        <View style={styles.themeGrid}>
          {themeModes.map((themeMode) => {
            const palette = themeMode === "auto" ? themes.sky : themes[themeMode];
            const selected = mode === themeMode;
            return (
              <Pressable
                key={themeMode}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={copyText(t(`settings.theme.${themeMode}`))}
                onPress={() => changeTheme(themeMode)}
                style={({ pressed }) => [
                  styles.themeCard,
                  isDesktop && styles.themeCardDesktop,
                  {
                    backgroundColor: mode === "dark" ? palette.surface : palette.glassFillStrong,
                    borderColor: selected ? theme.primary : theme.border,
                    opacity: pressed ? 0.76 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.themePreview,
                    { backgroundColor: palette.surface },
                  ]}
                >
                  <View
                    style={[
                      styles.themeBar,
                      { backgroundColor: palette.primary },
                    ]}
                  />
                  <View
                    style={[
                      styles.themeLine,
                      { backgroundColor: palette.surfaceMuted },
                    ]}
                  />
                  <View
                    style={[
                      styles.themeLine,
                      { width: "55%", backgroundColor: palette.surfaceMuted },
                    ]}
                  />
                </View>
                <View style={styles.themeLabel}>
                  <AppText
                    variant="caption"
                    color={String(palette.text)}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                    style={styles.themeLabelText}
                  >
                    {copyContent(t(`settings.theme.${themeMode}`))}
                  </AppText>
                  {selected ? (
                    <Ionicons
                      name="checkmark-circle"
                      color={String(theme.primary)}
                      size={18}
                      style={styles.themeSelectedBadge}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          <Pressable accessibilityRole="button" accessibilityLabel={copyText("Тема с фото")} disabled={photoBusy}
            onPress={()=> user.preferences?.customTheme ? changeTheme("custom") : void choosePhoto()}
            style={[styles.themeCard,
                  isDesktop && styles.themeCardDesktop,{borderColor:mode === "custom" ? theme.primary : theme.border,backgroundColor:theme.surfaceRaised}]}>
            <View style={[styles.themePreview,{backgroundColor:theme.primarySoft,overflow:"hidden",alignItems:"center",justifyContent:"center"}]}>
              {user.preferences?.customTheme?.wallpaperUrl ? <Image source={{uri:user.preferences.customTheme.wallpaperUrl}} resizeMode="cover" style={StyleSheet.absoluteFill}/> : <Ionicons name="image-outline" size={28} color={String(theme.primary)}/>}
              {mode === "custom" ? <Ionicons name="checkmark-circle" size={20} color={String(theme.primary)} style={{position:"absolute",right:4,top:4}}/> : null}
            </View>
            <AppText variant="caption" style={{textAlign:"center",paddingTop:8}}>{copyText(photoBusy ? "Загрузка…" : "Тема с фото")}</AppText>
          </Pressable>
        </View>
        {user.preferences?.customTheme ? <Pressable accessibilityRole="button" disabled={photoBusy} onPress={()=>void choosePhoto()} style={{paddingVertical:10,flexDirection:"row",gap:8,alignItems:"center"}}><Ionicons name="image-outline" size={20} color={String(theme.primary)}/><AppText>{copyText("Изменить фото")}</AppText></Pressable> : null}
        </GlassSurface>

        <GlassSurface
          testID="settings-language"
          intensity={56}
          variant="strong"
          style={[
            styles.section,
            isDesktop && styles.settingsCardDesktop,
            { borderColor: theme.glassBorder },
          ]}
        >
        <View style={styles.sectionTitle}>
          <Ionicons
            name="globe-outline"
            size={20}
            color={String(theme.primary)}
          />
          <AppText variant="heading">{copyContent(t("settings.language"))}</AppText>
        </View>
        <View style={styles.chips}>
          {languages.map((item) => (
            <ChoiceChip
              key={item}
              label={t(`language.${item}`)}
              selected={language === item}
              onPress={() => changeLanguage(item)}
            />
          ))}
        </View>
        </GlassSurface>

        <GlassSurface testID="settings-time-format" intensity={56} variant="strong" style={[styles.section, isDesktop && styles.settingsCardDesktop, {borderColor: theme.glassBorder}]}>
          <View style={styles.sectionTitle}><Ionicons name="time-outline" size={20} color={String(theme.primary)}/><AppText variant="heading">{language === "uz" ? "Vaqt formati" : language === "en" ? "Time format" : "Формат времени"}</AppText></View>
          <View style={styles.chips}><ChoiceChip label="24 h" selected={timeFormat === "24"} onPress={() => setTimeFormat("24")}/><ChoiceChip label="12 h · AM/PM" selected={timeFormat === "12"} onPress={() => setTimeFormat("12")}/></View>
        </GlassSurface>
        <GlassSurface
          testID="settings-goal"
          intensity={56}
          variant="strong"
          style={[
            styles.section,
            isDesktop && styles.settingsCardDesktop,
            { borderColor: theme.glassBorder },
          ]}
        >
        <View style={styles.sectionTitle}>
          <Ionicons
            name="flag-outline"
            size={20}
            color={String(theme.primary)}
          />
          <AppText variant="heading">{copyContent(t("home.goal"))}</AppText>
        </View>
        <View style={styles.chips}>
          {[1000, 2500, 5000].map((amount) => (
            <ChoiceChip
              key={amount}
              label={`$${amount / 100}`}
              selected={goal === amount}
              onPress={() => changeGoal(amount)}
            />
          ))}
        </View>
        </GlassSurface>

      </View>
      <Pressable accessibilityRole="link" onPress={() => router.push("/privacy" as never)} style={[styles.legalRow,{marginTop:20,borderColor:theme.border}]}>
        <Ionicons name="document-text-outline" size={20} color={String(theme.primary)}/><AppText style={styles.legalText}>{legal.privacy}</AppText><Ionicons name="chevron-forward" size={18} color={String(theme.textMuted)}/>
      </Pressable>
      <AccountActions />
    </AppFrame>
  );
}

const styles = StyleSheet.create({
  settingsGrid: {
    width: "100%",
  },
  settingsGridDesktop: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 18,
  },
  settingsCardDesktop: {
    flexBasis: "46%",
    flexGrow: 1,
    minWidth: 360,
    marginBottom: 0,
  },
  settingsFullWidthDesktop: { flexBasis: "100%", width: "100%" },
  themeCardDesktop: { flexBasis: "22%", minWidth: 140 },
  section: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 16,
    gap: 14,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  blockGlass: {
    borderRadius: radii.lg,
    padding: 16,
    gap: 12,
    marginBottom: 18,
  },
  themeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  themeCard: {
    flexBasis: "46%",
    flexGrow: 1,
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: 8,
    minWidth: 90,
  },
  themePreview: {
    height: 72,
    borderRadius: 13,
    padding: 8,
    gap: 6,
  },
  themeBar: {
    height: 13,
    width: "42%",
    borderRadius: 6,
  },
  themeLine: {
    height: 8,
    width: "76%",
    borderRadius: 4,
  },
  themeLabel: {
    minHeight: 28,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 2,
  },
  themeLabelText: { flex: 1, minWidth: 0, textAlign: "center" },
  themeSelectedBadge: { position: "absolute", right: 0, top: -72 },
  sectionTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legalRow: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  legalText: {
    flex: 1,
  },
});
