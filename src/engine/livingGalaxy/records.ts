export type LivingGalaxyRoleLens = 'military' | 'merchant' | 'civilian';

export type WorldConditionKind =
  | 'stable'
  | 'blockade'
  | 'shortage'
  | 'famine'
  | 'rebellion'
  | 'migration'
  | 'boom'
  | 'government_shift';

export type LivingGalaxyStage =
  | 'youth_bond'
  | 'blockade_crisis'
  | 'tribunal_aftermath'
  | 'witness_return'
  | 'rebellion_ask'
  | 'classified_orders'
  | 'heir_reckoning';

export type LivingGalaxyNpcRole =
  | 'childhood_friend'
  | 'civilian_witness'
  | 'commanding_officer'
  | 'local_broker';

export interface AutonomousNpcHistoryEntry {
  year: number;
  age: number;
  summary: string;
  causedBy?: string;
}

export interface AutonomousNpc {
  id: string;
  name: string;
  role: LivingGalaxyNpcRole;
  roleLabel: string;
  homePlanetId: string;
  currentPlanetId: string;
  currentPlanetName: string;
  factionId: string;
  factionName: string;
  career: string;
  rankTier: number;
  ambition: string;
  fear: string;
  personality: string;
  loyalty: number; // -100..100 toward their faction/institution
  trust: number; // -100..100 toward the player
  income: number;
  savings: number;
  familyStatus: string;
  secret: string;
  rivalName: string;
  alive: boolean;
  age: number;
  deathYear: number | null;
  deathCause: string | null;
  lastAutonomousAction: string;
  history: AutonomousNpcHistoryEntry[];
}

export interface WorldConditionRecord {
  planetId: string;
  eraId?:string;
  planetName: string;
  kind: WorldConditionKind;
  label: string;
  severity: 'low' | 'moderate' | 'high';
  startedYear: number;
  expiresYear: number;
  priceMultiplier: number; // e.g. 1.24 => +24% living cost
  salaryMultiplier: number; // e.g. 0.90 => -10% civilian pay
  travelRisk: number; // 0..100
  rulingFactionId: string;
  rulingFactionName: string;
  headline: string;
  summary: string;
  causedBy: string;
}

export interface TraceableDecisionRecord {
  id: string;
  stage: LivingGalaxyStage;
  year: number;
  age: number;
  planetId: string;
  planetName: string;
  roleLens: LivingGalaxyRoleLens;
  title: string;
  choiceId: string;
  choiceLabel: string;
  outcome: 'success' | 'mixed' | 'failed' | 'refused' | 'complied';
  summary: string;
  whyItMatters: string;
  peopleInvolved: string[];
  witnessIds: string[];
  immediateDeltaSummary: string;
}

export interface LivingGalaxyChoiceOption {
  id: string;
  label: string;
  summary: string;
  riskPreview: {
    civilians: string;
    supplies: string;
    trust: string;
    rank: string;
  };
  disabled?: boolean;
  disabledReason?: string;
}

export interface LivingGalaxyActiveBeat {
  id: string;
  stage: LivingGalaxyStage;
  year: number;
  planetId: string;
  planetName: string;
  roleLens: LivingGalaxyRoleLens;
  title: string;
  eyebrow: string;
  briefing: string;
  whyTriggered: string;
  featuredNpcIds: string[];
  choices: LivingGalaxyChoiceOption[];
}

export interface FuneralWitnessAccount {
  speakerId: string;
  speakerName: string;
  speakerRole: string;
  aliveAtFuneral: boolean;
  perspective: string;
  quote: string;
}

export interface InheritedClassifiedRecord {
  parentName: string;
  parentEraId: string;
  decisionYear: number;
  planetName: string;
  choiceLabel: string;
  outcome: TraceableDecisionRecord['outcome'];
  classifiedSummary: string;
  sealedStatus: 'unsealed' | 'sealed' | 'burned';
  funeralAccounts: FuneralWitnessAccount[];
}

export interface LivingGalaxyFeedback {
  year: number;
  title: string;
  summary: string;
  whoChangedMind: string;
  whatNext: string;
}

export interface LivingGalaxy5State {
  version: 5;
  contestedPlanetId: string;
  contestedPlanetName: string;
  opposingFactionId: string;
  opposingFactionName: string;
  lastTickYear: number;
  worldConditions: Record<string, WorldConditionRecord>;
  npcs: AutonomousNpc[];
  decisions: TraceableDecisionRecord[];
  firedBeatIds: string[];
  resolvedStages: LivingGalaxyStage[];
  activeBeat: LivingGalaxyActiveBeat | null;
  blockadeChoiceId: string | null;
  blockadeOutcome: TraceableDecisionRecord['outcome'] | null;
  blockadeYear: number | null;
  classifiedOrderSummary: string | null;
  classifiedStatus: 'none' | 'sealed' | 'unsealed' | 'burned';
  funeralAccounts: FuneralWitnessAccount[];
  inheritedLegacy: InheritedClassifiedRecord | null;
  lastFeedback: LivingGalaxyFeedback | null;
  worldHistory: Array<{
    year: number;
    planetName: string;
    kind: WorldConditionKind;
    summary: string;
    causedBy: string;
  }>;
}

export interface LivingGalaxyEconomyEffect {
  livingCostMultiplier: number;
  salaryMultiplier: number;
  travelRisk: number;
  activeCondition: WorldConditionRecord | null;
}

export interface LivingGalaxyDashboardBrief {
  currentPlanetName: string;
  currentCondition: WorldConditionRecord | null;
  contestedCondition: WorldConditionRecord | null;
  roleLens: LivingGalaxyRoleLens;
  roleLensLabel: string;
  activeBeat: LivingGalaxyActiveBeat | null;
  closestPeople: AutonomousNpc[];
  recentDecisions: TraceableDecisionRecord[];
  worldHistory: LivingGalaxy5State['worldHistory'];
  inheritedLegacy: InheritedClassifiedRecord | null;
  funeralAccounts: FuneralWitnessAccount[];
  lastFeedback: LivingGalaxyFeedback | null;
  nextMilestoneHint: string;
}

export type { RngFn } from '../enginePrimitives';
