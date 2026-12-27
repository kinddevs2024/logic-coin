import {useEffect,useRef} from "react";
import { createContext, useContext, type ReactNode } from "react";

export type GameSessionControls = {
  tutorial?: boolean;
  onStart: () => void;
  onExit: () => void;
  paused: boolean;
  practiceCoins?: number;
  gameKey?: string;
  headerAction?: ReactNode;
};

export const GameSessionContext = createContext<GameSessionControls | null>(null);
export const useGameSession = () => useContext(GameSessionContext);

export function useTutorialStart(onStart:()=>void){
 const session=useGameSession();
 const started=useRef(false);
 useEffect(()=>{
  if(!session?.tutorial||session.paused||started.current)return;
  started.current=true;
  session.onStart();
  onStart();
 },[session,onStart]);
 return Boolean(session?.tutorial);
}
