import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, executeJobOperation, getAvailableJobOperations, applyMinigameOutcome } from './engine';
import { getMinigamesForJob, checkJobMinigameEligibility } from './catalogIndex';
import { getJobMinimumAge } from './ageAndRoleGates';
import {getRequiredPlanetsForJob} from './jobLocation';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import type {CharacterState} from './types';

const catalog = buildCatalogForEra('clone_wars');
const base = createCharacter(catalog, { name: 'Merit QA', startingAge: 35, eraId: 'clone_wars', factionId: 'galactic_republic' }, () => .5);
const withJob = (id:string):CharacterState => {
  const controlled={...base,currentJobId:id,age:35,actionsRemaining:10,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,forceSensitive:true,promotionMerit:0};
  const job=catalog.jobs.find(j=>j.id===id);
  // The cross-era underage test below supplies its own catalog and age; no adult role proof is implied.
  if(!job)return controlled;
  if(id==='cw_rep_clone_trooper'){
    const clone=createCharacter(catalog,{name:'Merit assigned clone',eraId:'clone_wars',speciesId:'clone',factionId:'galactic_republic',homeworld:'Kamino',startingAge:25},()=>.5);
    assert.equal(clone.currentJobId,id);assert.ok(actualCareerStation(clone,catalog),'actual assigned service station');
    return {...clone,age:35,actionsRemaining:10,promotionMerit:0};
  }
  // Controlled actual dated appointment for role differentiation, not earned promotion.
  const station=getRequiredPlanetsForJob(job,catalog)[0]?.id??base.currentPlanetId;
  const s=syncCareerNetwork({...controlled,currentPlanetId:station,factionId:job.faction,speciesId:job.requirements.species?.[0]??base.speciesId,
    originId:job.requirements.originId as CharacterState['originId'],careerNetwork:undefined,careerHistory:[{jobId:id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:base.currentYear,endYear:null,yearsServed:0}]},catalog);
  assert.ok(actualCareerStation(s,catalog),id);return s;
};

// The full-registry duty content audit runs with the hydrated catalog in engine.test.ts.

test('medical, medical research, military, racing, civic and engineering assignments use different actual mechanics', () => {
  const jobIds=['cw_ind_bacta_surgeon','cw_ind_xenobiologist','cw_rep_clone_trooper','cw_ind_swoop_rookie','cw_rep_senate_aide','cw_civ_starport_mechanic','cw_ind_cantina_bartender'];
  const signatures = new Set<string>();
  for (const id of jobIds) {
    const job=catalog.jobs.find(j=>j.id===id)!;
    const games=getMinigamesForJob(job,catalog), operations=getAvailableJobOperations(withJob(id),catalog);
    signatures.add(games[0].type+':'+operations[0].id.split('__op_')[1]);
    assert.ok(operations.every(o=>o.title.includes(job.title)));
  }
  assert.equal(signatures.size,jobIds.length);
  assert.equal(getMinigamesForJob(catalog.jobs.find(j=>j.id==='cw_ind_bacta_surgeon')!,catalog)[0].type,'bacta_surgery');
  assert.equal(getMinigamesForJob(catalog.jobs.find(j=>j.id==='cw_ind_swoop_rookie')!,catalog)[0].type,'podrace_boost');
});
test('routine training matches the displayed stat, peaceful failure causes no injury and stale job/AP/age cannot award merit',()=>{
  const state=withJob('cw_rep_senate_aide');
  const [routine,tactical] = getAvailableJobOperations(state,catalog);
  assert.equal(routine.trainingStat,'intellect');
  const result=executeJobOperation(state,routine.id,catalog,()=>0);
  assert.ok(result.success && result.passed);
  assert.equal(result.state.actionsRemaining,state.actionsRemaining-1);
  assert.ok(result.state.stats.intellect>=state.stats.intellect);
  assert.equal(result.state.promotionMerit,routine.meritReward);
  const failedState={...state,stats:{...state.stats,intellect:0,charisma:0}};
  const failure=executeJobOperation(failedState,tactical.id,catalog,()=>1);
  assert.ok(failure.success && !failure.passed); assert.equal(failure.state.stats.health,failedState.stats.health);
  const game=getMinigamesForJob(catalog.jobs.find(j=>j.id===state.currentJobId)!,catalog)[0];
  const payload={mode:'job' as const,id:game.id,title:game.title,won:true,score:92};
  for(const stale of [{...state,currentJobId:'cw_ind_bacta_surgeon'},{...state,actionsRemaining:0},{...state,age:2}]) {
    assert.equal(executeJobOperation(stale,routine.id,catalog).state,stale);
    assert.equal(applyMinigameOutcome(stale,payload,catalog).state,stale);
  }
  const won=applyMinigameOutcome(state,payload,catalog);
  assert.ok(won.success);assert.equal(won.state.actionsRemaining,state.actionsRemaining-1);
  assert.ok((won.state.promotionMerit ?? 0)>=34);
});

test('all twelve age-four Temple roles have three supervised non-duel practice games and distinct era-correct drill names', () => {
  let younglings=0;
  for (const era of BASE_CATALOG.eras) {
    const c=buildCatalogForEra(era.id);
    for (const job of c.jobs.filter(j=>getJobMinimumAge(j)===4)) {
      younglings++;
      const state={...withJob(job.id),eraId:era.id,factionId:job.faction,age:4,forceSensitive:true};
      const games=getMinigamesForJob(job,c);
      assert.equal(games.length,3,job.id);
      assert.ok(games.every(m=>['force_telekinesis','kyber_resonance','holo_decrypt'].includes(m.type)),job.id);
      assert.ok(games.every(m=>m.subtitle.includes('Supervised training simulation')));
      assert.ok(games.every(m=>checkJobMinigameEligibility(state,m,c).eligible));
      const ops=getAvailableJobOperations(state,c);
      assert.ok(ops.every(o=>o.title.includes(job.title)));
      if (!/^(cw_|lr_)/.test(job.id)) assert.ok(ops.every(o=>!o.loreTag.includes('Coruscant')));
      assert.equal(getAvailableJobOperations({...state,age:3},c).length,0);
      assert.ok(games.every(m=>!checkJobMinigameEligibility({...state,age:3},m,c).eligible));
    }
  }
  assert.equal(younglings,12);
});
