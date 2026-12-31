import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { civilianInstitutionJobs } from './civilianCareerCatalog';
import { createCharacter, applyForJob, getPromotionOptions, promoteCharacter, getTierAuthorityProfile, getMinigamesForJob, getAvailableJobOperations, defectToFaction } from './engine';
import { checkJobEligibility } from './simulation/employment';
import { activeEmployer } from './careerNetwork';
import { classifyMilitaryCareer } from './military/rules';
import { deriveJediOrderTitleFromJob } from './institutions/forcePath';
import { getRequiredPlanetsForJob } from './jobLocation';
import { resolvePromotionTrack } from './simulation/promotionTracks';
import { rolePortraitSrc } from './jobPortrait';

test('All 564 civilian career ladders permit independent employment, age locks, matching portraits and authentic duties',()=>{
 let hiredCount=0, total=0; const factions=new Set<string>();
 for(const era of BASE_CATALOG.eras){
  const c=buildCatalogForEra(era.id), jobs=civilianInstitutionJobs(era.id);
  const initial=createCharacter(c,{name:'Civilian QA',eraId:era.id,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:30},()=>.44);
  const base={...initial,age:30,currentJobId:null,serviceObligation:undefined,retirement:null,prison:null,forceSensitive:false,forceLevel:0,stats:{health:95,morale:90,intellect:95,combat:95,charisma:95},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,85])),actionsRemaining:8,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
  for(const j of jobs){
   factions.add(j.faction);total++;
   assert.equal(classifyMilitaryCareer(j),null,j.id);assert.equal(resolvePromotionTrack(j),'civilian',j.id);assert.equal(deriveJediOrderTitleFromJob(j),null,j.id);assert.ok(rolePortraitSrc(j),j.id);
   assert.equal(j.requirements.force.requiredSensitive,false,j.id);
   const station=getRequiredPlanetsForJob(j,c);if(j.requirements.planetIds?.length)assert.ok(station.length,j.id);
   const state={...base,currentPlanetId:station[0]?.id??base.currentPlanetId};
   assert.equal(checkJobEligibility({...state,age:17},j,c).eligible,false,j.id);
   if(j.rankTier!==1)continue;
   const hired=applyForJob(state,j.id,c);assert.ok(hired.success,j.id+' '+hired.message);
   assert.equal(hired.state.factionId,'independent_civilian',j.id);
   assert.equal(hired.state.currentJobId,j.id);assert.ok(activeEmployer(hired.state,c)?.name.startsWith(j.civilianInstitution!.employerName),j.id);
   assert.equal(getTierAuthorityProfile(hired.state,c).effectiveAuthorityTier,0);
   assert.ok(getMinigamesForJob(j,c).length>=3,j.id);assert.ok(getAvailableJobOperations(hired.state,c).length>=3,j.id);
   const promotedBase=doCareerOperation(withFixtureTenure({...hired.state,promotionMerit:99999},8),c);
   const opts=getPromotionOptions(promotedBase,c);assert.ok(opts.some(o=>o.targetJob.id===j.promotionPath?.nextJobId),j.id);
   const promotion=promoteCharacter(promotedBase,c,j.promotionPath?.nextJobId??undefined);
   assert.ok(promotion.success,j.id+' '+promotion.message);assert.equal(promotion.state.factionId,'independent_civilian');assert.equal(activeEmployer(promotion.state,c)?.id,activeEmployer(hired.state,c)?.id);
   hiredCount++;
  }
 }
 assert.equal(total,2820);assert.equal(hiredCount,564);assert.equal(factions.size,19);
});
test('An aligned civilian can leave allegiance without losing a civilian institution job',()=>{
 const c=buildCatalogForEra('clone_wars');const job=civilianInstitutionJobs('clone_wars').find(j=>j.faction==='jedi_order'&&j.rankTier===1)!;
 const initial=createCharacter(c,{name:'Archivist',eraId:'clone_wars',speciesId:'human',factionId:'jedi_order',homeworld:'Coruscant',startingAge:28},()=>.44);
 const state={...initial,age:28,serviceObligation:undefined,forceSensitive:false,currentJobId:null,stats:{health:95,morale:90,intellect:95,combat:95,charisma:95},factionRep:{...initial.factionRep,jedi_order:85,independent_civilian:-50},currentPlanetId:getRequiredPlanetsForJob(job,c)[0].id};
 const hired=applyForJob(state,job.id,c);assert.ok(hired.success,hired.message);
 const left=defectToFaction(hired.state,'independent_civilian',c,()=>.99);assert.ok(left.success,left.message);assert.equal(left.state.currentJobId,job.id);assert.equal(left.state.factionId,'independent_civilian');assert.match(left.message,/unaligned/);
});
