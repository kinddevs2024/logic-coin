import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { GlassSurface } from "@/components/glass-surface";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { ApiError } from "@/lib/api";
import { accountSecurityApi, type SecurityChallenge } from "@/lib/account-security-api";
import { accountSecurityCopy, type AccountSecurityCopy } from "@/lib/account-security-copy";
import { securityRetrySeconds, validNewPassword, validSecurityEmail } from "@/lib/account-security-validation";
import { useAppStore } from "@/store/app-store";

type LocalChallenge = { challengeId: string; expiresAt: number };
type Mode = "password" | "email" | null;
type EmailStep = "entry" | "current" | "new";

function errorCopy(error: unknown, copy: AccountSecurityCopy): string {
  if (!(error instanceof ApiError)) return copy.genericError;
  switch (error.code) {
    case "invalid_current_password": return copy.invalidCurrent;
    case "invalid_otp": return copy.invalidCode;
    case "otp_expired": return copy.expired;
    case "otp_attempts_exceeded": return copy.attemptsExceeded;
    case "otp_cooldown":
    case "rate_limit_exceeded": return copy.wait;
    case "email_already_registered": return copy.emailTaken;
    case "email_unchanged": return copy.emailSame;
    case "invalid_account_email": return copy.invalidEmail;
    case "email_change_unavailable": return copy.emailUnavailable;
    case "security_state_changed": return copy.changed;
    case "verification_unavailable": return error.message || copy.unavailable;
    default: return copy.genericError;
  }
}

function SecurityField({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  const theme = useAppTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        {...input}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={theme.textMuted}
        selectionColor={theme.primary}
        style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceMuted, borderColor: theme.border }, input.editable === false && styles.disabled]}
      />
      {hint ? <AppText variant="caption" muted>{hint}</AppText> : null}
    </View>
  );
}

/** All credentials and verification proofs live only in this mounted form. */
export function AccountSecuritySettings() {
  const authMode = useAppStore(state => state.authMode);
  const token = useAppStore(state => state.accessToken);
  const userId = useAppStore(state => state.user.id);
  if (authMode !== "authenticated" || !token || !userId) return null;
  return <SecuritySettingsContent key={userId} userId={userId} token={token} />;
}

function SecuritySettingsContent({ userId, token }: { userId: string; token: string }) {
  const theme = useAppTheme();
  const { language } = useTranslation();
  const copy = accountSecurityCopy[language];
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["account-security", userId],
    queryFn: () => accountSecurityApi.get(token),
    staleTime: 30_000,
    retry: false,
  });
  const { refetch } = query;
  const [mode, setMode] = useState<Mode>(null);
  const [emailStep, setEmailStep] = useState<EmailStep>("entry");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<LocalChallenge | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const sequence = useRef(0);
  const busyRef = useRef(false);
  const alive = useRef(true);

  const resetForm = useCallback(() => {
    sequence.current += 1;
    busyRef.current = false;
    setBusy(false);
    setMode(null);
    setEmailStep("entry");
    setCurrentPassword("");
    setNewPassword("");
    setRepeatPassword("");
    setShowPasswords(false);
    setNewEmail("");
    setPendingEmail("");
    setCode("");
    setChallenge(null);
    setError("");
    setSuccess("");
  }, []);

  useFocusEffect(useCallback(() => {
    alive.current = true;
    void refetch();
    return () => {
      alive.current = false;
      resetForm();
    };
  }, [refetch, resetForm]));

  useEffect(() => {
    if ((challenge?.expiresAt ?? 0) <= Date.now() && cooldownUntil <= Date.now()) return;
    const timer = setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      if ((challenge?.expiresAt ?? 0) <= tick && cooldownUntil <= tick) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [challenge, cooldownUntil]);

  const cooldown = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const expires = challenge ? Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000)) : 0;
  const state = query.data;
  const sameAccount = () => {
    const store = useAppStore.getState();
    return store.authMode === "authenticated" && store.user.id === userId;
  };
  const receiveChallenge = (result: SecurityChallenge) => {
    setChallenge({ challengeId: result.challengeId, expiresAt: Date.now() + result.expiresInSeconds * 1000 });
    setNow(Date.now());
    setCode("");
  };
  const complete = (message: string) => {
    resetForm();
    setSuccess(message);
    void queryClient.invalidateQueries({ queryKey: ["account-security", userId] });
  };

  async function run<T>(request: () => Promise<T>, apply: (result: T) => void) {
    if (busyRef.current) return;
    busyRef.current = true;
    const operation = ++sequence.current;
    setBusy(true);
    setError("");
    setSuccess("");
    const current = () => alive.current && sequence.current === operation && sameAccount();
    try {
      const result = await request();
      if (current()) apply(result);
    } catch (failure) {
      if (!current()) return;
      setError(errorCopy(failure, copy));
      if (failure instanceof ApiError) {
        const retry = securityRetrySeconds(failure);
        if (retry > 0) {
          setCooldownUntil(Date.now() + retry * 1000);
          setNow(Date.now());
        }
        if (["otp_expired", "otp_attempts_exceeded"].includes(failure.code ?? "")) {
          setChallenge(previous => previous && { ...previous, expiresAt: 0 });
          setCode("");
        }
        if (["security_state_changed", "email_change_unavailable"].includes(failure.code ?? "")) {
          void queryClient.invalidateQueries({ queryKey: ["account-security", userId] });
        }
      }
    } finally {
      if (sequence.current === operation) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }

  const openForm = (next: Exclude<Mode, null>) => {
    resetForm();
    setMode(next);
  };
  const sendPasswordCode = () => void run(() => accountSecurityApi.passwordCode(token), receiveChallenge);
  const savePassword = () => {
    if (!state) return;
    if (state.hasPassword && !currentPassword) { setError(copy.currentRequired); return; }
    if (!validNewPassword(newPassword)) { setError(copy.passwordInvalid); return; }
    if (newPassword !== repeatPassword) { setError(copy.mismatch); return; }
    if (!state.hasPassword && (!challenge || expires === 0 || !/^\d{6}$/.test(code))) {
      setError(expires === 0 && challenge ? copy.expired : copy.codeHint);
      return;
    }
    void run(() => accountSecurityApi.password(state.hasPassword
      ? { currentPassword, newPassword }
      : { newPassword, challengeId: challenge!.challengeId, code }, token), () => complete(copy.passwordDone));
  };
  const startEmail = (address = newEmail.trim()) => {
    if (!validSecurityEmail(address)) { setError(copy.invalidEmail); return; }
    if (address.toLowerCase() === state?.email?.toLowerCase()) { setError(copy.emailSame); return; }
    void run(() => accountSecurityApi.startEmail(address, token), result => {
      receiveChallenge(result);
      setPendingEmail(address);
      setEmailStep("current");
    });
  };
  const verifyEmail = () => {
    if (!challenge || expires === 0) { setError(copy.expired); return; }
    if (!/^\d{6}$/.test(code)) { setError(copy.codeHint); return; }
    const input = { challengeId: challenge.challengeId, code };
    if (emailStep === "current") {
      void run(() => accountSecurityApi.verifyCurrentEmail(input, token), result => {
        receiveChallenge(result);
        setEmailStep("new");
      });
    } else {
      void run(async () => {
        const result = await accountSecurityApi.completeEmail(input, token);
        // Keep profile accurate even if the user navigated away while this request completed.
        if (sameAccount()) {
          useAppStore.getState().updateUser({ email: result.email, emailVerified: true });
          void queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
        }
        return result;
      }, () => complete(copy.emailDone));
    }
  };

  const codeField = (
    <>
      <SecurityField testID="security-code" label={copy.code} hint={copy.codeHint}
        value={code} onChangeText={value => { setCode(value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
        keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} editable={!busy} />
      {challenge ? <AppText variant="caption" muted>{expires > 0 ? copy.expires(expires) : copy.expired}</AppText> : null}
    </>
  );

  return (
    <GlassSurface testID="settings-security" intensity={54} variant="strong" style={styles.card}>
      <View style={styles.title}>
        <Ionicons name="shield-checkmark-outline" color={String(theme.primary)} size={23} />
        <AppText variant="heading" style={styles.flexText}>{copy.title}</AppText>
      </View>
      {query.isPending ? <AppText muted>{copy.loading}</AppText> : !state ? (
        <View style={styles.form}>
          <AppText color={String(theme.danger)} accessibilityRole="alert">{copy.loadError}</AppText>
          <AppButton compact variant="secondary" onPress={() => void query.refetch()} loading={query.isFetching}>{copy.retry}</AppButton>
        </View>
      ) : (
        <>
          {!mode ? (
            <View style={styles.form}>
              <View style={styles.summary}>
                <View style={styles.summaryCopy}>
                  <AppText variant="label">{copy.password}</AppText>
                  <AppText variant="caption" muted>{state.hasPassword ? copy.passwordSet : copy.passwordNotSet}</AppText>
                </View>
                <AppButton compact variant="secondary" onPress={() => openForm("password")}>
                  {state.hasPassword ? copy.changePassword : copy.setPassword}
                </AppButton>
              </View>
              {state.canChangeEmail && state.email ? (
                <View style={[styles.summary, styles.emailSummary, { borderTopColor: theme.border }]}>
                  <View style={styles.summaryCopy}>
                    <AppText variant="label">{copy.email}</AppText>
                    <AppText variant="caption" muted selectable>{state.email}</AppText>
                  </View>
                  <AppButton compact variant="secondary" onPress={() => openForm("email")}>{copy.changeEmail}</AppButton>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.form}>
              <AppText variant="label">{mode === "password" ? (state.hasPassword ? copy.changePassword : copy.setPassword) : copy.changeEmail}</AppText>
              {mode === "password" ? (
                <>
                  {!state.hasPassword && !state.passwordCodeChannel ? <AppText muted>{copy.unavailable}</AppText> : (
                    <>
                      {state.hasPassword ? (
                        <SecurityField testID="security-current-password" label={copy.currentPassword} value={currentPassword}
                          onChangeText={setCurrentPassword} secureTextEntry={!showPasswords} autoComplete="current-password"
                          textContentType="password" maxLength={72} editable={!busy} />
                      ) : (
                        <>
                          {challenge ? <AppText muted>{state.passwordCodeChannel === "telegram" ? copy.codeToTelegram : copy.codeToEmail(state.email ?? "")}</AppText> : null}
                          <AppButton compact variant="secondary" onPress={sendPasswordCode} loading={busy}
                            disabled={cooldown > 0}>{cooldown > 0 ? copy.cooldown(cooldown) : challenge ? copy.resendCode : copy.sendCode}</AppButton>
                          {challenge ? codeField : null}
                        </>
                      )}
                      <SecurityField testID="security-new-password" label={copy.newPassword} hint={copy.passwordHint} value={newPassword}
                        onChangeText={setNewPassword} secureTextEntry={!showPasswords} autoComplete="new-password"
                        textContentType="newPassword" maxLength={72} editable={!busy} />
                      <SecurityField testID="security-confirm-password" label={copy.repeatPassword} value={repeatPassword}
                        onChangeText={setRepeatPassword} secureTextEntry={!showPasswords} autoComplete="new-password"
                        textContentType="newPassword" maxLength={72} editable={!busy} />
                      <AppButton compact variant="ghost" icon={showPasswords ? "eye-off-outline" : "eye-outline"}
                        disabled={busy} onPress={() => setShowPasswords(value => !value)}>{showPasswords ? copy.hidePassword : copy.showPassword}</AppButton>
                      <AppButton onPress={savePassword} loading={busy}
                        disabled={cooldown > 0 || (!state.hasPassword && (!challenge || expires === 0))}>{cooldown > 0 ? copy.cooldown(cooldown) : copy.savePassword}</AppButton>
                    </>
                  )}
                </>
              ) : emailStep === "entry" ? (
                <>
                  <AppText muted>{copy.emailHint}</AppText>
                  <SecurityField testID="security-new-email" label={copy.newEmail} value={newEmail} onChangeText={setNewEmail}
                    keyboardType="email-address" autoComplete="email" textContentType="emailAddress" maxLength={254} editable={!busy} />
                  <AppButton onPress={() => startEmail()} loading={busy} disabled={cooldown > 0}>
                    {cooldown > 0 ? copy.cooldown(cooldown) : copy.sendCode}
                  </AppButton>
                </>
              ) : (
                <>
                  <AppText variant="caption" color={String(theme.primary)}>{emailStep === "current" ? copy.currentEmailStep : copy.newEmailStep}</AppText>
                  <AppText muted>{copy.codeToEmail(emailStep === "current" ? state.email! : pendingEmail)}</AppText>
                  {codeField}
                  <AppButton onPress={verifyEmail} loading={busy} disabled={expires === 0 || cooldown > 0}>
                    {cooldown > 0 ? copy.cooldown(cooldown) : emailStep === "current" ? copy.confirmCurrent : copy.confirmNew}
                  </AppButton>
                  <AppButton compact variant="secondary" onPress={() => startEmail(pendingEmail)} disabled={busy || cooldown > 0}>
                    {cooldown > 0 ? copy.cooldown(cooldown) : emailStep === "current" ? copy.resendCode : copy.restartEmail}
                  </AppButton>
                </>
              )}
              {error ? <AppText testID="security-error" color={String(theme.danger)} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</AppText> : null}
              <AppButton compact variant="ghost" disabled={busy} onPress={resetForm}>{copy.cancel}</AppButton>
            </View>
          )}
          {success ? <AppText testID="security-success" color={String(theme.success)} accessibilityLiveRegion="polite">{success}</AppText> : null}
        </>
      )}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, borderRadius: 26, gap: 18, marginBottom: 18 },
  title: { flexDirection: "row", alignItems: "center", gap: 10 },
  flexText: { flex: 1, minWidth: 0 },
  form: { gap: 14, width: "100%", maxWidth: 620 },
  summary: { gap: 12, alignItems: "stretch" },
  summaryCopy: { gap: 3, minWidth: 0 },
  emailSummary: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16 },
  field: { gap: 7 },
  input: { width: "100%", minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  disabled: { opacity: 0.6 },
});
