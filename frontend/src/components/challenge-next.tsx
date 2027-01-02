import { View, Pressable } from "react-native";
import { AppText } from "@/components/app-text";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import type { TodayChallenges } from "@/types";

const copy = {
  ru: ["Продолжить", "Последняя игра", "Все игры пройдены. Итоги после закрытия дня.", "10% фонда — для новичков без денежного выигрыша в челленджах. В первые 7 дней завершите все игры дня. Долю делят до 10 лучших новичков вне денежных мест."],
  uz: ["Davom etish", "Oxirgi o‘yin", "Barcha o‘yinlar yakunlandi. Natija kun oxirida chiqadi.", "Jamg‘armaning 10% qismi hali sinovda pul yutmagan yangi o‘yinchilar uchun. Dastlabki 7 kun ichida kunning barcha o‘yinlarini tugating. Ulush pul yutmagan eng yuqori reytingli 10 tagacha yangi o‘yinchi o‘rtasida bo‘linadi."],
  en: ["Continue", "Last game", "All games complete. Results are final at the end of the day.", "10% of the pool is for newcomers without a past challenge cash win. Finish all daily games in your first 7 days. Up to 10 top newcomers outside the regular cash places share this amount."],
};

export function ChallengeNext({today, busy, play}: {today: TodayChallenges; busy: boolean; play: (key:string)=>void}) {
  const theme = useAppTheme();
  const {language} = useTranslation();
  const [resume,last,done,rules] = copy[language];
  const games = today.games;
  const remaining = games.filter(g => g.state.status !== "completed");
  const next = remaining.find(g => g.state.status === "started") ?? remaining[0];
  const count = games.length - remaining.length;
  const showRules = !!today.prizes?.newcomerPoolUnits;
  const started = count > 0 || next?.state.status === "started";
  if (!games.length || (!started && !showRules)) return null;
  return <View style={{gap:8,marginTop:10}}>
    {started && <Pressable accessibilityRole={next ? "button" : "text"}
      disabled={!next || busy} onPress={() => next && play(next.key)}
      style={({pressed}) => ({paddingVertical:12,paddingHorizontal:16,borderRadius:18,
        borderColor:String(theme.primary),borderWidth:1,opacity:pressed || busy ? 0.65 : 1,gap:8})}>
      <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
        <AppText variant="label" style={{flex:1}}>{next ? (remaining.length === 1 ? last : resume) + " · " + (next.titleI18n?.[language] || next.title) + " →" : done}</AppText>
        <AppText variant="label" color={String(theme.primary)}>{count}/{games.length}</AppText>
      </View>
      <View style={{height:4,borderRadius:2,overflow:"hidden"}}>
        <View style={{position:"absolute",inset:0,backgroundColor:String(theme.primary),opacity:0.15}} />
        <View style={{height:4,width:`${100 * count / games.length}%`,backgroundColor:String(theme.primary)}} />
      </View>
    </Pressable>}
    {showRules && <AppText muted variant="caption">{rules}</AppText>}
  </View>;
}
