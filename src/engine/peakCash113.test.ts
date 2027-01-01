import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter,resolveEventChoice,ageUpYear,migrateCharacterState} from './engine';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {evaluateLuckyBreakEvent,spinYearlyGambit} from './simulation/addictiveLoops';
import {setYouthFocusTrack} from './youthEngine';
import {buildHallOfFameEntry} from './expansion/hallOfFame';
import {getLegacyScore} from './legacyAndCharity';
import type {CharacterState} from './types';

const c=buildCatalogForEra('new_jedi_order');
function observedCheckpoint():CharacterState {
  // Controlled event-transaction fixture using actual committed founder 9073's
  // observed age/year/signed balance/peak/momentum at its lawful pending event.
  // No appointment/merit/authority and no fake lifetime count.
  const fresh=createCharacter(c,{name:'Observed peak QA',eraId:'new_jedi_order',startingAge:30,startingYear:60,homeworld:'Coruscant',speciesId:'human',factionId:'jedi_order',sandboxRules:{difficulty:'hard'}},makeSeededRng(91073));
  return {...fresh,age:60,currentYear:94,credits:351498,peakCredits:378324,
    momentum:{streak:7,bestStreak:10,shields:2,yearsSinceWindfall:10,lastGambitResult:null,totalJackpots:3,lifetimeGambitNet:0,milestoneFlags:['cr_100k']}};
}
function actualSalvage(){
  const s=observedCheckpoint(),rolls=[.1,.3,.1],event=evaluateLuckyBreakEvent(s,c,()=>rolls.shift()??.1)!;
  assert.equal(event.id,'lucky_break_salvage_94');assert.equal(event.choices[0].success_outcome?.credits_delta,214600);
  const pending={...s,pendingEventId:event.id,pendingProceduralEvent:event};
  const r=resolveEventChoice(pending,'lb_salvage_vault',c,()=>.97);assert.ok(r.success,r.message);
  return {before:s,after:r.state,pending};
}
function receiptMatches(before:CharacterState,after:CharacterState){
  const receipt=after.lastBudget?.receipt;assert.ok(receipt);assert.equal(receipt.ownerId,before.id);assert.equal(receipt.openingCredits,before.credits);assert.equal(receipt.closingCredits,after.credits);
  assert.equal(Math.round(receipt.openingCredits*100)+receipt.lines.reduce((n,l)=>n+Math.round(l.amount*100),0),Math.round(receipt.closingCredits*100));
  return receipt;
}
test('actual source-pinned Ghost Freighter payout includes recorded capped momentum in historical peak and Hall card',()=>{
  const {before,after,pending}=actualSalvage();
  assert.equal(after.credits,591098);assert.equal(after.credits-before.credits,214600+25000);assert.equal(after.actionsRemaining,before.actionsRemaining);
  assert.equal(after.currentYear,94);assert.equal(after.age,60);assert.equal(after.peakCredits,591098);
  assert.equal(after.momentum?.streak,9);assert.equal(after.momentum?.totalJackpots,4);
  assert.equal(resolveEventChoice(after,'lb_salvage_vault',c,()=>.97).success,false);
  assert.equal(pending.credits,before.credits,'original life unchanged');
  const loaded=migrateCharacterState(JSON.parse(JSON.stringify(after)),false)!;assert.equal(loaded.credits,591098);assert.equal(loaded.peakCredits,591098);
  const card=buildHallOfFameEntry(loaded,c,getLegacyScore(loaded,c));assert.equal(card.peakCredits,591098);
  assert.equal(getLegacyScore(loaded,c)-getLegacyScore({...loaded,peakCredits:566098},c),10,'25,000 actual credits omitted previously from legacy score');
});
test('actual annual opening repairs only the observed high balance from a legacy under-recorded peak, despite later spending',()=>{
  const {after}=actualSalvage();const legacy={...after,peakCredits:566098};
  const next=ageUpYear(legacy,c,()=>.97);assert.equal(next.currentYear,95);assert.equal(next.age,61);
  receiptMatches(legacy,next);assert.ok(next.credits<591098,'genuine actual annual expenses lower the closing funds');
  assert.equal(next.peakCredits,591098);assert.equal(legacy.peakCredits,566098);
  const retained=migrateCharacterState(JSON.parse(JSON.stringify(next)),false)!;assert.equal(retained.peakCredits,591098);assert.equal(retained.credits,next.credits);
  const historical=ageUpYear({...legacy,peakCredits:800000},c,()=>.97);assert.equal(historical.peakCredits,800000,'prior legitimate higher peak is not erased');
});
test('actual Holo-Spin payout records peak, loss or signed dry run cannot manufacture balance',()=>{
  const initial={...observedCheckpoint(),credits:10000,peakCredits:10000,momentum:undefined};
  const jackpot=spinYearlyGambit(initial,()=>.95);assert.ok(jackpot.success);assert.equal(jackpot.state.credits,initial.credits+jackpot.creditsDelta);assert.ok(jackpot.creditsDelta>0);assert.equal(jackpot.state.peakCredits,jackpot.state.credits);
  const loss=spinYearlyGambit(initial,()=>.1);assert.ok(loss.success);assert.equal(loss.state.credits,initial.credits+loss.creditsDelta);assert.equal(loss.state.peakCredits,10000);
  const negative={...initial,credits:-741,peakCredits:0};const dry=spinYearlyGambit(negative,()=>.1);assert.ok(dry.success);assert.equal(dry.creditsDelta,0);assert.equal(dry.state.credits,-741);assert.equal(dry.state.peakCredits,0);
});
test('actual late annual youth focus payout remains included in accurate historical cash after annual settlement',()=>{
  const oc=buildCatalogForEra('old_republic');
  const child=createCharacter(oc,{name:'Streetwise youth QA',eraId:'old_republic',startingAge:6,startingYear:-3675,homeworld:'Coruscant',speciesId:'human',factionId:'independent_civilian',sandboxRules:{difficulty:'standard'}},makeSeededRng(11109));
  const focus=setYouthFocusTrack(child,'streetwise');assert.ok(focus.success);
  const next=ageUpYear(focus.state,oc,()=>.97),receipt=receiptMatches(focus.state,next);
  assert.equal(next.age,7);assert.equal(receipt.lines.find(x=>x.sourceId==='youth-focus')?.amount,150);
  assert.ok(next.credits>focus.state.credits);assert.ok(next.peakCredits>=next.credits&&next.peakCredits>=focus.state.peakCredits);
});
