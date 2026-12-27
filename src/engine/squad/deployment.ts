import type { RngFn } from '../enginePrimitives';
import type { ResolvedEraCombatLore } from '../eraLoreProfile';
import { getGroundCombatMapById, selectAutoGroundCombatMap, type GroundTerrainKind } from '../combatMaps';
import { clampRankTier, resolveGroundDifficultyConfig, resolveGroundEchelon } from '../combatEchelons';
import { GRID_W, GRID_H } from './model';
import type { CoverLevel, TacticalTile, SquadUnit, VeteranDeploymentSpec, XcomSquadState } from './model';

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
    rng?: RngFn;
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
