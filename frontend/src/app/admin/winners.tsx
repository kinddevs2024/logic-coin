import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import * as Crypto from "expo-crypto";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore";

import { useAdminSession } from "@/components/admin/admin-session";
import { RaffleWinnerSystemMessage } from "@/components/chat/raffle-winner-system-message";
import { playerProfileRoute } from "@/lib/player-profile-navigation";
import { parsePrizeCents, winnerAnnouncementsApi, type WinnerDraft, type WinnerRecipient } from "@/lib/winner-announcements";

const destinations = {
  both: "Канал и комьюнити",
  news: "Общий канал",
  community: "Комьюнити",
} as const;
const languages = { ru: "Русский", uz: "O‘zbekcha", en: "English" } as const;
type Destination = keyof typeof destinations;
type PreviewLanguage = keyof typeof languages;

export default function AdminWinnersScreen() {
  const { adminToken } = useAdminSession();
  const router = useRouter();
  const [destination, setDestination] = useState<Destination>("both");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [recipient, setRecipient] = useState<WinnerRecipient | null>(null);
  const [title, setTitle] = useState("");
  const [prizeType, setPrizeType] = useState<"cash" | "item">("cash");
  const [amount, setAmount] = useState("");
  const [prizeText, setPrizeText] = useState("");
  const [language, setLanguage] = useState<PreviewLanguage>("ru");
  const [notice, setNotice] = useState("");
  const operation = useRef<string | null>(null);
  const [previewTime] = useState(() => new Date().toISOString());
  const term = search.trim().replace(/^@/, "");

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term), 300);
    return () => clearTimeout(timer);
  }, [term]);

  const searchReady = !recipient && term === debounced && debounced.length >= 2;
  const recipients = useQuery({
    queryKey: ["admin", "winner-recipients", debounced, adminToken],
    queryFn: () => winnerAnnouncementsApi.recipients(debounced, adminToken),
    enabled: searchReady,
  });
  const history = useQuery({
    queryKey: ["admin", "winner-announcements", adminToken],
    queryFn: () => winnerAnnouncementsApi.list(adminToken),
  });
  const publish = useMutation({
    mutationFn: (draft: WinnerDraft) => winnerAnnouncementsApi.publish(draft, adminToken),
    onSuccess: ({ announcement }) => {
      operation.current = null;
      const target = announcement.destinations.length === 2 ? "both" : announcement.destinations[0]?.systemKey;
      setNotice(target ? `Опубликовано · ${destinations[target]}` : "Объявление опубликовано");
      setRecipient(null);
      setSearch("");
      setTitle("");
      setAmount("");
      setPrizeText("");
      void history.refetch();
    },
  });
  const cents = parsePrizeCents(amount);
  const valid = Boolean(recipient && title.trim() && (prizeType === "cash" ? cents !== null : prizeText.trim()));
  const changed = () => {
    operation.current = null;
    setNotice("");
    publish.reset();
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid || !recipient || publish.isPending) return;
    operation.current ??= Crypto.randomUUID();
    const targets: ("news" | "community")[] = destination === "both" ? ["news", "community"] : [destination];
    const base = { destinations: targets, operationId: operation.current, recipientId: recipient.id, raffleTitle: title.trim() };
    publish.mutate(prizeType === "cash" ? { ...base, prizeType, amountCents: cents! } : { ...base, prizeType, prizeText: prizeText.trim() });
  };
  const amountError = prizeType === "cash" && Boolean(amount.trim()) && cents === null;

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 1050, mx: "auto", minWidth: 0 }}>
      <Typography component="h1" variant="h5" fontWeight={750}>Объявить победителя</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.1fr) minmax(0,1fr)" }, alignItems: "start", gap: 2 }}>
        <Paper component="form" variant="outlined" onSubmit={submit} sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 2.5, minWidth: 0 }}>
          <Stack spacing={1.75}>
            <Autocomplete
              size="small"
              value={recipient}
              inputValue={search}
              options={searchReady ? recipients.data?.users ?? [] : recipient ? [recipient] : []}
              filterOptions={options => options}
              getOptionLabel={user => user.name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              loading={!recipient && term.length >= 2 && (!searchReady || recipients.isFetching)}
              loadingText="Ищем…"
              noOptionsText={term.length < 2 ? "Введи хотя бы 2 символа" : recipients.isError ? "Поиск недоступен" : "Никого не нашли"}
              disabled={publish.isPending}
              onInputChange={(_, value, reason) => {
                if (reason !== "input" && reason !== "clear") return;
                changed();
                setRecipient(null);
                setSearch(value.slice(0, 100));
              }}
              onChange={(_, user) => {
                changed();
                setRecipient(user);
                setSearch(user?.name ?? "");
              }}
              renderInput={params => <TextField {...params} label="Победитель" placeholder="Имя, @ник или код" />}
              renderOption={(props, user) => {
                const { key, ...optionProps } = props;
                return (
                  <Box component="li" key={user.id || key} {...optionProps} sx={{ gap: 1, justifyContent: "space-between" }}>
                    <Typography variant="body2">{user.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{user.username ? `@${user.username}` : user.referralCode}</Typography>
                  </Box>
                );
              }}
            />
            {searchReady && recipients.isError ? <Button size="small" onClick={() => void recipients.refetch()}>Повторить поиск</Button> : null}
            <TextField size="small" label="Розыгрыш" value={title} slotProps={{ htmlInput: { maxLength: 160 } }} disabled={publish.isPending}
              onChange={e => { changed(); setTitle(e.target.value); }} />
            <Box sx={{ display: "grid", gridTemplateColumns: "minmax(106px, .85fr) minmax(0, 1.15fr)", gap: 1 }}>
              <TextField select size="small" label="Приз" value={prizeType} disabled={publish.isPending}
                onChange={e => { changed(); setPrizeType(e.target.value as "cash" | "item"); }}>
                <MenuItem value="cash">Деньги</MenuItem>
                <MenuItem value="item">Другой приз</MenuItem>
              </TextField>
              {prizeType === "cash" ? <TextField key="cash" size="small" label="Сумма, $" value={amount} error={amountError}
                helperText={amountError ? "Введи сумму больше нуля, до двух знаков после запятой." : undefined}
                slotProps={{ htmlInput: { inputMode: "decimal", maxLength: 12 } }} disabled={publish.isPending}
                onChange={e => { changed(); setAmount(e.target.value); }} />
                : <TextField key="item" size="small" label="Название приза" value={prizeText} slotProps={{ htmlInput: { maxLength: 160 } }}
                  disabled={publish.isPending} onChange={e => { changed(); setPrizeText(e.target.value); }} />}
            </Box>
            <TextField select size="small" label="Публикация в" value={destination} disabled={publish.isPending}
              onChange={e => { changed(); setDestination(e.target.value as Destination); }}>
              {Object.entries(destinations).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
            </TextField>
            {publish.error ? <Alert severity="error">{publish.error instanceof Error ? publish.error.message : "Не удалось опубликовать."}</Alert> : null}
            {notice ? <Alert severity="success">{notice}</Alert> : null}
            <Button type="submit" variant="contained" size="medium" disabled={!valid || publish.isPending} sx={{ alignSelf: "flex-start" }}>
              {publish.isPending ? "Публикуем…" : "Опубликовать объявление"}
            </Button>
          </Stack>
        </Paper>
        <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 2.5, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1.5 }}>
            <Typography component="h2" variant="subtitle1" fontWeight={750}>Предпросмотр</Typography>
            <TextField select size="small" value={language} SelectProps={{ SelectDisplayProps: { "aria-label": "Язык предпросмотра" } }}
              onChange={e => setLanguage(e.target.value as PreviewLanguage)}>
              {Object.entries(languages).map(([key, label]) => <MenuItem key={key} value={key}>{label}</MenuItem>)}
            </TextField>
          </Stack>
          {recipient ? <RaffleWinnerSystemMessage
            event={{ kind: "raffle_winner", recipientId: recipient.id, recipientName: recipient.name, raffleTitle: title.trim(),
              ...(prizeType === "cash" ? (cents !== null ? { amountCents: cents } : {}) : { prizeText: prizeText.trim() }) }}
            createdAt={previewTime} onProfile={id => router.push(playerProfileRoute(id) as never)} language={language}
          /> : <Typography variant="body2" color="text.secondary">Выбери победителя, чтобы увидеть объявление.</Typography>}
        </Paper>
      </Box>
      <Accordion disableGutters variant="outlined" sx={{ borderRadius: "12px !important", bgcolor: "background.paper" }}>
        <AccordionSummary expandIcon={<ExpandMore />}><Typography fontWeight={650}>Последние публикации</Typography></AccordionSummary>
        <AccordionDetails>
          <Stack spacing={1.5}>
            {history.isPending ? <Typography variant="body2">Загружаем…</Typography> : null}
            {history.isError ? <Button onClick={() => void history.refetch()}>Повторить загрузку</Button> : null}
            {history.data?.items.length === 0 ? <Typography variant="body2" color="text.secondary">Объявлений пока нет.</Typography> : null}
            {history.data?.items.map(item => <Box key={item.id} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1 }}>
              <Typography variant="body2" fontWeight={650}>{item.recipientName} · {item.prizeType === "cash" ? `$${((item.amountCents ?? 0) / 100).toFixed(2)}` : item.prizeText}</Typography>
              <Typography variant="caption" color="text.secondary">{item.raffleTitle} · {new Date(item.createdAt).toLocaleDateString("ru-RU")}</Typography>
            </Box>)}
          </Stack>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
