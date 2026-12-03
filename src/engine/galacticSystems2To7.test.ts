import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import {
  acceptBountyContract,
  ageUpYear,
  commissionFleetCommand,
  computeFleetCombatPower,
  computeRacerRating,
  continueAsChild,
  createCharacter,
  disposeExcavatedRelic,
  enterCircuitRace,
  establishSecretIdentity,
  executeEspionageOp,
  executeFleetOperation,
  getAnnualEconomyBreakdown,
  getAvailableFleetHullsForEra,
  joinBountyGuild,
  launchUnknownRegionsExpedition,
  performCelebrityVenture,
  purchaseRacerChassis,
  recruitSquadronWingman,
  resolveBountyContract,
  retireSecretIdentity,
  signCelebritySponsorship,
  trackBountyQuarry,
  upgradeFleetHull,
  upgradeRacerPart,
} from './engine';
import type { CharacterState } from './types';

function makeAdultTestState(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Corran Halcyon',
      eraId: 'galactic_civil_war',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'rebel_alliance',
      forceSensitive: true,
    },
    () => 0.4
  );
  return {
    ...base,
    age: 26,
    credits: 250000,
    actionsRemaining: 5,
    stats: {
      health: 95,
      morale: 88,
      intellect: 82,
      combat: 84,
      charisma: 86,
    },
    ...overrides,
  };
}

test('System #2: Podracing & Swoop Circuit purchase, upgrades, race, wager & trophies', () => {
  const st = makeAdultTestState();

  const buyRes = purchaseRacerChassis(st, 'radon_ulzer_620c', 'Krayt Comet');
  assert.equal(buyRes.success, true);
  assert.equal(buyRes.state.racingState?.ownedRacer?.name, 'Krayt Comet');
  const baseRating = computeRacerRating(buyRes.state);

  const upg1 = upgradeRacerPart(buyRes.state, 'engine');
  assert.equal(upg1.success, true);
  assert.equal(upg1.state.racingState?.ownedRacer?.engineLevel, 2);
  assert.ok(computeRacerRating(upg1.state) > baseRating);

  const upg2 = upgradeRacerPart(upg1.state, 'cooling');
  const upg3 = upgradeRacerPart(upg2.state, 'steering');
  assert.equal(upg3.state.racingState?.ownedRacer?.coolingLevel, 2);
  assert.equal(upg3.state.racingState?.ownedRacer?.steeringLevel, 2);

  // Deterministic high roll => 1st place + trophy + wager win
  const raceRes = enterCircuitRace(upg3.state, 'boonta_eve_classic', 5000, () => 0.95);
  assert.equal(raceRes.success, true);
  assert.equal(raceRes.state.racingState?.wins, 1);
  assert.ok(
    raceRes.state.racingState?.championshipTrophies.includes('Boonta Eve Grand Trophy')
  );
  assert.ok(raceRes.state.credits > upg3.state.credits);

  // Prevent second race in same year
  const dupRace = enterCircuitRace(raceRes.state, 'taris_swoop_strip', 0, () => 0.9);
  assert.equal(dupRace.success, false);
});

test('System #3: Starfighter Squadron & Capital Flagship era filtering, refits, wingmen & ops', () => {
  const cwHulls = getAvailableFleetHullsForEra('clone_wars');
  assert.ok(cwHulls.some((h) => h.id === 'venator_flagship'));
  assert.ok(!cwHulls.some((h) => h.id === 'xwing_rogue_squadron'));

  const gcwHulls = getAvailableFleetHullsForEra('galactic_civil_war');
  assert.ok(gcwHulls.some((h) => h.id === 'xwing_rogue_squadron'));
  assert.ok(gcwHulls.some((h) => h.id === 'imperial_star_destroyer'));

  const st = makeAdultTestState();
  const comm = commissionFleetCommand(st, 'xwing_rogue_squadron', 'Rogue Squadron');
  assert.equal(comm.success, true);
  assert.equal(comm.state.fleetCommand?.callsign, 'Rogue Squadron');
  const p0 = computeFleetCombatPower(comm.state);

  const wing = recruitSquadronWingman(comm.state);
  assert.equal(wing.success, true);
  assert.equal(
    wing.state.fleetCommand?.wingmenCount,
    (comm.state.fleetCommand?.wingmenCount ?? 0) + 1
  );

  const refit = upgradeFleetHull(wing.state);
  assert.equal(refit.success, true);
  assert.equal(refit.state.fleetCommand?.upgradeLevel, 2);
  assert.ok(computeFleetCombatPower(refit.state) > p0);

  const op = executeFleetOperation(refit.state, 'fleet_strike', () => 0.9);
  assert.equal(op.success, true);
  assert.equal(op.state.fleetCommand?.missionsCompleted, 1);
  assert.ok((op.state.fleetCommand?.readiness ?? 100) < 100);
});

test('System #4: Bounty Hunters Guild board, 2-stage tracking, Warm Carbonite vs Cold resolution', () => {
  const st = makeAdultTestState();
  const joinRes = joinBountyGuild(st, () => 0.4);
  assert.equal(joinRes.success, true);
  assert.equal(joinRes.state.bountyGuild?.isMember, true);
  assert.equal(joinRes.state.bountyGuild?.availableBoard.length, 3);

  const firstPuck = joinRes.state.bountyGuild!.availableBoard[0];
  const acc = acceptBountyContract(joinRes.state, firstPuck.id);
  assert.equal(acc.success, true);
  assert.equal(acc.state.bountyGuild?.activeContract?.trackingStage, 0);

  const tr1 = trackBountyQuarry(acc.state, () => 0.9);
  assert.equal(tr1.success, true);
  assert.equal(tr1.state.bountyGuild?.activeContract?.trackingStage, 1);

  const tr2 = trackBountyQuarry(tr1.state, () => 0.9);
  assert.equal(tr2.success, true);
  assert.equal(tr2.state.bountyGuild?.activeContract?.trackingStage, 2);

  // Warm delivery => carbonite capture, higher guild standing, low heat
  const warmRes = resolveBountyContract(tr2.state, 'warm_carbonite', () => 0.9);
  assert.equal(warmRes.success, true);
  assert.equal(warmRes.state.bountyGuild?.completedWarm, 1);
  assert.equal(warmRes.state.bountyGuild?.activeContract, null);
  assert.ok((warmRes.state.bountyGuild?.guildStanding ?? 0) >= 14);

  // Accept second contract and resolve Cold
  const nextPuck = warmRes.state.bountyGuild!.availableBoard[0];
  let st2 = { ...warmRes.state, actionsRemaining: 5 };
  st2 = acceptBountyContract(st2, nextPuck.id).state;
  st2 = trackBountyQuarry(st2, () => 0.9).state;
  st2 = trackBountyQuarry(st2, () => 0.9).state;
  const coldRes = resolveBountyContract(st2, 'cold_disintegration', () => 0.9);
  assert.equal(coldRes.success, true);
  assert.equal(coldRes.state.bountyGuild?.completedCold, 1);
  assert.ok(coldRes.state.galactic_heat > st2.galactic_heat);
});

test('System #5: Secret Identity, Double-Agent Espionage, Cover Integrity & Blowback', () => {
  const st = makeAdultTestState();
  const est = establishSecretIdentity(st, 'rebel_fulcrum', 'Fulcrum-Prime');
  assert.equal(est.success, true);
  assert.equal(est.state.espionage?.codename, 'Fulcrum-Prime');
  assert.equal(est.state.espionage?.coverIntegrity, 85);

  const leak = executeEspionageOp(est.state, 'leak_classified_intel', () => 0.5);
  assert.equal(leak.success, true);
  assert.equal(leak.state.espionage?.opsCompleted, 1);
  assert.ok((leak.state.espionage?.coverIntegrity ?? 100) < 100);

  const scrub = executeEspionageOp(leak.state, 'reinforce_cover');
  assert.equal(scrub.success, true);
  assert.ok(
    (scrub.state.espionage?.coverIntegrity ?? 0) >= (leak.state.espionage?.coverIntegrity ?? 0)
  );

  // Force cover blowback when integrity drops to 0
  const lowCoverState: CharacterState = {
    ...est.state,
    espionage: {
      ...est.state.espionage!,
      coverIntegrity: 5,
    },
  };
  const blown = executeEspionageOp(lowCoverState, 'siphon_black_budget', () => 0.99);
  assert.equal(blown.success, false);
  assert.equal(blown.state.espionage?.active, false);
  assert.equal(blown.state.espionage?.compromised, true);
  assert.ok(blown.state.galactic_heat >= lowCoverState.galactic_heat + 35);

  // Retire cleanly
  const retired = retireSecretIdentity(est.state);
  assert.equal(retired.success, true);
  assert.equal(retired.state.espionage?.active, false);
});

test('System #6: Galactic Celebrity Fame, Sponsorships & Annual Economy Integration', () => {
  const st = makeAdultTestState();
  const baseEco = getAnnualEconomyBreakdown(st, BASE_CATALOG);

  const v1 = performCelebrityVenture(st, 'coruscant_gala', () => 0.95);
  assert.equal(v1.success, true);
  assert.ok((v1.state.celebrity?.fame ?? 0) >= 18);

  // Raise fame to sign endorsement
  const highFameState: CharacterState = {
    ...v1.state,
    celebrity: {
      ...v1.state.celebrity!,
      fame: 55,
    },
  };
  const sign = signCelebritySponsorship(highFameState, 'sorosuub_luxury');
  assert.equal(sign.success, true);
  assert.equal(sign.state.celebrity?.activeSponsorshipId, 'sorosuub_luxury');

  const sponEco = getAnnualEconomyBreakdown(sign.state, BASE_CATALOG);
  assert.equal(sponEco.assetIncome, baseEco.assetIncome + 11500);
});

test('System #7: Unknown Regions Cartography, Hyperlane Royalties & Ancient Relic Disposal', () => {
  const st = makeAdultTestState();
  const baseEco = getAnnualEconomyBreakdown(st, BASE_CATALOG);

  // Sequence RNG: first roll succeeds expedition (0.9), second roll < 0.68 excavates relic (0.2)
  const seq = [0.9, 0.2, 0.1, 0.1];
  let idx = 0;
  const seqRng = () => seq[idx++ % seq.length];
  const exp = launchUnknownRegionsExpedition(st, 'zeffo_tombs', seqRng);
  assert.equal(exp.success, true);
  assert.equal(exp.state.archaeology?.chartedHyperlanes, 1);
  assert.ok((exp.state.archaeology?.ownedRelics.length ?? 0) >= 1);

  const ecoWithRoyalty = getAnnualEconomyBreakdown(exp.state, BASE_CATALOG);
  assert.equal(ecoWithRoyalty.assetIncome, baseEco.assetIncome + 1800);

  const relic = exp.state.archaeology!.ownedRelics[0];
  const donated = disposeExcavatedRelic(exp.state, relic.id, 'museum_donate');
  assert.equal(donated.success, true);
  assert.equal(donated.state.archaeology?.ownedRelics.length, 0);
  assert.equal(donated.state.archaeology?.relicsDonated, 1);
});

test('Physical-Only Dynasty Inheritance (continueAsChild) & Annual Tick Integration', () => {
  let parent = makeAdultTestState({
    age: 42,
    relationships: [
      {
        id: 'rel_heir_1',
        name: 'Jaina Halcyon',
        role: 'Child',
        species: 'Human',
        affinity: 90,
        age: 19,
        isChild: true,
        speciesId: 'human',
        forceSensitive: true,
      },
    ],
  });

  // Acquire physical + non-physical progression across Systems #2–#7
  parent = purchaseRacerChassis(parent, 'plug_f_mammoth', 'Rim Thunder').state;
  parent = upgradeRacerPart(parent, 'engine').state;
  parent = enterCircuitRace(parent, 'boonta_eve_classic', 0, () => 0.95).state;

  parent = commissionFleetCommand(parent, 'xwing_rogue_squadron', 'Vanguard Wing').state;
  parent = recruitSquadronWingman(parent).state;
  parent = upgradeFleetHull(parent).state;
  parent = executeFleetOperation(parent, 'sector_patrol', () => 0.95).state;

  parent = joinBountyGuild(parent, () => 0.4).state;
  parent = establishSecretIdentity(parent, 'rebel_fulcrum', 'Spectre-Zero').state;
  parent = performCelebrityVenture(parent, 'holodrama_role', () => 0.95).state;
  const expSeq = [0.9, 0.2, 0.1, 0.1];
  let expIdx = 0;
  parent = launchUnknownRegionsExpedition(parent, 'wild_space_spurs', () => expSeq[expIdx++ % expSeq.length]).state;

  // Verify yearly tick runs cleanly inside ageUpYear (readiness recovers, cover decays, board refreshes)
  const aged = ageUpYear(parent, BASE_CATALOG, () => 0.5);
  assert.equal(aged.age, parent.age + 1);
  assert.ok((aged.fleetCommand?.readiness ?? 0) >= (parent.fleetCommand?.readiness ?? 0));
  assert.ok((aged.espionage?.coverIntegrity ?? 100) < (parent.espionage?.coverIntegrity ?? 100));

  // Now continue as child — STRICTLY physical-asset-only inheritance
  const childRes = continueAsChild(parent, 'rel_heir_1', BASE_CATALOG, () => 0.5);
  assert.equal(childRes.success, true);
  const heir = childRes.state;

  // Physical assets inherited:
  assert.equal(heir.racingState?.ownedRacer?.name, 'Rim Thunder');
  assert.equal(heir.racingState?.ownedRacer?.engineLevel, 2);
  assert.equal(heir.racingState?.ownedRacer?.inheritedFromGeneration, parent.generation);
  assert.equal(heir.racingState?.wins, 0);
  assert.deepEqual(heir.racingState?.championshipTrophies, []);

  assert.equal(heir.fleetCommand?.callsign, 'Vanguard Wing');
  assert.equal(heir.fleetCommand?.upgradeLevel, 2);
  assert.equal(heir.fleetCommand?.wingmenCount, 1);
  assert.equal(heir.fleetCommand?.missionsCompleted, 0);
  assert.equal(heir.fleetCommand?.inheritedFromGeneration, parent.generation);

  assert.ok((heir.archaeology?.ownedRelics.length ?? 0) >= 1);
  assert.equal(heir.archaeology?.chartedHyperlanes, 0);

  // Non-physical status & social identities NOT inherited:
  assert.equal(heir.bountyGuild, undefined);
  assert.equal(heir.espionage, undefined);
  assert.equal(heir.celebrity, undefined);
});
