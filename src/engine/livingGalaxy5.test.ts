import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  createCharacter,
  getAnnualEconomyBreakdown,
  migrateCharacterState,
} from './engine';
import { continueAsChild } from './dynastySuccession';
import {
  buildFuneralAccounts,
  detectRoleLens,
  ensureLivingGalaxy5,
  getLivingGalaxy5DashboardBrief,
  getLivingGalaxy5EconomyEffect,
  inheritLivingGalaxy5ForHeir,
  resolveLivingGalaxy5Decision,
} from './livingGalaxy5';
import { buildTodayPriorityDeck } from './todayDeck';
import { lifePriorities } from './lifePriorities';
import type { CharacterState, GameCatalog } from './types';

function loadTestCatalog(): GameCatalog {
  return {
    ...BASE_CATALOG,
    planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
    jobs: [
      ...JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')),
      ...JSON.parse(readFileSync('public/data/jobs_age_of_rebellion.json', 'utf8')),
      ...JSON.parse(readFileSync('public/data/jobs_new_republic.json', 'utf8')),
    ],
  };
}

const catalogPromise = Promise.resolve(loadTestCatalog());

function makeStartingLife(
  catalog: GameCatalog,
  overrides: {
    startingAge?: number;
    startingYear?: number;
    factionId?: string;
    eraId?: string;
    homeworld?: string;
    name?: string;
  } = {}
): CharacterState {
  return createCharacter(
    catalog,
    {
      name: overrides.name ?? 'Kaelen Voss',
      speciesId: 'human',
      eraId: overrides.eraId ?? 'clone_wars',
      startingYear: overrides.startingYear ?? -22,
      startingAge: overrides.startingAge ?? 18,
      factionId: overrides.factionId ?? 'galactic_republic',
      homeworld: overrides.homeworld ?? 'Corellia',
    },
    () => 0.45
  );
}

describe('Version 5.0: The Living Galaxy', () => {
  it('diverges people, finances, military record, and follow-up decisions across two rescue choices from the same starting life', async () => {
    const catalog = await catalogPromise;
    const militaryJob = catalog.jobs.find((j) =>
      /officer|trooper|pilot|navy|captain|commander|guard/i.test(j.title)
    );
    assert.ok(militaryJob, 'Expected a military job in catalog');

    const base = {
      ...makeStartingLife(catalog, { startingAge: 24, name: 'Daro Solis' }),
      credits: 4000,
      currentJobId: militaryJob.id,
      livingGalaxy5: undefined,
    };
    const hydratedBase: CharacterState = {
      ...base,
      livingGalaxy5: ensureLivingGalaxy5(base, catalog, () => 0.4),
    };

    assert.equal(detectRoleLens(hydratedBase, catalog), 'military');
    assert.equal(hydratedBase.livingGalaxy5?.activeBeat?.stage, 'blockade_crisis');

    // Branch A: Defy orders and attempt civilian rescue
    const branchARes = resolveLivingGalaxy5Decision(
      hydratedBase,
      'attempt_rescue',
      catalog,
      () => 0.2 // guarantee rescue succeeds
    );
    assert.equal(branchARes.resolved, true);
    const branchA = branchARes.state;

    // Branch B: Follow stand-down orders
    const branchBRes = resolveLivingGalaxy5Decision(
      hydratedBase,
      'follow_orders',
      catalog,
      () => 0.2
    );
    assert.equal(branchBRes.resolved, true);
    const branchB = branchBRes.state;

    // Compare finances, military record, and NPC trust
    assert.ok(
      branchA.credits < branchB.credits,
      `Expected rescue branch (${branchA.credits}) to spend credits vs follow_orders (${branchB.credits})`
    );
    assert.ok(branchA.pendingCourtMartial, 'Defying military orders should trigger a court-martial');
    assert.equal(branchB.pendingCourtMartial ?? null, null);
    assert.ok((branchB.promotionMerit ?? 0) > (branchA.promotionMerit ?? 0));

    const witnessA = branchA.livingGalaxy5!.npcs.find((n) => n.role === 'civilian_witness')!;
    const witnessB = branchB.livingGalaxy5!.npcs.find((n) => n.role === 'civilian_witness')!;
    assert.ok(
      witnessA.trust > witnessB.trust + 20,
      `Expected rescued witness trust (${witnessA.trust}) >> complied witness trust (${witnessB.trust})`
    );

    // Advance 1 year on both branches and confirm the next decision plays differently
    const nextA = ageUpYear(branchA, catalog, () => 0.4);
    const nextB = ageUpYear(branchB, catalog, () => 0.4);
    assert.equal(nextA.livingGalaxy5?.activeBeat?.stage, 'tribunal_aftermath');
    assert.equal(nextB.livingGalaxy5?.activeBeat?.stage, 'tribunal_aftermath');

    const choicesA = nextA.livingGalaxy5!.activeBeat!.choices.map((c) => c.id);
    const choicesB = nextB.livingGalaxy5!.activeBeat!.choices.map((c) => c.id);
    assert.ok(choicesA.includes('call_witness'), 'Disobedient branch should offer calling the surviving witness');
    assert.ok(choicesB.includes('fund_relief'), 'Compliant branch should offer post-blockade inquiry choices instead');
    assert.notDeepEqual(choicesA, choicesB);
  });

  it('affects a civilian on the same world through living costs, wages, and HoloNet news without touching military screens', async () => {
    const catalog = await catalogPromise;
    const civilian = makeStartingLife(catalog, { startingAge: 21, name: 'Mira Tren' });
    // Ensure civilian role (no job, no starship)
    const plainCivilian: CharacterState = {
      ...civilian,
      currentJobId: null,
      ownedStarshipIds: [],
      beacon: undefined,
    };
    assert.equal(detectRoleLens(plainCivilian, catalog), 'civilian');

    // Measure calm/pre-blockade living cost
    const calmEco = getAnnualEconomyBreakdown(plainCivilian, catalog, true);

    // Advance until age 23+ when the orbital blockade clamps down on homeworld
    let state = plainCivilian;
    for (let i = 0; i < 3; i += 1) {
      state = ageUpYear(state, catalog, () => 0.45);
    }

    const ecoEffect = getLivingGalaxy5EconomyEffect(state);
    assert.equal(ecoEffect.activeCondition?.kind, 'blockade');
    assert.ok(ecoEffect.livingCostMultiplier > 1.15, 'Blockade should raise local living costs');
    assert.ok(ecoEffect.salaryMultiplier < 1.0, 'Blockade should squeeze local civilian wages');

    const blockadeEco = getAnnualEconomyBreakdown(state, catalog, true);
    assert.ok(
      blockadeEco.livingCost > calmEco.livingCost,
      `Expected blockade livingCost (${blockadeEco.livingCost}) > calm (${calmEco.livingCost})`
    );

    const hasBlockadeNews = (state.holoNetNews ?? []).some((n) =>
      /blockade/i.test(n.headline) || /blockade/i.test(n.summary)
    );
    assert.ok(hasBlockadeNews, 'Expected HoloNet news to report the blockade for a civilian');

    // Dashboard brief adapts copy to Civilian Resident Lens
    const brief = getLivingGalaxy5DashboardBrief(state, catalog);
    assert.equal(brief.roleLens, 'civilian');
    assert.equal(brief.activeBeat?.stage, 'blockade_crisis');
  });

  it('adapts blockade negotiation availability when childhood friend stays civilian vs rises to enemy admiral', async () => {
    const catalog = await catalogPromise;
    const youthStart = makeStartingLife(catalog, { startingAge: 18, name: 'Orin Tal' });
    assert.equal(youthStart.livingGalaxy5?.activeBeat?.stage, 'youth_bond');

    // Path 1: Urge friend to stay civilian
    let stayCiv = resolveLivingGalaxy5Decision(youthStart, 'urge_civilian', catalog, () => 0.5).state;
    for (let i = 0; i < 6; i += 1) {
      stayCiv = ageUpYear(stayCiv, catalog, () => 0.5);
    }
    const civBlockade = stayCiv.livingGalaxy5?.activeBeat;
    assert.equal(civBlockade?.stage, 'blockade_crisis');
    const negDisabled = civBlockade!.choices.find((c) => c.id === 'negotiate_friend');
    assert.equal(negDisabled?.disabled, true, 'Civilian childhood friend should not command enemy blockade');
    assert.match(negDisabled?.disabledReason ?? '', /not the blockade commander/i);

    // Path 2: Keep pact so friend joins opposing fleet and rises to admiral
    let pactPath = resolveLivingGalaxy5Decision(youthStart, 'keep_pact', catalog, () => 0.5).state;
    for (let i = 0; i < 6; i += 1) {
      pactPath = ageUpYear(pactPath, catalog, () => 0.5);
    }
    const pactBlockade = pactPath.livingGalaxy5?.activeBeat;
    assert.equal(pactBlockade?.stage, 'blockade_crisis');
    const negEnabled = pactBlockade!.choices.find((c) => c.id === 'negotiate_friend');
    assert.equal(Boolean(negEnabled?.disabled), false, 'Enemy admiral friend should unlock private negotiation');
  });

  it('preserves fire-once semantics across save/reload and prevents deceased characters from acting as living witnesses', async () => {
    const catalog = await catalogPromise;
    const base = makeStartingLife(catalog, { startingAge: 24, name: 'Sera Korr' });

    // Save & reload BEFORE decision
    const reloadedBefore = migrateCharacterState(JSON.parse(JSON.stringify(base)));
    assert.ok(reloadedBefore);
    assert.equal(reloadedBefore.livingGalaxy5?.activeBeat?.stage, 'blockade_crisis');

    const firstResolve = resolveLivingGalaxy5Decision(reloadedBefore, 'attempt_rescue', catalog, () => 0.1);
    assert.equal(firstResolve.resolved, true);

    // Save & reload AFTER decision
    const reloadedAfter = migrateCharacterState(JSON.parse(JSON.stringify(firstResolve.state)));
    assert.ok(reloadedAfter);

    // Attempt to fire the same decision a second time -> strictly blocked
    const secondResolve = resolveLivingGalaxy5Decision(reloadedAfter, 'attempt_rescue', catalog, () => 0.1);
    assert.equal(secondResolve.resolved, false);
    assert.equal(reloadedAfter.livingGalaxy5?.decisions.length, 1);

    // Mark the rescue witness deceased before the tribunal year
    const withDeadWitness: CharacterState = {
      ...reloadedAfter,
      livingGalaxy5: {
        ...reloadedAfter.livingGalaxy5!,
        npcs: reloadedAfter.livingGalaxy5!.npcs.map((n) =>
          n.role === 'civilian_witness'
            ? { ...n, alive: false, deathYear: reloadedAfter.currentYear, deathCause: 'Lost in orbital shelling' }
            : n
        ),
      },
    };

    const tribunalYear = ageUpYear(withDeadWitness, catalog, () => 0.4);
    const tribunalBeat = tribunalYear.livingGalaxy5?.activeBeat;
    assert.equal(tribunalBeat?.stage, 'tribunal_aftermath');
    const callWitnessChoice = tribunalBeat!.choices.find((c) => c.id === 'call_witness');
    assert.equal(callWitnessChoice?.disabled, true, 'Deceased witness must never be callable to testify');

    // Attempting to force-resolve disabled choice must fail
    const forced = resolveLivingGalaxy5Decision(tribunalYear, 'call_witness', catalog, () => 0.4);
    assert.equal(forced.resolved, false);

    // Funeral accounts must NEVER include deceased witnesses
    const funeral = buildFuneralAccounts(tribunalYear.livingGalaxy5!, tribunalYear.name);
    assert.ok(funeral.length > 0);
    assert.ok(
      funeral.every((acc) => acc.speakerId !== 'lg5_witness' && acc.aliveAtFuneral === true),
      'Funeral accounts must strictly exclude deceased witnesses'
    );
  });

  it('supports refusing a rebellion later in life and passing classified orders & funeral accounts to a playable heir', async () => {
    const catalog = await catalogPromise;
    const parentStart = makeStartingLife(catalog, { startingAge: 24, name: 'Varek Ren' });

    // Resolve blockade rescue
    let parent = resolveLivingGalaxy5Decision(parentStart, 'attempt_rescue', catalog, () => 0.1).state;
    // Advance through tribunal, witness return, rebellion ask, and classified orders
    let sawRebellion = false;
    let sawClassified = false;

    for (let yr = 0; yr < 36 && parent.alive; yr += 1) {
      parent = ageUpYear(parent, catalog, () => 0.99); // high roll keeps cast alive for full arc check
      const stage = parent.livingGalaxy5?.activeBeat?.stage;
      if (stage === 'tribunal_aftermath') {
        parent = resolveLivingGalaxy5Decision(parent, 'call_witness', catalog, () => 0.5).state;
      } else if (stage === 'witness_return') {
        parent = resolveLivingGalaxy5Decision(parent, 'accept_rehabilitation', catalog, () => 0.5).state;
      } else if (stage === 'rebellion_ask') {
        sawRebellion = true;
        // Player explicitly refuses the rebellion!
        const res = resolveLivingGalaxy5Decision(parent, 'refuse_rebellion', catalog, () => 0.5);
        assert.equal(res.resolved, true);
        parent = res.state;
        assert.equal(parent.livingGalaxy5?.decisions[0]?.outcome, 'refused');
      } else if (stage === 'classified_orders') {
        sawClassified = true;
        parent = resolveLivingGalaxy5Decision(parent, 'tell_full_truth', catalog, () => 0.5).state;
      }
    }

    assert.equal(sawRebellion, true, 'Expected rebellion_ask stage to trigger in 40s');
    assert.equal(sawClassified, true, 'Expected classified_orders stage to trigger in 50s+');

    // Add a playable child and continue as heir
    const parentWithChild: CharacterState = {
      ...parent,
      relationships: [
        ...parent.relationships,
        {
          id: 'child_heir_lg5',
          name: 'Lyra Ren',
          role: 'Daughter',
          species: 'Human',
          speciesId: 'human',
          isChild: true,
          age: 19,
          affinity: 85,
          alive: true,
        },
      ],
    };

    const heirResult = continueAsChild(parentWithChild, 'child_heir_lg5', catalog, () => 0.5);
    assert.ok(heirResult.success && heirResult.state, 'Expected continueAsChild to succeed');
    const heir = heirResult.state;

    // Heir keeps parent's classified orders & funeral witness accounts while getting fresh own cast & decision
    assert.ok(heir.livingGalaxy5?.inheritedLegacy, 'Heir should inherit classified blockade legacy');
    assert.equal(heir.livingGalaxy5?.inheritedLegacy?.parentName, 'Varek Ren');
    assert.ok((heir.livingGalaxy5?.inheritedLegacy?.funeralAccounts.length ?? 0) > 0);
    assert.equal(heir.livingGalaxy5?.activeBeat?.stage, 'heir_reckoning');

    // Heir has own independent relationships/actions/travel records
    assert.notEqual(heir.id, parentWithChild.id);
    assert.ok(heir.actionsRemaining > 0);
    assert.ok((heir.livingGalaxy5?.npcs.length ?? 0) >= 4);

    // Heir resolves their own choice on the inherited dossier
    const heirResolved = resolveLivingGalaxy5Decision(heir, 'publish_dossier', catalog, () => 0.5);
    assert.equal(heirResolved.resolved, true);
    assert.equal(heirResolved.state.livingGalaxy5?.inheritedLegacy?.sealedStatus, 'unsealed');

    // Also verify standalone inheritLivingGalaxy5ForHeir helper returns clean data
    const standalone = inheritLivingGalaxy5ForHeir(parentWithChild, heir, catalog, () => 0.5);
    assert.ok(standalone.inheritedLegacy);
  });

  it('loads a legacy 4.9 save cleanly, advances several years, and integrates with TodayPriorityDeck & lifePriorities', async () => {
    const catalog = await catalogPromise;
    const base = makeStartingLife(catalog, { startingAge: 25, name: 'Jorin Tal' });
    // Simulate a 4.9 save with no livingGalaxy5 property
    const legacy49Save = JSON.parse(JSON.stringify(base));
    delete legacy49Save.livingGalaxy5;
    legacy49Save.credits = 7777;

    const migrated = migrateCharacterState(legacy49Save);
    assert.ok(migrated);
    assert.equal(migrated.credits, 7777);

    // Advance 6 years smoothly without errors
    let state = migrated;
    for (let i = 0; i < 6; i += 1) {
      state = ageUpYear(state, catalog, () => 0.5);
    }

    assert.equal(state.age, 31);
    assert.ok(state.livingGalaxy5, 'Legacy 4.9 save should seamlessly hydrate Living Galaxy 5.0');
    assert.ok(state.livingGalaxy5.npcs.length >= 4);

    // Verify TodayPriorityDeck & lifePriorities surface Living Galaxy cleanly
    const deck = buildTodayPriorityDeck(state, catalog);
    assert.ok(deck.cards.length >= 4 && deck.cards.length <= 6);
    assert.ok(
      deck.cards.some((c) => c.target.routeKey === 'living-galaxy'),
      'Expected TodayPriorityDeck to link directly to living-galaxy'
    );

    const priorities = lifePriorities(state, catalog);
    assert.ok(
      priorities.some((p) => p.key === 'living-galaxy'),
      'Expected lifePriorities to surface active living-galaxy decision'
    );
  });
});
