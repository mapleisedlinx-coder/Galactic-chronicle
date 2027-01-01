import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import { createCharacter } from './simulation/characterCreation';
import { buildJobRequirementChecklist, checkJobEligibility } from './simulation/employment';
import { checkPromotionEligibility, promoteCharacter } from './simulation/promotions';
import { buyLoadoutItem } from './sandbox/loadouts';
import { trainOnce } from './training';
import { getEffectiveAttributeCap, applyScaledStatMods } from './statGrowth';
import { evaluateStatCheck } from './catalogIndex';
import { careerTrainingCeilingNote } from './careerTrainingCeiling';
import type { CharacterState, GameCatalog } from './types';

function priorAppointment(c:GameCatalog,eraId:string,factionId:string,jobId:string,forceSensitive=false):CharacterState {
  const s=createCharacter(c,{name:'Ceiling QA',eraId,factionId,speciesId:'human',forceSensitive,startingAge:38,homeworld:'Coruscant'},makeSeededRng(118));
  const job=c.jobs.find(j=>j.id===jobId)!;assert.ok(job);
  // Controlled prior actual catalog appointment, deliberately no earned-promotion
  // proof. This is not an invented organic work/promotion sequence.
  return {...s,currentJobId:jobId,highestRankTier:job.rankTier,yearsInCurrentJob:8,promotionMerit:100,
    careerHistory:[{jobId,title:job.title,factionId,rankTier:job.rankTier,startYear:s.currentYear-8,endYear:null,yearsServed:8}],
    factionRep:{...s.factionRep,[factionId]:100},credits:100000,actionsRemaining:6,maxActionsPerYear:6,annualApLedger:undefined,
    pendingTransitionId:null,pendingEventId:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingPromotionOffer:null,activeInjury:null,
    stats:{...s.stats,health:95,morale:95,intellect:55,combat:90,charisma:90},forceLevel:55,
    statProfile:{...s.statProfile!,caps:{intellect:55,combat:100,charisma:100,forceLevel:55}},
    shipCrew:[],loadout:{ownedItemIds:[],equippedBySlot:{}},unlockedMilestoneIds:[],mentorship:undefined,stronghold:undefined,loreMastery:undefined,
  };
}
const req=(s:CharacterState,c:GameCatalog,id:string,key:string)=>buildJobRequirementChecklist(s,c.jobs.find(j=>j.id===id)!,c).find(x=>x.id===key)!;
const rank=(s:CharacterState,c:GameCatalog,id:string,label:string)=>checkPromotionEligibility(s,c,id).options.find(x=>x.targetJob.id===id)?.checklist?.find(x=>x.label===label)!;

test('actual registry and promotion explain the same personal ceiling, without granting eligibility',()=>{
  const c=buildCatalogForEra('age_of_rebellion'),target='gcw_reb_high_general',s=priorAppointment(c,'age_of_rebellion','rebel_alliance','gcw_reb_alliance_general');
  const before=structuredClone(s),job=req(s,c,target,'stat_intellect'),promotion=rank(s,c,target,'Intellect');
  assert.equal(job.met,false);assert.equal(promotion.met,false);assert.equal(job.currentText,'55');assert.equal(job.requiredText,'60');
  assert.match(job.gapText!,/Personal ceiling 55; required 60\+.*Ordinary training alone cannot reach it/);
  assert.equal(promotion.note,job.gapText);assert.equal(promotion.shortcut,'none');assert.equal(promotion.shortcutLabel,'');
  assert.deepEqual(s,before,'projection is read-only');
  assert.ok(checkJobEligibility(s,c.jobs.find(x=>x.id===target)!,c).reasons.includes('Requires Intellect 60+'));
  assert.ok(checkPromotionEligibility(s,c,target).reasons.includes('Requires Intellect 60+'));
  const denied=promoteCharacter(s,c,target);assert.equal(denied.success,false);assert.equal(denied.state,s);
  const repeated=applyScaledStatMods(s,{intellect:100});assert.equal(repeated.stats.intellect,55,'ordinary growth cannot bypass raw cap');
  assert.equal(req({...s,...repeated},c,target,'stat_intellect').gapText,job.gapText);
  const training=trainOnce(s,c,'intellect',makeSeededRng(99),10000);
  assert.equal(training.state.stats.intellect,55,'actual ordinary training cannot increase capped intellect');
  assert.equal(req(training.state,c,target,'stat_intellect').gapText,job.gapText);

  // This real action purchases/equips documented gear, with real signed debit,
  // a +7 personal cap and a +10 effective intellect check (not a free rank).
  const gear=buyLoadoutItem(s,'cyber_aj6_cognitive');assert.ok(gear.success,gear.message);
  assert.equal(gear.state.credits,s.credits-6000);assert.equal(getEffectiveAttributeCap(gear.state,'intellect'),62);
  assert.equal(evaluateStatCheck(gear.state,{stat:'intellect',threshold:60},c).current,65);
  const actualJob=req(gear.state,c,target,'stat_intellect'),actualPromo=rank(gear.state,c,target,'Intellect');
  assert.equal(actualJob.met,true);assert.equal(actualJob.gapText,null);assert.equal(actualPromo.met,true);assert.equal(actualPromo.note,undefined);
  assert.ok(!checkJobEligibility(gear.state,c.jobs.find(x=>x.id===target)!,c).reasons.includes('Requires Intellect 60+'));
  assert.equal(promoteCharacter(gear.state,c,target).success,false,'actual cap change cannot replace earned promotion outcomes');
});

test('current effective bonuses can make a raw gap reachable; do not suppress valid training',()=>{
  const c=buildCatalogForEra('age_of_rebellion'),target='gcw_reb_high_general';
  const initial=priorAppointment(c,'age_of_rebellion','rebel_alliance','gcw_reb_alliance_general');
  const before={...initial,stats:{...initial.stats,intellect:50},shipCrew:[{id:'qa-crew',name:'QA Analyst',role:'Tactical Analyst',species:'Human',hiredYear:initial.currentYear,annualUpkeep:500,bonusType:'intellect_check' as const,bonusValue:8,summary:'Controlled current bonus'}]};
  assert.equal(getEffectiveAttributeCap(before,'intellect'),55);assert.equal(evaluateStatCheck(before,{stat:'intellect',threshold:60},c).current,58);
  assert.equal(req(before,c,target,'stat_intellect').gapText,'Need +2');
  assert.equal(rank(before,c,target,'Intellect').shortcut,'train_stat');assert.equal(rank(before,c,target,'Intellect').note,undefined);
});

test('combat injury clamp and Force checks use actual current modifiers; no misleading attainable gap',()=>{
  const c=buildCatalogForEra('clone_wars'),s=priorAppointment(c,'clone_wars','jedi_order','cw_jedi_knight',true),target='cw_jedi_knight_b6';
  const force=req(s,c,target,'force_level'),promotion=rank(s,c,target,'Force Attunement');
  assert.equal(force.met,false);assert.match(force.gapText!,/Personal ceiling 55; required 62\+/);assert.match(promotion.note!,/Personal ceiling 55; required 72\+/,'promotion uses actual higher linked requirement');assert.equal(promotion.shortcut,'none');
  const injured={...s,stats:{...s.stats,combat:5},statProfile:{...s.statProfile!,caps:{...s.statProfile!.caps,combat:50}},activeInjury:{id:'qa',name:'QA injury',severity:'moderate' as const,sustainedYear:s.currentYear,healthPenalty:0,combatPenalty:10,description:'Controlled cap projection injury'}};
  const note=careerTrainingCeilingNote(injured,'combat',45,snapshot=>evaluateStatCheck(snapshot,{stat:'combat',threshold:45},c).current);
  assert.match(note!,/Personal ceiling 50 \(effective 40 with current modifiers\); required 45\+/);
  assert.equal(careerTrainingCeilingNote(injured,'combat',40,snapshot=>evaluateStatCheck(snapshot,{stat:'combat',threshold:40},c).current),undefined);
});
