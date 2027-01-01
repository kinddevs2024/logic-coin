import timings from './timing.json';
function caption(key:string,seconds:number){
 const points=(timings as Record<string,number[][]>)[key];
 const ms=seconds*1000;
 let t=0,n=0;
 for(const [end,len] of points){
  if(ms<end)return n+Math.floor((len-n)*(ms-t)/Math.max(1,end-t));
  t=end;n=len;
 }
 return n;
}
import {create} from 'zustand';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useAppStore} from '@/store/app-store';
import copy from './petpal.json';

const audioPool=new Map<string,HTMLAudioElement>();
function recording(language:string,n:number){
 const key=language+'-'+n;
 let a=audioPool.get(key);
 if(!a){a=new Audio('/assets/petpal-v5/'+key+'.mp3');a.preload='auto';audioPool.set(key,a)}
 return a;
}
type State={step:number;owner:string;game:string};
const useTourStore=create<State>(()=>({step:0,owner:'',game:''}));
export const tour=useTourStore; export function owner(){
 const s=useAppStore.getState();
 return s.authMode==='authenticated'?s.user.id:s.authMode==='guest'?'guest':'';
}
export function stepTo(step:number,game=''){
 const id=owner();
 if(!id)return;
 const data={step,owner:id,game};
 tour.setState(data);
 try{
  const k='petpal6:'+id;
  if(step)sessionStorage.setItem(k,JSON.stringify(data));else sessionStorage.removeItem(k);
 }catch{}
}
export function restore(){
 const id=owner();
 if(!id)return 0;
 if(tour.getState().owner===id && tour.getState().step)return tour.getState().step;
 try{
  const saved=JSON.parse(sessionStorage.getItem('petpal6:'+id)||'null');
  if(saved?.owner===id&&[1,2,3,4,5,6,7,8,40].includes(saved.step)){
   tour.setState(saved);return saved.step;
  }
 }catch{}
 return 0;
}
export function useStep(){
 const id=useAppStore(s=>s.authMode==='authenticated'?s.user.id:s.authMode==='guest'?'guest':'');
 return useTourStore(s=>s.owner===id?s.step:0);
}
export function Pet({step,target,next,empty=false}:{step:number;target:string;next:()=>void;empty?:boolean}){
 const language=useAppStore(s=>s.language)||'uz';
 const labels=copy[language];
 const text=empty?{ru:'Сейчас игр на сегодня нет. Покажу, где следить за активностью.',uz:'Bugun o‘yinlar yo‘q. Faollikni qayerda ko‘rishni ko‘rsataman.',en:'There are no games available right now. Let’s look at your activity.'}[language]:labels[step];
 const note=step===4&&!empty?{ru:'Тренировка без зачёта.',uz:'Mashq natijasi hisobga olinmaydi.',en:'Practice only. Your score won’t count.'}[language]:'';
 const [shown,setShown]=useState(0);
 const root=useRef<HTMLDivElement>(null),bubble=useRef<HTMLDivElement>(null),spot=useRef<HTMLDivElement>(null);
 const [ready,setReady]=useState(false);
 const resume=useRef<null|(()=>void)>(null);
 const month=useRef(false);
 const busy=useRef(false);
 useLayoutEffect(()=>{
  let id=0, last='',scrollAt=0;

  const start=performance.now();
  const frame=()=>{
   id=requestAnimationFrame(frame);
   const box=bubble.current, hole=spot.current;
   if(!box||!hole)return;
   const focus=step===6?(month.current?'home-month-card':'home-week-card'):target;
   const el=Array.from(document.querySelectorAll<HTMLElement>('[data-testid="'+focus+'"]')).find(n=>n.offsetWidth&&n.offsetHeight);
   const w=innerWidth,h=innerHeight,bw=box.offsetWidth,bh=box.offsetHeight;

   if(!el && performance.now()-start<1600)return;
   if(el&&(step===3||step===4||step===6||step===8)&&scrollAt!==w+h+Number(month.current)){
    if(step===3&&w<768)el.style.scrollMarginTop='55px';scrollAt=w+h+Number(month.current);if(step===6)el.style.scrollMarginBottom='116px';el.scrollIntoView({block:step===6?'end':step===3&&w<768?'start':'center',inline:'nearest',behavior:'instant' as ScrollBehavior});
   }
   let rect=el?.getBoundingClientRect();if(step===6&&el&&rect&&rect.bottom>h-86&&rect.height<h-136){el.scrollIntoView({block:'end',behavior:'instant' as ScrollBehavior});rect=el.getBoundingClientRect()}
   let x=rect?.left??w/2,y=rect?.top??h/2,r=rect?.right??w/2,b=rect?.bottom??h/2;
   if(step===7&&rect)b=Math.min(b,y+210);
   if(step===1&&rect){x+=rect.width*.18;r-=rect.width*.18;y+=rect.height*.13;b-=rect.height*.08}
   const clamp=(v:number,a:number,z:number)=>Math.max(a,Math.min(z,v));
   x=clamp(x-5,5,w-5);r=clamp(r+5,x,w-5);y=clamp(y-5,5,h-5);b=clamp(b+5,y,h-5);
   let left=clamp((x+r-bw)/2,10,w-bw-10),top=0;
   if(w-r>bw+24){left=r+14;top=clamp((y+b-bh)/2,12,h-bh-12)}
   else if(x>bw+24){left=x-bw-14;top=clamp((y+b-bh)/2,12,h-bh-12)}
   else if(y>bh+24&&(step===6||y>h-b)){top=Math.max(12,y-bh-12)}
   else {top=clamp(b+14,10,h-bh-14);b=Math.max(y,Math.min(b,top-10))}
   if(!el){left=(w-bw)/2;top=(h-bh)/2}
   const key=[left,top,x,y,r,b].map(Math.round).join(',');
   if(last===key)return;
   last=key;
   Object.assign(box.style,{transform:'translate3d('+Math.round(left)+'px,'+Math.round(top)+'px,0)'});
   Object.assign(hole.style,{left:x+'px',top:y+'px',width:r-x+'px',height:b-y+'px',borderRadius:step===1?'45%':'20px'});
   setReady(true);
  };
  frame();return()=>cancelAnimationFrame(id);
 },[target,step]);
 useEffect(()=>{
  if(!ready)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clip=empty||step>8?null:recording(language,step);
  if(step===1)for(const n of [8,2,7,3,4,5,6])recording(language,n);
  const start=performance.now();
  let frame=0,active=true,attempt=0,previous=0,lastMove=start;
  const watchdog=window.setInterval(()=>{
   if(!active||!clip||clip.ended||resume.current||document.hidden)return;
   const now=performance.now();
   if(clip.currentTime>previous){previous=clip.currentTime;lastMove=now;return}
   if(now-lastMove<1600||attempt>=2)return;
   attempt++;
   lastMove=now;
   const old=clip;
   old.pause();
   clip=new Audio(old.src);
   audioPool.set(language+'-'+step,clip);
   if(previous>0.3)clip.currentTime=previous;
   retry();
  },300);
  const type=()=>{
   const elapsed=performance.now()-start;
   const n=reduce||!clip||clip.ended||clip.error||attempt>=2&&performance.now()-lastMove>2200?
    text.length:caption(language+'-'+step,clip.currentTime);
   if(step===6&&!month.current&&(clip&&clip.duration>0&&clip.currentTime>=clip.duration*.48||elapsed>6500))month.current=true;
   setShown(prev=>Math.max(prev,n));
   if(n<text.length||step===6&&!month.current)frame=requestAnimationFrame(type)
  };
  const retry=()=>{
   if(!active||!clip||clip.ended)return;
   resume.current=null;
   const current=clip;
   current.play().catch(error=>{if(active&&clip===current&&error.name==='NotAllowedError')resume.current=retry});
  };
  const wake=()=>{if(!document.hidden&&clip?.paused)retry()};
  if(clip){clip.currentTime=0;retry()}
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('pageshow',wake);
  type();
  return()=>{active=false;clearInterval(watchdog);resume.current=null;document.removeEventListener('visibilitychange',wake);window.removeEventListener('pageshow',wake);clip?.pause();cancelAnimationFrame(frame)};
 },[ready,text,language,step,empty]);
 const advance=()=>{if(resume.current){resume.current();return}if(!ready||busy.current||tour.getState().step!==step)return;busy.current=true;next()};
 useEffect(()=>{
  const press=(e:KeyboardEvent)=>{if(['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();e.stopPropagation();advance()}};
  window.addEventListener('keydown',press,true);return()=>window.removeEventListener('keydown',press,true);
 });
 if(typeof document==='undefined')return null;
 return createPortal(<div ref={root} data-petpal={step} onClick={e=>{e.preventDefault();e.stopPropagation();advance()}} style={{position:'fixed',inset:0,zIndex:2147483600,overflow:'hidden',cursor:'pointer',touchAction:'pinch-zoom',userSelect:'none',fontFamily:'system-ui, sans-serif',opacity:ready?1:0,transition:'opacity 150ms'}}>
  <div ref={spot} style={{position:'absolute',boxShadow:'0 0 0 110vmax rgba(5,24,18,.64)',pointerEvents:'none'}}/>
  <div ref={bubble} style={{position:'absolute',left:0,top:0,width:'min(492px, calc(100vw - 20px))',display:'flex',alignItems:'center',gap:6}}>
   <img alt="" draggable={false} src="/petpal-v6.webp" style={{position:'relative',width:'clamp(76px,25vw,148px)',height:'auto',filter:'drop-shadow(0 8px 9px #001b1940)',zIndex:1}}/>
   <div style={{position:'relative',flex:1,background:'#fffefa',borderRadius:24,padding:'clamp(13px, 2.6vw, 21px)',boxShadow:'0 9px 35px #001b1938',color:'#102e24'}}>
    <div style={{position:'absolute',top:'50%',left:-19,width:24,height:23,background:'#fffefa',clipPath:'polygon(0 46%,100% 0,100% 100%)'}}/>
    <div style={{fontSize:'clamp(14px, 2.7vw, 17px)',fontWeight:550,lineHeight:1.4,maxHeight:'49dvh',overflowY:'auto'}} aria-label={text}>{text.slice(0,shown)}<span style={{visibility:'hidden'}}>{text.slice(shown)}</span></div>
    {note&&<small style={{display:'block',marginTop:6}}>{note}</small>}{step===4&&!empty&&<button type="button" style={{display:'block',margin:'12px 0 0 auto',cursor:'pointer',borderRadius:22,padding:'11px 23px',font:'bold 15px system-ui',color:'white',background:'#046648',border:0}}>{({ru:'Начать',uz:'Boshlash',en:'Start'}[language])} →</button>}
   </div>
  </div>
 </div>,document.body);
}


export function focusRef(_name:string){return undefined}
