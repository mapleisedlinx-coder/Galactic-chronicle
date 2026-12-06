import type { ResolvedEraCombatLore } from './eraLoreProfile';
import type { EawHardpoint, EawHardpointId, EawPowerMode } from './empireAtWarEngine';

// ============================================================================
// STAR WARS: EMPIRE AT WAR — REAL-TIME SPACE RTS ENGINE
// ============================================================================

export type SpaceRtsUnitClass = 'capital' | 'frigate' | 'corvette' | 'bomber' | 'fighter';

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
  unitClass: Exclude<SpaceRtsUnitClass, 'capital'>;
  name: string;
  role: string;
  cpCost: number;
  popCost: number;
}

export interface SpaceRtsState {
  width: number;
  height: number;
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
  return {
    x: flagship.x + hp.relX * 155,
    y: flagship.y + hp.relY * 118,
  };
}

function makeFleetUnit(
  side: 'allied' | 'enemy',
  unitClass: SpaceRtsUnitClass,
  x: number,
  y: number,
  lore: ResolvedEraCombatLore,
  statScale = 1,
  hyperspaceTimer = 0
): SpaceRtsUnit {
  const profile = side === 'allied' ? lore.allied : lore.enemy;
  const facing = side === 'allied' ? 0 : Math.PI;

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
      name: profile.capitalShip,
      speed: 14,
      radius: 44,
      hp: Math.round(280 * statScale),
      shield: Math.round(130 * statScale),
      range: 340,
      damage: Math.round(16 * statScale),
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
    hyperspaceTimer,
    moveTarget: null,
    targetUnitId: null,
    targetHardpointId: null,
  };
}

export function createSpaceRtsState(
  lore: ResolvedEraCombatLore,
  options?: {
    difficulty?: 'standard' | 'veteran' | 'elite';
    attackBonus?: number;
    defenseBonus?: number;
    enemyForceName?: string;
    ionCooldownScale?: number;
  }
): SpaceRtsState {
  const difficulty = options?.difficulty ?? 'standard';
  const allyScale = 1 + Math.min(0.35, ((options?.attackBonus ?? 0) + (options?.defenseBonus ?? 0)) * 0.012);
  const enemyScale = difficulty === 'elite' ? 1.2 : difficulty === 'veteran' ? 1.08 : 0.94;

  const alliedFlagship = makeFleetUnit('allied', 'capital', 112, RTS_WORLD_H * 0.5, lore, allyScale);
  const alliedCorvette = makeFleetUnit('allied', 'corvette', 200, RTS_WORLD_H * 0.3, lore, allyScale);
  const alliedFighter = makeFleetUnit('allied', 'fighter', 220, RTS_WORLD_H * 0.5, lore, allyScale);
  const alliedBomber = makeFleetUnit('allied', 'bomber', 198, RTS_WORLD_H * 0.72, lore, allyScale);

  const enemyFlagship = makeFleetUnit('enemy', 'capital', RTS_WORLD_W - 118, RTS_WORLD_H * 0.5, lore, enemyScale);
  const enemyFighterA = makeFleetUnit('enemy', 'fighter', RTS_WORLD_W - 220, RTS_WORLD_H * 0.28, lore, enemyScale);
  const enemyFighterB = makeFleetUnit('enemy', 'fighter', RTS_WORLD_W - 224, RTS_WORLD_H * 0.72, lore, enemyScale);
  const enemyEscort = makeFleetUnit(
    'enemy',
    difficulty === 'standard' ? 'corvette' : 'frigate',
    RTS_WORLD_W - 206,
    RTS_WORLD_H * 0.5,
    lore,
    enemyScale
  );

  const hpBase = Math.round(78 * enemyScale);
  const enemyHardpoints: EawHardpoint[] = [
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
  ];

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

  const units = [
    alliedFlagship,
    alliedCorvette,
    alliedFighter,
    alliedBomber,
    enemyFlagship,
    enemyEscort,
    enemyFighterA,
    enemyFighterB,
  ];

  return {
    width: RTS_WORLD_W,
    height: RTS_WORLD_H,
    elapsed: 0,
    paused: false,
    speedMultiplier: 1,
    powerMode: 'balanced',
    commandPoints: 45,
    maxCommandPoints: 100,
    popUsed: 5,
    popCap: 12,
    units,
    projectiles: [],
    enemyHardpoints,
    selectedUnitIds: [alliedCorvette.id, alliedFighter.id, alliedBomber.id],
    focusedHardpointId: 'shields',
    barrageCooldown: 0,
    barrageMaxCooldown: 14,
    ionCooldown: 0,
    ionMaxCooldown: Math.max(8, Math.round(18 * (options?.ionCooldownScale ?? 1))),
    torpedoRunCooldown: 0,
    torpedoRunMaxCooldown: 16,
    shieldOverchargeCooldown: 0,
    shieldOverchargeMaxCooldown: 20,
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
    lastCallout: `RTS Fleet Command live! Tap space to maneuver selected ships, tap enemy hardpoints to focus fire, or jump reinforcements from hyperspace.`,
    pendingEvents: [],
    reinforcementCatalog,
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
  unitClass: Exclude<SpaceRtsUnitClass, 'capital'>,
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
  const spawnX = 74 + Math.random() * 48;
  const newUnit = makeFleetUnit('allied', unitClass, spawnX, spawnY, lore, 1.05, 0.75);

  const enemyCap = state.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  if (enemyCap) {
    newUnit.targetUnitId = enemyCap.id;
    newUnit.targetHardpointId = state.focusedHardpointId;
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
  const enemyCap = state.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  if (!enemyCap) return { state, fired: false };

  const activeHp =
    state.enemyHardpoints.find((h) => h.id === state.focusedHardpointId && !h.destroyed) ??
    state.enemyHardpoints.find((h) => !h.destroyed) ??
    null;

  const targetPos = activeHp ? getHardpointWorldPos(enemyCap, activeHp) : { x: enemyCap.x, y: enemyCap.y };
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
      targetUnitId: enemyCap.id,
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
      lastCallout: `CONCENTRATE ALL FIRE! Full ${lore.allied.factionName} salvo locked on ${activeHp?.label ?? enemyCap.name}!`,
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
  shieldsHpDestroyed: boolean
): number {
  let dmg = attacker.damage;
  if (attacker.side === 'allied' && powerMode === 'weapons') dmg *= 1.25;

  // Star Wars: Empire at War rock-paper-scissors combat multipliers!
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

  // Prefer class-counter targets nearby (Corvettes hunt fighters, Bombers hunt capitals, etc.)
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
  let hardpoints = state.enemyHardpoints.map((h) => ({ ...h }));
  const shieldsDestroyed = hardpoints.find((h) => h.id === 'shields')?.destroyed ?? false;
  const turboDestroyed = hardpoints.find((h) => h.id === 'turbolasers')?.destroyed ?? false;
  const hangarDestroyed = hardpoints.find((h) => h.id === 'hangar')?.destroyed ?? false;
  const enginesDestroyed = hardpoints.find((h) => h.id === 'engines')?.destroyed ?? false;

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

  // 1. Advance projectiles and apply impacts
  for (const p of state.projectiles) {
    const nextLife = p.life - dt;
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;

    if (nextLife <= 0) {
      const target = units.find((u) => u.id === p.targetUnitId && u.alive);
      if (target) {
        let remainingDmg = p.damage;

        // If enemy flagship has intact Shield Generator and projectile doesn't bypass shields
        const canUseShield =
          !p.bypassesShield &&
          !(target.side === 'enemy' && target.unitClass === 'capital' && shieldsDestroyed);

        if (canUseShield && target.shield > 0) {
          const absorbed = Math.min(target.shield, remainingDmg);
          target.shield -= absorbed;
          remainingDmg -= absorbed;
        }

        if (remainingDmg > 0) {
          target.hp = Math.max(0, target.hp - remainingDmg);
        }

        // Apply direct damage to targeted enemy Capital Ship Hardpoint!
        if (target.side === 'enemy' && target.unitClass === 'capital') {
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
            const popBack =
              target.unitClass === 'frigate' ? 3 : target.unitClass === 'corvette' || target.unitClass === 'bomber' ? 2 : 1;
            popUsed = Math.max(2, popUsed - popBack);
          }
        }
      }
      continue;
    }

    projectiles.push({ ...p, x: nx, y: ny, life: nextLife });
  }

  // 2. Unit movement, shield regeneration, auto-targeting, and firing
  const shieldRegenMult = state.powerMode === 'shields' ? 2.1 : 1.0;
  const speedMult = state.powerMode === 'engines' ? 1.3 : 1.0;

  for (const u of units) {
    if (!u.alive) continue;
    if (u.hyperspaceTimer > 0) {
      u.hyperspaceTimer = Math.max(0, u.hyperspaceTimer - dt);
    }

    // Shield regen
    const allowShieldRegen =
      u.maxShield > 0 && !(u.side === 'enemy' && u.unitClass === 'capital' && shieldsDestroyed);
    if (allowShieldRegen && u.shield < u.maxShield) {
      const regen =
        (u.unitClass === 'capital' ? 3.2 : 1.5) * (u.side === 'allied' ? shieldRegenMult : 0.85) * dt;
      const before = u.shield;
      u.shield = Math.min(u.maxShield, u.shield + regen);
      if (u.side === 'allied') totalShieldsRestored += u.shield - before;
    }

    // Acquire or validate combat target
    let target = u.targetUnitId
      ? units.find((t) => t.id === u.targetUnitId && t.alive) ?? null
      : null;
    if (!target) {
      target = pickAutoTarget(u, units);
    }

    // Determine movement destination
    let destX: number | null = null;
    let destY: number | null = null;
    let stopDist = 10;

    if (u.moveTarget) {
      destX = u.moveTarget.x;
      destY = u.moveTarget.y;
      stopDist = 10;
    } else if (u.unitClass === 'capital') {
      // Capitals drift gently vertically unless Ion Engines destroyed
      if (!(u.side === 'enemy' && enginesDestroyed)) {
        destX = u.side === 'allied' ? 114 : state.width - 118;
        destY = state.height * 0.5 + Math.sin(state.elapsed * 0.45 + (u.side === 'allied' ? 0 : 1.8)) * 56;
        stopDist = 6;
      }
    } else if (target) {
      destX = target.x;
      destY = target.y;
      stopDist = Math.max(u.range * 0.72, u.radius + target.radius + 30);
    }

    if (destX !== null && destY !== null) {
      const dx = destX - u.x;
      const dy = destY - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist > stopDist) {
        const effSpeed = u.speed * (u.side === 'allied' ? speedMult : 1.0);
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
          // Orbit/strafe smoothly for fighters & bombers so the battle looks alive!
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

    // Firing cooldown & projectile launch
    const fireRateMult = u.side === 'enemy' && u.unitClass === 'capital' && turboDestroyed ? 0.52 : 1.0;
    u.fireCooldown = Math.max(0, u.fireCooldown - dt * fireRateMult);

    if (target && u.fireCooldown <= 0) {
      let aimX = target.x;
      let aimY = target.y;
      let hpId: EawHardpointId | null = null;
      if (u.side === 'allied' && target.unitClass === 'capital') {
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

      const dist = Math.hypot(aimX - u.x, aimY - u.y);
      if (dist <= u.range + target.radius) {
        u.fireCooldown = u.fireInterval * (0.9 + Math.random() * 0.2);
        const dmg = getEffectiveDamage(u, target, state.powerMode, shieldsDestroyed);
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
  if (enemyCap && enemyReinforcementsLeft > 0 && enemyReinforceTimer <= 0) {
    enemyReinforcementsLeft -= 1;
    enemyReinforceTimer = 18;
    const rx = state.width - 78;
    const ry = 76 + Math.random() * (state.height - 152);
    const escort = makeFleetUnit('enemy', 'corvette', rx, ry, lore, 1.0, 0.75);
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

  // 4. Victory / Defeat Check
  const alliedCapAlive = units.some((u) => u.side === 'allied' && u.unitClass === 'capital' && u.alive);
  const enemyCapAlive = units.some((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const allHardpointsGone = hardpoints.every((h) => h.destroyed);

  let finished = false;
  let won = false;
  if (!enemyCapAlive || allHardpointsGone) {
    finished = true;
    won = true;
    if (enemyCap) enemyCap.alive = false;
    lastCallout = `ENEMY FLAGSHIP DESTROYED! ${lore.allied.factionName} controls orbital space!`;
  } else if (!alliedCapAlive) {
    finished = true;
    won = false;
    lastCallout = `ALLIED FLAGSHIP LOST! Surviving squadrons jumping to emergency rally point.`;
  }

  // Keep selected unit IDs filtered to living ships
  const liveSelected = state.selectedUnitIds.filter((id) =>
    units.some((u) => u.id === id && u.alive)
  );

  return {
    ...state,
    elapsed: state.elapsed + dt,
    commandPoints: Math.min(state.maxCommandPoints, state.commandPoints + dt * 5.2),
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
  while (!cur.finished && guard < 900) {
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
    const allyCap = cur.units.find((u) => u.side === 'allied' && u.unitClass === 'capital');
    const enemyCap = cur.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital');
    const won = (allyCap?.hp ?? 0) >= (enemyCap?.hp ?? 0);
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
 * Active Fleet Ability 1: Ion Cannon Overload — strips 55% of enemy capital shields & stuns enemy fire briefly.
 */
export function fireIonCannonOverload(
  state: SpaceRtsState,
  _lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.ionCooldown > 0) return { state, fired: false };
  const allyCap = state.units.find((u) => u.side === 'allied' && u.unitClass === 'capital' && u.alive);
  const enemyCap = state.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  if (!allyCap || !enemyCap) return { state, fired: false };

  const shieldBlast = Math.max(28, Math.round(enemyCap.shield * 0.55));
  const units = state.units.map((u) =>
    u.id === enemyCap.id
      ? {
          ...u,
          shield: Math.max(0, u.shield - shieldBlast),
          hp: Math.max(1, u.hp - (u.shield <= 0 ? 18 : 0)),
          fireCooldown: u.fireCooldown + 3.0,
        }
      : u
  );

  const dx = enemyCap.x - allyCap.x;
  const dy = enemyCap.y - allyCap.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ionBolt: SpaceRtsProjectile = {
    id: nextId('ion_overload'),
    side: 'allied',
    kind: 'ion',
    x: allyCap.x,
    y: allyCap.y,
    tx: enemyCap.x,
    ty: enemyCap.y,
    vx: (dx / dist) * 340,
    vy: (dy / dist) * 340,
    color: '#38BDF8',
    damage: 14,
    bypassesShield: false,
    targetUnitId: enemyCap.id,
    targetHardpointId: 'shields',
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
        { kind: 'barrage', x: enemyCap.x, y: enemyCap.y, color: '#38BDF8', text: 'ION OVERLOAD!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 2: All-Wings Proton Torpedo Run — fires 4 shield-piercing torpedoes at the focused hardpoint.
 */
export function launchProtonTorpedoRun(
  state: SpaceRtsState,
  _lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.torpedoRunCooldown > 0) return { state, fired: false };
  const enemyCap = state.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const shooters = state.units.filter((u) => u.side === 'allied' && u.alive);
  if (!enemyCap || shooters.length === 0) return { state, fired: false };

  const activeHp =
    state.enemyHardpoints.find((h) => h.id === state.focusedHardpointId && !h.destroyed) ??
    state.enemyHardpoints.find((h) => !h.destroyed) ??
    null;
  const targetPos = activeHp ? getHardpointWorldPos(enemyCap, activeHp) : { x: enemyCap.x, y: enemyCap.y };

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
      targetUnitId: enemyCap.id,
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
      lastCallout: `ALL-WINGS PROTON TORPEDO RUN! 4 shield-piercing warheads locked onto ${activeHp?.label ?? enemyCap.name}!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: targetPos.x, y: targetPos.y, color: '#F59E0B', text: 'TORPEDO VOLLEY!' },
      ],
    },
  };
}

/**
 * Active Fleet Ability 3: Emergency Shield Overcharge — restores 40% shields across all living allied vessels.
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
    if (u.unitClass === 'capital') {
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

