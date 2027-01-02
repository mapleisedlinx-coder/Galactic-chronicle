import type { DiplomaticPosture } from './sovereignty';
import type { DivergenceThreadId } from './divergence';

// ============================================================================
// DIPLOMATIC SUMMIT MINI-GAME & TREATY NEGOTIATION SYSTEM
// ============================================================================
export type TreatyPillar = 'trade' | 'security' | 'sovereignty' | 'humanitarian';

export type DiplomaticTacticId =
  | 'principled_persuasion'
  | 'policy_counterdraft'
  | 'strategic_concession'
  | 'backchannel_leverage'
  | 'executive_force_command';

export type SummitOutcomeGrade = 'historic_accord' | 'ratified' | 'deadlock' | 'walkout';

export interface DiplomaticVenueDef {
  id: string;
  name: string;
  planetName: string;
  eraIds: string[];
  atmosphere: string;
}

export interface TreatyBlueprintDef {
  id: string;
  title: string;
  shortLabel: string;
  pillar: TreatyPillar;
  summary: string;
  minRankTier: number;
  baseTargetConsensus: number;
  durationYears: number;
  costCredits: number;
  baseAnnualDividend: number;
  ratificationRepBonus: number;
  postureUpgrade: DiplomaticPosture;
  linkedDivergenceThreadId: DivergenceThreadId;
  recommendedClauseIds: string[];
}

export interface TreatyClauseDef {
  id: string;
  label: string;
  summary: string;
  targetDelta: number;
  goodwillDelta: number;
  annualDividendDelta: number;
  repBonusDelta: number;
  corruptionDelta: number;
  heatDelta: number;
  divergenceBonus: number;
}

export interface DiplomaticArchetypeDef {
  id: string;
  title: string;
  factionHints: string[];
  preferredTactic: DiplomaticTacticId;
  dislikedTactic: DiplomaticTacticId;
  openingLine: string;
}

export interface SummitCrisisDef {
  id: string;
  title: string;
  description: string;
  counterTactic: DiplomaticTacticId;
  goodwillPressure: number;
  consensusPressure: number;
}

export interface SummitRoundLogEntry {
  round: number;
  crisisTitle: string;
  tacticId: DiplomaticTacticId;
  tacticLabel: string;
  counteredCrisis: boolean;
  consensusDelta: number;
  goodwillDelta: number;
  leverageDelta: number;
  narration: string;
}

export interface PublicSummitSource {owner:string;route:string;year:number;eraId:string;siteId:string;jobId:string;polity:string;sourceId:string;}

export interface DiplomaticSummitSession {
  publicOffice?:PublicSummitSource;
  id: string;
  treatyId: string;
  treatyTitle: string;
  treatyShortLabel: string;
  pillar: TreatyPillar;
  targetFactionId: string;
  targetFactionName: string;
  venue: DiplomaticVenueDef;
  envoyName: string;
  envoyArchetype: DiplomaticArchetypeDef;
  selectedClauseIds: string[];
  round: number;
  maxRounds: number;
  consensus: number;
  targetConsensus: number;
  goodwill: number;
  leverage: number;
  maxLeverage: number;
  projectedAnnualDividend: number;
  projectedRepBonus: number;
  projectedCorruptionDelta: number;
  projectedHeatDelta: number;
  projectedDivergenceBonus: number;
  concessionsMade: number;
  hostCostCredits: number;
  currentCrisis: SummitCrisisDef;
  usedCrisisIds: string[];
  roundLog: SummitRoundLogEntry[];
  status: 'in_progress' | SummitOutcomeGrade;
}

export interface RatifiedTreatyRecord {
  publicSource?:PublicSummitSource;
  id: string;
  treatyId: string;
  title: string;
  shortLabel: string;
  pillar: TreatyPillar;
  targetFactionId: string;
  targetFactionName: string;
  venueName: string;
  signedYear: number;
  expiresYear: number | null;
  remainingYears: number | null;
  annualDividend: number;
  clauseLabels: string[];
  postureGranted: DiplomaticPosture;
  grade: 'historic_accord' | 'ratified';
  linkedDivergenceThreadId: DivergenceThreadId;
  inherited?: boolean;
}

export interface SummitHistoryEntry {
  id: string;
  treatyTitle: string;
  targetFactionId: string;
  targetFactionName: string;
  year: number;
  grade: SummitOutcomeGrade;
  finalConsensus: number;
  targetConsensus: number;
  annualDividend: number;
}

export interface DiplomaticSummitState {
  activeTreaties: RatifiedTreatyRecord[];
  history: SummitHistoryEntry[];
  summitsHostedCount: number;
  treatiesRatifiedCount: number;
  historicAccordsCount: number;
  summitsHostedThisYear: number;
  lastSummitYear: number | null;
}
