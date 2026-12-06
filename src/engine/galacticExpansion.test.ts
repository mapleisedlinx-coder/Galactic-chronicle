import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import type { CharacterState, GameCatalog, PlanetData, StarshipData } from './types';
import {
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
  executeProxyEspionageOp,
  exportHoloBiographyMarkdown,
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
