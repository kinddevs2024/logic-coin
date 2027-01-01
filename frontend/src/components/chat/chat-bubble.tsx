import { SharedPost } from "@/components/posts/shared-post";
import { router } from "expo-router";
import { MessagePressable } from "./message-pressable";
import { MessageReactions } from "./system-message-reactions";
import { RaffleWinnerSystemMessage } from "./raffle-winner-system-message";
import { WithdrawalSystemMessage } from "./withdrawal-system-message";
import { VideoPlayer } from "./video-player";
import { isChatVideo } from "@/lib/chat-video";
import Animated, { FadeIn, LinearTransition, ReduceMotion } from "react-native-reanimated";

import { memo } from "react";
import { Linking, Platform, Pressable, type GestureResponderEvent, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "@/components/app-text";
import { LogoMark } from "@/components/logo";
import { Avatar } from "@/components/avatar";
import { useAppTheme } from "@/hooks/use-app-theme";
import {
  chatMediaUrl,
  type ChatItem,
  type ChatRoom,
  type ChatFile,
} from "@/lib/chat-api";
import { useChatCopy } from "@/lib/chat-copy";
import { useAppStore } from "@/store/app-store";
import { splitChatLinks } from "@/lib/chat-links";
import { ChatPhoto } from "./chat-photo";
import { VoicePlayer } from "./voice-player";
import type { ChatAnchor } from "./chat-popover";
const reactionLayout = LinearTransition.duration(220).reduceMotion(ReduceMotion.System);
const reactionEntering = FadeIn.duration(180).reduceMotion(ReduceMotion.System);


export const ChatBubble = memo(function ChatBubble({
  item,
  room,
  onActions,
  onProfile,
  onPhoto,
  onListened,
  onReplyPress,
  onComments,
  onViewers,
  onVote,
  highlighted,
  showAvatar = true,
}: {
  item: ChatItem;
  room: ChatRoom;
  onActions: (item: ChatItem, anchor?: ChatAnchor) => void;
  onProfile: (id: string) => void;
  onPhoto: (file: ChatFile) => void;
  onReplyPress?: (id: string) => void;
  onComments?: () => void;
  onViewers?: () => void;
  onVote?: (option:number) => void;
  highlighted?: boolean;
  showAvatar?: boolean;
  onListened?: (item: ChatItem) => void;
}) {
  const theme = useAppTheme(),
    c = useChatCopy();
  const selfName=useAppStore(state=>state.user.name);
  const timeFormat = useAppStore(state => state.timeFormat);
  const openReactions = (e: GestureResponderEvent) => {
    e.stopPropagation();
    if (Platform.OS === "web" && window.getSelection()?.toString()) return;
    onActions(item, {
      x: e.nativeEvent.pageX - (Platform.OS === "web" ? window.scrollX : 0),
      y: e.nativeEvent.pageY - (Platform.OS === "web" ? window.scrollY : 0),
    });
  };
  if (item.system && !item.deleted) {
    const props = { createdAt: item.createdAt, onProfile, onPress: openReactions, children: <MessageReactions item={item} /> };
    return (
      <View nativeID={`chat-seq-${item.seq}`} style={{ width: "100%", backgroundColor: highlighted ? theme.primarySoft : undefined, borderRadius: 16 }}>
        {item.system.kind === "raffle_winner"
          ? <RaffleWinnerSystemMessage {...props} event={item.system} />
          : <WithdrawalSystemMessage {...props} event={item.system} />}
      </View>
    );
  }
  // Older shares were stored as a standalone first-party URL.
  const postId = item.postId ?? (!item.deleted && !item.attachments.length
    ? /^https:\/\/logic-coin\.online\/posts\?post=([a-f0-9]{24})$/i.exec(item.text?.trim() ?? "")?.[1]
    : undefined);
  const hasVoice = !item.deleted && item.attachments.some(file => file.kind === "voice");
  const voiceOnly = hasVoice && item.attachments.length === 1 && !item.text;
  const inlineTime = !postId && Boolean(item.text) && !item.pending && !item.deleted && !item.attachments.length && !item.reactions.length && !item.edited && !item.pinned && item.viewCount === undefined;
  const time = new Date(item.createdAt).toLocaleTimeString(timeFormat === "24" ? "en-GB" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: timeFormat !== "24" }).replace(/\s/g, "\u00a0");
  return (
    <Animated.View entering={reactionEntering} layout={reactionLayout}
      style={[styles.row, highlighted && { backgroundColor: theme.primarySoft, borderRadius: 16 }, item.own && { justifyContent: "flex-end" }]}
    >
      {!item.own && !showAvatar ? <View style={{width: 30}} /> : null}
      {!item.own && showAvatar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${c.profile}: ${item.sender.name}`}
          disabled={item.sender.isSupportTeam}
          onPress={(event) => {
            event.stopPropagation();
            onProfile(item.sender.id);
          }}
          style={{ alignSelf: "flex-end" }}
        >
          <>{item.sender.isSupportTeam ? <LogoMark size={30} /> : <Avatar userId={item.sender.id}
            name={item.sender.name}
            avatarUrl={item.sender.avatarUrl}
            size={30}
          />}</>
        </Pressable>
      ) : null}
      <MessagePressable
        nativeID={`chat-seq-${item.seq}`}
        accessibilityLabel={c.messageActions}
        onPress={!item.pending && !item.deleted ? openReactions : undefined}
        onActions={anchor => onActions(item, anchor)}
        style={[
          styles.bubble,
          {
            backgroundColor: item.own ? theme.primarySoft : theme.surface,
            borderColor: theme.border,
          },
          {
            borderBottomLeftRadius: item.own ? 20 : 5,
            borderBottomRightRadius: item.own ? 5 : 20,
          },
        ]}
      >
        {!item.own && !postId && (["group", "channel"].includes(room.kind) || item.sender.isSupportTeam) ? (
          <Pressable disabled={item.sender.isSupportTeam}
            onPress={(event) => {
              event.stopPropagation();
              onProfile(item.sender.id);
            }}
          >
            <AppText variant="label" color={String(theme.primary)} style={{lineHeight:17, fontSize:13}}>
              {item.sender.name}
            </AppText>
          </Pressable>
        ) : null}
        {item.forwardedFrom ? (
          <AppText variant="caption" color={String(theme.primary)}>
            {c.forwarded} {item.forwardedFrom}
          </AppText>
        ) : null}
        {item.reply ? (
          <Pressable accessibilityRole="button" accessibilityLabel={c.viewOriginal} onPress={event=>{event.stopPropagation();onReplyPress?.(item.reply!.id);}} style={[styles.quote, { borderLeftColor: theme.primary, backgroundColor: theme.primarySoft }]}>
            <AppText variant="caption" color={String(theme.primary)}>
              {item.reply.sender}
            </AppText>
            <AppText numberOfLines={2} variant="caption" muted>
              {item.reply.text || c.attach}
            </AppText>
          </Pressable>
        ) : null}
        {item.deleted ? (
          <AppText muted>{c.deleted}</AppText>
        ) : (
          <>
            {item.attachments.map((file) =>
              file.kind === "photo" ? (
                <Pressable
                  key={file.id}
                  accessibilityRole="button"
                  accessibilityLabel={c.photo}
                  onPress={(event) => {
                    event.stopPropagation();
                    onPhoto(file);
                  }}
                >
                  <ChatPhoto uri={chatMediaUrl(file.url)} />
                </Pressable>
              ) : file.kind === "voice" ? (
                <VoicePlayer key={file.id} url={chatMediaUrl(file.url)} unread={!item.own && !item.voiceListened} onListened={() => onListened?.(item)} />
              ) : isChatVideo(file) ? (
                <VideoPlayer key={file.id} url={chatMediaUrl(file.url)} name={file.name} />
              ) : (
                <View key={file.id} style={styles.file}>
                  <Ionicons
                    name="document-outline"
                    size={28}
                    color={String(theme.primary)}
                  />
                  <AppText style={{ flex: 1 }} numberOfLines={2}>
                    {file.name}
                  </AppText>
                  <AppText variant="caption" muted>
                    {Math.ceil(file.size / 1024)} KB
                  </AppText>
                </View>
              ),
            )}
            {postId ? <SharedPost id={postId} sender={item.sender.name} destination={room.kind==="direct"&&!item.own?selfName:room.title||room.peer?.name||c.title}/> : item.text ? (
              <AppText
                color={String(theme.text)}
                selectable
                style={{ lineHeight: 22, flexShrink: 1, maxWidth: "100%" }}
              >
                {splitChatLinks(item.text).map((part, index) => part.url ? <AppText key={index} accessibilityRole="link" color={String(theme.primary)} style={{textDecorationLine:"underline"}} onPress={event => {event.stopPropagation();const link=new URL(part.url!);
                  const post=link.searchParams.get("post");
                  if(link.origin==="https://logic-coin.online"&&link.pathname==="/posts"&&post&&/^[a-f0-9]{24}$/i.test(post)){
                    router.push({pathname:"/posts",params:{post}} as never);
                    return;
                  }
                  const profile=/^\/player\/([a-f\d]{24})\/?$/i.exec(link.pathname);if(profile && ["logic-coin.online","www.logic-coin.online"].includes(link.hostname))onProfile(profile[1]!);else void Linking.openURL(part.url!).catch(() => {});}}>{part.text}</AppText> : part.text)}
                {inlineTime ? <AppText variant="caption" color={String(theme.textMuted)} style={{fontSize:11,lineHeight:16}}>
                  {"   "}{time}{item.own ? "\u00a0" : ""}{item.own ? <Ionicons accessibilityLabel={room.peerReadSeq >= item.seq ? c.read : c.sent} name={room.peerReadSeq >= item.seq ? "checkmark-done" : "checkmark"} size={13} color={room.peerReadSeq >= item.seq ? theme.primary : theme.textMuted} /> : null}
                </AppText> : null}
              </AppText>
            ) : null}
            {item.poll ? <View style={{gap:6,minWidth:180,marginTop:6}}>{item.poll.options.map((option,index) => <Pressable key={index} accessibilityRole="button" accessibilityState={{selected:item.poll?.myVote === index}} onPress={event => {event.stopPropagation();onVote?.(index);}} style={{borderWidth:1,borderColor:item.poll?.myVote === index ? theme.primary : theme.border,borderRadius:12,padding:8,flexDirection:"row",alignItems:"center",gap:8}}><Ionicons name={item.poll?.myVote === index ? "radio-button-on" : "radio-button-off"} size={17} color={String(theme.primary)}/><AppText style={{flex:1}}>{option.text}</AppText><AppText variant="caption" muted>{option.votes}</AppText></Pressable>)}</View> : null}
          </>
        )}
        {!inlineTime ? <View style={[styles.footer, voiceOnly && !item.reactions.length && { position: "absolute", right: 10, bottom: 7 }]}>
        <MessageReactions item={item} />
        <View style={styles.meta}>
          {item.viewCount !== undefined ? <Pressable disabled={!onViewers} accessibilityRole="button" accessibilityLabel={`${item.viewCount}`} onPress={event => {event.stopPropagation(); onViewers?.();}} style={{flexDirection:"row",alignItems:"center",gap:3}}><Ionicons name="eye-outline" size={13} color={String(theme.textMuted)}/><AppText variant="caption" muted>{item.viewCount}</AppText></Pressable> : null}
          {item.pinned ? (
            <Ionicons name="pin" size={12} color={String(theme.primary)} />
          ) : null}
          {item.edited ? (
            <AppText variant="caption" muted>
              {c.edited}
            </AppText>
          ) : null}
          <AppText variant="caption" color={String(theme.textMuted)}>
            {time}
          </AppText>
          {item.pending ? <Ionicons accessibilityLabel={c.pending} name="time-outline" size={15} color={String(theme.textMuted)}/> : item.own ? (
            <Ionicons
              accessibilityLabel={
                room.peerReadSeq >= item.seq ? c.read : c.sent
              }
              name={
                room.peerReadSeq >= item.seq ? "checkmark-done" : "checkmark"
              }
              size={16}
              color={
                room.peerReadSeq >= item.seq ? theme.primary : theme.textMuted
              }
            />
          ) : null}
        </View>
        </View> : null}
        {room.kind === "channel" && !item.deleted && onComments ? <Pressable accessibilityRole="button" accessibilityLabel={`${c.comments}: ${item.commentCount ?? 0}`} onPress={event => { event.stopPropagation(); onComments(); }} style={{borderTopWidth:1,borderTopColor:theme.border,marginTop:5,paddingTop:8,paddingBottom:3,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:6}}><Ionicons name="chatbubble-outline" size={15} color={String(theme.primary)}/><AppText variant="caption" color={String(theme.primary)}>{c.comments} · {item.commentCount ?? 0}</AppText></Pressable> : null}
      </MessagePressable>
    </Animated.View>
  );
});
const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 7, paddingVertical: 3 },
  bubble: {
    maxWidth: "84%",
    minWidth: 80,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 6,
    borderRadius: 20,
    borderWidth: 1,
    gap: 3,
  },
  quote: { borderLeftWidth: 3, borderRadius: 6, overflow: "hidden", paddingLeft: 9, paddingRight: 8, paddingVertical: 5, gap: 2 },
  file: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 180,
    maxWidth: 260,
  },
  meta: {
    flexDirection: "row",
    gap: 5,
    alignSelf: "flex-end",
    alignItems: "center",
    marginLeft: "auto",
  },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", columnGap: 8, rowGap: 4 },
});
