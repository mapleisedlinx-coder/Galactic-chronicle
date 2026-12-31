import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra} from '../testCatalog';
import {createCharacter,ageUpYear,fastForwardYears,performLifeActivity} from '../engine';
import {runSmartYears} from '../annualRoutine';
import {spendFreeTime} from '../lifeFlow';
import {buildReplayLaunchOptions,replayStartPreview,describeReplayStart,replayView,tickReplayProgress,abandonReplayJourney} from './index';
import {replayRun,isReplayLife} from './model';
import {getLoanOffersForCharacter,takeLoan,repayLoan} from '../creditSinks';
import {importGameStateFromJson} from '../simulation/saveGame';
import {exportCharacterSaveJson} from '../saves/slots';
import {getTravelCost} from '../simulation/travel';
import {quoteHyperspaceVoyage,boardQuotedVoyage,getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from '../frontier/hyperspace';
import {resolveCurrentWorldArrivalChoice} from '../worldStory/arrivals';
import {nextVoyageAttempt} from '../mobilityTickets';
import {forkLife,present} from '../butterfly';
import type {CharacterState as Life} from '../types';

// Normalize only the known independent owner string, including exact
// source-bound references. Preserve actual contacts, IDs, numbers, receipts,
// chronology, source, and choice semantics. Key ordering is immaterial.
function semantic(s:Life){
 const owner=s.id;
 // Existing makeLogId appends a process-wide uniqueness nonce; it is not a
 // modeled action. Correlate the exact record ID and all references while
 // retaining type/year/age/sequence and the actual record's order/content.
 const recordIds=new Map<string,string>();
 for(const entry of [...s.chronicle,...(s.milestoneArchive?.entries??[])]){
   if(recordIds.has(entry.id))continue;
   const m=/^(.*_[-]?\d+_\d+)_(\d+)$/.exec(entry.id);
   if(m)recordIds.set(entry.id,m[1]+'/@record'+recordIds.size);
 }
 const normalize=(value:string)=>{
   let out=value.split(owner).join('@owner');
   for(const [id,mapped] of [...recordIds].sort(([a],[b])=>b.length-a.length))out=out===id?mapped:out.replaceAll(JSON.stringify(id),JSON.stringify(mapped));
   return out;
 };
 const canon=(v:unknown):unknown=>{
  if(typeof v==='string')return normalize(v);
  if(Array.isArray(v))return v.map(canon);
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v as Record<string,unknown>).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[normalize(k),canon(x)]));
  return v;
 };
 return canon(s);
}
function load(s:Life){
 const r=importGameStateFromJson(exportCharacterSaveJson(s));assert.ok(r.success&&r.state,r.message);return r.state!;
}

test('actual replay Auto and companion activity are deterministic, independent owner references and actual contact IDs preserved',()=>{
 const orig=Math.random;
 try{
  const c=buildCatalogForEra('reign_of_empire'),opts=buildReplayLaunchOptions('survivor',987,'standard')!;
  const a=createCharacter(c,opts),b=createCharacter(c,opts);assert.notEqual(a.id,b.id);
  Math.random=()=>.001;const x=runSmartYears(a,1,c);
  Math.random=()=>.999;const y=runSmartYears(b,1,c);
  assert.equal(x.yearsAdvanced,1);assert.equal(y.yearsAdvanced,1);
  assert.deepEqual(x.lastRoutineSteps,y.lastRoutineSteps);assert.equal(x.stopReason,y.stopReason);
  assert.deepEqual(semantic(x.state),semantic(y.state));
  const ec=buildCatalogForEra('new_jedi_order'),eo=buildReplayLaunchOptions('explorer',987,'standard')!,left=createCharacter(ec,eo),right=createCharacter(ec,eo);
  Math.random=()=>.001;const ax=performLifeActivity(left,'meet_companion',ec);
  Math.random=()=>.999;const bx=performLifeActivity(right,'meet_companion',ec);
  assert.ok(ax.success&&bx.success);
  assert.deepEqual(semantic(ax.state),semantic(bx.state));
  assert.equal(left.credits-ax.state.credits,120);assert.equal(left.actionsRemaining-ax.state.actionsRemaining,1);
  // Explicit test RNG still exercises both legitimate original outcomes.
  assert.notEqual(performLifeActivity(left,'meet_companion',ec,()=>.001).state.relationships.length,performLifeActivity(right,'meet_companion',ec,()=>.999).state.relationships.length);
 }finally{Math.random=orig;}
});

test('manual/free-time and fast-forward replay commands compare actual semantic state across independent ambient streams and reload',()=>{
 const orig=Math.random;
 try{
  const c=buildCatalogForEra('reign_of_empire'),opts=buildReplayLaunchOptions('survivor',1977,'standard')!;
  const a=createCharacter(c,opts),b=createCharacter(c,opts);
  Math.random=()=>.001;const x=ageUpYear(spendFreeTime(a,c),c);
  Math.random=()=>.999;const y=ageUpYear(spendFreeTime(b,c),c);
  assert.deepEqual(semantic(x),semantic(y));
  const aa=load(a),bb=load(b);assert.equal(aa.id,a.id);assert.equal(bb.id,b.id);
  Math.random=()=>.001;const f=fastForwardYears(aa,3,c);
  Math.random=()=>.999;const g=fastForwardYears(bb,3,c);
  assert.equal(f.yearsAdvanced,g.yearsAdvanced);assert.equal(f.stopReason,g.stopReason);
  assert.deepEqual(semantic(f.state),semantic(g.state));
 }finally{Math.random=orig;}
});

test('actual borrowed money does not satisfy earned reserve; current net reserve and historical factual progress are distinct',()=>{
 const c=buildCatalogForEra('reign_of_empire'),s=createCharacter(c,buildReplayLaunchOptions('survivor',987,'standard')!);
 const offer=getLoanOffersForCharacter(s).find(o=>o.eligible)!;assert.ok(offer);
 const result=takeLoan(s,offer.offer.id);assert.ok(result.success);assert.equal(result.state.credits,5300);
 const v=replayView(result.state)!;assert.equal(v.currentReserve.loanPrincipal,5000);assert.equal(v.currentReserve.net,300);assert.equal(v.goals.find(g=>g.id==='recover')?.completed,false);
 const saved=tickReplayProgress(result.state);assert.ok(!saved.replay?.completedGoalIds.includes('recover'));
 const paid=repayLoan(saved,saved.debtState!.activeLoans[0].loanId,'full');assert.ok(paid.success);
 assert.equal(replayView(paid.state)?.currentReserve.net,300);assert.equal(replayView(paid.state)?.goals.find(g=>g.id==='recover')?.completed,false);
 const view=replayView(paid.state)!;const free=abandonReplayJourney(paid.state,view.abandonTicket);assert.ok(free.success&&isReplayLife(free.state));
 assert.equal(replayView(load(free.state))?.status,'free');assert.equal(abandonReplayJourney(free.state,view.abandonTicket).state,free.state);
 assert.equal(free.state.credits,paid.state.credits);assert.equal(free.state.actionsRemaining,paid.state.actionsRemaining);
});

test('guardian setting is pinned in actual replay launch and preview fingerprint; Exile setup consumes first annual voyage',()=>{
 const c=buildCatalogForEra('mandalorian_wars'),opts=buildReplayLaunchOptions('exile',77,'standard',undefined,{childMortality:'off'})!;
 const s=createCharacter(c,opts);assert.equal(replayRun(s)?.childMortality,'off');
 const p=replayStartPreview('exile',77,'standard',c,undefined,{childMortality:'off'});assert.ok(p.ok);
 assert.equal(p.preview.fingerprint,describeReplayStart(s,c)?.fingerprint);
 assert.equal(s.annualApLedger?.freeTravelUsed,true);
 assert.equal(readOff(load(s)),true);
 const settled=resolveCurrentWorldArrivalChoice(s,'arrival_continue',c);assert.ok(settled.success);
 const q=quoteHyperspaceVoyage(settled.state,'taris',getTravelCost(settled.state,'taris',c),'safe_core',c);assert.ok(q.allowed);assert.equal(q.apCost,1);
});
function readOff(s:Life){return replayRun(s)?.childMortality==='off';}

test('three actual canceled paid voyages never reuse stale quote or encounter; reload and fork preserve the boarded attempt',()=>{
 const c=buildCatalogForEra('clone_wars'),rng=()=>.01,noRoll=()=>{throw Error('stale choice consumed RNG')};
 const base=createCharacter(c,{name:'Ordinal QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:30,sandboxRules:{startingCreditsOverride:25000}},()=>.5);
 let s=base,oldQuote:any,oldTicket:any;
 for(let i=1;i<=3;i++){
  const q=quoteHyperspaceVoyage(s,'naboo',getTravelCost(s,'naboo',c),'shadow_run',c);
  assert.ok(q.allowed&&q.ticket,q.reason??'');assert.equal(q.ticket.attempt,i);
  if(i===3)assert.equal(boardQuotedVoyage(s,oldQuote,c,noRoll).state,s);
  const r=boardQuotedVoyage(s,q.ticket,c,rng);assert.ok(r.success&&r.triggeredEncounter);assert.equal(s.credits-r.state.credits,q.fare);
  s=r.state;
  const v=getActiveHyperspaceEncounterView(s,c)!;assert.ok(v&&!v.recovery);
  const choice=v.choices.find(x=>x.id!=='voyage_cancel'&&x.canAfford)!;
  if(i===2){oldQuote=q.ticket;oldTicket=choice.ticket;}
  if(i===3){
   assert.notEqual(choice.ticket.episode,oldTicket.episode);
   assert.equal(resolveHyperspaceEncounter(s,oldTicket,c,noRoll).state,s);
   const fork=forkLife(s,'slot_1',present(s),'Ordinal fork',{history:'adaptive'},'ordinal-branch')!;
   assert.ok(fork);assert.equal(nextVoyageAttempt(fork),4);assert.equal(resolveHyperspaceEncounter(fork,choice.ticket,c,noRoll).state,fork);
   const fv=getActiveHyperspaceEncounterView(fork,c)!;assert.ok(!fv.recovery);assert.ok(fv.choices.find(x=>x.id===choice.id));
  }
  const cancel=v.choices.find(x=>x.id==='voyage_cancel')!;
  const end=resolveHyperspaceEncounter(s,cancel.ticket,c,noRoll);assert.ok(end.success);
  assert.equal(end.state.credits,s.credits);assert.equal(end.state.currentPlanetId,base.currentPlanetId);s=load(end.state);
  assert.equal(nextVoyageAttempt(s),i+1);
 }
 // A valid current 10.11 episode (legacy actual boarding) gains a new
 // namespace, not a reconstructed prior count or a second fare.
 const q=quoteHyperspaceVoyage(base,'naboo',getTravelCost(base,'naboo',c),'shadow_run',c);
 const b=boardQuotedVoyage(base,q.ticket!,c,rng).state;
 const legacy=structuredClone(b);const ep=legacy.frontier!.pendingTransit!.episode!;
 delete legacy.frontier!.voyageAttempts;
 legacy.frontier!.pendingTransit!.episode={...ep,version:1} as never;
 const restored=load(legacy),view=getActiveHyperspaceEncounterView(restored,c)!;
 assert.equal(view.recovery,undefined);assert.equal(nextVoyageAttempt(restored),2);assert.equal(restored.credits,b.credits);
});
