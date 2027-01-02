import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra} from './testCatalog';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyTacticalShowdownOutcome,
  bondWithLivingCompanion,
  buildHallOfFameEntry,
  buyGalacticCommodity,
  compileSagaHolocron,
  continueAsChild,
  createCharacter,
  createTacticalShowdownSession,
  ensureUnderworldSmugglingState,
  exportCharacterAsShadowRivalCode,
  forgeBeskarArmorSet,
  getLegacyScore,
  getUnderworldSyndicateSummary,
  importShadowRivalCode,
  installStarshipDeckModule,
  parseImportedSaveJson,
  recordShadowRivalShowdownResult,
  recruitLivingCompanion,
  resolveEventChoice,
  resolveLivingCompanionQuest,
  resolveTacticalShowdownRound,
  sellGalacticCommodity,
  TACTICAL_SHOWDOWN_MOVES,
  triggerCanonDivergence,
} from './engine';
import type { CharacterState, EventData, GameCatalog } from './types';

test('Full End-to-End Integration: every game system connects across combat, trade, companions, canon, saves, Hall of Fame, and Gen 2 inheritance', () => {
  const lethalTestEvent: EventData = {
    id: 'ev_integration_lethal_ambush',
    title: 'Orbital Assassin Ambush',
    category: 'underworld',
    prompt: 'An orbital strike locks onto your landing pad.',
    eras: ['clone_wars'],
    minAge: 18,
    weight: 1,
    choices: [
      {
        id: 'stand_ground',
        label: 'Hold the Ramp',
        success_outcome: {
          text: 'A plasma bolt pierces the ramp.',
          stat_changes: {},
          credits_delta: 0,
          reputation_delta: {},
          death_chance: 100,
        },
        fail_outcome: {
          text: 'A plasma bolt pierces the ramp.',
          stat_changes: {},
          credits_delta: 0,
          reputation_delta: {},
          death_chance: 100,
        },
      },
    ],
  };

  const hydrated=buildCatalogForEra('clone_wars');
  const appointment=hydrated.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t16')!;
  const catalog: GameCatalog = {
    ...hydrated,
    events: [...BASE_CATALOG.events, lethalTestEvent],
  };

  // 1. Create character with starship and baseline resources
  let state: CharacterState = createCharacter(catalog, {
    name: 'Cassian Drell',
    gender: 'male',
    speciesId: 'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 28,
    forceSensitive: true,
  });
  state = withFixtureEarnedHistoricalAuthority({
    ...state,
    credits: 450_000,
    highestRankTier: 16,
    currentJobId:appointment.id,
    age:50,
    // Trading enforces rolled stat caps. Keep the fixture's 90 intellect valid
    // so the later flashpoint can satisfy its 68-intellect prerequisite.
    statProfile: { ...state.statProfile!, caps: { ...state.statProfile!.caps, intellect: 90 } },
    ownedStarshipIds: ['yt_1300_freighter'],
    galactic_heat: 0,
    stats: {
      ...state.stats,
      intellect: 90,
      combat: 88,
      charisma: 90,
      health: 95,
      morale: 85,
    },
  },catalog);
  const initialLegacyScore = getLegacyScore(state, catalog);

  // 2. Forge Beskar Armor + Install Starship Deck Modules
  const beskarRes = forgeBeskarArmorSet(state, {
    alloyId: 'pure_beskar',
    signetId: 'mythosaur_signet',
    moduleId: 'whistling_birds',
    customName: 'Drell Beskar Cuirass',
  });
  assert.equal(beskarRes.success, true);
  state = beskarRes.state;

  state = installStarshipDeckModule(state, 'hidden_smuggling_hold').state;
  state = installStarshipDeckModule(state, 'stealth_transponder_suite').state;

  // 3. Recruit Living Companions & verify Smuggling + Contraband Stealth synergy
  const baseNet = ensureUnderworldSmugglingState(state, catalog);
  const firstRouteId = Object.keys(baseNet.routes)[0];
  state = {
    ...state,
    underworldNetwork: {
      ...baseNet,
      routes: {
        ...baseNet.routes,
        [firstRouteId]: {
          ...baseNet.routes[firstRouteId],
          playerInfluence: 70,
          controlTier: 'dominant',
          customsHeat: 60,
        },
      },
    },
  };
  const divBeforeCrew =
    getUnderworldSyndicateSummary(state, catalog).routes.find((r) => r.def.id === firstRouteId)
      ?.projectedAnnualDividend ?? 0;

  state = recruitLivingCompanion(state, 'comp_r7_astromech').state;
  state = recruitLivingCompanion(state, 'comp_twilek_slicer').state;

  const divAfterCrew =
    getUnderworldSyndicateSummary(state, catalog).routes.find((r) => r.def.id === firstRouteId)
      ?.projectedAnnualDividend ?? 0;
  assert.ok(
    divAfterCrew > divBeforeCrew,
    `Expected living companions to boost smuggling route dividend (${divAfterCrew} > ${divBeforeCrew})`
  );

  // 4. Galactic Commodities Exchange: contraband stealth shield + profitable cross-planet trade
  const heatBeforeContraband = state.galactic_heat ?? 0;
  const kyberBuy = buyGalacticCommodity(
    { ...state, currentPlanetId: 'ilum' },
    catalog,
    'kyber_shards',
    2
  );
  assert.equal(kyberBuy.success, true);
  // Stealth transponder + R7-K4 + Nyra Vane drastically reduce contraband heat (raw would be +4)
  assert.ok(
    (kyberBuy.state.galactic_heat ?? 0) - heatBeforeContraband < 4,
    'Expected ship stealth + slicing companions to dampen contraband heat gain'
  );
  const kyberSell = sellGalacticCommodity(
    { ...kyberBuy.state, currentPlanetId: 'coruscant' },
    catalog,
    'kyber_shards',
    1
  );
  assert.equal(kyberSell.success, true);
  assert.ok(kyberSell.profit > 0, `Expected positive profit selling Kyber on Coruscant (got ${kyberSell.profit})`);
  state = kyberSell.state;

  // 5. Canon Divergence syncs galacticState, Legacy Score, Ribbons, and Hall of Fame
  const divRes = triggerCanonDivergence(state, catalog, 'stop_order_66');
  assert.equal(divRes.success, true, divRes.message);
  state = divRes.state;
  if (state.galacticState) {
    assert.equal(state.galacticState.timelineMode, 'divergent');
    assert.ok((state.galacticState.divergenceCount ?? 0) >= 1);
  }

  // 6. Shadow Galaxy Rivals + Tactical Showdown integration
  const rivalCode = exportCharacterAsShadowRivalCode(state, catalog);
  const importRival = importShadowRivalCode(state, rivalCode);
  assert.equal(importRival.success, true);
  state = importRival.state;
  const rival = importRival.imported!;

  let session = createTacticalShowdownSession(state, 'duel', rival);
  assert.ok(session.activeGearPerks.some((p) => p.includes('Canon Clout')));
  assert.ok(session.activeGearPerks.some((p) => p.includes('Crew Support')));
  assert.ok(session.activeGearPerks.some((p) => p.includes('Drell Beskar Cuirass')));

  const moves = TACTICAL_SHOWDOWN_MOVES.duel;
  const counterMove = moves.find((m) => m.beats === moves[0].id) ?? moves[0];
  while (!session.finished) {
    session = resolveTacticalShowdownRound(session, counterMove.id, () => 0.01);
  }
  assert.equal(session.won, true);
  state = applyTacticalShowdownOutcome(state, session).state;
  state = recordShadowRivalShowdownResult(state, rival.id, true);

  // 7. Unlock Blood-Oath on R7-K4 and prove it intercepts a lethal random event choice
  state = bondWithLivingCompanion(state, 'comp_r7_astromech').state;
  state = resolveLivingCompanionQuest(state, 'comp_r7_astromech', 1, 'decrypt_together').state;
  state = {
    ...state,
    livingCompanions: {
      ...state.livingCompanions!,
      roster: state.livingCompanions!.roster.map((m) =>
        m.companionId === 'comp_r7_astromech' ? { ...m, loyalty: 75 } : m
      ),
    },
  };
  state = resolveLivingCompanionQuest(state, 'comp_r7_astromech', 2, 'trust_spark').state;

  const eventRes = resolveEventChoice(
    { ...state, pendingEventId: lethalTestEvent.id },
    'stand_ground',
    catalog,
    () => 0.5
  );
  assert.equal(eventRes.success, true);
  assert.equal(eventRes.state.alive, true, 'Expected Blood-Oath companion to save player from lethal event choice');
  assert.ok(eventRes.state.stats.health >= 25);
  state = eventRes.state;

  // 8. Age Up unlocks rib_timeline_architect & raises Legacy Score across all new systems
  state = ageUpYear(state, catalog, () => 0.5);
  assert.ok(
    (state.unlockedRibbonIds ?? []).includes('rib_timeline_architect'),
    'Expected Canon Divergence to unlock rib_timeline_architect ribbon on Age Up'
  );
  const finalLegacyScore = getLegacyScore(state, catalog);
  assert.ok(
    finalLegacyScore > initialLegacyScore + 900,
    `Expected all new systems to contribute significantly to Legacy Score (${finalLegacyScore} vs ${initialLegacyScore})`
  );

  // 9. Hall of Fame entry reflects Canon Divergences accurately
  const hofEntry = buildHallOfFameEntry(state, catalog, finalLegacyScore);
  assert.ok(hofEntry.divergenceCount >= 1);
  assert.equal(hofEntry.outcome, 'ascended');

  // 10. Save JSON Export/Import round-trip preserves all slices & sanitizes malformed keys
  const exported = JSON.stringify({ format: 'galactic-chronicle-save', state });
  const parsedSave = parseImportedSaveJson(exported);
  assert.equal(parsedSave.success, true);
  assert.ok(parsedSave.state);
  assert.equal(parsedSave.state.canonDivergences?.length, 1);
  assert.equal(parsedSave.state.beskarArmorForge?.customName, 'Drell Beskar Cuirass');
  assert.equal(parsedSave.state.livingCompanions?.roster.length, 2);
  assert.equal(parsedSave.state.galacticMarket?.cargo.kyber_shards?.units, 1);

  // 11. Saga Holocron compiles all connected milestones cleanly
  const holocron = compileSagaHolocron(parsedSave.state, catalog);
  assert.equal(holocron.chapters.length, 3);
  assert.ok(holocron.timelineNodes.some((n) => n.category === 'divergence'));
  assert.ok(holocron.timelineNodes.some((n) => n.category === 'forge'));
  assert.ok(holocron.timelineNodes.some((n) => n.category === 'companion'));

  // 12. Generation 2 inheritance carries all persistent legacy systems cleanly
  const withHeir: CharacterState = {
    ...parsedSave.state,
    relationships: [
      ...parsedSave.state.relationships,
      {
        id: 'heir_int_1',
        name: 'Vela Drell',
        role: 'Child',
        species: 'Human',
        age: 18,
        alive: true,
        affinity: 92,
      },
    ],
  };
  const heirRes = continueAsChild(withHeir, 'heir_int_1', catalog);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.canonDivergences?.length, 1);
  assert.equal(heirRes.state.beskarArmorForge?.customName, 'Drell Beskar Cuirass');
  assert.deepEqual(heirRes.state.starshipDeckModules, ['hidden_smuggling_hold', 'stealth_transponder_suite']);
  assert.equal(heirRes.state.livingCompanions?.roster.length, 1);
  assert.equal(heirRes.state.livingCompanions?.roster[0].companionId, 'comp_r7_astromech');
  assert.equal(heirRes.state.galacticMarket?.cargo.kyber_shards?.units, 1);
});
