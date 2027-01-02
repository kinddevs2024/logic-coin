import { fixedPodiumLadder } from "./contest-cash-plan.js";
import { computeContestBands, rankContestStandings, type ContestStandingInput } from "./contest.js";

export const TOP_THIRTY_CONTEST_POLICY = "top-thirty-v1";

// Restore the fixed-podium allocation, widening only its paid band to 30%.
export function topThirtyContestPlan(standings: readonly ContestStandingInput[], budget: number) {
  if (!standings.some(row => row.newcomer)) return ordinaryPlan(standings, budget);
  const reserve = newcomerReserve(budget);
  const general = ordinaryPlan(standings, budget - reserve);
  if (!reserve) return general;
  const winners = general.ranked.filter(row => row.newcomer && row.rewardType !== "cash")
    .slice(0, Math.min(10, reserve));
  if (!winners.length) return ordinaryPlan(standings, budget);
  // The reserved prizes follow overall rank. Never add a second prize to a paid place.
  const bands = general.bands;
  for (const [index, winner] of winners.entries()) {
    if (winner.rewardType === "coins") bands.coinWinners--;
    if (winner.rewardType === "box") bands.caseWinners--;
    if (winner.rewardType === "random") bands.randomWinners--;
    bands.cashWinners++;
    winner.rewardType = "cash";
    winner.cashUnits = Math.floor(reserve / winners.length) + Number(index < reserve % winners.length);
  }
  general.distributedUnits += reserve;
  general.ladder = general.ranked.filter(row => row.rewardType === "cash").map(row => row.cashUnits);
  return general;
}

export const NEWCOMER_START = "2027-01-03";
export function newcomerReserve(budget: number) {
  const amount = Math.floor(budget / 10);
  return budget - amount >= 425 ? amount : 0;
}

function ordinaryPlan(standings: readonly ContestStandingInput[], budget: number) {
  const ladder = fixedPodiumLadder(standings.length, budget, 30);
  const base = computeContestBands(standings.length);
  const cashWinners = ladder.length;
  const caseWinners = Math.max(0, base.cashWinners + base.caseWinners - cashWinners);
  const randomWinners = Math.max(0, base.cashWinners + base.caseWinners + base.randomWinners - cashWinners - caseWinners);
  const bands = { participantCount: standings.length, cashWinners, caseWinners, randomWinners,
    coinWinners: standings.length - cashWinners - caseWinners - randomWinners };
  const distributedUnits = ladder.reduce((sum, value) => sum + value, 0);
  return { bands, ladder, distributedUnits, unallocatedUnits: budget - distributedUnits,
    ranked: rankContestStandings(standings, bands).map(row => ({ ...row, cashUnits: ladder[row.rank - 1] ?? 0 })) };
}
