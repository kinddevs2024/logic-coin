import {create} from 'zustand';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {Image,Modal,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useReducedMotion} from 'react-native-reanimated';
import {useAppStore} from '@/store/app-store';
import {useAudioPlayer} from 'expo-audio';
import {clips} from './tour-clips';
import words from './petpal.json';

const useTour=create<{user:string;step:number;game:string}>(()=>({user:'',step:0,game:''}));
function current(){const s=useAppStore.getState();return s.authMode==='guest'?'guest':s.user.id}
export function stepTo(step:number,game=''){useTour.setState({user:current(),step,game})}
export function useStep(){
 const id=useAppStore(s=>s.authMode==='guest'?'guest':s.user.id);
 return useTour(s=>s.user===id?s.step:0);
}
export function guidedGame(key:string){
 const s=useTour.getState();
 return s.user===current()&&s.step===40&&s.game===key;
}
type Target=RefObject<View|null>;
type Area={x:number;y:number;w:number;h:number};
export function Pet({step,target,next,inside=false,empty=false}:{step:number;target:Target;next:()=>void;inside?:boolean;empty?:boolean}){
 const language=useAppStore(s=>s.language)||'uz';
 const lines=words[language];
 const text=empty?{ru:'Все доступные игры уже пройдены или пока не начались. Посмотрим твой актив.',uz:'Hozir o‘ynash uchun sinov yo‘q. Faolligingni ko‘ramiz.',en:'There are no games left to play right now. Let’s check your activity.'}[language]:lines[step];
 const {width,height}=useWindowDimensions();
 const [area,setArea]=useState<Area|null>(null);
 const [size,setSize]=useState({w:width,h:height});
 const [bh,setHeight]=useState(204);
 const [count,setCount]=useState(0);
 const reduced=useReducedMotion();
 const root=useRef<View>(null);
 const lock=useRef(false);
 const source=empty?undefined:clips[language+'-'+step];
 const audio=useAudioPlayer(source??null);
 useEffect(()=>{
  if(source)audio.play();
  if(reduced){setCount(text.length);return}
  const duration={ru:[0,7811,9169,7471,7236,8673,10449],uz:[0,7967,9169,8281,7158,8829,11964],en:[0,7314,7889,7158,6348,7079,9247]}[language][step];
  let n=0;
  const timer=setInterval(()=>{setCount(++n);if(n>=text.length)clearInterval(timer)},source?duration*.88/text.length:26);
  return()=>clearInterval(timer);
 },[text,reduced,source,audio,language,step]);
 useEffect(()=>{
  let live=true;
  const measure=()=>target.current?.measureInWindow((x,y,w,h)=>{
   if(!live||!w||!h)return;
   root.current?.measureInWindow((ox,oy)=>{
    if(!live)return;
    if(step===1){x+=w*.18;y+=h*.12;w*=.64;h*=.8}
    const a={x:Math.round(x-ox),y:Math.round(y-oy),w:Math.round(w),h:Math.round(h)};
    setArea(old=>old&&old.x===a.x&&old.y===a.y&&old.w===a.w&&old.h===a.h?old:a);
   })
  });
  const timers=[20,100,240,420,640,950,1500,2300].map(t=>setTimeout(measure,t));
  return()=>{live=false;timers.forEach(clearTimeout)};
 },[target,step,width,height,size.w,size.h]);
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
  <Pressable style={StyleSheet.absoluteFill} onPress={advance} accessibilityRole="button" accessibilityLabel={text+' '+(language==='uz'&&step===4?'Boshlash':lines[0])}>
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
      <View style={{alignSelf:'flex-end',borderRadius:22,paddingVertical:11,paddingHorizontal:21,marginTop:12,backgroundColor:'#046648'}}><Text style={{color:'#fff',fontWeight:'700',fontSize:15}}>{(language==='uz'&&step===4?'Boshlash':lines[0])} →</Text></View>
     </View>
    </View>
   </View>
  </Pressable>
 </View>;
 return inside?body:<Modal visible transparent statusBarTranslucent animationType="fade" onRequestClose={()=>{}}>{body}</Modal>;
}
const styles=StyleSheet.create({dim:{position:'absolute',backgroundColor:'rgba(5,24,18,.64)'}});
