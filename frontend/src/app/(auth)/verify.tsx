import { useUiCopy } from "@/components/localized-native";

import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState, useRef } from "react";
import { Pressable, StyleSheet } from "react-native";

import { AuthScaffold } from "@/components/auth-scaffold";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { PinInput } from "@/components/pin-input";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useSignInCompletion } from "@/hooks/use-sign-in-completion";
import { ApiError, authApi } from "@/lib/api";
import { useAppStore } from "@/store/app-store";

export default function VerifyScreen() {
  const { copyContent } = useUiCopy();
  const params = useLocalSearchParams<{ email?: string; next?: string; cooldown?: string; sends?: string; chooseAccount?: string }>();
  const email = params.email ?? "";
  const { t, language } = useTranslation();
  const theme = useAppTheme();
  const router = useRouter();
  const registrationToken = useAppStore(
    (state) => state.pendingRegistrationToken,
  );
  const setPendingRegistrationToken = useAppStore(
    (state) => state.setPendingRegistrationToken,
  );
  const completeSignIn = useSignInCompletion();
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(() => Math.max(0, Number(params.cooldown ?? 60) || 0));
  const [sendsRemaining, setSendsRemaining] = useState(() => Math.max(0, Number(params.sends ?? 2) || 0));

  const locked = useRef(false);
  const [deadline, setDeadline] = useState(() => Date.now() + cooldown * 1000);
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCooldown(left);
      if (!left) clearInterval(timer);
    };
    const timer = setInterval(tick, 500);
    tick();
    return () => clearInterval(timer);
  }, [deadline]);

  const verify = useMutation({
    mutationFn: (code: string) => {
      if (!registrationToken) throw new Error(t("auth.invalid"));
      return authApi.verifyEmailCode({
        email,
        code,
        flowToken: registrationToken,
      });
    },
    onSuccess: (result) => {
      setPendingRegistrationToken(null);
      return completeSignIn(result);
    },
    onError: error => {
      locked.current = false;
      if (error instanceof ApiError && error.code === "invalid_otp") setCode("");
    },
  });

  const resend = useMutation({
    mutationFn: () => authApi.resendCode(email),
    onSettled: () => { locked.current = false; },
    onError: error => {
      if (!(error instanceof ApiError)) return;
      if (error.code === "otp_daily_limit") setSendsRemaining(0);
      const seconds = Number((error.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds);
      if (seconds > 0 && Number.isFinite(seconds)) setDeadline(Date.now() + seconds * 1000);
    },
    onSuccess: (result) => {
      setCode("");
      verify.reset();
      setDeadline(Date.now() + (result.verification?.resendAvailableInSeconds ?? 60) * 1000);
      setSendsRemaining(result.verification?.sendsRemaining ?? Math.max(0, sendsRemaining - 1));
    },
  });
  const verifyErrorCode = verify.error instanceof ApiError ? verify.error.code : undefined;
  const shouldRestart = !registrationToken || verifyErrorCode === "invalid_email_flow";

  const submit = (value: string) => {
    if (locked.current || shouldRestart || value.length !== 6) return;
    locked.current = true;
    verify.mutate(value);
  };
  const errorCode = verifyErrorCode ?? (resend.error instanceof ApiError ? resend.error.code : undefined);
  const codeMessage = errorCode === "otp_expired" || errorCode === "otp_attempts_exceeded"
    ? {ru:"Этот код больше не действует. Запросите новый.",en:"This code is no longer valid. Request another one.",uz:"Kod endi amal qilmaydi. Yangisini so‘rang."}[language]
    : undefined;
  const busy = verify.isPending || resend.isPending;
  const hint = {
    ru: ["Введите 6 цифр или вставьте код. Нет письма? Проверьте «Спам».", "Лимит писем исчерпан", "Повторить через", "Осталось", "Код неверный. Попробуйте ещё раз."],
    uz: ["6 raqamni kiriting yoki kodni joylang. Xat kelmadimi? Spamni tekshiring.", "Xatlar limiti tugadi", "Qayta yuborish", "Qoldi", "Kod noto‘g‘ri. Qayta urinib ko‘ring."],
    en: ["Type or paste the 6 digits. No email? Check your spam folder.", "Email limit reached", "Resend in", "Remaining", "Incorrect code. Try again."],
  }[language];
  return (
    <AuthScaffold
      title={t("auth.verifyTitle")}
      subtitle={email.startsWith("@") ? ({ru: "Код отправлен на почту, привязанную к этому аккаунту.", uz: "Kod ushbu hisobga bog‘langan emailga yuborildi.", en: "The code was sent to the email linked to this account."})[language] : `${t("auth.verifyBody")} ${email}`}
      headerAction={
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
        >
          <Ionicons name="chevron-back" size={24} color={String(theme.primary)} />
        </Pressable>
      }
    >
      <PinInput
        value={code}
        autoFocus
        editable={!busy && !shouldRestart}
        onChangeValue={value => {
          if (locked.current) return;
          setCode(value);
          verify.reset();
          submit(value);
        }}
        length={6}
      />
      <AppText muted variant="caption" style={{textAlign:"center"}}>{hint[0]}</AppText>
      {verify.error ? (
        <AppText
          variant="caption"
          color={String(theme.danger)}
          style={{ textAlign: "center" }}
        >
          {verifyErrorCode === "invalid_otp" ? hint[4] : codeMessage ?? copyContent(verify.error.message || t("auth.invalid"))}
        </AppText>
      ) : null}
      {shouldRestart ? <AppButton onPress={() => router.replace({ pathname: "/login", params: {
        email, ...(params.next ? { next: params.next } : {}),
        ...(params.chooseAccount === "1" ? { chooseAccount: "1" } : {}),
      } })}>
        {({ ru: "Запросить новый код", uz: "Yangi kod so‘rash", en: "Request a new code" })[language]}
      </AppButton> : <AppButton
        onPress={() => submit(code)}
        disabled={busy || code.length !== 6}
        loading={verify.isPending}
        icon="checkmark-circle-outline"
        glow
      >
        {copyContent(t("auth.verify"))}
      </AppButton>}
      <Pressable
        onPress={() => { if (!locked.current) { locked.current = true; resend.mutate(); } }}
        disabled={busy || shouldRestart || cooldown > 0 || sendsRemaining <= 0}
        style={[styles.resend, (cooldown > 0 || sendsRemaining <= 0) && styles.resendDisabled]}
      >
        <AppText variant="label" color={String(theme.primary)}>
          {sendsRemaining <= 0 ? hint[1] : (cooldown > 0
            ? hint[2] + " " + Math.floor(cooldown / 60) + ":" + String(cooldown % 60).padStart(2,"0")
            : t("auth.resend")) + " · " + hint[3] + " " + sendsRemaining}
        </AppText>
      </Pressable>
      {resend.error && !(resend.error instanceof ApiError && ["otp_cooldown", "otp_daily_limit"].includes(resend.error.code ?? "")) ? (
        <AppText variant="caption" color={String(theme.danger)} style={{ textAlign: "center" }}>
          {copyContent(resend.error.message)}
        </AppText>
      ) : null}
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  backButtonPressed: {
    opacity: 0.7,
  },
  resend: {
    alignItems: "center",
    paddingVertical: 3,
  },
  resendDisabled: { opacity: 0.55 },
});
