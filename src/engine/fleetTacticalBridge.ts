import { clampInteger as clamp } from './limits';
import { isOutOfActions, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { checkFleetCommandAccess } from './ageAndRoleGates';
import { applyScaledStatMods } from './statGrowth';
import { getActiveFleetFormationBonuses } from './frontier/state';
import { getEraCombatLore, type ResolvedEraCombatLore } from './eraLoreProfile';
import { awardCampaignVictoryRibbon } from './campaignRibbons';
import {
  NEMESIS_GRUDGE_TIERS,
  escalateNemesisAdmiral,
  resolveActiveNemesisForFleet,
  type ResolvedFleetNemesis,
} from './fleetNemesis';
import {
  computeFleetTacticalBreakdown,
  computeFleetTacticalModifiers,
  type FleetTacticalBreakdown,
} from './tacticalBreakdown';
import {
  computeFleetAggregateModifiers,
  getFleetCatalogData,
  getFleetHullById,
  getFleetHullCatalogForEra,
  getFleetTacticalTheaters,
  grantFleetOfficersXp,
  normalizeFleetLoadouts,
} from './fleetExpansion';
import {
  RTS_WORLD_H,
  RTS_WORLD_W,
  createShieldArcState,
  createSpaceRtsState,
  getFlagshipUnit,
  makeFleetUnit,
  resolveTierFleetOrderOfBattle,
  syncUnitTotalShieldFromArcs,
  type BlockadeMode,
  type SpaceRtsState,
  type SpaceRtsUnit,
  type SpaceRtsUnitClass,
} from './spaceRtsEngine';
import type {
  CampaignVictoryRibbonRecord,
  CharacterState,
  ChronicleEntry,
  FleetActiveBattleState,
  FleetBattleLogEntry,
  FleetBattleTheaterId,
  FleetEscortShip,
  FleetPrizeOffer,
  FleetShipClass,
  GameCatalog,
  NemesisRefitId,
} from './types';

export interface FleetTheaterBlockadeConfig {
  blockadeMode: BlockadeMode;
  difficulty: 'standard' | 'veteran' | 'elite';
  hasInterdictor: boolean;
}

export const FLEET_THEATER_BLOCKADE_CONFIG: Record<
  FleetBattleTheaterId,
  FleetTheaterBlockadeConfig
> = {
  pirate_armada_clash: {
    blockadeMode: 'skirmish',
    difficulty: 'standard',
    hasInterdictor: false,
  },
  planetary_blockade_assault: {
    blockadeMode: 'break_blockade',
    difficulty: 'veteran',
    hasInterdictor: true,
  },
  orbital_shipyard_raid: {
    blockadeMode: 'break_blockade',
    difficulty: 'veteran',
    hasInterdictor: true,
  },
  contested_sector_siege: {
    blockadeMode: 'break_blockade',
    difficulty: 'elite',
    hasInterdictor: true,
  },
};

export interface FleetTacticalLaunchContext {
  theaterId: FleetBattleTheaterId;
  theaterTitle: string;
  sectorName: string;
  enemyCallsign: string;
  enemyCommander: string;
  enemyHullId: string;
  enemyHullName: string;
  existingBattleId?: string;
  nemesisTier?: 1 | 2 | 3 | 4;
  nemesisRefits?: NemesisRefitId[];
  nemesisBountyCr?: number;
  isExistingNemesis?: boolean;
  isNemesisAmbush?: boolean;
}

export interface FleetTacticalSeedResult {
  rtsState: SpaceRtsState;
  lore: ResolvedEraCombatLore;
  context: FleetTacticalLaunchContext;
  nemesis: ResolvedFleetNemesis;
  breakdown: FleetTacticalBreakdown;
}

export interface FleetNemesisEscalationSummary {
  name: string;
  previousTier: number;
  newTier: 1 | 2 | 3 | 4;
  tierTitle: string;
  newlyFittedLabels: string[];
  bountyAwarded: number;
}

export interface FleetTacticalOutcomeReport {
  outcome: 'victory' | 'retreat' | 'defeat';
  creditsEarned: number;
  repEarned: number;
  readinessDrop: number;
  escortsDamaged: string[];
  escortsLost: string[];
  officerPromotions: string[];
  prizeOffer: FleetPrizeOffer | null;
  earnedRibbon?: CampaignVictoryRibbonRecord | null;
  nemesisEscalation?: FleetNemesisEscalationSummary | null;
}

export interface FleetTacticalCommitResult {
  state: CharacterState;
  success: boolean;
  message: string;
  report?: FleetTacticalOutcomeReport;
}

function makeChronicle(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeUniqueChronicleId(prefix, state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
}

export function mapFleetShipClassToRtsClass(
  shipClass: FleetShipClass,
  category?: string
): SpaceRtsUnitClass {
  switch (shipClass) {
    case 'capital_flagship':
    case 'carrier':
      return 'capital';
    case 'cruiser':
    case 'frigate':
      return 'frigate';
    case 'corvette':
      return 'corvette';
    case 'starfighter_squadron':
    default:
      return category === 'capital_flagship' ? 'capital' : 'fighter';
  }
}

export function checkFleetTacticalLaunchEligibility(
  state: CharacterState,
  theaterId: FleetBattleTheaterId,
  existingBattle?: FleetActiveBattleState | null
): { allowed: boolean; reason?: string } {
  if (!state.alive) return { allowed: false, reason: 'Character is deceased.' };
  if (state.prison) return { allowed: false, reason: 'Cannot command battles while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { allowed: false, reason: gate.reason ?? 'Requires Age 18+.' };

  const fc = state.fleetCommand;
  if (!fc) return { allowed: false, reason: 'Commission a flagship first.' };
  if (state.chronicleSystems?.fleetLogistics?.mothballed) {
    return {
      allowed: false,
      reason: 'Your fleet is mothballed in Orbital Drydock. Mobilize it first.',
    };
  }
  if (existingBattle && existingBattle.phase <= 3 && existingBattle.theaterId === theaterId) {
    return { allowed: true };
  }
  if (fc.activeBattle && fc.activeBattle.phase < 4) {
    return {
      allowed: false,
      reason: 'Resolve your ongoing tactical battle before launching another.',
    };
  }
  if (fc.lastMajorBattleYear === state.currentYear) {
    return {
      allowed: false,
      reason: 'Your armada has already fought a major naval battle this year.',
    };
  }
  if (fc.readiness < 40) {
    return {
      allowed: false,
      reason: 'Fleet readiness must be at least 40% to launch a major battle.',
    };
  }
  if (isOutOfActions(state)) {
    return { allowed: false, reason: 'Requires 1 Action Point this year.' };
  }
  return { allowed: true };
}

function buildEnemyTaskForceUnits(
  theaterId: FleetBattleTheaterId,
  enemyCallsign: string,
  lore: ResolvedEraCombatLore,
  difficulty: 'standard' | 'veteran' | 'elite',
  hasInterdictor: boolean,
  rankTier: number,
  nemesis?: ResolvedFleetNemesis
): SpaceRtsUnit[] {
  const cfg = FLEET_THEATER_BLOCKADE_CONFIG[theaterId];
  const refitSet = new Set(nemesis?.refits ?? []);
  const enemyScale =
    (difficulty === 'elite' ? 1.18 : difficulty === 'veteran' ? 1.04 : 0.92) +
    (nemesis?.powerScaleAdd ?? 0);
  const oob = resolveTierFleetOrderOfBattle(Math.max(8, rankTier), difficulty, lore);

  const units: SpaceRtsUnit[] = [];
  const forceInterdictor = hasInterdictor || cfg.blockadeMode === 'break_blockade' || refitSet.has('gravity_projectors');
  // Enemy Capital Flagship
  const flagship = makeFleetUnit(
    'enemy',
    'capital',
    RTS_WORLD_W - 118,
    forceInterdictor ? RTS_WORLD_H * 0.62 : RTS_WORLD_H * 0.5,
    lore,
    enemyScale,
    0,
    {
      isFlagship: true,
      isDreadnought: (difficulty === 'elite' && oob.hasDreadnought) || (nemesis?.grudgeTier ?? 1) >= 4,
      customName: enemyCallsign,
    }
  );
  if (refitSet.has('heavy_broadsides')) {
    flagship.damage = Math.round(flagship.damage * 1.18);
    flagship.hp = Math.round(flagship.hp * 1.12);
    flagship.maxHp = Math.round(flagship.maxHp * 1.12);
  }
  if (refitSet.has('reinforced_arcs') && flagship.shieldArcs) {
    flagship.shieldArcs = createShieldArcState(Math.round(flagship.maxShield * 1.28), null);
    const synced = syncUnitTotalShieldFromArcs(flagship);
    flagship.shield = synced.shield;
    flagship.maxShield = synced.maxShield;
  }
  units.push(flagship);

  // Enemy Interdictor projecting the gravity well blockade
  if (forceInterdictor) {
    const interdictorScale = refitSet.has('gravity_projectors') ? enemyScale * 1.35 : enemyScale;
    const interdictor = makeFleetUnit(
      'enemy',
      'capital',
      RTS_WORLD_W - 162,
      RTS_WORLD_H * 0.24,
      lore,
      interdictorScale,
      0,
      {
        isInterdictor: true,
        customName: `Interdictor ${lore.enemy.capitalShip}`,
      }
    );
    units.push(interdictor);
  }

  // Enemy screen escorts & strike craft
  const escortCount = difficulty === 'elite' ? 3 : difficulty === 'veteran' ? 2 : 2;
  for (let i = 0; i < escortCount; i += 1) {
    const cls: SpaceRtsUnitClass = i === 0 ? 'frigate' : 'corvette';
    const y = RTS_WORLD_H * (0.24 + (i / Math.max(1, escortCount)) * 0.56);
    units.push(
      makeFleetUnit('enemy', cls, RTS_WORLD_W - 198 - (i % 2) * 18, y, lore, enemyScale)
    );
  }

  const extraInterceptors = refitSet.has('hunter_interceptors') ? 2 : 0;
  const strikeCount = (difficulty === 'elite' ? 4 : difficulty === 'veteran' ? 3 : 2) + extraInterceptors;
  for (let i = 0; i < strikeCount; i += 1) {
    const cls: SpaceRtsUnitClass = i % 2 === 0 ? 'bomber' : 'fighter';
    const y = RTS_WORLD_H * (0.18 + (i / Math.max(1, strikeCount)) * 0.64);
    const craft = makeFleetUnit('enemy', cls, RTS_WORLD_W - 235, y, lore, enemyScale);
    if (refitSet.has('hunter_interceptors') && cls === 'fighter') {
      craft.speed = Math.round(craft.speed * 1.15);
    }
    units.push(craft);
  }

  return units;
}

/**
 * Hydrates a playable Empire at War real-time Space RTS state directly from the player's
 * Fleet Command flagship, escort vessels, wingmen reserves, bridge officers, and formations.
 */
export interface FleetTacticalLaunchOptions {
  preferredNemesisName?: string;
  isNemesisAmbush?: boolean;
  rng?: () => number;
}

export function seedFleetTacticalSimulation(
  state: CharacterState,
  theaterId: FleetBattleTheaterId,
  catalog?: GameCatalog,
  rngOrOptions: (() => number) | FleetTacticalLaunchOptions = Math.random,
  launchOptionsArg?: FleetTacticalLaunchOptions
): FleetTacticalSeedResult | null {
  const rng =
    typeof rngOrOptions === 'function' ? rngOrOptions : (rngOrOptions.rng ?? Math.random);
  const launchOptions =
    typeof rngOrOptions === 'function' ? launchOptionsArg : rngOrOptions;
  const fc = state.fleetCommand;
  if (!fc) return null;

  const lore = getEraCombatLore(state.eraId, state.factionId);
  const theaters = getFleetTacticalTheaters();
  const theater = theaters.find((t) => t.id === theaterId) ?? theaters[0];
  const cfg = FLEET_THEATER_BLOCKADE_CONFIG[theater.id];
  const mods = computeFleetAggregateModifiers(state);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const numericMods = computeFleetTacticalModifiers(state, catalog);
  const officers = fc.officers ?? [];
  const escorts = (fc.escortShips ?? []).slice(0, 6);

  const existing =
    fc.activeBattle && fc.activeBattle.phase <= 3 && fc.activeBattle.theaterId === theater.id
      ? fc.activeBattle
      : null;

  const eraHulls = getFleetHullCatalogForEra(state.eraId).filter((h) => h.capturable);
  const preferredHulls =
    theater.id === 'contested_sector_siege' || theater.id === 'orbital_shipyard_raid'
      ? eraHulls.filter((h) => h.category === 'capital_flagship')
      : eraHulls;
  const hullPool = preferredHulls.length > 0 ? preferredHulls : eraHulls;
  const pickedHull = hullPool[Math.floor(rng() * hullPool.length)] ?? getFleetCatalogData().hulls[0];

  const currentPlanetName =
    catalog?.planets?.find((p) => p.id === state.currentPlanetId)?.name ??
    state.homeworld ??
    'Contested Sector';

  const fallbackCallsign =
    theater.enemyCallsigns[Math.floor(rng() * theater.enemyCallsigns.length)] ??
    'Hostile Flagship';
  const fallbackCommander =
    theater.enemyCommanders[Math.floor(rng() * theater.enemyCommanders.length)] ??
    'Enemy Commodore';

  const nemesis = resolveActiveNemesisForFleet(
    state,
    existing?.enemyCommander ?? launchOptions?.preferredNemesisName ?? fallbackCommander,
    existing?.enemyCallsign ?? fallbackCallsign,
    existing?.enemyCommander ?? launchOptions?.preferredNemesisName
  );

  const context: FleetTacticalLaunchContext = existing
    ? {
        theaterId: existing.theaterId,
        theaterTitle: existing.theaterTitle,
        sectorName: existing.sectorName,
        enemyCallsign: existing.enemyCallsign,
        enemyCommander: existing.enemyCommander,
        enemyHullId: existing.enemyHullId,
        enemyHullName: existing.enemyHullName,
        existingBattleId: existing.id,
        nemesisTier: nemesis.grudgeTier,
        nemesisRefits: nemesis.refits,
        nemesisBountyCr: nemesis.isExistingNemesis ? nemesis.bountyCredits : 0,
        isExistingNemesis: nemesis.isExistingNemesis,
        isNemesisAmbush: launchOptions?.isNemesisAmbush,
      }
    : {
        theaterId: theater.id,
        theaterTitle: launchOptions?.isNemesisAmbush
          ? `Nemesis Ambush: ${nemesis.name}`
          : theater.title,
        sectorName: currentPlanetName,
        enemyCallsign: nemesis.callsign,
        enemyCommander: nemesis.name,
        enemyHullId: pickedHull.id,
        enemyHullName: pickedHull.name,
        nemesisTier: nemesis.grudgeTier,
        nemesisRefits: nemesis.refits,
        nemesisBountyCr: nemesis.isExistingNemesis ? nemesis.bountyCredits : 0,
        isExistingNemesis: nemesis.isExistingNemesis,
        isNemesisAmbush: launchOptions?.isNemesisAmbush,
      };

  const hasBoardingCaptain = officers.some((o) => o.role === 'boarding_captain');

  const alliedFirepowerMult =
    1 +
    (numericMods.combatStatFirepowerPct + numericMods.shipDeckAttackPct + numericMods.loadoutFirepowerPct) /
      100;
  const formationScale = 1 + Math.min(0.25, formationBonuses.fleetCombatPowerBonus * 0.008);
  const officerScale = 1 + Math.min(0.35, mods.officerPowerTotal * 0.007);
  const flagshipRtsClass: SpaceRtsUnitClass =
    fc.category === 'starfighter_squadron' ? 'fighter' : 'capital';
  const flagshipScale =
    numericMods.readinessFactor *
    (1 + (fc.upgradeLevel - 1) * 0.16) *
    officerScale *
    formationScale;

  const flagship = makeFleetUnit(
    'allied',
    flagshipRtsClass,
    112,
    RTS_WORLD_H * 0.5,
    lore,
    flagshipScale,
    0,
    {
      isFlagship: true,
      isDreadnought: fc.upgradeLevel >= 3 && flagshipRtsClass === 'capital',
      isInterdictor: fc.hullId.toLowerCase().includes('interdictor'),
      hullId: fc.hullId,
      customName: fc.callsign,
    }
  );
  flagship.damage = Math.max(4, Math.round(flagship.damage * alliedFirepowerMult));

  // Boost shields if Chief Engineer, Defense loadout, or Personal Ship Deck bays are active
  if (flagship.shieldArcs && numericMods.shieldBoostPct > 0) {
    const shieldBoost = 1 + numericMods.shieldBoostPct / 100;
    flagship.shieldArcs = createShieldArcState(
      Math.round(flagship.maxShield * shieldBoost),
      null
    );
    const synced = syncUnitTotalShieldFromArcs(flagship);
    flagship.shield = synced.shield;
    flagship.maxShield = synced.maxShield;
  }

  const alliedUnits: SpaceRtsUnit[] = [flagship];
  let alliedInterdictorUnitId: string | null = flagship.isInterdictor ? flagship.id : null;

  // Hydrate up to 6 escort vessels with real integrity & power scaling
  escorts.forEach((escort, idx) => {
    const cls = mapFleetShipClassToRtsClass(escort.shipClass, escort.category);
    const integrityFactor = 0.45 + (0.55 * clamp(escort.integrity, 10, 100)) / 100;
    const escortScale =
      (0.85 + Math.min(0.65, escort.power * 0.009)) * integrityFactor * formationScale;
    const spreadY =
      escorts.length <= 1
        ? RTS_WORLD_H * 0.34
        : RTS_WORLD_H * (0.18 + (idx / Math.max(1, escorts.length - 1)) * 0.64);
    const xPos = cls === 'capital' ? 148 : cls === 'frigate' ? 182 : 208;
    const isInterdictor =
      escort.hullId.toLowerCase().includes('interdictor') ||
      escort.hullName.toLowerCase().includes('interdictor');
    const unit = makeFleetUnit('allied', cls, xPos, spreadY, lore, escortScale, 0, {
      sourceEscortId: escort.id,
      hullId: escort.hullId,
      customName: escort.name,
      isInterdictor,
    });
    unit.damage = Math.max(2, Math.round(unit.damage * (1 + numericMods.shipDeckAttackPct / 100)));
    if (isInterdictor && !alliedInterdictorUnitId) {
      alliedInterdictorUnitId = unit.id;
    }
    alliedUnits.push(unit);
  });

  // Deploy initial forward wingmen from Squadron complement
  const activeWingCount = Math.min(4, Math.max(1, Math.ceil((fc.wingmenCount ?? 0) / 2)));
  for (let i = 0; i < activeWingCount; i += 1) {
    const y = RTS_WORLD_H * (0.28 + (i / Math.max(1, activeWingCount)) * 0.44);
    alliedUnits.push(
      makeFleetUnit('allied', 'fighter', 236, y, lore, 1.05 * formationScale, 0, {
        isWingInterceptor: true,
        customName: `${lore.allied.starfighter} Wing ${i + 1}`,
      })
    );
  }

  const enemyUnits = buildEnemyTaskForceUnits(
    theater.id,
    context.enemyCallsign,
    lore,
    cfg.difficulty,
    cfg.hasInterdictor,
    Math.max(8, state.stats?.combat ? Math.round(state.stats.combat / 5) : 10),
    nemesis
  );

  const effectiveBlockadeMode: BlockadeMode =
    cfg.blockadeMode === 'break_blockade' || nemesis.refits.includes('gravity_projectors')
      ? 'break_blockade'
      : 'skirmish';

  const rtsState = createSpaceRtsState(lore, {
    difficulty: cfg.difficulty,
    rankTier: Math.max(10, Math.min(18, Math.round((theater.difficulty - 50) / 6))),
    enemyForceName: context.enemyCallsign,
    scenarioTitle: context.theaterTitle,
    planetName: context.sectorName,
    blockadeMode: effectiveBlockadeMode,
    ionCooldownScale: numericMods.shipDeckIonCooldownScale,
    wingReserves: numericMods.wingReserves,
    wingMaxReserves: numericMods.wingReserves,
    customAlliedUnits: alliedUnits,
    customEnemyUnits: enemyUnits,
    customPopCap: 24 + escorts.length * 2,
    customStartingCp: numericMods.startingCp,
    customMaxCp: 160,
    customEchelonLabel: `${fc.callsign} Task Force`,
    alliedInterdictorUnitId,
    startPaused: true,
    initialSpeed: 1,
    autoPauseOnAlerts: true,
    shipModuleModifiers: {
      firepowerBonus: mods.loadoutPowerTotal * 0.4 + numericMods.combatStatFirepowerPct,
      shieldCapacityBonus: mods.officerPowerTotal * 0.35 + numericMods.shipDeckDefensePct,
      hardpointBreachPct: hasBoardingCaptain ? 20 : 0,
    },
  });

  const breakdown = computeFleetTacticalBreakdown(state, theater.id, catalog, {
    commander: context.enemyCommander,
    callsign: context.enemyCallsign,
  })!;

  return { rtsState, lore, context, nemesis, breakdown };
}

/**
 * Persists the completed Empire at War tactical space battle back into the player's
 * Fleet Command roster, escort hulls, credits, faction standing, officers, and battle log.
 */
export function commitFleetTacticalBattleOutcome(
  state: CharacterState,
  finalRts: SpaceRtsState,
  battleContext: FleetTacticalLaunchContext,
  _catalog?: GameCatalog,
  rng: () => number = Math.random
): FleetTacticalCommitResult {
  const fc = state.fleetCommand;
  if (!fc) {
    return { state, success: false, message: 'No active fleet command.' };
  }
  const theater =
    getFleetTacticalTheaters().find((t) => t.id === battleContext.theaterId) ??
    getFleetTacticalTheaters()[0];

  let workingState = state;
  const launchedFresh = !battleContext.existingBattleId && !battleContext.isNemesisAmbush;
  if (launchedFresh) {
    const elig = checkFleetTacticalLaunchEligibility(state, theater.id, null);
    if (!elig.allowed) {
      return { state, success: false, message: elig.reason ?? 'Unable to commit battle outcome.' };
    }
    const apCheck = spendActionPoint(state, `fleet:battle:${theater.id}`);
    if (!apCheck.allowed) {
      return { state, success: false, message: apCheck.message };
    }
    workingState = apCheck.state;
  }

  const workingFc = workingState.fleetCommand!;
  const mods = computeFleetAggregateModifiers(workingState);
  const formationBonuses = getActiveFleetFormationBonuses(workingState);
  const wearScale = Math.max(
    0.55,
    mods.readinessDrainMultiplier * formationBonuses.readinessDrainMultiplier
  );

  const outcome: 'victory' | 'retreat' | 'defeat' = finalRts.won
    ? 'victory'
    : finalRts.retreated
      ? 'retreat'
      : 'defeat';

  const allyFlagship = getFlagshipUnit(finalRts.units, 'allied');
  const flagshipHpPct = allyFlagship
    ? clamp(Math.round((allyFlagship.hp / Math.max(1, allyFlagship.maxHp)) * 100), 5, 100)
    : outcome === 'defeat'
      ? 25
      : 65;

  const readinessDrop =
    outcome === 'victory'
      ? Math.max(6, Math.round((theater.readinessCost * 0.72 + (100 - flagshipHpPct) * 0.18) * wearScale))
      : outcome === 'retreat'
        ? Math.max(6, Math.round((theater.readinessCost * 0.5 + (100 - flagshipHpPct) * 0.14) * wearScale))
        : Math.max(14, Math.round((theater.readinessCost + 14) * wearScale));

  const nextReadiness = clamp(workingFc.readiness - readinessDrop, 10, 100);

  // Persist escort hull damage & ship losses
  const escortsDamaged: string[] = [];
  const escortsLost: string[] = [];
  const nextEscorts: FleetEscortShip[] = [];

  for (const escort of workingFc.escortShips ?? []) {
    const unit = finalRts.units.find((u) => u.sourceEscortId === escort.id);
    if (!unit) {
      nextEscorts.push(escort);
      continue;
    }
    if (!unit.alive) {
      escortsLost.push(escort.name);
      continue;
    }
    const combatHpRatio = clamp(Math.round((unit.hp / Math.max(1, unit.maxHp)) * 100), 12, 100);
    const scaledIntegrity =
      combatHpRatio >= 99
        ? escort.integrity
        : clamp(
            Math.round(escort.integrity * (0.4 + 0.6 * (combatHpRatio / 100))),
            12,
            escort.integrity
          );
    if (scaledIntegrity < escort.integrity) {
      escortsDamaged.push(`${escort.name} (${scaledIntegrity}%)`);
    }
    nextEscorts.push({
      ...escort,
      integrity: scaledIntegrity,
    });
  }

  const rewardMult = formationBonuses.fleetRewardMultiplier;
  const tacticalBonusCr =
    finalRts.enemyShipsDestroyed * 750 + finalRts.hardpointsDestroyed * 1200;
  const nemesisBountyAwarded =
    outcome === 'victory' && battleContext.isExistingNemesis
      ? battleContext.nemesisBountyCr ?? 0
      : 0;
  const creditsEarned =
    (outcome === 'victory'
      ? Math.round(theater.creditReward * rewardMult) + tacticalBonusCr + nemesisBountyAwarded
      : outcome === 'retreat'
        ? Math.round(theater.salvageValue * 0.45) + Math.round(tacticalBonusCr * 0.5)
        : Math.round(theater.salvageValue * 0.35));

  const repEarned =
    outcome === 'victory' ? theater.repReward + (nemesisBountyAwarded > 0 ? 3 : 0) : outcome === 'retreat' ? 2 : -4;

  const xpAward = outcome === 'victory' ? 54 : outcome === 'retreat' ? 28 : 22;
  const { officers: nextOfficers, promotions: officerPromotions } = grantFleetOfficersXp(
    workingFc.officers,
    xpAward
  );

  // Prize Capture Eligibility
  const enemyHull =
    getFleetHullById(battleContext.enemyHullId) ?? getFleetCatalogData().hulls[0];
  const blockadeClearedBonus =
    finalRts.blockade?.mode === 'break_blockade' && !finalRts.blockade.gravityWellActive ? 14 : 0;
  const captureChance = clamp(
    30 +
      mods.captureChanceBonus +
      finalRts.hardpointsDestroyed * 10 +
      blockadeClearedBonus,
    15,
    95
  );
  const prizeOffer: FleetPrizeOffer | null =
    outcome === 'victory' && enemyHull.capturable && rng() * 100 <= captureChance
      ? {
          hullId: enemyHull.id,
          hullName: enemyHull.name,
          shipClass: enemyHull.shipClass,
          category: enemyHull.category,
          power: enemyHull.escortPower,
          annualUpkeep: Math.round(enemyHull.annualUpkeep * 0.75),
          salvageCredits: Math.round(theater.salvageValue * 1.15),
          enemyCallsign: battleContext.enemyCallsign,
        }
      : null;

  const prevStats = workingFc.battleStats ?? {
    sortiesWon: 0,
    majorBattlesWon: 0,
    shipsCaptured: 0,
  };

  const scaledStats = applyScaledStatMods(workingState, {
    combat: outcome === 'victory' ? 3 : 1,
    morale: outcome === 'victory' ? 8 : outcome === 'retreat' ? 1 : -6,
  });

  const nextRep = {
    ...workingState.factionRep,
    [workingState.factionId]: clamp(
      (workingState.factionRep[workingState.factionId] ?? 0) + repEarned,
      -100,
      100
    ),
  };

  const battleSummary =
    outcome === 'victory'
      ? `Secured orbital supremacy over ${battleContext.sectorName}, destroying ${finalRts.enemyShipsDestroyed} hostile vessels and ${finalRts.hardpointsDestroyed} subsystem hardpoints.`
      : outcome === 'retreat'
        ? `Executed a disciplined hyperspace withdrawal from ${battleContext.sectorName} (+${creditsEarned.toLocaleString()} cr salvage).`
        : `${battleContext.enemyCallsign} forced ${workingFc.callsign} out of the sector after sustained hull attrition.`;

  const existingLogs = workingFc.activeBattle?.log ?? [];
  const tacticalEntry: FleetBattleLogEntry = {
    phase: 3,
    maneuverLabel: 'Empire at War Tactical Command',
    summary: battleSummary,
    edgeDelta: finalRts.hardpointsDestroyed * 8,
    integrityDelta: -readinessDrop,
    enemyDelta: outcome === 'victory' ? -100 : -45,
  };

  const resolvedActiveBattle: FleetActiveBattleState = {
    id:
      battleContext.existingBattleId ??
      `bat_tactical_${theater.id}_${workingState.currentYear}`,
    theaterId: theater.id,
    theaterTitle: theater.title,
    sectorName: battleContext.sectorName,
    enemyCallsign: battleContext.enemyCallsign,
    enemyCommander: battleContext.enemyCommander,
    enemyHullId: battleContext.enemyHullId,
    enemyHullName: battleContext.enemyHullName,
    phase: 4,
    fleetIntegrity: flagshipHpPct,
    enemyStrength: outcome === 'victory' ? 0 : 45,
    tacticalEdge: outcome === 'victory' ? 25 : 0,
    boardingProgress: prizeOffer ? 85 : 25,
    outcome,
    creditsEarned,
    repEarned,
    prizeOffer,
    prizeResolved: !prizeOffer,
    nemesisTier: battleContext.nemesisTier,
    nemesisRefits: battleContext.nemesisRefits,
    log: [...existingLogs, tacticalEntry],
  };

  const ribbonOutcome =
    outcome === 'victory'
      ? awardCampaignVictoryRibbon(workingFc.campaignRibbons, {
          sectorName: battleContext.sectorName,
          planetId: workingState.currentPlanetId,
          theater: 'fleet',
          battleTitle: battleContext.theaterTitle,
          enemyCommander: battleContext.enemyCommander,
          yearEarned: workingState.currentYear,
          ageEarned: workingState.age,
          nemesisDefeated: Boolean(battleContext.isExistingNemesis && (battleContext.nemesisTier ?? 1) >= 2),
          decisive: flagshipHpPct >= 70 && escortsLost.length === 0,
        })
      : null;

  const lostNote =
    escortsLost.length > 0 ? ` Lost escorts: ${escortsLost.join(', ')}.` : '';
  const promoNote =
    officerPromotions.length > 0 ? ` ${officerPromotions.join('; ')}.` : '';
  const prizeNote = prizeOffer
    ? ` Disabled ${prizeOffer.hullName} ("${prizeOffer.enemyCallsign}") ready for prize capture!`
    : '';
  const ribbonNote = ribbonOutcome ? ` Awarded ${ribbonOutcome.awarded.title}.` : '';
  const bountyNote =
    nemesisBountyAwarded > 0
      ? ` Claimed +${nemesisBountyAwarded.toLocaleString()} cr Nemesis Bounty.`
      : '';

  const chronicleTitle =
    outcome === 'victory'
      ? `Tactical Naval Victory: ${theater.title}`
      : outcome === 'retreat'
        ? `Tactical Withdrawal: ${theater.title}`
        : `Hard-Fought Defeat: ${theater.title}`;

  const baseState: CharacterState = {
    ...workingState,
    credits: workingState.credits + creditsEarned,
    peakCredits: Math.max(workingState.peakCredits, workingState.credits + creditsEarned),
    factionRep: nextRep,
    stats: scaledStats.stats,
    statProgress: scaledStats.statProgress,
    fleetCommand: {
      ...workingFc,
      readiness: nextReadiness,
      missionsCompleted: workingFc.missionsCompleted + 1,
      lastMajorBattleYear: battleContext.isNemesisAmbush
        ? workingFc.lastMajorBattleYear
        : workingState.currentYear,
      escortShips: nextEscorts,
      officers: nextOfficers,
      activeBattle: resolvedActiveBattle,
      campaignRibbons: ribbonOutcome ? ribbonOutcome.ribbons : workingFc.campaignRibbons,
      battleStats: {
        sortiesWon: prevStats.sortiesWon,
        majorBattlesWon: prevStats.majorBattlesWon + (outcome === 'victory' ? 1 : 0),
        shipsCaptured: prevStats.shipsCaptured,
      },
    },
    chronicle: [
      makeChronicle(
        workingState,
        'fleet_tactical_battle',
        outcome === 'defeat' ? 'warning' : 'milestone',
        chronicleTitle,
        `${workingFc.callsign} engaged ${battleContext.enemyCommander} (${battleContext.enemyCallsign}) over ${battleContext.sectorName} (+${creditsEarned.toLocaleString()} cr, ${repEarned >= 0 ? `+${repEarned}` : repEarned} standing).${bountyNote}${ribbonNote}${lostNote}${prizeNote}${promoNote}`
      ),
      ...workingState.chronicle,
    ].slice(0, 120),
  };

  const escalated = escalateNemesisAdmiral(
    baseState,
    battleContext.enemyCommander,
    workingState.factionId,
    outcome,
    battleContext.enemyCallsign
  );

  const nextState = escalated.state;
  const nemesisEscalation: FleetNemesisEscalationSummary = {
    name: escalated.entry.name,
    previousTier: escalated.previousTier,
    newTier: escalated.newTier,
    tierTitle: NEMESIS_GRUDGE_TIERS[escalated.newTier].title,
    newlyFittedLabels: escalated.newlyFitted.map((r) => `${r.label} (${r.shortTag})`),
    bountyAwarded: nemesisBountyAwarded,
  };

  const report: FleetTacticalOutcomeReport = {
    outcome,
    creditsEarned,
    repEarned,
    readinessDrop,
    escortsDamaged,
    escortsLost,
    officerPromotions,
    prizeOffer,
    earnedRibbon: ribbonOutcome?.awarded ?? null,
    nemesisEscalation,
  };

  return {
    state: nextState,
    success: true,
    report,
    message:
      outcome === 'victory'
        ? `Victory at ${theater.title}! +${creditsEarned.toLocaleString()} cr${ribbonOutcome ? ` · ${ribbonOutcome.awarded.title}` : ''}${prizeOffer ? ' · Prize vessel disabled!' : ''}`
        : outcome === 'retreat'
          ? `Withdrew from ${theater.title} (+${creditsEarned.toLocaleString()} cr salvage).`
          : `Forced back at ${theater.title}. Regroup at Drydock.`,
  };
}
