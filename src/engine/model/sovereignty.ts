import type { GalacticMilestone, JobData, StatKey, StatModifiers } from './catalog';
import type { EventData, TransitionChoice } from './timeline';
import type { LoreEntry } from './activities';
import type { CharacterState } from './character';
import type {
  AlternateEraCrisisCampaign,
  DynasticSuccessionLawId,
  MythicSovereignActionId,
} from './progression';

export type DiplomaticPosture = 'neutral' | 'trade_pact' | 'ceasefire' | 'allied' | 'war';

export type FactionDiplomacyActionId =
  | 'trade_pact'
  | 'ceasefire'
  | 'coalition'
  | 'declare_war';

export interface FactionDiplomacyOption {
  id: FactionDiplomacyActionId;
  targetFactionId: string;
  targetFactionName: string;
  currentPosture: DiplomaticPosture;
  title: string;
  description: string;
  costCredits: number;
  minTier: number;
  unlocked: boolean;
  lockReason: string | null;
  annualTradeIncomeDelta: number;
  hegemonyDelta: number;
  siteId?:string;
  signature?:string;
  actionCost?:number;
  expiresYear?:number;
}

export interface LocalDiplomaticReceipt {
  owner:string;route:string;eraId:string;polity:string;siteId:string;targetFactionId:string;
  year:number;expiresYear:number;actionId:FactionDiplomacyActionId;posture:DiplomaticPosture;publicDebit:number;consentTreatyId?:string;
}

export interface SaveSlotSummary {
  factionId?: string;
  timelineName?: string;
  slotId: string;
  slotIndex: number;
  label: string;
  isEmpty: boolean;
  updatedAt: string | null;
  characterName?: string;
  mode?:'ordinary'|'curated'|'replay'|'sovereign'|'isolated';
  modeTitle?:string;
  difficulty?:'casual'|'standard'|'hard'|'survival';
  seed?:number;
  appointmentTitle?:string;
  eraId?: string;
  eraName?: string;
  age?: number;
  currentYear?: number;
  credits?: number;
  rankTier?: number;
  generation?: number;
  alive?: boolean;
}

export type GalacticDirectiveId =
  | 'field_operation'
  | 'special_assignment'
  | 'planetary_charter'
  | 'establish_academy'
  | 'sector_mobilization'
  | 'annex_planet'
  | 'black_ops_sabotage'
  | 'supreme_decree'
  | 'theater_offensive'
  | 'purge_high_command'
  | 'commission_superproject'
  | 'preserve_faction_regime'
  | 'diverge_timeline';

export type DoctrinePillar = 'martial' | 'commerce' | 'orthodoxy' | 'shadow' | 'civic';

export type DoctrineCrisisTheme =
  | 'senate_coup'
  | 'tax_revolt'
  | 'ethics_leak'
  | 'rival_offensive'
  | 'ministry_deadlock';

export interface DecreeDoctrineDef {
  id: string;
  title: string;
  pillar: DoctrinePillar;
  loreReference: string;
  summary: string;
  eraIds: string[];
  factionIds: string[];
  minTier: number;
  minFactionRep: number;
  minStat: { stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'; value: number };
  enactmentCostBase: number;
  annualCreditBase: number;
  salaryScaleFactor: number;
  stabilityDelta: number;
  annualStabilityDelta: number;
  hegemonyBoost: number;
  heatDelta: number;
  annualHeatDelta: number;
  corruptionDelta: number;
  annualCorruptionDelta: number;
  moraleDelta: number;
  statBonus: StatModifiers;
  rivalRetaliationChance: number;
  crisisTheme: DoctrineCrisisTheme;
}

export interface DecreeDoctrineOption {
  id: string;
  title: string;
  pillar: DoctrinePillar;
  loreReference: string;
  summary: string;
  annualCreditModifier: number;
  stabilityShift: number;
  hegemonyBoost: number;
  statBonus: StatModifiers;
  minTier: number;
  minFactionRep: number;
  minStat: { stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'; value: number };
  effectiveStatValue: number;
  enactmentCostCredits: number;
  heatDelta: number;
  annualHeatDelta: number;
  corruptionDelta: number;
  annualCorruptionDelta: number;
  annualStabilityDelta: number;
  moraleDelta: number;
  rivalRetaliationChance: number;
  crisisTheme: DoctrineCrisisTheme;
  unlocked: boolean;
  lockReasons: string[];
  ratificationOdds: number;
  oddsBreakdown: Array<{ label: string; delta: number }>;
  alreadyEnacted: boolean;
}

export interface DoctrineSynergyInfo {
  id: string;
  title: string;
  effectSummary: string;
  upkeepReductionPct: number;
  scrutinyReduction: number;
  rivalSuppressionPerYear: number;
  contrabandTradeBonus: number;
}

export interface DoctrineFrictionInfo {
  id: string;
  title: string;
  penaltySummary: string;
  oddsPenalty: number;
  scrutinyPenalty: number;
}

export interface DoctrineCabinetSummary {
  maxSlots: number;
  activeDoctrines: GalacticDecreeRecord[];
  activeInstitutions: GalacticDecreeRecord[];
  occupiedSlots: number;
  isFull: boolean;
  cooldownRemainingYears: number;
  scrutinyScore: number;
  scrutinyLabel: 'Low' | 'Elevated' | 'High' | 'Critical';
  synergies: DoctrineSynergyInfo[];
  frictions: DoctrineFrictionInfo[];
  netAnnualCreditDelta: number;
  netAnnualRevenue: number;
  netAnnualUpkeep: number;
  netAnnualHeatDelta: number;
  netAnnualCorruptionDelta: number;
  netAnnualStabilityDelta: number;
}

export interface ProceduralDivergenceScenario {
  id: string;
  name: string;
  shortName: string;
  loreTradition: string;
  crisisVector: string;
  summary: string;
  salaryMultiplier: number;
  livingCostModifier: number;
  wartimeIntensity: 'peacetime_golden_age' | 'cold_war_standoff' | 'total_galactic_war';
  hegemonyBonus: number;
}

export interface GalacticDirectiveExecutionOptions {
  publicExpenseSignature?: string;
  targetPlanetId?: string;
  doctrineId?: string;
  scenarioId?: string;
  replaceDecreeId?: string;
}

export type CareerAuthorityTrack =
  | 'political'
  | 'military'
  | 'force'
  | 'underworld'
  | 'corporate_science';

export interface TierAuthorityProfile {
  rankTier: number;
  maxTrackTier: number;
  isTrackApex: boolean;
  effectiveAuthorityTier: number;
  impactPct: number;
  scopeLabel: string;
  tierDescription: string;
  trackCategory: CareerAuthorityTrack;
  trackTitle: string;
}

export interface SovereigntyEchelonNode {
  echelon: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII';
  title: string;
  tierRangeLabel: string;
  impactRangeLabel: string;
  minTier: number;
  maxTier: number;
  status: 'locked' | 'unlocked' | 'active';
  unlockedActions: string[];
}

export interface SovereigntyTierActionItem {
  id: string;
  directiveId?: GalacticDirectiveId;
  actionSource?: 'directive' | 'mythic' | 'dynasty';
  mythicActionId?: MythicSovereignActionId;
  dynastyLawId?: DynasticSuccessionLawId;
  usedThisYear?: boolean;
  enacted?: boolean;
  title: string;
  subtitle: string;
  minTier: number;
  tierRoman: string;
  categoryLabel: string;
  impactScaleLabel: string;
  factionPowerShift: number;
  costCredits: number;
  rewardCredits: number;
  successChance: number;
  unlocked: boolean;
  unlockedBySupremeOverride: boolean;
  lockReason: string | null;
}

export interface SovereigntyVisualSummary {
  sovereigntyLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  sovereigntyRoman: '0' | 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII';
  sovereigntyTitle: string;
  sovereigntySubtitle: string;
  rankTier: number;
  rankTierRoman: string;
  effectiveAuthorityTier: number;
  maxTrackTier: number;
  isSupreme: boolean;
  impactPct: number;
  factionHegemonyPct: number;
  trackCategory: CareerAuthorityTrack;
  trackTitle: string;
  jobTitle: string;
  unlockedCount: number;
  totalDirectives: number;
  nextUnlockTier: number | null;
  nextUnlockTierRoman: string | null;
  nextUnlockActions: string[];
  echelons: SovereigntyEchelonNode[];
  tierActions: SovereigntyTierActionItem[];
}

export type SupremacyStage = 'citizen' | 'climbing' | 'threshold' | 'supreme' | 'apex';

export type SupremacyReactionKind = 'tribute' | 'pushback' | 'concord';

export interface SupremacyGalaxyReaction {
  year: number;
  headline: string;
  summary: string;
  rivalFactionId: string;
  rivalFactionName: string;
  tributeDelta: number;
  stabilityDelta: number;
  kind: SupremacyReactionKind;
}

export interface SupremacyTrackProfile {
  trackCategory: CareerAuthorityTrack;
  trackLabel: string;
  seatName: string;
  sovereignTitle: string;
  apexTitle: string;
  heirTitleBase: string;
  heirTitleApex: string;
  stipendName: string;
  baseStipendT15: number;
  stipendStepPerTier: number;
  accentHex: string;
  roleMeaning: string;
}

export interface SupremacyThronePerks {
  isActive: boolean;
  isThreshold: boolean;
  tier: number;
  annualStipendCredits: number;
  stipendName: string;
  bonusAp: number;
  heirTitle: string | null;
  heirStartingTier: number;
  perkSummary: string;
}

export interface SupremacyRoleCard {
  tier: number;
  tierRoman: string;
  stage: SupremacyStage;
  stageLabel: string;
  scopeLabel: string;
  seatTitle: string;
  trackLabel: string;
  accentHex: string;
  impactPct: number;
  plainSummary: string;
  powers: string[];
  perks: string[];
  limits: string[];
  nextMilestoneTier: number | null;
  nextMilestoneLabel: string;
  nextUnlockSummary: string;
}

export type SovereigntyStatecraftActionId =
  | 'convene_sector_assembly'
  | 'charter_hyperlane_compact'
  | 'commission_orbital_defense'
  | 'dispatch_sovereign_envoy'
  | 'sovereign_war_bond_levy'
  | 'proclaim_constitutional_amnesty'
  | 'subjugate_sector_vassals'
  | 'deploy_superweapon_deterrent'
  | 'convene_force_conclave'
  | 'proclaim_eternal_hegemony';

export interface SovereigntyStatecraftEffectBundle {
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  corruptionDelta: number;
  meritDelta: number;
  statMods: Partial<Record<StatKey, number>>;
}

export interface SovereigntyStatecraftActionDef {
  id: SovereigntyStatecraftActionId;
  echelon: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  echelonRoman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII';
  minTier: number;
  pillar: string;
  primaryStat: StatKey;
  baseCostCredits: number;
  tierCostScale: number;
  baseSuccessChance: number;
  cooldownYears: number;
  title: string;
  authoritarianTitle: string;
  underworldTitle: string;
  subtitle: string;
  authoritarianSubtitle: string;
  underworldSubtitle: string;
  loreReference: string;
  gainsSummary: string;
  tradeoffSummary: string;
  creditPayoutBase?: number;
  creditPayoutPerWorld?: number;
  creditPayoutMax?: number;
  siegeReductionPct?: number;
  rivalHegemonyDrain?: number;
  trimsDoctrineCooldownYears?: number;
  successEffects: SovereigntyStatecraftEffectBundle;
  failEffects: SovereigntyStatecraftEffectBundle;
}

export interface SovereigntyStatecraftOption {
  id: SovereigntyStatecraftActionId;
  echelon: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  echelonRoman: 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI' | 'VII';
  minTier: number;
  pillar: string;
  primaryStat: StatKey;
  title: string;
  subtitle: string;
  loreReference: string;
  gainsSummary: string;
  tradeoffSummary: string;
  costCredits: number;
  publicCostCredits: number;
  projectedPayoutCredits: number;
  affectedSiteIds: string[];
  actionCost: number;
  expiresYear: number;
  signature: string;
  successChance: number;
  cooldownYears: number;
  cooldownRemainingYears: number;
  usedThisYear: boolean;
  unlocked: boolean;
  lockReason: string | null;
}

export interface SovereigntyStatecraftResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'fail' | 'blocked';
  message: string;
}

export interface GalacticDirectiveOption {
  id: GalacticDirectiveId;
  title: string;
  subtitle: string;
  loreReference: string;
  minTier: number;
  unlocked: boolean;
  lockReason: string | null;
  costCredits: number;
  rewardCredits: number;
  impactScaleLabel: string;
  factionPowerShift: number;
  successChance: number;
  primaryStat: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
  targetPlanetId?: string | null;
  targetPlanetName?: string | null;
  isTimelineDivergence?: boolean;
}

export interface GalacticDecreeRecord {
  id: string;
  title: string;
  kind?: 'doctrine' | 'institution';
  doctrineId?: string;
  /** New public policies bind to a signed expense, not inherited personal wealth. */
  publicMandate?: {owner:string;route:string;office:string;siteId:string;polity:string;sourceId:string;year:number};
  pillar?: DoctrinePillar;
  loreReference: string;
  enactedYear: number;
  enactedByTitle: string;
  factionId: string;
  rankTier: number;
  impactPct: number;
  summary: string;
  annualCreditModifier: number;
  annualHeatDelta?: number;
  annualCorruptionDelta?: number;
  annualStabilityDelta?: number;
  statBonus: StatModifiers;
}

export interface AlternateEraState {
  id: string;
  baseEraId: string;
  name: string;
  shortName: string;
  divergedYear: number;
  founderName: string;
  founderTitle: string;
  rulingFactionId: string;
  summary: string;
  loreTradition: string;
  crisisVector: string;
  salaryMultiplier: number;
  livingCostModifier: number;
  /** Actual founded jurisdictions only. Historical unscoped eras confer no global market effect. */
  foundingScope?:{sourceId:string;year:number;endsYear:number;eraId:string;factionId:string;worldIds:string[]};
  wartimeIntensity: 'peacetime_golden_age' | 'cold_war_standoff' | 'total_galactic_war';
  proceduralJobs: JobData[];
  proceduralEvents: EventData[];
  proceduralMilestones: GalacticMilestone[];
  /** Multi-stage playable campaign to resolve this alternate era's Crisis Vector */
  crisisCampaign?: AlternateEraCrisisCampaign;
  /** True when the faction survived an era collapse via Tier 6+ Faction Preservation without claiming the Sovereign Throne yet */
  preservedOnly?: boolean;
  /** True once a character has claimed the Tier 12+ Emperor / Supreme Sovereign throne */
  sovereignClaimed?: boolean;
}

export type GalacticCrisisStanceId =
  | 'reinforce_defender'
  | 'back_challenger'
  | 'broker_ceasefire'
  | 'exploit_profiteering';

export interface GalacticCrisisWorldStake {
  planetId: string;
  planetName: string;
}

export interface GalacticCrisisRecord {
  id: string;
  templateId: string;
  title: string;
  summary: string;
  category: 'annexation' | 'blockade' | 'insurrection' | 'resource_war';
  eraId: string;
  startedYear: number;
  yearsElapsed: number;
  totalYears: number;
  challengerFactionId: string;
  defenderFactionId: string;
  worldsAtStake: GalacticCrisisWorldStake[];
  escalation: number;
  playerStanceTakenThisYear: number | null;
  playerInterventionCount: number;
}

export interface GalacticCrisisOutcomeSummary {
  id: string;
  title: string;
  eraId: string;
  startedYear: number;
  resolvedYear: number;
  winnerFactionId: string;
  loserFactionId: string;
  outcomeType: 'annexed' | 'repelled' | 'partitioned' | 'ceasefire';
  flippedWorlds: Array<{
    planetId: string;
    planetName: string;
    fromFactionId: string;
    toFactionId: string;
  }>;
  summary: string;
}

export interface GalacticTimelineState {
  timelineMode: 'canonical' | 'divergent';
  divergenceCount: number;
  galacticStability: number;
  activeAlternateEra: AlternateEraState | null;
  planetControlOverrides: Record<string, string>;
  factionPowerBalance: Record<string, number>;
  activeGalacticDecrees: GalacticDecreeRecord[];
  proceduralLoreLog: LoreEntry[];
  /** Diplomatic posture toward other factions (keyed by target factionId) */
  diplomaticPacts?: Record<string, DiplomaticPosture>;
  /** Actual signed local diplomatic implementations (bounded, not universal tariff income). */
  localDiplomaticReceipts?:LocalDiplomaticReceipt[];
  /** Legacy field; no unsupported annual personal tariff income. */
  diplomaticTradeIncome?: number;
  /** Earliest galactic year when a Supreme Decree can next be proposed or repealed */
  decreeCooldownUntilYear?: number;
  /** Years in which recent Supreme Decree proposals failed (adds escalating resistance) */
  recentFailedDecreeYears?: number[];
  /** Ongoing multi-year galactic crises capable of shifting planetary borders */
  activeCrises?: GalacticCrisisRecord[];
  /** Resolved multi-year crises and reshaped world border outcomes */
  crisisHistory?: GalacticCrisisOutcomeSummary[];
  /** Last year a multi-year galactic crisis erupted */
  lastCrisisYear?: number | null;
}

export interface DivergenceEngineEvaluation {
  isEligibleForDivergence: boolean;
  effectiveAuthorityTier: number;
  rankTitle: string;
  unconventionalChoicesCount: number;
  statRequirementSummary: string;
  forcedBranchAvailable: boolean;
  reasons: string[];
  divergenceChoices: TransitionChoice[];
}

export interface GalacticDirectiveResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'fail' | 'blocked';
  message: string;
  divergedTimeline?: boolean;
  triggeredCrisisEventId?: string | null;
}

export type RivalKind = 'career_rival' | 'bounty_hunter' | 'syndicate_enforcer';

export type RivalStatus = 'active' | 'defeated' | 'allied' | 'bought_off';
