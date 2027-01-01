import {useRef,useState,useEffect} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useRouter} from 'expo-router';
import {GameSessionContext} from '@/games/session-context';
import {StrikeGame} from '@/games/arcade/a/strike';
import {OneSecondGame} from '@/games/arcade/a/one-second';
import {useAppStore} from '@/store/app-store';
import {stepTo} from './petpal';

type Task=[string,string,string,string[],number];
function exercise(game:string,l:(a:string,b:string,c:string)=>string):Task{
 switch(game){
 case 'geo-master':return [l('Столица Узбекистана?','O‘zbekiston poytaxti?','Capital of Uzbekistan?'),'🇺🇿','',['Samarqand','Toshkent','Buxoro'],1];
 case 'find-letter':return [l('Какая буква повторяется?','Qaysi harf takrorlangan?','Which letter appears twice?'),'K M A M','',['K','M','A'],1];
 case 'find-number':return [l('Найди число','Sonni top','Find the number'),'7','',['1','4','7'],2];
 case 'volt-numbers':return [l('Найди наименьшее число','Eng kichik sonni top','Find the lowest number'),'↓','',['4','2','8'],1];
 case 'color-stroop':return [l('Выбери цвет текста','Matn rangini tanla','Pick the ink color'),l('Красный','Qizil','Red'),'#60a5fa',['🟢','🔴','🔵'],2];
 case 'volt-match':return [l('Фигуры одинаковые?','Shakllar bir xilmi?','Same shapes?'),'◆   ◆','',[l('Да','Ha','Yes'),l('Нет','Yo‘q','No')],0];
 case 'shadow-match':return [l('Найди такую же форму','Mos shaklni top','Match the shape'),'★','#fbbf24',['●','★','▲'],1];
 case 'hangman':return [l('Вставь букву','Harfni top','Fill in the letter'),'P E T _ A L','',['P','T','K'],0];
 case 'light-sequence':return [l('Какой цвет был первым?','Birinchi rang qaysi?','Which color came first?'),'🔵  🟡','',['🟡','🔵'],1];
 default:return [l('Выбери ответ','Javobni tanla','Choose an answer'),'2 + 3 = ?','',['4','5','6'],1];
 }
}
export function MiniLesson({game}:{game:string}){
 const router=useRouter();
 const lang=useAppStore(s=>s.language);
 const l=(ru:string,uz:string,en:string)=>lang==='ru'?ru:lang==='en'?en:uz;
 const [picked,setPicked]=useState(-1);
 const lock=useRef(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
 const go=(step:number)=>{stepTo(step);router.replace('/challenges' as never)};
 const finish=()=>{if(lock.current)return;lock.current=true;go(5)};
 const exit=()=>{if(!lock.current)go(4)};
 const [prompt,question,color,answers,correct]=exercise(game,l);
 const Game=game==='strike'?StrikeGame:game==='one-second'?OneSecondGame:null;
 if(Game)return <GameSessionContext.Provider value={{tutorial:true,onStart:()=>{},onExit:exit,paused:false,gameKey:game}}>
  <Game challengeMode onExit={exit} onComplete={finish}/>
 </GameSessionContext.Provider>;
 return <View style={{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#09261f',padding:18}}>
  <Text style={{color:'#72e7b7',fontSize:15,fontWeight:'700'}}>{l('Тренировка','Mashq','Practice')} · 1 / 1</Text>
  <Text style={{fontSize:23,fontWeight:'700',color:'white',textAlign:'center',marginVertical:24}}>{prompt}</Text>
  <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:44,fontWeight:'800',color:color||'#fff'}}>{question}</Text>
  <View style={{marginTop:32,width:'100%',maxWidth:370,gap:12}}>
  {answers.map((a,i)=><Pressable accessibilityRole="button" key={a} disabled={picked!==-1} onPress={()=>{if(timer.current)return;setPicked(i);timer.current=setTimeout(finish,850)}} style={{borderRadius:18,padding:15,backgroundColor:picked>=0&&i===correct?'#74edbe':i===picked?'#ffb9a6':'#f4fff9'}}>
   <Text style={{fontSize:22,fontWeight:'700',textAlign:'center',color:'#0c3228'}}>{a}{picked>=0&&i===correct?' ✓':''}</Text>
  </Pressable>)}
  </View>
 </View>
}
