import rawCombatEchelons from '../data/combat_echelons.json';

export type CombatDifficultyKey = 'standard' | 'veteran' | 'elite';
export type GroundUnitRole = 'commander' | 'heavy' | 'recon';
export type SpaceClassKey = 'capital' | 'frigate' | 'corvette' | 'bomber' | 'fighter';
export type SpaceTaskForceGroupId = 'all' | 'capitals' | 'escorts' | 'strike';

export interface GroundEchelonDef {
  id: string;
  minTier: number;
  maxTier: number;
  label: string;
  formationName: string;
  alliedUnitCount: number;
  enemyBaseCount: number;
  clusterSize: number;
  enemyClusterSize: number;
  troopsPerUnit: number;
  bonusAirStrikes: number;
  alliedRoles: GroundUnitRole[];
  enemyRoles: GroundUnitRole[];
}

export interface GroundDifficultyConfig {
  enemyHpMult: number;
  enemyAimBonus: number;
  enemyDmgBonus: number;
  enemyGrenadeCount: number;
  bactaHealAmount: number;
  alliedMedkitReduction: number;
  aiFlankBonus: number;
  aiVantageBonus: number;
  aiMistBonus: number;
  aiHazardPenalty: number;
  aiFocusWoundedWeight: number;
}

export interface SpaceEchelonDef {
  id: string;
  minTier: number;
  maxTier: number;
  labelTemplate: string;
  alliedClasses: SpaceClassKey[];
  enemyClassesStandard: SpaceClassKey[];
  enemyClassesVeteran: SpaceClassKey[];
  enemyClassesElite: SpaceClassKey[];
  hasCapitalFlagship: boolean;
  hasDreadnought: boolean;
  canCallCapitalReinforcement: boolean;
  popCap: number;
  maxCommandPoints: number;
  startingCommandPoints: number;
}

export interface SpaceDifficultyConfig {
  enemyStatScale: number;
  enemyHangarInterval: number;
  enemyHangarMaxSmall: number;
  enemyReinforceCount: number;
  enemyBroadsideCooldown: number;
  alliedShieldRegenScale: number;
  shieldOverchargeRestorePct: number;
  shieldOverchargeBaseCooldown: number;
}

interface CombatEchelonsCatalog {
  groundEchelons: GroundEchelonDef[];
  groundDifficulty: Record<CombatDifficultyKey, GroundDifficultyConfig>;
  spaceEchelons: SpaceEchelonDef[];
  spaceDifficulty: Record<CombatDifficultyKey, SpaceDifficultyConfig>;
}

const CATALOG = rawCombatEchelons as unknown as CombatEchelonsCatalog;

export const GROUND_ECHELONS: GroundEchelonDef[] = CATALOG.groundEchelons;
export const SPACE_ECHELONS: SpaceEchelonDef[] = CATALOG.spaceEchelons;

export function clampRankTier(rawTier?: number, fallback = 2): number {
  return Math.max(1, Math.min(20, Math.round(rawTier ?? fallback)));
}

export function resolveGroundEchelon(rawTier?: number): GroundEchelonDef {
  const tier = clampRankTier(rawTier, 2);
  return (
    GROUND_ECHELONS.find((e) => tier >= e.minTier && tier <= e.maxTier) ??
    GROUND_ECHELONS[GROUND_ECHELONS.length - 1]
  );
}

export function resolveGroundDifficultyConfig(
  difficulty: CombatDifficultyKey = 'standard'
): GroundDifficultyConfig {
  return CATALOG.groundDifficulty[difficulty] ?? CATALOG.groundDifficulty.standard;
}

export function resolveSpaceEchelon(rawTier?: number): SpaceEchelonDef {
  const tier = clampRankTier(rawTier, 9);
  return (
    SPACE_ECHELONS.find((e) => tier >= e.minTier && tier <= e.maxTier) ??
    SPACE_ECHELONS[SPACE_ECHELONS.length - 1]
  );
}

export function resolveSpaceDifficultyConfig(
  difficulty: CombatDifficultyKey = 'standard'
): SpaceDifficultyConfig {
  return CATALOG.spaceDifficulty[difficulty] ?? CATALOG.spaceDifficulty.standard;
}

export function matchesSpaceTaskForceGroup(
  unitClass: SpaceClassKey,
  group: SpaceTaskForceGroupId
): boolean {
  if (group === 'all') return true;
  if (group === 'capitals') return unitClass === 'capital';
  if (group === 'escorts') return unitClass === 'frigate' || unitClass === 'corvette';
  return unitClass === 'fighter' || unitClass === 'bomber';
}
