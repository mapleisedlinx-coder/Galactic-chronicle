import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { study } from './fieldNotes';
import {
  STARTING_AGE_PRESETS,
  fastForwardToYouthMilestone,
  getApprenticeshipShowcase,
} from './youthFastTrack';
import type { GameCatalog } from './types';

function loadFullCatalog(): GameCatalog {
  return {
    ...BASE_CATALOG,
    planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
    jobs: JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')),
  };
}

test('STARTING_AGE_PRESETS exposes Birth (0), Apprentice (12), and Young Adult (18)', () => {
  assert.deepEqual(
    STARTING_AGE_PRESETS.map((p) => p.age),
    [0, 12, 18]
  );
});

test('fastForwardToYouthMilestone advances cleanly and pauses safely on pending events or reaches target age', () => {
  const catalog = loadFullCatalog();
  const child = createCharacter(
    catalog,
    {
      name: 'Kaelen Test',
      gender: 'male',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      startingAge: 8,
      forceSensitive: false,
      sandboxRules: { frequency: 0 },
    },
    () => 0.5
  );

  const res = fastForwardToYouthMilestone(child, catalog, 12, () => 0.5);
  assert.ok(res.yearsAdvanced >= 1);
  assert.ok(res.state.age <= 12);
  if (!res.state.pendingEventId && !res.state.pendingTransitionId) {
    assert.equal(res.state.age, 12);
    assert.equal(res.reachedTarget, true);
  }
  assert.ok(res.stoppedReason.length > 0);
});

test('getApprenticeshipShowcase surfaces Ages 12-15 options and tracks enrollment through Age 16 reference', () => {
  const catalog = loadFullCatalog();
  const teen = createCharacter(
    catalog,
    {
      name: 'Talia Voss',
      gender: 'female',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'galactic_republic',
      originId: 'outer_rim_scrapper',
      startingAge: 13,
      forceSensitive: true,
    },
    () => 0.5
  );

  const openShowcase = getApprenticeshipShowcase(teen, catalog);
  assert.equal(openShowcase.phase, 'open');
  assert.ok(openShowcase.options.length >= 3);
  assert.ok(openShowcase.options.some((o) => o.isEnclave));

  const enrolled = study(teen, catalog, openShowcase.options[0].id);
  const afterEnroll = getApprenticeshipShowcase(enrolled, catalog);
  assert.equal(afterEnroll.phase, 'enrolled');
  assert.equal(afterEnroll.activeSchoolTitle, openShowcase.options[0].title);
  assert.ok(afterEnroll.activeMentor);
  assert.ok(afterEnroll.activeRival);

  const atSixteen = { ...enrolled, age: 16 };
  const readyShowcase = getApprenticeshipShowcase(atSixteen, catalog);
  assert.equal(readyShowcase.phase, 'ready_to_redeem');
});

test('fastForwardToYouthMilestone respects prison and pending career milestone interrupts', () => {
  const catalog = loadFullCatalog();
  const child = createCharacter(
    catalog,
    {
      name: 'Vex Pause',
      gender: 'male',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      startingAge: 10,
      forceSensitive: false,
      sandboxRules: { frequency: 0 },
    },
    () => 0.5
  );

  const blockedByMilestone = fastForwardToYouthMilestone(
    { ...child, pendingCareerMilestoneId: 'ms_test' },
    catalog,
    12,
    () => 0.5
  );
  assert.equal(blockedByMilestone.yearsAdvanced, 0);
  assert.equal(blockedByMilestone.reachedTarget, false);

  const blockedAtTargetInPrison = fastForwardToYouthMilestone(
    {
      ...child,
      age: 16,
      prison: {
        facilityName: 'Republic Detention Block',
        rulingFactionId: 'galactic_republic',
        yearsRemaining: 2,
        totalSentence: 2,
        securityLevel: 2,
        crimeReason: 'Trespass',
        escapeAttempts: 0,
      },
    },
    catalog,
    16,
    () => 0.5
  );
  assert.equal(blockedAtTargetInPrison.yearsAdvanced, 0);
  assert.equal(blockedAtTargetInPrison.reachedTarget, false);
});
