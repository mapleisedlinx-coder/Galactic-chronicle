import type { ResolvedEraCombatLore } from './eraLoreProfile';
import {
  getGroundCombatMapById,
  selectAutoGroundCombatMap,
  type GroundTerrainKind,
} from './combatMaps';
import {
  clampRankTier,
  resolveGroundDifficultyConfig,
  resolveGroundEchelon,
} from './combatEchelons';

// ============================================================================
// XCOM 2-INSPIRED SQUAD & HIGH-COMMAND PLATOON TACTICAL COMBAT ENGINE
// (8x6 Grid, 2-AP, Cover, Flanking, Overwatch, Data-Driven Echelons & Maps)
// ============================================================================

export type CoverLevel = 'none' | 'half' | 'full';

export interface TacticalTile {
  x: number;
  y: number;
  obstacle: CoverLevel;
  coverHp: number;
  label: string;
  terrain: GroundTerrainKind;
  terrainLabel?: string;
}

export interface SquadUnit {
  id: string;
  name: string;
  role: 'commander' | 'heavy' | 'recon' | 'boss';
  side: 'allied' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  aim: number;
  damageMin: number;
  damageMax: number;
  grenades: number;
  medkits: number;
  overwatching: boolean;
  suppressed: boolean;
  alive: boolean;
  /** Number of visual troopers rendered in this unit's platoon cluster (1..5) */
  clusterSize: number;
  /** Realistic military headcount represented by this tactical element */
  troopCount: number;
  /** Optional tag for Bounty Hunt targets (Quarry / Rival Hunter) */
  isBountyQuarry?: boolean;
  isRivalHunter?: boolean;
  /** Persistent Veteran Squad link for XP & Promotions */
  veteranId?: string;
  rankLabel?: string;
  isSwornAllyHero?: boolean;
}

export interface VeteranDeploymentSpec {
  id: string;
  callsign: string;
  role: 'commander' | 'heavy' | 'recon';
  rankLabel: string;
  hpBonus: number;
  aimBonus: number;
  dmgBonus: number;
  extraGrenades: number;
  extraMedkits: number;
}

export interface ShotTelemetry {
  hitChance: number;
  critChance: number;
  targetCover: CoverLevel;
  flanked: boolean;
  distance: number;
  attackerVantage?: boolean;
  targetInMist?: boolean;
}

export interface TacticalActionEvent {
  kind: 'move' | 'fire' | 'overwatch_fire' | 'grenade' | 'medkit' | 'suppress' | 'overwatch_set' | 'air_strike' | 'hazard';
  actorId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hit?: boolean;
  crit?: boolean;
  damage?: number;
  text: string;
}

export interface GroundForceSummary {
  alliedAlive: number;
  alliedTotal: number;
  alliedTroopsAlive: number;
  alliedTroopsTotal: number;
  enemyAlive: number;
  enemyTotal: number;
  enemyTroopsAlive: number;
  enemyTroopsTotal: number;
}

export interface XcomSquadState {
  width: number;
  height: number;
  rankTier: number;
  difficulty: 'standard' | 'veteran' | 'elite';
  echelonLabel: string;
  formationName: string;
  alliedInitialCount: number;
  bactaHealAmount: number;
  mapId: string;
  mapName: string;
  mapBiome: string;
  mapTacticalSummary: string;
  actionsTakenOnTurn1: boolean;
  tiles: TacticalTile[][];
  units: SquadUnit[];
  selectedUnitId: string | null;
  turnNumber: number;
  turnSide: 'allied' | 'enemy';
  finished: boolean;
  won: boolean;
  alliedCasualties: number;
  coverDestroyed: number;
  flanksLanded: number;
  overwatchHits: number;
  airStrikesRemaining: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalRestored: number;
  critsLanded: number;
  critsTaken: number;
  highestSingleHit: number;
  lastNote: string;
  recentEvents: TacticalActionEvent[];
}

export const GRID_W = 8;
export const GRID_H = 6;

const ALLIED_SPAWN_ORDER: Array<[number, number]> = [
  [1, 1],
  [1, 3],
  [1, 4],
  [1, 2],
  [0, 1],
  [0, 3],
  [0, 4],
  [0, 2],
  [1, 0],
  [1, 5],
  [0, 0],
  [0, 5],
];

const ENEMY_SPAWN_ORDER: Array<[number, number]> = [
  [6, 1],
  [6, 3],
  [6, 4],
  [6, 2],
  [7, 1],
  [7, 3],
  [7, 4],
  [7, 2],
  [6, 0],
  [6, 5],
  [7, 0],
  [7, 5],
];

const ALLIED_SQUAD_CALLSIGNS = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Vanguard'];
const ENEMY_SQUAD_CALLSIGNS = ['Viper', 'Dagger', 'Talon', 'Hammer', 'Reaper', 'Wraith', 'Iron'];

function claimSpawnTile(
  tiles: TacticalTile[][],
  preferred: Array<[number, number]>,
  occupied: Set<string>,
  fallbackX: number,
  fallbackY: number
): { x: number; y: number } {
  for (const [x, y] of preferred) {
    const key = `${x},${y}`;
    if (!occupied.has(key) && tiles[y]?.[x]?.obstacle === 'none') {
      occupied.add(key);
      return { x, y };
    }
  }
  occupied.add(`${fallbackX},${fallbackY}`);
  return { x: fallbackX, y: fallbackY };
}

export function createXcomSquadState(
  lore: ResolvedEraCombatLore,
  options?: {
    mode?: 'skirmish' | 'bounty' | 'ground_assault';
    difficulty?: 'standard' | 'veteran' | 'elite';
    rankTier?: number;
    quarryName?: string;
    rivalName?: string;
    enemyForceName?: string;
    includeRival?: boolean;
    playerCombatStat?: number;
    attackBonus?: number;
    defenseBonus?: number;
    orbitalStrikesBonus?: number;
    extraGrenades?: number;
    extraMedkits?: number;
    veteranRoster?: VeteranDeploymentSpec[];
    swornAllyHero?: { name: string; title: string } | null;
    mapId?: string;
    planetName?: string | null;
    locationName?: string | null;
    scenarioTitle?: string | null;
    rng?: () => number;
  }
): XcomSquadState {
  const mode = options?.mode ?? 'skirmish';
  const difficulty = options?.difficulty ?? 'standard';
  const effectiveTier = mode === 'ground_assault' ? clampRankTier(options?.rankTier, 2) : 2;
  const echelon = resolveGroundEchelon(effectiveTier);
  const diffCfg = resolveGroundDifficultyConfig(difficulty);

  const combatStat = options?.playerCombatStat ?? 60;
  const aimBonus = Math.round((combatStat - 50) * 0.2) + Math.round((options?.attackBonus ?? 0) * 0.8);
  const hpBonus = mode === 'ground_assault' ? Math.max(0, Math.round((options?.defenseBonus ?? 0) * 0.35)) : 0;
  const dmgBonus = mode === 'ground_assault' && (options?.attackBonus ?? 0) >= 8 ? 1 : 0;

  const hasMapContext = Boolean(
    options?.planetName || options?.locationName || options?.scenarioTitle || options?.enemyForceName
  );
  const selectedMap = options?.mapId
    ? getGroundCombatMapById(options.mapId)
    : hasMapContext
      ? selectAutoGroundCombatMap({
          planetName: options?.planetName,
          locationName: options?.locationName,
          scenarioTitle: options?.scenarioTitle ?? options?.enemyForceName,
          mode,
          seed: `${lore.eraLabel}:${options?.enemyForceName ?? options?.quarryName ?? mode}`,
        })
      : getGroundCombatMapById('coruscant_plaza');

  // Build 8x6 tactical arena from the selected data-driven Ground Combat Map
  const tiles: TacticalTile[][] = Array.from({ length: GRID_H }, (_, y) =>
    Array.from({ length: GRID_W }, (_, x) => ({
      x,
      y,
      obstacle: 'none' as CoverLevel,
      coverHp: 0,
      label: '',
      terrain: 'normal' as GroundTerrainKind,
    }))
  );

  for (const c of selectedMap.covers) {
    if (c.y >= 0 && c.y < GRID_H && c.x >= 0 && c.x < GRID_W) {
      tiles[c.y][c.x] = {
        ...tiles[c.y][c.x],
        obstacle: c.level,
        coverHp: c.hp,
        label: c.label,
      };
    }
  }

  for (const z of selectedMap.terrainZones) {
    if (z.y >= 0 && z.y < GRID_H && z.x >= 0 && z.x < GRID_W && tiles[z.y][z.x].obstacle === 'none') {
      tiles[z.y][z.x] = {
        ...tiles[z.y][z.x],
        terrain: z.terrain,
        terrainLabel: z.label,
      };
    }
  }

  const [r1, r2, r3] = lore.allied.squadRoles;
  const [e1, e2, e3] = lore.enemy.squadRoles;
  const allyRoleNames: Record<'commander' | 'heavy' | 'recon', string> = {
    commander: r1,
    heavy: r2,
    recon: r3,
  };
  const enemyRoleNames: Record<'commander' | 'heavy' | 'recon', string> = {
    commander: e1,
    heavy: e2,
    recon: e3,
  };

  const bonusNades = options?.extraGrenades ?? 0;
  const bonusMeds = options?.extraMedkits ?? 0;
  const occupied = new Set<string>();

  // Build Allied Units scaled by Rank Echelon (3 fireteam soldiers -> up to 7 multi-soldier platoon clusters)
  const alliedUnits: SquadUnit[] = [];
  const alliedCount = mode === 'ground_assault' ? echelon.alliedUnitCount : 3;

  for (let i = 0; i < alliedCount; i += 1) {
    const vet = options?.veteranRoster?.[i];
    const role = vet ? vet.role : (echelon.alliedRoles[i] ?? 'commander');
    const spawn = claimSpawnTile(tiles, ALLIED_SPAWN_ORDER, occupied, 1, Math.min(GRID_H - 1, i));
    const baseHp = role === 'heavy' ? 12 : role === 'recon' ? 9 : 10;
    const baseAim = role === 'recon' ? 78 : role === 'heavy' ? 68 : 74;
    const baseDmgMin = role === 'recon' ? 3 : 4;
    const baseDmgMax = role === 'heavy' ? 6 : 5;
    const clusterHpBoost = Math.max(0, echelon.clusterSize - 1);

    const baseMedkits =
      i === 0
        ? Math.max(mode === 'ground_assault' ? 0 : 1, 1 - diffCfg.alliedMedkitReduction) + bonusMeds
        : i === 2
          ? Math.max(0, 1 - diffCfg.alliedMedkitReduction)
          : i === 4
            ? 1
            : 0;
    const baseGrenades =
      i === 0
        ? 1 + bonusNades
        : role === 'heavy'
          ? 2
          : mode === 'ground_assault' && i <= 3
            ? 1
            : 0;

    let displayName: string;
    if (vet) {
      displayName = vet.callsign;
    } else if (mode === 'bounty') {
      displayName = i === 0 ? 'Hunter Lead' : i === 1 ? 'Crew Heavy' : 'Scout Spotter';
    } else if (i < 3 && echelon.clusterSize === 1) {
      displayName = allyRoleNames[role];
    } else {
      const prefix = ALLIED_SQUAD_CALLSIGNS[i % ALLIED_SQUAD_CALLSIGNS.length];
      displayName = echelon.clusterSize >= 3 ? `${prefix} Plt` : `${prefix} ${allyRoleNames[role].split(' ')[0]}`;
    }

    const totalHp = baseHp + hpBonus + clusterHpBoost + (vet?.hpBonus ?? 0);
    alliedUnits.push({
      id: `ally_${i + 1}`,
      name: displayName,
      role,
      side: 'allied',
      x: spawn.x,
      y: spawn.y,
      hp: totalHp,
      maxHp: totalHp,
      ap: 2,
      maxAp: 2,
      aim: baseAim + aimBonus + (vet?.aimBonus ?? 0),
      damageMin: baseDmgMin + dmgBonus + (vet?.dmgBonus ?? 0),
      damageMax: baseDmgMax + dmgBonus + (vet?.dmgBonus ?? 0),
      grenades: baseGrenades + (vet?.extraGrenades ?? 0),
      medkits: baseMedkits + (vet?.extraMedkits ?? 0),
      overwatching: false,
      suppressed: false,
      alive: true,
      clusterSize: mode === 'ground_assault' ? echelon.clusterSize : 1,
      troopCount: mode === 'ground_assault' ? echelon.troopsPerUnit : 1,
      veteranId: vet?.id,
      rankLabel: vet?.rankLabel,
    });
  }

  if (options?.swornAllyHero) {
    const heroSpawn = claimSpawnTile(tiles, [[1, 2], ...ALLIED_SPAWN_ORDER], occupied, 1, 2);
    alliedUnits.push({
      id: 'ally_hero',
      name: options.swornAllyHero.name,
      role: 'commander',
      side: 'allied',
      x: heroSpawn.x,
      y: heroSpawn.y,
      hp: 14 + hpBonus,
      maxHp: 14 + hpBonus,
      ap: 2,
      maxAp: 2,
      aim: 82 + aimBonus,
      damageMin: 5 + dmgBonus,
      damageMax: 7 + dmgBonus,
      grenades: 1,
      medkits: 1,
      overwatching: false,
      suppressed: false,
      alive: true,
      clusterSize: 1,
      troopCount: 1,
      rankLabel: 'Sworn Hero',
      isSwornAllyHero: true,
    });
  }

  // Build Hostile Units with Increased Difficulty & Symmetrical High-Command Scaling
  const enemyUnits: SquadUnit[] = [];
  if (mode === 'bounty') {
    const quarryHp = Math.round(13 * diffCfg.enemyHpMult);
    const secondHp = Math.round(9 * diffCfg.enemyHpMult);
    const guardHp = Math.round(7 * diffCfg.enemyHpMult);
    const sQuarry = claimSpawnTile(tiles, [[6, 2], ...ENEMY_SPAWN_ORDER], occupied, 6, 2);
    const s2 = claimSpawnTile(tiles, [[6, 4], ...ENEMY_SPAWN_ORDER], occupied, 6, 4);
    const s3 = claimSpawnTile(tiles, [[6, 1], ...ENEMY_SPAWN_ORDER], occupied, 6, 1);

    enemyUnits.push(
      {
        id: 'enemy_quarry',
        name: options?.quarryName ?? 'Syndicate Quarry',
        role: 'boss',
        side: 'enemy',
        x: sQuarry.x,
        y: sQuarry.y,
        hp: quarryHp,
        maxHp: quarryHp,
        ap: 2,
        maxAp: 2,
        aim: 68 + diffCfg.enemyAimBonus,
        damageMin: 3 + diffCfg.enemyDmgBonus,
        damageMax: 5 + diffCfg.enemyDmgBonus,
        grenades: Math.max(1, diffCfg.enemyGrenadeCount),
        medkits: 0,
        overwatching: false,
        suppressed: false,
        alive: true,
        clusterSize: 1,
        troopCount: 1,
        isBountyQuarry: true,
      },
      {
        id: 'enemy_2',
        name: options?.includeRival ? (options?.rivalName ?? 'Rival Hunter') : e2,
        role: options?.includeRival ? 'recon' : 'heavy',
        side: 'enemy',
        x: s2.x,
        y: s2.y,
        hp: secondHp,
        maxHp: secondHp,
        ap: 2,
        maxAp: 2,
        aim: 66 + diffCfg.enemyAimBonus,
        damageMin: 3 + diffCfg.enemyDmgBonus,
        damageMax: 4 + diffCfg.enemyDmgBonus,
        grenades: difficulty === 'elite' ? 1 : 0,
        medkits: 0,
        overwatching: false,
        suppressed: false,
        alive: true,
        clusterSize: 1,
        troopCount: 1,
        isRivalHunter: Boolean(options?.includeRival),
      },
      {
        id: 'enemy_3',
        name: 'Cartel Guard',
        role: 'commander',
        side: 'enemy',
        x: s3.x,
        y: s3.y,
        hp: guardHp,
        maxHp: guardHp,
        ap: 2,
        maxAp: 2,
        aim: 60 + diffCfg.enemyAimBonus,
        damageMin: 2 + diffCfg.enemyDmgBonus,
        damageMax: 4 + diffCfg.enemyDmgBonus,
        grenades: 0,
        medkits: 0,
        overwatching: false,
        suppressed: false,
        alive: true,
        clusterSize: 1,
        troopCount: 1,
      }
    );
  } else {
    const enemyBaseCount = mode === 'ground_assault' ? echelon.enemyBaseCount : 3;
    let grenadesToAssign = diffCfg.enemyGrenadeCount;
    const clusterHpBoost = Math.max(0, echelon.enemyClusterSize - 1);

    for (let i = 0; i < enemyBaseCount; i += 1) {
      const role = echelon.enemyRoles[i] ?? 'commander';
      const spawn = claimSpawnTile(tiles, ENEMY_SPAWN_ORDER, occupied, 6, Math.min(GRID_H - 1, i));
      const baseHp = role === 'heavy' ? 10 : role === 'recon' ? 8 : 9;
      const baseAim = role === 'recon' ? 66 : role === 'heavy' ? 60 : 64;
      const baseDmgMin = role === 'recon' ? 2 : 3;
      const baseDmgMax = role === 'heavy' ? 5 : 4;
      const scaledHp = Math.round((baseHp + clusterHpBoost) * diffCfg.enemyHpMult);

      let unitGrenades = 0;
      if (grenadesToAssign > 0 && (role === 'heavy' || role === 'commander')) {
        unitGrenades = 1;
        grenadesToAssign -= 1;
      }

      const displayName =
        i < 3 && echelon.enemyClusterSize === 1
          ? enemyRoleNames[role]
          : `${ENEMY_SQUAD_CALLSIGNS[i % ENEMY_SQUAD_CALLSIGNS.length]} ${
              echelon.enemyClusterSize >= 3 ? 'Plt' : enemyRoleNames[role].split(' ')[0]
            }`;

      enemyUnits.push({
        id: `enemy_${i + 1}`,
        name: displayName,
        role,
        side: 'enemy',
        x: spawn.x,
        y: spawn.y,
        hp: scaledHp,
        maxHp: scaledHp,
        ap: 2,
        maxAp: 2,
        aim: baseAim + diffCfg.enemyAimBonus,
        damageMin: baseDmgMin + diffCfg.enemyDmgBonus,
        damageMax: baseDmgMax + diffCfg.enemyDmgBonus,
        grenades: unitGrenades,
        medkits: 0,
        overwatching: false,
        suppressed: false,
        alive: true,
        clusterSize: mode === 'ground_assault' ? echelon.enemyClusterSize : 1,
        troopCount: mode === 'ground_assault' ? echelon.troopsPerUnit : 1,
      });
    }

    if (mode === 'ground_assault' && (difficulty === 'veteran' || difficulty === 'elite')) {
      const bossSpawn = claimSpawnTile(tiles, [[6, 2], ...ENEMY_SPAWN_ORDER], occupied, 6, 2);
      const bossBaseHp = difficulty === 'elite' ? 14 : 11;
      const bossHp = Math.round((bossBaseHp + Math.max(0, echelon.enemyClusterSize - 1) * 1.5) * diffCfg.enemyHpMult);
      enemyUnits.push({
        id: 'enemy_boss',
        name:
          difficulty === 'elite'
            ? `${lore.enemy.walker.split(' ')[0]} Cmdr`
            : `${e1} Vet`,
        role: 'boss',
        side: 'enemy',
        x: bossSpawn.x,
        y: bossSpawn.y,
        hp: bossHp,
        maxHp: bossHp,
        ap: 2,
        maxAp: 2,
        aim: (difficulty === 'elite' ? 72 : 67) + diffCfg.enemyAimBonus,
        damageMin: (difficulty === 'elite' ? 4 : 3) + diffCfg.enemyDmgBonus,
        damageMax: (difficulty === 'elite' ? 6 : 5) + diffCfg.enemyDmgBonus,
        grenades: Math.max(1, grenadesToAssign),
        medkits: 0,
        overwatching: false,
        suppressed: false,
        alive: true,
        clusterSize: Math.min(5, echelon.enemyClusterSize),
        troopCount: Math.round(echelon.troopsPerUnit * 1.2),
      });
    }
  }

  const totalAlliedTroops = alliedUnits.reduce((sum, u) => sum + u.troopCount, 0);
  const echelonLabel =
    mode === 'ground_assault'
      ? `Tier ${effectiveTier} · ${echelon.label}`
      : mode === 'bounty'
        ? 'Bounty Strike Team'
        : 'Tactical Fireteam';

  return {
    width: GRID_W,
    height: GRID_H,
    rankTier: effectiveTier,
    difficulty,
    echelonLabel,
    formationName: echelon.formationName,
    alliedInitialCount: alliedUnits.length,
    bactaHealAmount: diffCfg.bactaHealAmount,
    mapId: selectedMap.id,
    mapName: selectedMap.name,
    mapBiome: selectedMap.biome,
    mapTacticalSummary: selectedMap.tacticalSummary,
    actionsTakenOnTurn1: false,
    tiles,
    units: [...alliedUnits, ...enemyUnits],
    selectedUnitId: alliedUnits[0]?.id ?? null,
    turnNumber: 1,
    turnSide: 'allied',
    finished: false,
    won: false,
    alliedCasualties: 0,
    coverDestroyed: 0,
    flanksLanded: 0,
    overwatchHits: 0,
    airStrikesRemaining:
      (mode === 'ground_assault' ? 1 + echelon.bonusAirStrikes : 0) +
      Math.max(0, options?.orbitalStrikesBonus ?? 0),
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalRestored: 0,
    critsLanded: 0,
    critsTaken: 0,
    highestSingleHit: 0,
    lastNote:
      mode === 'ground_assault'
        ? `Turn 1 · ${echelon.label} (${totalAlliedTroops} Troops) deployed on ${selectedMap.name}. ${selectedMap.tacticalSummary}`
        : `Turn 1 · ${selectedMap.name}. ${selectedMap.tacticalSummary}`,
    recentEvents: [],
  };
}

export function getGroundForceSummary(state: XcomSquadState): GroundForceSummary {
  let alliedAlive = 0;
  let alliedTotal = 0;
  let alliedTroopsAlive = 0;
  let alliedTroopsTotal = 0;
  let enemyAlive = 0;
  let enemyTotal = 0;
  let enemyTroopsAlive = 0;
  let enemyTroopsTotal = 0;

  for (const u of state.units) {
    const liveTroops = u.alive
      ? Math.max(1, Math.ceil((u.hp / Math.max(1, u.maxHp)) * u.troopCount))
      : 0;
    if (u.side === 'allied') {
      alliedTotal += 1;
      alliedTroopsTotal += u.troopCount;
      if (u.alive) {
        alliedAlive += 1;
        alliedTroopsAlive += liveTroops;
      }
    } else {
      enemyTotal += 1;
      enemyTroopsTotal += u.troopCount;
      if (u.alive) {
        enemyAlive += 1;
        enemyTroopsAlive += liveTroops;
      }
    }
  }

  return {
    alliedAlive,
    alliedTotal,
    alliedTroopsAlive,
    alliedTroopsTotal,
    enemyAlive,
    enemyTotal,
    enemyTroopsAlive,
    enemyTroopsTotal,
  };
}

export function selectNextReadyAlliedUnit(state: XcomSquadState): XcomSquadState {
  const ready = state.units.filter((u) => u.side === 'allied' && u.alive && u.ap > 0);
  if (ready.length === 0) return state;
  const curIdx = ready.findIndex((u) => u.id === state.selectedUnitId);
  const next = ready[(curIdx + 1) % ready.length];
  return {
    ...state,
    selectedUnitId: next.id,
  };
}

export function getBestAdjacentCover(tiles: TacticalTile[][], x: number, y: number): CoverLevel {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  let best: CoverLevel = 'none';
  for (const [dx, dy] of dirs) {
    const nx = x + dx;
    const ny = y + dy;
    if (ny >= 0 && ny < tiles.length && nx >= 0 && nx < tiles[0].length) {
      const obs = tiles[ny][nx].obstacle;
      if (obs === 'full') return 'full';
      if (obs === 'half') best = 'half';
    }
  }
  return best;
}

/**
 * Checks directional cover between attacker and defender (XCOM 2 flanking rules).
 * If an obstacle lies adjacent to the defender in the direction of the attacker, it provides cover;
 * otherwise the defender is FLANKED (0 cover defense +45% crit chance).
 */
export function getDirectionalCover(
  tiles: TacticalTile[][],
  attackerX: number,
  attackerY: number,
  targetX: number,
  targetY: number
): CoverLevel {
  const dx = attackerX - targetX;
  const dy = attackerY - targetY;
  const checkDirs: Array<[number, number]> = [];
  if (dx > 0) checkDirs.push([1, 0]);
  if (dx < 0) checkDirs.push([-1, 0]);
  if (dy > 0) checkDirs.push([0, 1]);
  if (dy < 0) checkDirs.push([0, -1]);

  let best: CoverLevel = 'none';
  for (const [cx, cy] of checkDirs) {
    const nx = targetX + cx;
    const ny = targetY + cy;
    if (ny >= 0 && ny < tiles.length && nx >= 0 && nx < tiles[0].length) {
      const obs = tiles[ny][nx].obstacle;
      if (obs === 'full') return 'full';
      if (obs === 'half') best = 'half';
    }
  }
  return best;
}

export function computeShotTelemetry(
  state: XcomSquadState,
  attacker: SquadUnit,
  target: SquadUnit
): ShotTelemetry {
  const dist = Math.abs(attacker.x - target.x) + Math.abs(attacker.y - target.y);
  const cover = getDirectionalCover(state.tiles, attacker.x, attacker.y, target.x, target.y);
  const flanked = cover === 'none';
  const coverDefense = cover === 'full' ? 40 : cover === 'half' ? 20 : 0;
  const distMod = dist <= 2 ? 12 : dist >= 6 ? -10 : 0;
  const suppressPenalty = attacker.suppressed ? -25 : 0;

  const attackerTile = state.tiles[attacker.y]?.[attacker.x];
  const targetTile = state.tiles[target.y]?.[target.x];
  const attackerVantage = attackerTile?.terrain === 'vantage';
  const targetInMist = targetTile?.terrain === 'mist';
  const vantageAimBonus = attackerVantage ? 15 : 0;
  const mistPenalty = targetInMist ? -15 : 0;

  const hitChance = Math.max(
    15,
    Math.min(98, attacker.aim + distMod + suppressPenalty + vantageAimBonus + mistPenalty - coverDefense)
  );
  const critChance = Math.max(
    5,
    Math.min(90, (flanked ? 45 : 10) + (attacker.role === 'recon' ? 15 : 0) + (attackerVantage ? 10 : 0))
  );
  return {
    hitChance,
    critChance,
    targetCover: cover,
    flanked,
    distance: dist,
    attackerVantage,
    targetInMist,
  };
}

/**
 * Returns reachable tiles for a unit: 1 AP (Blue Move, dist <= 3) and 2 AP (Yellow Dash, dist <= 5).
 */
export function getReachableTiles(
  state: XcomSquadState,
  unit: SquadUnit
): Array<{ x: number; y: number; apCost: 1 | 2 }> {
  if (!unit.alive || unit.ap <= 0) return [];
  const maxRange = unit.ap >= 2 ? 5 : 3;
  const occupied = new Set(
    state.units.filter((u) => u.alive && u.id !== unit.id).map((u) => `${u.x},${u.y}`)
  );

  // BFS for accurate movement around cover obstacles
  const queue: Array<{ x: number; y: number; d: number }> = [{ x: unit.x, y: unit.y, d: 0 }];
  const visited = new Map<string, number>([[`${unit.x},${unit.y}`, 0]]);
  const results: Array<{ x: number; y: number; apCost: 1 | 2 }> = [];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.d > 0) {
      results.push({ x: cur.x, y: cur.y, apCost: cur.d <= 3 ? 1 : 2 });
    }
    if (cur.d >= maxRange) continue;

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= state.width || ny < 0 || ny >= state.height) continue;
      if (state.tiles[ny][nx].obstacle !== 'none') continue;
      const key = `${nx},${ny}`;
      if (occupied.has(key)) continue;
      if (!visited.has(key)) {
        visited.set(key, cur.d + 1);
        queue.push({ x: nx, y: ny, d: cur.d + 1 });
      }
    }
  }
  return results;
}

function finalizeWinLoss(state: XcomSquadState): XcomSquadState {
  const alliesAlive = state.units.filter((u) => u.side === 'allied' && u.alive).length;
  const enemiesAlive = state.units.filter((u) => u.side === 'enemy' && u.alive).length;
  if (enemiesAlive === 0) {
    return {
      ...state,
      finished: true,
      won: true,
      lastNote: 'SECTOR SECURED! All hostile formations neutralized.',
    };
  }
  if (alliesAlive === 0) {
    return {
      ...state,
      finished: true,
      won: false,
      lastNote: 'FORCE OVERRUN! Tactical evac beacon deployed.',
    };
  }
  return state;
}

function triggerOverwatchReactions(
  state: XcomSquadState,
  mover: SquadUnit,
  rng: () => number
): XcomSquadState {
  const watchers = state.units.filter(
    (u) => u.alive && u.side !== mover.side && u.overwatching
  );
  if (watchers.length === 0) return state;

  let next = state;
  for (const w of watchers) {
    const curMover = next.units.find((u) => u.id === mover.id);
    if (!curMover || !curMover.alive) break;
    const tel = computeShotTelemetry(next, w, curMover);
    const owHitChance = Math.max(15, tel.hitChance - 10);
    const hit = rng() * 100 <= owHitChance;
    const dmg = hit
      ? w.damageMin + Math.floor(rng() * (w.damageMax - w.damageMin + 1))
      : 0;
    const updatedUnits = next.units.map((u) => {
      if (u.id === w.id) return { ...u, overwatching: false };
      if (u.id === curMover.id && hit) {
        const hp = Math.max(0, u.hp - dmg);
        return { ...u, hp, alive: hp > 0 };
      }
      return u;
    });
    const ev: TacticalActionEvent = {
      kind: 'overwatch_fire',
      actorId: w.id,
      fromX: w.x,
      fromY: w.y,
      toX: curMover.x,
      toY: curMover.y,
      hit,
      damage: dmg,
      text: hit
        ? `OVERWATCH! ${w.name} hit ${curMover.name} for ${dmg} DMG!`
        : `OVERWATCH! ${w.name} fired at ${curMover.name} — missed!`,
    };
    next = {
      ...next,
      units: updatedUnits,
      overwatchHits: next.overwatchHits + (hit && w.side === 'allied' ? 1 : 0),
      totalDamageDealt: next.totalDamageDealt + (hit && w.side === 'allied' ? dmg : 0),
      totalDamageTaken: next.totalDamageTaken + (hit && w.side === 'enemy' ? dmg : 0),
      highestSingleHit:
        hit && w.side === 'allied' ? Math.max(next.highestSingleHit, dmg) : next.highestSingleHit,
      alliedCasualties:
        next.alliedCasualties + (hit && curMover.side === 'allied' && curMover.hp - dmg <= 0 ? 1 : 0),
      lastNote: ev.text,
      recentEvents: [...next.recentEvents.slice(-7), ev],
    };
  }
  return finalizeWinLoss(next);
}

export function moveSquadUnit(
  state: XcomSquadState,
  unitId: string,
  destX: number,
  destY: number,
  rng: () => number = Math.random
): XcomSquadState {
  if (state.finished) return state;
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit) return state;
  const reachable = getReachableTiles(state, unit);
  const slot = reachable.find((r) => r.x === destX && r.y === destY);
  if (!slot) return state;

  const movedUnit: SquadUnit = {
    ...unit,
    x: destX,
    y: destY,
    ap: Math.max(0, unit.ap - slot.apCost),
    overwatching: false,
  };

  const destTile = state.tiles[destY]?.[destX];
  const terrainSuffix =
    destTile?.terrain === 'vantage'
      ? ` — ${destTile.terrainLabel ?? 'High Ground'} (+15% Aim, +10% Crit)!`
      : destTile?.terrain === 'mist'
        ? ` — ${destTile.terrainLabel ?? 'Mist'} (-15% Enemy Hit)!`
        : destTile?.terrain === 'hazard'
          ? ` — WARNING: ${destTile.terrainLabel ?? 'Hazard'} burns at turn end!`
          : '.';

  const ev: TacticalActionEvent = {
    kind: 'move',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: destX,
    toY: destY,
    text: `${unit.name} ${slot.apCost === 2 ? 'dashed' : 'repositioned'} to (${destX + 1},${destY + 1})${terrainSuffix}`,
  };

  let next: XcomSquadState = {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) => (u.id === unit.id ? movedUnit : u)),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };

  next = triggerOverwatchReactions(next, movedUnit, rng);
  return next;
}

export function fireSquadWeapon(
  state: XcomSquadState,
  attackerId: string,
  targetId: string,
  rng: () => number = Math.random
): XcomSquadState {
  if (state.finished) return state;
  const attacker = state.units.find((u) => u.id === attackerId && u.alive);
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!attacker || !target || attacker.ap <= 0 || attacker.side === target.side) return state;

  const tel = computeShotTelemetry(state, attacker, target);
  const hit = rng() * 100 <= tel.hitChance;
  const crit = hit && rng() * 100 <= tel.critChance;
  const baseDmg =
    attacker.damageMin + Math.floor(rng() * (attacker.damageMax - attacker.damageMin + 1));
  const dmg = hit ? baseDmg + (crit ? 3 : 0) : 0;

  const killed = hit && target.hp - dmg <= 0;
  const nextUnits = state.units.map((u) => {
    if (u.id === attacker.id) return { ...u, ap: 0, overwatching: false };
    if (u.id === target.id && hit) {
      const hp = Math.max(0, u.hp - dmg);
      return { ...u, hp, alive: hp > 0 };
    }
    return u;
  });

  const ev: TacticalActionEvent = {
    kind: 'fire',
    actorId: attacker.id,
    fromX: attacker.x,
    fromY: attacker.y,
    toX: target.x,
    toY: target.y,
    hit,
    crit,
    damage: dmg,
    text: hit
      ? `${attacker.name} ${crit ? 'FLANK CRIT' : 'hit'} ${target.name} for ${dmg} DMG${killed ? ' — DOWN!' : ''}`
      : `${attacker.name} fired (${tel.hitChance}%) at ${target.name} — GRAZED COVER!`,
  };

  const next: XcomSquadState = {
    ...state,
    actionsTakenOnTurn1: true,
    units: nextUnits,
    flanksLanded: state.flanksLanded + (hit && tel.flanked && attacker.side === 'allied' ? 1 : 0),
    alliedCasualties: state.alliedCasualties + (killed && target.side === 'allied' ? 1 : 0),
    totalDamageDealt: state.totalDamageDealt + (hit && attacker.side === 'allied' ? dmg : 0),
    totalDamageTaken: state.totalDamageTaken + (hit && attacker.side === 'enemy' ? dmg : 0),
    critsLanded: state.critsLanded + (hit && crit && attacker.side === 'allied' ? 1 : 0),
    critsTaken: state.critsTaken + (hit && crit && attacker.side === 'enemy' ? 1 : 0),
    highestSingleHit:
      hit && attacker.side === 'allied' ? Math.max(state.highestSingleHit, dmg) : state.highestSingleHit,
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
  return finalizeWinLoss(next);
}

export function setSquadOverwatch(state: XcomSquadState, unitId: string): XcomSquadState {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.ap <= 0) return state;
  const ev: TacticalActionEvent = {
    kind: 'overwatch_set',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x,
    toY: unit.y,
    text: `${unit.name} locked Overwatch — will fire automatically on moving hostiles.`,
  };
  return {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) => (u.id === unit.id ? { ...u, ap: 0, overwatching: true } : u)),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
}

export function suppressTargetUnit(
  state: XcomSquadState,
  attackerId: string,
  targetId: string
): XcomSquadState {
  const attacker = state.units.find((u) => u.id === attackerId && u.alive);
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!attacker || !target || attacker.ap <= 0) return state;
  const ev: TacticalActionEvent = {
    kind: 'suppress',
    actorId: attacker.id,
    fromX: attacker.x,
    fromY: attacker.y,
    toX: target.x,
    toY: target.y,
    text: `${attacker.name} pinned ${target.name} with Suppressing Fire (-25% Aim).`,
  };
  return {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) => {
      if (u.id === attacker.id) return { ...u, ap: 0 };
      if (u.id === target.id) return { ...u, suppressed: true };
      return u;
    }),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
}

export function throwThermalDetonator(
  state: XcomSquadState,
  throwerId: string,
  targetX: number,
  targetY: number
): XcomSquadState {
  const thrower = state.units.find((u) => u.id === throwerId && u.alive);
  if (!thrower || thrower.ap <= 0 || thrower.grenades <= 0) return state;

  let destroyedCover = 0;
  const nextTiles = state.tiles.map((row, y) =>
    row.map((tile, x) => {
      if (Math.abs(x - targetX) <= 1 && Math.abs(y - targetY) <= 1 && tile.obstacle !== 'none') {
        destroyedCover += 1;
        return { ...tile, obstacle: 'none' as CoverLevel, coverHp: 0, label: 'Rubble' };
      }
      return tile;
    })
  );

  let casualties = 0;
  let enemyDmgTotal = 0;
  let allyDmgTotal = 0;
  const nextUnits = state.units.map((u) => {
    if (u.id === thrower.id) {
      return { ...u, ap: 0, grenades: u.grenades - 1 };
    }
    if (u.alive && Math.abs(u.x - targetX) <= 1 && Math.abs(u.y - targetY) <= 1) {
      const hp = Math.max(0, u.hp - 4);
      const actual = Math.min(u.hp, 4);
      if (u.side === 'enemy') enemyDmgTotal += actual;
      else allyDmgTotal += actual;
      if (hp <= 0 && u.side === 'allied') casualties += 1;
      return { ...u, hp, alive: hp > 0 };
    }
    return u;
  });

  const ev: TacticalActionEvent = {
    kind: 'grenade',
    actorId: thrower.id,
    fromX: thrower.x,
    fromY: thrower.y,
    toX: targetX,
    toY: targetY,
    hit: true,
    damage: 4,
    text: `THERMAL DETONATOR! ${thrower.name} blasted (${targetX + 1},${targetY + 1}) for 4 AoE DMG & shattered ${destroyedCover} cover!`,
  };

  return finalizeWinLoss({
    ...state,
    actionsTakenOnTurn1: true,
    tiles: nextTiles,
    units: nextUnits,
    coverDestroyed: state.coverDestroyed + destroyedCover,
    alliedCasualties: state.alliedCasualties + casualties,
    totalDamageDealt: state.totalDamageDealt + enemyDmgTotal,
    totalDamageTaken: state.totalDamageTaken + allyDmgTotal,
    highestSingleHit: Math.max(state.highestSingleHit, enemyDmgTotal > 0 ? 4 : 0),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  });
}

export function callGroundAssaultAirStrike(
  state: XcomSquadState,
  callerId: string,
  targetX: number,
  targetY: number,
  starfighterLabel = 'Close Air Support'
): XcomSquadState {
  const caller = state.units.find((u) => u.id === callerId && u.alive && u.side === 'allied');
  if (!caller || caller.ap <= 0 || state.airStrikesRemaining <= 0) return state;

  let destroyedCover = 0;
  const nextTiles = state.tiles.map((row, y) =>
    row.map((tile, x) => {
      if (Math.abs(x - targetX) <= 1 && Math.abs(y - targetY) <= 1 && tile.obstacle !== 'none') {
        destroyedCover += 1;
        return { ...tile, obstacle: 'none' as CoverLevel, coverHp: 0, label: 'Crater' };
      }
      return tile;
    })
  );

  let casualties = 0;
  let enemyDmgTotal = 0;
  const strikeDmg = 6;
  const nextUnits = state.units.map((u) => {
    if (u.id === caller.id) {
      return { ...u, ap: Math.max(0, u.ap - 1) };
    }
    if (u.alive && Math.abs(u.x - targetX) <= 1 && Math.abs(u.y - targetY) <= 1) {
      const hp = Math.max(0, u.hp - strikeDmg);
      if (u.side === 'enemy') enemyDmgTotal += Math.min(u.hp, strikeDmg);
      if (hp <= 0 && u.side === 'allied') casualties += 1;
      return { ...u, hp, alive: hp > 0 };
    }
    return u;
  });

  const ev: TacticalActionEvent = {
    kind: 'air_strike',
    actorId: caller.id,
    fromX: caller.x,
    fromY: caller.y,
    toX: targetX,
    toY: targetY,
    hit: true,
    crit: true,
    damage: strikeDmg,
    text: `ORBITAL AIR STRIKE! ${starfighterLabel} leveled (${targetX + 1},${targetY + 1}) for ${strikeDmg} AoE DMG & pulverized ${destroyedCover} cover!`,
  };

  return finalizeWinLoss({
    ...state,
    actionsTakenOnTurn1: true,
    tiles: nextTiles,
    units: nextUnits,
    airStrikesRemaining: state.airStrikesRemaining - 1,
    coverDestroyed: state.coverDestroyed + destroyedCover,
    alliedCasualties: state.alliedCasualties + casualties,
    totalDamageDealt: state.totalDamageDealt + enemyDmgTotal,
    critsLanded: state.critsLanded + (enemyDmgTotal > 0 ? 1 : 0),
    highestSingleHit: Math.max(state.highestSingleHit, enemyDmgTotal > 0 ? strikeDmg : 0),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  });
}

export function useBactaMedkit(state: XcomSquadState, unitId: string): XcomSquadState {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.ap <= 0 || unit.medkits <= 0) return state;
  const healCap = state.bactaHealAmount ?? 4;
  const healed = Math.min(unit.maxHp, unit.hp + healCap);
  const delta = healed - unit.hp;
  const ev: TacticalActionEvent = {
    kind: 'medkit',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x,
    toY: unit.y,
    damage: delta,
    text: `${unit.name} applied Bacta Stim (+${delta} HP).`,
  };
  return {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) =>
      u.id === unit.id ? { ...u, hp: healed, ap: Math.max(0, u.ap - 1), medkits: u.medkits - 1 } : u
    ),
    totalRestored: state.totalRestored + delta,
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
}

/**
 * Picks the highest-value allied target for an enemy AI unit (focuses wounded, flanked, and lethal targets).
 */
function pickEnemyPriorityTarget(
  state: XcomSquadState,
  enemy: SquadUnit,
  allies: SquadUnit[],
  focusWoundedWeight: number
): SquadUnit {
  return allies.reduce((best, cand) => {
    const scoreAlly = (a: SquadUnit) => {
      const dist = Math.abs(a.x - enemy.x) + Math.abs(a.y - enemy.y);
      const tel = computeShotTelemetry(state, enemy, a);
      const missingRatio = 1 - a.hp / Math.max(1, a.maxHp);
      const lethalBonus = a.hp <= enemy.damageMax + (tel.flanked ? 2 : 0) ? 5.5 : 0;
      return (
        tel.hitChance * 0.08 +
        (tel.flanked ? 4.2 : 0) +
        missingRatio * focusWoundedWeight * 2.0 +
        lethalBonus -
        dist * 0.65
      );
    };
    return scoreAlly(cand) > scoreAlly(best) ? cand : best;
  });
}

/**
 * Evaluates whether an enemy unit should throw a Thermal Detonator to hit clustered allies or blow up full cover.
 */
function findBestEnemyGrenadeTarget(
  state: XcomSquadState,
  enemy: SquadUnit,
  allies: SquadUnit[]
): { x: number; y: number } | null {
  if (enemy.grenades <= 0 || enemy.ap <= 0) return null;
  let bestSpot: { x: number; y: number; score: number } | null = null;

  for (const a of allies) {
    const dist = Math.abs(a.x - enemy.x) + Math.abs(a.y - enemy.y);
    if (dist > 4) continue;
    // Never blast own adjacent squadmates
    const hitsFriendly = state.units.some(
      (u) =>
        u.side === 'enemy' &&
        u.alive &&
        Math.abs(u.x - a.x) <= 1 &&
        Math.abs(u.y - a.y) <= 1
    );
    if (hitsFriendly) continue;

    const alliesHit = allies.filter(
      (o) => Math.abs(o.x - a.x) <= 1 && Math.abs(o.y - a.y) <= 1
    ).length;
    const targetCover = getDirectionalCover(state.tiles, enemy.x, enemy.y, a.x, a.y);
    const coverDestroyScore = targetCover === 'full' ? 2.5 : targetCover === 'half' ? 1.2 : 0;
    const score = alliesHit * 3.5 + coverDestroyScore;

    if (alliesHit >= 2 || (targetCover === 'full' && score >= 5.5)) {
      if (!bestSpot || score > bestSpot.score) {
        bestSpot = { x: a.x, y: a.y, score };
      }
    }
  }

  return bestSpot ? { x: bestSpot.x, y: bestSpot.y } : null;
}

/**
 * Resolves the entire enemy activity turn with upgraded Flanking, High-Ground, Focus-Fire,
 * Thermal Grenade, and Suppression AI, then applies environmental hazards and restores allied AP.
 */
export function endAlliedTurnAndRunEnemyPhase(
  state: XcomSquadState,
  rng: () => number = Math.random
): XcomSquadState {
  if (state.finished) return state;
  const diffCfg = resolveGroundDifficultyConfig(state.difficulty);

  let cur: XcomSquadState = {
    ...state,
    turnSide: 'enemy',
    units: state.units.map((u) =>
      u.side === 'enemy' && u.alive ? { ...u, ap: u.maxAp, overwatching: false } : u
    ),
  };

  const enemies = cur.units.filter((u) => u.side === 'enemy' && u.alive);
  for (const enemy of enemies) {
    if (cur.finished) break;
    const liveEnemy = cur.units.find((u) => u.id === enemy.id && u.alive);
    if (!liveEnemy) continue;

    const allies = cur.units.filter((u) => u.side === 'allied' && u.alive);
    if (allies.length === 0) break;

    const target = pickEnemyPriorityTarget(cur, liveEnemy, allies, diffCfg.aiFocusWoundedWeight);

    // Evaluate current tile vs 1-AP flanking / cover / vantage repositioning
    const scoreTile = (tx: number, ty: number) => {
      const dirCoverFromTarget = getDirectionalCover(cur.tiles, target.x, target.y, tx, ty);
      const anyCover = getBestAdjacentCover(cur.tiles, tx, ty);
      const coverVal =
        dirCoverFromTarget === 'full'
          ? 4.6
          : dirCoverFromTarget === 'half'
            ? 2.6
            : anyCover === 'full'
              ? 2.2
              : anyCover === 'half'
                ? 1.1
                : 0;

      // Explicit Flanking Bonus: does firing from (tx, ty) expose ANY living ally with no cover?
      const flanksPrimary = getDirectionalCover(cur.tiles, tx, ty, target.x, target.y) === 'none';
      const flanksAny =
        flanksPrimary ||
        allies.some(
          (a) =>
            Math.abs(a.x - tx) + Math.abs(a.y - ty) <= 5 &&
            getDirectionalCover(cur.tiles, tx, ty, a.x, a.y) === 'none'
        );
      const flankVal = flanksPrimary
        ? diffCfg.aiFlankBonus
        : flanksAny
          ? diffCfg.aiFlankBonus * 0.65
          : 0;

      const tileTerrain = cur.tiles[ty]?.[tx]?.terrain ?? 'normal';
      const terrainVal =
        tileTerrain === 'vantage'
          ? diffCfg.aiVantageBonus
          : tileTerrain === 'mist'
            ? diffCfg.aiMistBonus
            : tileTerrain === 'hazard'
              ? diffCfg.aiHazardPenalty
              : 0;

      const distToTarget = Math.abs(tx - target.x) + Math.abs(ty - target.y);
      const distPenalty = distToTarget <= 1 ? -1.2 : Math.abs(distToTarget - 3) * 0.65;

      return coverVal + flankVal + terrainVal - distPenalty;
    };

    const currentTileScore = scoreTile(liveEnemy.x, liveEnemy.y);
    const curTileTerrain = cur.tiles[liveEnemy.y]?.[liveEnemy.x]?.terrain ?? 'normal';
    const reachable1Ap = getReachableTiles(cur, liveEnemy).filter((t) => t.apCost === 1);

    if (reachable1Ap.length > 0) {
      const bestTile = reachable1Ap.reduce((best, t) =>
        scoreTile(t.x, t.y) > scoreTile(best.x, best.y) ? t : best
      );
      const bestScore = scoreTile(bestTile.x, bestTile.y);
      // Move if standing in a hazard OR if a better flanking/vantage/cover tile exists
      if (curTileTerrain === 'hazard' || bestScore > currentTileScore + 0.75) {
        cur = moveSquadUnit(cur, liveEnemy.id, bestTile.x, bestTile.y, rng);
      }
    }

    if (cur.finished) break;
    const postMoveEnemy = cur.units.find((u) => u.id === enemy.id && u.alive);
    const liveAlliesPost = cur.units.filter((u) => u.side === 'allied' && u.alive);
    if (!postMoveEnemy || postMoveEnemy.ap <= 0 || liveAlliesPost.length === 0) continue;

    // 1. Check Thermal Detonator opportunity against clustered or entrenched allies
    const nadeTarget = findBestEnemyGrenadeTarget(cur, postMoveEnemy, liveAlliesPost);
    if (nadeTarget) {
      cur = throwThermalDetonator(cur, postMoveEnemy.id, nadeTarget.x, nadeTarget.y);
      continue;
    }

    // 2. Re-evaluate best post-move target (may have just flanked a fresh unit!)
    const postTarget = pickEnemyPriorityTarget(
      cur,
      postMoveEnemy,
      liveAlliesPost,
      diffCfg.aiFocusWoundedWeight
    );
    const shotTel = computeShotTelemetry(cur, postMoveEnemy, postTarget);

    // 3. Heavy / Commander / Boss tactical Suppression when facing an entrenched full-cover target
    if (
      (postMoveEnemy.role === 'heavy' || postMoveEnemy.role === 'boss') &&
      !postTarget.suppressed &&
      shotTel.targetCover === 'full' &&
      shotTel.hitChance < 48
    ) {
      cur = suppressTargetUnit(cur, postMoveEnemy.id, postTarget.id);
    } else {
      cur = fireSquadWeapon(cur, postMoveEnemy.id, postTarget.id, rng);
    }
  }

  if (cur.finished) return cur;

  // Apply end-of-round environmental hazard burn to any unit standing on a hazard tile
  let hazardCasualties = 0;
  let hazardEnemyDmg = 0;
  let hazardAllyDmg = 0;
  const hazardEvents: TacticalActionEvent[] = [];
  const postHazardUnits = cur.units.map((u) => {
    if (!u.alive) return u;
    const tile = cur.tiles[u.y]?.[u.x];
    if (tile?.terrain === 'hazard') {
      const burn = 2;
      const nextHp = Math.max(0, u.hp - burn);
      const actual = Math.min(u.hp, burn);
      if (u.side === 'enemy') hazardEnemyDmg += actual;
      else hazardAllyDmg += actual;
      if (nextHp <= 0 && u.side === 'allied') hazardCasualties += 1;
      hazardEvents.push({
        kind: 'hazard',
        actorId: u.id,
        fromX: u.x,
        fromY: u.y,
        toX: u.x,
        toY: u.y,
        hit: true,
        damage: actual,
        text: `${tile.terrainLabel ?? 'Hazard'} burned ${u.name} for ${actual} DMG${nextHp <= 0 ? ' — DOWN!' : ''}`,
      });
      return { ...u, hp: nextHp, alive: nextHp > 0 };
    }
    return u;
  });

  if (hazardEvents.length > 0) {
    cur = finalizeWinLoss({
      ...cur,
      units: postHazardUnits,
      alliedCasualties: cur.alliedCasualties + hazardCasualties,
      totalDamageDealt: cur.totalDamageDealt + hazardEnemyDmg,
      totalDamageTaken: cur.totalDamageTaken + hazardAllyDmg,
      lastNote: hazardEvents[hazardEvents.length - 1].text,
      recentEvents: [...cur.recentEvents, ...hazardEvents].slice(-8),
    });
    if (cur.finished) return cur;
  }

  const firstAliveAlly = cur.units.find((u) => u.side === 'allied' && u.alive)?.id ?? null;
  return {
    ...cur,
    actionsTakenOnTurn1: true,
    turnNumber: cur.turnNumber + 1,
    turnSide: 'allied',
    selectedUnitId: firstAliveAlly,
    units: cur.units.map((u) =>
      u.side === 'allied' && u.alive
        ? { ...u, ap: u.maxAp, suppressed: false }
        : { ...u, suppressed: false }
    ),
  };
}

export function autoResolveXcomSquad(
  state: XcomSquadState,
  rng: () => number = Math.random
): XcomSquadState {
  let cur = state;
  let guard = 0;
  while (!cur.finished && guard < 24) {
    const allies = cur.units.filter((u) => u.side === 'allied' && u.alive);
    for (const ally of allies) {
      if (cur.finished) break;
      const liveAlly = cur.units.find((u) => u.id === ally.id && u.alive);
      if (!liveAlly || liveAlly.ap <= 0) continue;
      const enemies = cur.units.filter((u) => u.side === 'enemy' && u.alive);
      if (enemies.length === 0) break;
      const target = enemies[0];
      if (liveAlly.grenades > 0 && Math.abs(liveAlly.x - target.x) <= 4) {
        cur = throwThermalDetonator(cur, liveAlly.id, target.x, target.y);
      } else {
        cur = fireSquadWeapon(cur, liveAlly.id, target.id, rng);
      }
    }
    if (!cur.finished) {
      cur = endAlliedTurnAndRunEnemyPhase(cur, rng);
    }
    guard += 1;
  }
  return cur;
}

export function scoreXcomSquadOutcome(state: XcomSquadState): number {
  const initialCount = Math.max(1, state.alliedInitialCount || 3);
  const survivalRatio = Math.max(0, (initialCount - state.alliedCasualties) / initialCount);
  if (!state.won) return Math.max(25, Math.round(45 - (1 - survivalRatio) * 20));
  return Math.min(
    100,
    Math.round(
      76 +
        survivalRatio * 18 +
        Math.min(10, state.flanksLanded * 3 + state.overwatchHits * 3 + state.coverDestroyed * 2)
    )
  );
}
