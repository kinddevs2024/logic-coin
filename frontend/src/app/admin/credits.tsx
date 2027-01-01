import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { useAdminSession } from "@/components/admin/admin-session";
import { AdminDataState, AdminPageHeader } from "@/components/admin/admin-ui";
import { OverviewCalendar } from "@/components/admin/overview-calendar.web";
import { adminApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";

function Entry({ label, amount }: { label: string; amount: number }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={1}
      sx={{ py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
      <Typography variant="body2">{label}</Typography>
      <Typography variant="body2" fontWeight={700}>{formatMoney(amount)}</Typography>
    </Stack>
  );
}

export default function AdminCredits() {
  const { adminToken } = useAdminSession();
  const [day, setDay] = useState<string>();
  const today = useQuery({ queryKey: ["admin", "overview-today", adminToken], queryFn: ({ signal }) => adminApi.overview(undefined, adminToken, signal), staleTime: 60_000 });
  const historical = useQuery({ queryKey: ["admin", "overview-selected", day, adminToken], queryFn: ({ signal }) => adminApi.overview(day, adminToken, signal), enabled: Boolean(day), staleTime: 60_000 });
  const result = day ? historical : today;
  const maxDay = today.data?.dayKey ?? new Date().toISOString().slice(0, 10);
  const data = result.data;
  const breakdown = data?.moneyIssuedBySource;

  return (
    <Stack spacing={1.75}>
      <AdminPageHeader title="Денежные начисления" description=""
        action={<OverviewCalendar value={day ?? maxDay} maxDay={maxDay} onChange={value => setDay(value === maxDay ? undefined : value)} />} />
      <AdminDataState loading={result.isPending} error={result.error} onRetry={() => void result.refetch()} />
      {data ? <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2,minmax(0,1fr))" }, gap: 1.5, alignItems: "start" }}>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
          <Typography component="h2" variant="subtitle1" fontWeight={750}>Дневной челлендж</Typography>
          {data.challenge ? <Entry label="Призовой фонд" amount={data.challenge.prizePoolUnits} /> : <Typography variant="body2" color="text.secondary">Челлендж не найден.</Typography>}
          {data.settlement?.status === "settled" ? <Entry label="Распределено" amount={data.settlement.cashDistributedUnits} />
            : data.challenge ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Итоги ещё не подведены.</Typography> : null}
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
          <Typography component="h2" variant="subtitle1" fontWeight={750}>Начислено в кошельки</Typography>
          <Typography variant="caption" color="text.secondary">{data.dayKey} · {data.timezone} · По дате начисления</Typography>
          {breakdown ? <>
            <Entry label="Челленджи" amount={breakdown.challengePrizes} />
            <Entry label="Розыгрыши" amount={breakdown.rafflePrizes} />
            <Entry label="Реферальные бонусы" amount={breakdown.referralBonuses} />
            <Entry label="Прочие" amount={breakdown.other} />
          </> : <Typography variant="body2" color="text.secondary">Разбивка недоступна.</Typography>}
          <Entry label="Всего" amount={data.moneyIssuedUnits} />
        </Paper>
      </Box> : null}
    </Stack>
  );
}
