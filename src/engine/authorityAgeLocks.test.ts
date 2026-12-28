import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import { createCharacter, hydrateCatalogForEra } from './engine';
import { getAvailableMilitaryDeployments } from './military/deployments';
import { createMilitaryBattleSession } from './militaryCombat';
import { applyMilitaryBattleOutcome } from './military/outcome';
import { getTierAuthorityProfile } from './governance/authority';
import { getGalacticDirectivesForCharacter, repealGalacticDecree } from './governance/directives';
import { executeGalacticDirective } from './governance/executeDirective';
import { getFactionDiplomacyOptions, executeFactionDiplomacy } from './governance/diplomacy';
import { getMythicSovereignActions, executeMythicSovereignAction } from './governance/sovereignActions';
import { getDynasticSuccessionLaws, enactDynasticSuccessionLaw } from './governance/succession';
import { getEffectiveCommandTier, recruitSubordinate, assignSubordinateTask, issueSubordinateOrder, toggleCommandPolicy, instigateGalacticConflict } from './commandHierarchy';
import { getYearlySovereignAgenda } from './sovereign/agenda';
import type { CharacterState, GameCatalog } from './types';

async function fixture(): Promise<{state:CharacterState;catalog:GameCatalog}> {
  const catalog=await hydrateCatalogForEra(BASE_CATALOG,'clone_wars',{fetcher:createLocalFileFetcher()});
  const state=createCharacter(catalog,{name:'Age Lock Test',speciesId:'human',eraId:'clone_wars',factionId:'galactic_republic',startingAge:28},()=>.42);
  const job=catalog.jobs.find(j=>j.id==='cw_rep_naval_captain')!;
  assert.ok(job);
  return {catalog,state:{...state,currentJobId:job.id,highestRankTier:job.rankTier,credits:100000,actionsRemaining:5}};
}

test('military practice session is pure, but active battle rewards and deployment listing enforce Age 16+',async()=>{
  const {state,catalog}=await fixture();
  const dep=getAvailableMilitaryDeployments(state,catalog,'space')[0];
  assert.ok(dep);
  const child={...state,age:2};
  const teen={...state,age:15};
  for (const locked of [child,teen]) {
    assert.deepEqual(getAvailableMilitaryDeployments(locked,catalog,'space'),[]);
    assert.deepEqual(getAvailableMilitaryDeployments(locked,catalog,'ground'),[]);
    const session=createMilitaryBattleSession(locked,dep,catalog,()=>.42);
    const commit=applyMilitaryBattleOutcome(locked,{...session,outcome:'victory'},catalog,()=>.42);
    assert.equal(commit.state,locked);
    assert.equal(commit.summary.creditsDelta,0);
    assert.equal(commit.summary.meritDelta,0);
    assert.match(commit.summary.headline,/Age 16\+/);
  }
  assert.ok(getAvailableMilitaryDeployments({...state,age:16},catalog,'space').length>0);
  const adultSession=createMilitaryBattleSession(state,dep,catalog,()=>.42);
  const adult=applyMilitaryBattleOutcome(state,{...adultSession,outcome:'victory'},catalog,()=>.42);
  assert.notEqual(adult.state,state);
  assert.ok(adult.summary.creditsDelta>0);
});

test('invalid young adult career authority, sovereign actions and direct dispatch locks',async()=>{
  const {state,catalog}=await fixture();
  const child={...state,age:2};
  assert.equal(getTierAuthorityProfile(child,catalog).rankTier,0);
  assert.ok(getGalacticDirectivesForCharacter(child,catalog).every(d=>!d.unlocked&&/Age/.test(d.lockReason??'')));
  assert.equal(executeGalacticDirective(child,'field_operation',catalog).state,child);
  assert.equal(executeGalacticDirective(child,'supreme_decree',catalog).state,child);
  assert.equal(executeFactionDiplomacy(child,'cis_separatists','declare_war',catalog).state,child);
  assert.ok(getFactionDiplomacyOptions(child,'cis_separatists',catalog).every(d=>!d.unlocked));
  assert.ok(getMythicSovereignActions(child,catalog).every(d=>!d.unlocked));
  assert.equal(executeMythicSovereignAction(child,'multi_system_concord',catalog).state,child);
  assert.ok(getDynasticSuccessionLaws(child,catalog).every(d=>!d.unlocked));
  assert.equal(enactDynasticSuccessionLaw(child,'hereditary_primogeniture',catalog).state,child);
  assert.equal(repealGalacticDecree(child,'test',catalog).state,child);
  assert.equal(getYearlySovereignAgenda(child,catalog).unlocked,false);
  assert.equal(getEffectiveCommandTier(child,catalog).canDelegate,false);
  assert.equal(recruitSubordinate(child,catalog).state,child);
  assert.equal(assignSubordinateTask(child,'test','duty_merit').state,child);
  assert.equal(issueSubordinateOrder(child,'test','dismiss_subordinate',catalog).state,child);
  assert.equal(toggleCommandPolicy(child,'test' as Parameters<typeof toggleCommandPolicy>[1],catalog).state,child);
  assert.equal(instigateGalacticConflict(child,'test' as Parameters<typeof instigateGalacticConflict>[1],child.currentPlanetId ?? '',catalog).state,child);
  const nearAdult={...state,age:17};
  for(const d of getGalacticDirectivesForCharacter(nearAdult,catalog)) {
    if (!['field_operation','special_assignment'].includes(d.id)) assert.equal(d.unlocked,false);
  }
  assert.ok(getGalacticDirectivesForCharacter(state,catalog).find(d=>d.id==='field_operation')?.unlocked);
});
