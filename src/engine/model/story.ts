import type { CharacterGender, StatModifiers } from './catalog';
import type { FamilyBackgroundSeed, StatCheck } from './family';
import type { CharacterOriginId } from './timeline';
import type { RivalKind, RivalStatus } from './sovereignty';
import type { SandboxRulesConfig } from './world';

export type RivalResolutionMethod = 'confront' | 'outmaneuver' | 'bribe' | 'flip';

export interface RivalRecord {
  id: string;
  name: string;
  title: string;
  species: string;
  factionId: string;
  kind: RivalKind;
  threatLevel: number;
  bountyAmount: number;
  status: RivalStatus;
  spawnYear: number;
  lastEncounterYear: number;
  reason: string;
  chapter?: 1 | 2 | 3 | 4;
  grudgeScore?: number;
  sabotageNote?: string;
  resolvedOutcome?: 'defeated' | 'truce' | 'flipped' | 'bought_off';
}

export type CrewBonusType =
  | 'all_checks'
  | 'combat_check'
  | 'intellect_check'
  | 'diplomacy_check'
  | 'health_regen'
  | 'cargo_income'
  | 'heat_reduction';

export interface CrewSpecialistDef {
  id: string;
  name: string;
  role: string;
  species: string;
  hireCost: number;
  annualUpkeep: number;
  bonusType: CrewBonusType;
  bonusValue: number;
  secondaryCargoIncome?: number;
  secondaryHeatReduction?: number;
  requiresForceSensitive?: boolean;
  minRankTier?: number;
  summary: string;
  description: string;
}

export interface OwnedCrewRecord {
  id: string;
  name: string;
  role: string;
  species: string;
  hiredYear: number;
  annualUpkeep: number;
  bonusType: CrewBonusType;
  bonusValue: number;
  secondaryCargoIncome?: number;
  secondaryHeatReduction?: number;
  summary: string;
}

export interface CrewPassiveSummary {
  allChecks: number;
  combatChecks: number;
  intellectChecks: number;
  charismaChecks: number;
  healthRegen: number;
  annualCargoIncome: number;
  annualHeatMitigation: number;
  annualUpkeep: number;
}

export interface StoryArcStageDef {
  stageNumber: number;
  title: string;
  prompt: string;
  statCheck: StatCheck;
  cautiousCost: number;
  skillRewardCredits: number;
  skillOutcomeText: string;
  cautiousOutcomeText: string;
}

export interface StoryArcDef {
  id: string;
  title: string;
  subtitle: string;
  category: 'force' | 'underworld' | 'political' | 'military' | 'exploration';
  minAge: number;
  requiresForceSensitive?: boolean;
  requiresStarship?: boolean;
  startCost: number;
  finaleCredits: number;
  finaleMerit: number;
  finaleStatBonuses: StatModifiers;
  finaleSummary: string;
  stages: StoryArcStageDef[];
}

export interface ActiveStoryArcState {
  arcId: string;
  currentStageIndex: number;
  startedYear: number;
  lastProgressedYear: number;
  progressNote: string;
}

export interface HallOfFameEntry {
  replayOnly?: true;
  difficulty?: import("../difficulty").LifeDifficulty;
  id: string;
  name: string;
  gender?: CharacterGender;
  speciesName: string;
  eraId: string;
  eraName: string;
  dynastyName: string;
  parentEntryId?: string | null;
  parentName?: string | null;
  generation?: number;
  archetypeName?: string;
  heirloomUsedId?: string | null;
  highestJobTitle: string;
  highestRankTier: number;
  factionName: string;
  ageReached: number;
  finalYear: number;
  peakCredits: number;
  legacyScore: number;
  ribbonsCount: number;
  completedArcsCount: number;
  divergenceCount: number;
  outcome: 'fallen' | 'retired' | 'ascended';
  recordedAt: string;
}

export interface LegacyHeirloomDef {
  id: string;
  name: string;
  tagline: string;
  summary: string;
  unlockRequirementLabel: string;
  startingCreditsBonus: number;
  startingRepBonus: number;
  startingMeritBonus: number;
  statBonuses: StatModifiers;
}

export interface CreateCharacterOptions {
  replay?: import("../replay/model").ReplayLaunch;
  livingGalaxy?: boolean;
  name: string;
  gender?: CharacterGender;
  eraId: string;
  speciesId?: string;
  homeworld?: string;
  factionId?: string;
  forceSensitive?: boolean;
  startingAge?: number;
  startingYear?: number;
  originId?: CharacterOriginId;
  heirloomId?: string;
  familySeed?: FamilyBackgroundSeed;
  sandboxRules?: SandboxRulesConfig;
  scenarioId?: string;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

export interface MinigameLaunchToken { owner:string; year:number; jobId?:string|null; nonce?:number }

export interface MinigameOutcomePayload {
  launch?: MinigameLaunchToken;
  mode: 'fun' | 'job' | 'crime' | 'escape';
  id: string;
  title: string;
  won: boolean;
  score: number;
}

export type TrainableStatKey = 'intellect' | 'combat' | 'charisma' | 'forceLevel';

export interface StatGrowthProfile {
  archetypeId: string;
  archetypeName: string;
  archetypeSummary: string;
  upbringingTrait: string;
  growthMultipliers: Record<TrainableStatKey, number>;
  caps: Record<TrainableStatKey, number>;
  factors: string[];
}
