import type { ResolvedEraCombatLore } from '../eraLoreProfile';
import type { EawHardpoint, EawHardpointId, EawPowerMode } from '../empireAtWarEngine';
import type { SpaceMapZoneDef } from '../combatMaps';
import { clampRankTier, resolveSpaceEchelon } from '../combatEchelons';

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

export function nextId(prefix: string): string {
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

export function getPopCost(unitClass: SpaceRtsUnitClass): number {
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

export function makeFleetUnit(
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

export function buildFormationSlots(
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
