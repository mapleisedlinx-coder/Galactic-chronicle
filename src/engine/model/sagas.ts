import type { ForceAlignmentTag, StatModifiers } from './catalog';

// ============================================================================
// MAJOR SAGA EXPANSION TYPES
// ============================================================================
export type VeteranClassId =
  | 'vanguard'
  | 'heavy_gunner'
  | 'sharpshooter'
  | 'combat_medic'
  | 'champion';

export interface VeteranTrooperRecord {
  id: string;
  callsign: string;
  classId: VeteranClassId;
  rankTier: number; // 1..6
  rankLabel: string;
  xp: number;
  kills: number;
  missionsCompleted: number;
  woundedYearsRemaining: number;
  activeInSquad: boolean;
  scarNote?: string;
}

export interface PlanetaryConquestCampaign {
  id: string;
  planetId: string;
  planetName: string;
  defenderFactionId: string;
  defenderFactionName: string;
  attackerFactionId: string;
  stage: 'orbital_blockade' | 'ground_assault' | 'completed';
  orbitalSupremacy: boolean;
  orbitalStrikesBonus: number;
  startedYear: number;
  lastUpdateNote: string;
}

export interface CompanionLoyaltyProgress {
  companionId: string;
  stageCompleted: number; // 0..3
  swornAlly: boolean;
  swornPerkId: string | null;
  swornPerkLabel: string | null;
  lastMissionYear: number | null;
}

export interface GreyForcePathState {
  awakened: boolean;
  balanceYears: number;
  unlockedPowerIds: string[];
  sanctuaryPlanetId: string | null;
}

export type MandalorianSectId = 'children_of_watch' | 'nite_owls' | 'traditionalist';

export interface MandalorianCreedState {
  sworn: boolean;
  sect: MandalorianSectId | null;
  livingWatersRedeemed: boolean;
  beskarIngots: number;
  forgedPieceIds: string[];
  ralliedClanIds: string[];
  holdsDarksaber: boolean;
  isMandalore: boolean;
}

export type HeistRoleKey = 'mastermind' | 'slicer' | 'muscle' | 'pilot';

export type HeistApproachId = 'stealth' | 'con' | 'loud';

export interface ActiveHeistPlan {
  heistId: string;
  title: string;
  planetId: string;
  planetName: string;
  targetSyndicate: string;
  reconDone: boolean;
  approach: HeistApproachId;
  assignedRoles: Record<HeistRoleKey, string | null>;
  currentPhase: number; // 0 (planning), 1, 2, 3, 4 (done)
  alarmRaised: boolean;
  requiresXcomEscape: boolean;
  phaseLog: string[];
  potentialPayout: number;
  completed: boolean;
  succeeded: boolean;
}

export interface UnderworldEmpireState {
  activeHeist: ActiveHeistPlan | null;
  completedHeistIds: string[];
  totalHeistPayout: number;
  controlledTurfIds: string[];
  turfWarsWon: number;
  rivalSyndicateHeat: Record<string, number>;
  lastTurfWarYear: number | null;
}

export interface LivingHeirloomRecord {
  id: string;
  blueprintId: string;
  customName: string;
  category: 'weapon' | 'armor' | 'commerce' | 'relic' | 'underworld';
  accentHex: string;
  tier: number; // 1 (Forged) -> 4 (Mythic Relic)
  renownXp: number;
  deeds: string[];
  createdByName: string;
  createdYear: number;
  generationsHeld: number;
}

export interface DynastyTreeNode {
  id: string;
  parentId: string | null;
  generation: number;
  name: string;
  role: 'founder' | 'heir' | 'spouse' | 'child' | 'apprentice';
  eraName: string;
  birthYear: number;
  deathYear: number | null;
  alive: boolean;
  forceGhost: boolean;
  careerTitle: string;
  alignmentLabel: string;
  creditsPeak: number;
  notableDeed: string;
  speciesId?: string;
  gender?: string;
  age?: number;
  factionId?: string;
  homeworld?: string;
  planetsShaped?: string[];
  businessesFounded?: string[];
  alliesCount?: number;
  rivalsCount?: number;
}

export interface ActiveMultiYearSaga {
  sagaId: string;
  title: string;
  currentChapter: number; // 1..3
  startedYear: number;
  lastPlayedYear: number | null;
  choiceHistory: string[];
}

export interface YearEndDigestSummary {
  year: number;
  age: number;
  creditDelta: number;
  turfDividends: number;
  healedTroopers: number;
  conquestNote: string | null;
  sagaNote: string | null;
  greyForceNote: string | null;
  headline: string;
}

export interface SagaExpansionState {
  veteranSquad: VeteranTrooperRecord[];
  activeConquest: PlanetaryConquestCampaign | null;
  conqueredPlanetIds: string[];
  loyaltyProgress: Record<string, CompanionLoyaltyProgress>;
  forceSpecializationId: string | null;
  greyForcePath: GreyForcePathState;
  mandalorianCreed: MandalorianCreedState;
  underworldEmpire: UnderworldEmpireState;
  livingHeirlooms: LivingHeirloomRecord[];
  dynastyTreeNodes: DynastyTreeNode[];
  activeSagas: ActiveMultiYearSaga[];
  completedSagaIds: string[];
  lastLifeMilestoneYear: number | null;
  lastYearDigest: YearEndDigestSummary | null;
}

// ============================================================================
// CHRONICLE ARCHIVE & HALL OF LEGENDS TYPES
// (Living Memories, Battle Scars & Marks, Delayed Ripples, Hall of Legends)
// ============================================================================
export type LivingMemoryKind =
  | 'origin'
  | 'triumph'
  | 'betrayal'
  | 'bond'
  | 'loss'
  | 'scar'
  | 'legend';

export interface BattleScarDef {
  id: string;
  name: string;
  kind: 'physical_scar' | 'reputation_mark';
  summary: string;
  statBonuses: StatModifiers;
}

export interface AcquiredScarRecord {
  id: string;
  scarId: string;
  name: string;
  kind: 'physical_scar' | 'reputation_mark';
  acquiredYear: number;
  acquiredAge: number;
  planetName: string;
  originNote: string;
  statBonuses: StatModifiers;
}

export interface LivingMemoryRecord {
  id: string;
  kind: LivingMemoryKind;
  title: string;
  summary: string;
  year: number;
  age: number;
  planetId: string;
  planetName: string;
  npcName?: string | null;
  factionId?: string | null;
  emotionalWeight: number; // 1..10
  callbackUsedCount: number;
}

export interface DelayedRippleRecord {
  id: string;
  originYear: number;
  originTitle: string;
  triggerYear: number;
  title: string;
  narrative: string;
  creditsDelta?: number;
  repDelta?: number;
  moraleDelta?: number;
}

export interface HallOfLegendsEntry {
  replayOnly?: true;
  id: string;
  name: string;
  speciesName: string;
  eraId: string;
  eraLabel: string;
  finalTitle: string;
  alignmentTag: ForceAlignmentTag;
  signatureTrait: string;
  notableDeed: string;
  planetName: string;
  archivedYear: number;
  legacyScore: number;
  cameosEnabled: boolean;
  cameoCount: number;
}

export interface EventNarrativeMeta {
  sourceKind:
    | 'memory_callback'
    | 'scar_callback'
    | 'legend_cameo'
    | 'delayed_ripple'
    | 'qbn_storylet';
  kickerLabel: string;
  originNote?: string;
  choiceTagsByChoiceId?: Record<string, string[]>;
  choiceEffectsMeta?: Record<
    string,
    {
      grantScarId?: string;
      spawnRipple?: {
        delayYears: number;
        title: string;
        narrative: string;
        creditsDelta?: number;
        repDelta?: number;
        moraleDelta?: number;
      };
    }
  >;
}

export interface StoryEngineState {
  scars: AcquiredScarRecord[];
  memories: LivingMemoryRecord[];
  pendingRipples: DelayedRippleRecord[];
  usedStoryletIds: string[];
  lastStoryletYear: number | null;
  lastLegendCameoId: string | null;
}

export type LoanOfferId =
  | 'igbc_citizen_loan'
  | 'coronet_merchant_note'
  | 'hutt_syndicate_tab';

export type CreditSinkActionId =
  | 'youth_holo_arcade'
  | 'youth_holocard_packs'
  | 'youth_treat_friends'
  | 'adult_spice_futures'
  | 'adult_canto_highroller'
  | 'adult_luxury_gala';

export interface LoanOfferDef {
  id: LoanOfferId;
  lenderName: string;
  title: string;
  principal: number;
  annualInterestRate: number;
  minAge: number;
  minReputation: number;
  isSyndicate: boolean;
  description: string;
}

export type CreditSource='ordinary-note'|'emergency-war-bond';
export type CreditIssue = {owner:string;route:string;year:number;serial:number;source:CreditSource;cash:number;principal:number;openingCredits:number;closingCredits:number};
export type CreditRestructure = {year:number;mode:'casual'|'standard'|'hard'|'survival';before:number;paid:number;forgiven:number;remaining:number;annualRate:number;graceUntil:number};
export type CreditReceipt = {kind:'borrow'|'repay'|'war-bond'|'restructure'|'annual';owner:string;route:string;year:number;revision:number;openingCredits:number;closingCredits:number;openingPrincipal:number;closingPrincipal:number;issued:number;paid:number;forgiven:number;cashIn:number;cashOut:number;interestDebited?:number;overdraftDischarged?:number;loanIds:string[]};
export type OverdraftYear = {year:number;age:number;opening:number;closing:number};
export type OverdraftPlan = {year:number;mode:'casual'|'standard'|'hard'|'survival';seasoned:number;discharged:number;openingOverdraft:number;remainingOverdraft:number;protectedOverdraft:number;graceUntil:number;annualRate:number;annualRatePct:number;annualInterestCap:number;disposableSharePct:25;proof:OverdraftYear[];filingRevision:number;closedYear?:number};
export type OverdraftRecord = {version:1;owner:string;route:string;years:OverdraftYear[];coveredRemaining:number;plan?:OverdraftPlan};
export type CreditBook = {version:1;owner:string;route:string;nextIssue:number;revision:number;lastBorrowYear?:number;lastWarBondYear?:number;lastRestructureYear?:number;lastAction?:CreditReceipt;lastAnnual?:CreditReceipt;reviewRequired?:true};
export interface ActiveLoanRecord {
  loanId: string;
  offerId: LoanOfferId;
  lenderName: string;
  title: string;
  principalRemaining: number;
  annualInterestRate: number;
  takenYear: number;
  yearsElapsed: number;
  isSyndicate: boolean;
  totalPaid: number;
  source?:CreditSource;
  originalPrincipal?:number;
  issuance?:CreditIssue;
  forgivenPrincipal?:number;
  restructure?:CreditRestructure;
}

export interface CreditSinkActionDef {
  id: CreditSinkActionId;
  stage: 'childhood' | 'adulthood';
  title: string;
  cost: number;
  minAge: number;
  maxAge: number;
  riskChance: number;
  extraLossMin: number;
  extraLossMax: number;
  winPayoutMin?: number;
  winPayoutMax?: number;
  moraleDelta?: number;
  statBonus?: StatModifiers;
  factionRepDelta?: number;
  description: string;
}

export interface DebtAndCreditSinkState {
  activeLoans: ActiveLoanRecord[];
  totalSectorTaxPaid: number;
  totalDebtInterestPaid: number;
  totalCreditsLostToSinks: number;
  lastSinkActionYear?: Record<string, number>;
  creditBook?:CreditBook;
  overdraft?:OverdraftRecord;
  quarantinedLoans?:unknown[];
}
