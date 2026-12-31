import { useState } from "react";
import { Pressable, TextInput, View, Text, StyleSheet } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { request } from "@/lib/api";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAppStore } from "@/store/app-store";

type Group = "new" | "regular" | "other";
type Player = { _id:string; name:string; username?:string; days:number; views:number; nanoUsd:number; group:Group };
const groups = { all:"Все", new:"Новые", regular:"Постоянные", other:"Остальные" };
const usd = (n:number) => "$" + (n/1e9).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits: n>0 && n<10000 ? 9 : 5});

export function PlayerIncome({token}:{token:string}) {
  const theme = useAppTheme();
  const owner = useAppStore(s=>s.user.role === "owner" ? s.user.id : "");
  const [period,setPeriod] = useState(7);
  const [group,setGroup] = useState<keyof typeof groups>("all");
  const [search,setSearch] = useState("");
  const [limit,setLimit] = useState(10);
  const [open,setOpen] = useState(false);
  const report = useQuery({
    queryKey:["admin","player-income",owner,period],
    enabled: !!owner && open, gcTime:0, retry:1,
    queryFn:()=>request<Player[]>("/ads/player-income?days="+period,{token})
  });
  if (!owner) return null;
  const players = report.data ?? [];
  const q = search.trim().toLowerCase().replace(/^@/,"");
  const rows = players.filter(p=>(group==="all" || p.group===group) &&
    [p.name,p.username,p._id].some(s=>s?.toLowerCase().includes(q)));
  const text = {color:String(theme.text)}, muted = {color:String(theme.textMuted)};
  const line = {borderColor:String(theme.border)};
  const link = {color:String(theme.primary),fontWeight:"600" as const};
  return <View style={[styles.panel,line]}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)} style={styles.row}>
      <Text style={[text,styles.heading]}>Доход от рекламы Яндекса</Text>
      <Text style={link}>{open?"Свернуть":"По игрокам →"}</Text>
    </Pressable>
    {open && <>
      <View style={styles.row}>
        {[1,7,30,90].map(d=><Pressable key={d} onPress={()=>{setPeriod(d);setLimit(10)}}>
          <Text style={[styles.option,d===period?link:muted]}>{d===1?"Сегодня":d+" дн."}</Text>
        </Pressable>)}
        <Pressable onPress={()=>void report.refetch()}><Text style={link}>Обновить</Text></Pressable>
      </View>
      <Text style={muted}>Оценка SDK в USD · Android с 1.4.8 · время Ташкента. Среднее включает игроков без показов. Старые версии без аналитики не учитываются.</Text>
      {report.isFetching && <Text style={muted}>Загрузка…</Text>}
      {report.isError && <Text style={text}>Не удалось обновить отчёт.</Text>}
      {report.data && !players.length && <Text style={text}>За этот период ещё нет данных с подключённых устройств.</Text>}
      {!!players.length && <>
        <View style={styles.row}>
          {(Object.keys(groups) as (keyof typeof groups)[]).map(g=>{
            const list=g==="all"?players:players.filter(p=>p.group===g);
            const total=list.reduce((n,p)=>n+p.nanoUsd,0);
            return <Pressable key={g} onPress={()=>{setGroup(g);setLimit(10)}} style={[styles.tile,line,group===g && {borderColor:theme.primary}]}>
              <Text style={g===group?link:text}>{groups[g]} · {list.length}</Text>
              <Text style={[text,styles.heading]}>{usd(total)}</Text>
              <Text style={muted}>На игрока {list.length?usd(total/list.length):"—"}</Text>
              <Text style={muted}>Показов {list.reduce((n,p)=>n+p.views,0)}</Text>
            </Pressable>
          })}
        </View>
        <Text style={muted}>Новые зарегистрировались за последние 7 дней. Постоянные — остальные игроки с активностью минимум в 3 дня выбранного периода.</Text>
        <TextInput style={[styles.input,line,text]} placeholder="Имя, @ник или ID" placeholderTextColor={muted.color} value={search} onChangeText={v=>{setSearch(v);setLimit(10)}} />
        {rows.slice(0,limit).map(p=><View key={p._id} style={[styles.row,styles.player,line]}>
          <View style={{flex:1,minWidth:140}}><Text style={text}>{p.name} {p.username?"@"+p.username:""}</Text>
            <Text selectable style={[muted,{fontSize:12}]}>{p._id}</Text></View>
          <Text style={muted}>{groups[p.group]} · {p.days} дн. · {p.views} показов</Text>
          <Text style={link}>{usd(p.nanoUsd)}</Text>
        </View>)}
        {!rows.length && <Text style={muted}>Игроки не найдены</Text>}
        {rows.length>limit && <Pressable onPress={()=>setLimit(limit+25)}><Text style={link}>Показать ещё · осталось {rows.length-limit}</Text></Pressable>}
      </>}
    </>}
  </View>;
}
const styles=StyleSheet.create({
  panel:{padding:18,gap:14,borderWidth:1,borderRadius:18},
  row:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:12},
  heading:{fontSize:18,fontWeight:"700"},option:{paddingVertical:6},
  tile:{flexGrow:1,minWidth:155,borderWidth:1,borderRadius:12,padding:12,gap:6},
  input:{padding:12,borderWidth:1,borderRadius:10},player:{borderTopWidth:1,paddingTop:10}
});
