import type { JobData } from './catalog';
import type { CharacterState } from './character';
import type { NpcMemoryKind } from './progression';
import type { EligibilityResult } from './story';
import type { SenateLawApplicabilityScope, SenateLawPolicyEffects } from './sandbox';

export interface CareerHistoryEntry {
  /** Explicit optional replay appointment, not organic rank evidence. */
  source?: 'sovereign-scenario';
  promoted?: boolean;
  jobId: string;
  title: string;
  factionId: string;
  rankTier: number;
  startYear: number;
  endYear: number | null;
  yearsServed: number;
}

export interface RetirementState {
  retiredYear: number;
  retiredAge: number;
  formerJobTitle: string;
  formerFactionId: string;
  formerRankTier: number;
  totalYearsServed: number;
  annualPension: number;
}

export interface RetirementEligibilityResult extends EligibilityResult {
  totalYearsServed: number;
  estimatedAnnualPension: number;
  estimatedBonus: number;
  formerJobTitle: string | null;
}

export interface RetireActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
  annualPension: number;
  retirementBonus: number;
}

export interface ChronicleEntry {
  id: string;
  year: number;
  age: number;
  type: 'milestone' | 'career' | 'event' | 'life' | 'faction' | 'warning' | 'death';
  title: string;
  body: string;
}

export type HoloNetNewsCategory =
  | 'conflict'
  | 'politics'
  | 'economy'
  | 'underworld'
  | 'culture';

export interface HoloNetNewsItem {
  id: string;
  /** Galactic year in which the event occurred (strictly a previous turn: year < state.currentYear) */
  year: number;
  eraId: string;
  category: HoloNetNewsCategory;
  bureau: string;
  planetId: string;
  planetName: string;
  headline: string;
  summary: string;
  relatedLoreId?: string | null;
}

export type PoliticalActionId =
  | 'campaign_lobby'
  | 'accept_bribe'
  | 'draft_legislation'
  | 'vote_no_confidence';

export interface PoliticalMenuSummary {
  isPoliticalRole: boolean;
  currentJob: JobData | null;
  apexJob: JobData | null;
  isAtApex: boolean;
  canCallVoteOfNoConfidence: boolean;
  voteUnlockReason: string | null;
  campaignCost: number;
  bribePayout: number;
  legislationThreshold: number;
  voteSuccessChance: number;
  corruptionRisk: number;
  promotionBoost: number;
}

export interface PoliticalActionResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'fail' | 'blocked';
  message: string;
  billId?: string;
}

export interface LegislativeBillDef {
  id: string;
  title: string;
  category: string;
  summary: string;
  thresholdOffset: number;
  repGainBase: number;
  promotionBoostDelta: number;
  corruptionDelta: number;
  creditRewardBase: number;
  creditPerRankTier: number;
  intellectGain: number;
  charismaGain: number;
  combatGain: number;
  moraleGain: number;
  heatDelta: number;
  campaignPollBonus: number;
  campaignScandalDelta: number;
  incumbentApprovalBonus: number;
  passTitle: string;
  passBody: string;
  failTitle: string;
  failBody: string;
  ongoingLaw?: {
    lawKey: string;
    title: string;
    durationYears: number;
    scope: SenateLawApplicabilityScope;
    appliesToLabel: string;
    effectSummary: string;
    effects: SenateLawPolicyEffects;
  };
}

export interface RallyCelebrationPayload {
  burstId: number;
  pollGain: number;
  actionLabel: string;
  factionColor: string;
  applausePhrases: string[];
}

export interface LastingScarRecord {
  id: string;
  sourceInjuryName: string;
  acquiredYear: number;
  healedYear: number;
  locationLabel: string;
  gritBonus: number;
}

export interface PendingCourtMartialNotice {
  id: string;
  charge: string;
  issuedYear: number;
  currentJobId: string;
  currentJobTitle: string;
  proposedDemotionJobId: string | null;
  proposedDemotionTitle: string;
  penaltyCredits: number;
  appealUsed: boolean;
}

export interface PendingAssetBuyback {
  id: string;
  owner?: string;
  assetType: 'asset' | 'starship';
  assetId: string;
  assetName: string;
  lenderName: string;
  buybackPrice: number;
  seizedYear: number;
  deadlineYear: number;
}

export interface OuterRimAliasRecord {
  aliasName: string;
  adoptedYear: number;
  planetId: string;
  planetName: string;
  active: boolean;
  heatCleared: number;
}

export type MarriagePactId = 'independent' | 'merchant_guild' | 'core_noble' | 'mandalorian_clan';

export interface ActiveMarriagePact {
  pactId: MarriagePactId;
  houseLabel: string;
  spouseId: string;
  spouseName: string;
  signedYear: number;
  obligations: string;
  estateRights: string;
  inheritedFeud: string;
  votesBonus: number;
}

export interface ForceChildDecisionRecord {
  childId: string;
  childName: string;
  eraId: string;
  decidedYear: number;
  choiceId: string;
  choiceLabel: string;
  childPreferenceId: string;
  childPreferenceLabel: string;
  honoredPreference: boolean;
}

export type SenateCoalitionMeasureId =
  | 'emergency_conscription'
  | 'tariff_freeze'
  | 'ceasefire_indemnity'
  | 'temporary_martial_law';

export interface ActiveSenateCoalitionMeasure {
  measureId: SenateCoalitionMeasureId;
  title: string;
  enactedYear: number;
  expiresYear: number;
  votePct: number;
  confidenceRiskPct: number;
  confidenceVoteTriggered: boolean;
  effects: {
    militaryReadinessBonus: number;
    tariffModifierPct: number;
    crisisEscalationRelief: number;
    heatSuppression: number;
    moraleDelta: number;
  };
}

export interface ExpansionPackProgressState {
  completedCounts: Record<string, number>;
  activeChains: Record<string, number>;
  contestedRouteTags: string[];
  unlockedLegacyBadges: Array<{
    id: string;
    title: string;
    startingRuleSummary: string;
    seed: string;
    winningYear: number;
  }>;
}

export type EraPrologueCareerLens =
  | 'jedi_force'
  | 'senator_diplomat'
  | 'military_officer'
  | 'courier_spacer'
  | 'underworld_intel'
  | 'civilian';

export interface EraPrologueDecisionRecord {
  prologueId: string;
  title: string;
  resolvedYear: number;
  carryoverYear: number;
  carryoverApplied: boolean;
  careerLens: EraPrologueCareerLens;
  choiceId: string;
  choiceLabel: string;
  carryoverHeadline: string;
  carryoverBody: string;
  carryoverCredits: number;
  carryoverRep: number;
  carryoverMorale: number;
  carryoverMerit: number;
  carryoverHeat: number;
  npcMemory?: {
    npcId: string;
    npcName: string;
    role: string;
    kind: NpcMemoryKind;
    summary: string;
  };
}

export type TodayGoalId =
  | 'earn_promotion'
  | 'build_reserve'
  | 'own_starship'
  | 'hone_skills'
  | 'family_legacy'
  | 'galactic_influence';

export interface AnnualApLedger {
  freeCheckInUsed: boolean;
  freeMealUsed: boolean;
  freeTravelUsed: boolean;
  /** Number of overtime crunch AP used this year (0..2). */
  overtimeUsed: number;
  /** True while the next AP-consuming action carries the Overtime #2 (-25% gain) strain penalty. */
  overtimeActiveAction: boolean;
  /** Total non-overtime bonus AP granted this year across favors, letters, and events (0..2). */
  bonusApGranted: number;
  /** Repeat-action counts keyed by action family for diminishing returns; resets on ageUp. */
  actionUsage: Record<string, number>;
}
