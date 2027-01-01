import { dailyChallengeGameCount } from "@/lib/date";
import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useRouter} from 'expo-router';
import {Box,Button,Chip,Paper,Typography} from '@mui/material';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined';
import ArrowDownwardOutlined from '@mui/icons-material/ArrowDownwardOutlined';
import SportsEsportsOutlined from '@mui/icons-material/SportsEsportsOutlined';
import {AdminOverviewCharts} from '@/components/admin/admin-overview-charts.web';
import {useAdminSession} from '@/components/admin/admin-session';
import {OverviewCalendar} from '@/components/admin/overview-calendar.web';
import {AdminDataState,AdminMetricCard,AdminPageHeader,formatUnits} from '@/components/admin/admin-ui';
import {adminApi,type AdminOverview} from '@/lib/api';

const metrics=[
 {key:'registrations',label:'Новые регистрации',help:'Аккаунты, созданные за выбранный день в часовом поясе платформы. Сравнение — с предыдущим днём.'},
 {key:'totalUsers',label:'Всего пользователей',help:'Количество аккаунтов, которые сейчас хранятся в базе, за всё время. Удалённые аккаунты не учитываются. Этот показатель не ограничен выбранной датой.'},
 {key:'activePlayers',label:'Активные за день',help:'Уникальные пользователи, у которых за день был вход, награда за вход, начало или завершение игры либо запись активности. Каждый человек считается один раз. Это не одновременный онлайн.'},
 {key:'challengeParticipants',label:'Участники челленджа',help:'Уникальные пользователи, начавшие хотя бы одну игру челленджа за выбранный день.'},
 {key:'completedAttempts',label:'Завершённые игры',help:'Завершённые попытки в режиме челленджа. Один игрок может завершить несколько игр. Тренировки не учитываются.'},
 {key:'completedAllGames',label:'Все игры челленджа за день',help:'Участники, которые завершили все игры, назначенные на выбранный день. Повторные попытки и тренировки не учитываются.'},
 {key:'completedAllGames5Days',label:'Все игры · 5 дней подряд',help:'Участники, которые завершили все назначенные игры в каждый из пяти календарных дней, включая выбранный.'},
 {key:'activePlayers7Days',label:'Все игры · 6 из 7 дней',help:'Участники, которые завершили все назначенные игры минимум в шести из семи последних завершённых челленджей к выбранной дате. Один челлендж можно пропустить.'},
 {key:'coinsIssued',label:'Выдано coin',help:'Сумма начислений внутренних coin из журнала операций за день. Это монеты, а не число получателей и не денежные выплаты.'},
 {key:'moneyIssuedUnits',label:'Выдано LC',help:'Все положительные начисления LC из журнала кошелька за день. Списания не вычитаются. Это не сумма одобренных или оплаченных выводов.'},
] as const;

const issuedMetrics = [
 {key:'challengePrizes',label:'Призы за челленджи ($)'},
 {key:'rafflePrizes',label:'Призы за розыгрыши ($)'},
 {key:'referralBonuses',label:'Реферальные бонусы ($)'},
 {key:'other',label:'Прочие начисления ($)'},
] as const;
const chartOptions = [
 ...metrics.filter(metric => metric.key !== 'totalUsers').map(metric => ({
  key: metric.key,
  label: metric.key === 'moneyIssuedUnits' ? 'Выдано LC, всего ($)' : metric.label,
  money: metric.key === 'moneyIssuedUnits',
  value: (data: AdminOverview) => data[metric.key],
 })),
 ...issuedMetrics.map(metric => ({
  ...metric,
  money: true,
  value: (data: AdminOverview) => data.moneyIssuedBySource?.[metric.key] ?? null,
 })),
 {
  key: 'challengePool',
  label: 'Фонд челленджа ($)',
  money: true,
  value: (data: AdminOverview) => data.challenge?.prizePoolUnits ?? null,
 },
 {
  key: 'challengeDistributed',
  label: 'Распределено из фонда ($)',
  money: true,
  value: (data: AdminOverview) => data.settlement?.status === 'settled' ? data.settlement.cashDistributedUnits : null,
 },
];

const overviewQueryOptions = {staleTime: 60_000, retry: 1};

function growth(a:number|undefined,b:number|undefined){return a===undefined||b===undefined||b===0?null:(a-b)/b*100;}
export default function MaterialAdminOverview() {
 const {adminToken} = useAdminSession();
 const router = useRouter();
 const [selectedDay, setSelectedDay] = useState<string>();
 const queryClient = useQueryClient();

 const today = useQuery({
  ...overviewQueryOptions,
  queryKey: ['admin', 'overview-today', adminToken],
  queryFn: ({signal}) => adminApi.overview(undefined, adminToken, signal),
 });
 const selected = useQuery({
  ...overviewQueryOptions,
  queryKey: ['admin', 'overview-selected', selectedDay, adminToken],
  queryFn: ({signal}) => adminApi.overview(selectedDay, adminToken, signal),
  enabled: selectedDay !== undefined,
 });
 const current = selectedDay === undefined ? today : selected;
 const day = selectedDay ?? today.data?.dayKey;
 const maxDay = today.data?.dayKey ?? new Date().toISOString().slice(0, 10);
 const timezone = today.data?.timezone ?? current.data?.timezone;
 const precedingDay = day && new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10);
 const previous = useQuery({
  ...overviewQueryOptions,
  queryKey: ['admin','overview-previous',precedingDay,adminToken],
  queryFn: ({signal}) => adminApi.overview(precedingDay,adminToken,signal),
  enabled: !!precedingDay,
 });
 const todayChallenge = today.data?.challenge;
 const todayGames = todayChallenge?.publishedAt ? todayChallenge.games : [];
 const todayLabel = today.data?.dayKey.split('-').reverse().join('.');

 const refresh = () => {
  void current.refetch();
  void previous.refetch();
  void queryClient.invalidateQueries({queryKey:['admin','overview-chart']});
  if (selectedDay !== undefined) void today.refetch();
 };
 return <Box sx={{minWidth:0}}>
 <AdminPageHeader title="Обзор платформы" description="" action={<Button variant="outlined" startIcon={<RefreshOutlined/>} onClick={refresh} disabled={current.isFetching}>Обновить</Button>}/>
 <Box sx={{display:'flex',gap:2,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',mb:2.5}}>
  <Typography fontWeight={650}>Показатели за день{timezone ? ` · ${timezone}` : ''}</Typography>
  <OverviewCalendar
   value={day ?? maxDay}
   maxDay={maxDay}
   onChange={value => setSelectedDay(value === today.data?.dayKey ? undefined : value)}
  />
 </Box>
 {current.isPending?<AdminDataState loading/>:current.error&&!current.data?<AdminDataState error={current.error} onRetry={refresh}/>:<Box sx={{display:'grid',gridTemplateColumns:{xs:'repeat(2,minmax(0,1fr))',sm:'repeat(3,minmax(0,1fr))',md:'repeat(4,minmax(0,1fr))'},gap:1.25,mb:2.5,'@media (min-width:1200px)':{gridTemplateColumns:'repeat(5,minmax(0,1fr))'}}}>
 {metrics.map(m=>{const value=current.data?.[m.key]??0;const delta=m.key==='totalUsers'?null:growth(value,previous?.data?.[m.key]);return <Box key={m.key} sx={{minWidth:0,display:'flex'}}><AdminMetricCard label={m.label} value={formatUnits(value)} explanation={m.help} detail={m.key==='totalUsers'?'':delta===null?'—':<Box component="span" sx={{display:'inline-flex',alignItems:'center',gap:.4}}>{delta===0?null:delta>0?<ArrowUpwardOutlined sx={{fontSize:14}}/>:<ArrowDownwardOutlined sx={{fontSize:14}}/>}{delta===0?'0%':`${Math.abs(delta).toLocaleString('ru-RU',{maximumFractionDigits:1})}%`}</Box>} tone={delta!==null&&delta<0?'danger':'success'}/></Box>})}</Box>}
 {today.data && timezone && <AdminOverviewCharts maxDay={maxDay} token={adminToken} timezone={timezone} metrics={chartOptions}/>}
 <Paper component="section" aria-labelledby="admin-today-challenge-games" variant="outlined" sx={{borderRadius:2,p:2.5,borderColor:'divider'}}>
  <Box sx={{display:'flex',gap:2,justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',mb:2}}>
   <Box>
    <Typography id="admin-today-challenge-games" variant="h6">Игры сегодняшнего челленджа</Typography>
    {today.data && <Typography variant="body2" color="text.secondary">
     {todayLabel} · {todayChallenge?.publishedAt ? `${todayGames.length} из ${dailyChallengeGameCount(todayChallenge.dayKey)} игр` : 'Челлендж не опубликован'}
    </Typography>}
   </Box>
   <Button variant="outlined" onClick={()=>router.push('/admin/challenges' as never)}>Управлять</Button>
  </Box>
  <AdminDataState loading={today.isPending} error={today.error} onRetry={()=>void today.refetch()}/>
  <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))',lg:'repeat(3,minmax(0,1fr))'},gap:1.5}}>
   {todayGames.map((game,i)=><Box key={game.key} sx={{display:'flex',alignItems:'center',gap:1.5,border:'1px solid',borderColor:'divider',borderRadius:1.5,p:1.5}}>
    <Chip label={i+1} size="small" color="primary" variant="outlined"/>
    <SportsEsportsOutlined color="primary"/>
    <Typography variant="body2" fontWeight={550}>{game.title}</Typography>
   </Box>)}
  </Box>
 </Paper>
 </Box>;
}
