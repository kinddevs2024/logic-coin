import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  FlatList,
  Keyboard,
  Platform,
  Text,
  View,
} from "react-native";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppFrame } from "@/components/app-frame";
import { useAppStore } from "@/store/app-store";
import { api, preview, type Entry, type List, type Scope, type Person } from "./api";
import { PostCard, type CardAction } from "./cards";
import { ActionButton, styles as s, useUI, useViewer } from "./controls";
import { Comments, Editor, Options, ShareSheet, errorText } from "./dialogs";
import { FeedHeader, BackHeader, ProfileHeading, Divider } from "./top";

type Panel =
  | { kind: "new" }
  | { kind: "edit" | "comments" | "options"; post: Entry }
  | { kind: "share"; post: Pick<Entry, "id" | "audience"> };
type Page = { offset: number; before?: string };
type Shelf = "liked" | "inbox" | "mine";
function shelf(value: unknown): Shelf | undefined {
  return value === "liked" || value === "mine" || (value === "inbox" && preview) ? value : undefined;
}
export function ProfilePosts({ id }: { id: string }) {
  const token = useAppStore((s) => s.accessToken);
  if (!token || preview) return null;
  return <Feed embedded={id} />;
}
export function PostsScreen() {
  const { tag } = useLocalSearchParams<{ tag?: string }>();
  const initial = typeof tag === "string" && tag ? "#" + tag : "";
  return <Feed key={initial} initial={initial} />;
}

function Feed({ embedded, initial = "" }: { embedded?: string; initial?: string }) {
  const { t, h, dark } = useUI(),
    client = useQueryClient(),
    router = useRouter();
  const params = useLocalSearchParams<{
    post?: string;
    author?: string;
    section?: string;
    tag?: string;
  }>();
  const post = !embedded && typeof params.post === "string" ? params.post : "";
  const owner = useViewer(),
    active = useIsFocused();
  const author = embedded || (!post && typeof params.author === "string" ? params.author : "");
  const section = !post && !author ? shelf(params.section) : undefined;
  const [tab, setTab] = useState<Scope>("for-you");
  const scope = section ?? (author ? "for-you" : tab);
  const list = useRef<FlatList<Entry>>(null);
  const [term, type] = useState(initial),
    [search, setSearch] = useState(!!initial),
    [query, setQuery] = useState(initial);
  const [panel, open] = useState<Panel | null>(null),
    [notice, toast] = useState("");
  const busy = useRef(new Set<string>());
  const [pending, setPending] = useState<string[]>([]);
  const [subscribing, setSubscribing] = useState("");
  const reduce = useReducedMotion();
  const [entrance] = useState(() => new Animated.Value(1));
  const [statusMotion] = useState(() => new Animated.Value(0));
  const tag = query.startsWith("#") ? query.slice(1).normalize("NFKC").toLowerCase() : "";
  useEffect(() => {
    const timer = setTimeout(() => setQuery(term.trim()), 350);
    return () => clearTimeout(timer);
  }, [term]);
  useEffect(() => {
    if (!notice) return;
    const native = Platform.OS !== "web";
    statusMotion.setValue(0);
    const animation = Animated.sequence([
      Animated.timing(statusMotion, { toValue: 1, duration: reduce ? 0 : 170, useNativeDriver: native }),
      Animated.delay(1350),
      Animated.timing(statusMotion, { toValue: 0, duration: reduce ? 0 : 200, useNativeDriver: native }),
    ]);
    animation.start(({ finished }) => {
      if (finished) toast("");
    });
    return () => animation.stop();
  }, [notice, reduce, statusMotion]);
  const key = ["social-feed", owner, post || scope, author, post || author ? "" : query] as const;
  const feed = useInfiniteQuery({
    queryKey: key,
    enabled: active,
    staleTime: 0,
    retry: 1,
    initialPageParam: { offset: 0 } as Page,
    queryFn: ({ pageParam }) => {
      const opts = new URLSearchParams();
      if (post) opts.set("id", post);
      else if (author) opts.set("author", author);
      else {
        opts.set("scope", scope);
        if (query) opts.set(tag ? "tag" : "q", tag || query);
      }
      opts.set("offset", String(pageParam.offset));
      if (pageParam.before) opts.set("before", pageParam.before);
      return api<List>("/?" + opts.toString());
    },
    getNextPageParam: (last) =>
      last.next === null ? undefined : { before: last.before, offset: last.next },
  });
  const me = feed.data?.pages[0]?.me,
    profile = feed.data?.pages[0]?.profile;
  const items = Array.from(
    new Map(feed.data?.pages.flatMap((pg) => pg.items).map((p) => [p.id, p] as const) ?? []).values(),
  );
  const top = () => list.current?.scrollToOffset({ offset: 0, animated: false });
  useEffect(() => {
    if (active) top();
  }, [active, owner, query, scope, post, author]);
  useEffect(() => {
    if (!active || embedded) return;
    entrance.setValue(reduce ? 1 : 0);
    const anim = Animated.timing(entrance, {
      toValue: 1,
      duration: reduce ? 0 : 200,
      useNativeDriver: Platform.OS !== "web",
    });
    anim.start();
    return () => anim.stop();
  }, [scope, post, author, entrance, reduce, active, embedded]);
  const closeSearch = useCallback(() => {
    setSearch(false);
    type("");
    setQuery("");
    Keyboard.dismiss();
    if (initial) router.setParams({ tag: "" });
  }, [initial, router]);
  useEffect(() => {
    if (!active || !search) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeSearch();
      return true;
    });
    return () => sub.remove();
  }, [active, search, closeSearch]);

  const changed = () => void client.invalidateQueries({ queryKey: ["social-feed", owner] });
  const [exiting, setExiting] = useState("");
  const [exitProgress] = useState(() => new Animated.Value(1));
  function removeVisible(id: string) {
    const finish = () => {
      client.setQueriesData<InfiniteData<List>>({ queryKey: ["social-feed", owner] }, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                items: page.items.filter((p) => p.id !== id),
              })),
            }
          : old,
      );
      setExiting("");
      removed();
    };
    if (reduce || post) {
      finish();
      return;
    }
    setExiting(id);
    exitProgress.setValue(1);
    Animated.timing(exitProgress, {
      toValue: 0,
      duration: 175,
      useNativeDriver: Platform.OS !== "web",
    }).start(finish);
  }
  function removed() {
    if (!post) {
      changed();
      return;
    }
    pick("for-you");
    void client.invalidateQueries({
      queryKey: ["social-feed", owner],
      predicate: (q) => q.queryKey[2] !== post,
    });
    void client.invalidateQueries({ queryKey: key, refetchType: "none" });
  }
  const close = () => open(null);
  function pick(next: Scope) {
    close();
    closeSearch();
    top();
    const view = shelf(next);
    if (post || author || section || view || params.tag)
      router.setParams({ post: "", author: "", section: view ?? "", tag: "" });
    if (!view) setTab(next);
    if (!post && !author && scope === next && !query) void feed.refetch();
  }
  function filter(value: string) {
    if (embedded) {
      router.push({ pathname: "/posts", params: { tag: value } } as never);
      return;
    }
    if (post || author || section) router.setParams({ post: "", author: "", section: "", tag: "" });
    setTab("for-you");
    setSearch(true);
    type("#" + value);
    setQuery("#" + value);
    top();
  }
  function visit(id: string) {
    close();
    closeSearch();
    if (author === id) {
      top();
      return;
    }
    if (!preview) router.push(("/player/" + id) as never);
    else router.setParams({ post: "", author: id, section: "", tag: "" });
  }
  async function follow(person: Person) {
    if (subscribing || me?.restricted) return;
    setSubscribing(person.id);
    const on = !person.subscribed;
    try {
      await api("/authors/" + person.id + "/follow", "PUT", { on });
      client.setQueriesData<InfiniteData<List>>({ queryKey: ["social-feed", owner] }, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                items: page.items
                  .filter((row) => on || row.author.id !== person.id || row.audience !== "followers")
                  .map((row) =>
                    row.author.id === person.id
                      ? { ...row, author: { ...row.author, subscribed: on } }
                      : row,
                  ),
                profile:
                  page.profile?.id === person.id
                    ? {
                        ...page.profile,
                        subscribed: on,
                        followers: Math.max(0, page.profile.followers + (on ? 1 : -1)),
                      }
                    : page.profile,
              })),
            }
          : old,
      );
      if (!on) {
        client.removeQueries({ queryKey: ["social-feed", owner, "following"], type: "inactive" });
        client.removeQueries({ queryKey: ["social-photo", owner], type: "inactive" });
      }
      changed();
    } catch (e) {
      toast(errorText(e, t));
    } finally {
      setSubscribing("");
    }
  }
  const act = async (p: Entry, cmd: CardAction) => {
    if (me?.restricted && cmd !== "comments" && cmd !== "options") {
      toast(t("restricted"));
      return;
    }
    if (cmd !== "like" && cmd !== "save") {
      open({ kind: cmd, post: p });
      return;
    }
    if (busy.current.has(p.id)) return;
    busy.current.add(p.id);
    setPending([...busy.current]);
    const on = cmd === "like" ? !p.liked : !p.saved;
    const update = (patch: Partial<Entry>) =>
      client.setQueriesData<InfiniteData<List>>({ queryKey: ["social-feed", owner] }, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                items: page.items.map((row) => (row.id === p.id ? { ...row, ...patch } : row)),
              })),
            }
          : old,
      );
    update(cmd === "like" ? { liked: on, likes: p.likes + (on ? 1 : -1) } : { saved: on });
    try {
      const response = await api<{ likes: number }>("/" + p.id + "/actions", "PUT", { kind: cmd, on });
      if (cmd === "like") update({ likes: response.likes });
      if (cmd === "save" && on) toast(t("savedNotice"));
      if (!on && ((cmd === "save" && scope === "saved") || (cmd === "like" && scope === "liked")))
        changed();
      else void client.invalidateQueries({ queryKey: ["social-feed", owner], refetchType: "none" });
    } catch (e) {
      update({ liked: p.liked, likes: p.likes, saved: p.saved });
      toast(errorText(e, t));
    } finally {
      busy.current.delete(p.id);
      setPending([...busy.current]);
    }
  };
  const common = { close, changed, staff: !!me?.staff };
  const create = () => (me?.restricted ? toast(t("restricted")) : open({ kind: "new" }));
  const back = () => pick("for-you");
  const header =
    post || author || section ? (
      <BackHeader
        title={post ? t("details") : author ? t("profile") : t(section!)}
        back={back}
        create={section === "mine" || me?.id === author ? create : undefined}
      />
    ) : (
      <FeedHeader
        scope={scope}
        pick={pick}
        term={term}
        change={type}
        search={search}
        start={() => setSearch(true)}
        dismiss={closeSearch}
        create={create}
      />
    );
  const heading = profile ? (
    <ProfileHeading
      author={profile}
      own={profile.id === me?.id}
      follow={() => void follow(profile)}
      busy={!!subscribing}
      compact={!!embedded}
    />
  ) : null;
  const card = (p: Entry) => (
    <Animated.View
      style={
        exiting === p.id
          ? {
              opacity: exitProgress,
              transform: [
                { scale: exitProgress.interpolate({ inputRange: [0, 1], outputRange: [0.965, 1] }) },
              ],
            }
          : undefined
      }
    >
      <PostCard
        post={p}
        act={act}
        filter={filter}
        locked={pending.includes(p.id)}
        visit={visit}
        follow={follow}
        busy={!!subscribing}
        inProfile={!!author}
      />
    </Animated.View>
  );
  const empty = (
    <View style={{ gap: 15, alignItems: "center", paddingVertical: 46, paddingHorizontal: 22 }}>
      {feed.isPending ? (
        <ActivityIndicator color={String(h.primary)} />
      ) : (
        <>
          <Ionicons
            name={
              scope === "following"
                ? "people-outline"
                : scope === "saved"
                  ? "bookmark-outline"
                  : scope === "liked"
                    ? "heart-outline"
                    : "newspaper-outline"
            }
            color={String(h.textMuted)}
            size={31}
          />
          <Text style={{ color: h.textMuted, textAlign: "center", fontSize: 16, lineHeight: 22 }}>
            {feed.isError
              ? post || author
                ? t("unavailable")
                : t("error")
              : query
                ? t("empty")
                : scope === "following"
                  ? t("noFollowing")
                  : t("noPosts")}
          </Text>
          {feed.isError && <ActionButton title={t("retry")} click={() => void feed.refetch()} />}
        </>
      )}
    </View>
  );
  const dialogs = (
    <>
      {(panel?.kind === "new" || panel?.kind === "edit") && (
        <Editor
          post={panel.kind === "edit" ? panel.post : undefined}
          close={close}
          done={(id, audience) => {
            const grant =
              audience === "recipients" && (panel.kind === "new" || panel.post.audience !== audience);
            if (panel.kind === "new") pick("mine");
            else close();
            changed();
            if (grant) open({ kind: "share", post: { id, audience } });
          }}
        />
      )}
      {panel?.kind === "comments" && <Comments {...common} post={panel.post} visit={visit} />}
      {panel?.kind === "share" && <ShareSheet close={close} post={panel.post} />}
      {panel?.kind === "options" && (
        <Options
          {...common}
          changed={() => removeVisible(panel.post.id)}
          post={panel.post}
          toast={toast}
          edit={() => open({ kind: "edit", post: panel.post })}
        />
      )}
      {!!notice && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: embedded ? 14 : 104,
            left: 18,
            right: 18,
            opacity: statusMotion,
            transform: [
              { translateY: statusMotion.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
            ],
            alignItems: "center",
          }}
        >
          <View
            style={[
              s.row,
              {
                paddingHorizontal: 19,
                paddingVertical: 11,
                borderRadius: 25,
                backgroundColor: dark ? "#edfff5" : "#143c32",
              },
            ]}
          >
            {notice === t("savedNotice") && (
              <Ionicons name="checkmark-circle" color={dark ? "#007856" : "#66ebbc"} size={19} />
            )}
            <Text
              accessibilityLiveRegion="polite"
              style={{ fontSize: 14, color: dark ? "#0b281b" : "white" }}
            >
              {notice}
            </Text>
          </View>
        </Animated.View>
      )}
    </>
  );
  if (embedded)
    return (
      <View style={{ width: "100%", maxWidth: 620, alignSelf: "center" }}>
        {heading}
        <Text style={[s.label, { color: h.text, fontSize: 19, paddingVertical: 9 }]}>{t("title")}</Text>
        {items.length === 0
          ? empty
          : items.slice(0, 3).map((p) => (
              <View key={p.id}>
                <Divider />
                {card(p)}
              </View>
            ))}
        {items.length > 3 && (
          <ActionButton
            title={t("allPosts")}
            click={() => router.push({ pathname: "/posts", params: { author: embedded } } as never)}
          />
        )}
        {dialogs}
      </View>
    );
  return (
    <View style={{ flex: 1 }}>
      <AppFrame
        desktopNavigationInset
        noPadding
        swipesDisabled={!!panel || search}
        onSwipeRefresh={() => void feed.refetch()}
        fixedHeaderInFlow
        renderScrollContent={(content) => (
          <View style={{ flex: 1, alignSelf: "center", width: "100%", maxWidth: 620 }}>
            {header}
            <Animated.View
              style={{
                flex: 1,
                opacity: entrance,
                transform: [
                  { translateX: entrance.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
                ],
              }}
            >
              <FlatList
                ref={list}
                contentContainerStyle={[
                  content,
                  { width: "100%", paddingHorizontal: 0, paddingTop: 0, paddingBottom: 110 },
                ]}
                style={{ flex: 1, width: "100%" }}
                data={items}
                keyExtractor={(p) => p.id}
                showsVerticalScrollIndicator={false}
                initialNumToRender={4}
                windowSize={5}
                maxToRenderPerBatch={5}
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={heading}
                ItemSeparatorComponent={Divider}
                onRefresh={() => void feed.refetch()}
                refreshing={feed.isRefetching && !feed.isFetchingNextPage}
                onEndReachedThreshold={0.45}
                onEndReached={() => {
                  if (feed.hasNextPage && !feed.isFetching && !feed.isFetchNextPageError)
                    void feed.fetchNextPage();
                }}
                renderItem={({ item }) => card(item)}
                ListEmptyComponent={empty}
                ListFooterComponent={
                  feed.isFetchingNextPage ? (
                    <ActivityIndicator style={{ padding: 15 }} color={String(h.primary)} />
                  ) : feed.hasNextPage ? (
                    <View style={{ margin: 16 }}>
                      <ActionButton title={t("more")} click={() => void feed.fetchNextPage()} />
                    </View>
                  ) : null
                }
              />
            </Animated.View>
          </View>
        )}
      />
      {dialogs}
    </View>
  );
}
