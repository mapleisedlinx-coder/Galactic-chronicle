import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter } from './engine';
import { checkDynastyHeirAccess } from './ageAndRoleGates';
import type { CharacterState, GameCatalog, PlanetData, StarshipData } from './types';
import {
  EXPANSION_CATALOG,
  activateStrongholdSafeHouse,
  advanceConvoyHop,
  buildHoloBiographyReport,
  buyCantinaRumor,
  commitBountyHuntOutcome,
  commitConvoyOutcome,
  commitForceDuelOutcome,
  commitSabaccOutcome,
  createBountyHuntSession,
  createForceDuelSession,
  createHeirFromDynastyVault,
  createHyperlaneConvoySession,
  createSabaccSession,
  ensureGalacticExpansionState,
  executeFrontLineBlockadeRun,
  executeProxyEspionageOp,
  exportHoloBiographyMarkdown,
  exportLifeStoryText,
  forgeLightsaber,
  forgeNonForceGear,
  getCrewPassiveBonuses,
  getDynastyInheritancePreview,
  getForgedGearBonuses,
  performCrewAction,
  recruitCompanion,
  resolveBountyConfrontation,
  resolveForceDuelRound,
  stepSabaccAction,
  submitBountyLocationGuess,
  unlockBountyClue,
} from './galacticExpansion';

const planetsJson = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public/data/planets.json'), 'utf8')
) as PlanetData[];
const starshipsJson = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public/data/starships.json'), 'utf8')
) as StarshipData[];

const TEST_CATALOG: GameCatalog = {
  ...BASE_CATALOG,
  planets: planetsJson,
  starships: starshipsJson,
};

function makeBaseCharacter(): CharacterState {
  const base = createCharacter(TEST_CATALOG, {
    name: 'Auren Voss',
    speciesId: 'human',
    eraId: 'clone_wars',
    forceSensitive: true,
  });
  return {
    ...base,
    age: 26,
    credits: 40000,
    peakCredits: 40000,
    factionId: 'galactic_republic',
    factionRep: {
      ...base.factionRep,
      galactic_republic: 60,
      cis: -40,
      hutt_cartel: 20,
    },
    stats: {
      health: 92,
      morale: 80,
      intellect: 72,
      combat: 76,
      charisma: 70,
    },
    forceLevel: 68,
    forceAlignment: 25,
    ownedStarshipIds: [TEST_CATALOG.starships[0]?.id ?? 'yt1300_freighter'],
    galactic_heat: 35,
  };
}

test('Pillar 1: Crew recruitment, loyalty actions, passive bonuses, Sabacc & Safe-House cover', () => {
  const base = makeBaseCharacter();

  const rec1 = recruitCompanion(base, 'twilek_copilot');
  assert.equal(rec1.success, true);
  assert.equal(rec1.state.expansionState?.crew.length, 1);

  const act = performCrewAction(rec1.state, 'twilek_copilot', 'gear_gift');
  assert.equal(act.success, true);
  assert.ok((act.state.expansionState?.crew[0].loyalty ?? 0) > 80);

  const passives = getCrewPassiveBonuses(act.state);
  assert.ok(passives.combatAttackPct > 0);
  assert.ok(passives.avgLoyalty > 80);

  const safe = activateStrongholdSafeHouse(act.state);
  assert.equal(safe.success, true);
  assert.ok(safe.state.galactic_heat < act.state.galactic_heat);

  const rumorRes = buyCantinaRumor(safe.state, 'rumor_kyber_ilum');
  assert.equal(rumorRes.success, true);
  assert.equal(rumorRes.state.expansionState?.activeRumors.length, 1);

  let table = createSabaccSession('cantina_mid');
  assert.equal(table.phase, 'playing');
  table = stepSabaccAction(table, 'stand', 70);
  assert.equal(table.phase, 'showdown');
  const sabaccCommit = commitSabaccOutcome(rumorRes.state, table);
  assert.equal(sabaccCommit.state.expansionState?.sabaccHandsPlayed, 1);
});

test('Pillar 2: Lightsaber & Gear Forge, Force Duel Forms I-VII, and Bounty Hunt tracking', () => {
  let state = makeBaseCharacter();

  const forgeRes = forgeLightsaber(state, {
    customName: 'Voss Amethyst Dawn',
    kyberId: 'kyber_purple',
    hiltFormId: 'crossguard',
    emitterId: 'ancient_filigree',
    powerCellId: 'solari_capacitor',
  });
  assert.equal(forgeRes.success, true);
  state = forgeRes.state;

  const beskarRes = forgeNonForceGear(state, 'beskar_cuirass', 'House Voss Beskar');
  assert.equal(beskarRes.success, true);
  state = beskarRes.state;

  const bonuses = getForgedGearBonuses(state);
  assert.equal(bonuses.activeLightsaber?.customName, 'Voss Amethyst Dawn');
  assert.ok(bonuses.duelBonus >= 30);
  assert.ok(bonuses.combatBonus >= 30);

  let duel = createForceDuelSession(state, 'sep_assassin');
  assert.equal(duel.weaponName, 'Voss Amethyst Dawn');
  for (let i = 0; i < 8 && duel.outcome === 'ongoing'; i++) {
    duel = resolveForceDuelRound(duel, 'form', i % 2 === 0 ? 'djem_so' : 'soresu');
  }
  assert.notEqual(duel.outcome, 'ongoing');
  const duelCommit = commitForceDuelOutcome(state, duel);
  state = duelCommit.state;
  assert.equal(state.expansionState?.duelStats.duelsFought, 1);

  let hunt = createBountyHuntSession(state, TEST_CATALOG, 'bounty_hutt_skimmer');
  assert.equal(hunt.stage, 'track');
  hunt = unlockBountyClue(hunt);
  assert.equal(hunt.cluesUnlocked, 2);
  hunt = submitBountyLocationGuess(hunt, 'nal_hutta');
  assert.equal(hunt.stage, 'confront');
  hunt = resolveBountyConfrontation(hunt, state, 'carbonite');
  assert.equal(hunt.stage, 'resolved');
  const huntCommit = commitBountyHuntOutcome(state, hunt);
  assert.ok(huntCommit.state.chronicle.length > state.chronicle.length);
});

test('Pillar 3 & 4: Hyperlane Convoys, Border Proxy Coup Map Flip, Dynasty Inheritance & Holo-Biography', () => {
  let state = makeBaseCharacter();
  const flagshipId = state.ownedStarshipIds[0];

  const forged = forgeLightsaber(state, {
    customName: 'Voss Legacy Blade',
    kyberId: 'kyber_blue',
    hiltFormId: 'single',
    emitterId: 'shrouded_guard',
    powerCellId: 'diatium_cell',
  });
  state = forged.state;

  let convoy = createHyperlaneConvoySession(state, TEST_CATALOG, 'corellian_run', 8, 'gunship');
  assert.ok(convoy);
  let safetyGuard = 0;
  while (convoy && !convoy.completed && safetyGuard < 15) {
    convoy = advanceConvoyHop(convoy, state, 'standard');
    safetyGuard += 1;
  }
  assert.equal(convoy?.completed, true);
  const convoyCommit = commitConvoyOutcome(state, convoy!);
  state = convoyCommit.state;
  assert.equal(state.expansionState?.convoyHistory.length, 1);

  const exp = ensureGalacticExpansionState(state, TEST_CATALOG);
  state = {
    ...state,
    expansionState: {
      ...exp,
      proxyEspionage: { ...exp.proxyEspionage, covertIntel: 90 },
    },
  };

  let coupSucceeded = false;
  for (let attempt = 0; attempt < 10; attempt++) {
    const res = executeProxyEspionageOp(
      { ...state, credits: 50000, stats: { ...state.stats, intellect: 99 } },
      TEST_CATALOG,
      'trigger_proxy_coup',
      'tatooine'
    );
    if (res.success) {
      state = res.state;
      coupSucceeded = true;
      break;
    }
  }
  assert.equal(coupSucceeded, true);
  assert.equal(state.galacticState?.planetControlOverrides?.tatooine, 'galactic_republic');

  const bio = buildHoloBiographyReport(state, TEST_CATALOG);
  assert.equal(bio.canonDivergenceCount, 1);
  assert.equal(bio.forgedHeirlooms[0].customName, 'Voss Legacy Blade');
  const md = exportHoloBiographyMarkdown(bio);
  assert.ok(md.includes('Holo-Biography: Auren Voss'));
  assert.ok(md.includes('Voss Legacy Blade'));

  const txtState = {
    ...state,
    chronicle: [
      {
        id: 'chr_late',
        year: state.currentYear,
        age: state.age,
        type: 'event' as const,
        title: 'Later Triumph',
        body: 'Reshaped the **Outer Rim** border.',
      },
      {
        id: 'chr_early',
        year: state.currentYear - 5,
        age: Math.max(1, state.age - 5),
        type: 'milestone' as const,
        title: 'Early Awakening',
        body: 'Entered galactic service.',
      },
    ],
  };
  const txt = exportLifeStoryText(txtState, TEST_CATALOG, bio);
  assert.ok(txt.includes('GALACTIC CHRONICLE — THE LIFE STORY OF AUREN VOSS'));
  assert.ok(txt.includes('PROLOGUE'));
  assert.ok(txt.includes('CHAPTER I —'));
  assert.ok(txt.includes('EPILOGUE — BLOODLINE, RELICS & GALACTIC ECHO'));
  assert.ok(txt.includes('Voss Legacy Blade'));
  assert.ok(txt.includes('Outer Rim border.'));
  assert.ok(!txt.includes('**'));
  assert.ok(!txt.includes('\n# '));
  assert.ok(!txt.includes('\n## '));
  assert.ok(txt.indexOf('Early Awakening') < txt.indexOf('Later Triumph'));

  const preview = getDynastyInheritancePreview(state, TEST_CATALOG);
  assert.equal(preview.inheritedCreditPct, 60);
  assert.equal(preview.inheritedRepPct, 50);
  assert.equal(preview.inheritedFlagshipId, flagshipId);
  assert.equal(preview.inheritedItems.length, 1);

  const heir = createHeirFromDynastyVault(
    {
      ...state,
      pendingEventId: 'stale_parent_event',
      actionsRemaining: 0,
      retirement: {
        retiredYear: state.currentYear,
        retiredAge: state.age,
        formerJobTitle: 'Admiral',
        formerFactionId: 'galactic_republic',
        formerRankTier: 8,
        totalYearsServed: 20,
        annualPension: 5000,
      },
    },
    TEST_CATALOG,
    'Lyra',
    'age_of_rebellion'
  );
  assert.equal(heir.name, 'Lyra Voss');
  assert.equal(heir.generation, 2);
  assert.equal(heir.credits, preview.inheritedCredits);
  assert.equal(heir.factionRep.galactic_republic, 30);
  assert.equal(heir.ownedStarshipIds[0], flagshipId);
  assert.equal(heir.expansionState?.forgedArsenal[0].customName, 'Voss Legacy Blade');
  assert.equal(heir.expansionState?.dynastyVault.ancestors.length, 1);
  assert.equal(heir.pendingEventId, null);
  assert.equal(heir.retirement, null);
  assert.equal(heir.actionsRemaining, 3);
  const rebellionEra = TEST_CATALOG.eras.find((e) => e.id === 'age_of_rebellion')!;
  assert.ok(
    rebellionEra.activeFactions.includes(heir.factionId),
    `Heir faction ${heir.factionId} must be active in age_of_rebellion`
  );
});

test('Regression: Age 0 infant and prisoners are gated out of Dynasty Heir and expansion ops', () => {
  const baby = createCharacter(TEST_CATALOG, {
    name: 'Infant Voss',
    speciesId: 'human',
    eraId: 'clone_wars',
    startingAge: 0,
    forceSensitive: false,
  });
  const richBaby: CharacterState = { ...baby, credits: 50000, peakCredits: 50000 };
  const firstCompanionId = EXPANSION_CATALOG.companionRoster[0].id;
  const firstRumorId = EXPANSION_CATALOG.rumorLeads[0].id;

  // Cannot pass torch to an heir at Age 0
  const babyHeirGate = checkDynastyHeirAccess(richBaby);
  assert.equal(babyHeirGate.allowed, false);
  assert.throws(() => createHeirFromDynastyVault(richBaby, TEST_CATALOG, 'Illegal Heir'));

  // Age 20 without child cannot pass torch yet, but Age 20 WITH a living child can
  const youngAdult: CharacterState = { ...richBaby, age: 20, relationships: [] };
  assert.equal(checkDynastyHeirAccess(youngAdult).allowed, false);
  const youngParent: CharacterState = {
    ...youngAdult,
    relationships: [
      {
        id: 'child_1',
        name: 'Jaina Voss',
        role: 'child',
        species: 'Human',
        speciesId: 'human',
        affinity: 85,
        age: 1,
        alive: true,
      },
    ],
  };
  assert.equal(checkDynastyHeirAccess(youngParent).allowed, true);

  // Age 0 cannot recruit crew, lay low, buy rumors, forge, run blockades, or run spy ops
  assert.equal(recruitCompanion(richBaby, firstCompanionId).success, false);
  assert.equal(activateStrongholdSafeHouse(richBaby).success, false);
  assert.equal(buyCantinaRumor(richBaby, firstRumorId).success, false);
  assert.equal(
    forgeLightsaber(richBaby, {
      customName: 'Baby Blade',
      kyberId: EXPANSION_CATALOG.forgeCatalog.kyberCrystals[0].id,
      hiltFormId: EXPANSION_CATALOG.forgeCatalog.hiltForms[0].id,
      emitterId: EXPANSION_CATALOG.forgeCatalog.emitters[0].id,
      powerCellId: EXPANSION_CATALOG.forgeCatalog.powerCells[0].id,
    }).success,
    false
  );
  assert.equal(executeFrontLineBlockadeRun(richBaby, TEST_CATALOG, 'tatooine').success, false);
  assert.equal(
    executeProxyEspionageOp(richBaby, TEST_CATALOG, 'plant_senate_mole', 'tatooine').success,
    false
  );

  // Imprisoned adult cannot pass torch or run expansion ops
  const jailedAdult: CharacterState = {
    ...makeBaseCharacter(),
    prison: {
      facilityName: 'Kessel Detention Block',
      rulingFactionId: 'galactic_empire',
      yearsRemaining: 4,
      totalSentence: 5,
      securityLevel: 80,
      crimeReason: 'Smuggling',
      escapeAttempts: 0,
    },
  };
  assert.equal(checkDynastyHeirAccess(jailedAdult).allowed, false);
  assert.equal(recruitCompanion(jailedAdult, firstCompanionId).success, false);
  assert.equal(executeFrontLineBlockadeRun(jailedAdult, TEST_CATALOG, 'tatooine').success, false);
});

test('Regression: Crew bonding & safe-house once-per-year cooldown, non-Force duel guard, and clean heir state', () => {
  let state: CharacterState = {
    ...makeBaseCharacter(),
    forceSensitive: false,
    forceLevel: 0,
    forceAlignment: 0,
  };
  const firstCompanionId = EXPANSION_CATALOG.companionRoster[0].id;
  const firstCrewActionId = EXPANSION_CATALOG.crewActions[0].id;

  // Crew bonding once per year, resets on ageUpYear
  const rec = recruitCompanion(state, firstCompanionId);
  assert.equal(rec.success, true);
  state = rec.state;
  const bond1 = performCrewAction(state, firstCompanionId, firstCrewActionId);
  assert.equal(bond1.success, true);
  const bond2 = performCrewAction(bond1.state, firstCompanionId, firstCrewActionId);
  assert.equal(bond2.success, false);

  // Safe-house once per year
  const sh1 = activateStrongholdSafeHouse({ ...bond1.state, galactic_heat: 60 });
  assert.equal(sh1.success, true);
  const sh2 = activateStrongholdSafeHouse(sh1.state);
  assert.equal(sh2.success, false);

  // Advancing a year resets crew interactedThisYear and safe-house cover
  const aged = ageUpYear(sh1.state, TEST_CATALOG, () => 0.5);
  assert.equal(aged.expansionState?.crew[0].interactedThisYear, false);
  assert.equal(aged.expansionState?.strongholdSafeHouseActive, false);

  // Non-Force-sensitive character cannot fight or commit a lightsaber duel
  const duel = createForceDuelSession(state);
  const wonDuel = { ...duel, outcome: 'victory' as const };
  const duelRes = commitForceDuelOutcome(state, wonDuel);
  assert.equal(duelRes.success, false);
  assert.match(duelRes.message, /Force sensitivity/i);
  assert.equal(duelRes.state.forceLevel, 0);

  // Penniless eligible parent does not conjure 500 free credits for heir, and parent-only state resets cleanly
  const dirtyBrokeParent: CharacterState = {
    ...state,
    credits: 0,
    ownedAssetIds: ['asset_coruscant_penthouse'],
    rivals: [
      {
        id: 'rival_1',
        name: 'Darth Grudge',
        title: 'Sith Marauder',
        species: 'Human',
        factionId: 'cis',
        kind: 'bounty_hunter',
        threatLevel: 75,
        bountyAmount: 5000,
        status: 'active',
        spawnYear: state.currentYear,
        lastEncounterYear: state.currentYear,
        reason: 'Old vendetta',
      },
    ],
    ownedVenues: [
      {
        id: 'venue_1',
        name: 'Mos Eisley Cantina',
        typeId: 'spaceport_cantina',
        planet: 'Tatooine',
        securityTier: 1,
        operatingPolicy: 'legitimate',
        baseAnnualProfit: 500,
      },
    ],
    ownedPets: [
      {
        id: 'pet_1',
        templateId: 'loth_cat',
        name: 'Milo',
        species: 'Loth-cat',
        age: 3,
        maxLifespan: 14,
        happiness: 80,
        health: 85,
        annualUpkeep: 100,
        moraleBonus: 3,
        combatBonus: 1,
      },
    ],
  };
  const cleanHeir = createHeirFromDynastyVault(dirtyBrokeParent, TEST_CATALOG, 'Sora');
  assert.equal(cleanHeir.credits, 0);
  assert.equal(cleanHeir.ownedAssetIds.length, 0);
  assert.equal(cleanHeir.rivals?.length ?? 0, 0);
  assert.equal(cleanHeir.ownedVenues?.length ?? 0, 0);
  assert.equal(cleanHeir.ownedPets?.length ?? 0, 0);
});

