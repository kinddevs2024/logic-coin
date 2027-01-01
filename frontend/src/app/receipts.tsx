import { useInfiniteQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, FlatList, Platform, View } from "react-native";
import { AppFrame } from "@/components/app-frame";
import { AppButton } from "@/components/buttons";
import { AppText } from "@/components/app-text";
import { ScreenHeader } from "@/components/screen-header";
import { PayoutReceiptCard } from "@/components/payout-receipt-card";
import { useAppTheme } from "@/hooks/use-app-theme";
import { payoutReceiptCopy } from "@/lib/payout-receipt-copy";
import { receiptsApi, type Receipt } from "@/lib/payout-receipts";
import { useAppStore } from "@/store/app-store";

const PAGE_SIZE = 5;
const LOAD_AHEAD = 96;

export default function ReceiptsScreen() {
  const router = useRouter();
  const theme = useAppTheme();
  const language = useAppStore(state => state.language) ?? "uz";
  const text = payoutReceiptCopy[language];
  const token = useAppStore(state => state.accessToken);
  const endOfList = useRef<View>(null);
  const query = useInfiniteQuery({
    queryKey: ["payout-receipts", token, PAGE_SIZE],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => receiptsApi.list(token!, pageParam, { limit: PAGE_SIZE, signal }),
    getNextPageParam: page => page.next ?? undefined,
    enabled: Boolean(token),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const rows = query.data?.pages.flatMap(page => page.rows) ?? [];
  const { fetchNextPage, hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError } = query;

  useEffect(() => {
    const footer = endOfList.current;
    if (Platform.OS !== "web" || !(footer instanceof Element) ||
      !hasNextPage || isFetching || isFetchNextPageError) return;

    const onScroll = (event: Event) => {
      const source = event.target;
      const viewportBottom = source instanceof Element && source.contains(footer)
        ? Math.min(source.getBoundingClientRect().bottom, window.innerHeight)
        : source === document || source === window ? window.innerHeight : null;
      if (viewportBottom === null || footer.getBoundingClientRect().top > viewportBottom + LOAD_AHEAD) return;
      window.removeEventListener("scroll", onScroll, true);
      void fetchNextPage({ cancelRefetch: false });
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);

  function loadNextPage() {
    if (hasNextPage && !isFetching && !isFetchNextPageError) {
      void fetchNextPage({ cancelRefetch: false });
    }
  }

  const header = <View style={{ paddingBottom: 14 }}>
    <ScreenHeader title={text.title} onBack={() => {
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)");
    }} />
    <AppButton variant="secondary" icon="wallet" onPress={() => router.push("/withdraw")}>{text.withdraw}</AppButton>
  </View>;

  const empty = !token ? <AppText>{text.signIn}</AppText> : query.isError
    ? <AppButton variant="secondary" onPress={() => void query.refetch()}>{text.retryList}</AppButton>
    : <AppText muted>{query.isPending ? text.loading : text.empty}</AppText>;

  const footer = hasNextPage ? <View ref={endOfList} style={{ marginTop: 12 }}>
    {isFetchingNextPage
      ? <View accessibilityRole="progressbar" accessibilityLiveRegion="polite" accessibilityLabel={text.loading}
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 48, gap: 10 }}>
          <ActivityIndicator color={theme.text} />
          <AppText muted>{text.loading}</AppText>
        </View>
      : isFetchNextPageError || Platform.OS === "web" ? <AppButton variant="ghost" disabled={isFetching}
          onPress={() => void fetchNextPage({ cancelRefetch: false })}>
          {isFetchNextPageError ? text.retryList : text.more}
        </AppButton> : null}
  </View> : null;

  if (Platform.OS !== "web") return <AppFrame wide renderScrollContent={contentContainerStyle => (
    <FlatList<Receipt>
      role="main"
      style={{ flex: 1 }}
      contentContainerStyle={contentContainerStyle}
      data={rows}
      keyExtractor={row => row.id}
      renderItem={({ item }) => <PayoutReceiptCard row={item} token={token!} inline />}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      ItemSeparatorComponent={ReceiptSeparator}
      initialNumToRender={PAGE_SIZE}
      maxToRenderPerBatch={PAGE_SIZE}
      windowSize={5}
      onEndReached={loadNextPage}
      onEndReachedThreshold={0.1}
      showsVerticalScrollIndicator={false}
    />
  )} />;

  return <AppFrame wide>
    {header}
    <View style={{ gap: 12 }}>
      {!rows.length && empty}
      {rows.map(row => <PayoutReceiptCard key={row.id} row={row} token={token!} inline />)}
    </View>
    {footer}
  </AppFrame>;
}

function ReceiptSeparator() {
  return <View style={{ height: 12 }} />;
}
