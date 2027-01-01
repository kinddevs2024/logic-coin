import {useId,useState} from 'react';
import {Box,Button,ButtonBase,IconButton,Popover,Stack,TextField,Typography} from '@mui/material';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';

type DateRange = {from:string;to:string};
const weekdayNames = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const monthFormat = new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
const dayFormat = new Intl.DateTimeFormat('ru-RU',{dateStyle:'full',timeZone:'UTC'});
const asDate = (day:string) => new Date(day + 'T12:00:00Z');
const monthStart = (day:string) => day.slice(0,7)+'-01';
const label = (day:string) => day.split('-').reverse().join('.');

function parseLabel(value:string) {
 const match = /^([0-9]{2})\.([0-9]{2})\.([0-9]{4})$/.exec(value.trim());
 if (!match) return null;
 const day = [match[3],match[2],match[1]].join('-');
 const date = asDate(day);
 return day >= '0100-01-01' && Number.isFinite(+date) && date.toISOString().slice(0,10) === day ? day : null;
}

function changeMonth(day:string, amount:number) {
 const date = asDate(day);
 date.setUTCMonth(date.getUTCMonth()+amount);
 return date.toISOString().slice(0,10);
}

export function OverviewChartDateRange({from,to,maxDay,selected,onApply}: DateRange & {
 maxDay:string;selected:boolean;onApply:(range:DateRange)=>void;
}) {
 const id = useId();
 const [anchor,setAnchor] = useState<HTMLButtonElement|null>(null);
 const [month,setMonth] = useState(monthStart(to));
 const [inputs,setInputs] = useState({from:label(from),to:label(to)});
 const [start,setStart] = useState<string|null>(null);
 const pickedFrom = parseLabel(inputs.from);
 const pickedTo = parseLabel(inputs.to);
 const valid = pickedFrom !== null && pickedTo !== null && pickedFrom <= pickedTo && pickedTo <= maxDay;
 const firstWeekday = (asDate(month).getUTCDay()+6)%7;
 const monthDays = Math.round((+asDate(changeMonth(month,1)) - +asDate(month))/86_400_000);
 const apply = () => {
  if (!valid) return;
  onApply({from:pickedFrom,to:pickedTo});
  setAnchor(null);
 };
 const pick = (day:string) => {
  if (!start) {
   setStart(day);
   setInputs({from:label(day),to:label(day)});
   return;
  }
  setInputs(day < start ? {from:label(day),to:label(start)} : {from:label(start),to:label(day)});
  setStart(null);
 };

 return <>
  <Button id="admin-chart-range-trigger" size="small"
   aria-label={`Выбрать даты, ${label(from)} — ${label(to)}`}
   aria-haspopup="dialog" aria-expanded={Boolean(anchor)} aria-controls={anchor ? id : undefined}
   startIcon={<CalendarTodayOutlined fontSize="small"/>} endIcon={<ExpandMoreRounded fontSize="small"/>}
   variant={selected ? 'contained' : 'outlined'} disableElevation
   onClick={e=>{setMonth(monthStart(to));setInputs({from:label(from),to:label(to)});setStart(null);setAnchor(e.currentTarget);}}
   sx={{minHeight:38,whiteSpace:'nowrap',borderRadius:2,textTransform:'none'}}>
   {selected ? (from === to ? label(to) : label(from) + ' — ' + label(to)) : 'Даты'}
  </Button>
  <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={()=>setAnchor(null)}
   anchorOrigin={{vertical:'bottom',horizontal:'left'}} slotProps={{paper:{id,role:'dialog','aria-label':'Диапазон дат графика',sx:{mt:.6,p:1.5,width:340,maxWidth:'calc(100vw - 24px)',borderRadius:2}}}}>
   <Box component="form" onSubmit={e=>{e.preventDefault();apply();}}>
    <Stack direction="row" spacing={1} sx={{mb:1.5}}>
     {(['from','to'] as const).map((field,i)=><TextField key={field} fullWidth size="small" label={i===0?'Начало':'Конец'} placeholder="ДД.ММ.ГГГГ" value={inputs[field]}
      onChange={e=>{setInputs({...inputs,[field]:e.target.value});setStart(null);}}
      onBlur={()=>{const day=parseLabel(inputs[field]);if(day&&day<=maxDay)setMonth(monthStart(day));}}/>)}
    </Stack>
    <Stack direction="row" justifyContent="space-between" alignItems="center">
     <IconButton type="button" size="small" aria-label="Предыдущий месяц диапазона" disabled={month <= '0100-01-01'} onClick={()=>setMonth(changeMonth(month,-1))}><ChevronLeftRounded/></IconButton>
     <Typography variant="subtitle2" sx={{textTransform:'capitalize'}}>{monthFormat.format(asDate(month))}</Typography>
     <IconButton type="button" size="small" aria-label="Следующий месяц диапазона" disabled={month>=monthStart(maxDay)} onClick={()=>setMonth(changeMonth(month,1))}><ChevronRightRounded/></IconButton>
    </Stack>
    <Box sx={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:.25,textAlign:'center',my:.6}}>
     {weekdayNames.map(day=><Typography key={day} variant="caption" color="text.secondary" sx={{py:.5}}>{day}</Typography>)}
     {Array.from({length:firstWeekday},(_,i)=><Box key={'blank'+i}/>)}
     {Array.from({length:monthDays},(_,i)=>{
      const day = month.slice(0,8) + String(i+1).padStart(2,'0');
      const endpoint = day === pickedFrom || day === pickedTo;
      const inRange = valid && day >= pickedFrom && day <= pickedTo;
      return <ButtonBase key={day} type="button" aria-label={dayFormat.format(asDate(day))} aria-pressed={inRange} disabled={day>maxDay}
       onClick={()=>pick(day)} sx={{height:34,borderRadius:1.25,fontSize:13,
        ...(endpoint?{bgcolor:'primary.main',color:'primary.contrastText'}:inRange?{bgcolor:'action.selected'}:{}),
        '&.Mui-disabled':{color:'text.disabled'},'&:focus-visible':{outline:'2px solid',outlineColor:'primary.main',outlineOffset:1},
        '&:hover':endpoint?{bgcolor:'primary.dark'}:{bgcolor:'action.hover'}}}>{i+1}</ButtonBase>;
     })}
    </Box>
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{mt:1}}>
     <Typography variant="caption" color="text.secondary">{start ? 'Выберите последний день' : 'Даты включительно'}</Typography>
     <Button type="submit" size="small" variant="contained" disableElevation disabled={!valid}>Применить</Button>
    </Stack>
   </Box>
  </Popover>
 </>;
}
