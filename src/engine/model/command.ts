import type { JobData } from './catalog';
import type { CareerAuthorityTrack } from './sovereignty';
import type { SubordinateDelegationTask } from './fleetAndGuilds';

export type SubordinateDirectOrderId =
  | 'delegate_field_op'
  | 'inspect_and_drill'
  | 'commend_bonus'
  | 'dismiss_subordinate';

export interface SubordinateRecord {
  id: string;
  name: string;
  species: string;
  title: string;
  track: CareerAuthorityTrack;
  skill: number; // 35..100
  loyalty: number; // 35..100
  standingTask: SubordinateDelegationTask;
  recruitedYear: number;
  lastOrderYear?: number;
}

export type CommandPolicyId =
  | 'martial_law_garrison'
  | 'free_trade_tariffs'
  | 'conscription_mobilization'
  | 'force_inquisition_edict'
  | 'shadow_syndicate_compact'
  | 'research_fleet_subsidy';

export interface CommandPolicyDef {
  id: CommandPolicyId;
  title: string;
  categoryLabel: string;
  minRankTier: number;
  enactCostCredits: number;
  annualCreditsDelta: number;
  annualMeritDelta: number;
  annualHegemonyDelta: number;
  annualStabilityDelta: number;
  annualHeatDelta: number;
  annualRepDelta: number;
  description: string;
}

export type ConflictInstigationVectorId =
  | 'provoke_border_siege'
  | 'orbital_trade_blockade'
  | 'false_flag_incident'
  | 'syndicate_turf_war';

export interface ConflictInstigationDef {
  id: ConflictInstigationVectorId;
  title: string;
  subtitle: string;
  minRankTier: number;
  costCredits: number;
  primaryStat: 'combat' | 'intellect' | 'charisma';
  hegemonyGain: number;
  meritGain: number;
  rewardCredits: number;
  heatDelta: number;
}

export interface CommandHierarchyState {
  subordinates: SubordinateRecord[];
  activePolicyIds: CommandPolicyId[];
  conflictsInstigated: number;
  delegatedOpsCompleted: number;
  lastConflictYear?: number;
}

export interface TransitionContinuationResolution {
  eligible: boolean;
  job: JobData | null;
  minAge: number;
  reason: string | null;
  matchedFromCareer: boolean;
  previousJobTitle: string | null;
  previousRankTier: number | null;
  previousTrack: CareerAuthorityTrack | null;
  preservedTenureYears: number;
  preservedPromotionMerit: number;
}

export type CareerPathMilestoneTier = 1 | 3 | 6 | 10 | 13 | 14 | 15 | 18 | 20;

export type CareerPathShortcutType =
  | 'open_jobs'
  | 'promote_next'
  | 'preserve_faction'
  | 'claim_throne'
  | 'open_sovereignty'
  | 'open_leadership'
  | 'open_supremacy'
  | 'none';

export interface CareerPathRequirement {
  id: string;
  label: string;
  met: boolean;
  detail?: string;
}

export interface CareerPathMilestone {
  tier: CareerPathMilestoneTier;
  tierRoman: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  status: 'reached' | 'current_goal' | 'locked';
  unlockSummary: string;
  requirements: CareerPathRequirement[];
  ladderPreview: Array<{ jobId: string; title: string; rankTier: number }>;
  shortcutType: CareerPathShortcutType;
  shortcutLabel: string | null;
  shortcutTargetJobId?: string;
  shortcutDisabledReason?: string | null;
}

export interface CareerPathSummary {
  currentTier: number;
  currentTierRoman: string;
  currentJobTitle: string;
  factionName: string;
  highestRankTier: number;
  maxTier: 20;
  progressPct: number;
  isFactionPreserved: boolean;
  isSovereign: boolean;
  nextMilestoneTier: CareerPathMilestoneTier | null;
  activeAlternateEraName: string | null;
  milestones: CareerPathMilestone[];
}

export interface EraHorizonForecast {
  currentEraId: string;
  currentEraName: string;
  nextEraId: string | null;
  nextEraName: string | null;
  transitionId: string | null;
  transitionTitle: string;
  triggerYear: number;
  yearsRemaining: number;
  withinWarningWindow: boolean;
  isDivergentTimeline: boolean;
  currentFactionId: string;
  currentFactionName: string;
  projectedFactionId: string;
  projectedFactionName: string;
  factionTransitionSummary: string;
  canPreserveFaction: boolean;
  canClaimSupremeThrone: boolean;
  rankTier: number;
  survivalReadinessLabel: string;
  throneReadinessLabel: string;
  recommendedStep: string;
}

export type PromotionGapShortcut =
  | 'duty_op'
  | 'travel_planet'
  | 'age_up'
  | 'train_stat'
  | 'force_train'
  | 'none';

export interface PromotionGapEntry {
  kind: 'tenure' | 'merit' | 'rep' | 'stat' | 'force' | 'planet' | 'age';
  label: string;
  currentText: string;
  requiredText: string;
  missingAmount: number;
  shortcut: PromotionGapShortcut;
  shortcutLabel: string;
  planetId?: string;
  planetName?: string;
}

export interface PromotionGapAnalysis {
  targetJobId: string;
  targetJobTitle: string;
  ready: boolean;
  gaps: PromotionGapEntry[];
  summaryText: string;
  trackId?: import('./catalog').PromotionTrackId;
  trackLabel?: string;
  checklist?: import('./catalog').PromotionChecklistItem[];
}

export interface RegimeStabilitySummary {
  controlledPlanetsCount: number;
  totalPlanetsCount: number;
  hegemonyPct: number;
  isPreservedRegime: boolean;
  isSupremeSovereign: boolean;
  canFortifySector: boolean;
  fortifyCost: number;
  fortifySignature?:string;
  fortifyLockReason?:string;
  siteId?:string;
  activePoliciesCount: number;
  rankTier: number;
}

export type PlanetDistrictType = 'civic_hub' | 'spaceport_market' | 'nexus_frontier';

export interface PlanetDistrictExpedition {
  id: string;
  planetId: string;
  planetName: string;
  districtType: PlanetDistrictType;
  title: string;
  subtitle: string;
  loreTag: string;
  actionCost: number;
  creditCost: number;
  recommendedStat: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
  rewardSummary: string;
}

export type HeirMentorshipFocus = 'combat' | 'diplomacy' | 'force';

export interface EventChoiceOutcomePreview {
  statCheck: {
    label: string;
    current: number;
    threshold: number;
    passed: boolean;
    oddsPct: number;
  } | null;
  creditsDelta: number | null;
  statDeltas: string[];
  factionRepDeltas: Array<{ factionName: string; delta: number }>;
  forceAlignmentLabel: string | null;
  fatalityRiskPct: number;
  specialFlags: string[];
  loreBonusLabel?: string | null;
  impactScopeLabel?: string | null;
}

export type EraForcePressure =
  | 'sanctuary'
  | 'neutral'
  | 'watched'
  | 'hunted'
  | 'dark_ascendant';

export interface EraClimateProfile {
  eraId: string;
  activeConditionTitle: string;
  shortStatusLine: string;
  activeConditionSummary: string;
  livingCostMultiplier: number;
  travelFareMultiplier: number;
  policingHeatMultiplier: number;
  checkpointInspectionChance: number;
  warDraftChance: number;
  forcePressure: EraForcePressure;
  dailyLifeEffects: string[];
}

export interface LoreMasteryState {
  studiedLoreIds: string[];
  livedHistoricalEventIds: string[];
}
