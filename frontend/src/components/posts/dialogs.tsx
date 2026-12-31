import { chatApi } from "@/lib/chat-api";
import { useAppStore } from "@/store/app-store";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as Clipboard from "expo-clipboard";
import {
  api,
  preview,
  postLink,
  type Audience,
  type Draft,
  type Entry,
  type Note,
  type Person,
} from "./api";
import { age, type Translate } from "./copy";
import { bodyText } from "./rich-text";
import { usePhoto } from "./cards";
import {
  ActionButton,
  Face,
  Field,
  Round,
  Sheet,
  styles as s,
  useUI,
  useViewer,
  type Icon,
} from "./controls";

type DialogProps = { post: Entry; close: () => void; changed: () => void; staff: boolean };
export function errorText(e: unknown, t: Translate) {
  const code = (e as { code?: string })?.code;
  if (code === "invalid_content") return t("invalid");
  if (code === "followers_only") return t("audienceError");
  if (code === "bad_image") return t("imageError");
  if (code === "post_missing") return t("unavailable");
  if (code === "restricted" || code === "not_author") return t("restricted");
  return t("writeError");
}
function useWork() {
  const { h, t } = useUI(),
    [busy, setBusy] = useState(false),
    [message, error] = useState(""),
    running = useRef(false);
  async function run(fn: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    error("");
    try {
      await fn();
    } catch (e) {
      error(errorText(e, t));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    error,
    notice: message ? (
      <Text accessibilityLiveRegion="polite" style={{ color: h.danger, fontSize: 14 }}>
        {message}
      </Text>
    ) : null,
  };
}
export function Editor({
  post,
  close,
  done,
}: {
  post?: Entry;
  close: () => void;
  done: (id: string, audience: Audience) => void;
}) {
  const { t, h } = useUI(),
    { run, busy, error, notice } = useWork();
  const [text, write] = useState(() => (post ? bodyText(post) : ""));
  const [audience, setAudience] = useState<Audience>(post?.audience ?? "public");
  const [choose, setChoose] = useState(false);
  const levels: Audience[] = ["public", "followers", "recipients"];
  const symbols: Record<Audience, Icon> = {
    public: "earth-outline",
    followers: "people-outline",
    recipients: "lock-closed-outline",
  };
  const label = (key: Audience) => t(key === "followers" ? "fans" : key);
  const [image, setImage] = useState<Draft["image"]>(undefined);
  const original = usePhoto(post);
  const source = image === undefined ? original.data : image ? "data:image/jpeg;base64," + image : null;
  const attach = () =>
    run(async () => {
      try {
        const selected = await Picker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 1,
        });
        if (selected.canceled) return;
        const a = selected.assets[0],
          resize =
            Math.max(a.width, a.height) > 1600
              ? [{ resize: a.width > a.height ? { width: 1600 } : { height: 1600 } }]
              : [];
        const photo = await manipulateAsync(a.uri, resize, {
          base64: true,
          compress: 0.88,
          format: SaveFormat.JPEG,
        });
        if (!photo.base64 || photo.base64.length > 7_000_000) throw new Error();
        setImage(photo.base64);
      } catch {
        error(t("imageError"));
      }
    });
  const submit = () =>
    run(async () => {
      const body: Draft = { text: text.trim(), audience, image };
      const result = await api<{ id: string }>(
        post ? "/" + post.id : "/",
        post ? "PATCH" : "POST",
        body,
      );
      done(result.id, audience);
    });
  return (
    <Sheet
      title={post ? t("edit") : t("create")}
      close={close}
      busy={busy}
      footer={
        <View style={{ gap: 8 }}>
          {notice}
          <ActionButton
            title={post ? t("save") : t("publish")}
            click={submit}
            primary
            disabled={!text.trim() || busy}
          />
        </View>
      }
    >
      <Field
        accessibilityLabel={t("placeholder")}
        placeholder={t("placeholder")}
        value={text}
        onChangeText={write}
        maxLength={3000}
        multiline
        textAlignVertical="top"
        style={{
          borderWidth: 0,
          minHeight: 119,
          maxHeight: 210,
          color: h.text,
          fontSize: 18,
          lineHeight: 25,
          backgroundColor: "transparent",
          paddingHorizontal: 3,
        }}
      />
      {source ? (
        <View>
          <Image
            source={{ uri: source }}
            resizeMode="contain"
            style={{ width: "100%", height: 174, borderRadius: 15, backgroundColor: h.surfaceMuted }}
          />
          <View style={{ position: "absolute", top: 6, right: 6 }}>
            <Round label={t("removeImage")} name="close" click={() => setImage(null)} />
          </View>
        </View>
      ) : null}
      <View style={[s.spread, { paddingVertical: 2 }]}>
        <Pressable
          onPress={attach}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t("photo")}
          style={[s.row, { minHeight: 44, paddingHorizontal: 3, gap: 6 }]}
        >
          <Ionicons name="images-outline" size={23} color={String(h.primary)} />
          <Text style={[s.label, { color: h.primary }]}>{t("image")}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("privacy")}
          accessibilityState={{ expanded: choose }}
          onPress={() => setChoose(!choose)}
          style={[
            s.row,
            {
              gap: 6,
              paddingHorizontal: 12,
              minHeight: 40,
              borderRadius: 22,
              backgroundColor: h.primarySoft,
              flexShrink: 1,
            },
          ]}
        >
          <Ionicons name={symbols[audience]} size={17} color={String(h.primary)} />
          <Text
            numberOfLines={1}
            style={{ fontWeight: "600", fontSize: 14, color: h.primary, flexShrink: 1 }}
          >
            {label(audience)}
          </Text>
          <Ionicons name={choose ? "chevron-up" : "chevron-down"} size={15} color={String(h.primary)} />
        </Pressable>
      </View>
      {choose && (
        <View style={{ borderRadius: 19, backgroundColor: h.surfaceMuted, padding: 8 }}>
          <Text style={[s.small, { color: h.textMuted, paddingHorizontal: 9, paddingTop: 5 }]}>
            {t("privacy")}
          </Text>
          {levels.map((level) => (
            <Pressable
              key={level}
              accessibilityRole="radio"
              accessibilityState={{ checked: level === audience }}
              accessibilityLabel={label(level)}
              onPress={() => {
                setAudience(level);
                setChoose(false);
              }}
              style={[s.row, { paddingHorizontal: 8, minHeight: 44 }]}
            >
              <Ionicons name={symbols[level]} size={20} color={String(h.text)} />
              <Text style={{ color: h.text, flex: 1, fontSize: 15 }}>{label(level)}</Text>
              {level === audience && <Ionicons name="checkmark" size={21} color={String(h.primary)} />}
            </Pressable>
          ))}
        </View>
      )}
      {audience === "recipients" && (
        <Text style={{ fontSize: 14, lineHeight: 19, color: h.textMuted }}>{t("privateHint")}</Text>
      )}
    </Sheet>
  );
}
export function Comments({
  post,
  close,
  changed,
  staff,
  visit,
}: DialogProps & { visit: (id: string) => void }) {
  const { h, t } = useUI(),
    { run, busy, notice } = useWork();
  const [text, write] = useState(""),
    [edit, setEdit] = useState(""),
    [remove, setRemove] = useState("");
  const path = "/" + post.id + "/comments";
  const viewer = useViewer();
  const notes = useInfiniteQuery({
    queryKey: ["social-comments", viewer, post.id],
    initialPageParam: "",
    queryFn: ({ pageParam }) =>
      api<{ items: Note[]; before: string | null }>(path + (pageParam ? "?before=" + pageParam : "")),
    getNextPageParam: (last) => last.before,
    retry: 1,
  });
  const submit = () =>
    run(async () => {
      await api(path + (edit ? "/" + edit : ""), edit ? "PATCH" : "POST", { text: text.trim() });
      write("");
      setEdit("");
      changed();
      await notes.refetch();
    });
  const del = () =>
    run(async () => {
      await api(path + "/" + remove, "DELETE");
      if (edit === remove) {
        setEdit("");
        write("");
      }
      setRemove("");
      changed();
      await notes.refetch();
    });

  const input = useRef<import("react-native").TextInput>(null);
  const [focus, focusInput] = useState(0);
  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);
  const icon = (name: Icon, label: string, action: () => void, danger = false) => (
    <Pressable
      onPress={action}
      disabled={busy}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : 1,
        paddingHorizontal: 8,
        height: 36,
        justifyContent: "center",
      })}
    >
      <Ionicons name={name} size={18} color={String(danger ? h.danger : h.textMuted)} />
    </Pressable>
  );
  return (
    <Sheet
      title={t("comments")}
      tall
      close={close}
      busy={busy}
      footer={
        <View style={{ gap: 6 }}>
          {notice}
          <View style={[s.row, { gap: 7 }]}>
            {edit
              ? icon("close", t("cancel"), () => {
                  setEdit("");
                  write("");
                })
              : null}
            <Field
              inputRef={input}
              placeholder={t("comment")}
              value={text}
              maxLength={1200}
              multiline
              onChangeText={write}
              style={{ flex: 1, maxHeight: 116, borderRadius: 24, borderWidth: 0 }}
            />
            <Round
              label={t("send")}
              name={edit ? "checkmark" : "arrow-up"}
              active
              click={submit}
              disabled={busy || !text.trim()}
            />
          </View>
        </View>
      }
    >
      {notes.isLoading ? (
        <ActivityIndicator color={String(h.primary)} />
      ) : notes.isError ? (
        <ActionButton title={t("retry")} click={() => void notes.refetch()} />
      ) : null}
      {!notes.data?.pages[0]?.items.length && !notes.isLoading && !notes.isError && (
        <View style={{ alignItems: "center", paddingTop: 65, gap: 12 }}>
          <Ionicons name="chatbubbles-outline" size={38} color={String(h.primary)} />
          <Text style={{ color: h.textMuted, fontSize: 15 }}>{t("first")}</Text>
        </View>
      )}
      {notes.data?.pages
        .flatMap((p) => p.items)
        .map((n) => (
          <View key={n.id} style={[s.row, { alignItems: "flex-start", gap: 9 }]}>
            <Pressable onPress={() => visit(n.author.id)}>
              <Face person={n.author} size={33} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Pressable onPress={() => visit(n.author.id)} style={[s.row, { gap: 7 }]}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 13,
                    lineHeight: 17,
                    color: h.text,
                    fontWeight: "700",
                    flexShrink: 1,
                  }}
                >
                  {n.author.name}
                </Text>
                <Text style={[s.small, { color: h.textMuted }]}>
                  {n.edited ? t("edited") + " · " : ""}
                  {age(n.createdAt, t)}
                </Text>
              </Pressable>
              <Text selectable style={{ color: h.text, fontSize: 17, lineHeight: 23 }}>
                {n.text}
              </Text>
              {remove === n.id ? (
                <View style={s.wrap}>
                  <Text style={{ color: h.text, fontSize: 14 }}>{t("confirmNote")}</Text>
                  {icon("trash", t("remove"), del, true)}
                  {icon("close", t("cancel"), () => setRemove(""))}
                </View>
              ) : (
                <View style={[s.row, { gap: 4, marginLeft: -8 }]}>
                  {icon("arrow-undo-outline", t("reply"), () => {
                    setEdit("");
                    write("@" + (n.author.username || n.author.name) + " ");
                    focusInput((n) => n + 1);
                  })}
                  {n.own &&
                    icon("create-outline", t("edit"), () => {
                      setEdit(n.id);
                      write(n.text);
                      focusInput((n) => n + 1);
                    })}
                  {(n.own || post.own || staff) &&
                    icon("trash-outline", t("remove"), () => setRemove(n.id), true)}
                </View>
              )}
            </View>
          </View>
        ))}
      {notes.hasNextPage && (
        <ActionButton
          title={t("more")}
          click={() => void notes.fetchNextPage()}
          disabled={notes.isFetching}
        />
      )}
    </Sheet>
  );
}
export function ShareSheet({
  post,
  close,
}: {
  post: Pick<Entry, "id" | "audience">;
  close: () => void;
}) {
  const { h, t } = useUI(),
    { busy, notice, run } = useWork(),
    viewer = useViewer();
  const [term, setTerm] = useState(""),
    [q, query] = useState(""),
    [sent, setSent] = useState<string[]>([]),
    [copied, copy] = useState(false);
  type Room = {
    id: string;
    title: string;
    kind: "direct" | "channel" | "group";
    peer?: string;
    avatar?: string;
  };
  const router = useRouter(),
    cache = useQueryClient();
  const token = useAppStore((s) => s.accessToken);
  const publicPost = post.audience === "public";
  const rooms = useQuery<Room[]>({
    queryKey: ["share-rooms", viewer, preview],
    enabled: publicPost,
    queryFn: async () => {
      if (preview) return api<Room[]>("/rooms");
      const result = await chatApi.list(token!);
      return result.chats.flatMap((r): Room[] =>
        r.canPost && r.kind !== "support"
          ? [
              {
                id: r.id,
                title: r.title || r.peer?.name || r.kind,
                kind: r.kind,
                peer: r.peer?.id,
                avatar: r.avatarUrl || r.peer?.avatarUrl || undefined,
              },
            ]
          : [],
      );
    },
    retry: 1,
    gcTime: 0,
  });
  const targets = (rooms.data ?? []).filter(
    (r) => publicPost && [r.title, t(r.kind)].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const restricted = post.audience === "recipients";
  const deliveryIds = useRef(new Map<string, string>());
  const [prefix] = useState(() => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
  useEffect(() => {
    const timer = setTimeout(() => query(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const users = useQuery({
    queryKey: ["social-people", viewer, q, post.id, post.audience],
    queryFn: () =>
      api<Person[]>(
        "/people?q=" +
          encodeURIComponent(q) +
          (post.audience === "followers" ? "&followersOf=" + post.id : ""),
      ),
    retry: 1,
  });
  const access = useQuery({
    queryKey: ["social-recipients", viewer, post.id],
    enabled: restricted,
    queryFn: () => api<Person[]>("/" + post.id + "/recipients"),
    retry: 1,
    gcTime: 0,
  });
  const list = [
    ...new Map(
      [...(q ? [] : (access.data ?? [])), ...(users.data ?? [])].map((u) => [u.id, u]),
    ).values(),
  ].filter((u) => !targets.some((r) => r.peer === u.id));
  const [last, setLast] = useState<{ id: string; room: boolean; name: string }>();
  const send = (id: string, name: string, room: boolean) =>
    run(async () => {
      const key = (room ? "room-" : "user-") + id;
      const clientId =
        deliveryIds.current.get(key) ?? prefix + "-" + key + "-" + Date.now().toString(36);
      deliveryIds.current.set(key, clientId);
      const result=await api<{chatId?:string}>("/" + post.id + "/share", "POST", { to: id, clientId, room });
      setSent((v) => [...v, id]);
      setLast({ id:result.chatId??id, room:room||!!result.chatId, name });
      if (restricted) await access.refetch();
      if (!preview) void cache.invalidateQueries({ queryKey: ["chat-list", token] });
    });
  function openDelivery() {
    if (!last) return;
    close();
    router.push(
      preview
        ? ({ pathname: "/shared-preview", params: { id: last.id } } as never)
        : ({ pathname: "/messages", params: { chat: last.id } } as never),
    );
  }
  return (
    <Sheet title={restricted ? t("selectPeople") : t("share")} close={close} busy={busy}>
      {restricted ? (
        <Text style={{ color: h.textMuted, fontSize: 14 }}>{t("privateHint")}</Text>
      ) : (
        <ActionButton
          title={copied ? t("copied") : t("copy")}
          icon={copied ? "checkmark" : "link"}
          click={() =>
            run(async () => {
              await Clipboard.setStringAsync(postLink(post.id));
              copy(true);
            })
          }
        />
      )}
      <Field
        value={term}
        onChangeText={setTerm}
        placeholder={t(publicPost ? "destination" : "people")}
        maxLength={80}
      />
      {notice}
      {last && (
        <View style={[s.row, { padding: 10, borderRadius: 16, backgroundColor: h.primarySoft }]}>
          <Ionicons name="checkmark-circle" color={String(h.primary)} size={21} />
          <Text numberOfLines={1} style={{ flex: 1, color: h.text }}>
            {last.name}
          </Text>
          {(last.room || preview) && <ActionButton title={t("openRoom")} click={openDelivery} />}
        </View>
      )}
      {publicPost && rooms.isLoading && <ActivityIndicator />}
      {publicPost && rooms.isError && (
        <ActionButton title={t("retry")} click={() => void rooms.refetch()} />
      )}
      {!!targets.length && <Text style={[s.label, { color: h.textMuted }]}>{t("chats")}</Text>}
      {targets.map((r) => (
        <View key={r.id} style={s.row}>
          {r.kind === "direct" ? (
            <Face person={{ id: r.id, name: r.title, avatar: r.avatar }} size={38} />
          ) : (
            <View style={[s.round, { backgroundColor: h.primarySoft, width: 38, height: 38 }]}>
              <Ionicons
                name={r.kind === "channel" ? "megaphone-outline" : "people-outline"}
                color={String(h.primary)}
                size={21}
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[s.label, { color: h.text }]}>
              {r.title}
            </Text>
            <Text style={{ color: h.textMuted, fontSize: 13 }}>{t(r.kind)}</Text>
          </View>
          <ActionButton
            title={sent.includes(r.id) ? t("sent") : t("send")}
            primary={!sent.includes(r.id)}
            disabled={busy || sent.includes(r.id)}
            click={() => send(r.id, r.title, true)}
          />
        </View>
      ))}
      {!!targets.length && !!list.length && (
        <Text style={[s.label, { color: h.textMuted }]}>{t("contacts")}</Text>
      )}
      {users.isLoading || access.isLoading ? (
        <ActivityIndicator color={String(h.primary)} />
      ) : users.isError || access.isError ? (
        <ActionButton
          title={t("retry")}
          click={() => {
            void users.refetch();
            if (restricted) void access.refetch();
          }}
        />
      ) : null}
      {!targets.length && !rooms.isLoading && !list.length && users.data && (
        <Text style={{ color: h.textMuted }}>{t("nobody")}</Text>
      )}
      {list.map((u) => {
        const granted = !!access.data?.some((person) => person.id === u.id),
          sentBefore = sent.includes(u.id);
        return (
          <View key={u.id} style={s.row}>
            <Face person={u} size={36} />
            <Text style={[s.label, { flex: 1, color: h.text }]} numberOfLines={1}>
              {u.name}
            </Text>
            {granted ? (
              <Round
                label={t("revoke")}
                name="person-remove-outline"
                disabled={busy}
                click={() =>
                  run(async () => {
                    await api("/" + post.id + "/recipients/" + u.id, "DELETE");
                    deliveryIds.current.delete("user-" + u.id);
                    setLast(undefined);
                    setSent((old) => old.filter((id) => id !== u.id));
                    await access.refetch();
                  })
                }
              />
            ) : (
              <ActionButton
                title={sentBefore ? t("sent") : t("send")}
                primary={!sentBefore}
                disabled={busy || sentBefore || access.isLoading}
                click={() => send(u.id, u.name, false)}
              />
            )}
          </View>
        );
      })}
    </Sheet>
  );
}
export function Options({
  post,
  close,
  changed,
  staff,
  edit,
  toast,
}: DialogProps & { edit: () => void; toast: (v: string) => void }) {
  const { t, h } = useUI(),
    { busy, run, notice } = useWork();
  const [confirm, setConfirm] = useState(false);
  function option(icon: Icon, title: string, click: () => void, danger = false) {
    return (
      <Pressable
        disabled={busy}
        onPress={click}
        accessibilityRole="button"
        style={[s.row, { minHeight: 42 }]}
      >
        <Ionicons name={icon} color={String(danger ? h.danger : h.text)} size={22} />
        <Text style={[s.label, { color: danger ? h.danger : h.text }]}>{title}</Text>
      </Pressable>
    );
  }
  const action = (kind: string) =>
    run(async () => {
      if (kind === "remove") await api("/" + post.id, "DELETE");
      else await api("/" + post.id + "/actions", "PUT", { kind, on: true });
      if (kind === "report") toast(t("reported"));
      close();
      changed();
    });
  return (
    <Sheet title={confirm ? t("confirm") : t("actions")} close={close} busy={busy}>
      {notice}
      {confirm ? (
        <>
          <ActionButton
            title={t("remove")}
            danger
            primary
            click={() => action("remove")}
            disabled={busy}
          />
          <ActionButton title={t("cancel")} click={() => setConfirm(false)} />
        </>
      ) : (
        <>
          {post.own && option("create-outline", t("edit"), edit)}
          {post.audience !== "recipients" &&
            option("link-outline", t("copy"), () =>
              run(async () => {
                await Clipboard.setStringAsync(postLink(post.id));
                close();
                toast(t("copied"));
              }),
            )}
          {!post.own && option("eye-off-outline", t("hide"), () => action("hide"))}
          {!post.own && option("flag-outline", t("report"), () => action("report"), true)}
          {(post.own || staff) && option("trash-outline", t("remove"), () => setConfirm(true), true)}
        </>
      )}
    </Sheet>
  );
}
