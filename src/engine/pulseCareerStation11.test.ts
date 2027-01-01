import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {applyForJob,createCharacter,ageUpYear,promoteCharacter,checkPromotionEligibility,resolveEventChoice,checkEventChoiceAvailable,travelToPlanet} from './engine';
import {evaluateOrganicCareerEvent,applyLivingPulsePostChoice} from './simulation/livingPulse';
import {actualCareerStation,activeEmployer} from './careerNetwork';
import {employerWagePlanetId} from './planetIdentity';
import {resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {makeWorldCondition} from './livingGalaxy/world';
import {getVisibleEventChoices} from './simulation/eventSelection';
import {forkLife,present} from './butterfly';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {createEmptyAnnualApLedger} from './actionPoints';
import {acknowledgeCareerCeremony,doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('new_jedi_order');
const target=c.jobs.find(j=>j.id==='njo_nr_bacta_surgeon')!;
const clear=(s:Life):Life=>({...s,pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:null});
function readyOnMandalore(){
 let s=clear({...createCharacter(c,{name:'Medical clerk',eraId:'new_jedi_order',speciesId:'human',factionId:'new_republic',homeworld:'Mandalore',startingAge:28,livingGalaxy:true},makeSeededRng(3471)),
  currentPlanetId:'mandalore',credits:50000,stats:{health:95,morale:95,intellect:95,combat:90,charisma:95},actionsRemaining:5,factionRep:{new_republic:95}});
 const entry=c.jobs.find(j=>j.id==='njo_nr_reconstruction_medic')!;
 const hired=applyForJob(s,entry.id,c);assert.ok(hired.success,hired.message);s=acknowledgeCareerCeremony(hired.state,c);
 for(const id of ['njo_nr_reconstruction_medic_b2','njo_nr_reconstruction_medic_b3']){
   s=clear(withFixtureTenure({...s,age:s.age+1,currentYear:s.currentYear+1,promotionMerit:90,actionsRemaining:5,annualApLedger:createEmptyAnnualApLedger()},1));
   s=doCareerOperation(s,c);const result=promoteCharacter(s,c,id);assert.ok(result.success,result.message);s=acknowledgeCareerCeremony(result.state,c);
 }
 s=clear(withFixtureTenure({...s,age:s.age+1,currentYear:39,promotionMerit:90,actionsRemaining:5,annualApLedger:createEmptyAnnualApLedger()},1));
 // The accelerated final year is a disclosed controlled fixture; real work is executed.
 s=doCareerOperation(s,c);assert.equal(actualCareerStation(s,c)?.employer.planetId,'mandalore');
 return s;
}
function readyOnCoruscant(){
 const remote=readyOnMandalore();
 assert.equal(checkPromotionEligibility(remote,c,target.id).eligible,false);
 const travel=travelToPlanet(remote,'coruscant',c,()=>.99);assert.ok(travel.success,travel.message);
 const landed=travel.state.worldStory?.pendingArrival?resolveCurrentWorldArrivalChoice(travel.state,'arrival_continue',c,()=>.99):travel;assert.ok(landed.success,landed.message);const ready=clear(landed.state);assert.equal(ready.currentPlanetId,'coruscant');assert.equal(actualCareerStation(ready,c)?.employer.planetId,'mandalore');
 assert.ok(checkPromotionEligibility(ready,c,target.id).eligible,checkPromotionEligibility(ready,c,target.id).reasons.join('; '));
 return ready;
}
test('paid organic surgeon promotion must adopt Coruscant immediately and quote its wage site',()=>{
 const ready=readyOnCoruscant();
 const ev=evaluateOrganicCareerEvent(ready,c,()=>0.01)!;assert.equal(ev.id,'living_career_promo__njo_nr_bacta_surgeon__39');
 const post=applyLivingPulsePostChoice(ready,ev.id,'lp_promo_accept',true,c);
 assert.equal(post.currentJobId,target.id);assert.equal(actualCareerStation(post,c)?.employer.planetId,'coruscant');
 const pending={...ready,pendingEventId:ev.id,pendingProceduralEvent:ev};
 assert.equal(checkEventChoiceAvailable(pending,ev.choices[0],c,ev).eligible,true);
 const result=resolveEventChoice(pending,'lp_promo_accept',c,()=>.01);assert.ok(result.success,result.message);const after=result.state;
 assert.equal(after.currentJobId,target.id);assert.equal(actualCareerStation(after,c)?.job.id,target.id);
 assert.equal(actualCareerStation(after,c)?.employer.planetId,'coruscant');assert.equal(activeEmployer(after,c)?.planetId,'coruscant');
 assert.equal(employerWagePlanetId(after,c,target),'coruscant');assert.equal(after.credits-ready.credits,Math.max(800,Math.round(target.salary*.25)));
 const local=(planet:string):Life=>({...after,livingGalaxy5:{...after.livingGalaxy5!,worldConditions:{[planet]:makeWorldCondition(planet,planet,'blockade',after.currentYear,3,'new_republic','New Republic','organic-station-test')}}});
 const wage=(s:Life)=>getAnnualEconomyBreakdown(s,c,true).receipt.lines.find(x=>x.sourceId==='salary')!;
 const localShock=local('coruscant');
 assert.equal(wage(local('mandalore')).amount,wage(after).amount);
 assert.ok(wage(localShock).amount<wage(after).amount);assert.ok(wage(localShock).causes?.some(x=>x.planetId==='coruscant'));
 const actual=ageUpYear(localShock,c,()=>.99);
 assert.equal(actual.lastBudget?.receipt?.lines.find(x=>x.sourceId==='salary')?.amount,wage(localShock).amount);
 assert.equal(actual.lastBudget?.receipt?.lines.find(x=>x.sourceId==='salary')?.causes?.[0]?.planetId,'coruscant');
 const replay=resolveEventChoice({...after,pendingEventId:ev.id,pendingProceduralEvent:ev},'lp_promo_accept',c,()=>{throw Error('replayed review drew RNG')});
 assert.equal(replay.success,false);assert.equal(replay.state.credits,after.credits);
});

test('organic review binds current year, owner, worldline and appointment; no unrelated pending bypass or repeated paid stay',()=>{
 const ready=readyOnCoruscant(),ev=evaluateOrganicCareerEvent(ready,c,()=>.01)!;
 const pending={...ready,pendingEventId:ev.id,pendingProceduralEvent:ev};
 const noRoll=()=>{throw Error('stale organic review unexpectedly drew RNG')};
 const staleYear={...pending,currentYear:ready.currentYear+1};
 const wrongOwner={...pending,id:'other-owner'};
 const wrongRoute=forkLife(pending,'slot_1',present(pending),'Other route',{history:'adaptive'},'other-route')!;
 assert.ok(wrongRoute);
 const priorChanged={...pending,careerHistory:pending.careerHistory.map((h,i)=>i===pending.careerHistory.length-1?{...h,startYear:h.startYear-1}:h)};
 const blocked={...pending,pendingTransitionId:'unrelated-transition'};
 const legacy={...ev,organicPromotion:undefined,choices:ev.choices.filter(x=>x.id!=='lp_promo_decline')};
 const oldSave={...pending,pendingProceduralEvent:legacy};
 const routes=[staleYear,wrongOwner,wrongRoute,priorChanged,blocked,oldSave];
 for(const candidate of routes)for(const id of ['lp_promo_accept','lp_promo_negotiate','lp_promo_bonus_stay']){
  const denied=resolveEventChoice(candidate,id,c,noRoll);assert.equal(denied.success,false,id);assert.equal(denied.state,candidate,id);
 }
 assert.ok(getVisibleEventChoices(oldSave,legacy,c).some(x=>x.id==='lp_promo_decline'));
 const neutral=resolveEventChoice(oldSave,'lp_promo_decline',c,noRoll);
 assert.ok(neutral.success);assert.equal(neutral.state.credits,oldSave.credits);assert.equal(neutral.state.currentJobId,oldSave.currentJobId);
 assert.equal(neutral.state.pendingEventId,null);
 const stay=resolveEventChoice(pending,'lp_promo_bonus_stay',c,()=>.99);assert.ok(stay.success,stay.message);
 assert.equal(stay.state.currentJobId,pending.currentJobId);assert.ok(stay.state.credits>pending.credits);
 const replay={...stay.state,pendingEventId:ev.id,pendingProceduralEvent:ev};
 assert.equal(resolveEventChoice(replay,'lp_promo_bonus_stay',c,noRoll).state,replay);
});
