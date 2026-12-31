import assert from 'node:assert/strict';
import test from 'node:test';
import { createCharacter, applyForJob, migrateCharacterState, retireFromCareer, endRetirement, checkRetirementEligibility } from './engine';
import { recruitLivingCompanion, bondWithLivingCompanion, dismissLivingCompanion, resolveLivingCompanionQuest, tryConsumeBloodOathShield, getLivingCompanionBonuses } from './livingCompanions';
import { spinYearlyGambit } from './simulation/addictiveLoops';
import { getAvailableExpansionPacks, advanceExpansionPackStep } from './expansionPacks';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import type { CharacterState } from './types';

const catalog = buildCatalogForEra('clone_wars');
function fixture(): CharacterState {
  return createCharacter(catalog, {
    name: 'Audit Reconciliation', gender:'female', speciesId:'human', eraId:'clone_wars',
    factionId:'galactic_republic', startingAge:28, forceSensitive:false,
  }, makeSeededRng(782));
}
const reload = (state: CharacterState) => {
  const result = migrateCharacterState(JSON.parse(JSON.stringify(state)), false);
  assert.ok(result);
  return result;
};
test('companion departure and later rehire cannot unlock the same paid quest', () => {
  let s = { ...fixture(), credits: 30000 };
  const id = 'comp_r7_astromech';
  const hire = recruitLivingCompanion(s,id); assert.ok(hire.success); s = hire.state;
  const bond = bondWithLivingCompanion(s,id); assert.ok(bond.success); s = bond.state;
  const quest = resolveLivingCompanionQuest(s,id,1,'sell_coords'); assert.ok(quest.success);
  assert.equal(quest.state.credits, s.credits + 24000);
  const departed = dismissLivingCompanion(quest.state,id); assert.ok(departed.success);
  const sameYear = recruitLivingCompanion(reload(departed.state),id);
  assert.equal(sameYear.success,false); assert.equal(sameYear.state.credits,departed.state.credits);
  const next = reload({...departed.state, currentYear:departed.state.currentYear+1, age:departed.state.age+1});
  const rehire = recruitLivingCompanion(next,id); assert.ok(rehire.success,rehire.message);
  assert.equal(rehire.state.credits,next.credits-4500);
  assert.equal(rehire.state.stats.morale,next.stats.morale);
  assert.equal(resolveLivingCompanionQuest(rehire.state,id,1,'sell_coords').success,false);
  assert.equal(rehire.state.livingCompanions?.roster[0].stageOneCompleted,true);
  // Legacy dismissal with no new departed record can recover a real quest receipt.
  const legacy = reload({...next, livingCompanions:{roster:[], featuredCompanionId:null,lastBanterLine:null}});
  const recovered = recruitLivingCompanion(legacy,id);
  assert.ok(recovered.success,recovered.message);
  assert.equal(recovered.state.livingCompanions?.roster[0].stageOneCompleted,true);
  assert.equal(resolveLivingCompanionQuest(recovered.state,id,1,'sell_coords').success,false);
  // An older save may already have rehired the same companion before updating.
  const legacyActive = reload({...quest.state,livingCompanions:{
    roster:[{...quest.state.livingCompanions!.roster[0],stageOneCompleted:false,loyalty:50}],
    featuredCompanionId:id,lastBanterLine:null,
  }});
  const repeated = resolveLivingCompanionQuest(legacyActive,id,1,'sell_coords');
  assert.equal(repeated.success,false);
  assert.equal(repeated.state.credits,legacyActive.credits);
});
test('consumed companion shield cannot refresh on rehire or save reload', () => {
  const id = 'comp_r7_astromech';
  let s = { ...fixture(), credits:30000, stats:{...fixture().stats,charisma:90} };
  s = recruitLivingCompanion(s,id).state;
  s = bondWithLivingCompanion(s,id).state;
  const first = resolveLivingCompanionQuest(s,id,1,'decrypt_together');
  assert.ok(first.success); s = first.state;
  // Actual next-year briefing, not injected loyalty or quest completion.
  s = {...s,currentYear:s.currentYear+1,age:s.age+1};
  const secondBond = bondWithLivingCompanion(s,id); assert.ok(secondBond.success); s=secondBond.state;
  const oath = resolveLivingCompanionQuest(s,id,2,'trust_spark'); assert.ok(oath.success);
  assert.ok(getLivingCompanionBonuses(oath.state).hasBloodOathShield);
  const saved = tryConsumeBloodOathShield({...oath.state,alive:false,stats:{...oath.state.stats,health:0}});
  assert.ok(saved.alive); assert.equal(getLivingCompanionBonuses(saved).hasBloodOathShield,false);
  const departed = dismissLivingCompanion(saved,id); assert.ok(departed.success);
  const again = recruitLivingCompanion(reload(departed.state),id); assert.ok(again.success);
  assert.equal(getLivingCompanionBonuses(again.state).hasBloodOathShield,false);
  assert.equal(resolveLivingCompanionQuest(again.state,id,2,'trust_spark').success,false);
});
test('signed balance is preserved by a dry spin and every eligible free zero-credit expansion choice', () => {
  const s = {...fixture(), credits:-239, actionsRemaining:8};
  const spin = spinYearlyGambit(s,()=>0);
  assert.ok(spin.success); assert.equal(spin.creditsDelta,0); assert.equal(spin.state.credits,-239);
  let exercised = 0;
  for (const card of getAvailableExpansionPacks(s,catalog)) {
    for (const choice of card.step.choices) {
      if ((choice.costCredits??0)!==0 || (choice.effects.credits??0)!==0) continue;
      const result = advanceExpansionPackStep(s,card.pack.id,choice.id,catalog);
      if (!result.success) continue;
      assert.equal(result.state.credits,-239);
      assert.equal(result.state.actionsRemaining,s.actionsRemaining-1);
      exercised++;
    }
  }
  assert.ok(exercised>0);
});
test('retirement commendation remains paid across save/reload, resumed employment and legacy retirement', () => {
  const base = fixture();
  const ready = {...base, age:60, credits:2000, stats:{...base.stats,intellect:90,charisma:90}};
  const job = applyForJob(ready,'cw_rep_senate_aide',catalog);
  assert.ok(job.success,job.message);
  const first = retireFromCareer(job.state,catalog); assert.ok(first.success,first.message);
  assert.ok(first.retirementBonus>0);
  for (const retired of [reload(first.state),reload({...first.state,retirementAward:undefined})]) {
    const resumed = reload(endRetirement(retired));
    assert.equal(checkRetirementEligibility(resumed,catalog).estimatedBonus,0);
    const repeat = retireFromCareer(resumed,catalog); assert.ok(repeat.success,repeat.message);
    assert.equal(repeat.retirementBonus,0);
    assert.equal(repeat.state.credits,resumed.credits);
    assert.equal(repeat.state.stats.morale,resumed.stats.morale);
    assert.equal(repeat.annualPension,first.annualPension);
  }
});
