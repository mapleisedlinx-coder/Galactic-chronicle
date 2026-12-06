import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import {
  STORYTELLER_DIRECTORS,
  PERSONALITY_TRAITS,
  COPING_MECHANISMS,
  BATTLE_SCARS_CATALOG,
  QBN_STORYLETS,
  actOnCountdownClock,
  addSecretAndHook,
  ageUpYear,
  awardBattleScarOrMark,
  clearHallOfLegendsForTests,
  continueAsChild,
  createCharacter,
  ensureStoryEngineState,
  evaluateChoiceStressPreview,
  executeCopingMechanism,
  executeSecretOrHookAction,
  getStoryEngineStatBonuses,
  getTurnAdvisorHint,
  grantPersonalityTrait,
  interveneInNpcScheme,
  investigateNpcSecret,
  loadHallOfLegends,
  queueDelayedRipple,
  recordCharacterToHallOfLegends,
  recordLivingMemory,
  resolveEventChoice,
  setStorytellerDirector,
  spawnAutonomousNpcScheme,
  spawnCountdownClock,
  tickStoryEngineYear,
  toggleHallOfLegendsCameo,
  tryGenerateEmergentStorylet,
} from './engine';
import type { CharacterState, EventData, StorytellerDirectorId } from './types';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeAdultCharacter(
  storytellerId: StorytellerDirectorId = 'archivist_classic'
): CharacterState {
  const rng = makeSeededRng(101);
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kaelen Vey',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: true,
      storytellerId,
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

test('Catalog integrity: all 5 story-generator pillars are populated from JSON', () => {
  assert.equal(STORYTELLER_DIRECTORS.length, 3);
  assert.ok(PERSONALITY_TRAITS.length >= 10);
  assert.ok(COPING_MECHANISMS.length >= 6);
  assert.ok(BATTLE_SCARS_CATALOG.length >= 8);
  assert.ok(QBN_STORYLETS.length >= 14);
});

test('Pillar 1: Storyteller AI Director creation, mid-run switching, tension pacing & Battle Scars', () => {
  const char = makeAdultCharacter('outer_rim_chaos');
  const se = ensureStoryEngineState(char);
  assert.equal(se.directorId, 'outer_rim_chaos');
  assert.ok(se.dramaticTension >= 30);

  // Mid-run switch to Classic Arc
  const switched = setStorytellerDirector(char, 'archivist_classic');
  assert.equal(switched.state.storyEngine?.directorId, 'archivist_classic');
  assert.match(switched.message, /Holocron Archivist/i);

  // Award a permanent Battle Scar and verify stat bonuses + living memory creation
  const scarred = awardBattleScarOrMark(
    switched.state,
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

test('Pillar 2: CK3 Personality Traits, opposing trait replacement, Stress preview, Coping & Secrets/Hooks', () => {
  let char = makeAdultCharacter('archivist_classic');
  // Start with a clean single-trait setup to verify opposing replacement & stress preview cleanly
  char = {
    ...char,
    storyEngine: {
      ...ensureStoryEngineState(char),
      traits: ['honorable'],
    },
  };

  // Grant Ruthless -> verifies it replaces opposing Honorable trait
  char = grantPersonalityTrait(char, 'ruthless');
  assert.ok(char.storyEngine?.traits.includes('ruthless'));
  assert.ok(!char.storyEngine?.traits.includes('honorable'));

  // Evaluate Stress Preview: Ruthless honors ruthless/blackmail, clashes with mercy
  const sampleEvent: EventData = {
    id: 'test_stress_ev',
    title: 'Captured Informant',
    prompt: 'A syndicate courier begs for mercy.',
    category: 'underworld',
    eras: ['clone_wars'],
    weight: 10,
    choices: [
      { id: 'mercy', label: 'Spare the courier and show mercy', outcomeText: 'Spared.' },
      { id: 'extort', label: 'Extort and blackmail the courier ruthlessly', outcomeText: 'Extorted.' },
    ],
  };

  const mercyPreview = evaluateChoiceStressPreview(char, sampleEvent, sampleEvent.choices[0]!);
  const extortPreview = evaluateChoiceStressPreview(char, sampleEvent, sampleEvent.choices[1]!);
  assert.ok(mercyPreview.stressDelta > 0, 'Mercy should add stress to a Ruthless character');
  assert.ok(extortPreview.stressDelta < 0, 'Ruthless choice should relieve stress');

  // Raise stress and execute a Coping Mechanism
  char = {
    ...char,
    storyEngine: {
      ...ensureStoryEngineState(char),
      stress: 72,
    },
  };
  const coped = executeCopingMechanism(char, 'meditation_retreat');
  assert.equal(coped.success, true);
  assert.ok((coped.state.storyEngine?.stress ?? 100) < 72);
  assert.equal(coped.state.storyEngine?.lastCopingYear, char.currentYear);

  // Investigate NPC Secret & use Blackmail / Expose on HoloNet
  const inv = investigateNpcSecret(coped.state, BASE_CATALOG, makeSeededRng(7));
  assert.equal(inv.success, true);
  assert.ok((inv.state.storyEngine?.secrets.length ?? 0) >= 1);
  assert.ok((inv.state.storyEngine?.hooks.length ?? 0) >= 1);

  const secretId = inv.state.storyEngine!.secrets[0]!.id;
  const creditsBefore = inv.state.credits;
  const blackmailed = executeSecretOrHookAction(inv.state, secretId, 'blackmail', BASE_CATALOG);
  assert.equal(blackmailed.success, true);
  assert.ok(blackmailed.state.credits > creditsBefore);

  // Add another secret and expose it on HoloNet
  const added = addSecretAndHook(
    blackmailed.state,
    'Moff Tarkin',
    makeSeededRng(11),
    false
  );
  const newSecretId = added.secret.id;
  const exposed = executeSecretOrHookAction(added.state, newSecretId, 'expose_holonet', BASE_CATALOG);
  assert.equal(exposed.success, true);
  assert.equal(
    exposed.state.storyEngine?.secrets.find((s) => s.id === newSecretId)?.exposed,
    true
  );
});

test('Pillar 3: Wildermyth Living Memory Callbacks, QBN Storylets & Cross-Run Hall of Legends', () => {
  clearHallOfLegendsForTests();

  // Archive a past Legend into the cross-run Hall of Legends
  const pastHero = makeAdultCharacter('archivist_classic');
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
  let current = makeAdultCharacter('outer_rim_chaos');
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

  // Resolving an emergent QBN storylet choice applies post-choice stress & narrativeMeta hooks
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

test('Pillar 4: Citizen Sleeper Countdown Clocks (Defuse / Burn Hook / Complete) & Delayed Ripple Queue', () => {
  let char = makeAdultCharacter('archivist_classic');

  // Spawn a Threat Clock
  char = spawnCountdownClock(char, 'clock_syndicate_reprisal', 'Black Sun Enforcer');
  const threatClock = char.storyEngine?.clocks.find(
    (c) => c.templateId === 'clock_syndicate_reprisal'
  );
  assert.ok(threatClock);
  assert.equal(threatClock.kind, 'threat');

  // Bump threat clock near completion and check Turn Advisor Hint
  char = {
    ...char,
    storyEngine: {
      ...ensureStoryEngineState(char),
      clocks: ensureStoryEngineState(char).clocks.map((c) =>
        c.id === threatClock.id ? { ...c, segments: c.maxSegments - 1 } : c
      ),
    },
  };
  const advisor = getTurnAdvisorHint(char, BASE_CATALOG);
  assert.ok(advisor?.targetAction === 'story_engine' || advisor !== null);

  // Defuse Threat Clock with 1 action
  const defusedStep = actOnCountdownClock(char, threatClock.id);
  assert.equal(defusedStep.success, true);
  assert.equal(defusedStep.state.actionsRemaining, char.actionsRemaining - 1);

  // Spawn a second Threat Clock, add a Leverage Hook, and burn it to act for 0 actions
  const freshWithClock = spawnCountdownClock(
    defusedStep.state,
    'clock_faction_audit',
    'Senator Ordo'
  );
  const auditClock = freshWithClock.storyEngine?.clocks.find(
    (c) => c.templateId === 'clock_faction_audit' && c.status === 'active'
  );
  assert.ok(auditClock);

  const withHookRes = addSecretAndHook(
    freshWithClock,
    'Port Inspector',
    makeSeededRng(27),
    false
  );
  assert.ok(withHookRes.hook);
  const actionsBeforeHook = withHookRes.state.actionsRemaining;
  const burned = actOnCountdownClock(withHookRes.state, auditClock.id, withHookRes.hook.id);
  assert.equal(burned.success, true);
  assert.equal(burned.state.actionsRemaining, actionsBeforeHook);
  assert.equal(burned.state.storyEngine?.hooks.find((h) => h.id === withHookRes.hook!.id)?.used, true);

  // Queue a Delayed Ripple 2 years in the future and verify it fires after 2 ticks
  let rippled = queueDelayedRipple(burned.state, {
    originTitle: 'Smuggler Truce',
    title: 'The Debt Comes Due',
    narrative: 'Your favor from two years ago returns with an unexpected crate of credits.',
    delayYears: 2,
    creditsDelta: 2200,
  });
  assert.equal(rippled.storyEngine?.pendingRipples.length, 1);

  // Advance 2 years
  const creditsBeforeRipple = rippled.credits;
  rippled = { ...rippled, currentYear: rippled.currentYear + 2 };
  const ticked = tickStoryEngineYear(rippled, BASE_CATALOG, makeSeededRng(29));
  assert.equal(ticked.state.storyEngine?.pendingRipples.length, 0);
  assert.ok(ticked.state.credits >= creditsBeforeRipple + 2200);
});

test('Pillar 5: Starsector Autonomous NPC Schemes & Sabotage / Fund / Expose Interventions', () => {
  let char = makeAdultCharacter('archivist_classic');
  char = spawnAutonomousNpcScheme(char, BASE_CATALOG, makeSeededRng(31));
  const scheme = char.storyEngine?.npcSchemes[0];
  assert.ok(scheme);

  // Expose scheme foils it immediately and records a triumph Living Memory
  const exposed = interveneInNpcScheme(char, scheme.id, 'expose', BASE_CATALOG);
  assert.equal(exposed.success, true);
  assert.equal(
    exposed.state.storyEngine?.npcSchemes.find((s) => s.id === scheme.id)?.status,
    'foiled'
  );
  assert.ok(exposed.state.storyEngine?.memories.some((m) => m.kind === 'triumph'));

  // Spawn a second scheme and Fund it
  const withSecond = spawnAutonomousNpcScheme(
    { ...exposed.state, actionsRemaining: 3, credits: 10000 },
    BASE_CATALOG,
    makeSeededRng(37)
  );
  const activeScheme = withSecond.storyEngine?.npcSchemes.find((s) => s.status === 'active');
  assert.ok(activeScheme);
  const funded = interveneInNpcScheme(withSecond, activeScheme.id, 'fund', BASE_CATALOG);
  assert.equal(funded.success, true);
  assert.ok(funded.state.credits !== 10000);
});

test('End-to-End Integration: ageUpYear & continueAsChild preserve Story Engine & archive Legends', () => {
  clearHallOfLegendsForTests();
  const rng = makeSeededRng(55);
  let parent = makeAdultCharacter('core_relaxed');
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

  // Pass torch to child heir: parent is archived into Hall of Legends and child inherits Director + Parent Bond memory
  const heirRes = continueAsChild(aged, 'child_heir_1', BASE_CATALOG, rng);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.storyEngine?.directorId, 'core_relaxed');
  assert.ok(
    heirRes.state.storyEngine?.memories.some((m) => m.title.includes(aged.name)),
    'Heir should begin with a generational bond memory referencing the parent'
  );
  assert.ok(
    loadHallOfLegends().some((l) => l.name === aged.name),
    'Parent should be archived in cross-run Hall of Legends'
  );

  clearHallOfLegendsForTests();
});
