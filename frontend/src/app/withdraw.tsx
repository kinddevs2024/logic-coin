import { CardScanner } from "@/components/card-scanner";
import { cardScannerCopy } from "@/lib/card-scanner-copy";
import { useUiCopy , Alert } from "@/components/localized-native";
import { useAppStore as localeStore , useAppStore } from "@/store/app-store";

import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { randomUUID } from "expo-crypto";
import { useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Modal, TextInput, Pressable, StyleSheet, View } from "react-native";


import { AppFrame } from "@/components/app-frame";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { FormField } from "@/components/form-field";
import { GlassSurface } from "@/components/glass-surface";
import { PaymentCard } from "@/components/payment-card";
import { ProgressBar } from "@/components/progress-bar";
import { ScreenHeader } from "@/components/screen-header";
import { radii } from "@/constants/theme";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { ApiError, withdrawalsApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { detectCardBrand, digitsOnly, formatCardNumber, isValidCardNumber, isValidExpiration, payoutCardDetails } from "@/lib/payment-card";

import type { Withdrawal } from "@/types";

const MINIMUM = 500;
const payoutCopy = {
  ru: { sent: "Заявка отправлена на проверку.", networks: "Поддерживаемые системы: UZCARD, HUMO, Visa, Mastercard и UnionPay." },
  uz: { sent: "Ariza tekshiruvga yuborildi.", networks: "Qo‘llab-quvvatlanadigan tizimlar: UZCARD, HUMO, Visa, Mastercard va UnionPay." },
  en: { sent: "Your request was submitted for review.", networks: "Supported networks: UZCARD, HUMO, Visa, Mastercard and UnionPay." },
};

function statusLabel(status: string) {
  if (status === "pending_review" || status === "sandbox_pending") return "На проверке";
  if (status === "approved") return "Одобрено";
  if (status === "paid" || status === "sandbox_completed") return "Выплачено";
  if (status === "rejected") return "Отклонено";
  return status.replaceAll("_", " ");
}

function CheckRow({ checked, label, onPress, detail }: { checked: boolean; label: string; onPress: () => void; detail?: string }) {
  const { copyContent } = useUiCopy();
  const theme = useAppTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onPress} style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}>
      <Ionicons name={checked ? "checkbox" : "square-outline"} size={23} color={String(checked ? theme.primary : theme.textMuted)} />
      <View style={styles.checkCopy}><AppText variant="label">{copyContent(label)}</AppText>{detail ? <AppText variant="caption" muted>{copyContent(detail)}</AppText> : null}</View>
    </Pressable>
  );
}

export default function WithdrawScreen() {
  const { copyText, copyContent } = useUiCopy();
  const router = useRouter();
  const theme = useAppTheme();
  const { t, language } = useTranslation();
  const [scanOpen, setScanOpen] = useState(false);
  const [cardInfoOpen, setCardInfoOpen] = useState(false);
  const queryClient = useQueryClient();
  const localBalance = useAppStore((state) => state.balanceUnits);
  const setBalance = useAppStore((state) => state.setBalance);
  const authMode = useAppStore((state) => state.authMode);
  const accountId = useAppStore((state) => state.user.id);
  const accessToken = useAppStore((state) => state.accessToken);
  const rememberedCard = useAppStore((state) => state.rememberedWithdrawalCard);
  const setRememberedCard = useAppStore((state) => state.setRememberedWithdrawalCard);
  const authenticated = authMode === "authenticated" && Boolean(accessToken);
  const overviewQuery = useQuery({ queryKey: ["withdrawals", accessToken], queryFn: () => withdrawalsApi.overview(accessToken!), enabled: authenticated, staleTime: 15_000 });
  const overview = overviewQuery.data;
  const balance = authenticated ? (overview?.wallet.availableCents ?? localBalance) : localBalance;
  const minimum = authenticated ? (overview?.minimumCents ?? MINIMUM) : MINIMUM;
  const eligible = authenticated ? (overview?.eligible ?? balance >= minimum) : balance >= minimum;
  const missing = Math.max(0, minimum - balance);
  const [guestWithdrawals, setGuestWithdrawals] = useState<Withdrawal[]>([]);
  const [cardRequest,setCardRequest]=useState<Withdrawal|null>(null);
  const [payoutNumber,setPayoutNumber]=useState("");
  const [cardBusy,setCardBusy]=useState(false);
  const [amount, setAmount] = useState(eligible ? (minimum / 100).toFixed(2) : "");
  const [cardNumber, setCardNumber] = useState("");
  const [holderName, setHolderName] = useState(rememberedCard?.holderName ?? "");
  const [expiration, setExpiration] = useState(rememberedCard?.expiration ?? "");
  // A null choice follows asynchronously hydrated storage until the user acts.
  const [savedCardChoice, setUseSavedCard] = useState<boolean | null>(null);
  const useSavedCard = savedCardChoice ?? Boolean(rememberedCard?.withdrawalId);
  const [rememberCardChoice, setRememberCard] = useState<boolean | null>(null);
  const rememberCard = rememberCardChoice ?? Boolean(rememberedCard);
  const [agreementAccepted, setAgreementAccepted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const recoveryMessage = {
    ru: "Номер сохранённой карты недоступен. Введите полный номер карты и отправьте заявку снова.",
    uz: "Saqlangan karta raqami mavjud emas. Karta raqamini to‘liq kiriting va arizani qayta yuboring.",
    en: "The saved card number is unavailable. Enter your full card number and submit again.",
  }[language];

  const selectedCard = useMemo(() => {
    if (useSavedCard && rememberedCard?.withdrawalId) return {brand:rememberedCard.brand,last4:rememberedCard.last4,holderName:rememberedCard.holderName,expiration:rememberedCard.expiration,savedWithdrawalId:rememberedCard.withdrawalId};
    const digits = digitsOnly(cardNumber);
    return { number:digits,brand: detectCardBrand(digits), last4: digits.slice(-4), holderName: holderName.trim(), expiration };
  }, [cardNumber, expiration, holderName, rememberedCard, useSavedCard]);
  const validCard = useSavedCard && rememberedCard?.withdrawalId
    ? true
    : detectCardBrand(cardNumber) !== "other" && isValidCardNumber(cardNumber) && (!expiration || isValidExpiration(expiration));

  // Keep an unconfirmed submission in memory. The PAN is never written to storage.
  const pendingWithdrawal = useRef<{ accountId: typeof accountId; amountCents: number; cardIdentity: string; key: string } | null>(null);
  const createWithdrawal = useMutation({
    mutationFn: (input: { amountCents: number; key: string; card: typeof selectedCard; remember: boolean; token: string }) =>
      withdrawalsApi.create({ amountCents: input.amountCents, card: payoutCardDetails(input.card), agreementAccepted: true }, input.token, input.key),
    onSuccess: (result, input) => {
      if (pendingWithdrawal.current?.key === input.key) pendingWithdrawal.current = null;
      setSubmitError("");
      const { card, remember } = input;
      setRememberedCard(remember ? {brand:card.brand,last4:card.last4,holderName:card.holderName,expiration:card.expiration,withdrawalId:result.withdrawal.id} : null);
      setUseSavedCard(remember);
      setCardNumber("");
      setBalance(result.wallet.availableUnits);
      void queryClient.invalidateQueries({ queryKey: ["withdrawals"] });
      void queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      Alert.alert(t("withdraw.title"), payoutCopy[language].sent);
    },
    onError: (error, input) => {
      if (error instanceof ApiError && error.code === "card_number_required" && input.card.savedWithdrawalId) {
        setUseSavedCard(false);
        setCardNumber("");
        setExpiration("");
        setRememberedCard(null);
        setSubmitError(recoveryMessage);
        return;
      }
      setSubmitError(error instanceof Error ? error.message : "Не удалось отправить заявку");
    },
  });

  const submit = () => {
    if (createWithdrawal.isPending) return;
    setSubmitError("");
    const cents = Math.round(Number(amount.trim().replace(",", ".")) * 100);
    const cardIdentity = selectedCard.savedWithdrawalId ?? selectedCard.number ?? "";
    const pending = pendingWithdrawal.current;
    const retryKey = authenticated && pending?.accountId === accountId &&
      pending?.amountCents === cents && pending.cardIdentity === cardIdentity ? pending.key : undefined;
    if (!Number.isSafeInteger(cents) || (!retryKey && (cents < minimum || cents > balance))) {
      Alert.alert(t("withdraw.title"), t("withdraw.minimum"));
      return;
    }
    if (!validCard) { Alert.alert(t("withdraw.title"), "Проверьте номер карты. Срок действия можно не заполнять."); return; }
    if (!agreementAccepted) { Alert.alert(t("withdraw.title"), "Подтвердите согласие с условиями выплаты."); return; }
    if (authenticated && accessToken) {
      const key = retryKey ?? randomUUID();
      pendingWithdrawal.current = { accountId, amountCents: cents, cardIdentity, key };
      createWithdrawal.mutate({ amountCents: cents, key, card: selectedCard, remember: rememberCard, token: accessToken });
      return;
    }
    setRememberedCard(rememberCard ? {brand:selectedCard.brand,last4:selectedCard.last4,holderName:selectedCard.holderName,expiration:selectedCard.expiration} : null);
      setCardNumber("");
    setGuestWithdrawals((items) => [{ id: `guest-${Date.now()}`, amountCents: cents, amountUnits: cents, method: "bank_card", accountLabel: `${selectedCard.brand.toUpperCase()} •••• ${selectedCard.last4}`, cardBrand: payoutCardDetails(selectedCard).brand, cardLast4: selectedCard.last4, status: "pending_review", requestedAt: new Date().toISOString() }, ...items]);
    setBalance(Math.max(0, localBalance - cents));
    Alert.alert(t("withdraw.title"), payoutCopy[language].sent);
  };
  const savePayoutNumber=async()=>{
    if(!cardRequest||!accessToken)return;setCardBusy(true);
    try{await withdrawalsApi.addCard(cardRequest.id,digitsOnly(payoutNumber),accessToken);setCardRequest(null);setPayoutNumber("");await queryClient.invalidateQueries({queryKey:["withdrawals"]});}
    catch(error){Alert.alert(t("withdraw.title"),error instanceof Error?error.message:"Не удалось сохранить карту.");}
    finally{setCardBusy(false);}
  };
  const withdrawals = authenticated ? (overview?.withdrawals ?? []) : guestWithdrawals;

  return (
    <AppFrame>
      <Modal visible={Boolean(cardRequest)} transparent onRequestClose={()=>{if(!cardBusy){setCardRequest(null);setPayoutNumber("");}}}>
        <View style={{flex:1,backgroundColor:"rgba(0,0,0,0.6)",justifyContent:"center",padding:20}}><View style={{backgroundColor:theme.surfaceRaised,borderRadius:24,padding:20,gap:14}}>
          <AppText variant="heading">{copyText("Реквизиты для выплаты")}</AppText><AppText>{copyText("Введите полный номер карты")} · •••• {cardRequest?.cardLast4}</AppText>
          <TextInput accessibilityLabel={copyText("Полный номер карты")} keyboardType="number-pad" value={payoutNumber} maxLength={19} onChangeText={v=>setPayoutNumber(formatCardNumber(v))} style={{borderWidth:1,borderColor:theme.border,borderRadius:14,padding:14,color:theme.text}} editable={!cardBusy}/>
          <AppText variant="caption" muted>{copyText("Номер хранится в зашифрованном виде и доступен только администрации для выплаты.")}</AppText>
          <AppButton loading={cardBusy} disabled={cardBusy||!isValidCardNumber(payoutNumber)} onPress={()=>void savePayoutNumber()}>{copyText("Сохранить реквизиты")}</AppButton>
          <AppButton variant="ghost" disabled={cardBusy} onPress={()=>{setCardRequest(null);setPayoutNumber("");}}>{copyText("Отмена")}</AppButton>
        </View></View>
      </Modal>
      <CardScanner visible={scanOpen} token={accessToken} onClose={() => setScanOpen(false)} onScanned={number => {
        setUseSavedCard(false); setCardNumber(formatCardNumber(number)); setHolderName(""); setExpiration(""); setScanOpen(false);
        AccessibilityInfo.announceForAccessibility(cardScannerCopy[language].check);
      }} />
      <ScreenHeader title={t("withdraw.title")} onBack={() => router.back()} />
      <GlassSurface intensity={84} variant="strong" style={styles.balanceCard}>
        <View style={[styles.walletIcon, { backgroundColor: eligible ? theme.success : theme.primary }]}><Ionicons name="wallet" size={27} color={String(theme.onPrimary)} /></View>
        <AppText variant="caption" muted>{copyContent(t("withdraw.available"))}</AppText>
        <AppText variant="display" color={String(eligible ? theme.success : theme.primary)} style={styles.balanceValue}>{copyContent(formatMoney(balance))}</AppText>
        <View style={[styles.status, { backgroundColor: theme.glassFillStrong, borderColor: theme.glassBorder }]}><Ionicons name={eligible ? "checkmark-circle" : "lock-closed"} size={16} color={String(eligible ? theme.success : theme.primary)} /><AppText variant="caption" color={String(eligible ? theme.success : theme.primary)}>{copyContent(eligible ? t("withdraw.ready") : t("withdraw.minimum"))}</AppText></View>
      </GlassSurface>

      {!eligible ? (
        <GlassSurface intensity={68} style={styles.card}>
          <View style={styles.lockRow}><View style={[styles.lockIcon, { backgroundColor: theme.primarySoft }]}><Ionicons name="trending-up" size={24} color={String(theme.primary)} /></View><View style={styles.flex}><AppText variant="label">{copyContent(t("withdraw.locked"))}</AppText><AppText variant="title" color={String(theme.primary)}>{copyContent(formatMoney(missing))}</AppText></View></View>
          <ProgressBar value={balance / minimum} height={10} />
          <AppButton icon="flash-outline" onPress={() => router.replace("/tasks")} glow>{copyContent(t("home.earn"))}</AppButton>
        </GlassSurface>
      ) : (
        <GlassSurface intensity={72} style={styles.card}>
          <View style={styles.formIntro}>
            <View style={[styles.introCopy, { flexDirection: "row", alignItems: "center", gap: 4 }]}><AppText variant="heading" style={{ flexShrink: 1 }}>{copyText("Карта для выплаты")}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={copyText("Какие данные нужны для выплаты")} accessibilityState={{ expanded: cardInfoOpen }} onPress={() => setCardInfoOpen(value => !value)} style={styles.scanButton}><Ionicons name="information-circle-outline" size={22} color={String(theme.primary)} /></Pressable>
            </View>
          </View>
          {cardInfoOpen ? <View style={{ padding: 14, borderRadius: 14, backgroundColor: theme.primarySoft, gap: 8 }}><AppText variant="caption">{payoutCopy[language].networks}</AppText><AppText variant="caption">{copyText("Для перевода нужен только номер карты из 16 цифр. Он передаётся администрации для выплаты и хранится на сервере в зашифрованном виде. Название и срок действия необязательны: они сохраняются только на этом устройстве, если вы выберете «Запомнить мою карту», и не передаются с заявкой. CVV и PIN не нужны.")}</AppText></View> : null}
          <View style={[styles.savedRow, { borderColor: theme.border }]}>
            {rememberedCard ? <Pressable accessibilityRole="button" onPress={() => {setUseSavedCard(Boolean(rememberedCard.withdrawalId));if(!rememberedCard.withdrawalId)Alert.alert(t("withdraw.title"),"Введите полный номер сохранённой карты заново для ручной выплаты.");}} style={[styles.savedChoice, useSavedCard && { backgroundColor: theme.primarySoft }]}><AppText variant="caption" numberOfLines={1} style={styles.savedLabel}>•••• {rememberedCard.last4}</AppText></Pressable> : null}
            <Pressable accessibilityRole="button" onPress={() => { setUseSavedCard(false); setCardNumber(""); setHolderName(""); setExpiration(""); }} style={[styles.savedChoice, !useSavedCard && { backgroundColor: theme.primarySoft }]}>{!rememberedCard ? <Ionicons name="add-outline" size={18} color={String(theme.primary)} /> : null}<AppText variant="caption" numberOfLines={1} style={styles.savedLabel}>{rememberedCard ? (language === "uz" ? "Boshqa" : language === "en" ? "Other" : "Другая") : copyText("Добавить карту")}</AppText></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={cardScannerCopy[language].title} onPress={() => { if (!authenticated) { Alert.alert(t("withdraw.title"), cardScannerCopy[language].login); return; } setScanOpen(true); }} style={[styles.scanButton, { backgroundColor: theme.primarySoft, borderRadius: 14 }]}><Ionicons name="scan-outline" size={23} color={String(theme.primary)} /></Pressable>
            {rememberedCard ? <Pressable accessibilityRole="button" accessibilityLabel={copyText("Удалить сохранённую карту")} onPress={() => { setRememberedCard(null); setUseSavedCard(false); setRememberCard(false); setCardNumber(""); setHolderName(""); setExpiration(""); }} style={styles.forgetButton}><Ionicons name="trash-outline" size={18} color={String(theme.danger)} /></Pressable> : null}
          </View>
          <PaymentCard cardNumber={cardNumber} holderName={useSavedCard && rememberedCard ? rememberedCard.holderName : holderName} expiration={useSavedCard && rememberedCard ? rememberedCard.expiration : expiration} savedLast4={useSavedCard ? rememberedCard?.last4 : undefined} savedBrand={useSavedCard ? rememberedCard?.brand : undefined} readOnly={useSavedCard && Boolean(rememberedCard)} onCardNumberChange={setCardNumber} onHolderNameChange={setHolderName} onExpirationChange={setExpiration} />
          <FormField label={`${t("withdraw.amount")} · USD`} icon="cash-outline" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={copyText("2.00")} />
          <View style={styles.checks}>
            <CheckRow checked={rememberCard} onPress={() => setRememberCard(!rememberCard)} label="Запомнить мою карту" />
            <View style={styles.agreementRow}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel={copyText("Подтвердить принадлежность карты и согласие с условиями выплаты")} accessibilityState={{ checked: agreementAccepted }} onPress={() => setAgreementAccepted(value => !value)} style={({ pressed }) => [styles.agreementCheck, pressed && styles.pressed]}><Ionicons name={agreementAccepted ? "checkbox" : "square-outline"} size={23} color={String(agreementAccepted ? theme.primary : theme.textMuted)} /></Pressable>
              <View style={styles.agreementText}><AppText variant="caption" style={styles.agreementCopy}>{copyText("Я подтверждаю, что карта принадлежит мне, и принимаю ")}</AppText><Pressable accessibilityRole="link" onPress={() => router.push("/withdrawal-agreement" as never)}><AppText variant="caption" color={String(theme.primary)} style={styles.agreementLink}>{copyText("условия выплаты")}</AppText></Pressable></View>
            </View>
          </View>
          {submitError ? <AppText accessibilityRole="alert" color={String(theme.danger)}>{submitError}</AppText> : null}
          <AppButton icon="send-outline" glow onPress={submit} loading={createWithdrawal.isPending} disabled={!eligible || !validCard || !agreementAccepted}>{copyContent(t("withdraw.submit"))}</AppButton>

        </GlassSurface>
      )}

      <GlassSurface variant="soft" intensity={60} style={styles.history}>
        <View style={styles.historyTitle}><AppText variant="heading">{copyContent(t("withdraw.history"))}</AppText><Ionicons name="receipt-outline" size={21} color={String(theme.textMuted)} /></View>
        {withdrawals.length ? withdrawals.map((withdrawal) => <View key={withdrawal.id} style={[styles.historyRow, { borderTopColor: theme.border }]}><View style={styles.historyMeta}><AppText variant="label">{copyContent(formatMoney(withdrawal.amountCents))}</AppText><AppText variant="caption" muted>{copyContent(new Date(withdrawal.requestedAt).toLocaleDateString(localeStore.getState().language ?? "uz"))} · {withdrawal.accountLabel ?? copyText("Банковская карта")}</AppText>{authenticated&&withdrawal.status==="pending_review"&&!withdrawal.hasCardDetails?<Pressable accessibilityRole="button" onPress={()=>{setCardRequest(withdrawal);setPayoutNumber("");}} style={{paddingVertical:10}}><AppText color={String(theme.primary)}>{copyText("Добавить реквизиты карты")}</AppText></Pressable>:null}</View><View style={[styles.statusChip, { backgroundColor: theme.primarySoft }]}><AppText variant="caption" color={String(theme.primary)}>{copyContent(statusLabel(withdrawal.status))}</AppText></View></View>) : <View style={styles.empty}><View style={[styles.emptyIcon, { backgroundColor: theme.glassFillStrong }]}><Ionicons name="time-outline" size={28} color={String(theme.textMuted)} /></View><AppText variant="caption" muted>{copyContent(overviewQuery.isLoading ? "Загружаем историю…" : t("withdraw.empty"))}</AppText></View>}
      </GlassSurface>
    </AppFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  balanceCard: { borderRadius: radii.xl, padding: 24, alignItems: "center" },
  walletIcon: { width: 54, height: 54, borderRadius: 19, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  balanceValue: { fontSize: 44, lineHeight: 51 },
  status: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7, flexDirection: "row", alignItems: "center", gap: 6, marginTop: 11 },
  card: { marginTop: 16, borderRadius: radii.xl, borderWidth: 1, padding: 18, gap: 18 },
  lockRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  lockIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  formIntro: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  introCopy: { flex: 1, minWidth: 0 },
  savedLabel: { flexShrink: 1 },
  savedRow: { minHeight: 46, borderRadius: 17, borderWidth: 1, padding: 3, flexDirection: "row", alignItems: "center", gap: 3 },
  savedChoice: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: 14, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  scanButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  forgetButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  checks: { gap: 13 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  checkCopy: { flex: 1, minWidth: 0, gap: 2 },
  agreementRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  agreementCheck: { flexShrink: 0, paddingVertical: 2 },
  agreementText: { flex: 1, minWidth: 0, gap: 2 },
  agreementCopy: { lineHeight: 19 },
  agreementLink: { lineHeight: 19, fontWeight: "800" },
  securityNote: { borderRadius: 16, padding: 11, flexDirection: "row", alignItems: "center", gap: 8 },
  history: { marginTop: 16, borderRadius: radii.lg, borderWidth: 1, padding: 16, gap: 14 },
  historyTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  historyRow: { borderTopWidth: 1, paddingTop: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  historyMeta: { flex: 1, gap: 2 },
  statusChip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6 },
  empty: { alignItems: "center", gap: 9, paddingVertical: 16 },
  emptyIcon: { width: 54, height: 54, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
});
