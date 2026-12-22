import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, migrateCharacterState } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  commitRivalShowdownResult,
  deriveYearlyDispatches,
  resolveYearlyDispatch,
  updateLivingTestament,
} from './livingDrama';

const catalog = buildCatalogForEra('clone_wars');

function makeAdultCharacter() {
  const base = createCharacter(
    catalog,
    {
      name: 'Lyra Solis',
      speciesId: 'human',
      homeworld: 'Corellia',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 28,
      startingYear: -22,
    },
    () => 0.5,
  );
  return {
    ...base,
    credits: 2500,
    relationships: [
      ...base.relationships,
      {
        id: 'child_1',
        name: 'Tarin Solis',
        role: 'Child' as const,
        age: 9,
        species: 'Human',
        alive: true,
        affinity: 68,
      },
    ],
  };
}

test('deriveYearlyDispatches generates rival, family, and heir dispatches and resolves them once per year', () => {
  const life = makeAdultCharacter();
  const dispatches = deriveYearlyDispatches(life);
  assert.ok(dispatches.some((d) => d.kind === 'rival'));
  assert.ok(dispatches.some((d) => d.kind === 'family'));
  assert.ok(dispatches.some((d) => d.kind === 'heir'));

  const heirDispatch = dispatches.find((d) => d.kind === 'heir')!;
  const res = resolveYearlyDispatch(life, heirDispatch.id, 'secondary');
  assert.equal(res.success, true);
  assert.equal(res.state.credits, life.credits - 500);
  assert.equal(res.state.sovereignHorizon?.testament?.trustReserveCredits, 500);

  // Repeat answer blocked in the same year
  const repeat = resolveYearlyDispatch(res.state, heirDispatch.id, 'primary');
  assert.equal(repeat.success, false);
});

test('commitRivalShowdownResult and updateLivingTestament persist cleanly through v6.7 -> v7.0 save migration', () => {
  const life = makeAdultCharacter();
  const rivalDispatch = deriveYearlyDispatches(life).find((d) => d.kind === 'rival')!;

  const afterDuel = commitRivalShowdownResult(life, {
    dispatchId: rivalDispatch.id,
    rivalId: rivalDispatch.rivalId ?? 'rival_0',
    rivalName: rivalDispatch.senderName,
    outcome: 'victory',
    countersLanded: 2,
    overdriveUsed: true,
  });

  assert.ok(afterDuel.state.credits > life.credits);
  assert.equal(afterDuel.state.sovereignHorizon?.showdownsWon, 1);

  const afterWill = updateLivingTestament(afterDuel.state, {
    designatedHeirId: 'child_1',
    motto: 'Hold the line across every star.',
    addReserveCredits: 400,
  });
  assert.equal(afterWill.success, true);
  assert.equal(afterWill.state.sovereignHorizon?.testament?.designatedHeirName, 'Tarin Solis');
  assert.equal(afterWill.state.sovereignHorizon?.testament?.trustReserveCredits, 400);

  // Save migration preserves all v7.0 Sovereign Horizon state and handles v6.7 saves without it
  const migratedV7 = migrateCharacterState(JSON.parse(JSON.stringify(afterWill.state)));
  assert.ok(migratedV7);
  assert.equal(migratedV7.sovereignHorizon?.showdownsWon, 1);
  assert.equal(migratedV7.sovereignHorizon?.testament?.motto, 'Hold the line across every star.');

  const legacyV67 = JSON.parse(JSON.stringify(life));
  delete legacyV67.sovereignHorizon;
  const migratedV67 = migrateCharacterState(legacyV67);
  assert.ok(migratedV67);
  assert.deepEqual(migratedV67.sovereignHorizon?.resolvedDispatchKeys, []);

  // Defeating a tracked active rival updates status to 'defeated' and syncs peakCredits
  const withTrackedRival = {
    ...life,
    credits: life.peakCredits,
    rivals: [
      {
        id: 'rival_tracked_1',
        name: 'Vex Ordo',
        title: 'Guild Tracker',
        species: 'Human',
        factionId: 'bounty_hunters_guild',
        kind: 'bounty_hunter' as const,
        threatLevel: 3,
        bountyAmount: 900,
        status: 'active' as const,
        spawnYear: life.currentYear - 1,
        lastEncounterYear: life.currentYear - 1,
        reason: 'Contract dispute',
      },
    ],
  };
  const trackedDispatch = deriveYearlyDispatches(withTrackedRival).find((d) => d.kind === 'rival')!;
  const defeated = commitRivalShowdownResult(withTrackedRival, {
    dispatchId: trackedDispatch.id,
    rivalId: 'rival_tracked_1',
    rivalName: 'Vex Ordo',
    outcome: 'victory',
    countersLanded: 1,
    overdriveUsed: false,
  });
  assert.equal(defeated.state.rivals?.[0].status, 'defeated');
  assert.equal(defeated.state.rivals?.[0].resolvedOutcome, 'defeated');
  assert.equal(defeated.state.peakCredits, defeated.state.credits);
});
