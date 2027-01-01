import { Dialog, DialogContent } from "@mui/material";
import { AdminDisclosure } from "@/components/admin/admin-disclosure.web";
import { useUiCopy , CopyTextInput as TextInput } from "@/components/localized-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {StyleSheet, Switch, View} from "react-native";

import { useAdminSession } from "@/components/admin/admin-session";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { GlassSurface } from "@/components/glass-surface";
import { useAppTheme } from "@/hooks/use-app-theme";
import { adminApi, type AdminGame, type AdminGameInput } from "@/lib/api";

const fresh = (): AdminGameInput => ({ key: "", slug: "", title: { ru: "", en: "", uz: "" }, description: { ru: "", en: "", uz: "" }, icon: "game-controller-outline", color: "#007A57", engine: "native", enabled: false, practiceEnabled: true, challengeEnabled: false, sortOrder: 0, difficulty: "medium", scoring: { higherIsBetter: true, maxCoins: 1000 } });

export default function AdminGamesScreen() {
  const { copyText, copyContent } = useUiCopy();
  const { adminToken } = useAdminSession();
  const theme = useAppTheme();
  const client = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminGameInput>(fresh);
  const [message, setMessage] = useState("");
  const games = useQuery({ queryKey: ["admin", "games"], queryFn: () => adminApi.games(adminToken) });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["admin", "games"] });
    await client.invalidateQueries({ queryKey: ["games"] });
  };
  const save = useMutation({
    mutationFn: () => {
      if (editing) { const { key: _key, ...patch } = draft; return adminApi.updateGame(editing, patch, adminToken); }
      return adminApi.createGame(draft, adminToken);
    },
    onSuccess: async () => { await refresh(); setMessage("Сохранено"); },
    onError: error => setMessage(error instanceof Error ? error.message : "Не удалось сохранить"),
  });
  const archive = useMutation({ mutationFn: (key: string) => adminApi.archiveGame(key, adminToken), onSuccess: async () => { await refresh(); setMessage("Игра снята с публикации. История сохранена."); }, onError: error => setMessage(error instanceof Error ? error.message : "Не удалось убрать игру") });
  const select = (game: AdminGame) => {
    setEditing(game.key);
    setEditorOpen(true);
    setDraft({ ...fresh(), key: game.key, slug: game.slug, title: game.titleI18n ?? { ru: game.title, en: game.title, uz: game.title }, description: game.descriptionI18n ?? { ru: game.description, en: game.description, uz: game.description }, icon: game.icon, color: game.color, engine: game.engine, difficulty: game.difficulty, enabled: game.enabled ?? true, practiceEnabled: game.practiceEnabled, challengeEnabled: game.challengeEnabled, sortOrder: game.sortOrder ?? 0, scoring: game.scoring, clientPath: game.clientPath ?? undefined, assetPath: game.assetPath ?? undefined });
    setMessage("");
  };
  const field = (label: string, value: string, change: (value: string) => void, editable = true) => <View style={styles.field}><AppText variant="caption">{copyContent(label)}</AppText><TextInput accessibilityLabel={copyText(label)} value={value} editable={editable} onChangeText={change} style={[styles.input, { color: theme.text, borderColor: theme.border }]} /></View>;
  const busy = save.isPending || archive.isPending;
  return <View style={styles.page}>
    <AdminPageHeader title="Игры" description="Каталог с сервера. Новая механика требует публикации совместимого обновления кода." />
    <AppButton onPress={() => { setEditing(null); setDraft(fresh()); setMessage(""); setEditorOpen(true); }}>{copyText("Добавить игру")}</AppButton>
    {games.isPending ? <AppText>{copyText("Загрузка…")}</AppText> : null}
    {games.isError ? <AppText>{copyContent(games.error.message)}</AppText> : null}
    <View style={styles.catalog}>
      {games.data?.map(game => (
        <GlassSurface key={game.key} style={styles.gameRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="label">{copyContent(game.title)}</AppText>
            <AppText variant="caption" muted>{copyContent(game.enabled === false ? "Не опубликована" : "Опубликована")}</AppText>
          </View>
          <AppButton compact variant="secondary" disabled={busy} onPress={() => select(game)}>{copyText("Редактировать")}</AppButton>
        </GlassSurface>
      ))}
    </View>
    <Dialog open={editorOpen} onClose={() => { if (!busy) setEditorOpen(false); }} fullWidth maxWidth="sm" slotProps={{ paper: { "aria-label": copyText("Редактор игры") } }}>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <AppText variant="heading">{copyContent(editing ? "Редактирование" : "Новая игра")}</AppText>
        <AppButton compact variant="ghost" disabled={busy} onPress={() => setEditorOpen(false)}>{copyText("Закрыть")}</AppButton>
      </View>
      {field("Ключ игры", draft.key, key => setDraft(d => ({ ...d, key, slug: key })), !editing)}
      {field("Адрес в каталоге", draft.slug, slug => setDraft(d => ({ ...d, slug })))}
      <AdminDisclosure title={copyText("Названия и описания")}>
{(["ru", "en", "uz"] as const).map(language => <View key={language} style={styles.field}>
        {field(`Название (${language})`, draft.title[language], value => setDraft(d => ({ ...d, title: { ...d.title, [language]: value } })))}
        {field(`Описание (${language})`, draft.description[language], value => setDraft(d => ({ ...d, description: { ...d.description, [language]: value } })))}
      </View>)}
</AdminDisclosure>
      {field("Иконка", draft.icon, icon => setDraft(d => ({ ...d, icon })))}
      {field("Цвет HEX", draft.color, color => setDraft(d => ({ ...d, color })))}
      {field("Порядок", String(draft.sortOrder ?? 0), value => setDraft(d => ({ ...d, sortOrder: Number(value) || 0 })))}
      <View style={styles.toggle}><AppText>{copyText("Веб-движок")}</AppText><Switch value={draft.engine === "webview"} onValueChange={value => setDraft(d => ({ ...d, engine: value ? "webview" : "native" }))} /></View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {(["easy", "medium", "hard"] as const).map(difficulty => <AppButton key={difficulty} compact
          variant={draft.difficulty === difficulty ? "primary" : "secondary"} onPress={() => setDraft(d => ({ ...d, difficulty }))}>
          {copyContent(({ easy: "Легко", medium: "Средне", hard: "Сложно" })[difficulty])}
        </AppButton>)}
      </View>
      {field("Максимальная награда челленджа", String(draft.scoring?.maxCoins ?? 1000), value => setDraft(d => ({ ...d, scoring: { higherIsBetter: d.scoring?.higherIsBetter ?? true, maxCoins: Math.max(1, Math.min(1000, Number(value) || 1)) } })))}
      <View style={styles.toggle}><AppText>{copyText("Больше счёт — лучше")}</AppText><Switch value={draft.scoring?.higherIsBetter ?? true} onValueChange={higherIsBetter => setDraft(d => ({ ...d, scoring: { maxCoins: d.scoring?.maxCoins ?? 1000, higherIsBetter } }))} /></View>
      {field("Путь игрового экрана", draft.clientPath ?? "", clientPath => setDraft(d => ({ ...d, clientPath })))}
      {field("Путь изображения", draft.assetPath ?? "", assetPath => setDraft(d => ({ ...d, assetPath })))}
      {(["enabled", "practiceEnabled", "challengeEnabled"] as const).map(key => <View key={key} style={styles.toggle}><AppText>{copyContent(({ enabled: "Опубликована", practiceEnabled: "Обычная игра", challengeEnabled: "Челленджи" })[key])}</AppText><Switch accessibilityLabel={copyText(key)} value={Boolean(draft[key])} onValueChange={value => setDraft(d => ({ ...d, [key]: value }))} /></View>)}
      {message ? <AppText accessibilityRole="alert">{copyContent(message)}</AppText> : null}
      <AppButton loading={save.isPending} disabled={busy || !draft.key || Object.values(draft.title).some(value => !value.trim())} onPress={() => save.mutate()}>{copyText("Сохранить")}</AppButton>
      {editing ? <AppButton disabled={busy} onPress={() => archive.mutate(editing)}>{copyText("Убрать из каталога (сохранить историю)")}</AppButton> : null}
      </DialogContent>
    </Dialog>
  </View>;
}
const styles = StyleSheet.create({ page: { gap: 16 }, catalog: { gap: 8 }, gameRow: { padding: 12, borderRadius: 12, gap: 10, flexDirection: "row", alignItems: "center", flexWrap: "wrap" }, field: { gap: 6 }, input: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12 }, toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" } });
