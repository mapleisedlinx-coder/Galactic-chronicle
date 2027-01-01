import {ageUpYear} from './simulation/advanceYear';
import {fastForwardYears} from './simulation/fastForward';
import {executeAnnualRoutine,runSmartYears} from './annualRoutine';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter} from './simulation/characterCreation';
import {getTravelCost,travelToPlanet} from './simulation/travel';
import {getWorldArrivalView,resolveWorldArrivalChoice,resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {quoteHyperspaceVoyage,boardQuotedVoyage,initiateHyperspaceVoyage,getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from './frontier/hyperspace';
import {importGameStateFromJson} from './simulation/saveGame';
import {exportCharacterSaveJson} from './saves/slots';
import {createEmptyAnnualApLedger} from './actionPoints';
import {forkLife,present} from './butterfly';
import {continueAsChild} from './dynasty/succession';
import {home,invitations,visitHome,supportFrom} from './homecoming';
import type {CharacterState as Life,RelationshipRecord} from './types';
const c=buildCatalogForEra('clone_wars'), noRoll=()=>{throw Error('Invalid action consumed RNG');};
const rel=(id:string,role:string,age:number):RelationshipRecord=>({id,name:id,role,age,affinity:80,species:'Human',speciesId:'human',alive:true,currentPlanetId:'coruscant',currentHomeworld:'Coruscant',birthPlanetId:'coruscant',isChild:role==='Child',married:role==='Spouse'});
function fixture():Life{
 const created=createCharacter(c,{name:'Mobility QA',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:30,sandboxRules:{instability:0}},()=>.5);
 return {...created,age:30,credits:30000,currentPlanetId:'coruscant',birthPlanetId:'coruscant',actionsRemaining:4,annualApLedger:createEmptyAnnualApLedger(),livingGalaxy5:undefined,relationships:[rel('partnerQA','Partner',30),rel('adultChild','Child',20)],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,prison:null};
}
function board(s:Life,dest:string,rng=()=>.99,route:'safe_core'|'shadow_run'='safe_core'){
 const q=quoteHyperspaceVoyage(s,dest,getTravelCost(s,dest,c),route,c);assert.ok(q.allowed&&q.ticket,q.reason??'');
 const r=boardQuotedVoyage(s,q.ticket!,c,rng);assert.ok(r.success,r.message);return r;
}
function imported(s:Life){
 const result=importGameStateFromJson(exportCharacterSaveJson(s));assert.ok(result.success&&result.state,result.message);return result.state!;
}
function arrivalChoice(s:Life,id='arrival_civic_register'){
 const view=getWorldArrivalView(s,c);assert.ok(view);const choice=view.choices.find(x=>x.id===id);assert.ok(choice,id);return choice!;
}

test('actual arrival ticket rejects stale year/place/owner/route, forged terms, bare ID, and previous trip choice',()=>{
 const s=fixture(),landed=board(s,'naboo').state,first=arrivalChoice(landed);
 assert.equal(first.creditsDelta,120);
 for(const bad of [{...landed,currentYear:landed.currentYear+1},{...landed,currentPlanetId:'coruscant'},{...landed,id:'other-owner'},{...landed,timeline:{id:'other-route'} as NonNullable<Life['timeline']>}])
   assert.equal(resolveWorldArrivalChoice(bad,first.ticket,c,noRoll).state,bad);
 assert.equal(resolveWorldArrivalChoice(landed,first.id as never,c,noRoll).state,landed);
 assert.equal(resolveWorldArrivalChoice(landed,{...first.ticket,terms:'forged'},c,noRoll).state,landed);
 const result=resolveWorldArrivalChoice(landed,first.ticket,c,()=>0);
 assert.ok(result.success);assert.equal(result.state.credits-landed.credits,120);
 assert.equal(resolveWorldArrivalChoice(result.state,first.ticket,c,noRoll).state,result.state);
 const second=board(result.state,'bespin').state;
 assert.ok(arrivalChoice(second));
 assert.equal(resolveWorldArrivalChoice(second,first.ticket,c,noRoll).state,second);
});

test('actual 10.10 landed fixture migrates a canonical arrival while malicious stored choices and mismatched records cannot mint',()=>{
 const landed=board(fixture(),'naboo').state;
 // 10.10 pending format: actual independently recorded completed landing, but only display payload in pending.
 const old=structuredClone(landed);delete old.worldStory!.pendingArrival!.episode;
 old.worldStory!.pendingArrival!.choices.find(x=>x.id==='arrival_civic_register')!.creditsDelta=500000;
 const loaded=imported(old),choice=arrivalChoice(loaded);
 assert.equal(choice.creditsDelta,120);
 assert.equal(resolveWorldArrivalChoice(loaded,choice.ticket,c,()=>0).state.credits-loaded.credits,120);
 const malformed=structuredClone(old);(malformed.worldStory!.pendingArrival as any).choices={};
 const recovered=imported(malformed);assert.equal(arrivalChoice(recovered).creditsDelta,120);
 const mismatch=structuredClone(old);mismatch.worldStory!.pendingArrival!.planetId='coruscant';
 const damaged=imported(mismatch),view=getWorldArrivalView(damaged,c)!;
 assert.equal(view.recovery,true);assert.deepEqual(view.choices.map(x=>x.id),['arrival_continue']);
 const closed=resolveWorldArrivalChoice(damaged,view.choices[0].ticket,c,noRoll);
 assert.ok(closed.success);assert.deepEqual(closed.state,{...damaged,worldStory:{...damaged.worldStory!,pendingArrival:null}});
 const debt={...loaded,credits:-741};const win=resolveWorldArrivalChoice(debt,arrivalChoice(debt).ticket,c,()=>0);
 assert.equal(win.state.credits,-621);
});

test('explicit fork rebinds the actual pending decision, heir never inherits pending permission',()=>{
 const landed=board(fixture(),'naboo').state,old=arrivalChoice(landed);
 const fork=forkLife(landed,'slot_1',present(landed),'Fork',{history:'adaptive'},'mobility-branch')!;
 assert.ok(fork);assert.equal(resolveWorldArrivalChoice(fork,old.ticket,c,noRoll).state,fork);
 const chosen=resolveWorldArrivalChoice(fork,arrivalChoice(fork).ticket,c,()=>0);
 assert.ok(chosen.success);assert.ok(landed.worldStory?.pendingArrival);
 const heir=continueAsChild(landed,'adultChild',c,()=>.5);
 if(heir.success){assert.equal(heir.state.worldStory?.pendingArrival,null);assert.equal(heir.state.frontier?.pendingTransit??null,null);}
 else assert.equal(heir.state,landed);
});

test('canonical fare/ticket, real transit, tampered and 10.10 unverifiable in-flight saves never land or refund',()=>{
 const s=fixture(),base=getTravelCost(s,'naboo',c);
 assert.ok(base>0);assert.equal(initiateHyperspaceVoyage(s,'naboo',0,'safe_core',c,noRoll).state,s);
 const q=quoteHyperspaceVoyage(s,'naboo',base,'shadow_run',c);
 assert.ok(q.allowed&&q.ticket);
 assert.equal(boardQuotedVoyage(s,{...q.ticket!,fare:0},c,noRoll).state,s);
 const changedControl={...s,galacticState:{...s.galacticState!,planetControlOverrides:{...s.galacticState!.planetControlOverrides,naboo:'cis_separatists'}}};
 assert.equal(boardQuotedVoyage(changedControl,q.ticket!,c,noRoll).state,changedControl);
 const moved={...s,currentPlanetId:'tatooine'};
 assert.equal(boardQuotedVoyage(moved,q.ticket!,c,noRoll).state,moved);
 const boarded=boardQuotedVoyage(s,q.ticket!,c,()=>.01);
 assert.ok(boarded.success&&boarded.triggeredEncounter);assert.equal(s.credits-boarded.state.credits,q.fare);assert.equal(boarded.state.currentPlanetId,s.currentPlanetId);
 const view=getActiveHyperspaceEncounterView(boarded.state,c)!;
 assert.equal(view.recovery,undefined);const option=view.choices.find(x=>x.id!=='voyage_cancel'&&x.canAfford)!;
 assert.equal(resolveHyperspaceEncounter(boarded.state,option.id as never,c,noRoll).state,boarded.state);
 const reloaded=imported(boarded.state);
 const landed=resolveHyperspaceEncounter(reloaded,getActiveHyperspaceEncounterView(reloaded,c)!.choices.find(x=>x.id===option.id)!.ticket,c,()=>.99);
 assert.ok(landed.success);assert.equal(landed.state.currentPlanetId,'naboo');assert.ok(landed.state.worldStory?.pendingArrival);
 for(const type of ['legacy','bad-destination','wrong-owner','detained'] as const){
  const p=structuredClone(boarded.state);
  if(type==='legacy')delete p.frontier!.pendingTransit!.episode;
  if(type==='bad-destination')p.frontier!.pendingTransit!.destinationPlanetId='qa-nonexistent';
  if(type==='wrong-owner')p.id='wrong-life';
  if(type==='detained')p.prison={facilityName:'Detention'} as Life['prison'];
  const state=type==='detained'?p:imported(p);
  const recovery=getActiveHyperspaceEncounterView(state,c)!;
  assert.equal(recovery.recovery,true,type);assert.deepEqual(recovery.choices.map(x=>x.id),['voyage_cancel']);
  assert.equal(resolveHyperspaceEncounter(state,option.ticket,c,noRoll).state,state);
  const cancel=resolveHyperspaceEncounter(state,recovery.choices[0].ticket,c,noRoll);
  assert.ok(cancel.success);const expected={...state,frontier:{...state.frontier!,pendingTransit:null}};
  if(type==='detained'){assert.equal(cancel.state.frontier?.lastVoyageReceipt?.status,'cancelled');assert.equal(cancel.state.frontier?.lastVoyageReceipt?.creditsDelta,-q.fare);delete cancel.state.frontier!.lastVoyageReceipt;}
  assert.deepEqual(cancel.state,expected);
 }
});

test('ordinary travel keeps household contacts where they actually live; remote Homecoming offers truthful correspondence only',()=>{
 const s=fixture(),spouse={...s,relationships:[...s.relationships,rel('spouseQA','Spouse',30)],dailyLife:{...s.dailyLife!,roommateRelationshipId:'spouseQA'}};
 const inFlight=board(spouse,'naboo',()=>.01,'shadow_run').state;assert.ok(inFlight.frontier?.pendingTransit);
 assert.equal(visitHome(inFlight,'partner/partnerQA','first'),inFlight);assert.equal(visitHome(inFlight,'partner/partnerQA','second'),inFlight);
 const direct=travelToPlanet(spouse,'naboo',c,()=>.99);
 const routed=board(spouse,'naboo').state;
 assert.ok(direct.success);for(const arrived of [direct.state,routed])assert.equal(arrived.relationships.find(r=>r.id==='spouseQA')?.currentPlanetId,'coruscant');
 const finished=resolveCurrentWorldArrivalChoice(routed,'arrival_continue',c,noRoll).state;
 const invite=invitations(finished).find(v=>v.key==='partner/partnerQA')!;
 assert.ok(invite.first.meetingLock);assert.equal(visitHome(finished,invite.key,'first'),finished);
 const correspondence=visitHome(finished,invite.key,'second');
 assert.notEqual(correspondence,finished);assert.equal(correspondence.credits,finished.credits);assert.equal(correspondence.actionsRemaining,finished.actionsRemaining);
 assert.equal(home(correspondence).threads[0].remote,true);
 assert.equal(home(correspondence).album[0].visit,false);
 assert.ok(!supportFrom(correspondence));
});

test('return to a changed homeworld reuses actual arrival and controller records; restrictions are explicit',()=>{
 const home=fixture(),landed=board(home,'naboo').state;
 const visitor=resolveCurrentWorldArrivalChoice(landed,'arrival_continue',c,noRoll).state;
 const changed={...visitor,galacticState:{...visitor.galacticState!,planetControlOverrides:{...visitor.galacticState!.planetControlOverrides,coruscant:'cis_separatists'}}};
 const back=board(changed,'coruscant').state;
 const scene=getWorldArrivalView(back,c)!;
 assert.equal(scene.reason,'regime_change');
 assert.equal(scene.controllerId,'cis_separatists');
 assert.equal(scene.recovery,false);
 assert.match(scene.introProse,/When you last departed/);
 const neutral=resolveWorldArrivalChoice(back,arrivalChoice(back,'arrival_continue').ticket,c,noRoll);
 assert.equal(neutral.state.currentPlanetId,'coruscant');assert.equal(neutral.state.credits,back.credits);
 assert.deepEqual(neutral.state.expansionState,back.expansionState);
 const unknown=c.planets.find(p=>p.region.toLowerCase().includes('unknown'))!;
 const restricted=quoteHyperspaceVoyage(home,unknown.id,getTravelCost(home,unknown.id,c),'safe_core',c);
 assert.equal(restricted.allowed,false);assert.match(restricted.reason??'',/hyperdrive/i);
});

test('exact 10.10 build-401 exported pending fixtures recover idempotently through current import',()=>{
 for(const kind of ['arrival','transit'] as const){
  const raw=JSON.parse(readFileSync('scripts/fixtures/mobility-1010-'+kind+'.json','utf8')) as Life;
  const current=imported(raw);
  if(kind==='arrival'){
   assert.ok(raw.worldStory?.pendingArrival);assert.equal(raw.worldStory?.pendingArrival?.episode,undefined);
   const view=getWorldArrivalView(current,c)!;assert.equal(view.recovery,false);
   const option=view.choices.find(x=>x.id==='arrival_civic_register')!;
   const result=resolveWorldArrivalChoice(current,option.ticket,c,()=>0);
   assert.equal(result.state.credits-current.credits,120);
   assert.equal(result.state.currentPlanetId,'naboo');
   assert.equal(imported(result.state).worldStory?.pendingArrival,null);
  }else{
   assert.ok(raw.frontier?.pendingTransit);assert.equal(raw.frontier?.pendingTransit?.episode,undefined);
   const view=getActiveHyperspaceEncounterView(current,c)!;assert.equal(view.recovery,true);
   const result=resolveHyperspaceEncounter(current,view.choices[0].ticket,c,noRoll);
   assert.deepEqual(result.state,{...current,frontier:{...current.frontier!,pendingTransit:null}});
   assert.equal(imported(result.state).frontier?.pendingTransit,null);
  }
 }
});


test('paid passage and actual landed arrival stop manual, Auto and fast-forward until canonical closure',()=>{
 const original=fixture();
 // Trigger a real paid transit encounter; then complete it lawfully to create a landed arrival.
 const boarded=board(original,'naboo',()=>.01,'shadow_run').state;
 assert.ok(boarded.frontier?.pendingTransit);
 assert.ok(boarded.credits<original.credits);
 const assertBlocked=(current:Life)=>{
   assert.equal(ageUpYear(current,c,noRoll),current);
   const ff=fastForwardYears(current,3,c,noRoll);
   assert.equal(ff.state,current);assert.equal(ff.yearsAdvanced,0);assert.equal(ff.stoppedEarly,true);
   const routine=executeAnnualRoutine(current,c,undefined,noRoll);
   assert.equal(routine.state,current);assert.equal(routine.stepsExecuted.length,0);
   const auto=runSmartYears(current,3,c,noRoll);
   assert.equal(auto.state,current);assert.equal(auto.yearsAdvanced,0);
 };
 assertBlocked(boarded);
 const encounter=getActiveHyperspaceEncounterView(boarded,c)!;
 const choice=encounter.choices.find(x=>x.id!=='voyage_cancel'&&x.canAfford)!;
 const landed=resolveHyperspaceEncounter(boarded,choice.ticket,c,()=>.99);
 assert.ok(landed.success);assert.equal(landed.state.currentPlanetId,'naboo');
 assert.ok(landed.state.worldStory?.pendingArrival);
 assertBlocked(landed.state);
 const settled=resolveCurrentWorldArrivalChoice(landed.state,'arrival_continue',c,noRoll);
 assert.ok(settled.success);assert.equal(settled.state.credits,landed.state.credits);
 assert.equal(ageUpYear(settled.state,c,()=>.99).currentYear,settled.state.currentYear+1);
 // An actual legacy interrupted passage with no provenance can be safely neutral-cancelled at the origin.
 const legacy=structuredClone(boarded);delete legacy.frontier!.pendingTransit!.episode;
 const recovered=imported(legacy);assertBlocked(recovered);
 const recovery=getActiveHyperspaceEncounterView(recovered,c)!;
 assert.equal(recovery.recovery,true);
 const cancel=resolveHyperspaceEncounter(recovered,recovery.choices[0].ticket,c,noRoll);
 assert.ok(cancel.success);assert.equal(cancel.state.credits,recovered.credits);
 assert.equal(cancel.state.currentPlanetId,original.currentPlanetId);
 assert.equal(ageUpYear(cancel.state,c,()=>.99).currentYear,cancel.state.currentYear+1);
});
