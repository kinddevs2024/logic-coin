import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Image, Modal, View } from "react-native";
import { AppButton } from "@/components/buttons";
import { AppText } from "@/components/app-text";
import { GlassSurface } from "@/components/glass-surface";
import { payoutReceiptCopy } from "@/lib/payout-receipt-copy";
import { receiptTime, receiptsApi, type Receipt } from "@/lib/payout-receipts";
import { useAppStore } from "@/store/app-store";

export function PayoutReceiptCard({ row, token, inline = false, onEdit }: { row: Receipt; token: string; inline?: boolean; onEdit?: () => void }) {
  const language = useAppStore(state => state.language) ?? "uz";
  const text = payoutReceiptCopy[language];
  const timeFormat = useAppStore(state => state.timeFormat);
  const [open, setOpen] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(4 / 3);
  const photo = useQuery({
    queryKey: ["payout-receipt-image", token, row.id, row.version],
    queryFn: () => receiptsApi.image(token, row.id),
    enabled: inline || open, staleTime: 60_000,
  });
  if (inline) {
    const details = [
      ...(row.standalone ? [] : [
        { label: text.amount, value: "$" + (row.amountCents / 100).toFixed(2) },
        { label: text.recipient, value: row.recipient },
      ]),
      { label: text.date, value: receiptTime(row.paidAt, language, timeFormat) },
    ];
    return <GlassSurface style={{ width: "100%", maxWidth: 620, alignSelf: "center", padding: 16, gap: 16, borderRadius: 20 }}>
      {photo.data ? <Image
        accessibilityLabel={text.image}
        source={{ uri: photo.data.image }}
        resizeMode="contain"
        onLoad={({ nativeEvent: { source } }) => {
          if (source.width > 0 && source.height > 0) setAspectRatio(source.width / source.height);
        }}
        style={{ width: "100%", aspectRatio, maxHeight: 560, borderRadius: 12 }}
      /> : photo.isError
        ? <AppButton variant="secondary" compact onPress={() => void photo.refetch()}>{text.retryImage}</AppButton>
        : <AppText muted>{text.loadingImage}</AppText>}
      <View style={{ gap: 9 }}>
        {details.map(({ label, value }) => <View key={label} style={{ flexDirection: "row", gap: 12, alignItems: "baseline" }}>
          <AppText variant="caption" muted style={{ width: 72 }}>{label}</AppText>
          <AppText variant="label" style={{ flex: 1 }}>{value}</AppText>
        </View>)}
      </View>
    </GlassSurface>;
  }
  return <GlassSurface style={{ padding: 18, gap: 9, borderRadius: 20 }}>
    {row.standalone ? <AppText variant="heading">Чек без привязки</AppText> : <>
      <AppText variant="heading">${(row.amountCents / 100).toFixed(2)}</AppText>
      <AppText>{row.recipient}</AppText>
    </>}
    <AppText muted>{receiptTime(row.paidAt, language, timeFormat)}</AppText>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <AppButton variant="secondary" compact onPress={() => setOpen(true)}>{text.open}</AppButton>
      {onEdit && <AppButton variant="ghost" compact onPress={onEdit}>{text.edit}</AppButton>}
    </View>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={{ flex: 1, padding: 16, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.75)" }}>
        <GlassSurface variant="strong" style={{ width: "100%", maxWidth: 720, borderRadius: 20, padding: 16, gap: 12 }}>
          {photo.data ? <Image accessibilityLabel={text.image} source={{ uri: photo.data.image }} resizeMode="contain" style={{ width: "100%", height: 420 }} />
            : <AppText>{photo.isError ? text.imageError : text.loading}</AppText>}
          <AppButton variant="secondary" compact onPress={() => setOpen(false)}>{text.close}</AppButton>
        </GlassSurface>
      </View>
    </Modal>
  </GlassSurface>;
}
