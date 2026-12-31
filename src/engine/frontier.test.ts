import {getTravelCost} from './simulation/travel';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  abandonSmugglingContract,
  acceptSmugglingContract,
  acquireVenueBusiness,
  getVenuePurchaseOffer,
  transferBusinessCapital,
  ageUpYear,
  applyForJob,
  commitPlayableSabaccResult,
  commitPlayableSwoopResult,
  commitShadowAuctionOutcome,
  computeRouteAdjustedFare,
  createCharacter,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveHyperspaceEncounterView,
  getActivePersonalArcView,
  getAvailableSmugglingContracts,
  getAvailableStarshipsForEra,
  getCabinAmenities,
  getCrewBanterDispatch,
  getEligiblePersonalArcs,
  getHyperlaneRoutes,
  getLegacyPosterSummary,
  getMaxActiveContracts,
  getSeasonalAuctionLot,
  hostCrewLoungeEvening,
  hydrateCatalogForEra,
  initiateHyperspaceVoyage,
  installCabinAmenity,
  meetLocalNeighbor,
  migrateCharacterState,
  purchaseStarship,
  renameFlagship,
  resolveHyperspaceEncounter,
  resolvePersonalArcChapter,
  selectHyperlaneRoute,
  startPersonalStoryArc,
  toggleRoommate,
} from './engine';

function fixedRng(val: number): () => number {
  return () => val;
}

test('Starship Quarters: flagship naming, cabin amenities, crew banter, and annual amenity buffs', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Kaelen Vance',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  state = { ...state, credits: 95000 };

  // Without a starship, amenity installation is blocked
  const blocked = installCabinAmenity(state, 'smuggler_hold', catalog);
  assert.equal(blocked.success, false);
  assert.equal(getMaxActiveContracts(state, catalog), 2);

  // Commission a starship
  const ship = getAvailableStarshipsForEra(catalog, 'age_of_rebellion')[0];
  assert.ok(ship, 'Expected at least one Age of Rebellion starship');
  const buyShip = purchaseStarship(state, ship.id, catalog);
  assert.equal(buyShip.success, true);
  state = buyShip.state;

  // Rename flagship
  const renamed = renameFlagship(state, 'Starlight Drifter');
  assert.equal(renamed.success, true);
  state = renamed.state;
  assert.equal(ensureFrontierState(state).flagshipName, 'Starlight Drifter');

  // Install Smuggler's Hold -> expands max smuggling contracts from 2 to 3
  assert.equal(getCabinAmenities(catalog).length, 8);
  const installed = installCabinAmenity(state, 'smuggler_hold', catalog);
  assert.equal(installed.success, true);
  state = installed.state;
  assert.equal(getActiveCabinAmenity(state, catalog)?.id, 'smuggler_hold');
  assert.equal(getMaxActiveContracts(state, catalog), 3);

  // Crew banter + lounge evening
  const banter = getCrewBanterDispatch(state, catalog);
  assert.ok(banter.includes('Starlight Drifter') || banter.length > 10);
  const lounge = hostCrewLoungeEvening(state, catalog);
  assert.equal(lounge.success, true);
  state = lounge.state;
  assert.equal(ensureFrontierState(state).lastCrewBanterYear, state.currentYear);

  // Cannot host twice in the same year
  const repeatLounge = hostCrewLoungeEvening(state, catalog);
  assert.equal(repeatLounge.success, false);

  // Switch to Tinker Bench & check annual intellect boost + economy history on Age Up
  const prevIntellect = state.stats.intellect;
  const installTinker = installCabinAmenity(state, 'tinker_bench', catalog);
  assert.equal(installTinker.success, true);
  state = installTinker.state;
  const aged = ageUpYear(state, catalog, fixedRng(0.9));
  assert.ok(aged.stats.intellect >= prevIntellect);
  assert.ok(ensureFrontierState(aged).economyHistory.length >= 1);
});

test('Hyperlane Routes, Hyperspace Encounters, and Live Smuggling Contract Settlement with Venue Synergy', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Dash Rendar',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 26,
      homeworld: 'Corellia',
    },
    fixedRng(0.35)
  );
  state = {
    ...state,
    credits: 120000,
    stats: { ...state.stats, intellect: 80, charisma: 78, combat: 75 },
  };

  // Buy a ship & install Smuggler's Hold
  const ship = getAvailableStarshipsForEra(catalog, 'age_of_rebellion')[0];
  assert.ok(ship, 'Expected an available starship');
  state = purchaseStarship(state, ship.id, catalog).state;
  state = installCabinAmenity(state, 'smuggler_hold', catalog).state;

  // Select Shadow Run route -> discounted fare & contraband bonus
  assert.equal(getHyperlaneRoutes(catalog).length, 6);
  const routeRes = selectHyperlaneRoute(state, 'shadow_run', catalog);
  assert.equal(routeRes.success, true);
  state = routeRes.state;
  const baseFare = 150;
  const adjustedFare = computeRouteAdjustedFare(baseFare, state, 'shadow_run', catalog);
  assert.ok(adjustedFare < baseFare, 'Shadow Run should discount hyperlane jump fare');

  // Inspect live smuggling contracts
  const contracts = getAvailableSmugglingContracts(state, catalog);
  assert.ok(contracts.length >= 3, 'Expected live smuggling & freight contracts');
  const chosen = contracts.find((c) => c.isContraband) ?? contracts[0];

  // Accept & test jettison, then accept again
  const acc1 = acceptSmugglingContract(state, chosen, catalog);
  assert.equal(acc1.success, true);
  const jettisoned = abandonSmugglingContract(acc1.state, chosen.id);
  assert.equal(jettisoned.success, true);
  assert.equal(ensureFrontierState(jettisoned.state).activeContracts.length, 0);

  const acc2 = acceptSmugglingContract(state, chosen, catalog);
  assert.equal(acc2.success, true);
  state = acc2.state;

  // Buy a Business Venue on the destination planet to verify cross-system venue synergy!
  const originId=state.currentPlanetId;
  const destState = { ...state, currentPlanetId: chosen.destinationPlanetId };
  const job=catalog.jobs.find(j=>j.id.endsWith('_civ_business_owner'))!;
  const hired=applyForJob(destState,job.id,catalog);
  assert.ok(hired.success,hired.message);
  const gate=getVenuePurchaseOffer(hired.state,'spaceport_cantina',catalog);
  assert.equal(acquireVenueBusiness(hired.state,'spaceport_cantina',catalog).state,hired.state);
  const funded=transferBusinessCapital(hired.state,catalog,'contribute',gate.cost);
  assert.ok(funded.success,funded.message);
  assert.equal(funded.state.credits,hired.state.credits-gate.cost);
  const venueBuy=acquireVenueBusiness(funded.state,'spaceport_cantina',catalog);
  assert.equal(venueBuy.state.credits,funded.state.credits);
  assert.equal(venueBuy.state.businessEmpire!.treasury!.cash,funded.state.businessEmpire!.treasury!.cash-gate.cost);
  assert.equal(venueBuy.state.ownedVenues?.length,1,venueBuy.summary);
  state={...venueBuy.state,currentPlanetId:originId};

  const creditsBeforeJump = state.credits;

  // Initiate hyperspace jump with low RNG -> forces an interactive Hyperspace Encounter!
  const voyage = initiateHyperspaceVoyage(
    state,
    chosen.destinationPlanetId,
    getTravelCost(state,chosen.destinationPlanetId,catalog),
    'shadow_run',
    catalog,
    fixedRng(0.05)
  );
  assert.equal(voyage.success, true);
  assert.equal(voyage.triggeredEncounter, true);
  state = voyage.state;

  const encView = getActiveHyperspaceEncounterView(state, catalog);
  assert.ok(encView, 'Active hyperspace encounter view should exist');
  assert.equal(encView.destinationPlanetId, chosen.destinationPlanetId);
  assert.ok(encView.choices.length >= 2);

  // Resolve the encounter -> should land at destination AND settle matching smuggling contract!
  const resolved = resolveHyperspaceEncounter(
    state,
    encView.choices[0].ticket,
    catalog,
    fixedRng(0.05)
  );
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.currentPlanetId, chosen.destinationPlanetId);
  assert.equal(ensureFrontierState(resolved.state).pendingTransit, null);
  assert.equal(ensureFrontierState(resolved.state).activeContracts.length, 0);
  assert.equal(ensureFrontierState(resolved.state).completedContractsCount, 1);
  assert.ok(
    resolved.state.credits > creditsBeforeJump,
    'Delivering the smuggling contract should yield net profit'
  );
});

test('Shadow Relic Auction awards permanent relic stats and blocks duplicate annual auction', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Sera Vos',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 25,
      homeworld: 'Coruscant',
    },
    fixedRng(0.45)
  );
  state = { ...state, credits: 60000 };

  const lot = getSeasonalAuctionLot(state, catalog);
  assert.ok(lot, 'Expected a seasonal Shadow Relic auction lot');
  assert.equal(lot.bidders.length, 2);
  assert.equal(lot.alreadyParticipatedThisYear, false);

  const winningBid = lot.relic.openingBid + 500;
  const win = commitShadowAuctionOutcome(state, lot.relic.id, winningBid, true, catalog);
  assert.equal(win.success, true);
  state = win.state;

  assert.ok(ensureFrontierState(state).ownedRelicIds.includes(lot.relic.id));
  assert.equal(state.credits, 60000 - winningBid);

  // Next check same year shows alreadyParticipatedThisYear = true
  const nextLot = getSeasonalAuctionLot(state, catalog);
  assert.equal(nextLot?.alreadyParticipatedThisYear, true);
});

test('Multi-Year Personal & Family Story Arcs cast living NPCs and resolve across 3 chapters', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'new_republic', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Talia Organa',
      eraId: 'new_republic',
      speciesId: 'human',
      factionId: 'new_republic',
      startingAge: 21,
      homeworld: 'Naboo',
    },
    fixedRng(0.3)
  );
  state = { ...state, credits: 15000 };

  // Meet a local neighbor and invite them as roommate so roommate arc is eligible too
  const prevRelIds = new Set(state.relationships.map((r) => r.id));
  const met = meetLocalNeighbor(state, catalog, fixedRng(0.4));
  assert.equal(met.success, true);
  state = met.state;
  const neighbor = state.relationships.find((r) => !prevRelIds.has(r.id));
  assert.ok(neighbor, 'Expected meetLocalNeighbor to add a local neighbor relationship');
  const rm = toggleRoommate(state, neighbor.id);
  assert.equal(rm.success, true);
  state = rm.state;

  const eligible = getEligiblePersonalArcs(state, catalog);
  assert.ok(eligible.length >= 1, 'Expected at least 1 eligible personal story arc');
  const pickedArc = eligible[0];

  // Start arc
  const started = startPersonalStoryArc(state, pickedArc.template.id, catalog);
  assert.equal(started.success, true);
  state = started.state;

  // Play Chapters 1, 2, 3 across consecutive years
  for (let expectedChapter = 1; expectedChapter <= 3; expectedChapter += 1) {
    const view = getActivePersonalArcView(state, pickedArc.template.id, catalog);
    assert.ok(view, `Expected Chapter ${expectedChapter} view`);
    assert.equal(view.chapterNumber, expectedChapter);
    assert.equal(view.playedThisYear, false);

    const res = resolvePersonalArcChapter(
      state,
      pickedArc.template.id,
      view.choices[0].id,
      catalog,
      fixedRng(0.1)
    );
    assert.equal(res.success, true);
    state = res.state;

    if (expectedChapter < 3) {
      assert.equal(res.completed, false);
      // Cannot play next chapter in the same year
      const blockedSameYear = resolvePersonalArcChapter(
        state,
        pickedArc.template.id,
        view.choices[0].id,
        catalog,
        fixedRng(0.1)
      );
      assert.equal(blockedSameYear.success, false);
      // Advance 1 year so next chapter unlocks
      state = ageUpYear(state, catalog, fixedRng(0.95));
      if (!state.alive) {
        state = { ...state, alive: true, stats: { ...state.stats, health: 80 } };
      }
    } else {
      assert.equal(res.completed, true);
    }
  }

  assert.ok(ensureFrontierState(state).completedPersonalArcIds.includes(pickedArc.template.id));
  assert.equal(
    ensureFrontierState(state).activePersonalArcs.some((a) => a.arcId === pickedArc.template.id),
    false
  );
});

test('Playable Sabacc, Swoop Sprint, Holocron Legacy Poster, and save migration preserve Frontier state', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Lando Calrissian',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 28,
      homeworld: 'Corellia',
    },
    fixedRng(0.5)
  );
  state = {
    ...state,
    credits: 20000,
    frontier: {
      ...ensureFrontierState(state),
      ownedRelicIds: ['relic_corellian_shift_deck'],
    },
  };

  // Playable Sabacc with Corellian Shift-Deck (+15% payout bonus) and Pure Sabacc (2.4x)
  const sabaccRes = commitPlayableSabaccResult(state, 500, true, true, 'Hondo Ohnaka', catalog);
  assert.equal(sabaccRes.success, true);
  assert.equal(sabaccRes.state.credits, 20000 + Math.round(500 * 2.4 * 1.15));
  assert.equal(ensureFrontierState(sabaccRes.state).sabaccWins, 1);
  assert.ok(sabaccRes.message.includes('Shift-Deck Bonus'));
  state = sabaccRes.state;

  // Playable Swoop Canyon Sprint win
  const swoopRes = commitPlayableSwoopResult(state, 200, true, 3, 'Twin-Sun Heatwave', catalog);
  assert.equal(swoopRes.success, true);
  assert.equal(ensureFrontierState(swoopRes.state).swoopWins, 1);
  assert.ok(swoopRes.state.credits > state.credits);
  state = swoopRes.state;

  // Age up to record economy history & verify Holocron Legacy Poster summary
  state = ageUpYear(state, catalog, fixedRng(0.95));
  const poster = getLegacyPosterSummary(state, catalog);
  assert.equal(poster.characterName, 'Lando Calrissian');
  assert.equal(poster.sabaccWins, 1);
  assert.equal(poster.swoopWins, 1);
  assert.equal(poster.relicNames.length, 1);
  assert.ok(poster.economyHistory.length >= 1);

  // Round-trip save migration preserves all Frontier progress
  const migrated = migrateCharacterState(JSON.parse(JSON.stringify(state)));
  assert.ok(migrated);
  assert.equal(migrated.frontier?.sabaccWins, 1);
  assert.equal(migrated.frontier?.swoopWins, 1);
  assert.deepEqual(migrated.frontier?.ownedRelicIds, ['relic_corellian_shift_deck']);
  assert.equal(migrated.frontier?.economyHistory.length, ensureFrontierState(state).economyHistory.length);
});
