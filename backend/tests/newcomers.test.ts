import {it,expect} from "vitest";
import {topThirtyContestPlan as plan} from "../src/lib/top-thirty-contest-plan.js";
const players = (count:number) => Array.from({length:count},(_,i)=>({
  userId:String(i), totalCoins:count-i, finishedAt:null, completedGamesCount:7, newcomer:i%2===0
}));
it("preserves the general order and splits one dollar across ten additional winners",()=>{
  const rows = players(300);
  const result = plan(rows,1000);
  expect(result.ranked.slice(0,90).reduce((s,r)=>s+r.cashUnits,0)).toBe(900);
  expect(result.ranked.slice(90).filter(r=>r.cashUnits).map(r=>r.cashUnits)).toEqual(Array(10).fill(10));
  expect(result.bands.cashWinners).toBe(100);
  expect(plan(rows.reverse(),1000)).toEqual(result);
});
it("returns the reserve when all newcomers already won",()=>{
  const rows=players(200).map((row,i)=>({...row,newcomer:i===0}));
  expect(plan(rows,1000).ranked.map(r=>r.cashUnits)).toEqual(plan(rows.map(r=>({...r,newcomer:false})),1000).ladder.concat(Array(140).fill(0)));
});
it("conserves cents and bands at boundaries",()=>{
  for(const count of [0,1,4,12,15,30,100,130,700,2500]) for(const budget of [425,475,999,1000,1017]){
    const p=plan(players(count),budget);
    expect(p.ranked.reduce((s,r)=>s+r.cashUnits,0)).toBe(p.distributedUnits);
    expect(p.distributedUnits+p.unallocatedUnits).toBe(budget);
    expect(p.unallocatedUnits).toBeGreaterThanOrEqual(0);
    expect(p.ranked.filter(r=>r.cashUnits>0).length).toBe(p.bands.cashWinners);
    expect(p.bands.cashWinners+p.bands.coinWinners+p.bands.randomWinners+p.bands.caseWinners).toBe(count);
  }
});
