import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  performActivity,
  performLifeActivity,
  treatWoundsMedbay,
  MEDBAY_PATCH_COST,
  migrateCharacterState,
  evaluateStatCheck,
} from './engine';
import { applyMedicalTreatment, createInjuryForCharacter } from './everydayLife';
import { computeNextTurnDirective } from './navigation';
import { computeCombatReadinessSummary } from './tacticalFeedback';
import { executeAnnualRoutine } from './annualRoutine';
import { performMilitaryLifeAction } from './livingGalaxyOverhaul';
import { performShipRoomAction } from './shipInteriorEngine';
import type { CharacterState, GameCatalog } from './types';

const catalog: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
  activities: JSON.parse(readFileSync('public/data/activities.json', 'utf8')),
};
function injured(health = 62): CharacterState {
  const s = createCharacter(
    catalog,
    {
      name: 'Zai',
      eraId: 'old_republic',
      startingAge: 23,
      homeworld: 'Coruscant',
      speciesId: 'human',
      forceSensitive: false,
    },
    () => 0.5,
  );
  const activeInjury = createInjuryForCharacter(s, () => 0.5);
  return {
    ...s,
    activeInjury,
    credits: 5000,
    actionsRemaining: 3,
    stats: { ...s.stats, health, combat: 50 },
    chronicle: [
      {
        id: 'warn',
        type: 'warning',
        year: s.currentYear,
        age: s.age,
        title: 'Medical Alert: ' + activeInjury.name,
        body: activeInjury.description,
      },
      ...s.chronicle,
    ],
  };
}
const reload = (s: CharacterState) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const tank = (s: CharacterState, roll = 0.8) =>
  performActivity(s, 'act_medbay_bacta', catalog, () => roll);
function healed(s: CharacterState) {
  assert.equal(s.activeInjury, null);
  assert.equal(computeCombatReadinessSummary(s, catalog).injuryName, null);
  assert.notEqual(computeNextTurnDirective(s, catalog).id, 'medical_alert');
  assert.equal(reload(s).activeInjury, null);
}
test('tank clears the active injury and penalties, including after a save and reload', () => {
  const s = injured();
  assert.equal(computeNextTurnDirective(s, catalog).id, 'medical_alert');
  const check = (c: CharacterState) =>
    evaluateStatCheck(c, { stat: 'combat', threshold: 50 }, catalog).current;
  const r = tank(s);
  assert.ok(r.success, r.message);
  healed(r.state);
  assert.ok(r.message.includes(s.activeInjury!.name));
  assert.equal(r.state.credits, 4100);
  assert.equal(r.state.stats.health, 92);
  assert.equal(check(r.state), check({ ...s, activeInjury: null }));
  assert.ok(s.activeInjury);
  assert.equal(tank(r.state).success, false);
});
test('a mild reaction reduces HP gain but still resolves the injury', () => {
  const r = tank(injured(8), 0);
  assert.equal(r.outcome, 'risk');
  assert.equal(r.state.stats.health, 20);
  assert.equal(r.state.activeInjury, null);
  assert.equal(computeNextTurnDirective(r.state, catalog).title, 'Health Critically Low');
});
test('the emergency patch works on a full-health injured character and costs exactly one action', () => {
  const s = injured(100);
  assert.ok(computeCombatReadinessSummary(s, catalog).canAffordMedbay);
  const r = treatWoundsMedbay(s, catalog);
  assert.ok(r.success, r.message);
  healed(r.state);
  assert.equal(r.state.stats.health, 100);
  assert.equal(r.state.credits, s.credits - MEDBAY_PATCH_COST);
  assert.equal(r.state.actionsRemaining, 2);
  assert.equal(treatWoundsMedbay(r.state, catalog).success, false);
});
test('autopilot can resolve a high-health injury and will not pay again', () => {
  const s = injured(96);
  const config = {
    autoMedbay: true,
    autoWorkShift: false,
    autoFamilyCheckIn: false,
    autoTrainBudget: 0,
  };
  const r = executeAnnualRoutine(s, catalog, config);
  healed(r.state);
  assert.ok(r.stepsExecuted.includes('Medbay Triage'));
  assert.ok(!executeAnnualRoutine(r.state, catalog, config).stepsExecuted.includes('Medbay Triage'));
});
test('other explicit bacta sessions clear an injury without changing unrelated daily actions', () => {
  const s = injured();
  healed(performLifeActivity(s, 'bacta_treatment', catalog).state);
  healed(applyMedicalTreatment(s, 'bacta_therapy').state);
  healed(performShipRoomAction(s, 'medbay').state);
  healed(performMilitaryLifeAction(s, 'combat_therapy').state);
  assert.deepEqual(performShipRoomAction(s, 'quarters').state.activeInjury, s.activeInjury);
  assert.deepEqual(
    performActivity(s, 'act_holonet_study', catalog, () => 0.9).state.activeInjury,
    s.activeInjury,
  );
});
test('blocked treatments leave the injury intact and no-action turns do not advertise a patch', () => {
  const s = { ...injured(), credits: 0 };
  assert.equal(tank(s).state, s);
  assert.equal(performLifeActivity(s, 'bacta_treatment', catalog).state, s);
  const tired = { ...injured(), actionsRemaining: 0 };
  assert.equal(treatWoundsMedbay(tired, catalog).state, tired);
  assert.notEqual(computeNextTurnDirective(tired, catalog).actionKind, 'medbay');
});
test('legacy saves recover only if treatment followed the wound, even within a single year', () => {
  const s = injured();
  const oldTank = {
    ...s.chronicle[0],
    id: 'gact_1',
    title: 'Med-Bay / Bacta Tank — Coruscant',
    type: 'life' as const,
  };
  const repaired = reload({ ...s, chronicle: [oldTank, ...s.chronicle] });
  healed(repaired);
  assert.equal(repaired.credits, s.credits);
  assert.equal(repaired.actionsRemaining, s.actionsRemaining);
  assert.deepEqual(repaired.stats, s.stats);
  assert.ok(reload({ ...s, chronicle: [...s.chronicle, oldTank] }).activeInjury);
  const later = {
    ...s.chronicle[0],
    title: 'Field report',
    body: 'Sustained ' + s.activeInjury!.name + ' — seek Bacta therapy.',
  };
  assert.ok(reload({ ...s, chronicle: [later, oldTank, ...s.chronicle] }).activeInjury);
  assert.ok(reload({ ...s, chronicle: [] }).activeInjury);
  assert.ok(reload({ ...s, chronicle: [oldTank] }).activeInjury);
  assert.ok(reload({ ...s, chronicle: [{ ...oldTank, year: s.currentYear - 1 }] }).activeInjury);
  const nextYear = s.currentYear + 1;
  healed(reload({ ...s, currentYear: nextYear, chronicle: [{ ...oldTank, year: nextYear }] }));
});
