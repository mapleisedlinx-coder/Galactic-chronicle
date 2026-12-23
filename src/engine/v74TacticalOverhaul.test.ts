import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { CharacterState } from './types';
import { BASE_CATALOG } from './catalog';
import {
  NEMESIS_GRUDGE_TIERS,
  NEMESIS_REFIT_CATALOG,
  applyMilitaryBattleOutcome,
  awardCampaignVictoryRibbon,
  commissionFleetCommand,
  commitFleetTacticalBattleOutcome,
  computeFleetTacticalBreakdown,
  computeFleetTacticalModifiers,
  computeMilitaryTacticalBreakdown,
  createCharacter,
  createMilitaryBattleSession,
  declineWartimeSurpriseEngagement,
  escalateNemesisAdmiral,
  findEligibleAmbushNemesis,
  getAllCampaignVictoryRibbons,
  getAvailableMilitaryDeployments,
  hydrateCatalogForEra,
  recruitFleetOfficer,
  rollWartimeSurpriseEngagement,
  seedFleetTacticalSimulation,
} from './engine';
import { buildInheritedChronicleSystemsForChild } from './chronicleSystems';
import { getAvailableOfficerCandidates } from './fleetExpansion';
import { getFlagshipUnit } from './spaceRtsEngine';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

async function createAdmiralState(overrides?: Partial<CharacterState>) {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const base = createCharacter(catalog, {
    name: 'Varek Antilles',
    speciesId: 'human',
    homeworld: 'Corellia',
    factionId: 'galactic_republic',
    eraId: 'clone_wars',
    forceSensitive: false,
    startingAge: 28,
    startingYear: -22,
  });
  const admiralJob = catalog.jobs.find((j) => j.id === 'rep_admiral') ?? catalog.jobs[0];
  let state: CharacterState = {
    ...base,
    age: 28,
    credits: 600_000,
    actionsRemaining: 4,
    maxActionsPerYear: 4,
    currentJobId: admiralJob.id,
    highestRankTier: Math.max(12, admiralJob.rankTier),
    factionRep: { ...base.factionRep, [base.factionId]: 65 },
    stats: {
      ...base.stats,
      combat: 50,
      intellect: 50,
      charisma: 60,
    },
    ...overrides,
  };

  const commissioned = commissionFleetCommand(state, 'venator_flagship', 'Resolute', 'purchased');
  assert.equal(commissioned.success, true, commissioned.message);
  state = commissioned.state;

  return { state, catalog };
}

test('v7.4.0: Personal stats, Ship Interior upgrades, and Bridge Officers scale live RTS simulation & match breakdown', async () => {
  const { state: baseState, catalog } = await createAdmiralState();
  const baseSeed = seedFleetTacticalSimulation(baseState, 'pirate_armada_clash', catalog);
  assert.ok(baseSeed);

  const baseFlagship = getFlagshipUnit(baseSeed.rtsState.units, 'allied')!;
  const baseBreakdown = computeFleetTacticalBreakdown(baseState, 'pirate_armada_clash', catalog)!;
  assert.equal(baseSeed.breakdown.alliedEffectivePower, baseBreakdown.alliedEffectivePower);

  // Boost Combat/Intellect stats, upgrade Ship Interior Cockpit/Engineering/Cargo, staff stations, and hire officers
  const flagshipId = catalog.starships[0]?.id ?? 'delta7_aethersprite';
  let boostedState: CharacterState = {
    ...baseState,
    ownedStarshipIds: [flagshipId],
    stats: { ...baseState.stats, combat: 95, intellect: 95 },
    shipCrew: [
      { id: 'c1', name: 'Airen Cracken', role: 'Pilot', species: 'Human', hiredYear: -24, annualUpkeep: 400, bonusType: 'intellect_check', bonusValue: 2, summary: 'Ace hyperlane pilot.' },
      { id: 'c2', name: 'Jax Pavan', role: 'Gunner', species: 'Human', hiredYear: -24, annualUpkeep: 400, bonusType: 'combat_check', bonusValue: 2, summary: 'Precision battery gunner.' },
      { id: 'c3', name: 'T7-O1', role: 'Engineer', species: 'Droid', hiredYear: -24, annualUpkeep: 300, bonusType: 'all_checks', bonusValue: 1, summary: 'Reactor specialist.' },
    ],
    shipInterior: {
      ...baseState.shipInterior!,
      roomTiers: {
        cockpit: 2 as const,
        engineering: 2 as const,
        cargo_hold: 2 as const,
      },
      dutyStations: {
        pilot: 'crew:c1',
        gunner: 'crew:c2',
        chief_engineer: 'crew:c3',
      },
    },
  };

  for (const cand of getAvailableOfficerCandidates(boostedState).slice(0, 3)) {
    const hired = recruitFleetOfficer(boostedState, cand.id);
    if (hired.success) {
      boostedState = hired.state;
    }
  }

  const boostedMods = computeFleetTacticalModifiers(boostedState, catalog);
  const baseMods = computeFleetTacticalModifiers(baseState, catalog);
  assert.ok(boostedMods.combatStatFirepowerPct > baseMods.combatStatFirepowerPct);
  assert.ok(boostedMods.intellectCpBonus > baseMods.intellectCpBonus);
  assert.ok(boostedMods.shipDeckAttackPct > 0);
  assert.ok(boostedMods.shipDeckDefensePct > 0);
  assert.ok(boostedMods.startingCp > baseMods.startingCp);

  const boostedSeed = seedFleetTacticalSimulation(boostedState, 'pirate_armada_clash', catalog);
  assert.ok(boostedSeed);
  const boostedFlagship = getFlagshipUnit(boostedSeed.rtsState.units, 'allied')!;

  assert.ok(
    boostedFlagship.damage > baseFlagship.damage,
    `Expected flagship damage ${boostedFlagship.damage} > baseline ${baseFlagship.damage}`
  );
  assert.ok(
    boostedFlagship.shieldArcs!.maxPerArc > baseFlagship.shieldArcs!.maxPerArc,
    'Shield arcs should scale up with Ship Interior defense & Chief Engineer'
  );
  assert.ok(
    boostedSeed.rtsState.commandPoints > baseSeed.rtsState.commandPoints,
    'Starting CP should scale with Intellect & Tactician'
  );
  assert.ok(
    boostedSeed.breakdown.alliedEffectivePower > baseSeed.breakdown.alliedEffectivePower,
    'Allied effective power projection should increase'
  );
});

test('v7.4.0: Nemesis Admirals escalate across 4 Grudge Tiers, equip refits, pay bounties, and reset on heir succession', async () => {
  const { state: startState, catalog } = await createAdmiralState();
  let state = startState;

  const commander = 'Admiral Trench';
  // Escalate 1 -> 2 -> 3 -> 4
  const esc1 = escalateNemesisAdmiral(state, commander, state.factionId, 'victory', 'Invincible');
  assert.equal(esc1.newTier, 1);
  assert.equal(esc1.entry.refits?.length ?? 0, 0);

  const esc2 = escalateNemesisAdmiral(esc1.state, commander, state.factionId, 'victory', 'Invincible');
  assert.equal(esc2.newTier, 2);
  assert.equal(esc2.entry.refits?.length, 1);

  const esc3 = escalateNemesisAdmiral(esc2.state, commander, state.factionId, 'defeat', 'Invincible');
  assert.equal(esc3.newTier, 3);
  assert.equal(esc3.entry.refits?.length, 2);

  const esc4 = escalateNemesisAdmiral(esc3.state, commander, state.factionId, 'victory', 'Invincible');
  assert.equal(esc4.newTier, 4);
  assert.equal(NEMESIS_GRUDGE_TIERS[esc4.newTier].title, 'Iron Nemesis');
  assert.equal(esc4.entry.refits?.length, 3);
  state = esc4.state;

  // Verify RTS enemy seeding actually applies the Nemesis escalation & refits
  const baseSeed = seedFleetTacticalSimulation(startState, 'pirate_armada_clash', catalog, {
    preferredNemesisName: 'Unseen Pirate',
  })!;
  const nemSeed = seedFleetTacticalSimulation(state, 'pirate_armada_clash', catalog, {
    preferredNemesisName: commander,
  })!;

  assert.equal(nemSeed.nemesis.grudgeTier, 4);
  assert.equal(nemSeed.nemesis.tierTitle, 'Iron Nemesis');
  assert.equal(nemSeed.nemesis.refits.length, 3);
  for (const id of nemSeed.nemesis.refits) {
    assert.ok(NEMESIS_REFIT_CATALOG[id]);
  }
  const baseEnemyCap = getFlagshipUnit(baseSeed.rtsState.units, 'enemy')!;
  const nemEnemyCap = getFlagshipUnit(nemSeed.rtsState.units, 'enemy')!;
  assert.ok(
    nemEnemyCap.maxHp > baseEnemyCap.maxHp,
    `Tier 4 Nemesis flagship hull (${nemEnemyCap.maxHp}) should exceed baseline (${baseEnemyCap.maxHp})`
  );

  // Defeat Nemesis in RTS and verify bounty payout + escalation report
  const wonRts = {
    ...nemSeed.rtsState,
    won: true,
    enemyShipsDestroyed: 4,
    hardpointsDestroyed: 3,
    units: nemSeed.rtsState.units.map((u) =>
      u.side === 'enemy' ? { ...u, hp: 0, alive: false } : u
    ),
  };
  const outcome = commitFleetTacticalBattleOutcome(state, wonRts, nemSeed.context, catalog);
  assert.equal(outcome.success, true, outcome.message);
  assert.ok(outcome.report?.nemesisEscalation);
  assert.equal(outcome.report!.nemesisEscalation!.bountyAwarded, NEMESIS_GRUDGE_TIERS[4].bountyCredits);
  assert.ok(outcome.report?.earnedRibbon);
  assert.equal(outcome.report!.earnedRibbon!.nemesisDefeated, true);

  // Verify Nemesis ledger resets on heir succession
  const childSys = buildInheritedChronicleSystemsForChild(
    outcome.state,
    {
      eraId: outcome.state.eraId,
      factionId: outcome.state.factionId,
      currentYear: outcome.state.currentYear + 1,
      age: 18,
      stats: outcome.state.stats,
      forceSensitive: false,
      forceAlignment: 0,
    },
    catalog
  );
  assert.equal(childSys.nemesisLedger.length, 0);
});

test('v7.4.0: Tier 2+ Nemesis triggers surprise Fleet Ambush at 0 AP and honors decline cooldown', async () => {
  const { state: startState, catalog } = await createAdmiralState();
  let state = escalateNemesisAdmiral(startState, 'Commodore Krell', startState.factionId, 'victory', 'Iron Maw').state;
  state = escalateNemesisAdmiral(state, 'Commodore Krell', state.factionId, 'victory', 'Iron Maw').state;
  // Advance currentYear past ambushReadyYear (+2 yrs)
  state = { ...state, currentYear: state.currentYear + 3 };

  const eligible = findEligibleAmbushNemesis(state);
  assert.ok(eligible, 'Tier 2 Nemesis past cooldown should be eligible for ambush');

  const surprise = rollWartimeSurpriseEngagement(state, catalog, () => 0.05);
  assert.ok(surprise, 'Low RNG roll should trigger wartime surprise');
  assert.equal(surprise.isFleetNemesisAmbush, true);
  assert.equal(surprise.nemesisName, 'Commodore Krell');
  assert.equal(surprise.nemesisGrudgeTier, 2);

  // Ambush fight should preserve annual AP and lastMajorBattleYear
  const apBefore = state.actionsRemaining;
  const ambushSeed = seedFleetTacticalSimulation(state, surprise.fleetTheaterId ?? 'pirate_armada_clash', catalog, {
    preferredNemesisName: surprise.nemesisName,
    isNemesisAmbush: true,
  })!;
  const wonRts = {
    ...ambushSeed.rtsState,
    won: true,
    enemyShipsDestroyed: 2,
    hardpointsDestroyed: 1,
    units: ambushSeed.rtsState.units.map((u) => (u.side === 'enemy' ? { ...u, hp: 0, alive: false } : u)),
  };
  const ambushCommit = commitFleetTacticalBattleOutcome(state, wonRts, ambushSeed.context, catalog);
  assert.equal(ambushCommit.success, true, ambushCommit.message);
  assert.equal(ambushCommit.state.actionsRemaining, apBefore, 'Nemesis ambush must cost 0 AP');
  assert.notEqual(
    ambushCommit.state.fleetCommand?.lastMajorBattleYear,
    state.currentYear,
    'Nemesis ambush should not consume annual major battle slot'
  );

  // Declining surprise pushes cooldown
  const declined = declineWartimeSurpriseEngagement(state, surprise);
  const afterDecline = declined.chronicleSystems!.nemesisLedger.find((n) => n.name === 'Commodore Krell')!;
  assert.equal(afterDecline.ambushReadyYear, state.currentYear + 2);
});

test('v7.4.0: Sector Campaign Victory Ribbons award, upgrade, and merge across Fleet, Space, and Ground theaters', async () => {
  const { state: startState, catalog } = await createAdmiralState();
  const dep = getAvailableMilitaryDeployments(startState, catalog, 'space')[0];
  assert.ok(dep);

  const session = createMilitaryBattleSession(startState, dep, catalog);
  const milBreakdown = computeMilitaryTacticalBreakdown(startState, session, catalog);
  assert.ok(milBreakdown.rows.length >= 4);
  assert.ok(milBreakdown.oddsPct >= 15 && milBreakdown.oddsPct <= 92);

  // Win Military space engagement
  const wonSession = {
    ...session,
    outcome: 'victory' as const,
    playerIntegrity: Math.round(session.playerMaxIntegrity * 0.9),
    enemyIntegrity: 0,
  };
  const milResult = applyMilitaryBattleOutcome(startState, wonSession, catalog);
  assert.ok(milResult.summary.earnedRibbon);
  assert.equal(milResult.summary.earnedRibbon!.theater, 'space');
  assert.equal(milResult.summary.earnedRibbon!.decisive, true);

  // Win Fleet Command battle too
  const fleetSeed = seedFleetTacticalSimulation(milResult.state, 'planetary_blockade_assault', catalog)!;
  const fleetWonRts = {
    ...fleetSeed.rtsState,
    won: true,
    enemyShipsDestroyed: 3,
    hardpointsDestroyed: 2,
    units: fleetSeed.rtsState.units.map((u) => (u.side === 'enemy' ? { ...u, hp: 0, alive: false } : u)),
  };
  const fleetResult = commitFleetTacticalBattleOutcome(milResult.state, fleetWonRts, fleetSeed.context, catalog);
  assert.equal(fleetResult.success, true, fleetResult.message);
  assert.ok(fleetResult.report?.earnedRibbon);
  assert.equal(fleetResult.report!.earnedRibbon!.theater, 'fleet');

  const merged = getAllCampaignVictoryRibbons(fleetResult.state);
  assert.equal(merged.length, 2, 'Should unify both Space and Fleet Campaign Victory Ribbons');

  // Verify duplicate sector+theater victory upgrades decisive/nemesisDefeated flags instead of duplicating
  const upgraded = awardCampaignVictoryRibbon(merged, {
    sectorName: merged[0].sectorName,
    theater: merged[0].theater,
    battleTitle: 'Second Siege',
    yearEarned: startState.currentYear + 1,
    ageEarned: startState.age + 1,
    nemesisDefeated: true,
    decisive: true,
  });
  assert.equal(upgraded.isNew, false);
  assert.equal(upgraded.ribbons.length, 2);
  assert.equal(upgraded.awarded.nemesisDefeated, true);
});
