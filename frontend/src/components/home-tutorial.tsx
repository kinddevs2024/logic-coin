import {Pet,useStep,stepTo} from '@/components/petpal';
import {useAppStore} from "@/store/app-store";
import {meApi} from "@/lib/api";
import {seenHomeTours,shouldShowHomeTour} from "@/lib/home-tour-state";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {useEffect,useState,type RefObject} from "react";
import {useIsFocused} from "expo-router";
import type {View,ScrollView} from "react-native";
type Target=RefObject<View|null>;
export function HomeTutorial({jar,periods,scrollRef,onActiveChange}:{jar:Target;periods:Target;scrollRef:RefObject<ScrollView|null>;onActiveChange:(v:boolean)=>void}){
 const userId=useAppStore(s=>s.user.id);
 const auth=useAppStore(s=>s.authMode);
 const focused=useIsFocused();
 const step=useStep();
 const key=auth==="authenticated"&&userId?"logic-coin:home-tour:v2:"+userId:auth==="guest"?"logic-coin:home-tour:v2:guest":null;
 const [checked,setChecked]=useState<string|null>(null);
  function rememberOnAccount() {
    const state=useAppStore.getState();
    if(!key||!userId)return;
    seenHomeTours.add(key);
    if(state.user.id===userId&&state.user.preferences)useAppStore.setState(current=>({user:{...current.user,preferences:{...current.user.preferences!,homeIntroSeen:true}}}));
    if(!state.accessToken||state.authMode!=="authenticated"||state.user.id!==userId)return;
    void meApi.updatePreferences({homeIntroSeen:true},state.accessToken).then(preferences=>{
      if(useAppStore.getState().user.id===userId)useAppStore.setState(current=>({user:{...current.user,preferences:{...current.user.preferences,...preferences,homeIntroSeen:true}}}));
    }).catch(()=>{});
  }
  useEffect(()=>{
    let cancelled=false;
    if(key)void(async()=>{
      const localDone=await AsyncStorage.getItem(key).catch(()=>null);
      const state=useAppStore.getState();
      const cached=state.user.id===userId?state.user.preferences?.homeIntroSeen:undefined;
      const alreadySeen=seenHomeTours.has(key)||localDone==="done"||cached===true;
      const preferences=!alreadySeen&&state.accessToken&&auth==="authenticated"?await meApi.preferences(state.accessToken).catch(()=>null):null;
      if(cancelled)return;

      const show=!alreadySeen&&shouldShowHomeTour({local:localDone,cached,remote:preferences?.homeIntroSeen,guest:auth==="guest"});
      if(show&&!step)stepTo(1);
      setChecked(key);
    })();
    return()=>{cancelled=true};
  },[key,userId,auth]);
  useEffect(()=>{onActiveChange(Boolean(step||key&&key!==checked))},[step,key,checked,onActiveChange]);
  useEffect(()=>{
    if(!focused)return;
    if(step===1)scrollRef.current?.scrollTo({y:0,animated:false});
    if(step!==6)return;
    const timers=[60,240,480].map(t=>setTimeout(()=>scrollRef.current?.scrollToEnd({animated:false}),t));
    return()=>timers.forEach(clearTimeout);
  },[focused,step,scrollRef]);
  const finish=()=>{
    if(key)void AsyncStorage.setItem(key,'done').catch(()=>{});
    rememberOnAccount();stepTo(0);scrollRef.current?.scrollTo({y:0,animated:true});
  };
  if(!focused)return null;
  if(step===1)return <Pet key="jar" step={1} target={jar} next={()=>stepTo(2)}/>;
  if(step===6)return <Pet key="activity" step={6} target={periods} next={finish}/>;
  return null;
}
