import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_CATALOG } from './catalog';
import { createCharacter } from './simulation/characterCreation';
import { evaluateScenarioProgress } from './personal/achievements';
import {
  getPlayModeVisibility,
  normalizePlayMode,
  saveLifePlayMode,
  subscribeLifePlayMode,
} from './storyFocusMode';
import {
  buildScenarioLaunchOptions,
  evaluateCuratedScenarioView,
  getAllCuratedScenarios,
  getCuratedScenarioById,
} from './curatedScenarios';
import {
  buildCharacterDramaScene,
  classifyDramaArchetype,
  getAvailableDramaContacts,
  getDramaBeat2,
  getFeaturedDramaContact,
  hasHadDramaSceneThisYear,
  resolveCharacterDramaScene,
} from './characterDrama';
import {
  estimateMinigameAutoResolve,
  executeMinigameAutoResolve,
} from './tacticalAutoResolve';
import type { MinigameType, RelationshipRecord } from './types';

const catalog = GAME_CATALOG;

const ALL_29_MINIGAMES: MinigameType[] = [
  'sabacc',
  'smuggler_run',
  'diplomacy_senate',
  'lightsaber_duel',
  'starfighter_lock',
  'slicer_override',
  'hyperdrive_calib',
  'podrace_boost',
  'bacta_surgery',
  'cargo_smuggle',
  'holo_decrypt',
  'force_telekinesis',
  'cantina_pazaak',
  'quickdraw_duel',
  'turret_defense',
  'beskar_forging',
  'tactical_skirmish',
  'laser_vault_heist',
  'trade_arbitrage',
  'kyber_resonance',
  'tractor_escape',
  'astromech_circuit',
  'bounty_tracking',
  'shield_frequency_defense',
  'holocron_alchemy',
  'trench_torpedo_run',
  'hyperwave_intercept',
  'imperial_code_cylinder',
  'carbonite_calibration',
];

test('Pillar 1: Story Focus vs Full Datapad visibility and mode subscriptions', () => {
  assert.equal(normalizePlayMode('story'), 'story');
  assert.equal(normalizePlayMode('full'), 'full');
  assert.equal(normalizePlayMode('invalid'), 'full');

  const storyVis = getPlayModeVisibility('story');
  assert.equal(storyVis.showLensBar, false);
  assert.equal(storyVis.showHoloSpin, false);
  assert.equal(storyVis.showDivergenceStrip, false);
  assert.equal(storyVis.showStoryFocusBanner, true);

  const fullVis = getPlayModeVisibility('full');
  assert.equal(fullVis.showLensBar, true);
  assert.equal(fullVis.showHoloSpin, true);
  assert.equal(fullVis.showDivergenceStrip, true);
  assert.equal(fullVis.showStoryFocusBanner, false);

  const observed: string[] = [];
  const unsub = subscribeLifePlayMode((mode) => observed.push(mode));
  saveLifePlayMode('story');
  saveLifePlayMode('full');
  unsub();
  saveLifePlayMode('story');
  assert.deepEqual(observed, ['story', 'full']);
});

test('Pillar 2: All 8 Curated Scenarios launch validly and track live milestone progress', () => {
  const all = getAllCuratedScenarios();
  assert.equal(all.length, 8, 'Expected 8 curated playable scenarios');

  for (const sc of all) {
    assert.equal(sc.goals.length, 3, `Scenario ${sc.id} should define 3 goals`);
    assert.ok(getCuratedScenarioById(sc.id), `Lookup failed for ${sc.id}`);
    const launch = buildScenarioLaunchOptions(sc.id, catalog, 'Test Hero');
    assert.ok(launch, `Launch options missing for ${sc.id}`);
    const state = createCharacter(catalog, launch);
    assert.equal(state.activeScenario?.scenarioId, sc.id);
    assert.equal(state.age, sc.startingAge);

    const view = evaluateCuratedScenarioView(state);
    assert.ok(view, `Evaluated view missing for ${sc.id}`);
    assert.equal(view.totalCount, 3);
    assert.equal(view.goals.length, 3);
  }

  // Verify new flagship scenario_corellian_dynasty completes when all 3 milestones are satisfied
  const launchCorellia = buildScenarioLaunchOptions('scenario_corellian_dynasty', catalog, 'Veyra Sol')!;
  const stateCorellia = createCharacter(catalog, launchCorellia);
  const existingWorldKey = Object.keys(stateCorellia.worldStory?.worldRecords ?? {})[0] ?? 'corellia';
  const existingWorldRec = stateCorellia.worldStory?.worldRecords?.[existingWorldKey];
  const completedState = {
    ...stateCorellia,
    credits: 120000,
    peakCredits: 120000,
    worldStory: stateCorellia.worldStory
      ? {
          ...stateCorellia.worldStory,
          worldRecords: {
            ...stateCorellia.worldStory.worldRecords,
            [existingWorldKey]: {
              planetId: existingWorldRec?.planetId ?? 'corellia',
              planetName: existingWorldRec?.planetName ?? 'Corellia',
              standing: 75,
              visits: existingWorldRec?.visits ?? 2,
              yearsLived: existingWorldRec?.yearsLived ?? 2,
              firstVisitYear: existingWorldRec?.firstVisitYear ?? stateCorellia.currentYear,
              lastVisitYear: existingWorldRec?.lastVisitYear ?? stateCorellia.currentYear,
              lastSeenControllerId: existingWorldRec?.lastSeenControllerId ?? 'new_republic',
              storyChapter: existingWorldRec?.storyChapter ?? 1,
              storyCompleted: false,
              notableMemories: existingWorldRec?.notableMemories ?? [],
            },
          },
        }
      : undefined,
    relationships: [
      ...stateCorellia.relationships,
      { id: 'sp_1', name: 'Daro Vance', role: 'Spouse', species: 'human', affinity: 85, alive: true },
    ],
  };
  const evaluated = evaluateScenarioProgress(completedState);
  assert.ok(evaluated);
  assert.equal(evaluated.completed, true);
  assert.equal(evaluated.completedGoalIds.length, 3);
});

test('Pillar 3: Portrait-to-Portrait Character Drama builds 2-beat scenes, mutates state, and enforces yearly cooldown', () => {
  const base = createCharacter(catalog, {
    name: 'Kaelen Vey',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    homeworld: 'Corellia',
    factionId: 'independent_civilian',
    startingAge: 24,
  });

  const contacts: RelationshipRecord[] = [
    { id: 'rel_rival', name: 'Vexen Kor', role: 'Rival Broker', species: 'human', affinity: 22, alive: true },
    { id: 'rel_spouse', name: 'Lira Sol', role: 'Spouse', species: 'human', affinity: 82, alive: true },
    { id: 'rel_mentor', name: 'Master Oren', role: 'Mentor', species: 'human', affinity: 70, alive: true },
  ];
  const stateWithCircle = {
    ...base,
    relationships: contacts,
    npcMemoryLedger: [
      {
        id: 'mem_1',
        npcName: 'Vexen Kor',
        role: 'Rival Broker',
        factionId: base.factionId,
        kind: 'rivalry' as const,
        intensity: 65,
        originAge: 22,
        originYear: base.currentYear - 2,
        summary: 'Clashed over freight bay permits on Corellia.',
        resolved: false,
      },
    ],
  };

  assert.equal(classifyDramaArchetype(contacts[0]), 'rival_confrontation');
  assert.equal(classifyDramaArchetype(contacts[1]), 'romantic_crossroads');
  assert.equal(classifyDramaArchetype(contacts[2]), 'mentor_counsel');

  const available = getAvailableDramaContacts(stateWithCircle);
  assert.equal(available.length, 3);
  const featured = getFeaturedDramaContact(stateWithCircle);
  assert.equal(featured?.id, 'rel_rival', 'Rival with actual present-day tension should be prioritized');

  const scene = buildCharacterDramaScene(stateWithCircle, catalog, 'rel_rival');
  assert.ok(scene);
  assert.ok(scene.rememberedHistory?.includes('Clashed over freight bay permits'));
  assert.match(scene.rememberedHistory!,/identity unknown/);
  assert.equal(scene.beat1.choices.length, 3);

  const beat2 = getDramaBeat2(scene, scene.beat1.choices[0].id);
  assert.equal(beat2.step, 2);
  assert.ok(beat2.choices.length >= 2);

  const resolved = resolveCharacterDramaScene(
    stateWithCircle,
    scene,
    scene.beat1.choices[0].id,
    beat2.choices[0].id
  );
  assert.ok(resolved);
  assert.ok(resolved.bondDelta > 0);
  assert.equal(hasHadDramaSceneThisYear(resolved.nextState, 'rel_rival'), true);
  assert.equal(resolved.nextState.chronicle.length, stateWithCircle.chronicle.length + 1);
  assert.equal(resolved.nextState.npcMemoryLedger?.length, 2);
  assert.equal(
    getAvailableDramaContacts(resolved.nextState).some((r) => r.id === 'rel_rival'),
    false
  );
});

test('Pillar 4: Tactical Auto-Resolve covers all 29 minigames, scales with stats, and resolves deterministically', () => {
  const rookie = createCharacter(catalog, {
    name: 'Rookie Pilot',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    homeworld: 'Tatooine',
    factionId: 'independent_civilian',
    startingAge: 20,
  });
  const lowState = {
    ...rookie,
    stats: { health: 30, morale: 40, intellect: 25, combat: 25, charisma: 25 },
  };
  const eliteState = {
    ...rookie,
    stats: { health: 92, morale: 85, intellect: 92, combat: 94, charisma: 90 },
  };

  for (const type of ALL_29_MINIGAMES) {
    const estLow = estimateMinigameAutoResolve(lowState, {
      mode: 'job',
      type,
      title: `Test ${type}`,
    });
    const estHigh = estimateMinigameAutoResolve(eliteState, {
      mode: 'job',
      type,
      title: `Test ${type}`,
    });

    assert.equal(estLow.approaches.length, 3, `Expected 3 approaches for ${type}`);
    assert.ok(estLow.storyStakeLine.length > 12);

    const lowCalc = estLow.approaches.find((a) => a.id === 'calculated')!;
    const highCalc = estHigh.approaches.find((a) => a.id === 'calculated')!;
    assert.ok(
      highCalc.winChancePct > lowCalc.winChancePct,
      `Expected elite stats to improve win odds for ${type} (${highCalc.winChancePct} vs ${lowCalc.winChancePct})`
    );

    const measured = estHigh.approaches.find((a) => a.id === 'measured')!;
    const bold = estHigh.approaches.find((a) => a.id === 'bold')!;
    assert.ok(measured.winChancePct > bold.winChancePct, `Measured should beat Bold odds for ${type}`);
    assert.ok(bold.projectedWinScore[1] >= measured.projectedWinScore[1]);
  }

  const winRun = executeMinigameAutoResolve(
    eliteState,
    { mode: 'crime', type: 'laser_vault_heist', title: 'Vault Heist' },
    'calculated',
    () => 0.01
  );
  assert.equal(winRun.won, true);
  assert.ok(winRun.score >= 50 && winRun.score <= 100);

  const lossRun = executeMinigameAutoResolve(
    lowState,
    { mode: 'escape', type: 'tractor_escape', title: 'Tractor Escape' },
    'bold',
    () => 0.99
  );
  assert.equal(lossRun.won, false);
  assert.ok(lossRun.score >= 10 && lossRun.score <= 65);
});
