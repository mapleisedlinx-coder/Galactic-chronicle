import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { BASE_CATALOG } from './catalog';
import { getAnnualEconomyBreakdown, createCharacter } from './engine';
import { checkDiplomaticSummitAccess } from './ageAndRoleGates';
import {
  abrogateActiveTreaty,
  autoResolveDiplomaticSummit,
  commitDiplomaticSummitOutcome,
  createDiplomaticSummitSession,
  ensureDiplomaticSummitState,
  getAllDiplomaticVenues,
  getAllTreatyBlueprints,
  getAllTreatyClauses,
  getAnnualTreatyDividendTotal,
  getDiplomaticVenueForEra,
  getEligibleSummitCounterparts,
  inheritDiplomaticSummitsForHeir,
  playDiplomaticSummitRound,
  renewActiveTreaty,
  tickDiplomaticSummitsOnAgeUp,
} from './diplomaticSummit';
import { ensureReactiveDivergenceState } from './divergenceEngine';
import type { CharacterState } from './types';

function makePoliticalChar(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Senator Mon Organa',
      speciesId: 'human',
      gender: 'female',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      forceSensitive: false,
      startingAge: 32,
    },
    () => 0.45
  );
  return {
    ...base,
    currentJobId: 'republic_senator',
    highestRankTier: 8,
    credits: 50000,
    actionsRemaining: 4,
    stats: {
      ...base.stats,
      charisma: 84,
      intellect: 82,
      morale: 80,
    },
    ...overrides,
  };
}

describe('Diplomatic Summit Mini-Game & Treaty Negotiation System', () => {
  it('loads data-driven venues, treaty blueprints, and modular clauses from JSON', () => {
    const venues = getAllDiplomaticVenues();
    const treaties = getAllTreatyBlueprints();
    const clauses = getAllTreatyClauses();

    assert.ok(venues.length >= 6);
    assert.equal(treaties.length, 8);
    assert.ok(clauses.length >= 10);

    const cwVenue = getDiplomaticVenueForEra('clone_wars');
    assert.equal(cwVenue.planetName, 'Coruscant');
    const nrVenue = getDiplomaticVenueForEra('new_republic');
    assert.equal(nrVenue.planetName, 'Chandrila');
  });

  it('enforces high-ranking political & senatorial career gates cleanly', () => {
    const civilianLow = makePoliticalChar({
      currentJobId: 'moisture_farmer',
      highestRankTier: 2,
      factionRep: { galactic_republic: 15 },
    });
    assert.equal(checkDiplomaticSummitAccess(civilianLow, BASE_CATALOG).allowed, false);

    const youth = makePoliticalChar({ age: 15, highestRankTier: 6 });
    assert.equal(checkDiplomaticSummitAccess(youth, BASE_CATALOG).allowed, false);

    // Tier 5 political/senatorial career unlocks summit access
    const tier5Senator = makePoliticalChar({
      currentJobId: 'republic_senator',
      highestRankTier: 5,
    });
    assert.equal(checkDiplomaticSummitAccess(tier5Senator, BASE_CATALOG).allowed, true);

    // Tier 7 senior leadership unlocks summit access
    const tier7Leader = makePoliticalChar({
      currentJobId: 'fleet_admiral',
      highestRankTier: 7,
    });
    assert.equal(checkDiplomaticSummitAccess(tier7Leader, BASE_CATALOG).allowed, true);
  });

  it('runs a full 4-round summit with crisis countering, commits treaty, upgrades diplomacy, lifts siege, and boosts Canon Divergence', () => {
    const senator = makePoliticalChar({
      activeSieges: [
        {
          id: 'siege_christophsis',
          planetId: 'christophsis',
          planetName: 'Christophsis',
          attackerFactionId: 'cis',
          defenderFactionId: 'galactic_republic',
          intensity: 3,
          warfrontProgress: 48,
          blockadeActive: true,
          startedYear: -21,
          yearsActive: 1,
        },
      ],
    });

    const counterparts = getEligibleSummitCounterparts(senator, BASE_CATALOG);
    assert.ok(counterparts.length >= 2, 'Should list active era diplomatic counterparts');
    const cisCounterpart = counterparts.find((c) => c.faction.id === 'cis') ?? counterparts[0];

    const created = createDiplomaticSummitSession(
      senator,
      BASE_CATALOG,
      cisCounterpart.faction.id,
      'armistice_demilitarization_charter',
      ['neutral_zone', 'prisoner_exchange', 'senate_oversight'],
      () => 0.4
    );
    assert.equal(created.error, null);
    assert.ok(created.session);

    let session = created.session!;
    assert.equal(session.round, 1);
    assert.equal(session.selectedClauseIds.length, 3);

    // Play Round 1 with the exact crisis counter tactic
    const counterTactic = session.currentCrisis.counterTactic === 'executive_force_command'
      ? 'principled_persuasion'
      : session.currentCrisis.counterTactic;
    const r1 = playDiplomaticSummitRound(session, counterTactic, senator, BASE_CATALOG, () => 0.5);
    assert.equal(r1.error, null);
    assert.equal(r1.session.roundLog.length, 1);

    // Auto-resolve remaining rounds cleanly
    session = autoResolveDiplomaticSummit(r1.session, senator, BASE_CATALOG, () => 0.55);
    assert.notEqual(session.status, 'in_progress');
    assert.ok(
      session.status === 'ratified' || session.status === 'historic_accord',
      `High-charisma senator countering crises should ratify treaty (got ${session.status})`
    );

    const committed = commitDiplomaticSummitOutcome(senator, BASE_CATALOG, session, () => 0.5);
    assert.equal(committed.success, true);
    assert.ok(committed.ratifiedTreaty);

    const next = committed.state;
    const ds = ensureDiplomaticSummitState(next);
    assert.equal(ds.activeTreaties.length, 1);
    assert.equal(ds.summitsHostedThisYear, 1);
    assert.equal(getAnnualTreatyDividendTotal(next),0);assert.equal(committed.ratifiedTreaty?.annualDividend,0);

    // Diplomatic posture upgraded & active siege between CIS and Republic lifted by armistice
    if (cisCounterpart.faction.id === 'cis') {
      assert.equal(next.galacticState?.diplomaticPacts?.cis, 'ceasefire');
      assert.equal(next.activeSieges?.length, 0);
    }

    // The valid negotiated accord remains a political fact, not a private income faucet.
    const ecoBefore = getAnnualEconomyBreakdown(senator, BASE_CATALOG);
    const ecoAfter = getAnnualEconomyBreakdown(next, BASE_CATALOG);
    assert.equal(ecoBefore.receipt.lines.some(l=>l.sourceId==='treaty-dividend'),false);
    assert.equal(ecoAfter.receipt.lines.some(l=>l.sourceId==='treaty-dividend'),false);
    assert.equal(ecoAfter.milestoneStipend,ecoBefore.milestoneStipend);

    // Linked Canon Divergence thread receives pressure
    const divThread = ensureReactiveDivergenceState(next).threads.find(
      (t) => t.id === 'diplomatic_reform'
    )!;
    assert.ok(divThread.progress > 0, 'Ratifying Armistice Charter should boost diplomatic_reform thread');
  });

  it('supports renewing, abrogating, ticking treaty expirations, and dynastic heir inheritance', () => {
    const senator = makePoliticalChar({ highestRankTier: 10 });
    const counterparts = getEligibleSummitCounterparts(senator, BASE_CATALOG);
    const target = counterparts[0];

    const created = createDiplomaticSummitSession(
      senator,
      BASE_CATALOG,
      target.faction.id,
      'hyperlane_free_trade_accord',
      ['tariff_reciprocity', 'bacta_quota'],
      () => 0.35
    );
    assert.ok(created.session);
    const resolved = autoResolveDiplomaticSummit(created.session!, senator, BASE_CATALOG, () => 0.4);
    const forcedRatified = { ...resolved, status: 'ratified' as const };
    const committed = commitDiplomaticSummitOutcome(senator, BASE_CATALOG, forcedRatified, () => 0.4);
    assert.equal(committed.success, true);

    const treatyId = committed.ratifiedTreaty!.id;
    const initialRem = committed.ratifiedTreaty!.remainingYears!;

    // Renew adds +6 years
    const renewed = renewActiveTreaty(committed.state, BASE_CATALOG, treatyId);
    assert.equal(renewed.success, true);
    assert.equal(
      ensureDiplomaticSummitState(renewed.state).activeTreaties[0].remainingYears,
      initialRem + 6
    );

    // Inheritance carries treaties with >=3 years remaining at 65% dynastic dividend
    const inherited = inheritDiplomaticSummitsForHeir(renewed.state);
    assert.ok(inherited);
    assert.equal(inherited!.activeTreaties.length, 1);
    assert.equal(inherited!.activeTreaties[0].inherited, true);

    // Ticking down to 0 expires treaty and creates Chronicle entry
    const almostExpired: CharacterState = {
      ...renewed.state,
      diplomaticSummitState: {
        ...ensureDiplomaticSummitState(renewed.state),
        activeTreaties: [
          {
            ...ensureDiplomaticSummitState(renewed.state).activeTreaties[0],
            remainingYears: 1,
          },
        ],
      },
    };
    const ticked = tickDiplomaticSummitsOnAgeUp(almostExpired, almostExpired.currentYear + 1, almostExpired.age + 1);
    assert.equal(ticked.diplomaticSummitState?.activeTreaties.length, 0);
    assert.equal(ticked.expiredChronicleEntries.length, 1);

    // Abrogation removes treaty and penalizes rep
    const repBefore = renewed.state.factionRep[target.faction.id] ?? 0;
    const abrogated = abrogateActiveTreaty(renewed.state, treatyId);
    assert.equal(abrogated.success, true);
    assert.equal(ensureDiplomaticSummitState(abrogated.state).activeTreaties.length, 0);
    assert.ok((abrogated.state.factionRep[target.faction.id] ?? 0) < repBefore);
  });
});
