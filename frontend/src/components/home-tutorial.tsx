import {Platform} from 'react-native';
import {Pet, useStep, stepTo, tour, restore, owner} from '@/components/petpal';

import {useRouter,useIsFocused} from 'expo-router';
import {useEffect,useState} from 'react';
import {useAppStore} from '@/store/app-store';
import {meApi} from '@/lib/api';
import {seenHomeTours} from '@/lib/home-tour-state';
import AsyncStorage from '@react-native-async-storage/async-storage';
export function HomeTutorial({onActiveChange}:{onActiveChange:(v:boolean)=>void}){
 const id=useAppStore(s=>s.authMode==='guest'?'guest':s.authMode==='authenticated'?s.user.id:'');
 const step=useStep();
 const focused=useIsFocused();
 const router=useRouter();
 const [checked,setChecked]=useState('');
 useEffect(()=>{
  if(!id||!focused)return;
  let live=true;
  const key='logic-coin:home-tour:v2:'+id;
  const state=useAppStore.getState();
  if(Platform.OS==="web"){
  const url=new URL(location.href);
  let replay=url.searchParams.get('petpal')==='1';
  try{replay ||= sessionStorage.getItem('petpal-replay')==='1';sessionStorage.removeItem('petpal-replay')}catch{}
  if(replay){
   url.searchParams.delete('petpal');window.history.replaceState(history.state,'',url);
   stepTo(1);setChecked(id);return;
  }
  }
  const saved=restore();
  if(saved){setChecked(id);return}
  void (async()=>{
   const done=await AsyncStorage.getItem(key).catch(()=>null);
   if(!live||owner()!==id)return;
   if(!seenHomeTours.has(key)&&done!=='done'&&!state.user.preferences?.homeIntroSeen){
    const prefs=state.accessToken?await meApi.preferences(state.accessToken).catch(()=>null):null;
    if(!live||owner()!==id)return;
    if(id==='guest'||(prefs?.homeIntroSeen??state.user.preferences?.homeIntroSeen)===false)stepTo(1);
   }
   setChecked(id);
  })();
  return()=>{live=false}
 },[id,focused]);
 useEffect(()=>{onActiveChange(Boolean(id&&(checked!==id||step)))},[id,step,checked,onActiveChange]);
 useEffect(()=>{
  if(!focused||checked!==id||!id)return;
  if(step===3||step===4||step===5||step===40){
   const t=setTimeout(()=>{if((Platform.OS!=='web'||location.pathname==='/')&&tour.getState().step===step){if(step===40)stepTo(4);router.replace('/challenges' as never)}},350);
   return()=>clearTimeout(t)
  }
 },[focused,step,id,checked,router]);
 function finish(){
  const key='logic-coin:home-tour:v2:'+id;
  seenHomeTours.add(key);
  void AsyncStorage.setItem(key,'done').catch(()=>{});
  const state=useAppStore.getState();
  if(state.accessToken&&id===state.user.id)void meApi.updatePreferences({homeIntroSeen:true},state.accessToken).catch(()=>{});
  stepTo(0);
  if(Platform.OS!=="web")return;
  const url=new URL(location.href);url.searchParams.set("web","1");window.history.replaceState(history.state,"",url);
  document.querySelector('[data-testid="home-pinned-bank"]')?.scrollIntoView({block:'start'});
  for(const el of Array.from(document.querySelectorAll('[data-testid="home-desktop-scroll"],[data-testid="home-mobile-scroll"]')))el.scrollTop=0;
 }
 if(!focused)return null;
 if(step===1)return <Pet key="jar" step={1} target="pet-jar" next={()=>stepTo(8)}/>;
 if(step===8)return <Pet key="open" step={8} target="pet-open" next={()=>stepTo(2)}/>;
 if(Platform.OS!=="web"&&(step===2||step===7))return null;
 if(step===2)return <Pet key="leaders" step={2} target="pet-leaders" next={()=>stepTo(7)}/>;
 if(step===7)return <Pet key="prizes" step={7} target="leaderboard-scroll" next={()=>{stepTo(3);router.replace('/challenges' as never)}}/>;
 if(step===6)return <Pet key="activity" step={6} target="pet-periods" next={finish}/>;
 return null;
}
