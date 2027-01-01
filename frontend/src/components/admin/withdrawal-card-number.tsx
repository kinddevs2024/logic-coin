import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/buttons";
import { AppText } from "@/components/app-text";
import { useUiCopy } from "@/components/localized-native";
import { request } from "@/lib/api";

export function WithdrawalCardNumber({ id, token, role }: { id: string; token: string; role: "admin" | "owner" }) {
  const { copyText, copyContent } = useUiCopy();
  const activeRequest = useRef<AbortController | null>(null);
  const [number, setNumber] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setNumber(undefined);
    setError("");
    setLoading(false);
    return () => { activeRequest.current?.abort(); activeRequest.current = null; };
  }, [id, token, role]);

  async function reveal() {
    if (activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError("");
    const group = role === "owner" ? "/owner/withdrawal-requests" : "/admin/withdrawals";
    try {
      const data = await request<{ cardNumber: string }>(`${group}/${encodeURIComponent(id)}/card`, { token, signal: controller.signal });
      if (!controller.signal.aborted) setNumber(data.cardNumber);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Не удалось открыть реквизиты.");
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
        setLoading(false);
      }
    }
  }

  return <View style={{ alignItems: "flex-start", gap: 4 }}>
    {number ? <AppText selectable variant="heading" accessibilityLabel={copyText("Номер карты для выплаты")}>
      {number.replace(/(.{4})/g, "$1 ").trim()}
    </AppText> : null}
    <AppButton compact variant="ghost" loading={loading} disabled={loading}
      onPress={() => number ? setNumber(undefined) : void reveal()}>
      {copyText(number ? "Скрыть номер карты" : "Показать номер карты")}
    </AppButton>
    {error ? <AppText variant="caption" accessibilityRole="alert">{copyContent(error)}</AppText> : null}
  </View>;
}
