import { useUiCopy } from "@/components/localized-native";

import { useMutation } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@/components/auth-icon";

import { useAuthError } from "@/components/auth-error-dialog";
import { isConnectionError } from "@/lib/auth-error";
import { AuthScaffold } from "@/components/auth-scaffold";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { LoginEmailEntry } from "@/components/login-email-entry";
import { StyledInput } from "@/components/styled-input";
import { signInIdentifier } from "@/lib/sign-in-identifier";
import { SocialButtons } from "@/components/social-buttons";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { ApiError, authApi } from "@/lib/api";
import { useAppStore } from "@/store/app-store";
import { useSignInCompletion } from "@/hooks/use-sign-in-completion";
import { authEntryCopy } from "@/constants/auth-entry-copy";
import { completeGoogleBrowserSignIn } from "@/lib/google-browser-sign-in";
import { isTelegramMiniApp } from "@/lib/telegram-context";

type TelegramWindow = Window & {
  Telegram?: { WebApp?: { initData?: string; ready?: () => void; expand?: () => void } };
};

const chooseAccountCopy = {
  ru: {
    title: "Вход в аккаунт",
    help: "Войдите в другой аккаунт Logic Coin по почте или через Google. Можно также продолжить с текущим Telegram.",
    telegram: "Продолжить с текущим Telegram",
  },
  uz: {
    title: "Hisobga kirish",
    help: "Boshqa Logic Coin hisobiga email yoki Google orqali kiring. Hozirgi Telegram hisobingiz bilan ham davom etishingiz mumkin.",
    telegram: "Hozirgi Telegram hisobim bilan davom etish",
  },
  en: {
    title: "Sign in to your account",
    help: "Sign in to another Logic Coin account with email or Google. You can also continue with your current Telegram account.",
    telegram: "Continue with current Telegram",
  },
};

export default function LoginScreen() {
  const { copyText, copyContent } = useUiCopy();
  const showError = useAuthError();
  const { t, language } = useTranslation();
  const c = authEntryCopy[language];
  const theme = useAppTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ telegram_token?: string; google_browser_token?: string; next?: string; email?: string; ref?: string; chooseAccount?: string }>();
  const telegramWebApp = Platform.OS === "web" && typeof window !== "undefined"
    ? (window as TelegramWindow).Telegram?.WebApp
    : undefined;
  const choosingAccount = Platform.OS === "web" && params.chooseAccount === "1" && isTelegramMiniApp() && !params.telegram_token;
  const chooser = chooseAccountCopy[language];
  const hydrated = useAppStore((state) => state.hydrated);
  const authMode = useAppStore((state) => state.authMode);
  const accessToken = useAppStore((state) => state.accessToken);
  const user = useAppStore((state) => state.user);
  const postAuthLanguageUserId = useAppStore((state) => state.postAuthLanguageUserId);
  const setPendingRegistrationToken = useAppStore(
    (state) => state.setPendingRegistrationToken,
  );
  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"email" | "password">("email");
  const [googleChoicePending, setGoogleChoicePending] = useState(false);
  const telegramStarted = useRef(false);
  const lastGoogleBrowserToken = useRef("");
  const emailVerification = useRef<{ email: string; flowToken: string } | null>(null);
  const redirectedAuthenticatedUser = useRef(false);

  useEffect(() => {
    if (
      !hydrated ||
      Boolean(params.telegram_token) ||
      authMode !== "authenticated" ||
      !accessToken ||
      redirectedAuthenticatedUser.current
    ) {
      return;
    }
    redirectedAuthenticatedUser.current = true;
    const next = params.next;
    const destination = user.role === "owner" ? Platform.OS === "web" ? "/admin" : "/owner" : user.role === "admin"
      ? Platform.OS === "web" ? "/admin" : "/(tabs)"
      : !user.countryCode
        ? postAuthLanguageUserId === user.id ? "/country" : "/language"
        : next && next.startsWith("/") && next !== "/login" ? next : "/(tabs)";
    router.replace(destination as never);
  }, [accessToken, authMode, hydrated, params.next, params.telegram_token, postAuthLanguageUserId, router, user]);

  const complete = useSignInCompletion();
  const googleBrowser = useMutation({
    mutationFn: completeGoogleBrowserSignIn,
    onSuccess: complete,
    onError: (error) => {
      router.setParams({ google_browser_token: "" });
      showError(error);
    },
  });
  const callbackToken = params.google_browser_token;
  useEffect(() => {
    if (!hydrated || Platform.OS === "web" || !callbackToken || callbackToken === lastGoogleBrowserToken.current) return;
    lastGoogleBrowserToken.current = callbackToken;
    googleBrowser.mutate(callbackToken);
  }, [callbackToken, googleBrowser, hydrated]);

  const emailFlow = useMutation({
    mutationFn: () => {
      const identifier = signInIdentifier(email);
      if (!identifier) throw new Error(t("auth.invalid"));
      const previous = emailVerification.current;
      return authApi.startEmail(identifier, previous?.email === identifier.toLowerCase() ? previous.flowToken : undefined);
    },
    onError: (error) => { if (isConnectionError(error)) showError(error, () => emailFlow.mutate()); },
    onSuccess: (result) => {
      setEmail(result.email);
      if (result.mode === "password") {
        setStep("password");
        return;
      }
      emailVerification.current = { email: result.email.toLowerCase(), flowToken: result.flowToken };
      setPendingRegistrationToken(result.flowToken);
      router.push({
        pathname: "/verify",
        params: {
          email: result.email,
          cooldown: String(result.verification?.resendAvailableInSeconds ?? 60),
          sends: String(result.verification?.sendsRemaining ?? 2),
          ...(params.next ? { next: params.next } : {}),
          ...(choosingAccount ? { chooseAccount: "1" } : {}),
        },
      });
    },
  });

  const passwordFlow = useMutation({
    mutationFn: () => authApi.login({ email: email.trim(), password }),
    onError: (error) => { if (isConnectionError(error)) showError(error, () => passwordFlow.mutate()); },
    onSuccess: complete,
  });

  const telegramFlow = useMutation({
    mutationFn: async (input: { resumeToken?: string; initData?: string }) => {
      if (input.resumeToken) return authApi.telegramComplete(input.resumeToken);
      if (input.initData) return authApi.telegramMiniApp(input.initData);
      throw new Error(t("auth.invalid"));
    },
    onSuccess: complete,
  });

  useEffect(() => {
    if (!hydrated || telegramStarted.current) return;
    const resumeToken = params.telegram_token;
    const initData = choosingAccount ? undefined : telegramWebApp?.initData;
    if (!resumeToken && !initData) return;
    telegramStarted.current = true;
    telegramWebApp?.ready?.();
    telegramWebApp?.expand?.();
    telegramFlow.mutate({
      ...(resumeToken ? { resumeToken } : {}),
      ...(!resumeToken && initData ? { initData } : {}),
    });
  }, [choosingAccount, hydrated, params.telegram_token, telegramFlow, telegramWebApp]);

  const error = emailFlow.error ?? passwordFlow.error ?? telegramFlow.error;
  const valid = signInIdentifier(email) !== null;
  const submitPassword = () => {
    if (password.length >= 8 && !passwordFlow.isPending) passwordFlow.mutate();
  };
  const errorMessage = error instanceof ApiError && error.code === "telegram_login_required"
    ? ({ru: "Подтвердите вход кнопкой «Продолжить с Telegram».", uz: "Kirishni «Telegram orqali davom etish» tugmasi bilan tasdiqlang.", en: "Confirm sign-in using Continue with Telegram."})[language]
    : error instanceof ApiError && error.code === "invalid_credentials"
    ? t("auth.invalidCredentials")
    : error instanceof Error
      ? error.message
      : t("auth.invalid");

  if (!hydrated || googleBrowser.isPending || (authMode === "authenticated" && accessToken && !params.telegram_token)) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator color={String(theme.primary)} />
      </View>
    );
  }

  return (
    <AuthScaffold
      compact
      title={step === "password" ? t("auth.passwordTitle") : choosingAccount ? chooser.title : undefined}
      subtitle={step === "password" ? email.trim() : undefined}
      headerAction={step === "password" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copyText(t("common.back"))}
          onPress={() => { setStep("email"); setPassword(""); passwordFlow.reset(); }}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color={String(theme.primary)} />
        </Pressable>
      ) : undefined}
    >
      {step === "email" ? <>
        {choosingAccount ? <AppText muted style={styles.error}>{chooser.help}</AppText> : null}
        <SocialButtons
          onAuthenticated={complete}
          autoPrompt={!choosingAccount && !callbackToken && !params.telegram_token && !telegramFlow.isPending && !telegramWebApp?.initData}
          onGoogleBusyChange={choosingAccount ? setGoogleChoicePending : undefined}
          telegramChoice={choosingAccount && telegramWebApp?.initData ? {
            label: chooser.telegram,
            busy: telegramFlow.isPending,
            disabled: emailFlow.isPending,
            onPress: () => {
              if (telegramWebApp.initData) telegramFlow.mutate({ initData: telegramWebApp.initData });
            },
          } : undefined}
        />
        <View style={styles.divider}><View style={[styles.dividerLine, { backgroundColor: theme.border }]} /><AppText variant="caption" muted>{c.emailOption}</AppText><View style={[styles.dividerLine, { backgroundColor: theme.border }]} /></View>
      </> : null}
      <View style={styles.form}>
        {step === "email" ? (
          <>
            <LoginEmailEntry
              value={email}
              onChange={(value) => { setEmail(value); emailFlow.reset(); }}
              onSubmit={() => emailFlow.mutate()}
              valid={valid}
              busy={emailFlow.isPending || telegramFlow.isPending || (choosingAccount && googleChoicePending)}
            />
          </>
        ) : (
          <>
            <StyledInput
              accessibilityLabel={t("auth.password")}
              placeholder={t("auth.password")}
              animatePlaceholder
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              autoComplete="current-password"
              autoFocus
              onSubmitEditing={submitPassword}
              secureTextEntry
            />
            <AppButton
              onPress={submitPassword}
              loading={passwordFlow.isPending}
              disabled={password.length < 8}
              icon="log-in-outline"
            >
              {copyContent(t("auth.login"))}
            </AppButton>
          </>
        )}
      </View>
      {error && !isConnectionError(error) ? (
        <AppText
          variant="caption"
          color={String(theme.danger)}
          style={styles.error}
        >
          {copyContent(errorMessage)}
        </AppText>
      ) : null}
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  divider: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 7 },
  dividerLine: { flex: 1, height: 1 },
  loadingScreen: { flex: 1, alignItems: "center", justifyContent: "center" },
  form: { gap: 10 },
  backButton: { padding: 8, marginLeft: -8 },
  error: { textAlign: "center", paddingHorizontal: 8 },
});
