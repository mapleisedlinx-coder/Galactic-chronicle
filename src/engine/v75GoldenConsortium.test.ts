import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SUBSIDIARY_TARGETS,
  COMMERCIAL_CHARTERS,
  NOBLE_HOUSES,
  backSenateCandidate,
  designateAncestralSeat,
  enactCommercialCharter,
  evaluateTycoonRivalEvent,
  forgeNobleHouseAlliance,
  getConsortiumValuation,
  getTycoonAnnualEconomy,
  hostDynasticGala,
  inheritTycoonEmpireForHeir,
  launchConsortiumIpo,
  launchSubsidiaryAcquisition,
  tickTycoonEmpireYear,
  upgradeAncestralSeat,
} from './simulation/tycoonEmpire';
import {
  applyNpcBetrayalPostChoice,
  evaluateNpcBetrayalEvent,
  tickNpcAutonomyYear,
} from './simulation/npcAutonomy';
import {
  LEGACY_PERKS,
  applyActiveLegacyPerksToNewLife,
  computeLifeScorecard,
  createEmptyLegacyVault,
  recordCompletedLifeToVault,
  toggleLegacyPerk,
  unlockLegacyPerk,
} from './simulation/legacyScorecard';
import { resolveOutcomeBurstFromDiff } from './eventAnimations';
import { playDatapadTone } from './sound';
import { createCharacter, getAnnualEconomyBreakdown } from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState } from './types';

const ERA = BASE_CATALOG.eras[0];
const CAT = buildCatalogForEra(ERA.id);

function makeChar(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    CAT,
    {
      name: 'Cassian Voss',
      eraId: ERA.id,
      speciesId: ERA.speciesPool[0].id,
      factionId: ERA.defaultFactionId,
      startingAge: 18,
      sandboxRules: { difficulty: 'standard', startingAge: 18 },
    },
    () => 0.4
  );
  return { ...base, ...overrides };
}

describe('v7.5.0 Golden Consortium — Tycoon Empire, NPC Autonomy & Legacy Scorecard', () => {
  it('executes friendly/hostile subsidiary buyouts, launches Core IPO, and reconciles annual economy forecast 1:1', () => {
    const start = makeChar({ age: 30, credits: 220000 });
    const baseEco = getAnnualEconomyBreakdown(start, CAT, false);

    const firstTarget = SUBSIDIARY_TARGETS[0];
    const secondTarget = SUBSIDIARY_TARGETS[1];
    const friendly = launchSubsidiaryAcquisition(start, firstTarget.id, 'friendly');
    assert.equal(friendly.success, true);
    assert.equal(friendly.state.credits, start.credits - firstTarget.buyoutCost);
    assert.equal(friendly.state.galactic_heat, start.galactic_heat);

    const hostile = launchSubsidiaryAcquisition(friendly.state, secondTarget.id, 'hostile');
    assert.equal(hostile.success, true);
    assert.equal(hostile.state.credits, friendly.state.credits - secondTarget.hostileCost);
    assert.ok(hostile.state.galactic_heat > friendly.state.galactic_heat);

    const valBeforeIpo = getConsortiumValuation(hostile.state, CAT);
    assert.equal(valBeforeIpo.ipoEligible, true);

    const ipo = launchConsortiumIpo(hostile.state, CAT);
    assert.equal(ipo.success, true);
    assert.ok(ipo.payout >= 25000);
    assert.equal(ipo.state.tycoonEmpire?.ipoPublic, true);

    const tycoonEco = getTycoonAnnualEconomy(ipo.state);
    const expectedDividend = Math.round(
      (firstTarget.annualDividend + secondTarget.annualDividend) * 1.24
    );
    assert.equal(tycoonEco.annualDividend, expectedDividend);

    const afterEco = getAnnualEconomyBreakdown(ipo.state, CAT, false);
    assert.equal(afterEco.assetIncome - baseEco.assetIncome, tycoonEco.annualDividend);

    // Burst overlay detects tycoon acquisition & IPO cleanly
    const acqBurst = resolveOutcomeBurstFromDiff(start, friendly.state, { source: 'activity' }, 1);
    assert.equal(acqBurst?.kind, 'tycoon');
    const ipoBurst = resolveOutcomeBurstFromDiff(hostile.state, ipo.state, { source: 'activity' }, 2);
    assert.equal(ipoBurst?.kind, 'tycoon');
    assert.match(ipoBurst?.title ?? '', /IPO/i);
  });

  it('upgrades Ancestral House Seat, runs Annual Galas, enacts Charters, forges Noble Pacts, and carries empire to heirs', () => {
    const ownedProp = {
      id: 'prop_voss_manor',
      listingId: 'cloud_spire_suite',
      name: 'Voss Sky-Manor',
      planetId: 'coruscant',
      planetName: 'Coruscant',
      tier: 3 as const,
      ownership: 'owned' as const,
      mode: 'residence' as const,
      condition: 95,
      purchaseValue: 58000,
      annualUpkeep: 2900,
      baseAnnualRent: 11200,
      installedFurnishings: [],
      acquiredYear: makeChar().currentYear-1,
      tenantHappiness: 90,
    };
    let s = makeChar({
      age: 34,
      credits: 240000,
      realEstate: {
        properties: [ownedProp],
        primaryPropertyId: ownedProp.id,
        stewardAutoCollect: false,
        lastHouseholdActivityYear: null,
        sharedDinnersHosted: 0,
        totalRentCollected: 0,
      },
    });

    const seat = designateAncestralSeat(s, ownedProp.id);
    assert.equal(seat.success, true);
    assert.equal(seat.state.tycoonEmpire?.ancestralSeatTier, 1);

    const up = upgradeAncestralSeat(seat.state);
    assert.equal(up.success, true);
    assert.equal(up.state.tycoonEmpire?.ancestralSeatTier, 2);

    // Dynasty burst fires on seat tier upgrade
    const dynBurst = resolveOutcomeBurstFromDiff(seat.state, up.state, { source: 'activity' }, 3);
    assert.equal(dynBurst?.kind, 'dynasty');

    const gala = hostDynasticGala(up.state, 'senate');
    assert.equal(gala.success, true);
    const repeatGala = hostDynasticGala(gala.state, 'deals');
    assert.equal(repeatGala.success, false);

    // Back Senate candidates to generate House Clout, then enact Charter & Noble Alliance
    let politics = gala.state;
    for (let i = 0; i < 6; i++) {
      const backed = backSenateCandidate(politics);
      assert.equal(backed.success, true);
      assert.equal(backSenateCandidate(backed.state).success, false);
      politics = {...backed.state, currentYear: backed.state.currentYear + 1, age: backed.state.age + 1};
    }

    const charter = enactCommercialCharter(politics, COMMERCIAL_CHARTERS[0].id);
    assert.equal(charter.success, true);

    const pact = forgeNobleHouseAlliance(charter.state, NOBLE_HOUSES[0].id);
    assert.equal(pact.success, true);

    const ticked = tickTycoonEmpireYear(pact.state);
    assert.ok(
      (ticked.tycoonEmpire?.houseClout ?? 0) > (pact.state.tycoonEmpire?.houseClout ?? 0)
    );

    // Heir inheritance keeps subsidiaries, charters, alliances, seat, and 65% clout
    const heirBase = makeChar({
      id: 'heir_2',
      name: 'Lyra Voss',
      age: 18,
      realEstate: {
        properties: [ownedProp],
        primaryPropertyId: ownedProp.id,
        stewardAutoCollect: false,
        lastHouseholdActivityYear: null,
        sharedDinnersHosted: 0,
        totalRentCollected: 0,
      },
    });
    const inherited = inheritTycoonEmpireForHeir(ticked, heirBase);
    assert.equal(inherited.tycoonEmpire?.ancestralSeatPropertyId, ownedProp.id);
    assert.equal(inherited.tycoonEmpire?.ancestralSeatTier, 2);
    assert.deepEqual(inherited.tycoonEmpire?.enactedCharterIds, [COMMERCIAL_CHARTERS[0].id]);
    assert.deepEqual(inherited.tycoonEmpire?.alliedHouseIds, [NOBLE_HOUSES[0].id]);
  });

  it('runs autonomous NPC adult child marriages, grandchildren births (capped), and betrayal/proxy-raid resolution', () => {
    const parent = makeChar({
      age: 50,
      credits: 90000,
      relationships: [
        {
          id: 'child_1',
          name: 'Dax Voss',
          role: 'Child',
          isChild: true,
          species: 'Human',
          affinity: 85,
          age: 27,
          alive: true,
          married: true,
        },
        {
          id: 'child_2',
          name: 'Talia Voss',
          role: 'Child',
          isChild: true,
          species: 'Human',
          affinity: 80,
          age: 24,
          alive: true,
          married: false,
        },
        {
          id: 'friend_1',
          name: 'Ronan Krell',
          role: 'Friend',
          species: 'Human',
          affinity: 35,
          age: 38,
          alive: true,
        },
      ],
    });

    // Low deterministic rng triggers grandchild birth & child wedding (capped at 2 beats/year)
    const afterAutonomy = tickNpcAutonomyYear(parent, () => 0.05);
    assert.ok(afterAutonomy.relationships.some((r) => r.role === 'Grandchild'));
    assert.equal(
      afterAutonomy.relationships.find((r) => r.id === 'child_2')?.married,
      true
    );

    // Inner-circle betrayal event + post-choice handling
    const betrayalEv = evaluateNpcBetrayalEvent(parent, () => 0.05);
    assert.ok(betrayalEv);
    assert.ok(betrayalEv!.id.startsWith('npc_betrayal__'));

    const exposed = applyNpcBetrayalPostChoice(parent, betrayalEv!.id, 'betrayal_expose');
    assert.equal(
      exposed.relationships.find((r) => r.id === 'friend_1')?.role,
      'Rival'
    );

    const forgiven = applyNpcBetrayalPostChoice(parent, betrayalEv!.id, 'betrayal_confront_forgive');
    assert.equal(
      forgiven.relationships.find((r) => r.id === 'friend_1')?.affinity,
      60
    );

    // Rival proxy raid triggers when player owns a subsidiary
    const magnate = launchSubsidiaryAcquisition(parent, SUBSIDIARY_TARGETS[0].id, 'friendly').state;
    const raidEv = evaluateTycoonRivalEvent(magnate, () => 0.05);
    assert.ok(raidEv);
    assert.ok(raidEv!.id.startsWith('tycoon_proxy_raid_'));
    const afterRaid = applyNpcBetrayalPostChoice(magnate, raidEv!.id, 'tycoon_raid_senate');
    assert.equal(
      afterRaid.tycoonEmpire?.houseClout,
      (magnate.tycoonEmpire?.houseClout ?? 0) + 4
    );
  });

  it('computes Executive Scorecard grades, idempotently awards Legacy Tokens, unlocks perks, and applies them to new lives', () => {
    const rich = makeChar({
      id: 'life_gold_1',
      age: 78,
      credits: 650000,
      peakCredits: 950000,
      highestRankTier: 16,
      generation: 3,
      unlockedRibbonIds: ['r1', 'r2', 'r3', 'r4'],
      tycoonEmpire: {
        consortiumName: 'House Voss Consortium',
        acquiredSubsidiaryIds: [SUBSIDIARY_TARGETS[0].id, SUBSIDIARY_TARGETS[1].id],
        ipoPublic: true,
        ancestralSeatPropertyId: 'prop_voss_manor',
        ancestralSeatTier: 3,
        houseClout: 65,
        enactedCharterIds: [COMMERCIAL_CHARTERS[0].id],
        alliedHouseIds: [NOBLE_HOUSES[0].id],
        backedCandidatesCount: 3,
        totalAcquisitions: 2,
      },
      relationships: [
        { id: 'sp_1', name: 'Nadia Voss', role: 'Spouse', species: 'Human', affinity: 92, age: 74, alive: true, married: true },
        { id: 'ch_1', name: 'Dax Voss', role: 'Child', isChild: true, species: 'Human', affinity: 90, age: 44, alive: true, married: true },
        { id: 'gc_1', name: 'Lyra Voss', role: 'Grandchild', species: 'Human', affinity: 88, age: 16, alive: true },
      ],
      momentum: {
        streak: 8,
        bestStreak: 11,
        shields: 1,
        totalJackpots: 3,
        yearsSinceWindfall: 0,
        lifetimeGambitNet: 18500,
      },
    });

    const scorecard = computeLifeScorecard(rich, CAT);
    assert.equal(scorecard.axes.length, 4);
    assert.ok(['S+', 'S', 'A+'].includes(scorecard.grade));
    assert.ok(scorecard.tokensEarned >= 40);

    let vault = createEmptyLegacyVault();
    const firstRecord = recordCompletedLifeToVault(vault, rich, scorecard);
    assert.equal(firstRecord.newlyAwarded, true);
    vault = firstRecord.vault;
    assert.equal(vault.tokens, scorecard.tokensEarned);

    // Idempotent second call for same life ID does not double-award
    const secondRecord = recordCompletedLifeToVault(vault, rich, scorecard);
    assert.equal(secondRecord.newlyAwarded, false);
    assert.equal(secondRecord.vault.tokens, vault.tokens);

    // Unlock and toggle perk, then apply to fresh character
    const oldMoney = LEGACY_PERKS.find((p) => p.id === 'perk_old_money')!;
    const unlocked = unlockLegacyPerk(vault, oldMoney.id);
    assert.equal(unlocked.success, true);
    assert.ok(unlocked.vault.activePerkIds.includes(oldMoney.id));

    const freshChar = makeChar({ id: 'fresh_heir', credits: 1000 });
    const boosted = applyActiveLegacyPerksToNewLife(freshChar, unlocked.vault);
    assert.equal(boosted.credits, 7500);

    const toggledOff = toggleLegacyPerk(unlocked.vault, oldMoney.id);
    assert.equal(toggledOff.activePerkIds.includes(oldMoney.id), false);
    const unboosted = applyActiveLegacyPerksToNewLife(freshChar, toggledOff);
    assert.equal(unboosted.credits, 1000);
  });

  it('safely dispatches all new v7.5.0 synthesized Web Audio tones in headless environments', () => {
    assert.doesNotThrow(() => {
      playDatapadTone('jackpot');
      playDatapadTone('streak_up');
      playDatapadTone('tycoon_deal');
      playDatapadTone('betrayal');
    });
  });
});
