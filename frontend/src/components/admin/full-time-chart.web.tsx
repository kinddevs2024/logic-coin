import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {Box,Button,Stack,Typography} from '@mui/material';
import {useTheme} from '@mui/material/styles';

export type TimeChunk = { start:number;interval:number;count:number;values:{_id:number;value:number}[] };

export function FullTimeChart({chunks,grouping,timezone,height,style,formatValue}: {
 chunks:TimeChunk[];grouping:'hour'|'minute';timezone:string;height:number;
 style:'line'|'area'|'column'|'bar'|'scatter';formatValue:(value:number)=>string;
}) {
 const theme=useTheme();
 const canvas=useRef<HTMLCanvasElement>(null);
 const container=useRef<HTMLDivElement>(null);
 const id=useId();
 const [width,setWidth]=useState(0);
 const [focus,setFocus]=useState<number|null>(null);
 const [window,setWindow]=useState<{start:number;count:number}|null>(null);
 useEffect(()=>{
  const el=container.current;
  if (!el) return;
  const observer=new ResizeObserver(([entry])=>setWidth(Math.floor(entry?.contentRect.width ?? 0)));
  observer.observe(el);
  return ()=>observer.disconnect();
 },[]);
 const {times,values} = useMemo(()=>{
  const count=chunks.reduce((sum,chunk)=>sum+chunk.count,0);
  const times=new Float64Array(count);
  const values=new Float64Array(count);
  let offset=0;
  for(const chunk of chunks){
   for(let i=0;i<chunk.count;i++) times[offset+i]=chunk.start+i*chunk.interval;
   for(const row of chunk.values) values[offset+row._id]=row.value;
   offset+=chunk.count;
  }
  return {times,values};
 },[chunks]);
 const count=values.length;
 const length=Math.min(count,window?.count ?? count);
 const start=Math.min(window?.start ?? 0,count-length);
 const end=start+length;
 const plotHeight=height-46;
 const left=86;
 const top=12;
 const plotWidth=Math.max(1,width-left-16);
 const horizontal=style==='bar';
 const active=focus===null ? null : Math.min(end-1,Math.max(start,focus));
 const date = useMemo(()=>new Intl.DateTimeFormat('ru-RU',{timeZone:timezone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),[timezone]);
 const axisDate = useMemo(()=>new Intl.DateTimeFormat('ru-RU',{timeZone:timezone,day:'2-digit',month:'2-digit'}),[timezone]);
 const primary=theme.palette.primary.main;
 const text=theme.palette.text.secondary;
 const grid=theme.palette.divider;
 useEffect(()=>{
  const el=canvas.current;
  if (!el || !width || !length) return;
  const ratio=Math.min(3,windowDevicePixelRatio());
  el.width=Math.round(width*ratio);
  el.height=Math.round(height*ratio);
  const ctx=el.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const color=primary;
  let min=0,max=0;
  for(let i=start;i<end;i++){min=Math.min(min,values[i]!);max=Math.max(max,values[i]!);}
  if(max===min) max=min+1;
  const zero=(0-min)/(max-min);
  const x=(i:number)=>left+(length===1?.5:(i-start)/(length-1))*plotWidth;
  const y=(value:number)=>top+plotHeight*(1-(value-min)/(max-min));
  const row=(i:number)=>top+(i-start+.5)*plotHeight/length;
  const xs=(value:number)=>left+(value-min)/(max-min)*plotWidth;
  ctx.lineWidth=1;
  ctx.font='12px system-ui, sans-serif';
  ctx.textBaseline='middle';
  const ticks=Math.max(2,Math.min(7,Math.floor(plotWidth/120)));
  for(let i=0;i<=4;i++){
   const value=min+(max-min)*i/4;
   ctx.beginPath();ctx.strokeStyle=grid;ctx.fillStyle=text;
   if(horizontal){
    const pos=xs(value);
    ctx.moveTo(pos,top);ctx.lineTo(pos,top+plotHeight);
    ctx.textAlign='center';ctx.fillText(formatValue(value),pos,top+plotHeight+17);
   }else{
    const pos=y(value);
    ctx.moveTo(left,pos);ctx.lineTo(left+plotWidth,pos);
    ctx.textAlign='right';ctx.fillText(formatValue(value),left-8,pos);
   }
   ctx.stroke();
  }
  for(let i=0;i<=Math.min(ticks,length-1);i++){
   const steps=Math.min(ticks,length-1);
   const index=start+(steps ? Math.round((length-1)*i/steps) : 0);
   ctx.fillStyle=text;
   const label=length>(grouping==='minute'?4320:72) ? axisDate.format(times[index]!) : date.format(times[index]!);
   ctx.textAlign=horizontal?'right':i===0?'left':i===steps?'right':'center';
   ctx.fillText(label,horizontal?left-8:x(index),horizontal?row(index):top+plotHeight+16);
  }
  ctx.save();
  ctx.beginPath();ctx.rect(left-1,top-1,plotWidth+2,plotHeight+2);ctx.clip();
  ctx.fillStyle=color;ctx.strokeStyle=color;
  if(style==='column'||horizontal){
   const step=(horizontal?plotHeight:plotWidth)/length;
   const size=Math.max(1/ratio,step*.82);
   for(let i=start;i<end;i++){
    const v=values[i]!;
    if(v===0) continue;
    if(horizontal){const at=xs(v), base=left+zero*plotWidth;ctx.fillRect(Math.min(at,base),row(i)-size/2,Math.abs(at-base),size);}
    else {const at=y(v),base=y(0);ctx.fillRect(left+(i-start+.5)*step-size/2,Math.min(at,base),size,Math.abs(at-base));}
   }
  }else if(style==='scatter'){
   const size=length>2000?1.2:3;
   for(let i=start;i<end;i++) ctx.fillRect(x(i)-size/2,y(values[i]!)-size/2,size,size);
  }else{
   ctx.beginPath();
   ctx.moveTo(x(start),y(values[start]!));
   for(let i=start+1;i<end;i++){
    const mid=(x(i-1)+x(i))/2;
    if(length<4000) ctx.bezierCurveTo(mid,y(values[i-1]!),mid,y(values[i]!),x(i),y(values[i]!));
    else ctx.lineTo(x(i),y(values[i]!));
   }
   ctx.lineWidth=1.5;
   ctx.stroke();
   if(style==='area'){
    ctx.lineTo(x(end-1),y(0));ctx.lineTo(x(start),y(0));ctx.closePath();
    ctx.globalAlpha=.14;ctx.fill();ctx.globalAlpha=1;
   }
  }
  ctx.restore();
 },[width,height,length,values,times,start,end,plotHeight,plotWidth,style,horizontal,primary,text,grid,date,axisDate,grouping,formatValue]);

 const zoom=(next:number)=>{
  const countToShow=Math.min(count,Math.max(12,next));
  const center=active ?? start+Math.floor(length/2);
  setWindow({start:Math.max(0,Math.min(count-countToShow,center-Math.floor(countToShow/2))),count:countToShow});
 };
 if(!count) return <Typography sx={{py:5,textAlign:'center'}} color="text.secondary">Нет данных за этот период</Typography>;
 return <Box ref={container} sx={{width:'100%',minWidth:0}} data-interval-count={count}>
  <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" spacing={1} sx={{mb:1}}>
   <Button size="small" onClick={()=>zoom(Math.ceil(length/8))} disabled={length<=12}>Приблизить</Button>
   <Button size="small" onClick={()=>zoom(length*8)} disabled={length===count}>Отдалить</Button>
   <Button size="small" onClick={()=>{setWindow(null);setFocus(null);}} disabled={length===count}>Весь период</Button>
   {active!==null && <Typography variant="caption" color="text.secondary">{date.format(times[active]!)} · {formatValue(values[active]!)}</Typography>}
  </Stack>
  <Box sx={{position:'relative',overflow:'hidden'}}>
  <canvas ref={canvas} role="img" aria-label={grouping==='minute'?'График по минутам':'График по часам'}
   style={{width:'100%',height,display:'block'}}
   onPointerMove={event=>{
    const rect=event.currentTarget.getBoundingClientRect();
    const relative=horizontal?(event.clientY-rect.top-top)/plotHeight:(event.clientX-rect.left-left)/plotWidth;
    if(relative>=0&&relative<=1) setFocus(start+Math.round(relative*(length-1)));
   }}/>
  {active!==null && width>0 && <Box aria-hidden sx={{position:'absolute',pointerEvents:'none',bgcolor:'text.secondary',opacity:.65,
   ...(horizontal ? {top:top+(active-start+.5)*plotHeight/length,left,width:plotWidth,height:'1px'}
    : {top,left:left+(style==='column'?(active-start+.5)/length:length===1?.5:(active-start)/(length-1))*plotWidth,width:'1px',height:plotHeight})}}/>}
  </Box>
  {length<count && <Stack direction="row" alignItems="center" spacing={1}>
   <Typography component="label" htmlFor={id} variant="caption">Просмотр периода</Typography>
   <input id={id} type="range" min={0} max={count-length} value={start} onChange={event=>{setFocus(null);setWindow({start:Number(event.target.value),count:length});}} style={{flex:1,minWidth:0}}/>
   <Typography variant="caption">{date.format(times[start]!)} — {date.format(times[end-1]!)}</Typography>
  </Stack>}
 </Box>;
}

function windowDevicePixelRatio(){return globalThis.devicePixelRatio || 1;}
