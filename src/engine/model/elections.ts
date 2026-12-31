import type { LegislativeBillDef } from './career';

// ============================================================================
// RUN FOR OFFICE — MULTI-TIER GALACTIC ELECTIONS & APPOINTMENT CAMPAIGNS
// ============================================================================
export type ElectionRegimeMode =
  | 'democratic_election'
  | 'authoritarian_lobbying'
  | 'syndicate_patronage'
  | 'council_convocation';

export type ElectionTierId =
  | 'municipal'
  | 'planetary'
  | 'sector'
  | 'senatorial'
  | 'cabinet'
  | 'supreme';

export type ElectionCampaignActionId =
  | 'rally'
  | 'debate'
  | 'fundraise'
  | 'attack_rival'
  | 'canvass';

export interface ElectionRegimeModeDef {
  id: ElectionRegimeMode;
  label: string;
  processNoun: string;
  seatHolderNoun: string;
  decisionDayLabel: string;
  rallyLabel: string;
  debateLabel: string;
  fundraiseLabel: string;
  smearLabel: string;
  canvassLabel: string;
  victoryVerb: string;
  factions: string[];
  description: string;
  rallyApplausePhrases?: string[];
}

export interface ElectionPrestigeBypassRule {
  minFactionRep: number;
  minCareerTier: number;
  minFame: number;
}

export interface ElectionTierDef {
  id: ElectionTierId;
  tierNumber: 1 | 2 | 3 | 4 | 5 | 6;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';
  name: string;
  scopeLabel: string;
  minAge: number;
  termYears: number;
  campaignYears: number;
  filingDeposit: number;
  maxHeat: number;
  annualStipend: number;
  unlockedPoliticalRankTier: number;
  requiresPriorTier: number | null;
  prestigeBypass: ElectionPrestigeBypassRule | null;
  rivalBaseStrength: number;
  defaultTitles: Record<ElectionRegimeMode, string>;
  factionTitleOverrides: Record<string, string>;
  eraTitleOverrides: Record<string, Partial<Record<ElectionRegimeMode, string>>>;
  summary: string;
}

export interface ElectionPlankDef {
  id: string;
  name: string;
  summary: string;
  regimes: ElectionRegimeMode[];
  pollBonusDemocratic: number;
  pollBonusAuthoritarian: number;
  pollBonusSyndicate: number;
  pollBonusCouncil: number;
  statFocus: 'intellect' | 'combat' | 'charisma';
}

export interface ElectionActionDef {
  id: ElectionCampaignActionId;
  apCost: number;
  costMultiplierDeposit: number;
  minCost: number;
  basePollGain?: number;
  failPollLoss?: number;
  rivalDelta?: number;
  baseWarChestGain?: number;
  moraleGain?: number;
  scandalRisk: number;
}

export interface ElectionRivalArchetypeDef {
  name: string;
  species: string;
  archetype: string;
  vulnerability: string;
}

export interface ElectionCatalogData {
  regimeModes: Record<ElectionRegimeMode, ElectionRegimeModeDef>;
  tiers: ElectionTierDef[];
  planks: ElectionPlankDef[];
  actions: ElectionActionDef[];
  rivalNames: ElectionRivalArchetypeDef[];
  legislativeBills?: LegislativeBillDef[];
}

export interface ElectionRivalProfile {
  name: string;
  species: string;
  archetype: string;
  vulnerability: string;
  baseStrength: number;
}

export interface ActiveElectionCampaign {
  id: string;
  owner?:string; route?:string;
  tierId: ElectionTierId;
  tierNumber: number;
  tierRoman: string;
  officeTitle: string;
  factionId: string;
  eraId: string;
  regimeMode: ElectionRegimeMode;
  planetId: string;
  planetName: string;
  startedYear: number;
  electionYear: number;
  termYears: number;
  filingDeposit: number;
  annualStipend: number;
  unlockedPoliticalRankTier: number;
  selectedPlankIds: string[];
  playerPollPct: number;
  rivalPollPct: number;
  warChestCredits: number;
  scandalExposure: number;
  debatesWon: number;
  actionsTakenThisYear: ElectionCampaignActionId[];
  totalActionsTaken: number;
  rival: ElectionRivalProfile;
}

export interface HeldPoliticalOffice {
  owner?:string; route?:string; sourceCampaignId?:string;
  tierId: ElectionTierId;
  tierNumber: number;
  tierRoman: string;
  officeTitle: string;
  factionId: string;
  eraId: string;
  regimeMode: ElectionRegimeMode;
  planetId: string;
  planetName: string;
  electedYear: number;
  termYears: number;
  termYearsLeft: number;
  annualStipend: number;
  equivalentSalary?: number;
  unlockedPoliticalRankTier?: number;
  approvalRating: number;
  inductedAsJob: boolean;
  linkedJobId: string | null;
  termsServed: number;
}

export interface ElectionOutcomeBreakdown {
  basePolling: number;
  platformFit: number;
  debateMomentum: number;
  standingBonus: number;
  scandalPenalty: number;
  incumbencyBonus: number;
  finalPlayerSharePct: number;
  finalRivalSharePct: number;
  undecidedSplitPct: number;
}

export interface PendingElectionResolution {
  campaignId: string;
  tierId: ElectionTierId;
  tierNumber: number;
  tierRoman: string;
  officeTitle: string;
  factionId: string;
  regimeMode: ElectionRegimeMode;
  decisionDayLabel: string;
  victoryVerb: string;
  year: number;
  won: boolean;
  marginPct: number;
  rivalName: string;
  rivalArchetype: string;
  breakdown: ElectionOutcomeBreakdown;
  inductedJobTitle: string | null;
  resignedPriorJobTitle?: string | null;
  equivalentSalary?: number;
  grantedAdditiveMandate: boolean;
  annualStipend: number;
  termYears: number;
  headline: string;
  summary: string;
}

export interface ElectionHistoryEntry {
  id: string;
  owner?:string;route?:string;eraId?:string;planetId?:string;controllerId?:string;
  year: number;
  tierId: ElectionTierId;
  tierNumber: number;
  officeTitle: string;
  factionId: string;
  regimeMode: ElectionRegimeMode;
  won: boolean;
  playerSharePct: number;
  rivalSharePct: number;
  rivalName: string;
  inductedJobTitle: string | null;
}

export interface CivicAuthorityTransition {owner:string;route:string;eraId:string;year:number;planetId:string;factionId:string;controllerId:string;sourceId:string;kind:'office-ended'|'campaign-ended';reason:string;}

export interface ElectionState {
  activeCampaign: ActiveElectionCampaign | null;
  heldOffice: HeldPoliticalOffice | null;
  pendingResolution: PendingElectionResolution | null;
  history: ElectionHistoryEntry[];
  authorityTransitions?:CivicAuthorityTransition[];
}

export interface ElectionTierEligibilityView {
  tier: ElectionTierDef;
  localizedTitle: string;
  estimatedSalary: number;
  effectiveMaxHeat: number;
  eligible: boolean;
  reasons: string[];
  lockReason: string | null;
  isCurrentOffice: boolean;
  isTargetCampaign: boolean;
  dualGateMode: 'open_adult' | 'prior_office' | 'prestige_bypass' | 'locked_gate';
  dualGateSummary: string;
}

export interface ElectionOverview {
  regime: ElectionRegimeModeDef;
  state: ElectionState;
  tiers: ElectionTierEligibilityView[];
  availablePlanks: ElectionPlankDef[];
  highestHeldTierNumber: number;
  effectiveAnnualMandateStipend: number;
  canVoteNow: boolean;
  isFinalTermYear: boolean;
}
