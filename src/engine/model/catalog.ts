import type { StatCheck } from './family';

export type StatKey = 'health' | 'intellect' | 'combat' | 'charisma';

export type CharacterGender = 'male' | 'female' | 'non-binary';

export interface StatModifiers {
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  forceLevel?: number;
  forceAlignment?: number;
}

export interface EraCycleTempEventDef {
  id: string;
  title: string;
  description: string;
  eras: string[];
  factions?: string[];
  durationYears: number;
  creditsDelta?: number;
  promotionMeritDelta?: number;
  promotionFastTrack?: boolean;
  riskLevelDelta?: number;
  tempStatModifiers?: StatModifiers;
  tempSalaryDeltaPct?: number;
}

export interface ActiveTempEraEvent {
  eventId: string;
  title: string;
  description: string;
  eraId: string;
  factionId?: string | null;
  factionMatched?: boolean;
  appliedYear: number;
  yearsRemaining: number;
  durationYears: number;
  creditsDelta?: number;
  promotionMeritDelta?: number;
  promotionFastTrack?: boolean;
  riskLevelDelta?: number;
  heatDelta?: number;
  appliedStatDeltas: StatModifiers;
  tempSalaryDeltaPct: number;
}

export interface PendingPromotionOffer {
  fromJobId: string;
  fromTitle: string;
  fromTier: number;
  year: number;
  eligibleJobIds: string[];
  fastTrackedByEvent?: boolean;
}

export interface SpeciesDefinition {
  id: string;
  name: string;
  lifespanMin: number;
  lifespanMax: number;
  forceAffinityBonus: number;
  statModifiers: StatModifiers;
  homeworlds: string[];
}

export interface GalacticMilestone {
  year: number;
  title: string;
  description: string;
  moraleDelta?: number;
  factionRepShift?: Record<string, number>;
}

export interface EraData {
  id: string;
  name: string;
  shortName: string;
  startYear: number;
  endYear: number;
  nextEraId: string | null;
  currencyName: string;
  bannerImage: string;
  summary: string;
  defaultFactionId: string;
  activeFactions: string[];
  factionTransitions?: Record<string, string>;
  costOfLivingBase: number;
  speciesPool: SpeciesDefinition[];
  galacticMilestones: GalacticMilestone[];
}

export type FactionAlignment = 'light' | 'dark' | 'order' | 'rebellion' | 'neutral' | 'underworld';

export type ForcePolicy = 'encouraged' | 'restricted' | 'hunted' | 'neutral' | 'dark_preferred';

export interface DefectionRules {
  minRepRequired: number;
  repPenaltyToOld: number;
  desertionRisk: number;
  loreNote: string;
}

export interface FactionData {
  id: string;
  name: string;
  shortName: string;
  eras: string[];
  alignment: FactionAlignment;
  rivals: string[];
  can_defect_to: string[];
  rank_ladder: string[];
  accentColor: string;
  description: string;
  headquarters: string;
  forcePolicy: ForcePolicy;
  startingRep: number;
  alliedFactions: string[];
  defectionRules: DefectionRules;
}

export type ForceAlignmentTag = 'light' | 'neutral' | 'dark';

export type RiskTier = 'low' | 'moderate' | 'high' | 'extreme';

export interface JobRequirements {
  originId?: string;
  minAge: number;
  min_age?: number;
  species?: string[] | null;
  planetIds?: string[] | null;
  minFactionRep?: number;
  reputation?: number;
  education?: string;
  force_sensitivity?: boolean;
  minStats: StatModifiers;
  force: {
    requiredSensitive: boolean;
    minForceLevel?: number;
    allowedAlignment?: ForceAlignmentTag[];
  };
}

export interface PromotionPath {
  nextJobId: string | null;
  branchJobIds?: string[];
  yearsRequired: number;
  minFactionRep?: number;
  minForceLevel?: number;
  minPerformanceStats?: Partial<Record<'intellect' | 'combat' | 'charisma', number>>;
}

export interface JobRiskLevel {
  level: RiskTier;
  annualInjuryChance: number;
  annualFatalityChance: number;
  notes: string;
}

export interface JobAnnualGrowth {
  intellect?: number;
  combat?: number;
  charisma?: number;
  forceLevel?: number;
  factionRep?: number;
}

export interface CivilianInstitutionAppointment {
  lineId: string;
  employerName: string;
  specialty: 'service'|'research'|'medicine'|'engineering'|'logistics'|'hospitality'|'finance'|'droids'|'media'|'forging'|'agriculture'|'trade';
  category: 'civilian_tech'|'medical_science'|'artisan_merchant';
}
export interface JobData {
  /** Civilian employment by a faction-linked institution is not enlistment. */
  civilianInstitution?: CivilianInstitutionAppointment;
  serviceGroup?: string;
  id: string;
  title: string;
  era: string[];
  faction: string;
  rankTier: number;
  rankLabel: string;
  salary: number;
  risk_level?: number;
  promotion_path?: string | null;
  promotion_paths?: string[];
  requirements: JobRequirements;
  promotionPath: PromotionPath;
  riskLevel: JobRiskLevel;
  annualStatGrowth: JobAnnualGrowth;
  description: string;
}

export type PromotionTrackId =
  | 'military'
  | 'senate'
  | 'force'
  | 'syndicate'
  | 'civilian';

export type BandThresholdTier = 6 | 14 | 15;

export interface BandCharterPassiveEffects {
  annualStabilityDelta?: number;
  annualRepDelta?: number;
  annualStipendBonusPct?: number;
  meritGainBonusPct?: number;
  annualHeatDelta?: number;
}

export interface SwornBandCharter {
  bandTier: BandThresholdTier;
  trackId: PromotionTrackId;
  choiceId: string;
  title: string;
  stanceLabel: string;
  bandLabel: string;
  passiveSummary: string;
  stabilityDelta: number;
  hegemonyDelta: number;
  swornYear: number;
  jobTitle: string;
  factionId: string;
  effects: BandCharterPassiveEffects;
}

export type SwornBandChartersMap = Partial<Record<BandThresholdTier, SwornBandCharter>>;

export interface PromotionDilemmaChoice {
  id: string;
  label: string;
  tagline: string;
  upsideSummary: string;
  tradeoffSummary: string;
  isDefault?: boolean;
  signingBonusMult: number;
  statDeltas: Partial<Record<'intellect' | 'combat' | 'charisma' | 'forceLevel' | 'morale', number>>;
  repDelta: number;
  heatDelta?: number;
  corruptionDelta?: number;
  alignmentDelta?: number;
  meritSeedPct?: number;
  stabilityDelta?: number;
  hegemonyDelta?: number;
  charterTitle?: string;
  charterPassiveSummary?: string;
  charterEffects?: BandCharterPassiveEffects;
  rivalTensionNote?: string;
  chronicleNote: string;
}

export interface PromotionDilemma {
  id: string;
  trackId: PromotionTrackId;
  title: string;
  prompt: string;
  bandThresholdTier?: BandThresholdTier;
  bandLabel?: string;
  bandUnlockHighlights?: string[];
  choices: PromotionDilemmaChoice[];
}

export interface PromotionChecklistItem {
  kind: 'tenure' | 'merit' | 'rep' | 'stat' | 'force' | 'planet' | 'age' | 'species' | 'era';
  label: string;
  currentText: string;
  requiredText: string;
  met: boolean;
  note?: string;
  shortcut: 'duty_op' | 'travel_planet' | 'age_up' | 'train_stat' | 'force_train' | 'none';
  shortcutLabel: string;
  planetId?: string;
  planetName?: string;
}

export interface PromotionRewardPreview {
  signingBonusCredits: number;
  currentImpactPct: number;
  newImpactPct: number;
  factionRepGain: number;
  statGainSummary: string;
  newlyUnlockedDirectivesCount: number;
  investitureCommendationName: string | null;
  trackId?: PromotionTrackId;
  trackLabel?: string;
  standingLabel?: string;
  salaryRaise?: number;
  unlockedDutySummary?: string;
  commendationSummary?: string;
  perks?: string[];
  dilemma?: PromotionDilemma;
}

export interface PromotionBranchOption {
  targetJob: JobData;
  eligible: boolean;
  reasons: string[];
  baseYearsRequired?: number;
  effectiveYearsRequired?: number;
  yearsServed?: number;
  reqRep?: number;
  currentRep?: number;
  meritPoints?: number;
  requiredMerit?: number;
  fastTrackActive?: boolean;
  trackId?: PromotionTrackId;
  trackLabel?: string;
  trackNote?: string;
  checklist?: PromotionChecklistItem[];
  rewardPreview?: PromotionRewardPreview;
}

export interface JobOperationDef {
  id: string;
  title: string;
  subtitle: string;
  riskTier: 'routine' | 'tactical' | 'high_stakes';
  statCheck?: StatCheck;
  /** Actual growth stat, independent from a threshold check. */
  trainingStat?: 'combat' | 'intellect' | 'charisma' | 'forceLevel';
  setback?: { detail: string; healthLoss: number; moraleLoss: number; repLoss: number };
  meritReward: number;
  creditReward: number;
  repReward: number;
  statDeltaSummary: string;
  loreTag: string;
}

export interface PlanetData {
  id: string;
  name: string;
  region: string;
  gridCoord?: string;
  mapX?: number;
  mapY?: number;
  controlling_faction_by_era: Record<string, string>;
  cost_of_living: number;
  crime_rate: number;
  force_nexus: boolean;
  available_services: string[];
  description: string;
}

export interface StarshipData {
  id: string;
  name: string;
  class: string;
  eras: string[];
  price: number;
  annual_upkeep: number;
  hyperdrive_rating: number | null;
  cargo_capacity: number;
  combat_rating: number;
  faction_restriction: string | null;
  description: string;
}

export type QuickTravelReachStatus =
  | 'home_base'
  | 'ship_direct'
  | 'commercial'
  | 'insufficient_credits'
  | 'locked_ship';

export interface QuickTravelPlanetEntry {
  planet: PlanetData;
  status: QuickTravelReachStatus;
  isHomeBase: boolean;
  reachableByFleet: boolean;
  canJumpNow: boolean;
  fare: number;
  /** Present on interactive route-adjusted map entries. */
  actionCost?: number;
  controllerId: string;
  controllerName: string;
  travelModeLabel: string;
  lockReason: string | null;
}

export interface QuickTravelSummary {
  homeBasePlanet: PlanetData | null;
  ownedStarships: StarshipData[];
  bestHyperdriveShip: StarshipData | null;
  hasHyperdrive: boolean;
  canReachUnknownRegions: boolean;
  reachableCount: number;
  shipDirectCount: number;
  commercialCount: number;
  lockedCount: number;
  entries: QuickTravelPlanetEntry[];
}

export type ForcePassiveBonusType =
  | 'combat_check'
  | 'combat_survival'
  | 'all_checks'
  | 'intellect_check'
  | 'evasion'
  | 'diplomacy_check'
  | 'morale_regen'
  | 'health_regen';

export interface ForcePowerPassiveBonus {
  type: ForcePassiveBonusType;
  value: number;
  summary: string;
}

export interface ForcePowerData {
  id: string;
  name: string;
  alignment: ForceAlignmentTag;
  tier: 1 | 2 | 3;
  min_force_stat: number;
  alignment_shift: number;
  training_risk: number;
  passive_bonus: ForcePowerPassiveBonus;
  description: string;
}

export type CareerMilestonePath = 'military' | 'civilian' | 'political' | 'force';

export type CareerMilestoneRewardType = 'command_ship' | 'unique_gear' | 'estate_charter' | 'relic';

export interface CareerMilestoneReward {
  reward_type: CareerMilestoneRewardType;
  item_id: string;
  item_name: string;
  item_description: string;
  grant_starship_id: string | null;
  credits_bonus: number;
  annual_stipend: number;
  stat_bonuses: StatModifiers;
  reputation_bonuses: Record<string, number>;
  passive_bonus: ForcePowerPassiveBonus;
}

export interface CareerMilestoneChoice {
  id: string;
  label: string;
  outcome_text: string;
  extra_credits: number;
  extra_stats: StatModifiers;
  extra_reputation: Record<string, number>;
}

export interface CareerMilestoneData {
  id: string;
  path: CareerMilestonePath;
  title: string;
  min_rank_tier: number;
  trigger_job_ids: string[];
  eras: string[];
  required_faction_ids: string[] | null;
  event_headline: string;
  narrative: string;
  reward: CareerMilestoneReward;
  choices: CareerMilestoneChoice[];
}

export interface UnlockedMilestoneItem {
  milestoneId: string;
  path: CareerMilestonePath;
  rewardType: CareerMilestoneRewardType;
  itemId: string;
  itemName: string;
  itemDescription: string;
  annualStipend: number;
  passiveBonus: ForcePowerPassiveBonus;
  unlockedYear: number;
  unlockedJobTitle: string;
}

export type EventCategory = 'galactic' | 'career' | 'force' | 'personal' | 'underworld' | 'faction';
