import {useCallback,useMemo,useState} from 'react';
import {useMutation,useQueries,useQuery,useQueryClient} from '@tanstack/react-query';
import {Alert,Box,Button,CircularProgress,FormControl,IconButton,InputLabel,MenuItem,Paper,Popover,Select,Stack,ToggleButton,ToggleButtonGroup,Typography} from '@mui/material';
import {LineChart} from '@mui/x-charts/LineChart';
import {BarChart} from '@mui/x-charts/BarChart';
import {ScatterChart} from '@mui/x-charts/ScatterChart';
import TuneRounded from '@mui/icons-material/TuneRounded';
import {FullTimeChart,type TimeChunk} from './full-time-chart.web';
import {OverviewChartDateRange} from './overview-chart-date-range.web';
import {formatUnits} from '@/components/admin/admin-ui';
import {request,type AdminOverview} from '@/lib/api';
import {formatMoney} from '@/lib/format';

const historyConcurrency = 3;
let historyInFlight = 0;
const historyWaiting: (() => void)[] = [];

async function readChartData<T>(path: string, token: string, signal: AbortSignal) {
 if (historyInFlight < historyConcurrency) {
  historyInFlight++;
 } else {
  await new Promise<void>(resolve => historyWaiting.push(resolve));
 }
 try {
  signal.throwIfAborted();
  return await request<T>(path, {token,signal});
 } finally {
  const next = historyWaiting.shift();
  if (next) next();
  else historyInFlight--;
 }
}
type Grouping = 'day' | 'hour' | 'minute';
const styles = [
 {key:'line', label:'Плавная линия'},
 {key:'area', label:'Область'},
 {key:'column', label:'Столбцы'},
 {key:'bar', label:'Горизонтальные полосы'},
 {key:'scatter', label:'Точки'},
] as const;

type ChartStyle = typeof styles[number]['key'];
type Panel = {metric: string; style: ChartStyle};
const presets = [
 {period:1,label:'Сегодня'},
 {period:0,label:'Вчера'},
 {period:7,label:'Неделя'},
 {period:30,label:'Месяц'},
 {period:90,label:'Квартал'},
] as const;
type Period = typeof presets[number]['period'] | 14;
type Preferences = {from: string; to: string; period: Period | null; grouping: Grouping; panels: [Panel, Panel]; size?: 'regular' | 'large'};
const timeChunkDays = 14;
type Metric = {key: string; label: string; money: boolean; value: (data: AdminOverview) => number | null};
const dailyMetrics = new Set(['completedAllGames','completedAllGames5Days','activePlayers7Days','challengePool','challengeDistributed']);
const DAY_MS = 86_400_000;
const dailyPageSize = 90;
const preferencesEndpoint = '/admin/overview/chart-preferences';

function shiftDay(day: string, n: number) {
 return new Date(Date.parse(day) + DAY_MS * n).toISOString().slice(0, 10);
}

function rangeFor(anchor: string, period: NonNullable<Preferences['period']>) {
 if (period === 0) {
  const yesterday = shiftDay(anchor, -1);
  return {from:yesterday,to:yesterday};
 }
 return {from: shiftDay(anchor, 1 - period), to: anchor};
}

function dateLabel(value: string) {
 return value.slice(0, 10).split('-').reverse().join('.');
}

function Chart({panel, metric, dates, values, grouping, timezone, height}: {
 panel: Panel; metric: Metric; dates: string[]; values: (number | null)[];
 grouping: Grouping; timezone: string; height:number;
}) {
 const color = '#3b93ff';
 const compact = new Intl.NumberFormat('ru-RU', {notation:'compact', maximumFractionDigits:1});
 const clock = new Intl.DateTimeFormat('ru-RU', {timeZone:timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const calendar = new Intl.DateTimeFormat('ru-RU', {timeZone:timezone,day:'2-digit',month:'2-digit',year:'numeric'});
 const formatDate = (value: string, tick: boolean) => {
  if (grouping === 'day') return tick ? dateLabel(value).slice(0, 5) : dateLabel(value);
  const timestamp = new Date(value);
  return tick ? clock.format(timestamp) : calendar.format(timestamp) + ' ' + clock.format(timestamp) + ' ' + timezone;
 };
 const axisLabel = (value: number) => metric.money ? formatMoney(value * 100) : compact.format(value);
 const valueLabel = (value: number | null) => value === null ? 'Нет данных' : metric.money ? formatMoney(value * 100) : formatUnits(value);
 const data = values.map(value => value === null ? null : metric.money ? value / 100 : value);
 const min = data.some(value => value !== null && value < 0) ? undefined : 0;
 const every = Math.max(1, Math.ceil(dates.length / 8));
 const labelEvery = (_: unknown, i: number) => i % every === 0;
 const category = {data: dates, tickLabelInterval: labelEvery, valueFormatter: (v:string, ctx:{location:string}) => formatDate(v, ctx.location === 'tick')};
 const numeric = {min, valueFormatter: axisLabel};
 const shared = {skipAnimation: true, hideLegend: true, height, margin:{left:6,right:13,top:12,bottom:12}};
 const series = {data, label:metric.label, color, valueFormatter:valueLabel};
 if (!data.some(value => value !== null)) {
  return <Box sx={{display:'grid',placeItems:'center',height,color:'text.secondary'}}>Нет данных за этот период</Box>;
 }
 if (panel.style === 'column') return <BarChart {...shared} xAxis={[{...category,scaleType:'band'}]} yAxis={[{...numeric,width:72}]} series={[series]} grid={{horizontal:true}} borderRadius={4}/>;
 if (panel.style === 'bar') return <BarChart {...shared} height={Math.max(height, dates.length * 16 + 65)} layout="horizontal" xAxis={[numeric]} yAxis={[{...category,scaleType:'band',width:65}]} series={[series]} grid={{vertical:true}} borderRadius={4}/>;
 if (panel.style === 'scatter') return <ScatterChart {...shared}
  xAxis={[{min:0,max:Math.max(1, dates.length - 1),tickInterval:dates.map((_, i) => i).filter(i => labelEvery(null,i)),valueFormatter:(i:number, ctx:{location:string}) => dates[i] ? formatDate(dates[i],ctx.location === 'tick') : ''}]}
  yAxis={[{...numeric,width:72}]}
  series={[{label:metric.label,color,markerSize:4,data:data.flatMap((y,x)=> y === null ? [] : [{x,y,id:x}]),
   valueFormatter: point => point ? formatDate(dates[point.x]!, false) + ' · ' + valueLabel(point.y) : ''}]}
  grid={{horizontal:true}}/>;
 return <LineChart {...shared} xAxis={[{...category,scaleType:'point'}]} yAxis={[{...numeric,width:72}]}
  series={[{...series,curve:'monotoneX',area:panel.style === 'area', showMark:panel.style === 'line' && dates.length <= 32}]}
  grid={{horizontal:true}} sx={{'& .MuiAreaElement-root':{fillOpacity:.15}}}/>;
}

function ChartControls({initial, maxDay, token, timezone, metrics}: {
 initial: Preferences | null; maxDay: string; token: string; timezone: string; metrics: Metric[];
}) {
 const [view, setView] = useState<Preferences>(initial ?? {
  ...rangeFor(maxDay, 7), period:7, grouping:'day',
  panels:[{metric:'activePlayers',style:'line'},{metric:'coinsIssued',style:'column'}],
 });
 const [settingsAnchor,setSettingsAnchor] = useState<HTMLButtonElement|null>(null);
 const [page, setPage] = useState(0);
 const [saved, setSaved] = useState(false);
 const [saveError, setSaveError] = useState(false);
 const queryClient = useQueryClient();
 const {from,to} = view.period === null ? view : rangeFor(maxDay, view.period);
 const height = view.size === 'large' ? 460 : 315;
 const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
 const daily = view.grouping === 'day';
 const dailyPages = Math.ceil(days / dailyPageSize);
 const boundedPage = Math.min(page, dailyPages - 1);
 const dailyDates = daily ? Array.from({length:Math.min(dailyPageSize, days - boundedPage * dailyPageSize)}, (_,i) =>
  shiftDay(to, -boundedPage * dailyPageSize - i)).reverse() : [];
 const available = daily ? metrics : metrics.filter(metric => !dailyMetrics.has(metric.key));
 const preferredPanel = view.panels[0];
 const metric = available.find(option => option.key === preferredPanel.metric) ?? available[0]!;
 const panel = {...preferredPanel,metric:metric.key};
 const history = useQueries({queries:dailyDates.map(day => ({
  queryKey:['admin','overview-chart','day',day,token],
  queryFn:({signal}:{signal:AbortSignal})=>readChartData<AdminOverview>("/admin/overview?readOnly=1&dayKey="+encodeURIComponent(day),token,signal),staleTime:120_000,retry:1,
 }))});
 const timeRanges = useMemo(() => daily ? [] : Array.from({length:Math.ceil(days/timeChunkDays)},(_,i)=>({
  from:shiftDay(from,i*timeChunkDays),
  to:shiftDay(from,Math.min(days,(i+1)*timeChunkDays)-1),
 })),[daily,days,from]);
 const intraday = useQueries({
  queries:timeRanges.map(range=>({
   queryKey:['admin','overview-chart','full-time',view.grouping,range.from,range.to,panel.metric,token],
   queryFn:({signal}:{signal:AbortSignal})=>readChartData<TimeChunk>('/admin/overview/chart?' + new URLSearchParams({
    ...range,grouping:view.grouping,full:'1',left:panel.metric,right:panel.metric,
   }),token,signal),
   staleTime:120_000,retry:1,
  })),
  combine:results=>({
   pending: results.some(query=>query.isPending),
   failed: results.some(query=>query.isError),
   chunks: results.flatMap(query=>query.data ? [query.data] : []),
  }),
 });
 const formatValue = useCallback((value:number)=>metric.money?formatMoney(value):formatUnits(value),[metric.money]);
 const {mutate:save, isPending:saving} = useMutation({
  mutationFn: (preferences:Preferences) => request<{preferences:Preferences}>(preferencesEndpoint,{token,method:'PUT',body:JSON.stringify(preferences)}),
  onSuccess: data => {queryClient.setQueryData(['admin','overview-chart-preferences',token],data);setSaved(true);},
  onError: () => setSaveError(true),
 });
 const dates = dailyDates;
 const visiblePage = boundedPage;
 const pages = daily ? dailyPages : 1;
 const pending = daily ? history.some(q=>q.isPending) : intraday.pending;
 const failed = daily ? history.some(q=>q.isError) : intraday.failed;
 const intervalCount = intraday.chunks.reduce((sum,chunk)=>sum+chunk.count,0);
 const changed = () => {setSaved(false);setSaveError(false);};
 const update = (next: Preferences) => {setView(next);changed();};
 const setPanel = (patch:Partial<Panel>) => update({...view,panels:[{...panel,...patch},view.panels[1]]});
 const values = history.map(query => query.data ? metric.value(query.data) : null);
 const loadedDays = daily ? history.filter(query=>query.data).length : 0;
 const formatCount = new Intl.NumberFormat("ru-RU");
 return <Box sx={{mb:3}}>
  <Paper variant="outlined" sx={{p:{xs:1.5,sm:2},borderRadius:2,mb:2}}>
   <Stack direction="row" alignItems="baseline" spacing={1} sx={{mb:1.25}}>
    <Typography variant="h6">Динамика</Typography>
    <Typography variant="caption" color="text.secondary">{timezone}</Typography>
   </Stack>
   <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" spacing={1}>
    <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" spacing={.25}
     role="group" aria-label="Период графиков"
     sx={{p:.375,bgcolor:'action.hover',borderRadius:2.25}}>
     {presets.map(({period,label})=><Button key={period} size="small" disableElevation
      variant={view.period === period ? 'contained' : 'text'} aria-pressed={view.period === period}
      onClick={()=>{update({...view,...rangeFor(maxDay,period),period});setPage(0);}}
      sx={{minWidth:0,minHeight:34,px:{xs:1,sm:1.5},borderRadius:1.75,textTransform:'none',
       ...(view.period !== period && {color:'text.primary'})}}>{label}</Button>)}
    </Stack>
    <OverviewChartDateRange from={from} to={to} maxDay={maxDay}
     selected={view.period === null || view.period === 14}
     onApply={range=>{update({...view,...range,period:null});setPage(0);}}/>
    <Select size="small" inputProps={{'aria-label':'Группировка'}} value={view.grouping}
     sx={{minHeight:38,minWidth:127,borderRadius:2}}
     onChange={e=>{update({...view,grouping:e.target.value as Grouping});setPage(0);}}>
     <MenuItem value="day">По дням</MenuItem><MenuItem value="hour">По часам</MenuItem><MenuItem value="minute">По минутам</MenuItem>
    </Select>
    <IconButton color={saved?'success':'primary'} size="small" aria-label="Настройки графиков"
     aria-haspopup="dialog" aria-expanded={Boolean(settingsAnchor)}
     onClick={e=>setSettingsAnchor(e.currentTarget)} sx={{width:38,height:38,border:1,borderColor:'divider',borderRadius:2}}>
     <TuneRounded fontSize="small"/>
    </IconButton>
    <Popover open={Boolean(settingsAnchor)} anchorEl={settingsAnchor} onClose={()=>setSettingsAnchor(null)}
     anchorOrigin={{vertical:'bottom',horizontal:'left'}}
     slotProps={{paper:{role:'dialog','aria-label':'Настройки графиков',sx:{mt:.6,p:1.5,minWidth:250,borderRadius:2}}}}>
     <Typography variant="subtitle2" sx={{mb:1}}>Размер графиков</Typography>
     <ToggleButtonGroup exclusive size="small" value={view.size ?? 'regular'} aria-label="Размер графиков"
      onChange={(_event,size:Preferences['size']|null)=>{if(size)update({...view,size});}} sx={{mb:1.5}}>
      <ToggleButton value="regular" sx={{textTransform:'none'}}>Обычный</ToggleButton>
      <ToggleButton value="large" sx={{textTransform:'none'}}>Крупный</ToggleButton>
     </ToggleButtonGroup>
     <Button fullWidth variant="contained" size="small" disableElevation
      onClick={()=>{changed();save({...view,from,to,panels:[panel,view.panels[1]]});}} disabled={saving}>
      {saved ? 'Настройки сохранены' : 'Сохранить для профиля'}
     </Button>
    </Popover>
   </Stack>
   {(dates.length > 0 || pages > 1) && <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" spacing={1} sx={{mt:1}}>
    {dates.length > 0 && <Typography variant="caption" color="text.secondary">
     {dateLabel(dates[0]!)}{dates.length > 1 ? ' — ' + dateLabel(dates[dates.length - 1]!) : ''}
     {daily && dates.length > 1 ? ` · ${dates.length} дн.` : ''}
    </Typography>}
    {pages > 1 && <>
     <Button size="small" disabled={pending || visiblePage >= pages - 1} onClick={()=>setPage(visiblePage+1)}>Раньше</Button>
     <Typography variant="caption">{pages-visiblePage} / {pages}</Typography>
     <Button size="small" disabled={pending || visiblePage === 0} onClick={()=>setPage(visiblePage-1)}>Позже</Button>
    </>}
   </Stack>}
   {!daily && <Typography display="block" variant="caption" color="text.secondary" sx={{mt:1}}>{dateLabel(from)} — {dateLabel(to)}{!pending && !failed ? ' · Интервалов: '+formatCount.format(intervalCount) : ''}</Typography>}
   {saveError && <Alert severity="error" sx={{mt:1}}>Настройки не сохранились. Повторите сохранение.</Alert>}
  </Paper>

  {failed && <Alert severity="warning" sx={{mb:2}} action={<Button onClick={()=>void queryClient.invalidateQueries({queryKey:['admin','overview-chart']})}>Повторить</Button>}>
   Часть данных не загрузилась. Пропуски на графике не означают нулевые значения.
  </Alert>}
  <Paper component="section" aria-label="График показателей" variant="outlined" sx={{p:{xs:1.5,sm:2},borderRadius:2,minWidth:0}}>
   <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center" sx={{mb:1}}>
    <FormControl size="small" sx={{minWidth:160,maxWidth:'100%'}}>
     <InputLabel id="admin-chart-metric">Показатель</InputLabel>
     <Select labelId="admin-chart-metric" label="Показатель" value={panel.metric} onChange={e=>setPanel({metric:e.target.value})}>
      {available.map(m=><MenuItem key={m.key} value={m.key}>{m.label}</MenuItem>)}
     </Select>
    </FormControl>
    <FormControl size="small" sx={{minWidth:155}}>
     <InputLabel id="admin-chart-style">Вид графика</InputLabel>
     <Select labelId="admin-chart-style" label="Вид графика" value={panel.style} onChange={e=>setPanel({style:e.target.value as ChartStyle})}>
      {styles.map(style=><MenuItem key={style.key} value={style.key}>{style.label}</MenuItem>)}
     </Select>
    </FormControl>
    {daily && pending && <Typography role="status" variant="caption" color="text.secondary">Данные загружаются · {loadedDays} из {dates.length}</Typography>}
   </Stack>
   {pending && (!daily || !values.some(v=>v!==null)) && <Box sx={{display:'grid',placeItems:'center',height}}>
    <CircularProgress size={26} aria-label="Загрузка графика"/>
   </Box>}
   {daily && (!pending || values.some(v=>v!==null)) && <Chart panel={panel} metric={metric} dates={dates} values={values} grouping="day" timezone={timezone} height={height}/>}
   {view.grouping !== 'day' && !pending && !failed && <FullTimeChart key={[from,to,view.grouping,panel.metric].join(':')}
    chunks={intraday.chunks} grouping={view.grouping} timezone={timezone} height={height} style={panel.style} formatValue={formatValue}/>}

  </Paper>
 </Box>;
}

export function AdminOverviewCharts(props:{maxDay:string; token:string; timezone:string; metrics:Metric[]}) {
 const preferences = useQuery({
  queryKey:['admin','overview-chart-preferences',props.token],
  queryFn:({signal})=>request<{preferences:Preferences|null}>(preferencesEndpoint,{token:props.token,signal}),
  staleTime:300_000,retry:1,
 });
 if (preferences.isPending) return <Typography sx={{my:2}} color="text.secondary">Загружаем настройки графиков…</Typography>;
 if (preferences.isError) return <Alert severity="error" sx={{mb:2}} action={<Button onClick={()=>void preferences.refetch()}>Повторить</Button>}>Настройки графиков не загрузились.</Alert>;
 return <ChartControls {...props} initial={preferences.data?.preferences ?? null}/>;
}
