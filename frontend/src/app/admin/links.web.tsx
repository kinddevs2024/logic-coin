import { useRef, useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Box, Button, CircularProgress, IconButton, InputAdornment, ListItemButton,
  Paper, Snackbar, Stack, TextField, Tooltip, Typography,
} from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import LinkRounded from "@mui/icons-material/LinkRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import { useAdminSession } from "@/components/admin/admin-session";
import { downloadInvite } from "@/components/admin/invite-download.web";
import { InviteQr } from "@/components/invite-qr";
import { ApiError, request } from "@/lib/api";
import { MIGRATED_APP_ORIGIN } from "@/lib/server-migration";
import { useAppStore } from "@/store/app-store";

type Link = {
  slug: string;
  referralCode: string;
  total: number;
  lastAt: string | null;
  slots: Record<string, number>;
};
type Report = { day: string; links: Link[] };
const host = new URL(MIGRATED_APP_ORIGIN).host;
const number = new Intl.NumberFormat("ru-RU");
const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tashkent" });
const lastTime = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Asia/Tashkent", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});
const card = { p: { xs: 1.75, sm: 2.5 }, borderRadius: 1.5, minWidth: 0 };
const clock = (slot: number) => String(Math.floor(slot / 6)).padStart(2, "0") + ":" + (slot % 6) + "0";
const interval = (slot: number) => clock(slot) + " – " + clock(slot + 1);

function Timeline({ slots, day, onDay }: {
  slots: Link["slots"]; day: string; onDay: (day: string) => void;
}) {
  const today = localDate.format(new Date());
  const entries = Object.keys(slots).map(Number).sort((a, b) => b - a);
  const [active, setActive] = useState<number | null>(null);
  const peak = Math.max(1, ...Object.values(slots));
  return <Paper variant="outlined" sx={card}>
    <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.5} justifyContent="space-between">
      <Box>
        <Typography component="h2" fontWeight={700}>Переходы</Typography>
        <Typography variant="body2" color="text.secondary">10 минут · Ташкент</Typography>
      </Box>
      <Stack direction="row" alignItems="center" gap={1}>
        {day !== today && <Button size="small" onClick={() => onDay("")}>Сегодня</Button>}
        <TextField type="date" size="small" value={day}
          slotProps={{ htmlInput: { "aria-label": "День статистики", max: today } }}
          onChange={e => { if (e.target.validity.valid) onDay(e.target.value === today ? "" : e.target.value); }} />
      </Stack>
    </Stack>
    {!entries.length ? <Typography sx={{ textAlign: "center", py: 5 }} variant="body2" color="text.secondary">
      За этот день переходов нет
    </Typography> : <>
      <Typography variant="body2" sx={{ mt: 2, minHeight: 24, color: "primary.main", fontWeight: 600 }}>
        {active !== null ? interval(active) + "  ·  " + number.format(slots[active] ?? 0) : "Пик за 10 минут  ·  " + number.format(peak)}
      </Typography>
      <Box aria-hidden sx={{ display: "grid", gridTemplateColumns: "repeat(144, minmax(0, 1fr))", height: 118,
        background: "repeating-linear-gradient(to top,#e9eff5 0 1px,transparent 1px 33.33%)" }}
        onPointerLeave={() => setActive(null)}>
        {Array.from({ length: 144 }, (_, i) => {
          const count = slots[i] ?? 0;
          return <Box key={i} onPointerEnter={() => setActive(i)} onClick={() => setActive(i)}
            sx={{ display: "flex", alignItems: "end", bgcolor: active === i ? "#dbeafe" : undefined }}>
            <Box sx={{ height: count ? Math.max(3, count * 100 / peak) + "%" : 0, flex: 1, mr: "0.5px",
              bgcolor: active === i ? "#153eac" : "primary.main", borderRadius: "3px 3px 0 0" }} />
          </Box>;
        })}
      </Box>
      <Stack direction="row" justifyContent="space-between" sx={{ color: "text.secondary", fontSize: 11, mt: 0.5 }}>
        {[0, 36, 72, 108, 144].map(i => <span key={i}>{clock(i)}</span>)}
      </Stack>
      <Box sx={{ mt: 2, maxHeight: 238, overflow: "auto", fontSize: 14,
        "& table": { width: "100%", borderCollapse: "collapse" },
        "& td": { borderTop: "1px solid", borderColor: "divider", py: 1 },
        "& td:last-child": { textAlign: "right", pr: 1, fontWeight: 650 } }}>
        <table aria-label="Переходы по интервалам"><tbody>
          {entries.map(i => <tr key={i} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
            <td>{interval(i)}</td><td>{number.format(slots[i])}</td>
          </tr>)}
        </tbody></table>
      </Box>
    </>}
  </Paper>;
}

function Details({ link, day, onDay }: { link: Link; day: string; onDay: (day: string) => void }) {
  const qr = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState("");
  const [manualCopy, setManualCopy] = useState(false);
  const url = MIGRATED_APP_ORIGIN + "/" + encodeURIComponent(link.slug);
  const count = Object.values(link.slots).reduce((sum, value) => sum + value, 0);
  const dayLabel = day === localDate.format(new Date()) ? "Сегодня" : day.split("-").reverse().join(".");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setManualCopy(false);
      setNotice("Ссылка скопирована");
    } catch {
      setManualCopy(true);
    }
  }
  async function download() {
    try {
      if (qr.current) await downloadInvite(qr.current, link.slug);
    } catch {
      setNotice("Не удалось скачать QR-код");
    }
  }

  return <Stack gap={2} sx={{ minWidth: 0 }}>
    <Paper variant="outlined" sx={{ ...card, display: "grid", alignItems: "center", gap: 1,
      gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) 186px" } }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">Приглашение · {link.referralCode}</Typography>
        <Stack direction="row" gap={0.75} alignItems="center" sx={{ mt: 0.5 }}>
          <Typography component="h2" sx={{ fontSize: { xs: 17, md: 20 }, fontWeight: 700, overflowWrap: "anywhere", userSelect: "text" }}>
            {host}/{link.slug}
          </Typography>
          <Tooltip title="Скопировать ссылку">
            <IconButton color="primary" aria-label="Скопировать ссылку" onClick={copy}>
              <ContentCopyRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
        {manualCopy && <TextField size="small" fullWidth autoFocus value={url} label="Скопируйте ссылку"
          sx={{ mt: 1 }} slotProps={{ input: { readOnly: true } }}
          onFocus={e => e.target.select()} />}
        <Stack direction="row" sx={{ mt: 2.25, mb: 1.5, gap: { xs: 3, sm: 5 } }}>
          {([["За всё время", link.total], [dayLabel, count]] as const).map(([label, value]) =>
            <Box key={label}>
              <Typography variant="body2" color="text.secondary">{label}</Typography>
              <Typography sx={{ fontSize: 28, fontWeight: 700 }}>{number.format(value)}</Typography>
            </Box>)}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Последний переход · {link.lastAt ? lastTime.format(new Date(link.lastAt)) : "—"}
        </Typography>
      </Box>
      <Stack alignItems="center">
        <Box ref={qr} role="img" aria-label={"QR-код для /" + link.slug}
          sx={{ display: "flex", width: 186, height: 186, "& svg": { width: "100%", height: "100%" } }}>
          <InviteQr value={url} size={218} />
        </Box>
        <Button size="small" startIcon={<FileDownloadOutlined />} onClick={download}>Скачать QR</Button>
      </Stack>
    </Paper>
    <Timeline key={day} slots={link.slots} day={day} onDay={onDay} />
    <Snackbar open={!!notice} autoHideDuration={2600} onClose={() => setNotice("")} message={notice} />
  </Stack>;
}

export default function AdminLinksScreen() {
  const { adminToken } = useAdminSession();
  const account = useAppStore(state => state.user.id);
  const client = useQueryClient();
  const [slug, setSlug] = useState("");
  const [selected, select] = useState("");
  const [search, setSearch] = useState("");
  const [day, setDay] = useState("");
  const key = ["admin-links", account];
  const report = useQuery({
    queryKey: [...key, day],
    queryFn: ({ signal }) => request<Report>("/admin/links" + (day ? "?day=" + day : ""), {
      token: adminToken, signal, cache: "no-store",
    }),
    placeholderData: keepPreviousData,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    retry: 1,
  });
  const create = useMutation({
    mutationFn: (value: string) => request<Link>("/admin/links", {
      method: "POST", token: adminToken, body: JSON.stringify({ slug: value }),
    }),
    retry: false,
    onSuccess: async link => {
      await client.cancelQueries({ queryKey: key });
      client.setQueriesData<Report>({ queryKey: key }, old => old && ({
        ...old, links: [link, ...old.links.filter(row => row.slug !== link.slug)],
      }));
      setSlug(""); setDay(""); setSearch(""); select(link.slug);
      void client.invalidateQueries({ queryKey: key });
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (slug.trim() && !create.isPending) create.mutate(slug.trim());
  }
  const links = report.data?.links ?? [];
  const results = links.filter(link => link.slug.toLowerCase().includes(search.toLowerCase()));
  const current = results.find(link => link.slug === selected) ?? results[0];
  const error = create.error instanceof ApiError && create.error.code === "invalid_link"
    ? "Выберите свободное имя до 64 символов. Можно использовать буквы, цифры, дефис и подчёркивание."
    : create.error?.message;
  return <Box sx={{ fontFamily: "Roboto, Arial, sans-serif", fontVariantNumeric: "tabular-nums" }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
      <Typography variant="h5" component="h1">Линки</Typography>
      <Tooltip title="Обновить"><IconButton aria-label="Обновить" onClick={() => void report.refetch()}>
        <RefreshRounded />
      </IconButton></Tooltip>
    </Stack>
    <Paper variant="outlined" sx={{ ...card, p: 1.5, mb: 2 }}>
      <Stack component="form" onSubmit={submit} direction={{ xs: "column", sm: "row" }} gap={1.25}>
        <TextField fullWidth size="small" autoComplete="off" value={slug} placeholder="название" error={!!error}
          disabled={create.isPending}
          onChange={e => { setSlug(e.target.value); if (create.isError) create.reset(); }}
          slotProps={{
            input: { startAdornment: <InputAdornment position="start" sx={{ mr: 0.25 }}>
              <LinkRounded sx={{ mr: 1, display: { xs: "none", sm: "block" } }} />{host}/
            </InputAdornment> },
            htmlInput: { "aria-label": "Название ссылки", autoCapitalize: "none", spellCheck: false },
          }} />
        <Button type="submit" variant="contained" disabled={create.isPending || !slug.trim()} sx={{ px: 3, minHeight: 40 }}
          startIcon={create.isPending ? <CircularProgress size={16} /> : <AddRounded />}>Создать</Button>
      </Stack>
      {error && <Typography color="error" role="alert" variant="body2" sx={{ mt: 1 }}>{error}</Typography>}
    </Paper>
    {report.isError && <Alert severity="error" sx={{ mb: 2 }} action={
      <Button onClick={() => void report.refetch()}>Повторить</Button>}>Не удалось обновить статистику</Alert>}
    {report.isPending && <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress size={24} /></Box>}
    {report.data && !links.length && <Paper variant="outlined" sx={{ ...card, textAlign: "center", py: 6 }}>
      <LinkRounded color="primary" sx={{ fontSize: 36 }} />
      <Typography fontWeight={650}>Создайте первую ссылку</Typography>
      <Typography color="text.secondary" variant="body2">Здесь появятся QR-код и статистика переходов</Typography>
    </Paper>}
    {!!links.length && <Box sx={{ display: "grid", gap: 2, alignItems: "start",
      gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(236px, 28%) minmax(0, 1fr)" } }}>
      <Paper variant="outlined" sx={{ borderRadius: 1.5, minWidth: 0, overflow: "hidden" }}>
        <Stack direction="row" justifyContent="space-between" sx={{ px: 2, py: 1.5, fontSize: 13, color: "text.secondary" }}>
          <span>Ссылки · {links.length}</span><span>Переходы</span>
        </Stack>
        {links.length > 6 && <Box sx={{ px: 1.5, pb: 1 }}>
          <TextField size="small" fullWidth placeholder="Найти ссылку" value={search}
            slotProps={{ htmlInput: { "aria-label": "Найти ссылку" } }}
            onChange={e => setSearch(e.target.value)} />
        </Box>}
        <Box sx={{ maxHeight: { xs: 160, md: "62vh" }, overflowY: "auto", p: 0.75, pt: 0 }}>
          {results.map(link => <ListItemButton key={link.slug} selected={link.slug === current?.slug}
            onClick={() => select(link.slug)} aria-pressed={link.slug === current?.slug}
            sx={{ px: 1.25, py: 1.4, gap: 1, borderRadius: 1, fontSize: 14,
              "&.Mui-selected": { color: "primary.main", fontWeight: 650 } }}>
            <Box sx={{ flex: 1, overflowWrap: "anywhere" }}>/{link.slug}</Box>
            <strong>{number.format(link.total)}</strong>
          </ListItemButton>)}
          {!results.length && <Typography sx={{ p: 2 }} variant="body2">Ничего не найдено</Typography>}
        </Box>
      </Paper>
      {current && report.data && <Details key={current.slug} link={current} day={report.data.day} onDay={setDay} />}
    </Box>}
  </Box>;
}
