import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { AdminDataState } from "@/components/admin/admin-ui";
import { adminApi, ownerApi } from "@/lib/api";

const names: Record<string, string> = {
  contest_cash_prize: "Приз за челлендж", raffle_cash_prize: "Приз за розыгрыш",
  referral_bonus: "Реферальное начисление", admin_balance_adjustment: "Ручная корректировка",
  task_reward: "Награда за задание", game_reward: "Награда за игру",
  daily_bonus: "Дневной бонус", weekly_bonus: "Недельный бонус", monthly_bonus: "Месячный бонус",
};
const money = (cents: number) => new Intl.NumberFormat("ru-RU", {
  style: "currency", currency: "USD", maximumFractionDigits: 6,
}).format(cents / 100);
const date = (value: string) => new Date(value).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" });

export function WithdrawalFunding({ id, token, role }: { id: string; token: string; role: "admin" | "owner" }) {
  const [open, setOpen] = useState(false);
  const api = role === "owner" ? ownerApi : adminApi;
  const query = useQuery({
    queryKey: [role, "withdrawal-funding", id, token],
    queryFn: () => api.withdrawalFunding(id, token),
    enabled: open && Boolean(token),
  });
  const data = query.data;
  return <View style={{ gap: 8 }}>
    <AppButton variant="secondary" compact onPress={() => setOpen(value => !value)}>
      Происхождение средств
    </AppButton>
    {open ? <>
      <AdminDataState loading={query.isPending} error={query.error} onRetry={() => void query.refetch()} />
      {data ? <>
        <AppText variant="caption" muted>Разбивка рассчитана по журналу от самых ранних доступных начислений. Время указано по Ташкенту.</AppText>
        <AppText>{data.reserve?.matches ? "Резерв подтверждён" : data.reserve ? "Сумма резерва не совпадает" : "Запись о резерве не найдена"}</AppText>
        {data.sources.map(row => <View key={row.ledgerId} style={{ gap: 3, paddingVertical: 6 }}>
          <AppText variant="label">{names[row.source] ?? row.source}</AppText>
          <AppText variant="caption" muted>{date(row.date)}{row.challengeDay ? " · " + row.challengeDay : ""}{row.rank ? " · место " + row.rank : ""}{row.referralLevel ? " · уровень " + row.referralLevel : ""}{row.referralPercent ? " · " + row.referralPercent + "%" : ""}</AppText>
          {row.raffleId ? <AppText variant="caption" muted>Розыгрыш {row.raffleId}{row.roundId ? " · раунд " + row.roundId : ""}</AppText> : null}
          <AppText variant="caption">Начислено {money(row.totalCents)} · в заявку {money(row.allocatedCents)}</AppText>
        </View>)}
        <AppText variant="label">Без установленного источника {money(data.unexplainedCents)}</AppText>
      </> : null}
    </> : null}
  </View>;
}
