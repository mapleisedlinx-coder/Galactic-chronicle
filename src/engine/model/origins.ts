import type { MinigameScenario } from '../minigameScenarios';
import type { StatModifiers } from './catalog';
import type { FamilyStructureType, ParentCareerTier } from './family';
import type { CharacterOriginId, MinigameType, OriginCategoryId } from './timeline';

export interface OriginParentOccupationTemplate {
  title: string;
  tier: ParentCareerTier;
  bioClause: string;
}

export interface OriginTraitDef {
  id: CharacterOriginId;
  name: string;
  category: OriginCategoryId;
  tagline: string;
  startingCreditsBonus: number;
  forceAffinityBonus: number;
  statBonuses: StatModifiers;
  summary: string;
  startingRepDeltas: Partial<Record<string, number>>;
  startingTraits?: string[];
  defaultEraFlavor: string;
  eraFlavor: Partial<Record<string, string>>;
  familyStructureWeights: Array<{ structure: FamilyStructureType; weight: number }>;
  parentOccupations: OriginParentOccupationTemplate[];
}

export interface MinigameStatsRecord {
  played: number;
  won: number;
  masteries: number;
  bestScoreByType: Partial<Record<MinigameType, number>>;
}

export interface AnnualReceiptLine {
  sourceId: string;
  reason: string;
  amount: number;
  owner: 'household';
  year: number;
}
export interface AnnualHouseholdReceipt {
  year: number;
  ownerId: string;
  openingCredits: number;
  closingCredits: number;
  lines: AnnualReceiptLine[];
  revised: boolean;
}
export interface AnnualEconomyBreakdown {
  receipt: AnnualHouseholdReceipt;
  freight: number;
  fleetCost: number;
  policyAdjustment: number;
  district:number;
  insurance:number;
  salary: number;
  pension: number;
  milestoneStipend: number;
  decreeRevenue?: number;
  decreeUpkeep?: number;
  assetIncome: number;
  starshipIncome: number;
  endgameIncome: number;
  crewIncome?: number;
  strongholdIncome?: number;
  livingCost: number;
  assetUpkeep: number;
  sectorTax?: number;
  debtInterest?: number;
  net: number;
}

export interface TurnAdvisorHint {
  tone: 'amber' | 'blue' | 'green' | 'red';
  title: string;
  detail: string;
  targetTab?: 'chronicle' | 'career' | 'activities' | 'factions' | 'life';
  targetAction?: string;
}

export interface FunMinigameDef {
  id: string;
  type: MinigameType;
  name: string;
  minAge: number;
  cost: number;
  requiresForceSensitive: boolean;
  description: string;
  rewardCredits: number;
  rewardStats: StatModifiers;
  failStats: StatModifiers;
}

export interface JobMinigameTemplate {
  suffix: string;
  type: MinigameType;
  titleTemplate: string;
  subtitle: string;
  primaryStat: 'combat' | 'intellect' | 'charisma' | 'forceLevel';
}

export interface JobMinigameDef {
  id: string;
  jobId: string;
  type: MinigameType;
  scenario?: MinigameScenario;
  title: string;
  subtitle: string;
  primaryStat: 'combat' | 'intellect' | 'charisma' | 'forceLevel';
  bonusCredits: number;
}

export interface MinigameCatalogData {
  funMinigames: FunMinigameDef[];
  jobArchetypes: Record<string, JobMinigameTemplate[]>;
}

export type CrimeTier = 'petty' | 'mid' | 'major' | 'legendary';

export interface CrimeSidegig {
  id: string;
  name: string;
  tier?: CrimeTier;
  notorietyGain?: number;
  minAge: number;
  stat: 'combat' | 'intellect' | 'charisma';
  threshold: number;
  payoutMin: number;
  payoutMax: number;
  arrestChanceOnFail: number;
  sentenceYears: number;
  deathChanceOnFail: number;
  minigameType: MinigameType;
  description: string;
}

export interface PrisonFacility {
  facilityName: string;
  rulingFactionId: string;
  securityLevel: number;
  flavorText: string;
}
