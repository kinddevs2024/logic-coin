// Node 24+. From repository root: node --experimental-vm-modules scripts/qa/offline-gifts.mjs
// Only local service modules run. All imports resolve to in-memory fixtures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const read = file => readFileSync(new URL('../../backend/src/' + file + '.ts', import.meta.url), 'utf8');
function number(file, key) {
  const match = read(file).match(new RegExp('export const ' + key + ' = ([0-9_]+);'));
  assert.ok(match, key);
  return Number(match[1].replaceAll('_', ''));
}
const games = ['2048','math-quiz','tetris','find-letter','hangman','geography-quiz'];
const constants = Object.fromEntries(['MAX_GAME_COINS','MAX_CHALLENGE_SCORE','MAX_CHALLENGE_DURATION_MS','DAILY_CHALLENGE_GAME_COUNT']
  .map(key => [key,number('config/constants',key)]));
assert.equal(games.length, constants.DAILY_CHALLENGE_GAME_COUNT);
const limit = number('lib/daily-bonus-schedule','DAILY_BONUS_LIMIT');
class ApiError extends Error {
  constructor(status,code,message) { super(message); this.code = code; }
}
async function service(name, fixtures) {
  const context = vm.createContext({});
  const mod = new vm.SourceTextModule(stripTypeScriptTypes(read('services/' + name + '.service')), {context});
  await mod.link(specifier => {
    const exports = fixtures[specifier.split('/').pop()] ?? {};
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key,value] of Object.entries(exports)) this.setExport(key,value);
    }, {context});
  });
  await mod.evaluate();
  return mod.namespace;
}
async function run(id) {
  const dayKey = 'fixture-day';
  const state = {userId:id,rewardDayKey:dayKey,dailyClaimCount:0,availableAt:new Date(0),
    set(key,value){ this[key]=value; }, async save(){}};
  const receipts = [], ledger = [];
  const session = {withTransaction:fn=>fn(),async endSession(){}};
  const query = value => ({ select:()=>value, session:()=>value, then:resolve=>resolve(value) });
  const completed = () => receipts.filter(r=>r.status==='completed');
  const fixtures = {
    'node:crypto':{randomUUID}, mongoose:{default:{startSession:()=>session}},
    'env.js':{env:{}}, 'api-error.js':{ApiError}, 'crypto.js':{opaqueTokenMatches:null},
    'constants.js':constants, 'TelegramLoginChallenge.js':{TelegramLoginChallenge:null},
    'User.js':{User:{findById:()=>query({providers:{}})}},
    'HomeGiftState.js':{HomeGiftState:{
      findOne:()=>query(state), updateOne:()=>{},
      findOneAndUpdate:(_,update)=>{Object.assign(state,update.$set);return state;}
    }},
    'DailyChallengeSet.js':{DailyChallengeSet:{findOne:()=>query({dayKey})}},
    'daily-challenge.service.js':{challengeDayKey:()=>dayKey,getDailyChallengeSet:null},
    'daily-bonus-schedule.js':{bonusDay:()=>({dayKey}),DAILY_BONUS_LIMIT:limit,nextBonusDeadline:()=>new Date(0)},
    'contest-progress.service.js':{invalidateContestProgress:()=>{}},
    'telegram-auth.service.js':{createTelegramLogin:null},
    'ChallengeAdReward.js':{ChallengeAdReward:{create:rows=>ledger.push(...rows)}},
    'RewardedAdSession.js':{RewardedAdSession:{
      countDocuments:()=>completed().length,
      find:()=>({sort:()=>({limit:n=>query(completed().slice(0,n))})}),
      updateMany:()=>{const rows=completed();for(const r of rows) r.status='claimed';return {modifiedCount:rows.length};}
    }},
    'game.service.js':{findActiveGameByKey:null},'ChallengeAttempt.js':{ChallengeAttempt:null},
    'coin.service.js':{creditCoins:null},'gift.service.js':{activateNextChallengeCoinGifts:null},
    'rewarded-ad.service.js':{verifyRewardedAd:null},'serialization.service.js':{serializeCoins:null}
  };
  const gift = await service('home-gift',fixtures);
  const game = await service('challenge-attempt',fixtures);
  const scores = [5000,1000,10000,3000,1000,2000];
  for(const [index,key] of games.entries()){
    assert.equal(game.challengeCoinsForScore(scores[index],1000,key),1000);
    assert.equal(game.challengeCoinsForScore(0,1000,key),key==='hangman'?100:0);
  }
  assert.throws(()=>game.challengeCoinsForScore(-1),{code:'invalid_score'});
  const first = await gift.getHomeGiftOffer(id,true);
  assert.equal(first.kind,'telegram');
  assert.equal(first.rewardCoins,50);
  assert.ok(!('instagramUrl' in first));
  await assert.rejects(gift.startHomeGiftAds(id),{code:'home_gift_telegram_first'});
  // Fixture only. This object is never persisted or transmitted.
  state.telegramSkippedAt = new Date();
  assert.equal((await gift.getHomeGiftOffer(id)).kind,'ads');
  const {cycleId} = await gift.startHomeGiftAds(id);
  receipts.push({_id:1,status:'completed'},{_id:2,status:'interrupted'});
  await assert.rejects(gift.claimHomeGiftAds(id,cycleId),{code:'home_gift_two_ads_required'});
  assert.equal(ledger.length,0);
  receipts.push({_id:3,status:'completed'});
  assert.equal((await gift.claimHomeGiftAds(id,cycleId)).credited,75);
  assert.equal((await gift.claimHomeGiftAds(id,cycleId)).credited,0);
  assert.equal(ledger.length,1);
  assert.equal(ledger[0].userId,id);
  assert.equal(state.dailyClaimCount,1);
  state.dailyClaimCount=limit;
  await assert.rejects(gift.startHomeGiftAds(id),{code:'home_gift_daily_limit'});
}
const repeat = process.argv.includes('--repeat');
let round = 0;
do {
  await Promise.all(['qa-a','qa-b','qa-c'].map(run));
  console.log('PASS offline round',++round,'| 3 profiles | 6 score formulas each | gift checks');
  if(repeat) await sleep(30000);
} while(repeat);
