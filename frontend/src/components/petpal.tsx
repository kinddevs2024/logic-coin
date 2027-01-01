import {create} from 'zustand';
import {useEffect,useRef,useState,type RefObject, createRef} from 'react';
import {Image,Modal,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';
import {useAppStore} from '@/store/app-store';
import {useAudioPlayer,useAudioPlayerStatus} from 'expo-audio';
import {clips} from './tour-clips';
import words from './petpal.json';

import timings from './timing.json';
function caption(key:string,seconds:number){
 const points=(timings as Record<string,number[][]>)[key];
 const ms=seconds*1000;
 let t=0,n=0;
 for(const [end,len] of points ?? []){
  if(ms<end)return n+Math.floor((len-n)*(ms-t)/Math.max(1,end-t));
  t=end;n=len;
 }
 return n;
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

}
export function restore(){
 const id=owner();
 if(!id)return 0;
 if(tour.getState().owner===id && tour.getState().step)return tour.getState().step;

 return 0;
}
export function useStep(){
 const id=useAppStore(s=>s.authMode==='authenticated'?s.user.id:s.authMode==='guest'?'guest':'');
 return useTourStore(s=>s.owner===id?s.step:0);
}
type Target=RefObject<View|null>;
const refs = new Map<string,Target>();
export function focusRef(name:string) {
 let ref=refs.get(name);
 if(!ref){ref=createRef<View>();refs.set(name,ref)}
 return ref;
}
type Area={x:number;y:number;w:number;h:number};
export function Pet({step,target,next,inside=false,empty=false}:{step:number;target:string;next:()=>void;inside?:boolean;empty?:boolean}){
 const language=useAppStore(s=>s.language)||'uz';
 const lines=words[language];
 const text=empty?{ru:'Все доступные игры уже пройдены или пока не начались. Посмотрим твой актив.',uz:'Hozir o‘ynash uchun sinov yo‘q. Faolligingni ko‘ramiz.',en:'There are no games left to play right now. Let’s check your activity.'}[language]:lines[step];
 const {width,height}=useWindowDimensions();
 const [area,setArea]=useState<Area|null>(null);
 const [size,setSize]=useState({w:width,h:height});
 const [bh,setHeight]=useState(204);
 const [fallback,setFallback]=useState(false);
 const reduced=useReducedMotion();
 const root=useRef<View>(null);
 const lock=useRef(false);
 const source=empty?undefined:clips[language+'-'+step];

 const audio=useAudioPlayer(source??null,{updateInterval:65});
 const status=useAudioPlayerStatus(audio);
 const count=reduced||!source||fallback||status.didJustFinish||status.duration>0&&status.currentTime>=status.duration-0.12?text.length:caption(language+'-'+step,status.currentTime);
 const month=step===6&&status.duration>0&&status.currentTime>=status.duration*.48;
 const focus=focusRef(step===6?(month?'pet-month':'pet-week'):target);
 useEffect(()=>{
   if(!source)return;
   try { audio.play() } catch {setFallback(true)}
   const timer=setTimeout(()=>{if(!audio.playing && audio.currentTime===0)setFallback(true)},2700);
   return()=>clearTimeout(timer);
 },[audio,source]);
 useEffect(()=>{
  let live=true;
  const measure=()=>focus.current?.measureInWindow((x,y,w,h)=>{
   if(!live||!w||!h)return;
   root.current?.measureInWindow((ox,oy)=>{
    if(!live)return;
    if(step===7||step===5)h=Math.min(210,h);
    if(step===1){x+=w*.18;y+=h*.12;w*=.64;h*=.8}
    const a={x:Math.round(x-ox),y:Math.round(y-oy),w:Math.round(w),h:Math.round(h)};
    setArea(old=>old&&old.x===a.x&&old.y===a.y&&old.w===a.w&&old.h===a.h?old:a);
   })
  });
  const timers=[20,100,240,420,640,950,1500,2300].map(t=>setTimeout(measure,t));
  return()=>{live=false;timers.forEach(clearTimeout)};
 },[focus,step,width,height,size.w,size.h]);
 const W=size.w,H=size.h;
 const box=Math.min(W-16,500);
 const mascot=Math.min(140,Math.max(74,W*.245));
 const x=Math.max(0,Math.min(W,area?.x??0)-5);
 const right=Math.min(W,Math.max(x,(area?.x??0)+(area?.w??W)+5));
 const y=Math.max(0,Math.min(H,(area?.y??0)-5));
 const bottom=Math.max(y,Math.min(H,(area?.y??0)+(area?.h??0)+5));
 const above=!!area&&y>bh+36&&(step===6||y>H-bottom);
 const top=Math.max(16,Math.min(H-bh-30,above?y-bh-10:area?bottom+10:(H-bh)/2));
 const from=above?Math.max(y,top+bh+5):y;
 const to=Math.max(from,above?bottom:Math.min(bottom,top-5));
 const advance=()=>{if(lock.current)return;lock.current=true;next()};
 const body=<View style={[StyleSheet.absoluteFill,{zIndex:9999,elevation:60}]} ref={root} collapsable={false} onLayout={e=>setSize({w:e.nativeEvent.layout.width,h:e.nativeEvent.layout.height})}>
  <Pressable style={StyleSheet.absoluteFill} onPress={advance} accessibilityRole="button" accessibilityLabel={text+' '+(step===4?({ru:'Начать',uz:'Boshlash',en:'Start'}[language]):lines[0])}>
   <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <View style={[styles.dim,{top:0,left:0,right:0,height:from}]}/>
    <View style={[styles.dim,{top:from,left:0,width:x,height:to-from}]}/>
    <View style={[styles.dim,{top:from,left:right,right:0,height:to-from}]}/>
    <View style={[styles.dim,{top:to,left:0,right:0,bottom:0}]}/>
    <View onLayout={e=>setHeight(e.nativeEvent.layout.height)} style={{position:'absolute',width:box,left:(W-box)/2,top,flexDirection:'row',alignItems:'center'}}>
     <Image source={require('../../assets/tour/petpal.webp')} resizeMode="contain" style={{width:mascot,height:mascot,zIndex:2}}/>
     <View style={{backgroundColor:'#fffefa',borderRadius:23,padding:15,flex:1,marginLeft:6}}>
      <View style={{position:'absolute',top:'49%',left:-13,borderRightWidth:17,borderTopWidth:10,borderBottomWidth:10,borderColor:'transparent',borderRightColor:'#fffefa'}}/>
      <Text maxFontSizeMultiplier={1.25} style={{fontSize:W<360?14:16,lineHeight:W<360?19:22,color:'#102e24',fontWeight:'600'}}>{text.slice(0,count)}<Text style={{color:'transparent'}}>{text.slice(count)}</Text></Text>
      {step===4&&!empty?<Text style={{marginTop:6,color:'#385348'}}>{{ru:'Тренировка без зачёта.',uz:'Mashq natijasi hisobga olinmaydi.',en:'Practice only. Your score won’t count.'}[language]}</Text>:null}
      <View style={{alignSelf:'flex-end',borderRadius:22,paddingVertical:11,paddingHorizontal:21,marginTop:12,backgroundColor:'#046648'}}><Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>{(step===4?({ru:'Начать',uz:'Boshlash',en:'Start'}[language]):lines[0])} →</Text></View>
     </View>
    </View>
   </View>
  </Pressable>
 </View>;
 return inside?body:<Modal visible transparent statusBarTranslucent animationType="fade" onRequestClose={advance}>{body}</Modal>;
}
const styles=StyleSheet.create({dim:{position:'absolute',backgroundColor:'rgba(5,24,18,.64)'}});
