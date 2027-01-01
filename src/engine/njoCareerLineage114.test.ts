import test from 'node:test';import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,executeJobOperation,getAvailableJobOperations,ageUpYear,getEventById,resolveEventChoice,promoteCharacter,checkPromotionEligibility,resolvePromotionTrack} from './engine';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {resolveTurningPointChoice} from './dramaticPacing';
import {actualCareerStation} from './careerNetwork';
import {enforceAttributeHardCaps} from './statGrowth';
import {getJobArchetype} from './careerCategories';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('new_jedi_order');
function settle(s:Life){for(let i=0;i<8;i++){
 if(s.pendingTurningPoint){const r=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c);if(r.state===s)break;s=r.state;continue;}
 if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s);if(!e)break;const r=resolveEventChoice(s,e.choices[0].id,c,()=>.99);if(!r.success)break;s=r.state;continue;}
 if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}break;
 }return s;}
test('actual technical career work earns the linked NJO civilian media promotion',()=>{
 const first='njo_civ_starport_tech',target='njo_civ_starport_tech_b2',j=c.jobs.find(j=>j.id===target)!;
 const b=createCharacter(c,{name:'NJO Station QA',eraId:'new_jedi_order',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{startingCreditsOverride:100000,difficulty:'standard',frequency:0,instability:0}},makeSeededRng(912));
 const start=enforceAttributeHardCaps({...b,stats:{...b.stats,intellect:70,combat:70,charisma:70,health:95,morale:90},factionRep:{...b.factionRep,independent_civilian:85},actionsRemaining:8});
 const hire=applyForJob(start,first,c);assert.ok(hire.success,hire.message);let s=hire.state;
 assert.ok(actualCareerStation(s,c));let worked=0;
 for(const op of getAvailableJobOperations(s,c).slice(0,3)){const r=executeJobOperation(s,op.id,c,()=>.1);assert.ok(r.success,r.message);s=r.state;worked++;}
 assert.ok(worked>0);
 const year=s.currentYear;s=settle(ageUpYear(s,c,()=>.97));assert.equal(s.currentYear,year+1);
 const eligibility=checkPromotionEligibility(s,c,target);assert.ok(eligibility.eligible,eligibility.reasons.join('; '));
 const p=promoteCharacter(s,c,target);assert.ok(p.success,p.message);assert.equal(p.state.currentJobId,target);
 assert.equal(resolvePromotionTrack(j),'civilian');assert.equal(getJobArchetype(j),'civilian_tech');assert.equal(getMeritSpecialty(j,getJobArchetype(j)),'media');
 assert.equal(actualCareerStation(p.state,c)?.job.id,target);
 assert.equal(p.state.careerHistory.findLast(r=>r.jobId===first)?.endYear,p.state.currentYear);
 const op=getAvailableJobOperations(p.state,c).find(x=>x);assert.ok(op);const work=executeJobOperation(p.state,op.id,c,()=>.1);assert.ok(work.success,work.message);
});
