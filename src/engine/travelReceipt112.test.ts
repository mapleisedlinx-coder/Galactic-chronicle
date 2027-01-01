import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter, travelToPlanet, migrateCharacterState} from './engine';
import {quoteCurrentVoyage,getRecentVoyageReceipt} from './simulation/voyageQuote';
import {boardQuotedVoyage,getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from './frontier/hyperspace';
import {getWorldArrivalView,resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {quoteHouseholdPassage} from './simulation/passengerQuote';
import {forkLife,present} from './butterfly';
import {invitations,visitHome,advanceHome} from './homecoming';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('clone_wars'),noRoll=()=>{throw new Error('Invalid action drew RNG')};
function start():Life{
 const s=createCharacter(c,{name:'Journey witness',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:28,sandboxRules:{instability:0}},()=>.5);
 return {...s,credits:30000,actionsRemaining:10,stats:{...s.stats,morale:45,charisma:90},relationships:[]};
}
function board(s:Life,dest:string,rng=()=>.99){
 const q=quoteCurrentVoyage(s,dest,c);assert.ok(q.allowed&&q.ticket,q.reason??'');
 const r=boardQuotedVoyage(s,q.ticket,c,rng);assert.ok(r.success,r.message);return {q,r};
}
function close(s:Life){
 if(!s.worldStory?.pendingArrival)return s;
 const r=resolveCurrentWorldArrivalChoice(s,'arrival_continue',c,noRoll);assert.ok(r.success,r.message);return r.state;
}
function reload(s:Life){const n=migrateCharacterState(JSON.parse(JSON.stringify(s)));assert.ok(n);return n;}
test('11.2 real quoted passage records signed fare, actual route and visit; current residence stays unchanged',()=>{
 const s=start(),{q,r}=board(s,'naboo');assert.equal(q.journey.visitOnly,true);assert.equal(q.journey.originName,'Coruscant');assert.equal(q.journey.destinationName,'Naboo');
 assert.equal(r.state.credits-s.credits,-q.fare);assert.equal(r.state.currentPlanetId,'naboo');assert.equal(r.state.settlements?.residence.planet,s.settlements?.residence.planet??'coruscant');
 const receipt=getRecentVoyageReceipt(r.state,c)!;assert.ok(receipt);assert.equal(receipt.status,'landed');assert.equal(receipt.fare,q.fare);assert.equal(receipt.creditsDelta,-q.fare);assert.equal(receipt.visit,r.state.worldStory!.worldRecords.naboo.visits);assert.equal(receipt.attempt,q.ticket?.attempt);assert.equal(receipt.ap,q.apCost);assert.equal(receipt.hyperlane,q.ticket?.route);
 assert.deepEqual(r.state.expansionState!.travelHistory!.at(-1)!.passage,r.state.frontier?.lastVoyageReceipt);
 const loaded=reload(r.state);assert.deepEqual(getRecentVoyageReceipt(loaded,c),receipt);assert.equal(getWorldArrivalView(loaded,c)?.recovery,false);
 const fork=forkLife(loaded,'slot_1',present(loaded),'Actual passage',{history:'adaptive'},'passage-fork');assert.ok(fork);assert.equal(getRecentVoyageReceipt(fork,c)?.route,'passage-fork');assert.equal(getWorldArrivalView(fork,c)?.recovery,false);
 const forged={...loaded,frontier:{...loaded.frontier!,lastVoyageReceipt:{...loaded.frontier!.lastVoyageReceipt!,fare:0,creditsDelta:0}}};
 assert.equal(getRecentVoyageReceipt(forged,c),undefined);
});
test('11.2 actual paid interrupted passage records no landing and no refund; stale attempt never boards or resolves',()=>{
 const s=start(),{q,r}=board(s,'naboo',()=>.01);assert.ok(r.triggeredEncounter);assert.equal(r.state.currentPlanetId,s.currentPlanetId);assert.equal(r.state.credits-s.credits,-q.fare);
 assert.equal(getRecentVoyageReceipt(r.state,c),undefined);
 const view=getActiveHyperspaceEncounterView(r.state,c)!;assert.ok(view);const old=view.choices.find(x=>x.id!=='voyage_cancel')!;
 const cancel=resolveHyperspaceEncounter(r.state,view.choices.find(x=>x.id==='voyage_cancel')!.ticket,c,noRoll);
 assert.ok(cancel.success);assert.equal(cancel.state.credits,r.state.credits);assert.equal(cancel.state.currentPlanetId,s.currentPlanetId);
 assert.deepEqual(cancel.state.expansionState,r.state.expansionState);assert.equal(cancel.state.worldStory?.worldRecords.naboo,r.state.worldStory?.worldRecords.naboo);
 const receipt=getRecentVoyageReceipt(reload(cancel.state),c)!;assert.equal(receipt.status,'cancelled');assert.equal(receipt.creditsDelta,-q.fare);
 assert.equal(boardQuotedVoyage(cancel.state,q.ticket!,c,noRoll).state,cancel.state);
 const retry=board(cancel.state,'naboo',()=>.01);assert.ok(retry.r.triggeredEncounter);assert.equal(retry.q.ticket?.attempt,(q.ticket?.attempt??0)+1);
 assert.equal(resolveHyperspaceEncounter(retry.r.state,old.ticket,c,noRoll).state,retry.r.state);
});
test('11.2 actual same-year repeated visits cannot farm morale or lucrative changed-regime arrival choices',()=>{
 let s=start();const first=board(s,'naboo');assert.equal(first.r.state.stats.morale,s.stats.morale+3);
 const chosen=resolveCurrentWorldArrivalChoice(first.r.state,'arrival_civic_register',c,()=>0);assert.ok(chosen.success,chosen.message);assert.equal(chosen.state.credits-first.r.state.credits,120);
 s=close(board(chosen.state,'coruscant').r.state);
 const changed={...s,galacticState:{...s.galacticState!,planetControlOverrides:{...s.galacticState!.planetControlOverrides,naboo:'cis_separatists'}}};
 const before=changed.stats.morale,again=board(changed,'naboo');
 assert.equal(again.r.state.stats.morale,before);assert.equal(again.r.state.credits-changed.credits,-again.q.fare);
 const scene=getWorldArrivalView(again.r.state,c)!;assert.equal(scene.recovery,false);assert.equal(scene.reason,'regime_change');assert.deepEqual(scene.choices.map(x=>x.id),['arrival_continue']);
 assert.equal(resolveCurrentWorldArrivalChoice(again.r.state,'arrival_back_channel',c,noRoll).state,again.r.state);
 const noReward=close(again.r.state),back=travelToPlanet(noReward,'coruscant',c,()=>.99);assert.ok(back.success);assert.equal(back.state.stats.morale,noReward.stats.morale);
 s=close(back.state);const ret={...s,galacticState:{...s.galacticState!,planetControlOverrides:{...s.galacticState!.planetControlOverrides,naboo:'galactic_republic'}}};
 const trip=travelToPlanet(ret,'naboo',c,()=>.99);assert.ok(trip.success,trip.message);
 assert.equal(trip.state.stats.morale,ret.stats.morale);assert.deepEqual(getWorldArrivalView(trip.state,c)?.choices.map(x=>x.id),['arrival_continue']);
 assert.equal(getRecentVoyageReceipt(trip.state,c)?.hyperlane,'ordinary');
});
test('11.2 malformed landed pending without latest actual leg is neutral recovery only',()=>{
 const arrived=board(start(),'naboo').r.state;
 for(const bad of [{...arrived,expansionState:{...arrived.expansionState!,travelHistory:[]}},{...arrived,expansionState:{...arrived.expansionState!,travelHistory:[...arrived.expansionState!.travelHistory!.slice(0,-1),{...arrived.expansionState!.travelHistory!.at(-1)!,planetId:'bespin'}]}}]){
  const loaded=reload(bad);const v=getWorldArrivalView(loaded,c)!;assert.equal(v.recovery,true);
  assert.deepEqual(v.choices.map(x=>x.id),['arrival_continue']);assert.equal(close(loaded).credits,loaded.credits);
 }
});
test('11.2 actual household passenger route uses commercial rather than player fleet discounts; unknown outbound origin denied',()=>{
 const s=start(),q=quoteHouseholdPassage(s,c,'coruscant','naboo');assert.ok(!q.lock&&q.fare>0);
 const wealthy={...s,ownedStarshipIds:['ship-test'],factionRep:{galactic_republic:99},galactic_heat:99,credits:0};
 assert.deepEqual(quoteHouseholdPassage(wealthy,c,'coruscant','naboo'),q);
 const unknown=c.planets.find(p=>p.region.toLowerCase().includes('unknown'))!;
 assert.ok(quoteHouseholdPassage(s,c,unknown.id,'naboo').lock);
 const stranded={...s,currentPlanetId:unknown.id,ownedStarshipIds:[]};
 const out=quoteCurrentVoyage(stranded,'naboo',c);assert.equal(out.allowed,false);assert.match(out.reason??'',/hyperdrive/i);
 assert.equal(travelToPlanet(stranded,'naboo',c,noRoll).state,stranded);
});
test('11.2 no Homecoming visit or pending echo while in transit; unknown contact location is correspondence only',()=>{
 const s={...start(),relationships:[{id:'kin',name:'Kin',role:'Parent',age:55,species:'Human',affinity:80}]};
 const offer=invitations(s).find(v=>v.key==='parent/kin')!;assert.ok(offer.first.meetingLock);assert.equal(visitHome(s,offer.key,'first'),s);
 const known={...s,relationships:s.relationships.map(r=>({...r,currentPlanetId:'coruscant'}))};
 const visit=visitHome(known,'parent/kin','first');assert.notEqual(visit,known);
 const due={...visit,currentYear:visit.homecoming!.threads[0].due,age:visit.age+5,actionsRemaining:10};
 const pending=board(due,'naboo',()=>.01).r.state;assert.ok(pending.frontier?.pendingTransit);
 assert.deepEqual(invitations(pending),[]);assert.equal(advanceHome(pending),pending);
});
