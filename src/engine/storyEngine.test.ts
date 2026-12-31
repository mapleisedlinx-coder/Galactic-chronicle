import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import {
  BATTLE_SCARS_CATALOG,
  QBN_STORYLETS,
  ageUpYear,
  awardBattleScarOrMark,
  clearHallOfLegendsForTests,
  continueAsChild,
  createCharacter,
  ensureStoryEngineState,
  getStoryEngineStatBonuses,
  loadHallOfLegends,
  queueDelayedRipple,
  recordCharacterToHallOfLegends,
  recordLivingMemory,
  resolveEventChoice,
  tickStoryEngineYear,
  toggleHallOfLegendsCameo,
  tryGenerateEmergentStorylet,
} from './engine';
import type { CharacterState } from './types';
import { persistSuccessionState, saveCharacterToSlot } from './saveSlots';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeAdultCharacter(): CharacterState {
  const rng = makeSeededRng(101);
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kaelen Vey',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: true,
    },
    rng
  );
  return {
    ...base,
    age: 22,
    credits: 12000,
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    relationships: [
      {
        id: 'rel_ally_1',
        name: 'Talia Ordo',
        role: 'Friend',
        species: 'Human',
        affinity: 68,
        alive: true,
      },
      ...base.relationships,
    ],
  };
}

test('Catalog integrity: Battle Scars and QBN Storylets load from JSON', () => {
  assert.ok(BATTLE_SCARS_CATALOG.length >= 8);
  assert.ok(QBN_STORYLETS.length >= 10);
});

test('Battle Scars award stat bonuses and record permanent scar memories', () => {
  const char = makeAdultCharacter();
  const scarred = awardBattleScarOrMark(
    char,
    'scar_kyber_burn',
    'Survived a duel on Christophsis',
    'Christophsis'
  );
  assert.equal(scarred.storyEngine?.scars.length, 1);
  assert.equal(scarred.storyEngine?.scars[0]?.scarId, 'scar_kyber_burn');
  assert.ok(scarred.storyEngine?.memories.some((m) => m.kind === 'scar'));

  const bonuses = getStoryEngineStatBonuses(scarred);
  assert.ok((bonuses.combat ?? 0) > 0);
});

test('Legacy save migration converts legacy secret memories cleanly', () => {
  const char = makeAdultCharacter();
  const legacyChar = {
    ...char,
    storyEngine: {
      ...ensureStoryEngineState(char),
      memories: [
        {
          id: 'mem_legacy_secret',
          kind: 'secret' as unknown as 'triumph',
          title: 'Cipher Whisper',
          summary: 'Old legacy secret entry.',
          year: -20,
          age: 20,
          planetId: 'coruscant',
          planetName: 'Coruscant',
          emotionalWeight: 7,
          callbackUsedCount: 0,
        },
      ],
    },
  };
  const migrated = ensureStoryEngineState(legacyChar);
  assert.equal(migrated.memories[0]?.kind, 'triumph');
});

test('Living Memory Callbacks, QBN Storylets & Cross-Run Hall of Legends', () => {
  clearHallOfLegendsForTests();

  // Archive a past Legend into the cross-run Hall of Legends
  const pastHero = makeAdultCharacter();
  const archived = recordCharacterToHallOfLegends(
    { ...pastHero, name: 'Revana Solari', id: 'char_legend_1' },
    BASE_CATALOG,
    4200
  );
  assert.equal(archived.name, 'Revana Solari');
  assert.equal(loadHallOfLegends().length, 1);

  // Toggle cameos off and back on
  toggleHallOfLegendsCameo(archived.id);
  assert.equal(loadHallOfLegends()[0]?.cameosEnabled, false);
  toggleHallOfLegendsCameo(archived.id);
  assert.equal(loadHallOfLegends()[0]?.cameosEnabled, true);

  // Current character records a betrayal memory and generates an emergent QBN Storylet
  let current = makeAdultCharacter();
  current = { ...current, id: 'char_current_2', name: 'Daxen Korr' };
  current = recordLivingMemory(current, {
    kind: 'betrayal',
    title: 'Ambush in the Lower Docks',
    summary: 'Talia Ordo vanished with the transponder codes on Coruscant.',
    npcName: 'Talia Ordo',
    planetId: current.currentPlanetId,
    planetName: 'Coruscant',
    emotionalWeight: 9,
  });

  const gen = tryGenerateEmergentStorylet(current, BASE_CATALOG, makeSeededRng(13), true);
  assert.ok(gen.event, 'Expected an emergent QBN storylet to be generated');
  assert.ok(gen.event.narrativeMeta, 'Emergent storylet should include narrativeMeta');
  assert.ok(!gen.event.prompt.includes('{'), 'All narrative template slots should be filled');
  assert.ok(gen.event.choices.length >= 2);

  // Resolving an emergent QBN storylet choice applies post-choice narrativeMeta hooks
  const resolved = resolveEventChoice(
    { ...gen.state, pendingEventId: gen.event.id, pendingProceduralEvent: gen.event },
    gen.event.choices[0]!.id,
    BASE_CATALOG,
    makeSeededRng(19)
  );
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.pendingEventId, null);

  clearHallOfLegendsForTests();
});

test('Delayed Ripple Queue fires scheduled consequences after N years', () => {
  const char = makeAdultCharacter();

  let rippled = queueDelayedRipple(char, {
    originTitle: 'Smuggler Truce',
    title: 'The Debt Comes Due',
    narrative: 'Your favor from two years ago returns with an unexpected crate of credits.',
    delayYears: 2,
    creditsDelta: 2200,
  });
  assert.equal(rippled.storyEngine?.pendingRipples.length, 1);

  const creditsBeforeRipple = rippled.credits;
  rippled = { ...rippled, currentYear: rippled.currentYear + 2 };
  const ticked = tickStoryEngineYear(rippled, BASE_CATALOG, makeSeededRng(29));
  assert.equal(ticked.state.storyEngine?.pendingRipples.length, 0);
  assert.ok(ticked.state.credits >= creditsBeforeRipple + 2200);
});

test('End-to-End Integration: ageUpYear & continueAsChild preserve Archive & archive Legends', () => {
  clearHallOfLegendsForTests();
  const rng = makeSeededRng(55);
  let parent = makeAdultCharacter();
  parent = {
    ...parent,
    age: 34,
    relationships: [
      {
        id: 'child_heir_1',
        name: 'Lyra Vey',
        role: 'Child',
        species: 'Human',
        affinity: 85,
        age: 10,
        alive: true,
        forceSensitive: true,
      },
      ...parent.relationships,
    ],
  };

  // Age up 1 year through main engine loop
  const aged = ageUpYear(parent, BASE_CATALOG, rng);
  assert.equal(aged.age, 35);
  assert.ok(aged.storyEngine);

  // Preparing a handoff inherits the Parent Bond memory, but never archives an uncommitted parent.
  const heirRes = continueAsChild(aged, 'child_heir_1', BASE_CATALOG, rng);
  assert.equal(heirRes.success, true);
  assert.ok(
    heirRes.state.storyEngine?.memories.some((m) => m.title.includes(aged.name)),
    'Heir should begin with a generational bond memory referencing the parent'
  );
  assert.ok(
    !loadHallOfLegends().some((l) => l.name === aged.name),
    'Preparing a handoff must not archive an uncommitted parent'
  );
  const g = globalThis as unknown as { window?: unknown };
  const previous = g.window;
  const store = new Map<string, string>();
  g.window = { localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  }};
  try {
    saveCharacterToSlot(aged, 'slot_1');
    assert.ok(persistSuccessionState(aged, heirRes.state, 'slot_1'));
    recordCharacterToHallOfLegends(aged, BASE_CATALOG, 4200);
    assert.ok(loadHallOfLegends().some(l => l.name === aged.name),
      'Committed handoff archives the parent in cross-run Hall of Legends');
  } finally {
    clearHallOfLegendsForTests();
    if (previous === undefined) delete g.window;
    else g.window = previous;
  }
});
