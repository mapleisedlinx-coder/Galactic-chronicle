import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG, TOTAL_PLAYABLE_JOBS } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, executeJobOperation, getAvailableJobOperations, applyMinigameOutcome } from './engine';
import { getJobArchetype, getMinigamesForJob, checkJobMinigameEligibility } from './catalogIndex';
import { getMeritSpecialty } from './simulation/jobMeritProfiles';
import { getJobMinimumAge } from './ageAndRoleGates';

const catalog = buildCatalogForEra('clone_wars');
const base = createCharacter(catalog, { name: 'Merit QA', startingAge: 35, eraId: 'clone_wars', factionId: 'galactic_republic' }, () => .5);
const withJob = (id: string) => ({ ...base, currentJobId: id, age: 35, actionsRemaining: 10, pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null, forceSensitive:true, promotionMerit:0 });

test('every registry job across 15 eras receives distinct exact-job activities, playable tier slate, and real mechanic IDs', () => {
  const ids = new Set<string>(), specialties = new Set<string>();
  const authoredTypes = new Set(Object.values(BASE_CATALOG.minigames.jobArchetypes).flat().map(m => m.type));
  let count=0, minigames=0, tierOne=0;
  for (const era of BASE_CATALOG.eras) {
    const c = buildCatalogForEra(era.id);
    for (const job of c.jobs) {
      const state = {...withJob(job.id), eraId: era.id, factionId: job.faction, age: Math.max(getJobMinimumAge(job), 4), forceSensitive: Boolean(job.requirements.force?.requiredSensitive || job.requirements.force_sensitivity)};
      const mg = getMinigamesForJob(job,c);
      const ops = getAvailableJobOperations(state,c);
      assert.equal(ops.length,3,job.id);
      assert.equal(mg.length, job.rankTier <= 2 ? 3 : job.rankTier <= 5 ? 4 : job.rankTier <= 9 ? 5 : job.rankTier <= 13 ? 6 : 7,job.id);
      assert.equal(new Set(mg.map(g=>g.type)).size,mg.length,job.id);
      specialties.add(getMeritSpecialty(job,getJobArchetype(job)));
      for (const op of ops) {
        assert.ok(op.id.startsWith(job.id+'__op_'),op.id);
        assert.ok(!ids.has(op.id),op.id); ids.add(op.id);
        assert.ok(op.meritReward > 0 && op.subtitle.length > 10,op.id);
      }
      for (const game of mg) {
        assert.ok(authoredTypes.has(game.type),game.id);
        assert.ok(!ids.has(game.id),game.id); ids.add(game.id);
        assert.equal(game.jobId,job.id); assert.ok(game.title.includes(job.title));
        assert.ok(game.subtitle.includes(job.title));
      }
      if (job.rankTier===1) {
        tierOne++;
        assert.equal(mg.filter(g=>checkJobMinigameEligibility(state,g,c).eligible).length,3,job.id);
      }
      minigames+=mg.length; count++;
    }
  }
  assert.equal(count,TOTAL_PLAYABLE_JOBS); assert.ok(specialties.size>=20);
  console.log(`Audited ${count} jobs, ${tierOne} Tier 1 jobs, ${specialties.size} specialties, ${minigames} duty games and ${count*3} field operations.`);
});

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
