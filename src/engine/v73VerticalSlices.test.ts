import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, getUnderworldSyndicateSummary } from './engine';
import {
  commitForceDuelOutcome,
  computeForceDuelTrainingBonuses,
  createForceDuelSession,
  resolveForceDuelRound,
} from './expansion/duels';
import {
  executeSmugglingRouteAction,
  getSyndicateTycoonSynergy,
} from './underworldSmuggling';
import { operations, routeQuote, syndicateSupplyShield } from './tycoon';
import {
  calculateChildInheritance,
  continueAsChild,
  getSuccessionReadinessPreview,
} from './dynastySuccession';
import {
  deriveYearlyDispatches,
  resolveYearlyDispatch,
  updateLivingTestament,
} from './livingDrama';
import {
  assignCrewDutyStation,
  getShipConquestReadinessBonuses,
  upgradeShipRoom,
} from './shipInteriorEngine';
import { getSagaCombatBonuses } from './saga/conquest';
import type { CharacterState, RelationshipRecord } from './types';
import type { Company, World } from './livingWorld';

function makeHero(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kaelen Voss',
      speciesId: 'human',
      eraId: 'age_of_rebellion',
      factionId: 'rebel_alliance',
      startingAge: 28,
      forceSensitive: true,
      livingGalaxy: true,
    },
    () => 0.45
  );
  return {
    ...base,
    credits: 40000,
    forceSensitive: true,
    forceLevel: 72,
    stats: {
      ...base.stats,
      health: 92,
      morale: 85,
      intellect: 75,
      combat: 78,
      charisma: 72,
    },
    ...overrides,
  };
}

describe('v7.3 Vertical Slice 1: Force Orders, Trials & Holocron Legacy in Lightsaber Duels', () => {
  it('grants Force training bonuses and applies Force cost discount & scrutiny drop in duels', () => {
    const trained = makeHero({
      forcePathState: {
        completedJediTrialIds: ['trial_of_skill', 'trial_of_spirit'],
        jediOrderTitle: 'Jedi Master',
        sithRuleRole: null,
        sithMasterName: null,
        secretApprenticeName: null,
        inquisitorScrutiny: 35,
        concealedSignature: false,
        inquisitorsDefeated: 0,
        hiddenPathSavedCount: 0,
      },
      holocronLegacy: {
        personalHolocron: {
          id: 'holo_p1',
          title: 'Holocron of Kaelen Voss',
          creatorName: 'Kaelen Voss',
          creatorGeneration: 1,
          tradition: 'jedi',
          recordedPowerIds: ['force_push'],
          wisdomBonus: 6,
          chaptersRecorded: 2,
          createdYear: 4,
        },
        inheritedHolocrons: [],
        attunedForceGhost: true,
        ghostTradition: 'jedi',
      },
      expansionState: {
        ...makeHero().expansionState!,
        duelStats: {
          duelsFought: 3,
          duelsWon: 3,
          duelsLost: 0,
          masteredFormIds: ['shii_cho', 'makashi', 'soresu'],
          criticalClashes: 2,
        },
      },
    });
    trained.sagaExpansion = {
      ...(trained.sagaExpansion ?? ({} as NonNullable<CharacterState['sagaExpansion']>)),
      forceSpecializationId: 'jedi_consular',
    };

    const untrained = makeHero();
    const trainedBonuses = computeForceDuelTrainingBonuses(trained);
    const baseBonuses = computeForceDuelTrainingBonuses(untrained);

    assert.ok(trainedBonuses.forcePoolBonus > baseBonuses.forcePoolBonus);
    assert.ok(trainedBonuses.attackBonus > baseBonuses.attackBonus);
    assert.ok(trainedBonuses.forceCostDiscount >= 4);
    assert.ok(trainedBonuses.summaryLabels.length >= 3);

    const duel = createForceDuelSession(trained, 'emp_inquisitor');
    const baseDuel = createForceDuelSession(untrained, 'emp_inquisitor');
    assert.ok(duel.playerMaxHp > baseDuel.playerMaxHp);
    assert.ok(duel.maxForcePool > baseDuel.maxForcePool);
    assert.ok(duel.playerBonusAttack > baseDuel.playerBonusAttack);

    const afterPower = resolveForceDuelRound(duel, 'power', 'force_push');
    // Force Push base cost 22, reduced by Consular discount (4) => 18 spent
    assert.equal(duel.forcePool - afterPower.forcePool, 18);

    const victorySession = { ...duel, outcome: 'victory' as const };
    const committed = commitForceDuelOutcome(trained, victorySession);
    assert.equal(committed.success, true);
    assert.equal(committed.state.forcePathState?.inquisitorScrutiny, 23);
  });
});

describe('v7.3 Vertical Slice 2: Tycoon Depots, Scarcity & Syndicate Smuggling Coupling', () => {
  it('links corporate freight depots and regional scarcity to Syndicate returns and lane shields to Tycoon operations', () => {
    const hq = { id: 'corellia', name: 'Corellia', region: 'Core' };
    const firm: Company = {
      kind: 0,
      staff: 4,
      product: 2,
      sites: 1,
      crisis: false,
      lastProfit: 1800,
      board: {
        name: 'Corellia Freight Co.',
        founder: 'Kaelen Voss',
        generation: 1,
        hq,
        branches: [],
        acquired: [],
        wins: 1,
        losses: 0,
        history: [],
        yard: {
          buildings: ['depot'],
          lots: [],
        },
      },
    };
    const baseHero = makeHero();
    const world: World = {
      ...baseHero.world!,
      firms: [firm],
      league: { round: 1, points: [0, 0, 0, 0], titles: 0, sponsor: 0 },
      coalition: [],
      land: { corellia: 2 },
    };

    const character = makeHero({
      factionId: 'black_sun',
      world,
      winds: {
        ...baseHero.winds!,
        regions: [
          {
            name: 'Core',
            port: 'corellia',
            supply: 20,
            jobs: 100,
            docks: 3,
            event: 'Blockade',
            details: 'Supply squeeze across the Core.',
            history: [20],
          },
        ],
      },
      underworldNetwork: {
        routes: {
          route_kessel_run: {
            routeId: 'route_kessel_run',
            playerInfluence: 82,
            rivalInfluences: { hutt_cartel: 12 },
            customsHeat: 22,
            controlTier: 'monopoly',
            opsUsedThisYear: 0,
          },
        },
        totalDividendsEarned: 0,
        routesControlledCount: 2,
        monopolyCount: 1,
        vigoCouncilStanding: 84,
      },
    });

    const synergy = getSyndicateTycoonSynergy(character);
    assert.equal(synergy.depotCount, 1);
    assert.equal(synergy.routeDividendBonusPct, 10);
    assert.equal(synergy.scarceRegionCount, 1);
    assert.equal(synergy.supplyShieldPct, 40);

    const summary = getUnderworldSyndicateSummary(character, BASE_CATALOG);
    assert.ok(summary.tycoonSynergy);
    assert.equal(summary.tycoonSynergy!.depotCount, 1);

    const shield = syndicateSupplyShield(character);
    assert.equal(shield.shieldPct, 40);
    assert.equal(shield.arbitrageBonus, 220);

    const quotedWithSyndicate = routeQuote(character, world, firm, firm.board!, hq);
    const noSyndicateChar = { ...character, underworldNetwork: undefined };
    const quotedPlain = routeQuote(noSyndicateChar, world, firm, firm.board!, hq);
    assert.equal(quotedWithSyndicate.trade - quotedPlain.trade, 220);

    const opsProtected = operations(character, world, firm, 2000);
    const opsUnprotected = operations(noSyndicateChar, world, firm, 2000);
    assert.ok(opsProtected.disruption < opsUnprotected.disruption);

    const convoyRes = executeSmugglingRouteAction(
      character,
      BASE_CATALOG,
      'route_kessel_run',
      'run_ghost_convoy',
      () => 0.01
    );
    assert.equal(convoyRes.success, true);
    assert.match(convoyRes.message, /corporate freight depot/i);
  });
});

describe('v7.3 Vertical Slice 3: Living Testament & Gen 2+ Dynasty Succession', () => {
  it('transfers escrowed Living Testament trust reserve and motto to designated heir and triggers Gen 2+ Dynasty dispatch', () => {
    const childRel: RelationshipRecord = {
      id: 'child_heir_1',
      name: 'Jaina Voss',
      role: 'Child',
      species: 'Human',
      gender: 'female',
      age: 20,
      affinity: 90,
      birthPlanetId: 'coruscant',
      birthHomeworld: 'Coruscant',
      forceSensitive: true,
    };
    const parent = makeHero({
      age: 55,
      credits: 10000,
      relationships: [childRel],
    });
    const willed = updateLivingTestament(parent, {
      designatedHeirId: childRel.id,
      motto: 'Hold the hyperlanes against any storm.',
      addReserveCredits: 2500,
    });
    assert.equal(willed.success, true);

    const preview = getSuccessionReadinessPreview(willed.state, BASE_CATALOG);
    assert.equal(preview.testamentTrustCredits, 2500);
    assert.equal(preview.testamentMotto, 'Hold the hyperlanes against any storm.');

    const inherit = calculateChildInheritance(willed.state, false, childRel.id);
    assert.equal(inherit.trustBonus, 2500);

    const switched = continueAsChild(willed.state, childRel.id, BASE_CATALOG, () => 0.5);
    assert.equal(switched.success, true);
    assert.equal(
      switched.state.sovereignHorizon?.inheritedMotto,
      'Hold the hyperlanes against any storm.'
    );
    assert.equal(switched.state.sovereignHorizon?.inheritedTrustCredits, 2500);
    assert.equal(switched.state.generation, 2);

    const dispatches = deriveYearlyDispatches(switched.state);
    const dynastyDispatch = dispatches.find((d) => d.kind === 'dynasty');
    assert.ok(dynastyDispatch, 'Gen 2+ character receives Dynasty Legacy dispatch');

    const beforeCredits = switched.state.credits;
    const resolved = resolveYearlyDispatch(switched.state, dynastyDispatch!.id, 'primary');
    assert.equal(resolved.success, true);
    assert.equal(resolved.state.credits, beforeCredits + 850);
  });
});

describe('v7.3 Vertical Slice 4: Ship Deck Refits & Staffed Crew feed Planetary Conquest', () => {
  it('routes upgraded compartments and staffed duty stations into getSagaCombatBonuses', () => {
    const hero = makeHero({
      ownedStarshipIds: ['yt1300_freighter'],
      shipCrew: [
        {
          id: 'crew_pilot_1',
          name: 'Nien',
          role: 'Pilot',
          species: 'Sullustan',
          hiredYear: 25,
          annualUpkeep: 200,
          bonusType: 'all_checks',
          bonusValue: 4,
          summary: 'Veteran Corellian hyperlane pilot.',
        },
      ],
    });

    const beforeConquest = getSagaCombatBonuses(hero);

    let updated = upgradeShipRoom(hero, 'cockpit').state;
    updated = upgradeShipRoom(updated, 'medbay').state;
    updated = assignCrewDutyStation(updated, 'pilot', 'crew:crew_pilot_1').state;
    updated = assignCrewDutyStation(updated, 'gunner', 'crew:crew_pilot_1').state;

    const deckBonuses = getShipConquestReadinessBonuses(updated);
    assert.equal(deckBonuses.upgradedRoomsCount, 2);
    assert.equal(deckBonuses.staffedStationsCount, 2);
    assert.ok(deckBonuses.rtsFleetAttackPct >= 14);
    assert.ok(deckBonuses.xcomAimBonus >= 7);

    const afterConquest = getSagaCombatBonuses(updated);
    assert.ok(afterConquest.rtsFleetAttackPct > beforeConquest.rtsFleetAttackPct);
    assert.ok(afterConquest.xcomAimBonus > beforeConquest.xcomAimBonus);
    assert.ok(afterConquest.xcomHpBonus > beforeConquest.xcomHpBonus);
    assert.equal(afterConquest.shipDeckSummary?.staffedStationsCount, 2);

    const partialExpState = {
      ...updated,
      expansionState: { duelStats: { duelsFought: 1, duelsWon: 1, duelsLost: 0, masteredFormIds: [], criticalClashes: 0 } },
    } as unknown as CharacterState;
    const safeBonuses = getSagaCombatBonuses(partialExpState);
    assert.equal(safeBonuses.shipDeckSummary?.staffedStationsCount, 2);
  });
});
