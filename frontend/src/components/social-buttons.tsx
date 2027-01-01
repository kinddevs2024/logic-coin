import { useUiCopy } from "@/components/localized-native";
import { useAuthError } from "@/components/auth-error-dialog";
import Ionicons from "@/components/auth-icon";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";


import { getDeviceId } from "@/lib/device-id";
import { registrationReferralCode } from "@/lib/referral-attribution";
import { AppText } from "@/components/app-text";
import { GlassSurface } from "@/components/glass-surface";
import { TelegramBrandIcon } from "@/components/telegram-brand-icon";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { authApi, type SocialAuthResult } from "@/lib/api";
import { useSignInCompletion } from "@/hooks/use-sign-in-completion";
import { authEntryCopy } from "@/constants/auth-entry-copy";

function ProviderButton({
  label,
  icon,
  onPress,
  busy,
  disabled,
  testID,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { copyText, copyContent } = useUiCopy();
  const theme = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copyText(label)}
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.pressable,
        (disabled || busy) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <GlassSurface intensity={48} variant="soft" style={styles.button}>
        <View style={styles.providerIcon}>{icon}</View>
        <AppText variant="label" style={styles.label}>{copyContent(label)}</AppText>
        {busy ? (
          <ActivityIndicator size="small" color={String(theme.textMuted)} />
        ) : (
          <Ionicons name="arrow-forward" size={18} color={String(theme.textMuted)} />
        )}
      </GlassSurface>
    </Pressable>
  );
}

export function SocialButtons({
  onAuthenticated,
  autoPrompt = false,
  onGoogleBusyChange,
  telegramChoice,
}: {
  onAuthenticated?: (result: SocialAuthResult) => void;
  autoPrompt?: boolean;
  onGoogleBusyChange?: ((busy: boolean) => void) | undefined;
  telegramChoice?: { label: string; onPress: () => void; busy: boolean; disabled: boolean } | undefined;
}) {
  const showError = useAuthError();
  const { language } = useTranslation();
  const [busy, setBusy] = useState<"google" | "telegram" | null>(null);
  const googleInFlightRef = useRef(false);
  const [telegramFlow, setTelegramFlow] = useState<{
    flowId: string;
    pollToken: string;
  } | null>(null);
  const completeAuth = useSignInCompletion(onAuthenticated);

  useEffect(() => {
    if (!telegramFlow) return;
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const result = await authApi.telegramStatus(telegramFlow);
        if (result.status !== "pending") {
          active = false;
          setTelegramFlow(null);
          setBusy(null);
          completeAuth(result);
        }
      } catch (error) {
        active = false;
        setTelegramFlow(null);
        setBusy(null);
        showError(error);
      } finally {
        inFlight = false;
      }
    };
    void poll();
    const interval = setInterval(() => void poll(), 2_500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [completeAuth, telegramFlow, showError]);

  const google = async (credential: string) => {
    if (googleInFlightRef.current) return;
    googleInFlightRef.current = true;
    setBusy("google");
    onGoogleBusyChange?.(true);
    try {
      completeAuth(await authApi.google(credential));
    } catch (error) {
      showError(error, () => void google(credential));
    } finally {
      setBusy(null);
      onGoogleBusyChange?.(false);
      googleInFlightRef.current = false;
    }
  };

  const telegram = async () => {
    setBusy("telegram");
    try {
      const flow = await authApi.telegramStart();
      setTelegramFlow({ flowId: flow.flowId, pollToken: flow.pollToken });
      if (Platform.OS === "web") window.location.assign(flow.botUrl);
      else await Linking.openURL(flow.botUrl);
    } catch (error) {
      setBusy(null);
      showError(error, () => void telegram());
    }
  };

  return (
    <View style={styles.list}>
      {Platform.OS === 'web' && process.env.EXPO_PUBLIC_SITES_MODE === '1' && <ProviderButton label="Continue with ChatGPT" icon={<AppText>✺</AppText>} onPress={() => {void (async()=>{const form=document.createElement('form');form.method='POST';form.action='/__sites/start';form.target='_top';const field=document.createElement('input');field.type='hidden';field.name='context';field.value=JSON.stringify({deviceId:await getDeviceId(),language,referralCode:await registrationReferralCode()});form.append(field);document.body.append(form);form.submit();})();}} />}

      {process.env.EXPO_PUBLIC_SITES_MODE !== "1" && <>
      <GoogleSignInButton
        autoPrompt={autoPrompt}
        onCredential={(credential: string) => void google(credential)}
        disabled={busy !== null || telegramChoice?.busy || telegramChoice?.disabled}
      />
      {telegramChoice ? <ProviderButton
        label={telegramChoice.label}
        icon={<TelegramBrandIcon />}
        onPress={telegramChoice.onPress}
        busy={telegramChoice.busy}
        disabled={busy !== null || telegramChoice.busy || telegramChoice.disabled}
        testID="mini-app-current-telegram"
      /> : <ProviderButton
        label={authEntryCopy[language].telegram}
        icon={<TelegramBrandIcon />}
        onPress={() => void telegram()}
        busy={busy === "telegram"}
        disabled={busy !== null && busy !== "telegram"}
      />}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  error: { textAlign: "center", paddingHorizontal: 8 },
  pressable: { minHeight: 54, borderRadius: 999 },
  button: {
    minHeight: 54,
    borderRadius: 999,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  providerIcon: { width: 34, alignItems: "center" },
  brandDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { flex: 1 },
  disabled: { opacity: 0.58 },
  pressed: { opacity: 0.76, transform: [{ scale: 0.985 }] },
});
