import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra} from './testCatalog';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyTacticalShowdownOutcome,
  continueAsChild,
  createCharacter,
  createTacticalShowdownSession,
  ensureShadowGalaxyRivals,
  ensureUnderworldSmugglingState,
  exportCharacterAsShadowRivalCode,
  forgeBeskarArmorSet,
  getAllCanonFlashpoints,
  getCanonDivergenceBonusSummary,
  getCanonFlashpointsForCharacter,
  getStarshipDeckBonuses,
  getUnderworldSyndicateSummary,
  importShadowRivalCode,
  installStarshipDeckModule,
  recordShadowRivalShowdownResult,
  resolveTacticalShowdownRound,
  TACTICAL_SHOWDOWN_MOVES,
  triggerCanonDivergence,
} from './engine';
import { deriveCharacterVisual } from './characterVisual';
import {
  isAmbienceEnabled,
  playDatapadTone,
  setAmbienceEnabled,
  setPlanetaryAmbience,
  stopPlanetaryAmbience,
} from './sound';
import type { CharacterState, HallOfFameEntry, TacticalShowdownMode } from './types';

const catalog = BASE_CATALOG;

function makeBaseCharacter(overrides?: {
  eraId?: string;
  factionId?: string;
  startingAge?: number;
}): CharacterState {
  const eraId = overrides?.eraId ?? 'clone_wars';
  const factionId = overrides?.factionId ?? 'galactic_republic';
  const state = createCharacter(catalog, {
    name: 'Kaelen Voss',
    gender: 'male',
    speciesId: 'human',
    eraId,
    factionId,
    startingAge: overrides?.startingAge ?? 28,
    forceSensitive: true,
  });
  return {
    ...state,
    credits: 300_000,
    highestRankTier: 16,
    ownedStarshipIds: ['yt_1300_freighter'],
    stats: {
      ...state.stats,
      intellect: 88,
      combat: 85,
      charisma: 90,
      health: 90,
      morale: 85,
    },
  };
}

function addPlayableChild(state: CharacterState, id: string, name: string): CharacterState {
  return {
    ...state,
    relationships: [
      ...state.relationships,
      {
        id,
        name,
        role: 'Child',
        species: 'Human',
        age: 18,
        alive: true,
        affinity: 90,
      },
    ],
  };
}

test('Canon Divergence: genuine earned flashpoint, linked HoloNet headline, no private dividend, and factual heir history', () => {
  const allFlashpoints = getAllCanonFlashpoints();
  assert.ok(allFlashpoints.length >= 8, 'Expected at least 8 canon flashpoints in data catalog');

  const apexCatalog=buildCatalogForEra('clone_wars');
  const appointment=apexCatalog.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t16')!;
  const state=withFixtureEarnedHistoricalAuthority({...makeBaseCharacter({eraId:'clone_wars',factionId:'galactic_republic'}),age:50,currentPlanetId:'coruscant',currentJobId:appointment.id},apexCatalog);
  const statuses = getCanonFlashpointsForCharacter(state, apexCatalog);
  const order66 = statuses.find((s) => s.def.id === 'stop_order_66');
  assert.ok(order66, 'Expected stop_order_66 flashpoint');
  assert.equal(order66.eligible, true, `Expected eligible flashpoint, got unmet: ${order66.unmetReasons.join(', ')}`);

  const res = triggerCanonDivergence(state, apexCatalog, 'stop_order_66');
  assert.equal(res.success, true);
  assert.ok(res.record);
  assert.equal(res.state.canonDivergences?.length, 1);
  assert.equal(res.state.canonDivergences?.[0].flashpointId, 'stop_order_66');
  assert.ok(
    (res.state.holoNetNews ?? []).some((n) => n.id.includes('stop_order_66') && n.relatedLoreId === 'stop_order_66'),
    'Expected breaking HoloNet news item linked to flashpoint'
  );

  // Re-triggering same flashpoint is blocked
  const dup = triggerCanonDivergence(res.state, apexCatalog, 'stop_order_66');
  assert.equal(dup.success, false);

  // Bonus summary reflects active divergence
  const summary = getCanonDivergenceBonusSummary(res.state);
  assert.equal(summary.count, 1);
  assert.equal(summary.annualDividend,0);
  assert.equal(res.state.credits,state.credits-order66.def.costCredits);
  assert.equal(res.state.actionsRemaining,state.actionsRemaining-1);
  assert.equal(summary.showdownCloutBonus, 4);

  // Age up preserves divergence record cleanly
  const aged = ageUpYear(res.state, apexCatalog, () => 0.5);
  assert.equal(aged.canonDivergences?.length, 1);

  // Heir inherits parent's canon divergences permanently
  const withChild = addPlayableChild(res.state, 'child_heir_div', 'Lyra Voss');
  const heirRes = continueAsChild(withChild, 'child_heir_div', apexCatalog);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.canonDivergences?.length, 1);
  assert.equal(heirRes.state.canonDivergences?.[0].flashpointId, 'stop_order_66');
  assert.equal(getCanonDivergenceBonusSummary(heirRes.state).annualDividend,0);
});

test('Beskar Armor Forge & Starship Deck Modules: craft gear, boost smuggling dividend & cut heat, and inherit to heir', () => {
  const base = makeBaseCharacter({ eraId: 'galactic_civil_war', factionId: 'black_sun' });

  // Forge Beskar armor
  const forged = forgeBeskarArmorSet(base, {
    alloyId: 'pure_beskar',
    signetId: 'mythosaur_signet',
    moduleId: 'whistling_birds',
    customName: 'Voss Beskar Cuirass',
  });
  assert.equal(forged.success, true);
  assert.ok(forged.armor);
  assert.equal(forged.state.beskarArmorForge?.customName, 'Voss Beskar Cuirass');
  assert.ok(forged.state.credits < base.credits);

  // Give player a Dominant smuggling route with high customs heat so deck modules visibly improve projected dividend
  const baseNetwork = ensureUnderworldSmugglingState(forged.state, catalog);
  const firstRouteId = Object.keys(baseNetwork.routes)[0];
  const withRoute: CharacterState = {
    ...forged.state,
    underworldNetwork: {
      ...baseNetwork,
      routes: {
        ...baseNetwork.routes,
        [firstRouteId]: {
          ...baseNetwork.routes[firstRouteId],
          playerInfluence: 68,
          controlTier: 'dominant',
          customsHeat: 80,
        },
      },
    },
  };

  const beforeSummary = getUnderworldSyndicateSummary(withRoute, catalog);
  const beforeRouteDiv = beforeSummary.routes.find((r) => r.def.id === firstRouteId)?.projectedAnnualDividend ?? 0;

  const mod1 = installStarshipDeckModule(withRoute, 'hidden_smuggling_hold');
  assert.equal(mod1.success, true);
  const mod2 = installStarshipDeckModule(mod1.state, 'stealth_transponder_suite');
  assert.equal(mod2.success, true);

  // Duplicate module install rejected
  const dupMod = installStarshipDeckModule(mod2.state, 'hidden_smuggling_hold');
  assert.equal(dupMod.success, false);

  const deckBonuses = getStarshipDeckBonuses(mod2.state);
  assert.equal(deckBonuses.installedIds.length, 2);
  assert.ok(deckBonuses.smugglingYieldBonusPct > 0);
  assert.ok(deckBonuses.heatReduction > 0);

  const afterSummary = getUnderworldSyndicateSummary(mod2.state, catalog);
  const afterRouteDiv = afterSummary.routes.find((r) => r.def.id === firstRouteId)?.projectedAnnualDividend ?? 0;
  assert.ok(
    afterRouteDiv > beforeRouteDiv,
    `Expected starship deck modules to boost smuggling yield (${afterRouteDiv} > ${beforeRouteDiv})`
  );

  // Heir inherits custom Beskar armor & installed starship deck modules
  const withChild = addPlayableChild(mod2.state, 'child_heir_forge', 'Tarek Voss');
  const heirRes = continueAsChild(withChild, 'child_heir_forge', catalog);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.beskarArmorForge?.customName, 'Voss Beskar Cuirass');
  assert.equal(heirRes.state.beskarArmorForge?.inheritedFromGeneration, 1);
  assert.deepEqual(heirRes.state.starshipDeckModules, ['hidden_smuggling_hold', 'stealth_transponder_suite']);
});

test('30-Second Tactical Showdowns: runs all 4 modes, applies gear perks, and updates career showdown stats', () => {
  const base = makeBaseCharacter();
  const forged = forgeBeskarArmorSet(base, {
    alloyId: 'pure_beskar',
    signetId: 'mythosaur_signet',
    moduleId: 'whistling_birds',
  }).state;
  const equipped = installStarshipDeckModule(forged, 'quad_turbolaser_bay').state;

  const modes: TacticalShowdownMode[] = ['duel', 'senate', 'blockade', 'sabacc'];
  let running = equipped;
  for (const mode of modes) {
    let session = createTacticalShowdownSession(running, mode);
    assert.equal(session.mode, mode);
    assert.equal(session.round, 1);
    assert.equal(session.finished, false);

    if (mode === 'duel') {
      assert.ok(session.activeGearPerks.some((p) => p.includes('Beskar') || p.includes('Mythosaur')));
    }
    if (mode === 'blockade') {
      assert.ok(session.activeGearPerks.some((p) => p.includes('Ship Deck Mods')));
    }

    const moves = TACTICAL_SHOWDOWN_MOVES[mode];
    assert.equal(moves.length, 4);

    // Deterministic RNG (always picks enemy move index 0 -> pick the move that beats index 0)
    const counterMove = moves.find((m) => m.beats === moves[0].id) ?? moves[0];
    let guard = 0;
    while (!session.finished && guard < 5) {
      session = resolveTacticalShowdownRound(session, counterMove.id, () => 0.01);
      guard += 1;
    }
    assert.equal(session.finished, true);
    assert.equal(session.won, true, `Expected counter strategy to win ${mode} showdown`);

    const applied = applyTacticalShowdownOutcome(running, session);
    assert.ok(applied.creditsDelta > 0);
    running = applied.state;
  }

  assert.equal(running.tacticalShowdownStats?.totalWins, 4);
  assert.equal(running.tacticalShowdownStats?.winsByMode.duel, 1);
  assert.equal(running.tacticalShowdownStats?.winsByMode.senate, 1);
  assert.equal(running.tacticalShowdownStats?.winsByMode.blockade, 1);
  assert.equal(running.tacticalShowdownStats?.winsByMode.sabacc, 1);
});

test('Shadow Galaxy Rivals: merges Hall of Legends, exports/imports SW-RIVAL codes safely, and inherits blood feuds', () => {
  const state = makeBaseCharacter({ eraId: 'galactic_civil_war', factionId: 'rebel_alliance' });
  const hof: HallOfFameEntry[] = [
    {
      id: 'hof_1',
      name: 'Grand Admiral Sev',
      speciesName: 'Chiss',
      eraId: 'galactic_civil_war',
      eraName: 'Galactic Civil War',
      dynastyName: 'House Sev',
      highestJobTitle: 'Grand Admiral',
      highestRankTier: 19,
      factionName: 'Galactic Empire',
      ageReached: 68,
      finalYear: 4,
      peakCredits: 900_000,
      legacyScore: 1200,
      ribbonsCount: 7,
      completedArcsCount: 3,
      divergenceCount: 1,
      outcome: 'retired',
      recordedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const roster = ensureShadowGalaxyRivals(state, hof);
  assert.ok(roster.rivals.length >= 6, 'Expected curated rivals plus Hall of Legends entry');
  assert.ok(roster.rivals.some((r) => r.source === 'hall_of_legends' && r.name === 'Grand Admiral Sev'));

  // Export & import round-trip
  const code = exportCharacterAsShadowRivalCode(state, catalog);
  assert.ok(code.startsWith('SW-RIVAL:'));

  const imported = importShadowRivalCode(state, code, hof);
  assert.equal(imported.success, true);
  assert.ok(imported.imported);
  assert.equal(imported.imported.source, 'imported');
  assert.equal(imported.imported.name, state.name);

  // Malformed or prototype-polluting code is sanitized/rejected safely
  const bad = importShadowRivalCode(state, 'SW-RIVAL:{not valid json', hof);
  assert.equal(bad.success, false);
  const protoAttempt = importShadowRivalCode(
    state,
    'SW-RIVAL:{"name":"Darth Injection","__proto__":{"polluted":true},"powerRating":9999}',
    hof
  );
  assert.equal(protoAttempt.success, true);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.ok((protoAttempt.imported?.powerRating ?? 0) <= 95);

  // Losing to a rival marks a Blood Feud that inherits to the heir
  const rivalId = imported.imported.id;
  const afterLoss = recordShadowRivalShowdownResult(imported.state, rivalId, false, hof);
  const feuded = afterLoss.shadowRivals?.rivals.find((r) => r.id === rivalId);
  assert.equal(feuded?.bloodFeudGeneration, 1);

  const withChild = addPlayableChild(afterLoss, 'child_heir_feud', 'Joran Voss');
  const heirRes = continueAsChild(withChild, 'child_heir_feud', catalog);
  assert.equal(heirRes.success, true);
  const inheritedFeud = heirRes.state.shadowRivals?.rivals.find((r) => r.id === rivalId);
  assert.equal(inheritedFeud?.bloodFeudGeneration, 1);
});

test('Dynamic Portrait Evolution & Planetary Audio Ambience: derives Sith eyes, Vigo mantle, scars, cybernetics, and Beskar palette', () => {
  const evolvedVigo = deriveCharacterVisual({
    name: 'Darth Malcor',
    speciesId: 'human',
    factionId: 'black_sun',
    age: 50,
    forceSensitive: true,
    forceAlignment: -75,
    jobTitle: 'Shadow Vigo',
    battleScarsCount: 2,
    cyberneticCount: 1,
  });

  assert.equal(evolvedVigo.hasSithEyes, true);
  assert.equal(evolvedVigo.hasVigoMantle, true);
  assert.equal(evolvedVigo.hasBattleScar, true);
  assert.equal(evolvedVigo.hasCyberneticOptic, true);
  assert.equal(evolvedVigo.hasSilveredTemples, true);
  assert.equal(evolvedVigo.outfitPrimary, '#2B171D');

  const forgedMando = deriveCharacterVisual({
    name: 'Din Korr',
    speciesId: 'human',
    factionId: 'mandalorians',
    age: 34,
    beskarPlateHex: '#B8C4D4',
    beskarAccentHex: '#E0A43E',
  });
  assert.equal(forgedMando.outfitPrimary, '#B8C4D4');
  assert.equal(forgedMando.outfitTrim, '#E0A43E');

  // Sound engine new tones and ambience controls run safely in headless Node environment
  assert.doesNotThrow(() => playDatapadTone('holonet'));
  assert.doesNotThrow(() => playDatapadTone('beskar'));
  assert.doesNotThrow(() => setAmbienceEnabled(true));
  assert.equal(isAmbienceEnabled(), true);
  assert.doesNotThrow(() => setPlanetaryAmbience('desert'));
  assert.doesNotThrow(() => setAmbienceEnabled(false));
  assert.equal(isAmbienceEnabled(), false);
  assert.doesNotThrow(() => stopPlanetaryAmbience());
});
