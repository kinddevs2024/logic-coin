import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image, View } from "react-native";
import { useAdminSession } from "@/components/admin/admin-session";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { pickPaymentScreenshot } from "@/components/admin/withdrawal-payment-screenshot";
import { PayoutReceiptCard } from "@/components/payout-receipt-card";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { GlassSurface } from "@/components/glass-surface";
import { ApiError, request } from "@/lib/api";
import { receiptTime, receiptsApi, type EligiblePayout, type Receipt } from "@/lib/payout-receipts";
import { useAppStore } from "@/store/app-store";

export default function ManagePayoutReceipts() {
  const { adminToken: token } = useAdminSession();
  const { withdrawal } = useLocalSearchParams<{ withdrawal?: string }>();
  const client = useQueryClient();
  const language = useAppStore(state => state.language) ?? "uz";
  const timeFormat = useAppStore(state => state.timeFormat);
  const [choice, setChoice] = useState<EligiblePayout>();
  const [standalone, setStandalone] = useState(false);
  const [editing, setEditing] = useState<Receipt>();
  const [image, setImage] = useState<{ base64: string; uri: string }>();
  const [accepted, setAccepted] = useState(false);
  const [picking, setPicking] = useState(false);
  const [notice, setNotice] = useState("");
  const eligible = useInfiniteQuery({
    queryKey: ["payout-receipts-eligible", token], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => receiptsApi.eligible(token, pageParam), getNextPageParam: page => page.next ?? undefined,
  });
  const published = useInfiniteQuery({
    queryKey: ["payout-receipts", token], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => receiptsApi.list(token, pageParam), getNextPageParam: page => page.next ?? undefined,
  });
  const candidates = eligible.data?.pages.flatMap(page => page.rows) ?? [];
  const selected = editing ?? choice ?? candidates.find(row => row.id === withdrawal);
  const anonymous = standalone || editing?.standalone === true;
  const clearDraft = () => { setImage(undefined); setAccepted(false); setNotice(""); };
  const save = useMutation({
    mutationFn: async () => {
      if ((!selected && !standalone) || !image || !accepted) throw new Error("Подготовьте чек к публикации.");
      if (editing) return receiptsApi.edit(token, editing.id, editing.version, image.base64);
      if (standalone) return receiptsApi.publishStandalone(token, image.base64);
      return receiptsApi.publish(token, selected!.id, image.base64);
    },
    onSuccess: () => {
      setChoice(undefined); setEditing(undefined); setStandalone(false); clearDraft();
      setNotice(editing ? "Чек обновлён." : standalone ? "Чек опубликован." : "Чек добавлен, уведомление поставлено в очередь.");
      void client.invalidateQueries({ queryKey: ["payout-receipts"] });
      void client.invalidateQueries({ queryKey: ["payout-receipts-eligible"] });
    },
  });
  async function useSavedScreenshot(withdrawalId: string) {
    setPicking(true);
    setNotice("");
    try {
      const { image: uri } = await request<{ image: string }>(
        `/admin/withdrawals/${encodeURIComponent(withdrawalId)}/payment-screenshot`, { token },
      );
      const base64 = uri.match(/^data:image\/(?:webp|png|jpeg);base64,([A-Za-z0-9+/]+=*)$/)?.[1];
      if (!base64) throw new Error("Неверный формат сохранённого скриншота.");
      setImage({ base64, uri });
      setAccepted(false);
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 404
        ? "В этой заявке нет сохранённого скриншота. Выберите фото с устройства."
        : "Не удалось загрузить скриншот. Попробуйте ещё раз.");
    } finally {
      setPicking(false);
    }
  }

  return <View style={{ gap: 16 }}>
    <AdminPageHeader title="Чеки выплат" description="Публикация и редактирование чеков уже выполненных выплат." />
    <AppText muted>Скриншоты, прикреплённые при подтверждении перевода, хранятся в заявках. В ленте чек появится после публикации на этой странице.</AppText>
    <AppButton variant="secondary" disabled={save.isPending || picking} onPress={() => {
      setStandalone(true); setEditing(undefined); setChoice(undefined); clearDraft(); save.reset();
    }}>Добавить чек без привязки</AppButton>
    {(selected || standalone) && <GlassSurface style={{ gap: 10, padding: 18, borderRadius: 18 }}>
      <AppText variant="heading">{editing ? "Редактирование чека" : "Добавить чек"}</AppText>
      {!anonymous && selected && "recipient" in selected && <>
        <AppText>{selected.recipient} · ${(selected.amountCents / 100).toFixed(2)}</AppText>
        <AppText muted>{receiptTime(selected.paidAt, language, timeFormat)}</AppText>
      </>}
      <AppText muted>{anonymous ? "Скройте на фото имя получателя, реквизиты и номер операции." : "Скройте на изображении номера карт, телефоны и другие банковские реквизиты. В ленте будет видно имя из профиля."}</AppText>
      {!editing && !standalone && selected && <AppButton variant="secondary" disabled={picking || save.isPending}
        onPress={() => void useSavedScreenshot(selected.id)}>
        Взять скриншот из заявки
      </AppButton>}
      <AppButton variant="secondary" disabled={picking || save.isPending} onPress={() => {
        setPicking(true); setNotice("");
        void pickPaymentScreenshot().then(next => { if (next) { setImage({ base64: next, uri: "data:image/jpeg;base64," + next }); setAccepted(false); } })
          .catch(error => setNotice(String(error.message))).finally(() => setPicking(false));
      }}>{image ? "Заменить фото" : "Выбрать фото чека"}</AppButton>
      {image && <Image accessibilityLabel="Предпросмотр чека" source={{ uri: image.uri }} resizeMode="contain" style={{ width: "100%", height: 260 }} />}
      <AppButton variant="ghost" disabled={!image || save.isPending} onPress={() => setAccepted(!accepted)}>
        {accepted ? "☑" : "☐"} {anonymous ? "Имя и реквизиты на фото скрыты" : "Получатель согласен, реквизиты на фото скрыты"}
      </AppButton>
      <AppButton disabled={!image || !accepted || save.isPending || picking} loading={save.isPending} onPress={() => save.mutate()}>
        {editing ? "Сохранить изменения" : "Опубликовать чек"}
      </AppButton>
      {(editing || standalone) && <AppButton variant="ghost" disabled={save.isPending || picking} onPress={() => { setEditing(undefined); setStandalone(false); clearDraft(); save.reset(); }}>Отмена</AppButton>}
    </GlassSurface>}
    {notice || save.error ? <AppText accessibilityRole="alert">{notice || save.error?.message}</AppText> : null}
    <AppText variant="heading">Выплаты без чека</AppText>
    {eligible.isError ? <AppButton variant="ghost" onPress={() => void eligible.refetch()}>Повторить загрузку</AppButton>
      : candidates.length ? candidates.map(row => <AppButton key={row.id} variant="secondary" compact disabled={save.isPending || picking}
        onPress={() => { setChoice(row); setEditing(undefined); setStandalone(false); clearDraft(); save.reset(); }}>
        {row.recipient} · ${(row.amountCents / 100).toFixed(2)} · {receiptTime(row.paidAt, language, timeFormat)}
      </AppButton>) : <AppText muted>{eligible.isPending ? "Загрузка…" : "Все подтверждённые выплаты уже с чеками."}</AppText>}
    {eligible.hasNextPage && <AppButton variant="ghost" loading={eligible.isFetchingNextPage} onPress={() => void eligible.fetchNextPage()}>Ещё выплаты</AppButton>}
    <AppText variant="heading">Опубликованные чеки</AppText>
    {published.isError ? <AppButton variant="ghost" onPress={() => void published.refetch()}>Повторить загрузку</AppButton>
      : published.isSuccess && !published.data.pages.some(page => page.rows.length) ? <AppText muted>Опубликованных чеков пока нет.</AppText> : null}
    {published.data?.pages.flatMap(page => page.rows).map(row => <PayoutReceiptCard key={row.id} row={row} token={token} onEdit={() => {
      if (save.isPending || picking) return;
      setEditing(row); setStandalone(false); clearDraft(); save.reset();
    }} />)}
    {published.hasNextPage && <AppButton variant="ghost" loading={published.isFetchingNextPage} onPress={() => void published.fetchNextPage()}>Ещё чеки</AppButton>}
  </View>;
}
