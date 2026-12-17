import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter, getTurnAdvisorHint } from './engine';
import {
  EXPANSION_CATALOG,
  createHeirFromDynastyVault,
  recruitCompanion,
} from './galacticExpansion';
import { getEraCombatLore } from './eraLoreProfile';
import {
  acquireBeskarIngot,
  advanceCompanionLoyaltyMission,
  advanceHeistPhase,
  applyXcomBattleOutcomeToSquad,
  assignHeistRole,
  assignVeteranClass,
  awardHeirloomRenown,
  awakenGreyForcePath,
  challengeForDarksaber,
  claimSyndicateTurf,
  completeConquestGroundStage,
  completeConquestOrbitalStage,
  completeLivingWatersTrial,
  ensureSagaExpansionState,
  forgeBeskarPiece,
  forgeLivingHeirloom,
  getAnnualTurfDividends,
  getSagaCombatBonuses,
  healVeteranInMedbay,
  learnGreyForcePower,
  performEverydayLifeMilestone,
  rallyMandalorianClan,
  recruitVeteranTrooper,
  resolveHeistXcomEscape,
  resolveMultiYearSagaChapter,
  runHeistRecon,
  SAGA_EXPANSION_CATALOG,
  selectForceSpecialization,
  setHeistApproach,
  startHeistPlan,
  startMultiYearSaga,
  startPlanetaryConquest,
  swearMandalorianCreed,
  syncDynastyFamilyTree,
  tickSagaExpansionYear,
  toggleVeteranDeployment,
  upgradeLivingHeirloom,
} from './sagaExpansionEngine';
import {
  activateShieldOvercharge,
  createSpaceRtsState,
  fireIonCannonOverload,
  launchProtonTorpedoRun,
} from './spaceRtsEngine';
import { createXcomSquadState } from './xcomSquadEngine';
import type { CharacterState, GameCatalog, PlanetData } from './types';

function loadTestCatalog(): GameCatalog {
  const planetsRaw = fs.readFileSync(
    path.resolve(process.cwd(), 'public/data/planets.json'),
    'utf-8'
  );
  const planets = JSON.parse(planetsRaw) as PlanetData[];
  return {
    ...BASE_CATALOG,
    planets,
  };
}

const TEST_CATALOG = loadTestCatalog();

function makeTestCharacter(overrides: Partial<CharacterState> = {}): CharacterState {
  // A random Force cap below 70 invalidates the founder's Force ghost prerequisite.
  const base = createCharacter(TEST_CATALOG, {
    name: 'Aryn Vos',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 26,
    forceSensitive: true,
  }, () => 0.5);
  return {
    ...base,
    credits: 180000,
    actionsRemaining: 4,
    maxActionsPerYear: 4,
    forceLevel: 75,
    forceAlignment: 55,
    stats: {
      health: 95,
      morale: 90,
      intellect: 85,
      combat: 88,
      charisma: 84,
    },
    ...overrides,
  };
}

test('ensureSagaExpansionState hydrates legacy saves cleanly with starter squad and dynasty root node', () => {
  const char = makeTestCharacter({ sagaExpansion: undefined });
  const saga = ensureSagaExpansionState(char, TEST_CATALOG);

  assert.equal(saga.veteranSquad.length, 4);
  assert.equal(saga.veteranSquad.filter((v) => v.activeInSquad).length, 3);
  assert.ok(saga.dynastyTreeNodes.some((n) => n.name === char.name));
  assert.equal(saga.activeConquest, null);
  assert.equal(saga.underworldEmpire.activeHeist, null);
});

test('Multi-Stage Planetary Conquest flips hostile planet ownership after Space RTS -> XCOM 2 victories', () => {
  let char = makeTestCharacter();
  const targetPlanet =
    TEST_CATALOG.planets.find((p) => p.id === 'geonosis' || p.id === 'raxus' || p.id === 'mustafar') ??
    TEST_CATALOG.planets[1];
  assert.ok(targetPlanet, 'Expected a planet in TEST_CATALOG');

  char = {
    ...char,
    galacticState: {
      timelineMode: 'canonical',
      divergenceCount: 0,
      galacticStability: 70,
      activeAlternateEra: null,
      planetControlOverrides: { [targetPlanet.id]: 'cis' },
      factionPowerBalance: {},
      activeGalacticDecrees: [],
      proceduralLoreLog: [],
    },
  };

  const startRes = startPlanetaryConquest(char, TEST_CATALOG, targetPlanet.id);
  assert.equal(startRes.success, true, startRes.message);
  char = { ...startRes.state, currentJobId: 'republic_clone_commander' };
  assert.equal(char.sagaExpansion?.activeConquest?.stage, 'orbital_blockade');

  // Turn Advisor should deep-link directly to planetary_conquest
  const hint = getTurnAdvisorHint(char, TEST_CATALOG);
  assert.equal(hint?.targetAction, 'planetary_conquest');

  const orbitalRes = completeConquestOrbitalStage(char, TEST_CATALOG, true);
  assert.equal(orbitalRes.success, true, orbitalRes.message);
  char = orbitalRes.state;
  assert.equal(char.sagaExpansion?.activeConquest?.stage, 'ground_assault');
  assert.equal(char.sagaExpansion?.activeConquest?.orbitalSupremacy, true);

  const groundRes = completeConquestGroundStage(char, TEST_CATALOG, true);
  assert.equal(groundRes.success, true, groundRes.message);
  char = groundRes.state;
  assert.equal(char.sagaExpansion?.activeConquest, null);
  assert.ok(char.sagaExpansion?.conqueredPlanetIds.includes(targetPlanet.id));
  assert.equal(char.galacticState?.planetControlOverrides?.[targetPlanet.id], char.factionId);
});

test('Veteran XCOM 2 Squad earns XP, promotes, handles wounds, heals in Med-Bay, and recruits', () => {
  let char = makeTestCharacter();
  const initialSquad = ensureSagaExpansionState(char, TEST_CATALOG).veteranSquad;
  const deployedIds = initialSquad.filter((v) => v.activeInSquad).map((v) => v.id);
  assert.equal(deployedIds.length, 3);

  // Win a battle with 1 wounded casualty and 4 kills -> XP + rank progression
  const afterBattle = applyXcomBattleOutcomeToSquad(char, {
    won: true,
    deployedVeteranIds: deployedIds,
    casualtyVeteranIds: [deployedIds[0]],
    totalEnemyKills: 4,
  });
  assert.equal(afterBattle.woundedNames.length, 1);
  char = afterBattle.state;

  const woundedVet = char.sagaExpansion!.veteranSquad.find((v) => v.id === deployedIds[0])!;
  const healthyVet = char.sagaExpansion!.veteranSquad.find((v) => v.id === deployedIds[1])!;
  assert.ok(woundedVet.woundedYearsRemaining >= 1);
  assert.ok(healthyVet.xp > 0);
  assert.equal(healthyVet.missionsCompleted, 1);

  // Heal wounded veteran via Med-Bay
  const healRes = healVeteranInMedbay(char, woundedVet.id);
  assert.equal(healRes.success, true, healRes.message);
  char = healRes.state;
  assert.equal(
    char.sagaExpansion!.veteranSquad.find((v) => v.id === woundedVet.id)!.woundedYearsRemaining,
    0
  );

  // Assign class & toggle deployment
  const retrainRes = assignVeteranClass(char, healthyVet.id, 'sharpshooter');
  assert.equal(retrainRes.success, true, retrainRes.message);
  char = retrainRes.state;
  assert.equal(
    char.sagaExpansion!.veteranSquad.find((v) => v.id === healthyVet.id)!.classId,
    'sharpshooter'
  );

  const toggleRes = toggleVeteranDeployment(char, healthyVet.id);
  assert.equal(toggleRes.success, true, toggleRes.message);
  char = toggleRes.state;
  assert.equal(
    char.sagaExpansion!.veteranSquad.find((v) => v.id === healthyVet.id)!.activeInSquad,
    false
  );

  // Recruit a 5th veteran from roster pool
  const recruitDef = SAGA_EXPANSION_CATALOG.recruitableTrooperPool[0];
  const recruitRes = recruitVeteranTrooper(char, recruitDef.callsign);
  assert.equal(recruitRes.success, true, recruitRes.message);
  char = recruitRes.state;
  assert.equal(char.sagaExpansion!.veteranSquad.length, 5);
});

test('Companion 3-Stage Loyalty Arc unlocks Sworn Ally synergies and Everyday Life outings', () => {
  let char = makeTestCharacter();
  const xcomArc = SAGA_EXPANSION_CATALOG.companionLoyaltyArcs.find(
    (a) => Boolean((a.synergyBonus as Record<string, unknown>).xcomHero)
  );
  const companionDef =
    (xcomArc
      ? EXPANSION_CATALOG.companionRoster.find((c) => c.id === xcomArc.companionId)
      : undefined) ?? EXPANSION_CATALOG.companionRoster[0];
  assert.ok(companionDef);
  const recruitRes = recruitCompanion(char, companionDef.id);
  assert.equal(recruitRes.success, true, recruitRes.message);
  char = recruitRes.state;

  for (let stage = 1; stage <= 3; stage += 1) {
    char = { ...char, currentYear: char.currentYear + 1, actionsRemaining: 4 };
    const stepRes = advanceCompanionLoyaltyMission(char, companionDef.id, () => 0.1);
    assert.equal(stepRes.success, true, stepRes.message);
    char = stepRes.state;
  }

  const loyalty = char.sagaExpansion?.loyaltyProgress?.[companionDef.id];
  assert.equal(loyalty?.swornAlly, true);
  assert.equal(loyalty?.stageCompleted, 3);

  const bonuses = getSagaCombatBonuses(char);
  assert.ok(bonuses.swornAllyHeroName !== null);
  assert.ok(bonuses.swornAllyHeroTitle !== null);

  const milestone = SAGA_EXPANSION_CATALOG.everydayLifeMilestones[0];
  const lifeRes = performEverydayLifeMilestone(char, milestone.id);
  assert.equal(lifeRes.success, true, lifeRes.message);
  assert.equal(lifeRes.state.sagaExpansion?.lastLifeMilestoneYear, char.currentYear);
});

test('Force Specialization, Grey Force Balance Path, and Mandalorian Creed / Darksaber progression', () => {
  // 1. Force Specialization (Light Side)
  let jedi = makeTestCharacter({ forceAlignment: 70, forceLevel: 80 });
  const lightSpec = SAGA_EXPANSION_CATALOG.forceSpecializations.find(
    (s) => s.alignmentTrack === 'light'
  )!;
  assert.ok(lightSpec);
  const specRes = selectForceSpecialization(jedi, lightSpec.id);
  assert.equal(specRes.success, true, specRes.message);
  assert.equal(specRes.state.sagaExpansion?.forceSpecializationId, lightSpec.id);

  // 2. Grey Force / Bendu Balance Path
  let grey = makeTestCharacter({ forceAlignment: 5, forceLevel: 65 });
  const awakenRes = awakenGreyForcePath(grey);
  assert.equal(awakenRes.success, true, awakenRes.message);
  grey = awakenRes.state;
  assert.equal(grey.sagaExpansion?.greyForcePath.awakened, true);

  const powerRes = learnGreyForcePower(grey, SAGA_EXPANSION_CATALOG.greyForcePowers[0].id);
  assert.equal(powerRes.success, true, powerRes.message);
  assert.ok(
    powerRes.state.sagaExpansion?.greyForcePath.unlockedPowerIds.includes(
      SAGA_EXPANSION_CATALOG.greyForcePowers[0].id
    )
  );

  // 3. Mandalorian Creed -> Living Waters -> Beskar Forge -> Rally Clans -> Darksaber
  let mando = makeTestCharacter({ credits: 250000 });
  mando = swearMandalorianCreed(mando, 'children_of_watch').state;
  assert.equal(mando.sagaExpansion?.mandalorianCreed.sworn, true);

  mando = completeLivingWatersTrial(mando).state;
  assert.equal(mando.sagaExpansion?.mandalorianCreed.livingWatersRedeemed, true);

  for (let i = 0; i < 6; i += 1) {
    mando = { ...mando, actionsRemaining: 4 };
    mando = acquireBeskarIngot(mando).state;
  }
  const piece1 = SAGA_EXPANSION_CATALOG.mandalorianForgePieces[0];
  const piece2 = SAGA_EXPANSION_CATALOG.mandalorianForgePieces[1];
  mando = forgeBeskarPiece(mando, piece1.id).state;
  mando = forgeBeskarPiece(mando, piece2.id).state;
  assert.equal(mando.sagaExpansion?.mandalorianCreed.forgedPieceIds.length, 2);

  for (const clan of SAGA_EXPANSION_CATALOG.mandalorianClans.slice(0, 3)) {
    mando = { ...mando, actionsRemaining: 4 };
    const rallyRes = rallyMandalorianClan(mando, clan.id);
    assert.equal(rallyRes.success, true, rallyRes.message);
    mando = rallyRes.state;
  }
  assert.equal(mando.sagaExpansion?.mandalorianCreed.ralliedClanIds.length, 3);

  const saberRes = challengeForDarksaber(mando, TEST_CATALOG, () => 0.1);
  assert.equal(saberRes.success, true, saberRes.message);
  assert.equal(saberRes.state.sagaExpansion?.mandalorianCreed.holdsDarksaber, true);

  const mandoBonuses = getSagaCombatBonuses(saberRes.state);
  assert.ok(mandoBonuses.xcomHpBonus > 0);
  assert.ok(mandoBonuses.xcomAimBonus > 0);
});

test('Underworld Heist Planner executes 3 phases, handles XCOM breakout, and Syndicate Turf pays annual dividends', () => {
  let char = makeTestCharacter({ credits: 150000 });
  const heist = SAGA_EXPANSION_CATALOG.underworldHeists[0];

  const startRes = startHeistPlan(char, heist.id);
  assert.equal(startRes.success, true, startRes.message);
  char = startRes.state;
  assert.equal(char.sagaExpansion?.underworldEmpire.activeHeist?.heistId, heist.id);

  char = runHeistRecon(char).state;
  assert.equal(char.sagaExpansion?.underworldEmpire.activeHeist?.reconDone, true);

  char = setHeistApproach(char, 'loud').state;
  char = assignHeistRole(char, 'mastermind', 'self').state;
  char = assignHeistRole(char, 'slicer', 'self').state;
  char = assignHeistRole(char, 'muscle', 'self').state;
  char = assignHeistRole(char, 'pilot', 'self').state;

  // Advance through all 3 phases; loud approach triggers XCOM escape at extraction
  for (let i = 0; i < 4; i += 1) {
    char = { ...char, actionsRemaining: 4 };
    const active = char.sagaExpansion?.underworldEmpire.activeHeist;
    if (!active || active.completed || active.requiresXcomEscape) {
      break;
    }
    const step = advanceHeistPhase(char, () => 0.25);
    assert.equal(step.success, true, step.message);
    char = step.state;
  }

  if (char.sagaExpansion?.underworldEmpire.activeHeist?.requiresXcomEscape) {
    const escapeRes = resolveHeistXcomEscape(char, true);
    assert.equal(escapeRes.success, true, escapeRes.message);
    char = escapeRes.state;
  }
  assert.ok(char.sagaExpansion?.underworldEmpire.completedHeistIds.includes(heist.id));

  // Claim Syndicate Turf and verify annual dividends
  const turf = SAGA_EXPANSION_CATALOG.syndicateTurfDistricts[0];
  const claimRes = claimSyndicateTurf(char, turf.id, () => 0.1);
  assert.equal(claimRes.success, true, claimRes.message);
  char = claimRes.state;
  assert.equal(getAnnualTurfDividends(char), turf.annualDividend);

  const prevCredits = char.credits;
  const ticked = tickSagaExpansionYear(
    char,
    { ...char, currentYear: char.currentYear + 1, age: char.age + 1 },
    TEST_CATALOG
  );
  assert.ok(ticked.credits >= prevCredits + turf.annualDividend);
  assert.equal(ticked.sagaExpansion?.lastYearDigest?.turfDividends, turf.annualDividend);
});

test('Multi-Year Branching Saga, Living Heirlooms, and Multi-Generation Dynasty Tree inheritance', () => {
  let founder = makeTestCharacter({
    age: 35,
    credits: 150000,
    relationships: [
      {
        id: 'spouse_1',
        name: 'Lyra Vos',
        species: 'Human',
        role: 'Spouse',
        affinity: 90,
        married: true,
        alive: true,
      },
      {
        id: 'child_1',
        name: 'Kael Vos',
        species: 'Human',
        role: 'Child',
        affinity: 85,
        isChild: true,
        alive: true,
      },
    ],
  });

  // Start & complete a 3-chapter Multi-Year Saga
  const sagaDef = SAGA_EXPANSION_CATALOG.multiYearSagas[0];
  founder = startMultiYearSaga(founder, sagaDef.id).state;
  for (let ch = 1; ch <= 3; ch += 1) {
    const chDef = sagaDef.chapters.find((c) => c.chapter === ch)!;
    founder = { ...founder, currentYear: founder.currentYear + 1, actionsRemaining: 4 };
    const res = resolveMultiYearSagaChapter(founder, sagaDef.id, chDef.choices[0].id, () => 0.1);
    assert.equal(res.success, true, res.message);
    founder = res.state;
  }
  assert.ok(founder.sagaExpansion?.completedSagaIds.includes(sagaDef.id));

  // Forge & upgrade a Living Heirloom
  const bp = SAGA_EXPANSION_CATALOG.livingHeirloomBlueprints[0];
  founder = forgeLivingHeirloom(founder, bp.id).state;
  const heirloomId = founder.sagaExpansion!.livingHeirlooms[0].id;
  founder = awardHeirloomRenown(founder, 200, 'Defended the Core');
  const upgRes = upgradeLivingHeirloom(founder, heirloomId);
  assert.equal(upgRes.success, true, upgRes.message);
  founder = upgRes.state;
  assert.equal(founder.sagaExpansion!.livingHeirlooms[0].tier, 2);

  // Sync family tree & pass torch to Generation 2 heir
  founder = syncDynastyFamilyTree(founder, TEST_CATALOG);
  assert.ok(founder.sagaExpansion!.dynastyTreeNodes.length >= 3);

  const heir = createHeirFromDynastyVault(founder, TEST_CATALOG, 'Kael', founder.eraId);
  assert.equal(heir.sagaExpansion?.livingHeirlooms.length, 1);
  assert.equal(heir.sagaExpansion?.livingHeirlooms[0].generationsHeld, 2);
  assert.ok(
    heir.sagaExpansion?.dynastyTreeNodes.some(
      (n) => n.name === founder.name && n.forceGhost
    )
  );
});

test('Space RTS 3 tactical fleet abilities & XCOM 2 Veteran Squad + Sworn Ally Hero deployment', () => {
  const lore = getEraCombatLore('clone_wars', 'galactic_republic');
  let rts = createSpaceRtsState(lore, {
    difficulty: 'veteran',
    ionCooldownScale: 0.8,
  });
  const enemyCapital = rts.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital');
  assert.ok(enemyCapital);

  const prevShield = enemyCapital.shield;
  const ionRes = fireIonCannonOverload(rts, lore);
  assert.equal(ionRes.fired, true);
  rts = ionRes.state;
  assert.ok(rts.ionCooldown > 0);
  const afterIonEnemy = rts.units.find((u) => u.id === enemyCapital.id)!;
  assert.ok(afterIonEnemy.shield < prevShield);

  const torpRes = launchProtonTorpedoRun(rts, lore);
  assert.equal(torpRes.fired, true);
  rts = torpRes.state;
  assert.ok(rts.torpedoRunCooldown > 0);
  assert.ok(rts.projectiles.some((p) => p.kind === 'torpedo'));

  const shieldRes = activateShieldOvercharge(rts);
  assert.equal(shieldRes.activated, true);
  rts = shieldRes.state;
  assert.ok(rts.shieldOverchargeCooldown > 0);

  // XCOM 2 Veteran Squad + 4th Sworn Ally Hero
  const xcom = createXcomSquadState(lore, {
    mode: 'ground_assault',
    difficulty: 'veteran',
    veteranRoster: [
      {
        id: 'vet_1',
        callsign: 'Sgt. Rex',
        role: 'commander',
        rankLabel: 'Sergeant',
        aimBonus: 8,
        hpBonus: 4,
        dmgBonus: 1,
        extraGrenades: 1,
        extraMedkits: 0,
      },
      {
        id: 'vet_2',
        callsign: 'Crosshair',
        role: 'recon',
        rankLabel: 'Corporal',
        aimBonus: 10,
        hpBonus: 2,
        dmgBonus: 1,
        extraGrenades: 0,
        extraMedkits: 0,
      },
      {
        id: 'vet_3',
        callsign: 'Kix',
        role: 'heavy',
        rankLabel: 'Corporal',
        aimBonus: 4,
        hpBonus: 3,
        dmgBonus: 0,
        extraGrenades: 0,
        extraMedkits: 1,
      },
    ],
    swornAllyHero: {
      name: 'Sworn Ally Hero',
      title: 'Astromech Slicer',
    },
    extraGrenades: 1,
  });

  const alliedUnits = xcom.units.filter((u) => u.side === 'allied');
  assert.equal(alliedUnits.length, 4);
  assert.ok(alliedUnits.some((u) => u.veteranId === 'vet_1' && u.name === 'Sgt. Rex'));
  assert.ok(alliedUnits.some((u) => u.isSwornAllyHero));

  // Verify ageUpYear integrates tickSagaExpansionYear cleanly without crashing
  const aged = ageUpYear(makeTestCharacter(), TEST_CATALOG, () => 0.5);
  assert.ok(aged.sagaExpansion?.lastYearDigest);
});
