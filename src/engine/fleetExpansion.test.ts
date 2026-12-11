import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  acquireTaskForceShip,
  ageUpYear,
  buildInheritedSystems2To7ForChild,
  checkFactionRequisitionEligibility,
  clearResolvedBattle,
  commissionFleetCommand,
  computeFleetAggregateModifiers,
  computeFleetCombatPower,
  computeFleetComplementCount,
  computeFleetRepairCost,
  createCharacter,
  dismissFleetOfficer,
  executeFleetOperation,
  getAnnualSystems2To7Economy,
  getAvailableOfficerCandidates,
  getEffectiveMaxWingmen,
  getFleetCatalogData,
  getFleetHullById,
  getFleetHullCatalogForEra,
  getFleetLoadouts,
  getFleetPatrolDirectives,
  getFleetQuickSorties,
  getFleetTacticalTheaters,
  hydrateCatalogForEra,
  installFleetLoadout,
  promoteEscortToFlagship,
  recruitFleetOfficer,
  recruitSquadronWingman,
  renameFleetCallsign,
  repairFleetDrydock,
  repairSingleEscortHull,
  resolveBattlePrizeDecision,
  resolveTacticalBattlePhase,
  scrapTaskForceEscort,
  setFleetPatrolDirective,
  startTacticalNavalBattle,
} from './engine';

function fixedRng(val: number): () => number {
  return () => val;
}

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

test('Fleet Expansion: data catalog, flagship purchase/requisition, task force escorts, flagship promotion, and complement sync', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  const data = getFleetCatalogData();
  assert.ok(data.hulls.length >= 15, 'Expected rich era-authentic hull catalog');
  assert.equal(getFleetLoadouts().length, 13, 'Expected 13 modular subsystems across 3 bays');
  assert.equal(getFleetPatrolDirectives().length, 5, 'Expected 5 patrol directives');
  assert.equal(getFleetQuickSorties().length, 5, 'Expected 5 quick sorties');
  assert.equal(getFleetTacticalTheaters().length, 4, 'Expected 4 tactical battle theaters');

  let state = createCharacter(
    catalog,
    {
      name: 'Gial Ackbar',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 28,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  state = {
    ...state,
    credits: 350000,
    factionRep: { ...state.factionRep, rebel_alliance: 75 },
  };

  // Commission initial flagship via discounted Faction Requisition
  const xwingHull = getFleetHullById('xwing_rogue_squadron')!;
  const reqInfo = checkFactionRequisitionEligibility(state, xwingHull);
  assert.equal(reqInfo.eligible, true);
  assert.ok(reqInfo.cost < xwingHull.cost);

  const comm = commissionFleetCommand(state, 'xwing_rogue_squadron', 'Red Group', 'requisitioned');
  assert.equal(comm.success, true);
  state = comm.state;
  assert.equal(state.fleetCommand?.callsign, 'Red Group');

  // Rename flagship
  const ren = renameFleetCallsign(state, 'Phoenix Wing');
  assert.equal(ren.success, true);
  state = ren.state;
  assert.equal(state.fleetCommand?.callsign, 'Phoenix Wing');

  const basePower = computeFleetCombatPower(state);
  const baseComplement = computeFleetComplementCount(state);

  // Add a purchased corvette & a requisitioned capital cruiser into the Task Force
  const addCorvette = acquireTaskForceShip(state, 'cr90_corellian_corvette', 'purchased', 'Tantive IV');
  assert.equal(addCorvette.success, true);
  state = addCorvette.state;

  const addCruiser = acquireTaskForceShip(state, 'mc80_mon_cal_cruiser', 'requisitioned', 'Home One');
  assert.equal(addCruiser.success, true);
  state = addCruiser.state;

  assert.equal(state.fleetCommand?.escortShips?.length, 2);
  assert.ok(computeFleetCombatPower(state) > basePower + 40);
  assert.equal(computeFleetComplementCount(state), baseComplement + 2);

  // Promote MC80 escort to active Flagship
  const mc80Escort = state.fleetCommand!.escortShips!.find((e) => e.hullId === 'mc80_mon_cal_cruiser')!;
  const promoted = promoteEscortToFlagship(state, mc80Escort.id);
  assert.equal(promoted.success, true);
  state = promoted.state;
  assert.equal(state.fleetCommand?.hullId, 'mc80_mon_cal_cruiser');
  assert.equal(state.fleetCommand?.callsign, 'Home One');
  assert.equal(state.fleetCommand?.escortShips?.length, 2);

  // Scrap one escort for salvage credits
  const scrapTarget = state.fleetCommand!.escortShips![0];
  const preScrapCredits = state.credits;
  const scrapped = scrapTaskForceEscort(state, scrapTarget.id);
  assert.equal(scrapped.success, true);
  state = scrapped.state;
  assert.ok(state.credits > preScrapCredits);
  assert.equal(state.fleetCommand?.escortShips?.length, 1);

  // Era filtering returns era-appropriate ships
  const cloneWarsHulls = getFleetHullCatalogForEra('clone_wars');
  assert.ok(cloneWarsHulls.some((h) => h.id === 'venator_flagship'));
});

test('Fleet Expansion: named bridge officers, drydock modular loadouts, repairs, patrols, and annual tick', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let state = createCharacter(
    catalog,
    {
      name: 'Wedge Antilles',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 26,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  state = { ...state, credits: 300000 };
  state = commissionFleetCommand(state, 'mc80_mon_cal_cruiser', 'Liberty', 'purchased').state;
  state = acquireTaskForceShip(state, 'nebulon_b_frigate', 'purchased', 'Redemption').state;

  const powerBeforeStaff = computeFleetCombatPower(state);
  const candidates = getAvailableOfficerCandidates(state);
  assert.equal(candidates.length, 4, 'Expected 4 role candidates');

  // Hire Chief Engineer & Tactician
  const engineer = candidates.find((c) => c.role === 'chief_engineer')!;
  const tactician = candidates.find((c) => c.role === 'tactician')!;
  state = recruitFleetOfficer(state, engineer.id).state;
  state = recruitFleetOfficer(state, tactician.id).state;
  assert.equal(state.fleetCommand?.officers?.length, 2);
  assert.ok(computeFleetCombatPower(state) > powerBeforeStaff);

  // Install modular loadouts (weapons + flightDeck)
  const maxBeforeDeck = getEffectiveMaxWingmen(state.fleetCommand!);
  const instIon = installFleetLoadout(state, 'ion_cannon_batteries');
  assert.equal(instIon.success, true);
  state = instIon.state;

  const instHangar = installFleetLoadout(state, 'expanded_hangar_bays');
  assert.equal(instHangar.success, true);
  state = instHangar.state;
  assert.equal(getEffectiveMaxWingmen(state.fleetCommand!), maxBeforeDeck + 2);

  // Buying another weapons loadout then swapping back to owned Ion Cannons costs 0 cr
  state = installFleetLoadout(state, 'heavy_turbolaser_arrays').state;
  const creditsBeforeSwap = state.credits;
  const swapBack = installFleetLoadout(state, 'ion_cannon_batteries');
  assert.equal(swapBack.success, true);
  assert.equal(swapBack.state.credits, creditsBeforeSwap, 'Owned loadout swap should be free');
  state = swapBack.state;

  // Recruit wingman up to expanded cap
  const wingRes = recruitSquadronWingman(state);
  assert.equal(wingRes.success, true);
  state = wingRes.state;

  // Quick sortie awards officer XP & battle record
  const sortieRes = executeFleetOperation(state, 'corsair_interdiction', fixedRng(0.8));
  assert.equal(sortieRes.success, true);
  state = sortieRes.state;
  assert.ok((state.fleetCommand?.officers?.[0]?.xp ?? 0) > 0);
  assert.ok(state.fleetCommand!.readiness < 100);

  // Drydock repair restores readiness & escort integrity with engineer discount
  state = {
    ...state,
    fleetCommand: {
      ...state.fleetCommand!,
      escortShips: state.fleetCommand!.escortShips!.map((e) => ({ ...e, integrity: 60 })),
    },
  };
  const quote = computeFleetRepairCost(state);
  assert.ok(quote.totalCost > 0);
  assert.ok(quote.discountPct > 0, 'Chief Engineer should apply a repair discount');

  const singleRepair = repairSingleEscortHull(state, state.fleetCommand!.escortShips![0].id);
  assert.equal(singleRepair.success, true);
  assert.equal(singleRepair.state.fleetCommand!.escortShips![0].integrity, 100);

  const fullRepair = repairFleetDrydock(state);
  assert.equal(fullRepair.success, true);
  state = fullRepair.state;
  assert.equal(state.fleetCommand?.readiness, 100);
  assert.equal(state.fleetCommand?.escortShips?.[0]?.integrity, 100);

  // Passive Sector Patrol generates annual income in economy & ageUpYear
  const patrolRes = setFleetPatrolDirective(state, 'anti_piracy_sweep', 'Corellia');
  assert.equal(patrolRes.success, true);
  state = patrolRes.state;
  const eco = getAnnualSystems2To7Economy(state);
  assert.ok(eco.fleetPatrolIncome > 0, 'Active patrol should produce positive annual patrol income');
  assert.ok(computeFleetAggregateModifiers(state).upkeepDiscountPct > 0);

  const aged = ageUpYear(state, catalog, fixedRng(0.6));
  assert.ok(aged.fleetCommand?.officerRecruitPool?.length === 4);

  // Dismiss an officer
  const dismissed = dismissFleetOfficer(state, engineer.id);
  assert.equal(dismissed.success, true);
  assert.equal(dismissed.state.fleetCommand?.officers?.length, 1);
});

test('Fleet Expansion: 3-phase tactical naval battle, prize capture/scrap, withdrawal, and physical-only inheritance', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let state = createCharacter(
    catalog,
    {
      name: 'Thrawn Vane',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'galactic_empire',
      startingAge: 32,
      homeworld: 'Coruscant',
    },
    fixedRng(0.5)
  );
  state = {
    ...state,
    credits: 400000,
    stats: { ...state.stats, combat: 85, intellect: 90 },
  };
  state = commissionFleetCommand(state, 'imperial_star_destroyer', 'Chimaera', 'purchased').state;
  state = acquireTaskForceShip(state, 'arquitens_light_cruiser', 'purchased', 'Vigilant').state;
  state = installFleetLoadout(state, 'ion_cannon_batteries').state;
  state = installFleetLoadout(state, 'tractor_beam_projectors').state;

  // Start major tactical battle
  const started = startTacticalNavalBattle(state, 'pirate_armada_clash', catalog, fixedRng(0.4));
  assert.equal(started.success, true);
  state = started.state;
  assert.equal(state.fleetCommand?.activeBattle?.phase, 1);

  // Step through Phases 1 -> 2 -> 3 targeting Ion Disable + Prize Capture
  const pwr = computeFleetCombatPower(state);
  const p1 = resolveTacticalBattlePhase(state, 'hyper_ambush', pwr, fixedRng(0.75));
  assert.equal(p1.success, true);
  state = p1.state;
  assert.equal(state.fleetCommand?.activeBattle?.phase, 2);

  const p2 = resolveTacticalBattlePhase(state, 'ion_boarding_run', pwr, fixedRng(0.75));
  assert.equal(p2.success, true);
  state = p2.state;
  assert.equal(state.fleetCommand?.activeBattle?.phase, 3);

  // Low rng for capture check (rng*100 <= captureChance) -> high power ensures victory + prize offer!
  const p3 = resolveTacticalBattlePhase(state, 'prize_capture_push', pwr, fixedRng(0.15));
  assert.equal(p3.success, true);
  state = p3.state;
  assert.equal(state.fleetCommand?.activeBattle?.phase, 4);
  assert.equal(state.fleetCommand?.activeBattle?.outcome, 'victory');
  assert.ok(state.fleetCommand?.activeBattle?.prizeOffer, 'Expected disabled prize vessel offer');

  // Test Scrap branch on copy
  const scrapBranch = resolveBattlePrizeDecision(state, 'scrap');
  assert.equal(scrapBranch.success, true);
  assert.ok(scrapBranch.state.credits > state.credits);

  // Test Capture branch on main state
  const preEscorts = state.fleetCommand?.escortShips?.length ?? 0;
  const captured = resolveBattlePrizeDecision(state, 'capture');
  assert.equal(captured.success, true);
  state = captured.state;
  assert.equal(state.fleetCommand?.escortShips?.length, preEscorts + 1);
  assert.equal(state.fleetCommand?.battleStats?.shipsCaptured, 1);

  state = clearResolvedBattle(state).state;
  assert.equal(state.fleetCommand?.activeBattle, null);

  // Physical-only inheritance transfers flagship + escorts + loadouts, resets officers/patrol/stats
  const cand = getAvailableOfficerCandidates(state)[0];
  state = recruitFleetOfficer(state, cand.id).state;
  state = setFleetPatrolDirective(state, 'blockade_duty', 'Coruscant').state;

  const inherited = buildInheritedSystems2To7ForChild(state);
  assert.ok(inherited.fleetCommand, 'Expected heirloom flagship transfer');
  assert.equal(inherited.fleetCommand?.escortShips?.length, preEscorts + 1);
  assert.equal(inherited.fleetCommand?.escortShips?.[0]?.integrity, 100);
  assert.equal(inherited.fleetCommand?.officers?.length, 0);
  assert.equal(inherited.fleetCommand?.patrol?.directiveId, 'standby_reserve');
  assert.equal(inherited.fleetCommand?.battleStats?.shipsCaptured, 0);
  assert.equal(inherited.fleetCommand?.loadouts?.weapons, 'ion_cannon_batteries');
});
