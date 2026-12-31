import {withFixtureCareerProof} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  composeApexAscensionSummary,
  continueAsChild,
  createCharacter,
  ensureUnderworldSmugglingState,
  executeSmugglingRouteAction,
  getAllFactionApexLaddersForEra,
  getPromotionOptions,
  getUnderworldRouteControlTier,
  getUnderworldSyndicateSummary,
  isShadowVigoJobTitle,
  isVigoJobTitle,
  parseImportedSaveJson,
} from './engine';
import type { CharacterState, GameCatalog, JobData } from './types';

const PUBLIC_DATA_DIR = path.resolve(process.cwd(), 'public/data');

function loadEraJobs(eraId: string): JobData[] {
  const raw = fs.readFileSync(path.join(PUBLIC_DATA_DIR, `jobs_${eraId}.json`), 'utf8');
  return JSON.parse(raw) as JobData[];
}

test('all 15 era job files include a complete Tier 1–20 Underworld Shadow Syndicate ladder with Vigo and Shadow Vigo roles', () => {
  for (const era of BASE_CATALOG.eras) {
    const jobs = loadEraJobs(era.id);
    const byId = new Map(jobs.map((j) => [j.id, j]));
    const shadowLadder = jobs
      .filter((j) => j.id.startsWith(`${era.id}_uw_shadow_vigo_t`))
      .sort((a, b) => a.rankTier - b.rankTier);

    assert.equal(
      shadowLadder.length,
      20,
      `${era.id}: expected 20 Shadow Vigo ladder jobs, found ${shadowLadder.length}`
    );

    const hasVigo = shadowLadder.some((j) => isVigoJobTitle(j.title));
    const hasShadowVigo = shadowLadder.some((j) => isShadowVigoJobTitle(j.title));
    assert.ok(hasVigo, `${era.id}: missing explicit Vigo rank`);
    assert.ok(hasShadowVigo, `${era.id}: missing explicit Shadow Vigo rank`);

    for (let tier = 1; tier <= 20; tier++) {
      const step = shadowLadder[tier - 1];
      assert.equal(step.rankTier, tier);
      assert.equal(step.requirements?.force_sensitivity, false);
      if (tier < 20) {
        const nextId = step.promotionPath?.nextJobId;
        assert.equal(nextId, `${era.id}_uw_shadow_vigo_t${tier + 1}`);
        assert.ok(byId.has(nextId!), `${era.id}: missing next job ${nextId}`);
      } else {
        assert.equal(step.promotionPath?.nextJobId, null);
      }
    }
  }
});

test('getAllFactionApexLaddersForEra returns distinct Tier XVI–XX faction ladders including Shadow Vigo Syndicate', () => {
  const cwJobs = loadEraJobs('clone_wars');
  const catalog: GameCatalog = {
    ...BASE_CATALOG,
    jobs: cwJobs,
  };
  const char = createCharacter(
    catalog,
    {
      name: 'Xizor Vane',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'male',
      homeworld: 'Nar Shaddaa',
      factionId: 'black_sun',
      forceSensitive: false,
      startingAge: 24,
    },
    () => 0.4
  );

  const groups = getAllFactionApexLaddersForEra(char, catalog);
  assert.ok(groups.length >= 4, `Expected >=4 faction apex groups, got ${groups.length}`);
  assert.equal(groups[0].factionId, 'black_sun', 'Player active faction should sort first');

  const shadowTrack = groups.find(
    (g) => g.factionId === 'black_sun' && g.trackLabel === 'Shadow Vigo Syndicate'
  );
  assert.ok(shadowTrack, 'Expected Shadow Vigo Syndicate Tier XVI–XX group');
  assert.equal(shadowTrack.steps.length, 5);
  assert.deepEqual(
    shadowTrack.steps.map((s) => s.tier),
    [16, 17, 18, 19, 20]
  );
  assert.ok(isShadowVigoJobTitle(shadowTrack.steps[4].job.title));
});

test('dynamic influence-based smuggling route control executes all 4 actions, updates control tiers, and pays annual dividends on Age Up', () => {
  const cwJobs = loadEraJobs('clone_wars');
  const catalog: GameCatalog = {
    ...BASE_CATALOG,
    jobs: cwJobs,
  };
  const shadowVigoJob = cwJobs.find((j) => j.id === 'clone_wars_uw_shadow_vigo_t8');
  assert.ok(shadowVigoJob, 'Expected Tier 8 Shadow Vigo job in clone_wars');

  let state: CharacterState = createCharacter(
    catalog,
    {
      name: 'Kaelen Drask',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'male',
      homeworld: 'Nar Shaddaa',
      factionId: 'black_sun',
      forceSensitive: false,
      startingAge: 26,
    },
    () => 0.45
  );

  state = {
    ...state,
    credits: 80000,
    currentJobId: shadowVigoJob.id,
    highestRankTier: 8,
    yearsInCurrentJob: 1,
    stats: {
      ...state.stats,
      intellect: 82,
      charisma: 84,
      combat: 76,
      morale: 85,
      health: 90,
    },
    factionRep: {
      ...state.factionRep,
      black_sun: 75,
    },
    promotionMerit: 80,
  };

  // Initial summary exposes all 12 data-driven smuggling corridors and recognizes Shadow Vigo status
  const initSummary = getUnderworldSyndicateSummary(state, catalog);
  assert.equal(initSummary.routes.length, 12);
  assert.equal(initSummary.currentRoleIsVigo, true);
  assert.equal(initSummary.currentRoleIsShadowVigo, true);
  assert.equal(initSummary.vigoLadder.length, 20);

  // Control tier thresholds
  assert.equal(getUnderworldRouteControlTier(10, 40), 'outsider');
  assert.equal(getUnderworldRouteControlTier(22, 40), 'foothold');
  assert.equal(getUnderworldRouteControlTier(44, 48), 'contested');
  assert.equal(getUnderworldRouteControlTier(62, 40), 'dominant');
  assert.equal(getUnderworldRouteControlTier(82, 30), 'monopoly');

  // Execute 3 operations on The Kessel Run (Shadow Vigo gets 3 ops/yr)
  const kesselBefore = ensureUnderworldSmugglingState(state, catalog).routes.route_kessel_run;
  const bribeRes = executeSmugglingRouteAction(
    state,
    catalog,
    'route_kessel_run',
    'bribe_customs',
    () => 0.5
  );
  assert.equal(bribeRes.success, true);
  assert.ok(bribeRes.heatDelta < 0);
  assert.ok(bribeRes.influenceDelta > 0);
  state = bribeRes.state;

  const enforcerRes = executeSmugglingRouteAction(
    state,
    catalog,
    'route_kessel_run',
    'deploy_enforcers',
    () => 0.5
  );
  assert.equal(enforcerRes.success, true);
  assert.ok(enforcerRes.influenceDelta >= 12);
  state = enforcerRes.state;

  const sabotageRes = executeSmugglingRouteAction(
    state,
    catalog,
    'route_kessel_run',
    'sabotage_rival_cartel',
    () => 0.2
  );
  assert.equal(sabotageRes.success, true);
  state = sabotageRes.state;

  const kesselAfter = state.underworldNetwork!.routes.route_kessel_run;
  assert.ok(
    kesselAfter.playerInfluence > kesselBefore.playerInfluence + 25,
    'Expected combined ops to raise Kessel Run influence substantially'
  );
  assert.equal(kesselAfter.opsUsedThisYear, 3);

  // 4th op same year is blocked by annual op cap
  const blockedRes = executeSmugglingRouteAction(
    state,
    catalog,
    'route_kessel_run',
    'run_ghost_convoy',
    () => 0.1
  );
  assert.equal(blockedRes.outcome, 'blocked');

  // Ghost Convoy on a second route succeeds and pays immediate profit
  const convoyRes = executeSmugglingRouteAction(
    state,
    catalog,
    'route_triellus_spice',
    'run_ghost_convoy',
    () => 0.1
  );
  assert.equal(convoyRes.success, true);
  assert.ok(convoyRes.creditsDelta > 0);
  state = convoyRes.state;

  // Age Up pays annual smuggling dividends, resets opsUsedThisYear, and records Syndicate Smuggling Ledger
  const preDividends = state.underworldNetwork!.totalDividendsEarned;
  const aged = ageUpYear(state, catalog, () => 0.9);
  assert.ok(
    (aged.underworldNetwork?.totalDividendsEarned ?? 0) > preDividends,
    'Expected annual smuggling dividends to increase on Age Up'
  );
  assert.equal(aged.underworldNetwork?.routes.route_kessel_run.opsUsedThisYear, 0);
  assert.ok(
    aged.chronicle.some((entry) => entry.title === 'Syndicate Smuggling Ledger'),
    'Expected Syndicate Smuggling Ledger chronicle entry on Age Up'
  );

  // Narrative engine weaves controlled routes & dividends into apex summary
  const dominatedState: CharacterState = {
    ...aged,
    underworldNetwork: {
      ...(aged.underworldNetwork!),
      routesControlledCount: 3,
      monopolyCount: 1,
      totalDividendsEarned: 92000,
    },
  };
  const promoOpts = getPromotionOptions(dominatedState, catalog);
  assert.ok(promoOpts.length > 0 && promoOpts[0].fastTrackActive, 'Controlled routes should activate fast-track');

  const apexNarrative = composeApexAscensionSummary(dominatedState, catalog);
  assert.ok(apexNarrative.includes('3 major smuggling corridors'));
  assert.ok(apexNarrative.includes('Shadow Monopoly'));
  assert.ok(apexNarrative.includes('92,000 credits'));
});

test('audit regression: smuggling promotionMeritBonus lowers required Duty Merit in getPromotionOptions', () => {
  const cwJobs = loadEraJobs('clone_wars');
  const catalog: GameCatalog = { ...BASE_CATALOG, jobs: cwJobs };
  const tier8Job = cwJobs.find((j) => j.id === 'clone_wars_uw_shadow_vigo_t8')!;
  const baseChar = createCharacter(
    catalog,
    {
      name: 'Vexa Korr',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'female',
      homeworld: 'Nar Shaddaa',
      factionId: 'black_sun',
      forceSensitive: false,
      startingAge: 28,
    },
    () => 0.4
  );

  // Target Tier 9 normally requires 70 Duty Merit. Give character 55 Merit.
  const withoutBonus: CharacterState = {
    ...baseChar,
    currentJobId: tier8Job.id,
    highestRankTier: 8,
    yearsInCurrentJob: 10,
    promotionMerit: 55,
    stats: { ...baseChar.stats, intellect: 90, charisma: 90, combat: 90, health: 90, morale: 90 },
    factionRep: { ...baseChar.factionRep, black_sun: 90 },
    underworldNetwork: undefined,
  };
  const baseOpt = getPromotionOptions(withFixtureCareerProof(withoutBonus,9,catalog), catalog)[0];
  assert.equal(baseOpt.eligible, false);
  assert.ok(baseOpt.reasons.some((r) => r.includes('Duty Merit')));

  // With 3 controlled routes + 1 monopoly -> 20 merit discount -> requiredMerit drops from 70 to 50 -> eligible!
  const withDominance: CharacterState = {
    ...withoutBonus,
    underworldNetwork: {
      ...ensureUnderworldSmugglingState(withoutBonus, catalog),
      routesControlledCount: 3,
      monopolyCount: 1,
    },
  };
  const passiveOpt=getPromotionOptions(withDominance,catalog)[0];
  assert.equal(passiveOpt.eligible,false,'Route leverage alone is not earned appointment work');
  const boostedOpt = getPromotionOptions(withFixtureCareerProof(withDominance,9,catalog), catalog)[0];
  assert.equal(boostedOpt.eligible, true);
});

test('audit regression: posthumous continueAsChild inherits scaled underworldNetwork with cooled heat and reset ops', () => {
  const cwJobs = loadEraJobs('clone_wars');
  const catalog: GameCatalog = { ...BASE_CATALOG, jobs: cwJobs };
  const parentBase = createCharacter(
    catalog,
    {
      name: 'Prince Savik',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'male',
      homeworld: 'Nar Shaddaa',
      factionId: 'black_sun',
      forceSensitive: false,
      startingAge: 35,
    },
    () => 0.4
  );
  const net = ensureUnderworldSmugglingState(parentBase, catalog);
  net.routes.route_kessel_run = {
    ...net.routes.route_kessel_run,
    playerInfluence: 80,
    customsHeat: 60,
    opsUsedThisYear: 3,
  };
  const deceasedParent: CharacterState = {
    ...parentBase,
    alive: false,
    underworldNetwork: {
      ...net,
      totalDividendsEarned: 150000,
    },
    relationships: [
      {
        id: 'rel_heir_1',
        name: 'Talia Savik',
        role: 'Child',
        species: 'Human',
        age: 18,
        alive: true,
        affinity: 85,
      },
    ],
  };

  const heirResult = continueAsChild(deceasedParent, 'rel_heir_1', catalog, () => 0.5);
  assert.equal(heirResult.success, true, 'Expected continueAsChild to succeed');
  const heir = heirResult.state;
  assert.ok(heir, 'Expected continueAsChild to produce heir state');
  assert.ok(heir.underworldNetwork, 'Expected posthumous heir to inherit underworldNetwork');
  assert.equal(heir.underworldNetwork.routes.route_kessel_run.playerInfluence, 52);
  assert.equal(heir.underworldNetwork.routes.route_kessel_run.customsHeat, 45);
  assert.equal(heir.underworldNetwork.routes.route_kessel_run.opsUsedThisYear, 0);
  assert.equal(heir.underworldNetwork.totalDividendsEarned, 150000);
});

test('audit regression: ensureUnderworldSmugglingState and parseImportedSaveJson sanitize corrupted and unsafe keys', () => {
  const cwJobs = loadEraJobs('clone_wars');
  const catalog: GameCatalog = { ...BASE_CATALOG, jobs: cwJobs };
  const char = createCharacter(
    catalog,
    {
      name: 'Zara Vos',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'female',
      homeworld: 'Coruscant',
      factionId: 'black_sun',
      forceSensitive: false,
      startingAge: 22,
    },
    () => 0.4
  );

  const corrupted = {
    ...char,
    underworldNetwork: {
      routes: {
        route_kessel_run: {
          routeId: 'route_kessel_run',
          playerInfluence: Number.NaN,
          rivalInfluences: JSON.parse('{"__proto__":{"polluted":true},"hutt_cartel":999,"pyke_syndicate":-50}'),
          customsHeat: Number.POSITIVE_INFINITY,
          controlTier: 'outsider' as const,
          opsUsedThisYear: -5,
        },
      },
      totalDividendsEarned: Number.NaN,
      routesControlledCount: 0,
      monopolyCount: 0,
      vigoCouncilStanding: 0,
    },
  };

  const sanitized = ensureUnderworldSmugglingState(corrupted, catalog);
  assert.equal(sanitized.routes.route_kessel_run.playerInfluence, 0);
  assert.equal(sanitized.routes.route_kessel_run.rivalInfluences.hutt_cartel, 100);
  assert.equal(sanitized.routes.route_kessel_run.rivalInfluences.pyke_syndicate, 0);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized.routes.route_kessel_run.rivalInfluences, '__proto__'), false);
  assert.equal(sanitized.totalDividendsEarned, 0);
  assert.equal(sanitized.routes.route_kessel_run.opsUsedThisYear, 0);

  // parseImportedSaveJson strips prototype keys & rejects negative age / oversized payload
  const validImport = createCharacter(BASE_CATALOG,{name:'Safe',eraId:'clone_wars',speciesId:'human',startingAge:20},()=>.5);
  const protoImport = parseImportedSaveJson(
    JSON.stringify({format:'galactic-chronicle-save',state:{...validImport,['__proto__']:{bad:1}}})
  );
  assert.equal(protoImport.success, true);
  assert.equal(Object.prototype.hasOwnProperty.call(protoImport.state!, '__proto__'), false);

  const badAgeImport = parseImportedSaveJson(
    '{"name":"Bad","eraId":"clone_wars","age":-4,"stats":{"health":80}}'
  );
  assert.equal(badAgeImport.success, false);
});
