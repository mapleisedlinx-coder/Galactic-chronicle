import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,jobsForEra,TRANSITIONS} from './testCatalog';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter,resolveEraTransition,migrateCharacterState,applyForJob,checkJobEligibility} from './engine';
import {historicalCrossroadsReceipts,historicalCrossroadsView,resolveHistoricalCrossroads,historicalCrossroadsStories} from './historicalCrossroads';
import {archiveAndRecentChronicle} from './chronicle/milestoneArchive';
import {createEmptyAnnualApLedger} from './actionPoints';
import {forkLife,present} from './butterfly';
import {continueAsChild} from './dynastySuccession';
import {createHeirFromDynastyVault} from './expansion/dynastyVault';
import {identityFor,bondFor} from './people/personality';
import {beginThread,book} from './turningPoints/record';
import {turningPointStories} from './turningPoints/decisions';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol')!,c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
const kin=(role='Parent'):Person=>({id:'actual-kin',name:'Actual kin',role,age:50,species:'Human',speciesId:'human',alive:true,affinity:80,currentPlanetId:'pasaana',currentHomeworld:'Pasaana'});
function start(age=30,difficulty:'casual'|'standard'|'hard'|'survival'='standard'):Life{
 const raw=createCharacter(c,{name:'Historical witness',eraId:tr.from_era,speciesId:'human',factionId:'independent_civilian',homeworld:'Pasaana',startingAge:age,sandboxRules:{difficulty,instability:0}},()=>.5);
 return {...raw,age:age-1,currentYear:tr.trigger_year-1,credits:900,actionsRemaining:5,stats:{health:95,morale:80,intellect:70,charisma:70,combat:70},relationships:[kin()],currentJobId:null,careerHistory:[],pendingEventId:null,pendingPromotionOffer:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingProceduralEvent:null,guardianRescue:undefined,annualApLedger:createEmptyAnnualApLedger()};
}
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function cross(age=30,difficulty:'casual'|'standard'|'hard'|'survival'='standard'){
 const opening=start(age,difficulty),aged=ageUpYear(opening,c,()=>.99);assert.equal(aged.currentYear,tr.trigger_year);assert.equal(aged.pendingTransitionId,tr.id,'actual annual boundary');
 const q=getTransitionOutcomeForCharacter(tr,aged,c).choices.find(x=>x.new_faction_id==='independent_civilian'&&!x.isFactionPreservation&&!x.isTimelineDivergence)!;assert.ok(q);
 const out=resolveEraTransition(aged,q.id,c,()=>.99);assert.ok(out.success,out.message);assert.equal(out.state.eraId,tr.to_era);assert.equal(out.state.currentPlanetId,'pasaana');assert.equal(out.state.currentJobId,null);const receipts=historicalCrossroadsReceipts(out.state,c);assert.equal(receipts.length,1);return {before:aged,s:out.state,r:receipts[0],q};
}
const clear=(s:Life):Life=>({...s,pendingEventId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingProceduralEvent:null,guardianRescue:undefined});
test('11.5 actual annual ordinary adult and child boundary produces factual local personal choice on all difficulty modes',()=>{
 for(const mode of ['casual','standard','hard','survival'] as const)for(const age of [6,30]){
  const {before,s,r,q}=cross(age,mode);assert.equal(r.transitionId,tr.id);assert.equal(r.choiceId,q.id);assert.equal(r.choiceLabel,q.label);assert.equal(r.fromEraId,before.eraId);assert.equal(r.toEraId,s.eraId);assert.equal(r.planetId,'pasaana');assert.equal(r.fromFactionId,before.factionId);assert.equal(r.toFactionId,s.factionId);assert.equal(r.fromJobId,null);assert.equal(r.toJobId,null);assert.equal(r.age,s.age);assert.ok(archiveAndRecentChronicle(s).some(e=>e.id===r.sourceChronicleId));
  const ready=clear(s),view=historicalCrossroadsView(ready,c)!;assert.ok(view);assert.ok(view.choices.some(x=>x.id==='remember'));assert.ok(view.choices.some(x=>x.id==='talk'&&!x.lock));
  const after=resolveHistoricalCrossroads(ready,c,view.ticket,'talk');assert.notEqual(after,ready);assert.equal(after.credits,ready.credits);assert.equal(after.actionsRemaining,ready.actionsRemaining-Number(age>=18));assert.equal(after.currentPlanetId,ready.currentPlanetId);assert.equal(after.factionId,ready.factionId);assert.equal(after.currentJobId,ready.currentJobId);assert.equal(after.promotionMerit,ready.promotionMerit);assert.deepEqual(after.factionRep,ready.factionRep);assert.equal(after.relationships.find(x=>x.id==='actual-kin')!.affinity,Math.min(100,ready.relationships.find(x=>x.id==='actual-kin')!.affinity+3));
  const loaded=reload(after);assert.equal(historicalCrossroadsReceipts(loaded,c)[0].response?.choice,'talk');assert.equal(historicalCrossroadsView(loaded,c),undefined);assert.equal(resolveHistoricalCrossroads(loaded,c,view.ticket,'talk'),loaded);
 }
});
test('11.5 no fabricated meeting, neutral no reward and stale future/fork/owner denied; branch can choose independently',()=>{
 const {s}=cross(),ready=clear(s),view=historicalCrossroadsView(ready,c)!;
 for(const bad of [{...ready,relationships:[]},{...ready,relationships:ready.relationships.map(r=>({...r,currentPlanetId:'naboo'}))},{...ready,relationships:ready.relationships.map(r=>({...r,detained:true}))},{...ready,relationships:ready.relationships.map(r=>({...r,alive:false}))},{...ready,relationships:ready.relationships.map(r=>({...r,personalBond:{...bondFor(ready,r),grievance:70}}))},{...ready,relationships:[...ready.relationships,{...ready.relationships[0],id:'duplicate',personality:identityFor(ready.relationships[0])}]}]){
  assert.ok(!historicalCrossroadsView(bad,c)?.choices.some(x=>x.id==='talk'));assert.equal(resolveHistoricalCrossroads(bad,c,view.ticket,'talk'),bad);
 }
 for(const bad of [{...ready,id:'other'},{...ready,currentPlanetId:'naboo'},{...ready,currentYear:ready.currentYear+2},{...ready,pendingEventId:'mandatory'}]){assert.equal(historicalCrossroadsView(bad,c),undefined);assert.equal(resolveHistoricalCrossroads(bad,c,view.ticket,'remember'),bad);}
 const branch=forkLife(ready,'slot_1',present(ready),'Other historical choice',{history:'adaptive'},'crossroads-fork')!;assert.ok(branch);assert.equal(historicalCrossroadsReceipts(branch,c)[0].earnedRoute,ready.id);assert.equal(historicalCrossroadsReceipts(branch,c)[0].route,'crossroads-fork');assert.equal(resolveHistoricalCrossroads(branch,c,view.ticket,'remember'),branch);
 const bv=historicalCrossroadsView(branch,c)!,changed=resolveHistoricalCrossroads(branch,c,bv.ticket,'decline');assert.equal(historicalCrossroadsReceipts(changed,c)[0].response?.choice,'decline');assert.equal(changed.credits,branch.credits);assert.deepEqual(changed.stats,branch.stats);assert.deepEqual(changed.relationships,branch.relationships);assert.equal(historicalCrossroadsReceipts(ready,c)[0].response,undefined);
 assert.equal(historicalCrossroadsStories(ready,c)[0].id,'historical-crossroads-'+tr.id);
});
test('11.5 actual source/response survive feed truncation and both successor modes carry only factual ancestor account',()=>{
 const {s}=cross(),ready=clear(s),v=historicalCrossroadsView(ready,c)!,settled=resolveHistoricalCrossroads(ready,c,v.ticket,'remember');const source=historicalCrossroadsReceipts(settled,c)[0];
 const removedMarker=reload({...settled,annualApLedger:createEmptyAnnualApLedger()});assert.equal(historicalCrossroadsReceipts(removedMarker,c).length,0);assert.equal(historicalCrossroadsView(removedMarker,c),undefined);
 const retained=reload({...settled,chronicle:[]});assert.equal(historicalCrossroadsReceipts(retained,c)[0].response?.choice,'remember');assert.ok(archiveAndRecentChronicle(retained).some(e=>e.id===source.sourceChronicleId));
 const unverified=reload({...settled,chronicle:[],milestoneArchive:undefined});assert.equal(historicalCrossroadsReceipts(unverified,c).length,0);assert.equal(historicalCrossroadsView(unverified,c),undefined);
 const child:Person={...kin('Child'),id:'heir',name:'Actual child',age:12,isChild:true,currentPlanetId:'pasaana',birthPlanetId:'pasaana'};
 const parent={...retained,relationships:[child],alive:false};
 const successor=continueAsChild(parent,child.id,c,()=>.5);assert.ok(successor.success,successor.message);
 for(const heir of [successor.state,createHeirFromDynastyVault(parent,c,'Vault witness')]){
  assert.equal(historicalCrossroadsReceipts(heir,c).length,0);assert.equal(historicalCrossroadsView(heir,c),undefined);const a=reload(heir).lifeLine?.history?.[0].crossroads;assert.equal(a?.sourceOwner,parent.id);assert.equal(a?.transitionId,tr.id);assert.equal(a?.response,'remember');assert.equal(a?.planetId,'pasaana');
 }
});
test('11.5 legacy era map no longer fabricates border/permit/standing/publisher rewards, completed chapters remain exact',()=>{
 const raw=start(30),opened=beginThread(raw,'era','Legacy recorded choice',{subject:'old era',variant:true});const due={...opened,age:opened.age+4,currentYear:opened.currentYear+4};
 for(const opt of turningPointStories(due,c)[0].choices){const first=opt.run(due);assert.equal(first.credits,due.credits);assert.deepEqual(first.factionRep,due.factionRep);assert.deepEqual(first.stats,due.stats);const later={...first,age:first.age+10,currentYear:first.currentYear+10};for(const response of turningPointStories(later,c)[0].choices){const done=response.run(later);assert.equal(done.credits,later.credits);assert.deepEqual(done.factionRep,later.factionRep);assert.ok(book(done).stories[0].last);}}
});

test('11.5 actual lawful local job lost at the ordinary boundary remains a historical appointment, never restored by remembering',()=>{
 const initial=start(30),qualified={...initial,credits:10000,factionRep:Object.fromEntries(c.factions.map(f=>[f.id,100]))};
 const candidate=c.jobs.filter(j=>j.era.includes(tr.from_era)&&j.rankTier===1&&j.faction==='independent_civilian').map(j=>({j,s:{...qualified,completedEducationIds:j.requirements.education?[j.requirements.education]:[]}})).find(x=>checkJobEligibility(x.s,x.j,c).eligible);assert.ok(candidate);
 const hired=applyForJob(candidate.s,candidate.j.id,c);assert.ok(hired.success,hired.message);assert.equal(hired.state.currentJobId,candidate.j.id);
 const aged=ageUpYear(hired.state,c,()=>.99);assert.equal(aged.pendingTransitionId,tr.id);const choice=getTransitionOutcomeForCharacter(tr,aged,c).choices.find(x=>x.new_faction_id==='independent_civilian'&&x.new_job_id===null)!;assert.ok(choice);
 const out=resolveEraTransition(aged,choice.id,c,()=>.99);assert.ok(out.success,out.message);const record=historicalCrossroadsReceipts(out.state,c)[0];assert.equal(record.fromJobId,candidate.j.id);assert.equal(record.toJobId,null);assert.equal(out.state.currentJobId,null);
 const ready=clear(out.state),v=historicalCrossroadsView(ready,c)!;const next=resolveHistoricalCrossroads(ready,c,v.ticket,'remember');assert.equal(next.currentJobId,null);assert.deepEqual(next.careerHistory,ready.careerHistory);assert.equal(next.highestRankTier,ready.highestRankTier);assert.equal(next.credits,ready.credits);
});
