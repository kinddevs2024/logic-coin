import { WithdrawalCardNumber } from "@/components/admin/withdrawal-card-number";
import { useRouter } from "expo-router";
import { pickPaymentScreenshot, WithdrawalPaymentScreenshot } from "@/components/admin/withdrawal-payment-screenshot";
import { WithdrawalFunding } from "@/components/admin/withdrawal-funding";
import { useUiCopy , CopyTextInput as TextInput } from "@/components/localized-native";
import { useAppStore as localeStore } from "@/store/app-store";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";

import { useAppStore } from "@/store/app-store";
import { AdminDataState, AdminPageHeader } from "@/components/admin/admin-ui";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { GlassSurface } from "@/components/glass-surface";
import { useAppTheme } from "@/hooks/use-app-theme";
import { request, ownerApi, type AdminWithdrawal } from "@/lib/api";

const labels: Record<string, string> = { pending_review: "На проверке", approved: "Одобрены", paid: "Выплачены", rejected: "Отклонены", sandbox_pending: "Старые тестовые", sandbox_completed: "Тестовые завершённые", all: "Все" };
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
type Action = "approve" | "reject" | "mark_paid";
const actions: Record<Action, string> = { approve: "Одобрить", reject: "Отклонить", mark_paid: "Отметить выплаченным" };

export function OwnerWithdrawalsPanel() {
  const receiptRouter = useRouter();
  const { copyText, copyContent } = useUiCopy();
  const adminToken = useAppStore(state => state.accessToken)!;
  const theme = useAppTheme();
  const client = useQueryClient();
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<{ row: AdminWithdrawal; action: Action } | null>(null);
  const [note, setNote] = useState("");
  const [reference, setReference] = useState("");
  const [screenshot, setScreenshot] = useState<string>();
  const [pickingScreenshot, setPickingScreenshot] = useState(false);
  const [screenshotError, setScreenshotError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const query = useInfiniteQuery({
    queryKey: ["owner", "withdrawal-requests", status, adminToken], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => ownerApi.withdrawalRequests({ ...(status !== "all" ? { status } : {}), ...(pageParam ? { before: pageParam } : {}) }, adminToken),
    getNextPageParam: page => page.nextCursor ?? undefined,
  });
  const review = useMutation({
    mutationFn: () => {
      if (!selected) throw Error("Выберите заявку");
      return ownerApi.reviewWithdrawal(selected.row.id, { action: selected.action, expectedVersion: selected.row.reviewVersion, note,
        ...(selected.action === "mark_paid" ? { paymentReference: reference, paymentConfirmed: confirmed, ...(screenshot ? { paymentScreenshot: screenshot } : {}) } : {}),
      }, adminToken);
    },
    onSuccess: () => { setSelected(null); setNotice("Заявка обновлена."); void client.invalidateQueries({ queryKey: ["owner", "withdrawal-requests"] }); },
    onError: () => { void client.invalidateQueries({ queryKey: ["owner", "withdrawal-requests"] }); },
  });
  const rows = [...new Map((query.data?.pages.flatMap(page => page.withdrawals) ?? []).map(row => [row.id, row])).values()];
  const summary = query.data?.pages[0]?.summary ?? [];
  const select = (row: AdminWithdrawal, action: Action) => { review.reset(); setNotice(""); setNote(""); setReference(""); setScreenshot(undefined); setScreenshotError(""); setConfirmed(false); setSelected({ row, action }); };
  const disabled = pickingScreenshot || review.isPending || !selected || (selected.action === "reject" && note.trim().length < 3) || (selected.action === "mark_paid" && !confirmed);
  const inputStyle = { borderWidth: 1, borderColor: theme.border, borderRadius: 12, padding: 12, color: theme.text, minHeight: 46 };
  return <View style={{ gap: 16 }}>
    <AdminPageHeader title="Заявки на вывод" description="Проверка заявок и учёт выплат. Банковский перевод выполняется отдельно." />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{summary.map(row => <GlassSurface key={row.status} style={{ padding: 12, borderRadius: 14, minWidth: 150 }}><AppText variant="label">{labels[row.status] ?? row.status}</AppText><AppText>{row.count} · {money(row.amountCents)}</AppText></GlassSurface>)}</View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {Object.entries(labels).map(([value, label]) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: status === value }} disabled={review.isPending || Boolean(selected)} onPress={() => { setStatus(value); setNotice(""); }} style={{ padding: 10, borderRadius: 14, backgroundColor: status === value ? theme.primarySoft : theme.surfaceRaised }}>
        <AppText variant="caption">{copyContent(label)}{copyContent(value !== "all" ? ` (${summary.find(row => row.status === value)?.count ?? 0})` : "")}</AppText>
      </Pressable>)}
    </View>
    <AppButton variant="ghost" disabled={query.isFetching || review.isPending} onPress={() => void query.refetch()}>{copyText("Обновить список")}</AppButton>
    <AppButton variant="secondary" compact onPress={() => receiptRouter.push("/admin/payout-receipts" as never)}>
      {copyText("Добавить чек")}
    </AppButton>
    {notice ? <AppText accessibilityRole="alert">{copyContent(notice)}</AppText> : null}
    <AdminDataState loading={query.isPending} error={query.error} empty={!query.isPending && !query.error && !rows.length} emptyText="Заявок в этом разделе нет" onRetry={() => void query.refetch()} />
    <Modal visible={Boolean(selected)} transparent animationType="fade" onRequestClose={() => { if (!review.isPending && !pickingScreenshot) { setSelected(null); review.reset(); } }}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", alignItems: "center", padding: 20 }}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: "90%", width: "100%", maxWidth: 560 }}>
    {selected ? <GlassSurface variant="strong" style={{ padding: 20, borderRadius: 24, gap: 12, backgroundColor: theme.surfaceRaised }}>
      <AppText variant="heading">{copyContent(actions[selected.action])}: {copyContent(money(selected.row.amountCents))}</AppText>
      <AppText>{selected.row.user.name} · {selected.row.accountLabel ?? copyText("Банковская карта")}</AppText>{selected.row.hasCardDetails ? <WithdrawalCardNumber key={selected.row.id} id={selected.row.id} token={adminToken} role="owner" /> : null}
      <AppText variant="caption" muted>{copyText("Заявка ")}{copyContent(selected.row.id)}</AppText>
      <AppText muted>{copyContent(selected.action === "approve" ? "Сумма останется в резерве до выплаты или отклонения." : selected.action === "reject" ? "Зарезервированная сумма вернётся пользователю. Это действие нельзя отменить." : "Это только отметка о сделанном переводе, а не отправка денег. После подтверждения резерв будет списан.")}</AppText>
      <TextInput accessibilityLabel={copyText(selected.action === "reject" ? "Причина отклонения" : "Комментарий администратора")} placeholder={copyText(selected.action === "reject" ? "Причина отклонения (обязательно)" : "Комментарий (необязательно)")} placeholderTextColor={String(theme.textMuted)} value={note} onChangeText={setNote} editable={!review.isPending} maxLength={400} multiline style={inputStyle} />
      {selected.action === "mark_paid" ? <>
        <TextInput accessibilityLabel={copyText("Номер выполненной операции")} placeholder={copyText("Номер операции перевода (необязательно)")} placeholderTextColor={String(theme.textMuted)} value={reference} onChangeText={setReference} maxLength={160} editable={!review.isPending} style={inputStyle} />
        <AppButton variant="secondary" compact disabled={review.isPending || pickingScreenshot} loading={pickingScreenshot}
          onPress={() => {
            setPickingScreenshot(true);
            setScreenshotError("");
            void pickPaymentScreenshot().then(image => { if (image) setScreenshot(image); })
              .catch(error => setScreenshotError(error instanceof Error ? error.message : "Не удалось выбрать скриншот."))
              .finally(() => setPickingScreenshot(false));
          }}>{copyText(screenshot ? "Заменить скриншот" : "Прикрепить скриншот (необязательно)")}</AppButton>
        {screenshot ? <View style={{ gap: 6 }}>
          <AppText variant="caption">{copyText("Скриншот прикреплён")}</AppText>
          <AppButton variant="ghost" compact disabled={review.isPending || pickingScreenshot} onPress={() => setScreenshot(undefined)}>{copyText("Убрать скриншот")}</AppButton>
        </View> : null}
        {screenshotError ? <AppText accessibilityRole="alert" color={String(theme.danger)}>{copyContent(screenshotError)}</AppText> : null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: confirmed }} disabled={review.isPending} onPress={() => setConfirmed(value => !value)} style={{ paddingVertical: 12 }}><AppText>{copyContent(confirmed ? "☑" : "☐")} {copyText(" Подтверждаю: деньги уже переведены получателю")}</AppText></Pressable>
      </> : null}
      {review.error ? <AppText accessibilityRole="alert" color={String(theme.danger)}>{copyContent(review.error.message)}</AppText> : null}
      <AppButton disabled={disabled} loading={review.isPending} onPress={() => review.mutate()}>{copyText("Подтвердить")}</AppButton>
      <AppButton variant="ghost" disabled={review.isPending || pickingScreenshot} onPress={() => { setSelected(null); review.reset(); }}>{copyText("Отмена")}</AppButton>
    </GlassSurface> : null}
      </ScrollView></View>
    </Modal>
    {rows.map(row => <GlassSurface key={row.id} variant="strong" style={{ padding: 20, borderRadius: 24, gap: 9 }}>
      <AppText variant="heading">{copyContent(money(row.amountCents))} · {copyContent(labels[row.status] ?? row.status)}</AppText>
      <AppText variant="label">{row.user.name}</AppText>
      <AppText variant="caption" muted>{copyContent(row.user.email ?? row.user.id)}{copyContent(row.user.referralCode ? ` · ${row.user.referralCode}` : "")}</AppText>
      {row.hasCardDetails ? <WithdrawalCardNumber id={row.id} token={adminToken} role="owner" /> : null}
      {!row.cardNumber && row.cardLast4 ? <AppText>{row.cardBrand?.toUpperCase() ?? "Карта"} ···· {row.cardLast4}</AppText> : null}
      <AppText>{copyContent(row.accountLabel ?? "Карта не указана")}{copyContent(row.cardHolder ? ` · ${row.cardHolder}` : "")}</AppText>
      <AppText variant="caption" muted>{copyContent(new Date(row.requestedAt).toLocaleString(localeStore.getState().language ?? "uz"))} · {copyContent(row.id)}</AppText>
      {row.reviewNote ? <AppText variant="caption">{copyText("Комментарий: ")}{copyContent(row.reviewNote)}</AppText> : null}
      {row.paymentReference ? <AppText variant="caption">{copyText("Операция: ")}{copyContent(row.paymentReference)}</AppText> : null}
      {row.status === "paid" && row.method === "bank_card" ? <AppButton variant="secondary" compact
        onPress={() => receiptRouter.push({ pathname: "/admin/payout-receipts", params: { withdrawal: row.id } } as never)}>
        {copyText("Добавить чек")}
      </AppButton> : null}
      {row.hasPaymentScreenshot ? <WithdrawalPaymentScreenshot load={() => request<{ image: string }>(`/owner/withdrawal-requests/${encodeURIComponent(row.id)}/payment-screenshot`, { token: adminToken })} /> : null}
      {row.processedAt ? <AppText variant="caption" muted>{copyText("Обработана: ")}{copyContent(new Date(row.processedAt).toLocaleString(localeStore.getState().language ?? "uz"))}</AppText> : null}
      {row.reviewedAt ? <AppText variant="caption" muted>Последнее решение: {new Date(row.reviewedAt).toLocaleString(localeStore.getState().language ?? "uz")}</AppText> : null}
      {row.reviewHistory.map((event, index) => <AppText key={index} variant="caption" muted>{copyContent(new Date(event.at).toLocaleString(localeStore.getState().language ?? "uz"))} · {copyContent(actions[event.action as Action] ?? event.action)} {copyText(" · сотрудник …")}{copyContent(event.adminId.slice(-6))}</AppText>)}
      {row.method === "bank_card" ? <WithdrawalFunding id={row.id} token={adminToken} role="owner" /> : null}
      {row.method === "bank_card" && ["pending_review", "approved"].includes(row.status) ? <>
        {!row.hasCardDetails && !row.cardNumber ? <AppText variant="caption" muted>{copyText("Полный номер карты в старой заявке не сохранён. Запросите реквизиты у пользователя.")}</AppText> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {row.status === "pending_review" ? <AppButton disabled={Boolean(selected) || !(row.hasCardDetails ?? row.cardNumber)} onPress={() => select(row, "approve")}>{copyText("Одобрить")}</AppButton> : <AppButton disabled={Boolean(selected)} onPress={() => select(row, "mark_paid")}>{copyText("Отметить выплаченным")}</AppButton>}
          <AppButton variant="ghost" disabled={Boolean(selected)} onPress={() => select(row, "reject")}>{copyText("Отклонить")}</AppButton>
        </View>
      </> : null}
    </GlassSurface>)}
    {query.hasNextPage ? <AppButton variant="ghost" loading={query.isFetchingNextPage} disabled={query.isFetching || Boolean(selected)} onPress={() => void query.fetchNextPage()}>{copyText("Ещё заявки")}</AppButton> : null}
  </View>;
}
