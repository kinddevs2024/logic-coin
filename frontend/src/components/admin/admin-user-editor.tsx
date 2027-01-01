import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useRouter } from "expo-router";
import { useRef, useState, type ComponentProps } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { AppButton } from "@/components/buttons";
import { CopyTextInput as TextInput } from "@/components/localized-native";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { adminApi, request, type AdminUser } from "@/lib/api";
import { chatApi } from "@/lib/chat-api";
import { useAppStore } from "@/store/app-store";

const copy = {
  ru: {
    title: "Управление профилем", close: "Закрыть", back: "Назад", save: "Сохранить", retry: "Повторить",
    role: "Роль", currentRole: "Текущая роль", ban: "Блокировка входа", mute: "Сообщения", wallet: "Баланс", coins: "Coin за день", profile: "Профиль · JSON", chat: "Открыть личный чат",
    blocked: "Вход заблокирован", unblocked: "Вход разрешён", muted: "Запись запрещена, сообщения скрыты", unmuted: "Может писать",
    block: "Заблокировать профиль", unblock: "Разблокировать профиль", restrict: "Запретить и скрыть сообщения", restore: "Вернуть сообщения и доступ",
    banHelp: "Пользователь выйдет со всех устройств и не сможет войти в этот профиль.", muteHelp: "Все сообщения и комментарии пользователя будут скрыты. Их можно вернуть.",
    reason: "Причина", money: "Новый доступный баланс ($)", date: "Дата (ГГГГ-ММ-ДД)", delta: "Изменение coin, например −100 или +50",
    json: "Данные профиля", saved: "Сохранено", invalid: "Проверьте введённые значения.", invalidJson: "Проверьте формат JSON.",
    unavailable: "Действие недоступно для этого профиля.", failed: "Не удалось загрузить данные.", loading: "Загрузка…",
  },
  uz: {
    title: "Profilni boshqarish", close: "Yopish", back: "Orqaga", save: "Saqlash", retry: "Qayta urinish",
    role: "Rol", currentRole: "Joriy rol", ban: "Kirishni bloklash", mute: "Xabarlar", wallet: "Balans", coins: "Kunlik coin", profile: "Profil · JSON", chat: "Shaxsiy chatni ochish",
    blocked: "Kirish bloklangan", unblocked: "Kirishga ruxsat berilgan", muted: "Yozish taqiqlangan, xabarlar yashirilgan", unmuted: "Xabar yoza oladi",
    block: "Profilni bloklash", unblock: "Profilni blokdan chiqarish", restrict: "Taqiqlash va xabarlarni yashirish", restore: "Xabarlar va ruxsatni tiklash",
    banHelp: "Foydalanuvchi barcha qurilmalardan chiqadi va bu profilga kira olmaydi.", muteHelp: "Xabarlar va izohlar yashiriladi. Ularni tiklash mumkin.",
    reason: "Sabab", money: "Yangi mavjud balans ($)", date: "Sana (YYYY-MM-DD)", delta: "Coin o‘zgarishi, masalan −100 yoki +50",
    json: "Profil ma’lumotlari", saved: "Saqlandi", invalid: "Kiritilgan qiymatlarni tekshiring.", invalidJson: "JSON formatini tekshiring.",
    unavailable: "Bu profil uchun amal mavjud emas.", failed: "Ma’lumotlarni yuklab bo‘lmadi.", loading: "Yuklanmoqda…",
  },
  en: {
    title: "Manage profile", close: "Close", back: "Back", save: "Save", retry: "Retry",
    role: "Role", currentRole: "Current role", ban: "Sign-in access", mute: "Messages", wallet: "Balance", coins: "Daily coin", profile: "Profile · JSON", chat: "Open direct chat",
    blocked: "Sign-in blocked", unblocked: "Sign-in allowed", muted: "Posting blocked, messages hidden", unmuted: "Can post",
    block: "Block profile", unblock: "Unblock profile", restrict: "Restrict and hide messages", restore: "Restore messages and posting",
    banHelp: "The user will be signed out on every device and will be unable to sign in to this profile.", muteHelp: "The user’s messages and comments will be hidden. You can restore them later.",
    reason: "Reason", money: "New available balance ($)", date: "Date (YYYY-MM-DD)", delta: "Coin adjustment, e.g. −100 or +50",
    json: "Profile data", saved: "Saved", invalid: "Check the values you entered.", invalidJson: "Check the JSON format.",
    unavailable: "This action is unavailable for this profile.", failed: "Could not load data.", loading: "Loading…",
  },
};

const roles = { user: "User", manager: "Manager", admin: "Administrator", owner: "Owner" } as const;

type Section = "role" | "ban" | "mute" | "wallet" | "coins" | "profile";
const actions: { key: Section; icon: ComponentProps<typeof Ionicons>["name"] }[] = [
  { key: "role", icon: "shield-outline" },
  { key: "ban", icon: "lock-closed-outline" },
  { key: "mute", icon: "chatbubble-ellipses-outline" },
  { key: "wallet", icon: "wallet-outline" },
  { key: "coins", icon: "diamond-outline" },
  { key: "profile", icon: "code-slash-outline" },
];

function profileFields(user: AdminUser) {
  return {
    name: user.name,
    username: user.username ?? null,
    ...(user.countryCode ? { countryCode: user.countryCode } : {}),
    avatarUrl: user.avatarUrl ?? "",
    preferences: user.preferences,
  };
}

function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(day + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

type Props = {
  user: AdminUser;
  token: string;
  onClose: () => void;
  onChanged?: (user: AdminUser | null) => void;
};

export function AdminUserEditor({ user, token, onClose, onChanged }: Props) {
  const { language } = useTranslation();
  const c = copy[language];
  const theme = useAppTheme();
  const router = useRouter();
  const client = useQueryClient();
  const ownId = useAppStore(state => state.user.id);
  const ownRole = useAppStore(state => state.user.role);
  const [current, setCurrent] = useState(user);
  const [section, setSection] = useState<Section | null>(null);
  const [role, setRole] = useState<AdminUser["role"]>(user.role);
  const [value, setValue] = useState("");
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const operation = useRef<string | null>(null);
  const id = current._id;
  const base = `/admin/users/${encodeURIComponent(id)}`;
  const canEditRole = id !== ownId && (ownRole === "owner" || (ownRole === "admin" && current.role !== "owner"));
  const canBan = id !== ownId && current.role !== "owner" && (current.role !== "admin" || ownRole === "owner");
  const canMute = id !== ownId && current.role !== "owner" && current.role !== "admin";
  const banKey = ["admin", "user-ban", id, token] as const;
  const muteKey = ["admin", "user-chat-restriction", id, token] as const;
  const ban = useQuery({ queryKey: banKey, queryFn: () => adminApi.banStatus(id, token), enabled: canBan });
  const mute = useQuery({ queryKey: muteKey, queryFn: () => adminApi.chatRestriction(id, token), enabled: canMute });
  const scores = useQuery({
    queryKey: ["admin", "profile-day-coins", id, token, day],
    queryFn: () => request<{ day: string; today: string; total: number }>(base + "/day-coins" + (day ? `?day=${encodeURIComponent(day)}` : ""), { token }),
    enabled: section === "coins" && (day === "" || validDay(day)),
    retry: false,
  });

  function reset(next: Section | null) {
    setSection(next);
    setRole(current.role);
    setError("");
    setNotice("");
    setReason("");
    setDay("");
    setValue(next === "profile" ? JSON.stringify(profileFields(current), null, 2)
      : next === "wallet" ? String(Number(((current.wallet?.availableUnits ?? 0) / 100).toFixed(6))) : "");
    operation.current = null;
  }

  function post<T>(path: string, method: "POST" | "PATCH", data: object) {
    return request<T>(base + path, { token, method, body: JSON.stringify(data) });
  }

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : c.failed); }
    finally { inFlight.current = false; setBusy(false); }
  }

  function changeValue(update: (text: string) => void) {
    return (text: string) => { operation.current = null; setError(""); update(text); };
  }

  async function save() {
    if (!section || reason.trim().length < 3) return;
    await run(async () => {
      const note = reason.trim();
      operation.current ??= Crypto.randomUUID();
      const adjustment = { reason: note, operationId: operation.current };
      let latest: AdminUser | undefined;
      if (section === "role" && canEditRole && role !== current.role && (role !== "owner" || ownRole === "owner")) {
        latest = (await adminApi.changeRole(id, { role, expectedRole: current.role, reason: note }, token)).user;
      } else if (section === "ban" && ban.data && canBan) {
        if (ban.data.banned) {
          await adminApi.unbanUser(id, note, token);
          client.setQueryData(banKey, { banned: false, reason: null, deviceCount: 0, ipCount: 0 });
        } else {
          const result = await post<{ banned: boolean; deviceCount: number; ipCount: number }>("/ban", "POST", { reason: note, scope: "account" });
          client.setQueryData(banKey, { ...result, reason: note });
        }
      } else if (section === "mute" && mute.data && canMute) {
        const result = await adminApi.setChatRestriction(id, !mute.data.restricted, note, token);
        client.setQueryData(muteKey, result);
      } else if (section === "wallet") {
        const amount = value.trim().replace(",", ".");
        if (!/^\d+(?:\.\d{1,6})?$/.test(amount)) throw new Error(c.invalid);
        await post("/wallet", "PATCH", {
          ...adjustment, availableUnits: Number((Number(amount) * 100).toFixed(4)), expectedUnits: current.wallet?.availableUnits ?? 0,
        });
      } else if (section === "coins" && scores.data) {
        const delta = Number(value.trim().replace("−", "-"));
        if (!/^[+−-]?\d+$/.test(value.trim()) || !Number.isInteger(delta) || !delta || Math.abs(delta) > 1_000_000) throw new Error(c.invalid);
        await post("/day-coins", "POST", { ...adjustment, day: scores.data.day, delta });
        void client.invalidateQueries({ queryKey: ["admin", "profile-day-coins", id] });
      } else if (section === "profile") {
        let fields: unknown;
        try { fields = JSON.parse(value); } catch { throw new Error(c.invalidJson); }
        if (!fields || typeof fields !== "object" || Array.isArray(fields) || Object.keys(fields).some(key => !["name", "username", "countryCode", "avatarUrl", "preferences"].includes(key)))
          throw new Error(c.invalidJson);
        const result = await adminApi.editUser(id, {
          expectedUpdatedAt: current.updatedAt, reason: note,
          profile: { ...fields, email: current.email, wallet: { availableUnits: current.wallet?.availableUnits ?? 0 }, coins: { balance: current.coins?.balance ?? 0 } },
        }, token);
        latest = result.user;
      } else return;
      if (!latest) latest = (await adminApi.userDetails(id, token).catch(() => null))?.user;
      if (latest) setCurrent(latest);
      onChanged?.(latest ?? current);
      reset(null);
      setNotice(c.saved);
    });
  }

  function startChat() {
    void run(async () => {
      const room = await chatApi.direct(token, id);
      onClose();
      router.push({ pathname: "/messages", params: { chat: room.id } } as never);
    });
  }

  const actionText = section === "ban" ? ban.data?.banned ? c.unblock : c.block
    : section === "mute" ? mute.data?.restricted ? c.restore : c.restrict : c.save;
  const statusQuery = section === "ban" ? ban : section === "mute" ? mute : section === "coins" ? scores : null;
  const inputStyle = [styles.input, { color: String(theme.text), borderColor: theme.border, backgroundColor: theme.surface }];
  const statuses = { ban: canBan ? ban.data ? ban.data.banned ? c.blocked : c.unblocked : c.loading : c.unavailable,
    mute: canMute ? mute.data ? mute.data.restricted ? c.muted : c.unmuted : c.loading : c.unavailable,
    wallet: `$${((current.wallet?.availableUnits ?? 0) / 100).toFixed(2)}`, coins: undefined, profile: undefined };

  return (
    <Modal transparent visible onRequestClose={() => { if (!busy) onClose(); }}>
      <View style={styles.backdrop}>
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
          <View style={styles.header}>
            {section ? <Pressable accessibilityRole="button" accessibilityLabel={c.back} disabled={busy} onPress={() => reset(null)} style={styles.iconButton}>
              <Ionicons name="chevron-back" size={22} color={String(theme.text)} />
            </Pressable> : null}
            <View style={styles.heading}>
              <AppText variant="heading">{section ? c[section] : c.title}</AppText>
              <AppText variant="caption" muted numberOfLines={1}>{current.name}</AppText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={c.close} disabled={busy} onPress={onClose} style={styles.iconButton}>
              <Ionicons name="close" size={24} color={String(theme.textMuted)} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {section === null ? <>
              {actions.map(({ key, icon }) => (
                <Pressable key={key} accessibilityRole="button" accessibilityLabel={c[key]} disabled={busy || (key === "role" && !canEditRole) || (key === "ban" && !canBan) || (key === "mute" && !canMute)}
                  onPress={() => reset(key)} style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.primarySoft : theme.surface, borderColor: theme.border }]}>
                  <Ionicons name={icon} size={21} color={String(key === "ban" || key === "mute" ? theme.textMuted : theme.primary)} />
                  <View style={styles.heading}><AppText variant="label">{c[key]}</AppText>{key === "role" ? <AppText variant="caption" muted>{roles[current.role]}</AppText> : null}{(key === "role" ? null : statuses[key]) ? <AppText variant="caption" muted>{(key === "role" ? null : statuses[key])}</AppText> : null}</View>
                  <Ionicons name="chevron-forward" size={17} color={String(theme.textMuted)} />
                </Pressable>
              ))}
              {id !== ownId ? <AppButton icon="chatbubble-outline" variant="secondary" loading={busy} onPress={startChat}>{c.chat}</AppButton> : null}
              {notice ? <AppText accessibilityLiveRegion="polite" color={String(theme.success)}>{notice}</AppText> : null}
            </> : <>
              {section === "role" ? <>
                <AppText variant="label">{c.currentRole}: {roles[current.role]}</AppText>
                {Object.entries(roles).filter(([key]) => key !== "owner" || ownRole === "owner").map(([key, label]) => (
                  <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: role === key }}
                    disabled={busy} onPress={() => setRole(key as AdminUser["role"])}
                    style={[styles.row, { backgroundColor: role === key ? theme.primarySoft : theme.surface, borderColor: theme.border }]}>
                    <AppText>{label}</AppText>
                  </Pressable>
                ))}
              </> : null}
              {section === "ban" && !ban.data?.banned ? <AppText muted>{c.banHelp}</AppText> : null}
              {section === "mute" && !mute.data?.restricted ? <AppText muted>{c.muteHelp}</AppText> : null}
              {section === "coins" ? <>
                <AppText variant="label">{c.date}</AppText>
                {Platform.OS === "web"
                  ? <input type="date" aria-label={c.date} max={scores.data?.today} disabled={busy} value={day || scores.data?.day || ""} onChange={event => changeValue(setDay)(event.target.value)}
                    style={{ minWidth: 0, minHeight: 44, borderRadius: 12, padding: "8px 12px", color: String(theme.text), border: `1px solid ${String(theme.border)}`, backgroundColor: String(theme.surface) }} />
                  : <TextInput accessibilityLabel={c.date} style={inputStyle} value={day || scores.data?.day || ""} onChangeText={changeValue(setDay)} maxLength={10} editable={!busy} autoCorrect={false} />}
                {scores.data ? <AppText variant="label">{scores.data.total.toLocaleString()} coin</AppText> : null}
              </> : null}
              {statusQuery?.isError ? <>
                <AppText accessibilityRole="alert" color={String(theme.danger)}>{statusQuery.error?.message ?? c.failed}</AppText>
                <AppButton variant="ghost" disabled={busy} onPress={() => void statusQuery.refetch()}>{c.retry}</AppButton>
              </> : null}
              {section === "wallet" || section === "coins" || section === "profile" ? <>
                <AppText variant="label">{section === "wallet" ? c.money : section === "coins" ? c.delta : c.json}</AppText>
                <TextInput accessibilityLabel={section === "wallet" ? c.money : section === "coins" ? c.delta : c.json}
                  value={value} onChangeText={changeValue(setValue)} editable={!busy} multiline={section === "profile"}
                  autoCapitalize="none" autoCorrect={false} keyboardType={section === "wallet" ? "decimal-pad" : "default"}
                  style={[inputStyle, section === "profile" && styles.json]} />
              </> : null}
              <TextInput accessibilityLabel={c.reason} placeholder={c.reason} placeholderTextColor={String(theme.textMuted)}
                value={reason} onChangeText={changeValue(setReason)} editable={!busy} maxLength={180} style={inputStyle} />
              <AppButton variant={(section === "ban" && !ban.data?.banned) || (section === "mute" && !mute.data?.restricted) ? "danger" : "primary"}
                loading={busy} disabled={reason.trim().length < 3 || (section === "role" && (!canEditRole || role === current.role)) || Boolean(statusQuery && !statusQuery.data)}
                onPress={() => void save()}>{actionText}</AppButton>
            </>}
            {error ? <AppText accessibilityRole="alert" color={String(theme.danger)}>{error}</AppText> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0009", padding: 14 },
  panel: { width: "100%", maxWidth: 500, maxHeight: "91%", borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, padding: 16 },
  heading: { flex: 1, minWidth: 0, gap: 3 },
  iconButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  body: { padding: 14, paddingTop: 0, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: StyleSheet.hairlineWidth, padding: 12, minHeight: 56, borderRadius: 14 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 46, fontSize: 16 },
  json: { minHeight: 165, maxHeight: 300, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", textAlignVertical: "top" },
});
