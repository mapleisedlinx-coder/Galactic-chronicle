import type { ResolvedEraCombatLore } from './eraLoreProfile';
import type { EawHardpoint, EawHardpointId, EawPowerMode } from './empireAtWarEngine';
import {
  getSpaceCombatMapById,
  selectAutoSpaceCombatMap,
  type SpaceMapZoneDef,
} from './combatMaps';
import {
  clampRankTier,
  matchesSpaceTaskForceGroup,
  resolveSpaceDifficultyConfig,
  resolveSpaceEchelon,
  type SpaceTaskForceGroupId,
} from './combatEchelons';

// ============================================================================
// STAR WARS: EMPIRE AT WAR — TIER-SCALED REAL-TIME SPACE RTS ENGINE
// ============================================================================

export type SpaceRtsUnitClass = 'capital' | 'frigate' | 'corvette' | 'bomber' | 'fighter';
export type FleetFormationId = 'wedge' | 'screen' | 'broadside' | 'swarm';
export type SpaceRtsSpeedMultiplier = 0.5 | 1 | 2;

export interface SpaceRtsIncomingAlert {
  id: string;
  kind: 'broadside' | 'reinforcement' | 'hangar';
  label: string;
  countdownSec: number;
  x: number;
  y: number;
  color: string;
}

export interface SpaceRtsUnit {
  id: string;
  name: string;
  unitClass: SpaceRtsUnitClass;
  side: 'allied' | 'enemy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // radians
  speed: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  range: number;
  damage: number;
  fireInterval: number;
  fireCooldown: number;
  alive: boolean;
  isFlagship?: boolean;
  isDreadnought?: boolean;
  /** Hyperspace drop-in visual timer (seconds remaining) */
  hyperspaceTimer: number;
  /** Player or AI waypoint target */
  moveTarget: { x: number; y: number } | null;
  /** Explicit attack target unitId */
  targetUnitId: string | null;
  /** Explicit enemy capital hardpoint focus */
  targetHardpointId: EawHardpointId | null;
}

export interface SpaceRtsProjectile {
  id: string;
  side: 'allied' | 'enemy';
  kind: 'laser' | 'turbolaser' | 'torpedo' | 'ion';
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  color: string;
  damage: number;
  bypassesShield: boolean;
  targetUnitId: string;
  targetHardpointId: EawHardpointId | null;
  life: number;
  maxLife: number;
}

export interface SpaceRtsEvent {
  kind: 'explosion' | 'hardpoint_destroyed' | 'hyperspace' | 'barrage' | 'hit';
  x: number;
  y: number;
  color: string;
  text?: string;
  targetUnitId?: string;
  shieldAbsorbed?: boolean;
  impactAngle?: number;
}

export interface SpaceRtsReinforcementOption {
  unitClass: SpaceRtsUnitClass;
  name: string;
  role: string;
  cpCost: number;
  popCost: number;
}

export interface TierFleetOrderOfBattle {
  rankTier: number;
  echelonLabel: string;
  startingShips: number;
  alliedClasses: SpaceRtsUnitClass[];
  enemyClasses: SpaceRtsUnitClass[];
  hasCapitalFlagship: boolean;
  hasDreadnought: boolean;
  canCallCapitalReinforcement: boolean;
  popCap: number;
  maxCommandPoints: number;
  startingCommandPoints: number;
}

export interface SpaceRtsState {
  width: number;
  height: number;
  mapId: string;
  mapName: string;
  mapBiome: string;
  mapTacticalSummary: string;
  mapZones: SpaceMapZoneDef[];
  relayOwners: Record<string, 'allied' | 'enemy' | 'neutral'>;
  pylonCooldowns: Record<string, number>;
  rankTier: number;
  difficulty: 'standard' | 'veteran' | 'elite';
  echelonLabel: string;
  formation: FleetFormationId;
  elapsed: number;
  paused: boolean;
  pauseReason: string | null;
  autoPauseOnAlerts: boolean;
  flagshipLowShieldAlerted: boolean;
  speedMultiplier: SpaceRtsSpeedMultiplier;
  incomingAlerts: SpaceRtsIncomingAlert[];
  activeAcePerkNames: string[];
  aceDamageMult: number;
  aceHardpointMult: number;
  aceCpRateBonus: number;
  powerMode: EawPowerMode;
  commandPoints: number;
  maxCommandPoints: number;
  popUsed: number;
  popCap: number;
  units: SpaceRtsUnit[];
  projectiles: SpaceRtsProjectile[];
  enemyHardpoints: EawHardpoint[];
  selectedUnitIds: string[];
  focusedHardpointId: EawHardpointId;
  barrageCooldown: number;
  barrageMaxCooldown: number;
  ionCooldown: number;
  ionMaxCooldown: number;
  torpedoRunCooldown: number;
  torpedoRunMaxCooldown: number;
  shieldOverchargeCooldown: number;
  shieldOverchargeMaxCooldown: number;
  enemyHangarTimer: number;
  enemyReinforceTimer: number;
  enemyReinforcementsLeft: number;
  enemyBroadsideTimer: number;
  finished: boolean;
  won: boolean;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalShieldsRestored: number;
  hardpointsDestroyed: number;
  enemyShipsDestroyed: number;
  alliedShipsLost: number;
  highestSingleHit: number;
  lastCallout: string;
  pendingEvents: SpaceRtsEvent[];
  reinforcementCatalog: SpaceRtsReinforcementOption[];
}

export const RTS_WORLD_W = 720;
export const RTS_WORLD_H = 400;

let rtsSeq = 1;

function nextId(prefix: string): string {
  rtsSeq += 1;
  return `${prefix}_${rtsSeq}`;
}

export function getHardpointWorldPos(
  flagship: SpaceRtsUnit,
  hp: EawHardpoint
): { x: number; y: number } {
  const scale = flagship.isDreadnought ? 1.2 : 1;
  return {
    x: flagship.x + hp.relX * 155 * scale,
    y: flagship.y + hp.relY * 118 * scale,
  };
}

export function getFlagshipUnit(
  units: SpaceRtsUnit[],
  side: 'allied' | 'enemy'
): SpaceRtsUnit | undefined {
  return (
    units.find((u) => u.side === side && u.alive && u.isFlagship) ??
    units.find((u) => u.side === side && u.alive && u.unitClass === 'capital') ??
    units.find((u) => u.side === side && u.alive) ??
    units.find((u) => u.side === side && u.isFlagship) ??
    units.find((u) => u.side === side && u.unitClass === 'capital') ??
    units.find((u) => u.side === side)
  );
}

/**
 * Resolves the data-driven Star Wars naval Order of Battle scaled by player Rank Tier (1..20):
 * Scales from a lone starfighter (Tiers 1-2) up to a 22-ship Supreme Grand Armada (Tiers 17-20).
 */
export function resolveTierFleetOrderOfBattle(
  rawTier: number | undefined,
  difficulty: 'standard' | 'veteran' | 'elite',
  lore: ResolvedEraCombatLore
): TierFleetOrderOfBattle {
  const rankTier = clampRankTier(rawTier, 9);
  const echelon = resolveSpaceEchelon(rankTier);

  const enemyClasses =
    difficulty === 'elite'
      ? echelon.enemyClassesElite
      : difficulty === 'veteran'
        ? echelon.enemyClassesVeteran
        : echelon.enemyClassesStandard;

  const echelonLabel = echelon.labelTemplate
    .replace('{tier}', String(rankTier))
    .replace('{fighter}', lore.allied.starfighter)
    .replace('{corvette}', lore.allied.corvette);

  return {
    rankTier,
    echelonLabel,
    startingShips: echelon.alliedClasses.length,
    alliedClasses: [...echelon.alliedClasses],
    enemyClasses: [...enemyClasses],
    hasCapitalFlagship: echelon.hasCapitalFlagship,
    hasDreadnought: echelon.hasDreadnought,
    canCallCapitalReinforcement: echelon.canCallCapitalReinforcement,
    popCap: echelon.popCap,
    maxCommandPoints: echelon.maxCommandPoints,
    startingCommandPoints: echelon.startingCommandPoints,
  };
}

function getPopCost(unitClass: SpaceRtsUnitClass): number {
  switch (unitClass) {
    case 'capital':
      return 5;
    case 'frigate':
      return 3;
    case 'corvette':
    case 'bomber':
      return 2;
    case 'fighter':
    default:
      return 1;
  }
}

function makeFleetUnit(
  side: 'allied' | 'enemy',
  unitClass: SpaceRtsUnitClass,
  x: number,
  y: number,
  lore: ResolvedEraCombatLore,
  statScale = 1,
  hyperspaceTimer = 0,
  opts?: { isFlagship?: boolean; isDreadnought?: boolean }
): SpaceRtsUnit {
  const profile = side === 'allied' ? lore.allied : lore.enemy;
  const facing = side === 'allied' ? 0 : Math.PI;
  const dreadMult = opts?.isDreadnought && unitClass === 'capital' ? 1.32 : 1;

  const blueprints: Record<
    SpaceRtsUnitClass,
    {
      name: string;
      speed: number;
      radius: number;
      hp: number;
      shield: number;
      range: number;
      damage: number;
      fireInterval: number;
    }
  > = {
    capital: {
      name: opts?.isDreadnought ? `Super ${profile.capitalShip}` : profile.capitalShip,
      speed: 10,
      radius: opts?.isDreadnought ? 52 : 44,
      hp: Math.round(280 * statScale * dreadMult),
      shield: Math.round(130 * statScale * dreadMult),
      range: 340,
      damage: Math.round(16 * statScale * (opts?.isDreadnought ? 1.25 : 1)),
      fireInterval: 2.05,
    },
    frigate: {
      name: profile.frigate,
      speed: 24,
      radius: 22,
      hp: Math.round(92 * statScale),
      shield: Math.round(52 * statScale),
      range: 255,
      damage: Math.round(11 * statScale),
      fireInterval: 1.65,
    },
    corvette: {
      name: profile.corvette,
      speed: 36,
      radius: 17,
      hp: Math.round(64 * statScale),
      shield: Math.round(34 * statScale),
      range: 205,
      damage: Math.round(7 * statScale),
      fireInterval: 0.82,
    },
    bomber: {
      name: profile.bomber,
      speed: 40,
      radius: 13,
      hp: Math.round(42 * statScale),
      shield: Math.round(16 * statScale),
      range: 175,
      damage: Math.round(15 * statScale),
      fireInterval: 2.15,
    },
    fighter: {
      name: profile.starfighter,
      speed: 52,
      radius: 11,
      hp: Math.round(34 * statScale),
      shield: Math.round(14 * statScale),
      range: 155,
      damage: Math.round(6 * statScale),
      fireInterval: 0.85,
    },
  };

  const bp = blueprints[unitClass];
  return {
    id: nextId(`${side}_${unitClass}`),
    name: bp.name,
    unitClass,
    side,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: facing,
    speed: bp.speed,
    radius: bp.radius,
    hp: bp.hp,
    maxHp: bp.hp,
    shield: bp.shield,
    maxShield: bp.shield,
    range: bp.range,
    damage: bp.damage,
    fireInterval: bp.fireInterval,
    fireCooldown: 0.4 + Math.random() * 0.5,
    alive: true,
    isFlagship: Boolean(opts?.isFlagship),
    isDreadnought: Boolean(opts?.isDreadnought),
    hyperspaceTimer,
    moveTarget: null,
    targetUnitId: null,
    targetHardpointId: null,
  };
}

function buildFormationSlots(
  classes: SpaceRtsUnitClass[],
  side: 'allied' | 'enemy',
  lore: ResolvedEraCombatLore,
  statScale: number,
  hasDreadnought: boolean
): SpaceRtsUnit[] {
  const capitals = classes.filter((c) => c === 'capital');
  const frigates = classes.filter((c) => c === 'frigate');
  const corvettes = classes.filter((c) => c === 'corvette');
  const bombers = classes.filter((c) => c === 'bomber');
  const fighters = classes.filter((c) => c === 'fighter');

  const xBase = side === 'allied' ? 112 : RTS_WORLD_W - 118;
  const dir = side === 'allied' ? 1 : -1;
  const units: SpaceRtsUnit[] = [];

  const spreadVertical = (count: number, idx: number, span = 270) => {
    if (count <= 1) return RTS_WORLD_H * 0.5;
    const step = span / Math.max(1, count - 1);
    return RTS_WORLD_H * 0.5 - span / 2 + idx * step;
  };

  capitals.forEach((cls, idx) => {
    const isFlagship = idx === 0;
    let y = RTS_WORLD_H * 0.5;
    let xOffset = 0;
    if (capitals.length === 2) {
      y = idx === 0 ? RTS_WORLD_H * 0.34 : RTS_WORLD_H * 0.68;
      xOffset = idx === 0 ? 0 : -dir * 16;
    } else if (capitals.length === 3) {
      y = idx === 0 ? RTS_WORLD_H * 0.5 : idx === 1 ? RTS_WORLD_H * 0.21 : RTS_WORLD_H * 0.79;
      xOffset = idx === 0 ? 0 : -dir * 18;
    } else if (capitals.length >= 4) {
      const slots = [0.42, 0.18, 0.78, 0.58];
      y = RTS_WORLD_H * (slots[idx] ?? 0.5);
      xOffset = idx === 0 ? dir * 8 : idx === 3 ? -dir * 32 : -dir * 14;
    }
    const x = Math.max(58, Math.min(RTS_WORLD_W - 58, xBase + xOffset));
    units.push(
      makeFleetUnit(side, cls, x, y, lore, statScale, 0, {
        isFlagship,
        isDreadnought: isFlagship && hasDreadnought,
      })
    );
  });

  const leadClassPresent = capitals.length > 0;

  frigates.forEach((cls, idx) => {
    const isFlagship = !leadClassPresent && idx === 0;
    const x = leadClassPresent ? xBase + dir * (64 + (idx % 2) * 14) : xBase + dir * 24;
    const y = spreadVertical(frigates.length, idx, 250);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0, { isFlagship }));
  });

  corvettes.forEach((cls, idx) => {
    const isFlagship = !leadClassPresent && frigates.length === 0 && idx === 0;
    const x = leadClassPresent ? xBase + dir * (92 + (idx % 2) * 12) : xBase + dir * 48;
    const y =
      corvettes.length === 1 && leadClassPresent
        ? RTS_WORLD_H * 0.3
        : spreadVertical(corvettes.length, idx, 275);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0, { isFlagship }));
  });

  bombers.forEach((cls, idx) => {
    const x = xBase + dir * (108 + (idx % 2) * 14);
    const y =
      bombers.length === 1 && leadClassPresent
        ? RTS_WORLD_H * 0.72
        : spreadVertical(bombers.length, idx, 285);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0));
  });

  fighters.forEach((cls, idx) => {
    const isFlagship =
      !leadClassPresent && frigates.length === 0 && corvettes.length === 0 && idx === 0;
    const x = leadClassPresent ? xBase + dir * (126 + (idx % 2) * 16) : xBase + dir * 70;
    const y =
      fighters.length === 1 && leadClassPresent
        ? RTS_WORLD_H * 0.5
        : spreadVertical(fighters.length, idx, 310);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0, { isFlagship }));
  });

  return units;
}

export interface SpaceRtsShipModuleModifiers {
  firepowerBonus?: number;
  shieldCapacityBonus?: number;
  mitigationPct?: number;
  shieldRegenBonusPct?: number;
  hullIntegrityBonus?: number;
  ionDisableBonusPct?: number;
  hardpointBreachPct?: number;
}

export interface SpaceRtsAcePerkModifiers {
  damagePct?: number;
  hardpointDamagePct?: number;
  shieldCapacityPct?: number;
  shieldRegenPct?: number;
  cooldownReductionPct?: number;
  cpRateBonus?: number;
  activePerkNames?: string[];
}

export function createSpaceRtsState(
  lore: ResolvedEraCombatLore,
  options?: {
    difficulty?: 'standard' | 'veteran' | 'elite';
    rankTier?: number;
    attackBonus?: number;
    defenseBonus?: number;
    enemyForceName?: string;
    ionCooldownScale?: number;
    shipModuleModifiers?: SpaceRtsShipModuleModifiers;
    acePerkModifiers?: SpaceRtsAcePerkModifiers;
    startPaused?: boolean;
    initialSpeed?: SpaceRtsSpeedMultiplier;
    autoPauseOnAlerts?: boolean;
    mapId?: string;
    planetName?: string | null;
    locationName?: string | null;
    scenarioTitle?: string | null;
  }
): SpaceRtsState {
  const difficulty = options?.difficulty ?? 'standard';
  const selectedMap = options?.mapId
    ? getSpaceCombatMapById(options.mapId)
    : selectAutoSpaceCombatMap({
        planetName: options?.planetName,
        locationName: options?.locationName,
        scenarioTitle: options?.scenarioTitle ?? options?.enemyForceName,
        seed: `${lore.eraLabel}:${options?.enemyForceName ?? difficulty}`,
      });
  const oob = resolveTierFleetOrderOfBattle(options?.rankTier, difficulty, lore);
  const diffCfg = resolveSpaceDifficultyConfig(difficulty);
  const allyScale = 1 + Math.min(0.35, ((options?.attackBonus ?? 0) + (options?.defenseBonus ?? 0)) * 0.012);
  const enemyScale = diffCfg.enemyStatScale;
  const mods = options?.shipModuleModifiers;
  const ace = options?.acePerkModifiers;

  const alliedUnitsRaw = buildFormationSlots(
    oob.alliedClasses,
    'allied',
    lore,
    allyScale,
    oob.hasDreadnought
  );
  const aceDmgMult = 1 + Math.min(0.55, (ace?.damagePct ?? 0) * 0.01);
  const aceShdMult = 1 + Math.min(0.55, (ace?.shieldCapacityPct ?? 0) * 0.01);
  const aceHardpointMult = 1 + Math.min(0.65, (ace?.hardpointDamagePct ?? 0) * 0.01);
  const aceCooldownScale = Math.max(0.55, 1 - Math.min(45, ace?.cooldownReductionPct ?? 0) * 0.01);

  const dmgMult = (1 + Math.min(0.45, (mods?.firepowerBonus ?? 0) * 0.014)) * aceDmgMult;
  const shdMult = (1 + Math.min(0.55, (mods?.shieldCapacityBonus ?? 0) * 0.0075)) * aceShdMult;
  const hullMult = 1 + Math.min(0.35, ((mods?.hullIntegrityBonus ?? 0) + (mods?.mitigationPct ?? 0) * 0.5) * 0.01);
  const alliedUnits = alliedUnitsRaw.map((u) => {
    const nextMaxHp = Math.round(u.maxHp * hullMult);
    const nextMaxShield = Math.round(u.maxShield * shdMult);
    return {
      ...u,
      damage: Math.round(u.damage * dmgMult),
      hp: nextMaxHp,
      maxHp: nextMaxHp,
      shield: nextMaxShield,
      maxShield: nextMaxShield,
    };
  });
  const enemyUnits = buildFormationSlots(
    oob.enemyClasses,
    'enemy',
    lore,
    enemyScale,
    oob.hasDreadnought && difficulty === 'elite'
  );

  const hasEnemyCapital = enemyUnits.some((u) => u.unitClass === 'capital');
  const hpBase = Math.round(78 * enemyScale * (oob.rankTier >= 17 ? 1.25 : 1));
  const enemyHardpoints: EawHardpoint[] = hasEnemyCapital
    ? [
        {
          id: 'shields',
          label: 'Shield Generator',
          effectText: 'Drops deflectors (+30% hull DMG)',
          hp: hpBase,
          maxHp: hpBase,
          destroyed: false,
          relX: -0.04,
          relY: -0.34,
        },
        {
          id: 'turbolasers',
          label: 'Heavy Turbolasers',
          effectText: 'Halves enemy broadside fire rate',
          hp: Math.round(hpBase * 1.05),
          maxHp: Math.round(hpBase * 1.05),
          destroyed: false,
          relX: -0.32,
          relY: 0,
        },
        {
          id: 'hangar',
          label: 'Hangar Bay',
          effectText: 'Stops enemy fighter launches',
          hp: Math.round(hpBase * 0.9),
          maxHp: Math.round(hpBase * 0.9),
          destroyed: false,
          relX: 0.02,
          relY: 0.32,
        },
        {
          id: 'engines',
          label: 'Ion Engines',
          effectText: 'Immobilizes enemy flagship',
          hp: Math.round(hpBase * 0.85),
          maxHp: Math.round(hpBase * 0.85),
          destroyed: false,
          relX: 0.34,
          relY: 0.02,
        },
      ]
    : [];

  const reinforcementCatalog: SpaceRtsReinforcementOption[] = [
    {
      unitClass: 'fighter',
      name: lore.allied.starfighter,
      role: 'Anti-Fighter Interceptor',
      cpCost: 30,
      popCost: 1,
    },
    {
      unitClass: 'bomber',
      name: lore.allied.bomber,
      role: 'Hardpoint Torpedoes (2×)',
      cpCost: 40,
      popCost: 2,
    },
    {
      unitClass: 'corvette',
      name: lore.allied.corvette,
      role: 'Flak Point-Defense Screen',
      cpCost: 50,
      popCost: 2,
    },
    {
      unitClass: 'frigate',
      name: lore.allied.frigate,
      role: 'Heavy Broadside Escort',
      cpCost: 70,
      popCost: 3,
    },
  ];

  if (oob.canCallCapitalReinforcement) {
    reinforcementCatalog.push({
      unitClass: 'capital',
      name: lore.allied.capitalShip,
      role: 'Line-of-Battle Warship',
      cpCost: 110,
      popCost: 5,
    });
  }

  const units = [...alliedUnits, ...enemyUnits];
  const initialSelected = alliedUnits
    .filter((u) => !u.isFlagship || alliedUnits.length === 1)
    .map((u) => u.id);
  const popUsed = alliedUnits.reduce((sum, u) => sum + getPopCost(u.unitClass), 0);

  const relayOwners: Record<string, 'allied' | 'enemy' | 'neutral'> = {};
  const pylonCooldowns: Record<string, number> = {};
  for (const z of selectedMap.zones) {
    if (z.kind === 'relay') relayOwners[z.id] = 'neutral';
    if (z.kind === 'defense_pylon') pylonCooldowns[z.id] = 2.4;
  }

  return {
    width: RTS_WORLD_W,
    height: RTS_WORLD_H,
    mapId: selectedMap.id,
    mapName: selectedMap.name,
    mapBiome: selectedMap.biome,
    mapTacticalSummary: selectedMap.tacticalSummary,
    mapZones: selectedMap.zones,
    relayOwners,
    pylonCooldowns,
    rankTier: oob.rankTier,
    difficulty,
    echelonLabel: oob.echelonLabel,
    formation: 'wedge',
    elapsed: 0,
    paused: Boolean(options?.startPaused),
    pauseReason: options?.startPaused
      ? 'OPENING TACTICAL PAUSE — Review fleet positions, lock targets, then tap Resume.'
      : null,
    autoPauseOnAlerts: Boolean(options?.autoPauseOnAlerts),
    flagshipLowShieldAlerted: false,
    speedMultiplier: options?.initialSpeed ?? 1,
    incomingAlerts: [],
    activeAcePerkNames: ace?.activePerkNames ? [...ace.activePerkNames] : [],
    aceDamageMult: aceDmgMult,
    aceHardpointMult: aceHardpointMult,
    aceCpRateBonus: ace?.cpRateBonus ?? 0,
    powerMode: 'balanced',
    commandPoints: oob.startingCommandPoints,
    maxCommandPoints: oob.maxCommandPoints,
    popUsed,
    popCap: oob.popCap,
    units,
    projectiles: [],
    enemyHardpoints,
    selectedUnitIds: initialSelected,
    focusedHardpointId: 'shields',
    barrageCooldown: 0,
    barrageMaxCooldown: Math.max(8, Math.round(14 * aceCooldownScale)),
    ionCooldown: 0,
    ionMaxCooldown: Math.max(
      7,
      Math.round(
        18 *
          (options?.ionCooldownScale ?? 1) *
          (1 - Math.min(0.35, (mods?.ionDisableBonusPct ?? 0) * 0.01)) *
          aceCooldownScale
      )
    ),
    torpedoRunCooldown: 0,
    torpedoRunMaxCooldown: Math.max(
      8,
      Math.round(
        16 *
          (1 - Math.min(0.35, (mods?.hardpointBreachPct ?? 0) * 0.01)) *
          aceCooldownScale
      )
    ),
    shieldOverchargeCooldown: 0,
    shieldOverchargeMaxCooldown: Math.max(
      12,
      Math.round(
        diffCfg.shieldOverchargeBaseCooldown *
          (1 - Math.min(0.35, ((mods?.shieldRegenBonusPct ?? 0) + (ace?.shieldRegenPct ?? 0)) * 0.008)) *
          aceCooldownScale
      )
    ),
    enemyHangarTimer: diffCfg.enemyHangarInterval * 1.15,
    enemyReinforceTimer: 21.0,
    enemyReinforcementsLeft: diffCfg.enemyReinforceCount,
    enemyBroadsideTimer: diffCfg.enemyBroadsideCooldown * 1.25,
    finished: false,
    won: false,
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalShieldsRestored: 0,
    hardpointsDestroyed: 0,
    enemyShipsDestroyed: 0,
    alliedShipsLost: 0,
    highestSingleHit: 0,
    lastCallout: options?.startPaused
      ? `${oob.echelonLabel} ready in Tactical Pause — select a hardpoint or plot moves, then Resume!`
      : `${oob.echelonLabel} deployed! Use Task-Force groups or tap space to maneuver.`,
    pendingEvents: [],
    reinforcementCatalog,
  };
}

export function cycleSpaceRtsSpeed(current: SpaceRtsSpeedMultiplier): SpaceRtsSpeedMultiplier {
  if (current === 0.5) return 1;
  if (current === 1) return 2;
  return 0.5;
}

export function setSpaceRtsPaused(
  state: SpaceRtsState,
  paused: boolean,
  pauseReason: string | null = null
): SpaceRtsState {
  return {
    ...state,
    paused,
    pauseReason: paused ? pauseReason ?? 'TACTICAL PAUSE — Issue orders now, then Resume.' : null,
  };
}

export function setSpaceRtsAutoPause(state: SpaceRtsState, enabled: boolean): SpaceRtsState {
  return {
    ...state,
    autoPauseOnAlerts: enabled,
    lastCallout: enabled
      ? 'Auto-Pause on Tactical Alerts enabled — battle pauses when major threats occur.'
      : 'Auto-Pause on Alerts disabled — continuous real-time flow.',
  };
}

export function getSpaceRtsLiveObjective(state: SpaceRtsState): {
  step: string;
  detail: string;
  urgency: 'normal' | 'warning' | 'victory';
} {
  if (state.finished) {
    return {
      step: state.won ? 'Orbital Supremacy Achieved' : 'Task Force Forced to Withdraw',
      detail: state.lastCallout,
      urgency: state.won ? 'victory' : 'warning',
    };
  }
  const urgentAlert = state.incomingAlerts?.[0];
  if (urgentAlert && urgentAlert.countdownSec <= 3.0) {
    return {
      step: `ALERT (${Math.ceil(urgentAlert.countdownSec)}s): ${urgentAlert.label}`,
      detail:
        urgentAlert.kind === 'broadside'
          ? 'Shift Reactor to Shields or fire Shield Overcharge to absorb the incoming salvo!'
          : 'Hostile ships jumping in on the right flank — prepare escorts or Ion Overload!',
      urgency: 'warning',
    };
  }
  const shieldsHp = state.enemyHardpoints.find((h) => h.id === 'shields' && !h.destroyed);
  if (shieldsHp) {
    return {
      step: 'Step 1: Destroy Enemy Shield Generator',
      detail: 'Tap SHIELDS below (or on enemy capital) so Bombers & Fleet strip enemy deflectors.',
      urgency: 'normal',
    };
  }
  const turboOrHangar = state.enemyHardpoints.find(
    (h) => (h.id === 'turbolasers' || h.id === 'hangar') && !h.destroyed
  );
  if (turboOrHangar) {
    return {
      step: `Step 2: Neutralize Enemy ${turboOrHangar.label}`,
      detail: `${turboOrHangar.effectText}. Fire Torpedo Run or Concentrate Fire when ready.`,
      urgency: 'normal',
    };
  }
  const hasHardpoints = state.enemyHardpoints.length > 0;
  const enemyCap = getFlagshipUnit(state.units, 'enemy');
  if (enemyCap && enemyCap.alive) {
    if (!hasHardpoints) {
      return {
        step: `Skirmish Objective: Intercept ${enemyCap.name} & Escorts`,
        detail:
          'Focus fire on hostile squadrons and hold Sensor Relays (+2 CP/s) to deploy reinforcements.',
        urgency: 'normal',
      };
    }
    return {
      step: `Final Objective: Destroy ${enemyCap.name}`,
      detail: 'Enemy shields are down — focus all ships & trigger Overdrive Salvo for victory!',
      urgency: 'normal',
    };
  }
  return {
    step: 'Clear Remaining Hostile Craft',
    detail: 'Select All Fleet and tap the closest red enemy icon to finish the engagement.',
    urgency: 'normal',
  };
}

export function setRtsFormation(
  state: SpaceRtsState,
  formation: FleetFormationId
): SpaceRtsState {
  const labels: Record<FleetFormationId, string> = {
    wedge: 'Attack Wedge Formation: +15% fleet weapons, +10% sublight speed.',
    screen: 'Defensive Screen Formation: +25% flak accuracy, +18% shield regeneration.',
    broadside: 'Line-of-Battle Broadside: +22% capital/frigate firepower, +10% turret range.',
    swarm: 'Interceptor Swarm: +25% starfighter/bomber speed, +18% strike damage.',
  };
  return {
    ...state,
    formation,
    lastCallout: labels[formation],
  };
}

export function selectRtsUnits(state: SpaceRtsState, unitIds: string[]): SpaceRtsState {
  const valid = unitIds.filter((id) =>
    state.units.some((u) => u.id === id && u.side === 'allied' && u.alive)
  );
  if (valid.length === 0) return state;
  return {
    ...state,
    selectedUnitIds: valid,
  };
}

export function selectAllAlliedRtsUnits(state: SpaceRtsState): SpaceRtsState {
  const all = state.units.filter((u) => u.side === 'allied' && u.alive).map((u) => u.id);
  return {
    ...state,
    selectedUnitIds: all,
    lastCallout: `All ${all.length} allied ships selected — tap destination or hostile target.`,
  };
}

export function getSpaceTaskForceCounts(
  units: SpaceRtsUnit[]
): Record<SpaceTaskForceGroupId, number> {
  let all = 0;
  let capitals = 0;
  let escorts = 0;
  let strike = 0;
  for (const u of units) {
    if (u.side !== 'allied' || !u.alive) continue;
    all += 1;
    if (u.unitClass === 'capital') capitals += 1;
    else if (u.unitClass === 'frigate' || u.unitClass === 'corvette') escorts += 1;
    else strike += 1;
  }
  return { all, capitals, escorts, strike };
}

export function selectRtsTaskForceGroup(
  state: SpaceRtsState,
  group: SpaceTaskForceGroupId
): SpaceRtsState {
  if (group === 'all') return selectAllAlliedRtsUnits(state);
  const matched = state.units
    .filter((u) => u.side === 'allied' && u.alive && matchesSpaceTaskForceGroup(u.unitClass, group))
    .map((u) => u.id);
  if (matched.length === 0) return state;

  const groupLabel: Record<SpaceTaskForceGroupId, string> = {
    all: 'All Fleet',
    capitals: 'Capital Line',
    escorts: 'Escort Screen',
    strike: 'Strike Wings',
  };

  return {
    ...state,
    selectedUnitIds: matched,
    lastCallout: `${groupLabel[group]} (${matched.length} ship${matched.length === 1 ? '' : 's'}) selected — tap space to maneuver or target hostiles.`,
  };
}

export function issueRtsMoveOrder(state: SpaceRtsState, x: number, y: number): SpaceRtsState {
  if (state.finished || state.selectedUnitIds.length === 0) return state;
  const clampedX = Math.max(46, Math.min(state.width - 46, x));
  const clampedY = Math.max(38, Math.min(state.height - 38, y));
  const selSet = new Set(state.selectedUnitIds);

  let idx = 0;
  const units = state.units.map((u) => {
    if (!selSet.has(u.id) || !u.alive) return u;
    const spreadY = (idx - (selSet.size - 1) / 2) * 26;
    const spreadX = (idx % 2 === 0 ? -1 : 1) * (selSet.size > 1 ? 14 : 0);
    idx += 1;
    return {
      ...u,
      moveTarget: {
        x: Math.max(46, Math.min(state.width - 46, clampedX + spreadX)),
        y: Math.max(38, Math.min(state.height - 38, clampedY + spreadY)),
      },
      targetUnitId: null,
      targetHardpointId: null,
    };
  });

  return {
    ...state,
    units,
    lastCallout: `Course plotted for ${selSet.size} unit${selSet.size === 1 ? '' : 's'} — maneuvering to new vector.`,
  };
}

export function issueRtsAttackOrder(
  state: SpaceRtsState,
  targetUnitId: string,
  hardpointId?: EawHardpointId | null
): SpaceRtsState {
  if (state.finished) return state;
  const target = state.units.find((u) => u.id === targetUnitId && u.side === 'enemy' && u.alive);
  if (!target) return state;

  const activeSel =
    state.selectedUnitIds.length > 0
      ? state.selectedUnitIds
      : state.units.filter((u) => u.side === 'allied' && u.alive).map((u) => u.id);
  const selSet = new Set(activeSel);

  const hpTarget =
    target.unitClass === 'capital'
      ? hardpointId ?? state.focusedHardpointId
      : null;

  const hpDef = hpTarget ? state.enemyHardpoints.find((h) => h.id === hpTarget && !h.destroyed) : null;

  const units = state.units.map((u) => {
    if (!selSet.has(u.id) || !u.alive) return u;
    return {
      ...u,
      targetUnitId: target.id,
      targetHardpointId: hpDef ? hpDef.id : null,
      moveTarget: null,
    };
  });

  return {
    ...state,
    selectedUnitIds: activeSel,
    focusedHardpointId: hpDef ? hpDef.id : state.focusedHardpointId,
    units,
    lastCallout: hpDef
      ? `Weapons locked on enemy ${hpDef.label} — ${selSet.size} unit${selSet.size === 1 ? '' : 's'} engaging!`
      : `Focus fire ordered on hostile ${target.name}!`,
  };
}

export function setRtsPowerMode(state: SpaceRtsState, mode: EawPowerMode): SpaceRtsState {
  const notes: Record<EawPowerMode, string> = {
    balanced: 'Fleet reactor grid balanced.',
    weapons: 'Power to Weapons (+25% laser & torpedo damage).',
    shields: 'Power to Shields (2× deflector regeneration).',
    engines: 'Full Sublight Engines (+30% squadron speed).',
  };
  return {
    ...state,
    powerMode: mode,
    lastCallout: notes[mode],
  };
}

export function callRtsReinforcement(
  state: SpaceRtsState,
  unitClass: SpaceRtsUnitClass,
  lore: ResolvedEraCombatLore
): { state: SpaceRtsState; deployed: boolean; message: string } {
  if (state.finished) return { state, deployed: false, message: 'Battle already resolved.' };
  const option = state.reinforcementCatalog.find((r) => r.unitClass === unitClass);
  if (!option) return { state, deployed: false, message: 'Reinforcement unavailable.' };
  if (state.commandPoints < option.cpCost) {
    return { state, deployed: false, message: `Need ${option.cpCost} CP (${Math.floor(state.commandPoints)} ready).` };
  }
  if (state.popUsed + option.popCost > state.popCap) {
    return { state, deployed: false, message: `Pop Cap full (${state.popUsed}/${state.popCap}).` };
  }

  const spawnY = 66 + Math.random() * (state.height - 132);
  const spawnX = unitClass === 'capital' ? 110 + Math.random() * 24 : 74 + Math.random() * 48;
  const newUnit = makeFleetUnit('allied', unitClass, spawnX, spawnY, lore, 1.05, 0.75);

  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  if (enemyLead && enemyLead.alive) {
    newUnit.targetUnitId = enemyLead.id;
    newUnit.targetHardpointId = enemyLead.unitClass === 'capital' ? state.focusedHardpointId : null;
  }

  const msg = `Hyperspace exit confirmed: ${option.name} joined the fleet!`;
  return {
    deployed: true,
    message: msg,
    state: {
      ...state,
      commandPoints: state.commandPoints - option.cpCost,
      popUsed: state.popUsed + option.popCost,
      units: [...state.units, newUnit],
      selectedUnitIds: [...state.selectedUnitIds, newUnit.id],
      lastCallout: msg,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'hyperspace', x: spawnX, y: spawnY, color: '#7DD3FC', text: `${option.name.toUpperCase()} ARRIVED` },
      ],
    },
  };
}

export function fireConcentratedFleetBarrage(
  state: SpaceRtsState,
  lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.barrageCooldown > 0) return { state, fired: false };
  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  if (!enemyLead || !enemyLead.alive) return { state, fired: false };

  const activeHp =
    enemyLead.unitClass === 'capital'
      ? state.enemyHardpoints.find((h) => h.id === state.focusedHardpointId && !h.destroyed) ??
        state.enemyHardpoints.find((h) => !h.destroyed) ??
        null
      : null;

  const targetPos = activeHp ? getHardpointWorldPos(enemyLead, activeHp) : { x: enemyLead.x, y: enemyLead.y };
  const allies = state.units.filter((u) => u.side === 'allied' && u.alive);
  const barrageProjectiles: SpaceRtsProjectile[] = [];

  for (const ally of allies) {
    const dx = targetPos.x - ally.x;
    const dy = targetPos.y - ally.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = 340;
    barrageProjectiles.push({
      id: nextId('barrage'),
      side: 'allied',
      kind: 'ion',
      x: ally.x,
      y: ally.y,
      tx: targetPos.x,
      ty: targetPos.y,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      color: '#FDE047',
      damage: ally.unitClass === 'capital' ? 24 : ally.unitClass === 'frigate' ? 16 : 10,
      bypassesShield: true,
      targetUnitId: enemyLead.id,
      targetHardpointId: activeHp?.id ?? null,
      life: dist / speed + 0.08,
      maxLife: dist / speed + 0.08,
    });
  }

  return {
    fired: true,
    state: {
      ...state,
      barrageCooldown: state.barrageMaxCooldown,
      projectiles: [...state.projectiles, ...barrageProjectiles],
      lastCallout: `CONCENTRATE ALL FIRE! Full ${lore.allied.factionName} salvo locked on ${activeHp?.label ?? enemyLead.name}!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: targetPos.x, y: targetPos.y, color: '#FDE047', text: 'CONCENTRATE FIRE!' },
      ],
    },
  };
}

function getEffectiveDamage(
  attacker: SpaceRtsUnit,
  target: SpaceRtsUnit,
  powerMode: EawPowerMode,
  formation: FleetFormationId,
  shieldsHpDestroyed: boolean
): number {
  let dmg = attacker.damage;
  if (attacker.side === 'allied') {
    if (powerMode === 'weapons') dmg *= 1.25;
    if (formation === 'wedge') dmg *= 1.15;
    else if (formation === 'broadside' && (attacker.unitClass === 'capital' || attacker.unitClass === 'frigate')) {
      dmg *= 1.22;
    } else if (formation === 'swarm' && (attacker.unitClass === 'fighter' || attacker.unitClass === 'bomber')) {
      dmg *= 1.18;
    } else if (formation === 'screen' && attacker.unitClass === 'corvette' && (target.unitClass === 'fighter' || target.unitClass === 'bomber')) {
      dmg *= 1.25;
    }
  }

  // Star Wars: Empire at War rock-paper-scissors combat multipliers
  if (attacker.unitClass === 'corvette' && (target.unitClass === 'fighter' || target.unitClass === 'bomber')) {
    dmg *= 1.85;
  } else if (attacker.unitClass === 'fighter' && (target.unitClass === 'fighter' || target.unitClass === 'bomber')) {
    dmg *= 1.45;
  } else if (attacker.unitClass === 'bomber' && (target.unitClass === 'capital' || target.unitClass === 'frigate')) {
    dmg *= 1.9;
  } else if (attacker.unitClass === 'capital' && target.unitClass === 'fighter') {
    dmg *= 0.55;
  }

  if (target.side === 'enemy' && target.unitClass === 'capital' && shieldsHpDestroyed) {
    dmg *= 1.3;
  }
  return Math.max(2, Math.round(dmg));
}

function pickAutoTarget(unit: SpaceRtsUnit, allUnits: SpaceRtsUnit[]): SpaceRtsUnit | null {
  const enemies = allUnits.filter((u) => u.side !== unit.side && u.alive);
  if (enemies.length === 0) return null;

  return enemies.reduce((best, cand) => {
    const scoreTarget = (t: SpaceRtsUnit) => {
      const dist = Math.hypot(t.x - unit.x, t.y - unit.y);
      const woundedBonus =
        unit.side === 'enemy' ? (1 - t.hp / Math.max(1, t.maxHp)) * -110 : (1 - t.hp / Math.max(1, t.maxHp)) * -45;
      const rolePref =
        (unit.unitClass === 'bomber' && (t.unitClass === 'capital' || t.unitClass === 'frigate') ? -155 : 0) +
        ((unit.unitClass === 'corvette' || unit.unitClass === 'fighter') &&
        (t.unitClass === 'fighter' || t.unitClass === 'bomber')
          ? -135
          : 0) +
        (unit.side === 'enemy' && unit.unitClass === 'frigate' && (t.unitClass === 'frigate' || t.unitClass === 'bomber')
          ? -95
          : 0);
      return dist + rolePref + woundedBonus;
    };
    return scoreTarget(cand) < scoreTarget(best) ? cand : best;
  });
}

/**
 * Advances the entire Real-Time Space RTS simulation by `dt` seconds.
 */
export function stepSpaceRtsTick(
  state: SpaceRtsState,
  rawDt: number,
  lore: ResolvedEraCombatLore
): SpaceRtsState {
  if (state.finished || state.paused) return state;
  const dt = Math.min(0.08, Math.max(0.001, rawDt)) * state.speedMultiplier;

  const events: SpaceRtsEvent[] = [];
  const hardpoints = state.enemyHardpoints.map((h) => ({ ...h }));
  const hasHardpoints = hardpoints.length > 0;
  const shieldsDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'shields')?.destroyed ?? false) : false;
  const turboDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'turbolasers')?.destroyed ?? false) : false;
  const hangarDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'hangar')?.destroyed ?? false) : false;
  const enginesDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'engines')?.destroyed ?? false) : false;

  let totalDamageDealt = state.totalDamageDealt;
  let totalDamageTaken = state.totalDamageTaken;
  let totalShieldsRestored = state.totalShieldsRestored;
  let hardpointsDestroyed = state.hardpointsDestroyed;
  let enemyShipsDestroyed = state.enemyShipsDestroyed;
  let alliedShipsLost = state.alliedShipsLost;
  let highestSingleHit = state.highestSingleHit;
  let lastCallout = state.lastCallout;
  let popUsed = state.popUsed;
  let focusedHardpointId = state.focusedHardpointId;

  const units = state.units.map((u) => ({ ...u }));
  const projectiles: SpaceRtsProjectile[] = [];

  const enemyLeadId = getFlagshipUnit(units, 'enemy')?.id;

  const mapZones = state.mapZones ?? [];
  const nextRelayOwners: Record<string, 'allied' | 'enemy' | 'neutral'> = {
    ...(state.relayOwners ?? {}),
  };
  const nextPylonCooldowns: Record<string, number> = {
    ...(state.pylonCooldowns ?? {}),
  };

  // 1. Advance projectiles and apply impacts (including asteroid/debris/pylon occlusion)
  for (const p of state.projectiles) {
    const nextLife = p.life - dt;
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;

    // Check if projectile strikes solid asteroid core, wreckage hulk, or shield pylon
    let occluded = false;
    if (p.kind !== 'ion') {
      for (const z of mapZones) {
        if (z.kind === 'asteroid' || z.kind === 'debris' || z.kind === 'defense_pylon') {
          const coreR = z.radius * 0.52;
          if (Math.hypot(nx - z.x, ny - z.y) <= coreR) {
            occluded = true;
            events.push({ kind: 'hit', x: nx, y: ny, color: '#94A3B8' });
            break;
          }
        }
      }
    }
    if (occluded) continue;

    if (nextLife <= 0) {
      const target = units.find((u) => u.id === p.targetUnitId && u.alive);
      if (target) {
        let remainingDmg = p.damage;

        const canUseShield =
          !p.bypassesShield &&
          !(target.side === 'enemy' && target.unitClass === 'capital' && target.id === enemyLeadId && shieldsDestroyed);

        let shieldAbsorbed = false;
        if (canUseShield && target.shield > 0) {
          const absorbed = Math.min(target.shield, remainingDmg);
          target.shield -= absorbed;
          remainingDmg -= absorbed;
          shieldAbsorbed = absorbed > 0;
        }

        if (remainingDmg > 0) {
          target.hp = Math.max(0, target.hp - remainingDmg);
        }

        // Apply direct damage to targeted enemy lead Capital Ship Hardpoint
        if (hasHardpoints && target.side === 'enemy' && target.unitClass === 'capital' && target.id === enemyLeadId) {
          const hpId = p.targetHardpointId ?? focusedHardpointId;
          const hp = hardpoints.find((h) => h.id === hpId && !h.destroyed);
          if (hp) {
            const baseHpFactor = p.kind === 'torpedo' || p.kind === 'ion' ? 1.15 : 0.72;
            const hpDmg = Math.round(p.damage * baseHpFactor * (state.aceHardpointMult ?? 1));
            hp.hp = Math.max(0, hp.hp - hpDmg);
            if (hp.hp <= 0) {
              hp.destroyed = true;
              hardpointsDestroyed += 1;
              const hpPos = getHardpointWorldPos(target, hp);
              events.push({
                kind: 'hardpoint_destroyed',
                x: hpPos.x,
                y: hpPos.y,
                color: '#FDE047',
                text: `${hp.label.toUpperCase()} DESTROYED!`,
              });
              lastCallout = `${hp.label} DESTROYED! ${hp.effectText}.`;
              if (hp.id === 'shields') {
                target.shield = 0;
              }
              const nextHp = hardpoints.find((h) => !h.destroyed);
              if (nextHp) focusedHardpointId = nextHp.id;
            }
          }
        }

        if (p.side === 'allied') {
          totalDamageDealt += p.damage;
          if (p.damage > highestSingleHit) highestSingleHit = p.damage;
        } else {
          totalDamageTaken += p.damage;
        }

        const impactAngle = Math.atan2(p.y - target.y, p.x - target.x);
        events.push({
          kind: 'hit',
          x: nx,
          y: ny,
          color: shieldAbsorbed ? '#38BDF8' : p.color,
          targetUnitId: target.id,
          shieldAbsorbed,
          impactAngle,
        });

        if (target.hp <= 0) {
          target.alive = false;
          events.push({
            kind: 'explosion',
            x: target.x,
            y: target.y,
            color: target.side === 'enemy' ? '#FB923C' : '#F87171',
            text: `${target.name.toUpperCase()} LOST`,
          });
          if (target.side === 'enemy') {
            enemyShipsDestroyed += 1;
          } else {
            alliedShipsLost += 1;
            const popBack = getPopCost(target.unitClass);
            popUsed = Math.max(0, popUsed - popBack);
          }
        }
      }
      continue;
    }

    projectiles.push({ ...p, x: nx, y: ny, life: nextLife });
  }

  // 1b. Space Map Zone Ticks: Orbital Relay Control & Defense Pylon Pulses
  let bonusAlliedCpRate = 0;
  for (const z of mapZones) {
    if (z.kind === 'relay') {
      let alliedNear = 0;
      let enemyNear = 0;
      const capR = z.radius * 1.45;
      for (const u of units) {
        if (!u.alive) continue;
        if (Math.hypot(u.x - z.x, u.y - z.y) <= capR) {
          if (u.side === 'allied') alliedNear += 1;
          else enemyNear += 1;
        }
      }
      if (alliedNear > enemyNear) {
        nextRelayOwners[z.id] = 'allied';
      } else if (enemyNear > alliedNear) {
        nextRelayOwners[z.id] = 'enemy';
      }
      if (nextRelayOwners[z.id] === 'allied') {
        bonusAlliedCpRate += 2.0;
      }
    } else if (z.kind === 'defense_pylon') {
      const nextCd = Math.max(0, (nextPylonCooldowns[z.id] ?? 2.4) - dt);
      if (nextCd <= 0) {
        // Pylon fires a defensive ion pulse at the nearest ship inside perimeter
        let nearest: SpaceRtsUnit | null = null;
        let bestD = z.radius * 2.7;
        for (const u of units) {
          if (!u.alive) continue;
          const d = Math.hypot(u.x - z.x, u.y - z.y);
          if (d < bestD) {
            bestD = d;
            nearest = u;
          }
        }
        if (nearest) {
          const dx = nearest.x - z.x;
          const dy = nearest.y - z.y;
          const norm = Math.max(1, Math.hypot(dx, dy));
          const speed = 290;
          projectiles.push({
            id: nextId('pylon'),
            side: nearest.side === 'allied' ? 'enemy' : 'allied',
            kind: 'ion',
            x: z.x,
            y: z.y,
            tx: nearest.x,
            ty: nearest.y,
            vx: (dx / norm) * speed,
            vy: (dy / norm) * speed,
            color: '#2DD4BF',
            damage: 7,
            bypassesShield: false,
            targetUnitId: nearest.id,
            targetHardpointId: null,
            life: norm / speed,
            maxLife: norm / speed,
          });
          nextPylonCooldowns[z.id] = 3.4;
        } else {
          nextPylonCooldowns[z.id] = 0.6;
        }
      } else {
        nextPylonCooldowns[z.id] = nextCd;
      }
    }
  }

  // 2. Unit movement, scarcer shield regeneration, map-zone effects, smarter enemy AI, and firing
  const diffCfg = resolveSpaceDifficultyConfig(state.difficulty ?? 'standard');
  const shieldRegenMult =
    (state.powerMode === 'shields' ? 1.9 : 1.0) *
    (state.formation === 'screen' ? 1.15 : 1.0) *
    diffCfg.alliedShieldRegenScale;
  const baseSpeedMult =
    (state.powerMode === 'engines' ? 1.3 : 1.0) * (state.formation === 'wedge' ? 1.1 : 1.0);
  const unownedEnemyRelays = mapZones.filter(
    (z) => z.kind === 'relay' && nextRelayOwners[z.id] !== 'enemy'
  );
  let relayRaidersAssigned = 0;

  for (const u of units) {
    if (!u.alive) continue;
    if (u.hyperspaceTimer > 0) {
      u.hyperspaceTimer = Math.max(0, u.hyperspaceTimer - dt);
    }

    // Evaluate environmental space zones on this unit
    let inIonNebula = false;
    let zoneSpeedMult = 1.0;
    for (const z of mapZones) {
      const distZ = Math.hypot(u.x - z.x, u.y - z.y);
      if (z.kind === 'nebula' && distZ <= z.radius) {
        inIonNebula = true;
      } else if (z.kind === 'asteroid' && distZ <= z.radius + u.radius * 0.5) {
        if (u.unitClass === 'capital' || u.unitClass === 'frigate') {
          zoneSpeedMult = Math.min(zoneSpeedMult, 0.7);
        }
      } else if (z.kind === 'gravity' && distZ <= z.radius * 1.35 && distZ > 12) {
        const pullStrength = (u.unitClass === 'fighter' || u.unitClass === 'bomber' ? 14 : 9) * dt;
        const gx = (z.x - u.x) / distZ;
        const gy = (z.y - u.y) / distZ;
        u.x = Math.max(36, Math.min(state.width - 36, u.x + gx * pullStrength - gy * pullStrength * 0.55));
        u.y = Math.max(30, Math.min(state.height - 30, u.y + gy * pullStrength + gx * pullStrength * 0.55));
        if ((u.unitClass === 'fighter' || u.unitClass === 'bomber') && distZ >= z.radius * 0.55) {
          zoneSpeedMult = Math.max(zoneSpeedMult, 1.35);
        }
      }
    }

    const allowShieldRegen =
      !inIonNebula &&
      u.maxShield > 0 &&
      !(u.side === 'enemy' && u.unitClass === 'capital' && u.id === enemyLeadId && shieldsDestroyed);
    if (inIonNebula && u.shield > 0) {
      u.shield = Math.max(0, u.shield - 6.5 * dt);
    } else if (allowShieldRegen && u.shield < u.maxShield) {
      const regen =
        (u.unitClass === 'capital' ? 3.0 : 1.35) * (u.side === 'allied' ? shieldRegenMult : 0.95) * dt;
      const before = u.shield;
      u.shield = Math.min(u.maxShield, u.shield + regen);
      if (u.side === 'allied') totalShieldsRestored += u.shield - before;
    }

    let target = u.targetUnitId
      ? units.find((t) => t.id === u.targetUnitId && t.alive) ?? null
      : null;
    if (!target) {
      target = pickAutoTarget(u, units);
    }

    let destX: number | null = null;
    let destY: number | null = null;
    let stopDist = 10;

    if (u.moveTarget) {
      destX = u.moveTarget.x;
      destY = u.moveTarget.y;
      stopDist = 10;
    } else if (
      u.side === 'enemy' &&
      (u.unitClass === 'corvette' || u.unitClass === 'fighter') &&
      unownedEnemyRelays.length > 0 &&
      relayRaidersAssigned < 2
    ) {
      // Smarter Enemy AI: fast escorts actively contest neutral/allied Orbital Relays
      const relay = unownedEnemyRelays[relayRaidersAssigned % unownedEnemyRelays.length];
      relayRaidersAssigned += 1;
      destX = relay.x;
      destY = relay.y;
      stopDist = Math.max(14, relay.radius * 0.55);
    } else if (u.unitClass === 'capital') {
      if (!(u.side === 'enemy' && u.id === enemyLeadId && enginesDestroyed)) {
        destX = u.side === 'allied' ? 114 : state.width - 118;
        const offsetPhase = u.isFlagship ? 0 : 1.4;
        destY =
          (u.isFlagship ? state.height * 0.5 : Math.min(state.height - 65, Math.max(65, u.y))) +
          Math.sin(state.elapsed * 0.45 + offsetPhase + (u.side === 'allied' ? 0 : 1.8)) * 42;
        stopDist = 6;
      }
    } else if (target) {
      destX = target.x;
      destY = target.y;
      // Enemy bombers & fighters flank slightly around central obstacles instead of flying straight in
      if (u.side === 'enemy' && (u.unitClass === 'bomber' || u.unitClass === 'fighter')) {
        const flankOffset = (u.y < state.height * 0.5 ? -1 : 1) * 38;
        if (Math.hypot(target.x - u.x, target.y - u.y) > u.range * 0.85) {
          destY = Math.max(36, Math.min(state.height - 36, target.y + flankOffset));
        }
      }
      const rangeBoost = u.side === 'allied' && state.formation === 'broadside' && u.unitClass === 'frigate' ? 1.1 : 1;
      stopDist = Math.max(u.range * rangeBoost * 0.72, u.radius + target.radius + 30);
    }

    if (destX !== null && destY !== null) {
      const dx = destX - u.x;
      const dy = destY - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist > stopDist) {
        const swarmBonus =
          u.side === 'allied' && state.formation === 'swarm' && (u.unitClass === 'fighter' || u.unitClass === 'bomber')
            ? 1.25
            : 1.0;
        const effSpeed = u.speed * zoneSpeedMult * (u.side === 'allied' ? baseSpeedMult * swarmBonus : 1.0);
        u.vx = (dx / dist) * effSpeed;
        u.vy = (dy / dist) * effSpeed;
        u.x = Math.max(36, Math.min(state.width - 36, u.x + u.vx * dt));
        u.y = Math.max(30, Math.min(state.height - 30, u.y + u.vy * dt));
        u.angle = Math.atan2(dy, dx);
      } else {
        u.vx = 0;
        u.vy = 0;
        if (u.moveTarget) u.moveTarget = null;
        if (target) {
          if (u.unitClass === 'fighter' || u.unitClass === 'bomber') {
            const orbitAngle = Math.atan2(u.y - target.y, u.x - target.x) + dt * 1.15;
            const orbitR = stopDist;
            u.x = Math.max(36, Math.min(state.width - 36, target.x + Math.cos(orbitAngle) * orbitR));
            u.y = Math.max(30, Math.min(state.height - 30, target.y + Math.sin(orbitAngle) * orbitR));
            u.angle = Math.atan2(target.y - u.y, target.x - u.x);
          } else {
            u.angle = Math.atan2(target.y - u.y, target.x - u.x);
          }
        }
      }
    }

    const fireRateMult = u.side === 'enemy' && u.unitClass === 'capital' && u.id === enemyLeadId && turboDestroyed ? 0.52 : 1.0;
    u.fireCooldown = Math.max(0, u.fireCooldown - dt * fireRateMult);

    if (target && u.fireCooldown <= 0) {
      let aimX = target.x;
      let aimY = target.y;
      let hpId: EawHardpointId | null = null;
      if (hasHardpoints && u.side === 'allied' && target.unitClass === 'capital' && target.id === enemyLeadId) {
        const wantedHp =
          hardpoints.find((h) => h.id === (u.targetHardpointId ?? focusedHardpointId) && !h.destroyed) ??
          hardpoints.find((h) => !h.destroyed) ??
          null;
        if (wantedHp) {
          const hpPos = getHardpointWorldPos(target, wantedHp);
          aimX = hpPos.x;
          aimY = hpPos.y;
          hpId = wantedHp.id;
        }
      }

      const targetInNebula = mapZones.some(
        (z) => z.kind === 'nebula' && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius
      );
      const nebulaRangeMult = inIonNebula || targetInNebula ? 0.78 : 1.0;
      const rangeBonus =
        (u.side === 'allied' && state.formation === 'broadside' && (u.unitClass === 'capital' || u.unitClass === 'frigate')
          ? 1.1
          : 1.0) * nebulaRangeMult;
      const dist = Math.hypot(aimX - u.x, aimY - u.y);
      if (dist <= u.range * rangeBonus + target.radius) {
        u.fireCooldown = u.fireInterval * (0.9 + Math.random() * 0.2);
        const dmg = getEffectiveDamage(u, target, state.powerMode, state.formation, shieldsDestroyed);
        const isTorpedo = u.unitClass === 'bomber';
        const projSpeed = isTorpedo ? 175 : u.unitClass === 'capital' ? 230 : 280;
        const dx = aimX - u.x;
        const dy = aimY - u.y;
        const norm = Math.max(1, Math.hypot(dx, dy));

        projectiles.push({
          id: nextId('proj'),
          side: u.side,
          kind: isTorpedo ? 'torpedo' : u.unitClass === 'capital' || u.unitClass === 'frigate' ? 'turbolaser' : 'laser',
          x: u.x,
          y: u.y,
          tx: aimX,
          ty: aimY,
          vx: (dx / norm) * projSpeed,
          vy: (dy / norm) * projSpeed,
          color: isTorpedo ? '#38BDF8' : u.side === 'allied' ? lore.allied.boltColor : lore.enemy.boltColor,
          damage: dmg,
          bypassesShield: isTorpedo,
          targetUnitId: target.id,
          targetHardpointId: hpId,
          life: norm / projSpeed,
          maxLife: norm / projSpeed,
        });
      }
    }
  }

  // 3. Enemy Hangar Bay fighter launches, Hyperspace Reinforcements & Coordinated Broadside Salvos
  let enemyHangarTimer = state.enemyHangarTimer - dt;
  const enemyCap = units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const enemySmallCount = units.filter(
    (u) => u.side === 'enemy' && u.alive && (u.unitClass === 'fighter' || u.unitClass === 'bomber')
  ).length;
  if (enemyCap && !hangarDestroyed && enemyHangarTimer <= 0 && enemySmallCount < diffCfg.enemyHangarMaxSmall) {
    enemyHangarTimer = diffCfg.enemyHangarInterval;
    const spawned = makeFleetUnit(
      'enemy',
      enemySmallCount % 2 === 0 ? 'fighter' : 'bomber',
      enemyCap.x - 42,
      enemyCap.y + (Math.random() - 0.5) * 60,
      lore,
      diffCfg.enemyStatScale
    );
    units.push(spawned);
    lastCallout = `Hostile Hangar Bay scrambled ${spawned.name}! Destroy the Hangar hardpoint to stop waves.`;
  }

  let enemyReinforceTimer = state.enemyReinforceTimer - dt;
  let enemyReinforcementsLeft = state.enemyReinforcementsLeft;
  let reinforcementArrivedNow = false;
  if (enemyReinforcementsLeft > 0 && enemyReinforceTimer <= 0 && units.some((u) => u.side === 'enemy' && u.alive)) {
    enemyReinforcementsLeft -= 1;
    enemyReinforceTimer = 22.0;
    reinforcementArrivedNow = true;
    const rx = state.width - 78;
    const ry = 76 + Math.random() * (state.height - 152);
    const reinforceClass: SpaceRtsUnitClass =
      state.rankTier >= 14 ? 'frigate' : state.rankTier <= 6 ? 'fighter' : 'corvette';
    const escort = makeFleetUnit('enemy', reinforceClass, rx, ry, lore, diffCfg.enemyStatScale, 0.75);
    units.push(escort);
    events.push({
      kind: 'hyperspace',
      x: rx,
      y: ry,
      color: '#F87171',
      text: `HOSTILE ${escort.name.toUpperCase()}`,
    });
    lastCallout = `Warning: Hostile ${escort.name} dropped out of hyperspace!`;
  }

  let enemyBroadsideTimer = (state.enemyBroadsideTimer ?? diffCfg.enemyBroadsideCooldown * 1.25) - dt;
  if (enemyCap && !turboDestroyed && enemyBroadsideTimer <= 0) {
    enemyBroadsideTimer = diffCfg.enemyBroadsideCooldown * 1.25;
    const alliedTargets = units.filter((u) => u.side === 'allied' && u.alive);
    const flagshipTarget =
      alliedTargets.find((u) => u.isFlagship || u.unitClass === 'capital') ?? alliedTargets[0];
    if (flagshipTarget) {
      const boltCount = state.rankTier >= 14 ? 4 : 3;
      for (let b = 0; b < boltCount; b += 1) {
        const tgt = alliedTargets[b % alliedTargets.length] ?? flagshipTarget;
        const dx = tgt.x - enemyCap.x;
        const dy = tgt.y - enemyCap.y;
        const norm = Math.max(1, Math.hypot(dx, dy));
        const speed = 235;
        projectiles.push({
          id: nextId('enemy_salvo'),
          side: 'enemy',
          kind: 'turbolaser',
          x: enemyCap.x - 16,
          y: enemyCap.y + (b - (boltCount - 1) / 2) * 14,
          tx: tgt.x,
          ty: tgt.y,
          vx: (dx / norm) * speed,
          vy: (dy / norm) * speed,
          color: '#FB923C',
          damage: Math.round(14 * diffCfg.enemyStatScale),
          bypassesShield: false,
          targetUnitId: tgt.id,
          targetHardpointId: null,
          life: norm / speed,
          maxLife: norm / speed,
        });
      }
      events.push({
        kind: 'barrage',
        x: enemyCap.x,
        y: enemyCap.y,
        color: '#FB923C',
        text: 'HOSTILE BROADSIDE!',
      });
      lastCallout = `ALERT! ${enemyCap.name} unleashed a Heavy Broadside Salvo!`;
    }
  }

  // 3b. Build 3-second advance tactical threat telegraphs so the player always sees attacks coming
  const incomingAlerts: SpaceRtsIncomingAlert[] = [];
  if (enemyCap && !turboDestroyed && enemyBroadsideTimer > 0 && enemyBroadsideTimer <= 3.0) {
    incomingAlerts.push({
      id: 'alert_broadside',
      kind: 'broadside',
      label: `${enemyCap.name} Broadside Salvo`,
      countdownSec: enemyBroadsideTimer,
      x: enemyCap.x,
      y: enemyCap.y,
      color: '#FB923C',
    });
  }
  if (enemyReinforcementsLeft > 0 && enemyReinforceTimer > 0 && enemyReinforceTimer <= 3.0) {
    incomingAlerts.push({
      id: 'alert_reinforce',
      kind: 'reinforcement',
      label: 'Hostile Hyperspace Reinforcements',
      countdownSec: enemyReinforceTimer,
      x: state.width - 78,
      y: state.height * 0.5,
      color: '#F87171',
    });
  }

  // 4. Victory / Defeat Check (supports single-ship Tiers 1-8 and Multi-Capital Grand Armadas)
  const hadAlliedCapital = units.some((u) => u.side === 'allied' && u.unitClass === 'capital');
  const hadEnemyCapital = units.some((u) => u.side === 'enemy' && u.unitClass === 'capital');

  const alliedAlive = hadAlliedCapital
    ? units.some((u) => u.side === 'allied' && u.unitClass === 'capital' && u.alive)
    : units.some((u) => u.side === 'allied' && u.alive);

  const enemyCapAlive = units.some((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const anyEnemyAlive = units.some((u) => u.side === 'enemy' && u.alive);
  const allHardpointsGone = hasHardpoints && hardpoints.every((h) => h.destroyed);

  let finished = false;
  let won = false;
  if ((hadEnemyCapital && (!enemyCapAlive || allHardpointsGone)) || (!hadEnemyCapital && !anyEnemyAlive)) {
    finished = true;
    won = true;
    for (const u of units) {
      if (u.side === 'enemy' && u.unitClass === 'capital') u.alive = false;
    }
    lastCallout = `VICTORY! ${lore.allied.factionName} ${state.echelonLabel} controls orbital space!`;
  } else if (!alliedAlive) {
    finished = true;
    won = false;
    lastCallout = `${state.echelonLabel} LOST! Surviving squadrons jumping to emergency rally point.`;
  }

  // 4b. Auto-Pause on Major Tactical Shifts (if enabled & battle still active)
  let nextPaused: boolean = state.paused;
  let nextPauseReason = state.pauseReason;
  let flagshipLowShieldAlerted = state.flagshipLowShieldAlerted ?? false;
  if (!finished && state.autoPauseOnAlerts) {
    const allyLeadNow = getFlagshipUnit(units, 'allied');
    const shieldLowNow =
      Boolean(allyLeadNow && allyLeadNow.alive && allyLeadNow.maxShield > 0 && allyLeadNow.shield <= allyLeadNow.maxShield * 0.25);

    if (hardpointsDestroyed > state.hardpointsDestroyed) {
      nextPaused = true;
      nextPauseReason = 'HARDPOINT DESTROYED — Redirect your fleet to the next target, then Resume.';
    } else if (reinforcementArrivedNow) {
      nextPaused = true;
      nextPauseReason = 'HOSTILE REINFORCEMENTS ARRIVED — Re-assign escorts or focus fire, then Resume.';
    } else if (shieldLowNow && !flagshipLowShieldAlerted) {
      flagshipLowShieldAlerted = true;
      nextPaused = true;
      nextPauseReason = 'FLAGSHIP SHIELDS BELOW 25% — Shift Power to Shields or trigger Shield Overcharge!';
    }
  }

  const liveSelected = state.selectedUnitIds.filter((id) =>
    units.some((u) => u.id === id && u.alive)
  );

  return {
    ...state,
    elapsed: state.elapsed + dt,
    paused: nextPaused,
    pauseReason: nextPauseReason,
    flagshipLowShieldAlerted,
    incomingAlerts,
    commandPoints: Math.min(
      state.maxCommandPoints,
      state.commandPoints + dt * (5.2 + bonusAlliedCpRate + (state.aceCpRateBonus ?? 0))
    ),
    relayOwners: nextRelayOwners,
    pylonCooldowns: nextPylonCooldowns,
    popUsed,
    units,
    projectiles,
    enemyHardpoints: hardpoints,
    selectedUnitIds: liveSelected,
    focusedHardpointId,
    barrageCooldown: Math.max(0, state.barrageCooldown - dt),
    ionCooldown: Math.max(0, state.ionCooldown - dt),
    torpedoRunCooldown: Math.max(0, state.torpedoRunCooldown - dt),
    shieldOverchargeCooldown: Math.max(0, state.shieldOverchargeCooldown - dt),
    enemyHangarTimer,
    enemyReinforceTimer,
    enemyReinforcementsLeft,
    enemyBroadsideTimer,
    finished,
    won,
    totalDamageDealt,
    totalDamageTaken,
    totalShieldsRestored,
    hardpointsDestroyed,
    enemyShipsDestroyed,
    alliedShipsLost,
    highestSingleHit,
    lastCallout,
    pendingEvents: events,
  };
}

/**
 * Fast-forwards an active Space RTS battle cleanly for Quick Play.
 */
export function autoResolveSpaceRts(
  state: SpaceRtsState,
  lore: ResolvedEraCombatLore
): SpaceRtsState {
  let cur: SpaceRtsState = {
    ...state,
    paused: false,
    pauseReason: null,
    autoPauseOnAlerts: false,
    speedMultiplier: 2,
  };
  let guard = 0;
  while (!cur.finished && guard < 1200) {
    if (cur.barrageCooldown <= 0) {
      cur = fireConcentratedFleetBarrage(cur, lore).state;
    }
    if (cur.commandPoints >= 40 && cur.popUsed + 2 <= cur.popCap) {
      cur = callRtsReinforcement(cur, 'bomber', lore).state;
    }
    cur = stepSpaceRtsTick(cur, 0.08, lore);
    guard += 1;
  }
  if (!cur.finished) {
    const allyLead = getFlagshipUnit(cur.units, 'allied');
    const enemyLead = getFlagshipUnit(cur.units, 'enemy');
    const allyPct = allyLead && allyLead.maxHp > 0 ? allyLead.hp / allyLead.maxHp : 0;
    const enemyPct = enemyLead && enemyLead.maxHp > 0 ? enemyLead.hp / enemyLead.maxHp : 0;
    const won = allyPct >= enemyPct;
    return {
      ...cur,
      finished: true,
      won,
      lastCallout: won
        ? `Fleet superiority secured over ${lore.enemy.factionName}!`
        : `Hostile battle group forced an orbital withdrawal.`,
    };
  }
  return cur;
}

/**
 * Active Fleet Ability 1: Ion Cannon Overload — strips 55% of enemy lead ship shields & stuns fire briefly.
 */
export function fireIonCannonOverload(
  state: SpaceRtsState,
  _lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.ionCooldown > 0) return { state, fired: false };
  const allyLead = getFlagshipUnit(state.units, 'allied');
  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  if (!allyLead || !allyLead.alive || !enemyLead || !enemyLead.alive) return { state, fired: false };

  const shieldBlast = Math.max(18, Math.round(enemyLead.shield * 0.55));
  const units = state.units.map((u) =>
    u.id === enemyLead.id
      ? {
          ...u,
          shield: Math.max(0, u.shield - shieldBlast),
          hp: Math.max(1, u.hp - (u.shield <= 0 ? 18 : 0)),
          fireCooldown: u.fireCooldown + 3.0,
        }
      : u
  );

  const dx = enemyLead.x - allyLead.x;
  const dy = enemyLead.y - allyLead.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ionBolt: SpaceRtsProjectile = {
    id: nextId('ion_overload'),
    side: 'allied',
    kind: 'ion',
    x: allyLead.x,
    y: allyLead.y,
    tx: enemyLead.x,
    ty: enemyLead.y,
    vx: (dx / dist) * 340,
    vy: (dy / dist) * 340,
    color: '#38BDF8',
    damage: 14,
    bypassesShield: false,
    targetUnitId: enemyLead.id,
    targetHardpointId: enemyLead.unitClass === 'capital' ? 'shields' : null,
    life: dist / 340,
    maxLife: dist / 340,
  };

  return {
    fired: true,
    state: {
      ...state,
      units,
      projectiles: [...state.projectiles, ionBolt],
      ionCooldown: state.ionMaxCooldown,
      totalDamageDealt: state.totalDamageDealt + shieldBlast,
      lastCallout: `ION CANNON OVERLOAD! Stripped ${shieldBlast} hostile shields & disrupted enemy flagship batteries!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: enemyLead.x, y: enemyLead.y, color: '#38BDF8', text: 'ION OVERLOAD!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 2: All-Wings Proton Torpedo Run — fires 4 shield-piercing torpedoes.
 */
export function launchProtonTorpedoRun(
  state: SpaceRtsState,
  _lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.torpedoRunCooldown > 0) return { state, fired: false };
  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  const shooters = state.units.filter((u) => u.side === 'allied' && u.alive);
  if (!enemyLead || !enemyLead.alive || shooters.length === 0) return { state, fired: false };

  const activeHp =
    enemyLead.unitClass === 'capital'
      ? state.enemyHardpoints.find((h) => h.id === state.focusedHardpointId && !h.destroyed) ??
        state.enemyHardpoints.find((h) => !h.destroyed) ??
        null
      : null;
  const targetPos = activeHp ? getHardpointWorldPos(enemyLead, activeHp) : { x: enemyLead.x, y: enemyLead.y };

  const torps: SpaceRtsProjectile[] = Array.from({ length: 4 }, (_, idx) => {
    const src = shooters[idx % shooters.length];
    const spreadY = (idx - 1.5) * 16;
    const dx = targetPos.x - src.x;
    const dy = targetPos.y + spreadY - src.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    return {
      id: nextId('torp_run'),
      side: 'allied',
      kind: 'torpedo',
      x: src.x,
      y: src.y,
      tx: targetPos.x,
      ty: targetPos.y,
      vx: (dx / dist) * 260,
      vy: (dy / dist) * 260,
      color: '#F59E0B',
      damage: 18,
      bypassesShield: true,
      targetUnitId: enemyLead.id,
      targetHardpointId: activeHp?.id ?? null,
      life: dist / 260,
      maxLife: dist / 260,
    };
  });

  return {
    fired: true,
    state: {
      ...state,
      projectiles: [...state.projectiles, ...torps],
      torpedoRunCooldown: state.torpedoRunMaxCooldown,
      lastCallout: `ALL-WINGS PROTON TORPEDO RUN! 4 shield-piercing warheads locked onto ${activeHp?.label ?? enemyLead.name}!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: targetPos.x, y: targetPos.y, color: '#F59E0B', text: 'TORPEDO VOLLEY!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 3: Emergency Shield Overcharge — restores shields across all living allied vessels
 * scaled by difficulty (scarcer shield sustain on higher difficulties).
 */
export function activateShieldOvercharge(
  state: SpaceRtsState
): { state: SpaceRtsState; activated: boolean } {
  if (state.finished || state.shieldOverchargeCooldown > 0) return { state, activated: false };
  const diffCfg = resolveSpaceDifficultyConfig(state.difficulty ?? 'standard');
  const restorePct = diffCfg.shieldOverchargeRestorePct;
  let restored = 0;
  let anchorX = 120;
  let anchorY = RTS_WORLD_H * 0.5;
  const units = state.units.map((u) => {
    if (u.side !== 'allied' || !u.alive) return u;
    if (u.isFlagship || u.unitClass === 'capital') {
      anchorX = u.x;
      anchorY = u.y;
    }
    const gain = Math.min(u.maxShield - u.shield, Math.round(u.maxShield * restorePct));
    restored += Math.max(0, gain);
    return { ...u, shield: Math.min(u.maxShield, u.shield + Math.round(u.maxShield * restorePct)) };
  });

  return {
    activated: true,
    state: {
      ...state,
      units,
      shieldOverchargeCooldown: state.shieldOverchargeMaxCooldown,
      totalShieldsRestored: state.totalShieldsRestored + restored,
      lastCallout: `EMERGENCY SHIELD OVERCHARGE! Allied fleet deflectors restored (+${restored} shield integrity)!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'hyperspace', x: anchorX, y: anchorY, color: '#10B981', text: 'SHIELDS BOOSTED!' },
      ],
    },
  };
}
