import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, View } from "react-native";
import { AppText } from "@/components/app-text";
import { LogoMark } from "@/components/logo";
import { TelegramBrandIcon } from "@/components/telegram-brand-icon";
import { useAppTheme } from "@/hooks/use-app-theme";
import { authApi } from "@/lib/api";
import { useAppStore } from "@/store/app-store";

export function AdminTelegramLogin({ alreadySignedIn = false }: { alreadySignedIn?: boolean }) {
  const theme = useAppTheme();
  const [flow, setFlow] = useState<{ flowId: string; pollToken: string } | null>(null);
  const [botUrl, setBotUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  useEffect(() => {
    if (!flow) return;
    let active = true;
    const poll = async () => {
      if (!active || inFlight.current) return;
      inFlight.current = true;
      try {
        const result = await authApi.telegramStatus(flow, true);
        if (!active || result.status === "pending") return;
        setFlow(null); setBotUrl(null); setBusy(false);
        if (!("tokens" in result) || !["admin", "owner"].includes(result.user.role ?? "")) {
          setError("У этого Telegram-аккаунта нет прав администратора. Используйте привязанный аккаунт администратора.");
          return;
        }
        useAppStore.getState().authenticate({ user: result.user, accessToken: result.tokens.accessToken, refreshToken: result.tokens.refreshToken, balanceUnits: result.user.wallet?.availableUnits });
      } catch {
        if (active) { setFlow(null); setBotUrl(null); setBusy(false); setError("Не удалось подтвердить вход. Попробуйте ещё раз."); }
      } finally { inFlight.current = false; }
    };
    void poll();
    const interval = setInterval(() => void poll(), 2500);
    return () => { active = false; clearInterval(interval); };
  }, [flow]);

  const start = async () => {
    setError(""); setBusy(true);
    const popup = Platform.OS === "web" ? window.open("", "_blank") : null;
    if (popup) popup.opener = null;
    try {
      const challenge = await authApi.telegramStart();
      const target = new URL(challenge.botUrl);
      if (target.protocol !== "https:" || target.hostname !== "t.me") throw new Error("Invalid bot address");
      setFlow({ flowId: challenge.flowId, pollToken: challenge.pollToken });
      setBotUrl(challenge.botUrl);
      if (popup) popup.location.replace(challenge.botUrl);
      else if (Platform.OS !== "web") await Linking.openURL(challenge.botUrl);
    } catch {
      popup?.close(); setBusy(false); setFlow(null); setBotUrl(null); setError("Не удалось открыть Telegram. Попробуйте ещё раз.");
    }
  };

  return <View style={{ flex: 1, minHeight: 440, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: theme.background, gap: 18 }}>
    <LogoMark size={78} />
    <AppText variant="title" style={{ textAlign: "center" }}>Вход в администрацию</AppText>
    <AppText muted style={{ textAlign: "center", maxWidth: 420 }}>Войдите через Telegram, привязанный к профилю администратора или владельца.</AppText>
    {alreadySignedIn ? <AppText muted style={{ textAlign: "center" }}>Текущий аккаунт не имеет доступа к администрации.</AppText> : null}
    {error ? <AppText accessibilityRole="alert" color={String(theme.danger)} style={{ textAlign: "center", maxWidth: 420 }}>{error}</AppText> : null}
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => void start()} style={{ minHeight: 52, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 16, backgroundColor: theme.primary, flexDirection: "row", alignItems: "center", gap: 10, opacity: busy ? .65 : 1 }}><TelegramBrandIcon /><AppText variant="label" color={String(theme.onPrimary)}>{busy ? "Ожидание подтверждения…" : "Войти через Telegram"}</AppText>{busy ? <ActivityIndicator color={String(theme.onPrimary)} /> : null}</Pressable>
    {botUrl ? <Pressable accessibilityRole="link" onPress={() => { if (Platform.OS === "web") window.open(botUrl, "_blank", "noopener,noreferrer"); else void Linking.openURL(botUrl); }}><AppText color={String(theme.primary)}>Открыть Telegram-бота ещё раз</AppText></Pressable> : null}
    {flow ? <AppText variant="caption" muted style={{ textAlign: "center" }}>Подтвердите вход в боте и вернитесь на эту страницу.</AppText> : null}
  </View>;
}
