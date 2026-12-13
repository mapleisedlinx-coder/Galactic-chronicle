import type { ResolvedEraCombatLore } from './eraLoreProfile';
import type { EawHardpoint, EawHardpointId, EawPowerMode } from './empireAtWarEngine';
import {
  getSpaceCombatMapById,
  selectAutoSpaceCombatMap,
  type SpaceMapZoneDef,
} from './combatMaps';

// ============================================================================
// STAR WARS: EMPIRE AT WAR — TIER-SCALED REAL-TIME SPACE RTS ENGINE
// ============================================================================

export type SpaceRtsUnitClass = 'capital' | 'frigate' | 'corvette' | 'bomber' | 'fighter';
export type FleetFormationId = 'wedge' | 'screen' | 'broadside' | 'swarm';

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
  echelonLabel: string;
  formation: FleetFormationId;
  elapsed: number;
  paused: boolean;
  speedMultiplier: 1 | 2;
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
 * Resolves the exact Star Wars naval Order of Battle scaled by player Rank Tier (1..20):
 * - Tiers 1-2: Starfighter Wingman (1 ship)
 * - Tiers 3-4: Two-Ship Flight Pair (2 starfighters)
 * - Tiers 5-6: First Full Warship Command (1 Corvette)
 * - Tiers 7-8: Escort Flotilla (3 ships: Frigate, Corvette, Starfighter)
 * - Tiers 9-10: Cruiser Task Force (4 ships incl. 1 Capital Flagship)
 * - Tiers 11-13: Sector Battle Group (7 ships incl. 1 Capital + full screen)
 * - Tiers 14-16: Fleet Armada (11 ships incl. 2 Capitals + Capital Hyperspace Jump)
 * - Tiers 17-20: Supreme Grand Armada (15 ships incl. Super Dreadnought + 2 Capitals)
 */
export function resolveTierFleetOrderOfBattle(
  rawTier: number | undefined,
  difficulty: 'standard' | 'veteran' | 'elite',
  lore: ResolvedEraCombatLore
): TierFleetOrderOfBattle {
  const rankTier = Math.max(1, Math.min(20, Math.round(rawTier ?? 9)));

  if (rankTier <= 2) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Lone ${lore.allied.starfighter}`,
      startingShips: 1,
      alliedClasses: ['fighter'],
      enemyClasses: difficulty === 'elite' ? ['fighter', 'fighter'] : ['fighter'],
      hasCapitalFlagship: false,
      hasDreadnought: false,
      canCallCapitalReinforcement: false,
      popCap: 6,
      maxCommandPoints: 80,
      startingCommandPoints: 35,
    };
  }

  if (rankTier <= 4) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Flight Pair (2 Ships)`,
      startingShips: 2,
      alliedClasses: ['fighter', 'fighter'],
      enemyClasses:
        difficulty === 'standard' ? ['fighter', 'fighter'] : ['fighter', 'bomber', 'fighter'],
      hasCapitalFlagship: false,
      hasDreadnought: false,
      canCallCapitalReinforcement: false,
      popCap: 8,
      maxCommandPoints: 90,
      startingCommandPoints: 40,
    };
  }

  if (rankTier <= 6) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Warship Command (${lore.allied.corvette})`,
      startingShips: 1,
      alliedClasses: ['corvette'],
      enemyClasses:
        difficulty === 'standard'
          ? ['corvette']
          : difficulty === 'veteran'
            ? ['corvette', 'fighter']
            : ['corvette', 'fighter', 'bomber'],
      hasCapitalFlagship: false,
      hasDreadnought: false,
      canCallCapitalReinforcement: false,
      popCap: 9,
      maxCommandPoints: 95,
      startingCommandPoints: 40,
    };
  }

  if (rankTier <= 8) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Escort Flotilla (3 Ships)`,
      startingShips: 3,
      alliedClasses: ['frigate', 'corvette', 'fighter'],
      enemyClasses:
        difficulty === 'elite'
          ? ['frigate', 'corvette', 'fighter', 'bomber']
          : ['frigate', 'fighter', 'bomber'],
      hasCapitalFlagship: false,
      hasDreadnought: false,
      canCallCapitalReinforcement: false,
      popCap: 10,
      maxCommandPoints: 100,
      startingCommandPoints: 45,
    };
  }

  if (rankTier <= 10) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Cruiser Task Force (4 Ships)`,
      startingShips: 4,
      alliedClasses: ['capital', 'corvette', 'fighter', 'bomber'],
      enemyClasses: [
        'capital',
        difficulty === 'standard' ? 'corvette' : 'frigate',
        'fighter',
        'fighter',
      ],
      hasCapitalFlagship: true,
      hasDreadnought: false,
      canCallCapitalReinforcement: false,
      popCap: 12,
      maxCommandPoints: 100,
      startingCommandPoints: 45,
    };
  }

  if (rankTier <= 13) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Sector Battle Group (7 Ships)`,
      startingShips: 7,
      alliedClasses: ['capital', 'frigate', 'corvette', 'corvette', 'fighter', 'fighter', 'bomber'],
      enemyClasses:
        difficulty === 'elite'
          ? ['capital', 'frigate', 'frigate', 'corvette', 'fighter', 'fighter', 'bomber']
          : ['capital', 'frigate', 'corvette', 'fighter', 'fighter', 'bomber'],
      hasCapitalFlagship: true,
      hasDreadnought: false,
      canCallCapitalReinforcement: false,
      popCap: 16,
      maxCommandPoints: 120,
      startingCommandPoints: 55,
    };
  }

  if (rankTier <= 16) {
    return {
      rankTier,
      echelonLabel: `Tier ${rankTier} · Fleet Armada (11 Ships · 2 Capitals)`,
      startingShips: 11,
      alliedClasses: [
        'capital',
        'capital',
        'frigate',
        'frigate',
        'corvette',
        'corvette',
        'fighter',
        'fighter',
        'fighter',
        'bomber',
        'bomber',
      ],
      enemyClasses:
        difficulty === 'standard'
          ? ['capital', 'capital', 'frigate', 'corvette', 'fighter', 'fighter', 'bomber', 'bomber']
          : [
              'capital',
              'capital',
              'frigate',
              'frigate',
              'corvette',
              'fighter',
              'fighter',
              'fighter',
              'bomber',
              'bomber',
            ],
      hasCapitalFlagship: true,
      hasDreadnought: false,
      canCallCapitalReinforcement: true,
      popCap: 22,
      maxCommandPoints: 150,
      startingCommandPoints: 70,
    };
  }

  return {
    rankTier,
    echelonLabel: `Tier ${rankTier} · Supreme Grand Armada (15 Ships · Dreadnought)`,
    startingShips: 15,
    alliedClasses: [
      'capital',
      'capital',
      'capital',
      'frigate',
      'frigate',
      'frigate',
      'corvette',
      'corvette',
      'corvette',
      'fighter',
      'fighter',
      'fighter',
      'fighter',
      'bomber',
      'bomber',
    ],
    enemyClasses:
      difficulty === 'elite'
        ? [
            'capital',
            'capital',
            'capital',
            'frigate',
            'frigate',
            'corvette',
            'corvette',
            'fighter',
            'fighter',
            'fighter',
            'bomber',
            'bomber',
          ]
        : [
            'capital',
            'capital',
            'frigate',
            'frigate',
            'corvette',
            'corvette',
            'fighter',
            'fighter',
            'fighter',
            'bomber',
            'bomber',
          ],
    hasCapitalFlagship: true,
    hasDreadnought: true,
    canCallCapitalReinforcement: true,
    popCap: 28,
    maxCommandPoints: 180,
    startingCommandPoints: 90,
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
      speed: 14,
      radius: opts?.isDreadnought ? 52 : 44,
      hp: Math.round(280 * statScale * dreadMult),
      shield: Math.round(130 * statScale * dreadMult),
      range: 340,
      damage: Math.round(16 * statScale * (opts?.isDreadnought ? 1.25 : 1)),
      fireInterval: 1.55,
    },
    frigate: {
      name: profile.frigate,
      speed: 34,
      radius: 22,
      hp: Math.round(92 * statScale),
      shield: Math.round(52 * statScale),
      range: 255,
      damage: Math.round(11 * statScale),
      fireInterval: 1.25,
    },
    corvette: {
      name: profile.corvette,
      speed: 52,
      radius: 17,
      hp: Math.round(64 * statScale),
      shield: Math.round(34 * statScale),
      range: 205,
      damage: Math.round(7 * statScale),
      fireInterval: 0.55,
    },
    bomber: {
      name: profile.bomber,
      speed: 58,
      radius: 13,
      hp: Math.round(42 * statScale),
      shield: Math.round(16 * statScale),
      range: 175,
      damage: Math.round(15 * statScale),
      fireInterval: 1.65,
    },
    fighter: {
      name: profile.starfighter,
      speed: 78,
      radius: 11,
      hp: Math.round(34 * statScale),
      shield: Math.round(14 * statScale),
      range: 155,
      damage: Math.round(6 * statScale),
      fireInterval: 0.58,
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
    const y =
      capitals.length === 1
        ? RTS_WORLD_H * 0.5
        : capitals.length === 2
          ? idx === 0
            ? RTS_WORLD_H * 0.34
            : RTS_WORLD_H * 0.68
          : idx === 0
            ? RTS_WORLD_H * 0.5
            : idx === 1
              ? RTS_WORLD_H * 0.22
              : RTS_WORLD_H * 0.78;
    const x = xBase + (idx === 0 ? 0 : -dir * 18);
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
    const x = leadClassPresent ? xBase + dir * 68 : xBase + dir * 24;
    const y = spreadVertical(frigates.length, idx, 210);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0, { isFlagship }));
  });

  corvettes.forEach((cls, idx) => {
    const isFlagship = !leadClassPresent && frigates.length === 0 && idx === 0;
    const x = leadClassPresent ? xBase + dir * 92 : xBase + dir * 48;
    const y =
      corvettes.length === 1 && leadClassPresent
        ? RTS_WORLD_H * 0.3
        : spreadVertical(corvettes.length, idx, 240);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0, { isFlagship }));
  });

  bombers.forEach((cls, idx) => {
    const x = xBase + dir * 102;
    const y =
      bombers.length === 1 && leadClassPresent
        ? RTS_WORLD_H * 0.72
        : spreadVertical(bombers.length, idx, 250);
    units.push(makeFleetUnit(side, cls, x, y, lore, statScale, 0));
  });

  fighters.forEach((cls, idx) => {
    const isFlagship =
      !leadClassPresent && frigates.length === 0 && corvettes.length === 0 && idx === 0;
    const x = leadClassPresent ? xBase + dir * 116 : xBase + dir * 70;
    const y =
      fighters.length === 1 && leadClassPresent
        ? RTS_WORLD_H * 0.5
        : spreadVertical(fighters.length, idx, 280);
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
  const allyScale = 1 + Math.min(0.35, ((options?.attackBonus ?? 0) + (options?.defenseBonus ?? 0)) * 0.012);
  const enemyScale = difficulty === 'elite' ? 1.2 : difficulty === 'veteran' ? 1.08 : 0.94;
  const mods = options?.shipModuleModifiers;

  const alliedUnitsRaw = buildFormationSlots(
    oob.alliedClasses,
    'allied',
    lore,
    allyScale,
    oob.hasDreadnought
  );
  const dmgMult = 1 + Math.min(0.45, (mods?.firepowerBonus ?? 0) * 0.014);
  const shdMult = 1 + Math.min(0.55, (mods?.shieldCapacityBonus ?? 0) * 0.0075);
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
    echelonLabel: oob.echelonLabel,
    formation: 'wedge',
    elapsed: 0,
    paused: false,
    speedMultiplier: 1,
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
    barrageMaxCooldown: 14,
    ionCooldown: 0,
    ionMaxCooldown: Math.max(
      7,
      Math.round(
        18 *
          (options?.ionCooldownScale ?? 1) *
          (1 - Math.min(0.35, (mods?.ionDisableBonusPct ?? 0) * 0.01))
      )
    ),
    torpedoRunCooldown: 0,
    torpedoRunMaxCooldown: Math.max(
      9,
      Math.round(16 * (1 - Math.min(0.35, (mods?.hardpointBreachPct ?? 0) * 0.01)))
    ),
    shieldOverchargeCooldown: 0,
    shieldOverchargeMaxCooldown: Math.max(
      11,
      Math.round(20 * (1 - Math.min(0.35, (mods?.shieldRegenBonusPct ?? 0) * 0.008)))
    ),
    enemyHangarTimer: 9,
    enemyReinforceTimer: 16,
    enemyReinforcementsLeft: difficulty === 'elite' ? 2 : difficulty === 'veteran' ? 1 : 0,
    finished: false,
    won: false,
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalShieldsRestored: 0,
    hardpointsDestroyed: 0,
    enemyShipsDestroyed: 0,
    alliedShipsLost: 0,
    highestSingleHit: 0,
    lastCallout: `${oob.echelonLabel} deployed! Tap space to maneuver ships or issue fleet formations.`,
    pendingEvents: [],
    reinforcementCatalog,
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
    const dBest = Math.hypot(best.x - unit.x, best.y - unit.y);
    const dCand = Math.hypot(cand.x - unit.x, cand.y - unit.y);
    const prefBest =
      (unit.unitClass === 'bomber' && best.unitClass === 'capital' ? -140 : 0) +
      ((unit.unitClass === 'corvette' || unit.unitClass === 'fighter') &&
      (best.unitClass === 'fighter' || best.unitClass === 'bomber')
        ? -120
        : 0);
    const prefCand =
      (unit.unitClass === 'bomber' && cand.unitClass === 'capital' ? -140 : 0) +
      ((unit.unitClass === 'corvette' || unit.unitClass === 'fighter') &&
      (cand.unitClass === 'fighter' || cand.unitClass === 'bomber')
        ? -120
        : 0);
    return dCand + prefCand < dBest + prefBest ? cand : best;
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

        if (canUseShield && target.shield > 0) {
          const absorbed = Math.min(target.shield, remainingDmg);
          target.shield -= absorbed;
          remainingDmg -= absorbed;
        }

        if (remainingDmg > 0) {
          target.hp = Math.max(0, target.hp - remainingDmg);
        }

        // Apply direct damage to targeted enemy lead Capital Ship Hardpoint
        if (hasHardpoints && target.side === 'enemy' && target.unitClass === 'capital' && target.id === enemyLeadId) {
          const hpId = p.targetHardpointId ?? focusedHardpointId;
          const hp = hardpoints.find((h) => h.id === hpId && !h.destroyed);
          if (hp) {
            const hpDmg = p.kind === 'torpedo' || p.kind === 'ion' ? Math.round(p.damage * 1.15) : Math.round(p.damage * 0.72);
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

        events.push({ kind: 'hit', x: nx, y: ny, color: p.color });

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

  // 2. Unit movement, shield regeneration, map-zone effects, auto-targeting, and firing
  const shieldRegenMult =
    (state.powerMode === 'shields' ? 2.1 : 1.0) * (state.formation === 'screen' ? 1.18 : 1.0);
  const baseSpeedMult =
    (state.powerMode === 'engines' ? 1.3 : 1.0) * (state.formation === 'wedge' ? 1.1 : 1.0);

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
          zoneSpeedMult = Math.max(zoneSpeedMult, 1.25);
        }
      }
    }

    const allowShieldRegen =
      !inIonNebula &&
      u.maxShield > 0 &&
      !(u.side === 'enemy' && u.unitClass === 'capital' && u.id === enemyLeadId && shieldsDestroyed);
    if (inIonNebula && u.shield > 0) {
      u.shield = Math.max(0, u.shield - 6.0 * dt);
    } else if (allowShieldRegen && u.shield < u.maxShield) {
      const regen =
        (u.unitClass === 'capital' ? 3.2 : 1.5) * (u.side === 'allied' ? shieldRegenMult : 0.85) * dt;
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
    } else if (u.unitClass === 'capital') {
      if (!(u.side === 'enemy' && u.id === enemyLeadId && enginesDestroyed)) {
        destX = u.side === 'allied' ? 114 : state.width - 118;
        const offsetPhase = u.isFlagship ? 0 : 1.4;
        destY =
          (u.isFlagship ? state.height * 0.5 : Math.min(state.height - 70, Math.max(70, u.y))) +
          Math.sin(state.elapsed * 0.45 + offsetPhase + (u.side === 'allied' ? 0 : 1.8)) * 42;
        stopDist = 6;
      }
    } else if (target) {
      destX = target.x;
      destY = target.y;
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
        const projSpeed = isTorpedo ? 230 : u.unitClass === 'capital' ? 300 : 370;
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

  // 3. Enemy Hangar Bay fighter launches & Hyperspace reinforcements
  let enemyHangarTimer = state.enemyHangarTimer - dt;
  const enemyCap = units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const enemySmallCount = units.filter(
    (u) => u.side === 'enemy' && u.alive && (u.unitClass === 'fighter' || u.unitClass === 'bomber')
  ).length;
  if (enemyCap && !hangarDestroyed && enemyHangarTimer <= 0 && enemySmallCount < 4) {
    enemyHangarTimer = 11.5;
    const spawned = makeFleetUnit(
      'enemy',
      enemySmallCount % 2 === 0 ? 'fighter' : 'bomber',
      enemyCap.x - 42,
      enemyCap.y + (Math.random() - 0.5) * 60,
      lore,
      0.95
    );
    units.push(spawned);
    lastCallout = `Hostile Hangar Bay launched ${spawned.name}! Destroy the Hangar hardpoint to stop waves.`;
  }

  let enemyReinforceTimer = state.enemyReinforceTimer - dt;
  let enemyReinforcementsLeft = state.enemyReinforcementsLeft;
  if (enemyReinforcementsLeft > 0 && enemyReinforceTimer <= 0 && units.some((u) => u.side === 'enemy' && u.alive)) {
    enemyReinforcementsLeft -= 1;
    enemyReinforceTimer = 18;
    const rx = state.width - 78;
    const ry = 76 + Math.random() * (state.height - 152);
    const reinforceClass: SpaceRtsUnitClass = state.rankTier <= 6 ? 'fighter' : 'corvette';
    const escort = makeFleetUnit('enemy', reinforceClass, rx, ry, lore, 1.0, 0.75);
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

  const liveSelected = state.selectedUnitIds.filter((id) =>
    units.some((u) => u.id === id && u.alive)
  );

  return {
    ...state,
    elapsed: state.elapsed + dt,
    commandPoints: Math.min(
      state.maxCommandPoints,
      state.commandPoints + dt * (5.2 + bonusAlliedCpRate)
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
  let cur: SpaceRtsState = { ...state, paused: false, speedMultiplier: 2 };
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
 * Active Fleet Ability 3: Emergency Shield Overcharge — restores 42% shields across all living allied vessels.
 */
export function activateShieldOvercharge(
  state: SpaceRtsState
): { state: SpaceRtsState; activated: boolean } {
  if (state.finished || state.shieldOverchargeCooldown > 0) return { state, activated: false };
  let restored = 0;
  let anchorX = 120;
  let anchorY = RTS_WORLD_H * 0.5;
  const units = state.units.map((u) => {
    if (u.side !== 'allied' || !u.alive) return u;
    if (u.isFlagship || u.unitClass === 'capital') {
      anchorX = u.x;
      anchorY = u.y;
    }
    const gain = Math.min(u.maxShield - u.shield, Math.round(u.maxShield * 0.42));
    restored += Math.max(0, gain);
    return { ...u, shield: Math.min(u.maxShield, u.shield + Math.round(u.maxShield * 0.42)) };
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
