import test from 'node:test';import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,executeJobOperation,getAvailableJobOperations,ageUpYear,getEventById,resolveEventChoice,promoteCharacter,checkPromotionEligibility} from './engine';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {resolveTurningPointChoice} from './dramaticPacing';
import {travelToPlanet} from './simulation/travel';
import {resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {actualCareerStation,syncCareerNetwork,activeEmployer} from './careerNetwork';
import {employerWagePlanetId} from './planetIdentity';
import {enforceAttributeHardCaps} from './statGrowth';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('age_of_rebellion');
function settle(s:Life){for(let i=0;i<8;i++){
 if(s.pendingTurningPoint){const r=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c);if(r.state===s)break;s=r.state;continue;}
 if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s);if(!e)break;const r=resolveEventChoice(s,e.choices[0].id,c,()=>.99);if(!r.success)break;s=r.state;continue;}
 if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}break;
 }return s;}
function employed(jobId:string){
 const j=c.jobs.find(j=>j.id===jobId)!;assert.ok(j);
 const b=createCharacter(c,{name:'Station QA',eraId:'age_of_rebellion',speciesId:'human',factionId:j.faction,homeworld:'Coruscant',startingAge:28,startingYear:0,sandboxRules:{startingCreditsOverride:100000,difficulty:'standard',frequency:0,instability:0}},makeSeededRng(912));
 const start=enforceAttributeHardCaps({...b,stats:{...b.stats,intellect:70,combat:70,charisma:70,health:95,morale:90},factionRep:{...b.factionRep,[j.faction]:85},actionsRemaining:8});
 const hire=applyForJob(start,jobId,c);assert.ok(hire.success,hire.message);let s=hire.state;
 assert.equal(actualCareerStation(s,c)?.employer.planetId,'coruscant');
 for(const op of getAvailableJobOperations(s,c).slice(0,3)){const r=executeJobOperation(s,op.id,c,()=>.1);assert.ok(r.success,r.message);s=r.state;}
 s=settle(ageUpYear(s,c,()=>.97));assert.equal(s.currentYear,1);
 return s;
}
test('actual promotion after travel rebinds employer, history and wage to required posting',()=>{
 let s=employed('gcw_hutt_kessel_smuggler');
 const t=travelToPlanet(s,'tatooine',c,()=>.99);assert.ok(t.success,t.message);s=t.state;
 if(s.worldStory?.pendingArrival){const choice=s.worldStory.pendingArrival.choices[0];const r=resolveCurrentWorldArrivalChoice(s,choice.id,c,()=>.99);assert.ok(r.success,r.message);s=r.state;}
 assert.equal(s.currentPlanetId,'tatooine');const target='aor_hutt_jabba_smuggler';
 const e=checkPromotionEligibility(s,c,target);assert.ok(e.eligible,e.reasons.join('; '));const p=promoteCharacter(s,c,target);assert.ok(p.success,p.message);
 const n=p.state,job=c.jobs.find(j=>j.id===target)!;assert.equal(n.currentJobId,target);
 assert.equal(actualCareerStation(n,c)?.employer.planetId,'tatooine');assert.equal(activeEmployer(n,c)?.planetId,'tatooine');assert.equal(employerWagePlanetId(n,c,job),'tatooine');
 assert.equal(actualCareerStation(syncCareerNetwork(n,c),c)?.employer.planetId,'tatooine');
 assert.equal(n.careerHistory.findLast(r=>r.jobId===target)?.startYear,n.currentYear);
});
test('actual same-site promotion preserves legitimate employer',()=>{
 const s=employed('gcw_reb_trooper'),target='gcw_reb_corporal';
 const e=checkPromotionEligibility(s,c,target);assert.ok(e.eligible,e.reasons.join('; '));
 const p=promoteCharacter(s,c,target);assert.ok(p.success,p.message);
 assert.equal(actualCareerStation(p.state,c)?.employer.id,actualCareerStation(s,c)?.employer.id);
 assert.equal(actualCareerStation(p.state,c)?.employer.planetId,'coruscant');
});
