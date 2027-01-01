import {useEffect,useRef,useState} from 'react';
import {Platform,View} from 'react-native';
import {AppText} from '@/components/app-text';
import {useSignInCompletion} from '@/hooks/use-sign-in-completion';
import type {SocialAuthResult} from '@/lib/api';
export default function SitesFinish(){const done=useRef(false);const complete=useSignInCompletion();const [error,setError]=useState('');useEffect(()=>{if(done.current||Platform.OS!=='web')return;done.current=true;try{const raw=sessionStorage.getItem('sites-auth-result');sessionStorage.removeItem('sites-auth-result');if(!raw)throw Error('Начните вход через ChatGPT заново.');complete(JSON.parse(raw) as SocialAuthResult);}catch(e){setError(e instanceof Error?e.message:'Не удалось войти.');}},[complete]);return <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24}}><AppText>{error||'Входим в аккаунт…'}</AppText></View>}
