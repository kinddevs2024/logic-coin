import { PostSettings } from "@/components/posts/settings";
import { useRouter } from "expo-router";
import { useUiCopy } from "@/components/localized-native";
import { useQuery } from "@tanstack/react-query";
import { meApi } from "@/lib/api";

import Ionicons from "@expo/vector-icons/Ionicons";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { AppText } from "@/components/app-text";
import { Avatar } from "@/components/avatar";
import { CountryFlagBadge, countryName } from "@/components/country-flag";
import { AppButton } from "@/components/buttons";
import { EditProfileModal } from "@/components/edit-profile-modal";
import { GlassBlurTargetContext, useModalBlurTarget } from "@/components/glass-blur-target";
import { GlassSurface } from "@/components/glass-surface";
import { radii } from "@/constants/theme";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { formatMoney } from "@/lib/format";
import { sharePublicProfile } from "@/lib/profile-link";
import { useAppStore } from "@/store/app-store";
import { reportProfileAdNavigation } from "@/lib/ad-navigation";

export function ProfileDrawer({
  visible,
  onClose,
  onSettings,
  onInvite,
  onNotifications,
}: {
  visible: boolean;
  onClose: () => void;
  onSettings: () => void;
  onInvite: () => void;
  onNotifications?: () => void;
}) {
  const { copyText, copyContent } = useUiCopy();
  const router = useRouter();
  const theme = useAppTheme();
  const blurTarget = useModalBlurTarget();
  const { t, language } = useTranslation();
  const reduceMotion = useReducedMotion();
  const user = useAppStore((state) => state.user);
  const balance = useAppStore((state) => state.balanceUnits);
  const accessToken = useAppStore((state) => state.accessToken);
  const authMode = useAppStore((state) => state.authMode);
  const coinsToday = useQuery({
    queryKey: ["coin-earned-today", user.id],
    queryFn: ({ signal }) => meApi.coinsToday(accessToken!, signal),
    enabled: visible && authMode === "authenticated" && Boolean(accessToken),
    refetchOnMount: "always",
    refetchInterval: visible ? 30_000 : false,
  });
  const [coinClock, setCoinClock] = useState(() => Date.now());
  const coinsResetAt = coinsToday.data?.resetsAt;
  const refreshCoinsToday = coinsToday.refetch;
  useEffect(() => {
    if (!visible || !coinsResetAt) return;
    const timer = setTimeout(() => {
      setCoinClock(Date.now());
      void refreshCoinsToday({ cancelRefetch: false });
    }, Math.max(0, Date.parse(coinsResetAt) - Date.now() + 20));
    return () => clearTimeout(timer);
  }, [visible, coinsResetAt, refreshCoinsToday]);
  const streak = useAppStore((state) => state.streak);
  const [translateX] = useState(() => new Animated.Value(-440));
  const [backdrop] = useState(() => new Animated.Value(0));
  const [editing, setEditing] = useState(false);
  const closing = useRef(false);

  useEffect(() => {
    if (visible) reportProfileAdNavigation();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    translateX.setValue(-440);
    backdrop.setValue(0);
    const entrance = reduceMotion
      ? Animated.timing(translateX, {
          toValue: 0,
          duration: 0,
          useNativeDriver: Platform.OS !== "web",
        })
      : Animated.spring(translateX, {
          toValue: 0,
          damping: 20,
          stiffness: 180,
          useNativeDriver: Platform.OS !== "web",
        });
    Animated.parallel([
      entrance,
      Animated.timing(backdrop, {
        toValue: 1,
        duration: reduceMotion ? 0 : 210,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [backdrop, reduceMotion, translateX, visible]);

  const closeWithAction = (afterClose?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: -440,
        duration: reduceMotion ? 0 : 190,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(backdrop, {
        toValue: 0,
        duration: reduceMotion ? 0 : 190,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start(({ finished }) => {
      if (finished) {
        onClose();
        afterClose?.();
      } else {
        closing.current = false;
      }
    });
  };
  const close = () => closeWithAction();

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      hardwareAccelerated={Platform.OS === "android"}
      animationType="none"
      onRequestClose={close}
    >
      <GlassBlurTargetContext.Provider value={blurTarget}>
      <View style={styles.modal}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.32)", opacity: backdrop },
          ]}
        >
          {visible && Platform.OS !== "android" ? <BlurView
            pointerEvents="none"
            intensity={34}
            tint={theme.mode === "dark" ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
          /> : null}
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>
        <Animated.View
          style={[
            styles.drawer,
            {
              transform: [{ translateX }],
              shadowColor: "#000000",
            },
          ]}
        >
          <GlassSurface
            intensity={82}
            variant="strong"
            style={[styles.drawerGlass, { backgroundColor: theme.surface }]}
          >
            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
            >
              <LinearGradient
                colors={[String(theme.surfaceRaised), String(theme.surface), String(theme.primarySoft)]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.profileCard}
              >
                <LinearGradient
                  pointerEvents="none"
                  colors={[String(theme.glassHighlight), "transparent"]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.profileTop}>
                  <Avatar userId={user.id} name={user.name} avatarUrl={user.avatarUrl} size={72} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText variant="heading" color={String(theme.text)}>
                      {user.name}
                    </AppText>
                    {user.username ? <AppText variant="caption" color={String(theme.textMuted)}>@{user.username}</AppText> : null}
                    <View style={styles.drawerCountry}>
                      <CountryFlagBadge countryCode={user.countryCode} size={16} />
                      <AppText variant="caption" color={String(theme.textMuted)}>{copyContent(countryName(user.countryCode, language))}</AppText>
                    </View>
                  </View>
                </View>
                <View style={styles.balanceRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText variant="caption" color={String(theme.textMuted)}>
                      {copyContent(t("home.balance"))}
                    </AppText>
                    <AppText variant="title" color={String(theme.text)}>
                      {copyContent(formatMoney(balance))}
                    </AppText>
                  </View>
                <View style={styles.profileActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copyText(t("profile.edit"))}
                    onPress={() => setEditing(true)}
                    style={({ pressed }) => [styles.profileAction, {backgroundColor: theme.primarySoft, borderColor: theme.border}, pressed && styles.pressed]}
                  >
                    <Ionicons name="create-outline" size={18} color={String(theme.text)} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={copyText("Поделиться профилем")}
                    onPress={() => void sharePublicProfile(user.name, user.referralCode)}
                    style={({ pressed }) => [styles.profileAction, {backgroundColor: theme.primarySoft, borderColor: theme.border}, pressed && styles.pressed]}
                  >
                    <Ionicons name="share-social-outline" size={18} color={String(theme.text)} />
                  </Pressable>
                </View>
                </View>
              </LinearGradient>

              {user.role === "owner" || user.role === "admin" ? <Pressable accessibilityRole="link" onPress={()=>{onClose();if(user.role==="admin"&&Platform.OS!=="web")void Linking.openURL("https://logic-coin.online/admin");else router.push((user.role==="owner"?"/owner":"/admin") as never);}} style={{padding:16}}><AppText variant="label">{user.role==="owner"?"Owner · Статистика и финансы":"Admin · Управление платформой"}</AppText></Pressable> : null}
              {user.role === "owner" ? <Pressable accessibilityRole="link" onPress={()=>{onClose();if(Platform.OS==="web")router.push("/admin" as never);else void Linking.openURL("https://logic-coin.online/admin");}} style={{padding:16}}><AppText variant="label">Администрация</AppText></Pressable> : null}
              <View style={styles.stats}>
                <GlassSurface style={styles.stat} intensity={48}>
                  <AppText variant="heading" color={String(theme.primary)}>
                    {authMode === "authenticated" ? (coinsToday.data && Date.parse(coinsToday.data.resetsAt) > coinClock ? copyContent(coinsToday.data.earned) : coinsToday.isError ? "—" : "…") : "—"}
                  </AppText>
                  <AppText variant="caption" muted style={{ textAlign: "center" }}>
                    {copyContent(language === "ru" ? "coin за сегодня" : language === "uz" ? "Bugungi coinlar" : "coin earned today")}</AppText>
                </GlassSurface>
                <GlassSurface style={styles.stat} intensity={48}>
                  <AppText variant="heading" color={String(theme.primary)}>
                    {copyContent(streak)}
                  </AppText>
                  <AppText variant="caption" muted style={{ textAlign: "center" }}>
                    {copyContent(t("home.drawer.streak"))}
                  </AppText>
                </GlassSurface>
              </View>

              <PostSettings afterClose={closeWithAction} />
              <AppButton
                variant="secondary"
                icon="settings-outline"
                onPress={() => closeWithAction(onSettings)}
              >
                {copyContent(t("profile.settings"))}
              </AppButton>
              <AppButton
                icon="person-add-outline"
                glow
                onPress={() => closeWithAction(onInvite)}
              >
                {copyContent(t("home.drawer.invite"))}
              </AppButton>
              {onNotifications && <AppButton variant="secondary" icon="notifications-outline" onPress={() => closeWithAction(onNotifications)}>
                {copyText("Уведомления")}
              </AppButton>}
            </ScrollView>
          </GlassSurface>
        </Animated.View>
        <EditProfileModal visible={editing} onClose={() => setEditing(false)} />
      </View>
      </GlassBlurTargetContext.Provider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    flexDirection: "row",
  },
  drawer: {
    width: "78%",
    maxWidth: 390,
    height: "100%",
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 8, height: 0 },
    elevation: 18,
    borderTopRightRadius: 36,
    borderBottomRightRadius: 36,
    overflow: "hidden",
  },
  drawerGlass: {
    flex: 1,
    borderRadius: 0,
    borderTopRightRadius: 36,
    borderBottomRightRadius: 36,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 56 : 34,
    paddingBottom: 34,
    gap: 14,
  },
  profileCard: {
    position: "relative",
    borderRadius: radii.xl,
    overflow: "hidden",
    padding: 20,
    gap: 22,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  drawerCountry: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  profileActions: {
    flexShrink: 0,
    flexDirection: "row",
    gap: 8,
  },
  profileAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.26)",
  },
  pressed: { opacity: 0.72, transform: [{ scale: 0.96 }] },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  lcChip: {
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  stats: {
    flexDirection: "row",
    gap: 10,
  },
  stat: {
    flex: 1,
    borderRadius: radii.lg,
    padding: 14,
    alignItems: "center",
    gap: 3,
  },
  activity: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: 16,
    gap: 16,
    overflow: "hidden",
  },
  activityTitle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  liveDot: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
