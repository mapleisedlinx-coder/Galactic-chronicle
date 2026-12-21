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

export interface JobData {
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

export interface PromotionRewardPreview {
  signingBonusCredits: number;
  currentImpactPct: number;
  newImpactPct: number;
  factionRepGain: number;
  statGainSummary: string;
  newlyUnlockedDirectivesCount: number;
  investitureCommendationName: string | null;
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
  rewardPreview?: PromotionRewardPreview;
}

export interface JobOperationDef {
  id: string;
  title: string;
  subtitle: string;
  riskTier: 'routine' | 'tactical' | 'high_stakes';
  statCheck?: StatCheck;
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

export interface RelationshipRecord {
  id: string;
  name: string;
  role: string;
  species: string;
  gender?: CharacterGender;
  affinity: number;
  married?: boolean;
  isChild?: boolean;
  age?: number;
  birthYear?: number;
  speciesId?: string;
  forceSensitive?: boolean;
  birthPlanetId?: string;
  birthHomeworld?: string;
  currentPlanetId?: string;
  currentHomeworld?: string;
  mentorshipPoints?: number;
  mentorStatBonuses?: {
    intellect?: number;
    combat?: number;
    charisma?: number;
    forceLevel?: number;
  };
  lastMentoredYear?: number;
  relationTitle?: string;
  occupation?: string;
  careerTier?: ParentCareerTier;
  loreBio?: string;
  alive?: boolean;
  deceasedYear?: number;
  causeOfDeath?: string;
  lastAdvisedYear?: number;
  detained?: boolean;
  detentionReason?: string;
  bailCost?: number;
  addiction?: string | null;
  academyId?: string | null;
  isInLaw?: boolean;
}

export type FamilyStructureType =
  | 'two_parents'
  | 'single_parent'
  | 'adoptive_guardians'
  | 'orphan';

export type ParentCareerTier = 'modest' | 'established' | 'elite';

export interface PreGameParentDraft {
  id: string;
  name: string;
  roleLabel: 'Mother' | 'Father' | 'Guardian' | 'Adoptive Parent';
  relationshipRole: 'Parent' | 'Guardian';
  speciesId: string;
  speciesName: string;
  occupation: string;
  careerTier: ParentCareerTier;
  age: number;
  alive: boolean;
  startingAffinity: number;
  loreBio: string;
  causeOfDeath?: string;
}

export interface FamilyBackgroundSeed {
  structure: FamilyStructureType;
  structureLabel: string;
  parents: PreGameParentDraft[];
  familyPrologue: string;
}

export interface ParentLegacySummary {
  name: string;
  eraId: string;
  diedYear: number | null;
  highestTitle: string;
  inheritedCredits: number;
  inheritedStarshipsCount: number;
}

export interface ChildInheritancePreview {
  debt:number;
  custodian:boolean;
  gift:number;
  beneficiaryId?:string;
  directive:WillDirectiveId;
  creditsShare: number;
  starshipIds: string[];
  assetIds: string[];
  isPosthumous: boolean;
  childrenCount: number;
}

export interface ContinueAsChildResult {
  state: CharacterState;
  success: boolean;
  message: string;
  inheritedCredits: number;
}

export type UnifiedWillDirectiveId =
  | 'equal_children'
  | 'primary_heir'
  | 'spouse_and_heirs'
  | 'institution_endowment'
  | 'galactic_charity';

export interface ReconciledWillState {
  unifiedId: UnifiedWillDirectiveId;
  directive: WillDirectiveId;
  estateWillPlan: EstateWillPlanId;
  label: string;
  summary: string;
  willFiled: boolean;
  grantsCharityBonus: boolean;
  grantsInstitutionEndowment: boolean;
  grantsEldestVaultBonus: boolean;
}

export interface SuccessionHeirPreviewEntry {
  childId: string;
  name: string;
  age: number;
  species: string;
  gender: CharacterGender | string | undefined;
  affinity: number;
  birthHomeworld: string;
  currentPlanetId: string;
  currentHomeworld: string;
  isOnParentPlanet: boolean;
  forceSensitive: boolean;
  mentorshipPoints: number;
  canMentorThisYear: boolean;
  isDesignatedHeir: boolean;
  isEffectiveBeneficiary: boolean;
  isBackupHeir: boolean;
  posthumousPreview: ChildInheritancePreview;
  earlyTransferPreview: ChildInheritancePreview;
  startingStatsEstimate: {
    intellect: number;
    combat: number;
    charisma: number;
    forceLevel: number;
  };
}

export interface SuccessionReadinessPreview {
  age: number;
  isAge50Plus: boolean;
  hasLivingChildren: boolean;
  reconciledWill: ReconciledWillState;
  grossCredits: number;
  totalDebt: number;
  netEstate: number;
  institutionEndowmentGift: number;
  institutionName: string | null;
  spouseReserve: number;
  livingSpouseName: string | null;
  charityAllocation: number;
  primaryHeirId: string | undefined;
  primaryHeirName: string | null;
  backupHeirId: string | undefined;
  backupHeirName: string | null;
  usingBackupFallback: boolean;
  starshipsCount: number;
  assetsCount: number;
  hasStronghold: boolean;
  heirs: SuccessionHeirPreviewEntry[];
}

export interface StatCheck {
  stat: 'intelligence' | 'intellect' | 'combat' | 'charisma' | 'health' | 'forceLevel';
  threshold: number;
}

export interface BranchingEventOutcome {
  text: string;
  stat_changes: StatModifiers;
  credits_delta: number;
  reputation_delta: Record<string, number>;
  death_chance: number;
  force_alignment_delta?: number;
  grant_faction?: string;
  fire_from_job?: boolean;
  jail_years?: number;
  corruption_delta?: number;
  heat_delta?: number;
  stability_delta?: number;
  impeach_or_demote?: boolean;
  rival_seize_planets?: number;
  repeal_newest_decree?: boolean;
  rival_power_shift?: number;
  move_to_planet_id?: string;
  assign_job_id?: string;
  min_force_level?: number;
  parent_affinity_delta?: number;
}

export interface EventEffects {
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  credits?: number;
  forceLevel?: number;
  forceAlignment?: number;
  factionRep?: Record<string, number>;
  defectToFaction?: string;
  loseJob?: boolean;
  fatalChance?: number;
  addRelationship?: {
    name: string;
    role: string;
    species: string;
    affinity: number;
  };
}

export interface EventChoice {
  id: string;
  label: string;
  risk_hint?: string;
  riskHint?: string;
  stat_check?: StatCheck;
  success_outcome?: BranchingEventOutcome;
  fail_outcome?: BranchingEventOutcome;
  requirements?: {
    minAge?: number;
    minCredits?: number;
    requiresForceSensitive?: boolean;
    minStats?: Partial<Record<'intellect' | 'combat' | 'charisma', number>>;
    minRankTier?: number;
    requiresLoreCategory?: LoreCategory;
    minLoreStudied?: number;
  };
  /** Optional Lore Codex category or entry that grants a stat-check bonus or unlocks a tactical insight */
  lore_insight_category?: LoreCategory;
  lore_insight_label?: string;
  /** Optional explicit personal ripple scheduled to resurface 1–3 years after this choice */
  personal_ripple?: PersonalRippleTemplate;
  /** Minimum rank tier required for this choice to leave a galactic/sector-scale historical mark (12+ sector, 14+ galactic) */
  galactic_impact_min_tier?: number;
  outcomeText?: string;
  effects?: EventEffects;
}

export interface EventData {
  id: string;
  title: string;
  category: EventCategory;
  required_factions?: string[];
  required_jobs?: string[];
  min_age?: number;
  max_age?: number;
  force_sensitive_only?: boolean;
  eras?: string[];
  factions?: string[];
  jobIds?: string[];
  minAge?: number;
  maxAge?: number;
  requiresForceSensitive?: boolean;
  weight: number;
  unique?: boolean;
  prompt: string;
  choices: EventChoice[];
  /** Optional metadata when generated by the Emergent Story Engine (memory callback, scar callback, ripple, legend cameo) */
  narrativeMeta?: EventNarrativeMeta;
}

export interface TransitionChoice {
  id: string;
  label: string;
  new_faction_id: string;
  new_job_id: string | null;
  stat_changes: StatModifiers;
  reputation_changes: Record<string, number>;
  force_alignment_delta?: number;
  death_chance: number;
  outcome_text: string;
  isTimelineDivergence?: boolean;
  isFactionPreservation?: boolean;
  minRankTier?: number;
  divergenceScenarioId?: string;
}

export interface TransitionJobEligibility {
  eligible: boolean;
  job: JobData | null;
  minAge: number;
  reason: string | null;
}

export interface TransitionFactionOutcome {
  briefing: string;
  choices: TransitionChoice[];
}

export interface EraTransition {
  id: string;
  trigger_year: number;
  title: string;
  from_era: string;
  to_era: string;
  global_announcement: string;
  faction_outcomes: Record<string, TransitionFactionOutcome> & {
    default: TransitionFactionOutcome;
  };
}

export type MinigameType =
  | 'sabacc'
  | 'smuggler_run'
  | 'diplomacy_senate'
  | 'lightsaber_duel'
  | 'starfighter_lock'
  | 'slicer_override'
  | 'hyperdrive_calib'
  | 'podrace_boost'
  | 'bacta_surgery'
  | 'cargo_smuggle'
  | 'holo_decrypt'
  | 'force_telekinesis'
  | 'cantina_pazaak'
  | 'quickdraw_duel'
  | 'turret_defense'
  | 'beskar_forging'
  | 'tactical_skirmish'
  | 'laser_vault_heist'
  | 'trade_arbitrage'
  | 'kyber_resonance'
  | 'tractor_escape'
  | 'astromech_circuit'
  | 'bounty_tracking'
  | 'shield_frequency_defense'
  | 'holocron_alchemy'
  | 'trench_torpedo_run'
  | 'hyperwave_intercept'
  | 'imperial_code_cylinder'
  | 'carbonite_calibration';

export type OriginCategoryId =
  | 'fringe_spacer'
  | 'military_clan'
  | 'force_mystic'
  | 'core_corporate'
  | 'unknown_royal'
  | 'frontier_rebel';

export interface OriginCategoryDef {
  id: OriginCategoryId;
  label: string;
  shortLabel: string;
}

export type CharacterOriginId =
  | 'core_aristocrat'
  | 'banking_clan_scion'
  | 'droidsmith_apprentice'
  | 'outer_rim_scrapper'
  | 'syndicate_urchin'
  | 'hyperlane_smuggler'
  | 'cantina_broker'
  | 'academy_prodigy'
  | 'mandalorian_foundling'
  | 'fleet_line_heir'
  | 'clone_barrack_ward'
  | 'temple_pilgrim'
  | 'nightsister_initiate'
  | 'sith_acolyte_ward'
  | 'chiss_syndic_cadet'
  | 'hapan_court_noble'
  | 'frontier_homesteader'
  | 'war_refugee_cell';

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

export interface AnnualEconomyBreakdown {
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

export interface PrisonState {
  facilityName: string;
  rulingFactionId: string;
  yearsRemaining: number;
  totalSentence: number;
  securityLevel: number;
  crimeReason: string;
  escapeAttempts: number;
}

export interface LifeActivity {
  id: string;
  name: string;
  category: 'growth' | 'social' | 'wellness' | 'income' | 'force';
  minAge?: number;
  maxAge?: number;
  cost: number;
  requiresForceSensitive: boolean;
  description: string;
  effects: {
    health?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    credits?: number;
    forceLevel?: number;
    forceAlignment?: number;
  };
  canMeetCompanion?: boolean;
  logText: string;
}

export type LifeAssetType =
  | 'housing'
  | 'vehicle'
  | 'starship'
  | 'droid'
  | 'cybernetic'
  | 'collectible';

export interface LifeAsset {
  id: string;
  name: string;
  type: LifeAssetType;
  minAge?: number;
  price: number;
  annualUpkeep: number;
  annualMoraleBonus: number;
  annualIncomeBonus?: number;
  statBonus?: StatModifiers;
  description: string;
}

export interface PetTemplate {
  id: string;
  name: string;
  species: string;
  minAge?: number;
  price: number;
  annualUpkeep: number;
  moraleBonus: number;
  combatBonus: number;
  lifespan: number;
  description: string;
}

export interface OwnedPetRecord {
  id: string;
  templateId: string;
  name: string;
  species: string;
  age: number;
  maxLifespan: number;
  happiness: number;
  health: number;
  annualUpkeep: number;
  moraleBonus: number;
  combatBonus: number;
}

export interface EducationProgram {
  id: string;
  name: string;
  minAge: number;
  years: number;
  cost: number;
  salaryBonusPct: number;
  requiresForceSensitive?: boolean;
  statBonus: StatModifiers;
  description: string;
}

export interface ActiveEducationState {
  programId: string;
  programName: string;
  yearsRemaining: number;
  totalYears: number;
}

export interface GalacticMarketSecurity {
  id: string;
  ticker: string;
  name: string;
  sector: string;
  basePrice: number;
  volatility: number;
  dividendYield: number;
  description: string;
}

export interface PortfolioHolding {
  shares: number;
  avgCost: number;
}

export interface EndgameProject {
  id: string;
  name: string;
  category: string;
  minAge?: number;
  cost: number;
  minRankTier: number;
  requiresForceSensitive?: boolean;
  annualIncome: number;
  legacyPoints: number;
  statBonus: StatModifiers;
  description: string;
}

export interface LifeRibbonDef {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export type RelationshipInteractionType =
  | 'gift'
  | 'compliment'
  | 'deep_talk'
  | 'argue'
  | 'ask_loan'
  | 'breakup'
  | 'mentor_child'
  | 'seek_advice';

export interface LoadEraDataOptions {
  basePath?: string;
  fetcher?: (url: string) => Promise<unknown>;
  forceReload?: boolean;
}

export type LoadEraJobsOptions = LoadEraDataOptions;

export interface CompanionTemplate {
  name: string;
  role: string;
  species: string;
}

export interface LifeData {
  activities: LifeActivity[];
  assets: LifeAsset[];
  companionPool: CompanionTemplate[];
  pets?: PetTemplate[];
  educationPrograms?: EducationProgram[];
  galacticMarket?: GalacticMarketSecurity[];
  endgameProjects?: EndgameProject[];
  ribbons?: LifeRibbonDef[];
}

export type ActivityCategory =
  | 'mind_body'
  | 'cantina_gambling'
  | 'underworld_heat'
  | 'social_status';

export interface ActivityStatEffects {
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  forceLevel?: number;
  forceAlignment?: number;
  faction_rep?: number;
  galactic_heat?: number;
  clear_minor_rivalries?: number;
}

export interface ActivityGamblingConfig {
  type: 'sabacc' | 'podrace' | 'dejarik' | 'fence';
  min_payout: number;
  max_payout: number;
  stat: 'intellect' | 'charisma' | 'combat';
}

export interface ActivityData {
  id: string;
  name: string;
  category: ActivityCategory;
  cost: number;
  required_service: string | null;
  max_per_year: number;
  min_age?: number;
  max_age?: number;
  stat_effects: ActivityStatEffects;
  risk_chance: number;
  risk_credits_loss?: number;
  gambling?: ActivityGamblingConfig;
  description: string;
}

export interface ActivityEligibilityResult extends EligibilityResult {
  completedThisYear: boolean;
  usedThisYear: number;
  maxPerYear: number;
  serviceAvailable: boolean;
  missingService: string | null;
  currentPlanetName: string;
  ageLocked: boolean;
  insufficientCredits: boolean;
}

export interface PerformActivityResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'win' | 'loss' | 'risk' | 'blocked';
  message: string;
  creditsDelta?: number;
}

export type LoreCategory =
  | 'eras'
  | 'battles_legends'
  | 'factions'
  | 'worlds'
  | 'force_traditions'
  | 'species_tech'
  | 'galactic_society'
  | 'underworld';

export interface LoreEntry {
  id: string;
  title: string;
  category: LoreCategory;
  subtitle: string;
  eraIds?: string[];
  factionIds?: string[];
  planetIds?: string[];
  speciesIds?: string[];
  tags?: string[];
  requiresForceSensitive?: boolean;
  summary: string;
  body: string;
  keyFigures: string[];
}

export interface GameCatalog {
  eras: EraData[];
  factions: FactionData[];
  jobs: JobData[];
  events: EventData[];
  transitions: EraTransition[];
  planets: PlanetData[];
  starships: StarshipData[];
  forcePowers: ForcePowerData[];
  careerMilestones: CareerMilestoneData[];
  activities: ActivityData[];
  crimes: CrimeSidegig[];
  prisonsByEra: Record<string, PrisonFacility>;
  minigames: MinigameCatalogData;
  life: LifeData;
  lore?: LoreEntry[];
  dailyLife?: DailyLifeCatalogData;
  frontier?: FrontierCatalogData;
  decreeDoctrines?: DecreeDoctrineDef[];
  underworldRoutes?: UnderworldRouteDef[];
  elections?: ElectionCatalogData;
}

export interface CharacterStats {
  health: number;
  morale: number;
  intellect: number;
  combat: number;
  charisma: number;
}

export interface CareerHistoryEntry {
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

export interface CharacterState {
  dock?: import('./dockside').Dockside;
  familyTrait?: import('./commandAndKin').Trait;
  commission?: import('./commandAndKin').Path;
  dispatches?: import('./commandAndKin').Dispatch[];
  fieldHistory?: {id:string; choice:'aid'|'record';year:number;closed?:boolean}[];
  designatedHeirId?: string;
  apprenticeship?: import('./fieldNotes').Apprenticeship;
  lastBudget?: { year:number; expected:number; actual:number; recurring:number; shipment:number; events:number };
  destinies?: import('./destinies').Destinies;
  lastLight?: import('./lastLight').Rescue;
  legends?: import('./legendStories').Legends;
  farshore?: import('./farshore').Sector;
  winds?: import('./regions').Winds;
  bloodlines?: import('./bloodlines').Bloodlines;
  odyssey?: import('./odyssey').Odyssey;
  station?: import('./starhaven').Station;
  signal?: import('./ghostSignal').Signal;
  homecoming?: import('./homecoming').Homecoming;
  horizons?: import('./horizonAtlas').Horizons;
  frontlines?: import('./frontlines').Frontlines;
  beacon?: import('./beacon').Beacon;
  mail?: import('./letters').Mail;
  serviceRecord?: import('./serviceRecord').ServiceRecord;
  afterlight?: import('./afterlight').FlightLog;
  world?: import('./livingWorld').World;
  livingGalaxy5?: import('./livingGalaxy5').LivingGalaxy5State;
  lastingScars?: LastingScarRecord[];
  pendingCourtMartial?: PendingCourtMartialNotice | null;
  pendingAssetBuybacks?: PendingAssetBuyback[];
  outerRimAlias?: OuterRimAliasRecord | null;
  activeMarriagePact?: ActiveMarriagePact | null;
  forceChildDecisions?: Record<string, ForceChildDecisionRecord>;
  senateCoalitionMeasures?: ActiveSenateCoalitionMeasure[];
  expansionPackState?: ExpansionPackProgressState;
  eraPrologueDecisions?: Record<string, EraPrologueDecisionRecord>;
  pinnedTodayGoalId?: TodayGoalId | null;
  version: number;
  id: string;
  name: string;
  gender?: CharacterGender;
  speciesId: string;
  speciesName: string;
  homeworld: string;
  birthPlanetId?: string;
  currentPlanetId: string;
  eraId: string;
  currentYear: number;
  age: number;
  /** Active temporary era-cycle event applied at the end of an age-up cycle (reverts on expiration) */
  activeTempEvent?: ActiveTempEraEvent | null;
  lifespanMin: number;
  lifespanMax: number;
  alive: boolean;
  causeOfDeath: string | null;
  factionId: string;
  factionRep: Record<string, number>;
  stats: CharacterStats;
  credits: number;
  peakCredits: number;
  forceSensitive: boolean;
  forceLevel: number;
  /** -100 (Dark) to +100 (Light) */
  forceAlignment: number;
  learnedForcePowerIds: string[];
  currentJobId: string | null;
  yearsInCurrentJob: number;
  /** Highest career rank tier unlocked via promotion (starts at 1; applications are capped at this tier) */
  highestRankTier?: number;
  /** Active retirement record & annual pension when the character has retired */
  retirement?: RetirementState | null;
  careerHistory: CareerHistoryEntry[];
  ownedAssetIds: string[];
  ownedStarshipIds: string[];
  unlockedMilestoneIds: string[];
  ownedUniqueGear: UnlockedMilestoneItem[];
  relationships: RelationshipRecord[];
  actionsRemaining: number;
  maxActionsPerYear: number;
  /** Unified yearly AP allowances, overtime tracking, bonus refill cap, and repeat-usage counts; resets on ageUp */
  annualApLedger?: AnnualApLedger;
  triggeredUniqueEvents: string[];
  triggeredMilestones: string[];
  triggeredTransitions: string[];
  pendingTransitionId: string | null;
  pendingCareerMilestoneId: string | null;
  pendingEventId: string | null;
  /** Queued promotion offer computed during Age Up when the character qualifies for the next rank tier */
  pendingPromotionOffer?: PendingPromotionOffer | null;
  /** Persisted payload for dynamically generated procedural events so page reloads never soft-lock */
  pendingProceduralEvent?: EventData | null;
  prison: PrisonState | null;
  criminalRecord: number;
  /** 0-100: Scandal & ethics exposure risk accumulated from bribes and schemes */
  politicalCorruption: number;
  /** 0-60: Political leverage & promotion odds boost earned via campaigning/lobbying */
  politicalPromotionBoost: number;
  /** 0-100: Galactic bounty & authority heat accumulated from underworld/illegal actions */
  galactic_heat: number;
  /** Tracks how many times each data/activities.json activity was completed this year; resets on ageUp */
  activities_this_year: Record<string, number>;
  /** Dynasty generation counter (1 for founders, 2 for child, etc.) */
  generation?: number;
  /** Family surname carried across generations */
  dynastyName?: string;
  /** Legacy record of the parent if continuing as a child */
  parentSummary?: ParentLegacySummary | null;
  /** BitLife & Endgame Expansion Fields */
  completedEducationIds?: string[];
  activeEducation?: ActiveEducationState | null;
  ownedPets?: OwnedPetRecord[];
  portfolio?: Record<string, PortfolioHolding>;
  marketPrices?: Record<string, number>;
  ownedEndgameProjectIds?: string[];
  unlockedRibbonIds?: string[];
  crimeNotoriety?: number;
  prisonGang?: string | null;
  memoirsPublished?: boolean;
  originId?: CharacterOriginId;
  originName?: string;
  minigameStats?: MinigameStatsRecord;
  /** 0-100: Promotion merit points earned from duty minigames, directives, and heroic service (reduces tenure surcharge) */
  promotionMerit?: number;
  /** Tier-scaled galactic authority & procedural Canon/Legends alternate timeline state */
  galacticState?: GalacticTimelineState;
  /** Persistent Rivals & Bounty Hunters tracking the character */
  rivals?: RivalRecord[];
  /** Recruited Starship Crew specialists providing passive ship/stat/heat bonuses */
  shipCrew?: OwnedCrewRecord[];
  /** Multi-year branching story arcs currently underway */
  activeStoryArcs?: ActiveStoryArcState[];
  /** Completed multi-year story arc IDs */
  completedStoryArcIds?: string[];
  /** Active Dynasty Heirloom ID selected at character creation */
  heirloomId?: string | null;
  /** Individualized stat potential ceilings and growth multipliers rolled at character start */
  statProfile?: StatGrowthProfile;
  /** Fractional progress carried over between scaled stat gains */
  statProgress?: Partial<Record<TrainableStatKey, number>>;
  /** Effective trainable attribute points gained during the current galactic year (for training fatigue) */
  annualStatGains?: Partial<Record<TrainableStatKey, number>>;
  /** Master & Apprentice lineage state (cap breakthroughs & Padawan/Apprentice mentoring) */
  mentorship?: MentorshipState;
  /** Planetary Trade & Contraband smuggling cargo manifest */
  tradeManifest?: TradeManifestState;
  /** Personal Stronghold headquarters & modular wing upgrades */
  stronghold?: StrongholdState | null;
  /** Equipped loadout gear, cybernetics (with Force cap tradeoff), and Kyber crystals */
  loadout?: CharacterLoadoutState;
  /** Installed per-starship hardware refits */
  shipUpgradesByShipId?: Record<string, StarshipUpgradeId[]>;
  /** Dynamic multi-year planetary sieges & shifting map control fronts */
  activeSieges?: SectorSiegeRecord[];
  /** Parent Hall of Fame entry ID when continuing as an heir (used to build the Dynasty Family Tree) */
  parentEntryId?: string | null;
  /** Rolling archive of past-turn Holo-Net News dispatches and random galactic event headlines */
  holoNetNews?: HoloNetNewsItem[];
  /** Selected civilian housing tier impacting annual upkeep, morale, and charisma */
  housingTierId?: HousingTierId;
  /** Everyday Star Wars living state (routine, roommate, hobbies, festivals, annual scenes, weddings) */
  dailyLife?: DailyLifeState;
  frontier?: FrontierState;
  /** Selected youth / academy study focus during ages 6-17 */
  youthTrackId?: YouthTrackId | null;
  /** Interactive Ages 0-16 childhood & coming-of-age journey state (keepsakes, clubs, capers, reflex drills, rites) */
  youthJourney?: {
    firstKeepsakeId: string | null;
    clubId: string | null;
    focusTrackId?: YouthFocusTrackId | null;
    treasures: string[];
    completedCaperIds: string[];
    caperPlayedAge: number | null;
    drillPlayedAge: number | null;
    drillBestTier: 'none' | 'standard' | 'silver' | 'gold';
    drillYearTier?: 'none' | 'standard' | 'silver' | 'gold';
    lastDrillGameId?: 'reflex_pulse' | 'holocron_memory' | 'holo_targets' | 'datapad_slicing' | null;
    drillWins: number;
    riteCompletedId: string | null;
    riteBadgeTitle: string | null;
    youthGraduation?: {
      graduatedAge: number;
      graduatedYear: number;
      honorsTitle: string;
      meritHeadStart: number;
      bonusCredits: number;
      summary: string;
    } | null;
  };
  /** Spouse occupation & annual household income contribution */
  spouseCareer?: SpouseCareerInfo | null;
  /** Active organic injury or chronic wound eligible for Bacta Therapy or Cybernetic Prosthetic */
  activeInjury?: ActiveInjuryState | null;
  /** Inherited starting rank tier granted by a parent's Tier 14+ Dynastic Heir Investiture or Succession Law */
  heirAppointedTier?: number;
  /** Enacted Tier 18–20 binding Dynastic Succession Law */
  dynasticSuccessionLaw?: DynasticSuccessionLawId | null;
  /** Mythic Sovereign actions already enacted this year */
  mythicActionsUsedThisYear?: MythicSovereignActionId[];
  /** Exclusive Sovereignty Statecraft actions already enacted this year */
  sovereigntyActionsUsedThisYear?: SovereigntyStatecraftActionId[];
  /** Multi-year cooldowns for Sovereignty Statecraft actions (actionId -> earliest next year) */
  sovereigntyActionCooldowns?: Record<string, number>;
  /** Military Space (Navy) & Ground (Army) tactical combat record and medals */
  militaryCombat?: MilitaryCombatState;
  /** Galactic year of the most recently resolved yearly Galactic Opportunity micro-encounter */
  lastOpportunityYear?: number;
  /** Jedi Trials, Sith Rule of Two hierarchy, and Inquisitorius Scrutiny & Hidden Path survival state */
  forcePathState?: ForcePathState;
  /** Interactive Galactic Senate & Imperial Moff Council legislative floor state */
  senateChamberState?: SenateChamberState;
  /** High-ranking political & senatorial Diplomatic Summit & Treaty Negotiation state */
  diplomaticSummitState?: DiplomaticSummitState;
  /** Personal Droid Workshop units that retain unwiped memory across generations */
  customDroids?: CustomDroidRecord[];
  /** Exotic Star Wars creatures tamed across planets */
  tamedCreatures?: TamedCreatureRecord[];
  /** Owned Cantinas, Sabacc Casinos, Drydocks, and Syndicate Refineries */
  ownedVenues?: OwnedVenueRecord[];
  /** Multi-generation Jedi/Sith Holocron recordings and Ancestor Force Ghost spirits */
  holocronLegacy?: HolocronLegacyState;
  /** #2 Podracing & Swoop Circuit Championship state */
  racingState?: RacingCareerState;
  /** #3 Starfighter Squadron & Capital Flagship Command state */
  fleetCommand?: FleetCommandState;
  /** #4 Bounty Hunters' Guild & Carbonite Quarry Board state */
  bountyGuild?: BountyGuildState;
  /** #5 Secret Identity, Double-Agent Espionage & Fulcrum Network state */
  espionage?: EspionageIdentityState;
  /** #6 Galactic Holodrama Celebrity, Sports & High-Society Fame state */
  celebrity?: CelebrityFameState;
  /** #7 Unknown Regions Cartography & Ancient Artifact Archaeology state */
  archaeology?: ArchaeologyState;
  /** #8 Subordinate Command & Delegation (Tier 3+), High-Level Policy Charters & Conflict Instigation (Tier 6+) */
  commandState?: CommandHierarchyState;
  /** Pre-game family lore prologue generated at character creation */
  familyPrologue?: string;
  /** Pre-game household archetype */
  familyStructure?: FamilyStructureType;
  /** Unified 4-Pillar Galactic Life Expansion state (Crew Loyalty, Sabacc/Rumors, Forge, Force Duels, Bounties, Convoys, Proxy Espionage, Dynasty Vault) */
  expansionState?: GalacticExpansionState;
  /** Major Saga Expansion state (Veteran XCOM Squad, Multi-Stage Planetary Conquest, Loyalty Quests, Grey Force & Mandalorian Creed, Syndicate Heists & Turf, Living Heirlooms & Visual Dynasty Tree) */
  sagaExpansion?: SagaExpansionState;
  /** Emergent Chronicle Archive state (Living Memories, Battle Scars, Delayed Ripples, Hall of Legends) */
  storyEngine?: StoryEngineState;
  /** Personal banking debt, active loans, tax & credit sink history */
  debtState?: DebtAndCreditSinkState;
  /** Dynamic Underworld syndicate smuggling route control & Vigo council standing */
  underworldNetwork?: UnderworldSmugglingState;
  /** Permanent butterfly-effect Star Wars canon divergences enacted by this character or dynasty */
  canonDivergences?: CanonDivergenceRecord[];
  /** Custom forged Mandalorian Beskar Armor set */
  beskarArmorForge?: BeskarArmorBuild | null;
  /** Installed Starship Deck Modules unlocking smuggling, travel, and showdown advantages */
  starshipDeckModules?: StarshipDeckModuleId[];
  /** Lifetime record of 30-second tactical showdowns (Duels, Senate, Blockade Runs, Sabacc) */
  tacticalShowdownStats?: TacticalShowdownStats;
  /** Asynchronous Shadow Galaxy Rivals & imported player legends */
  shadowRivals?: ShadowGalaxyRivalState;
  /** Living Star Wars Companions & Droid Bond system (loyalty, banter, quests, blood-oath shield) */
  livingCompanions?: LivingCompanionSystemState;
  /** Galactic Commodities Exchange cargo hold & lifetime trading stats */
  galacticMarket?: GalacticMarketPortfolio;
  /** Active Lore Codex mastery & historical flashpoints lived through */
  loreMastery?: LoreMasteryState;
  /** Tracked multi-year personal & high-tier galactic decision consequences */
  decisionRipples?: DecisionRippleRecord[];
  /** BitLife Community-inspired Living Galaxy Overhaul state (Night Uni, Colleagues, Military Spec, Regime Decrees, Districts, Steward) */
  livingOverhaul?: LivingGalaxyOverhaulState;
  /** Pinned target career role and snapshot requirements for live qualification tracking */
  pinnedCareerGoal?: PinnedCareerGoal | null;
  /** Configurable annual turn automation preferences executed via Run Routine +1 Yr */
  annualRoutine?: AnnualRoutineConfig;
  trainingFees?: { year: number; credits: number };
  lastAutopilotRun?: {
    characterId: string;
    years: AutopilotYear[];
    pauseReason?: string;
  };
  /** Chronicle Systems: Build-Reactive Blue Options, Fail-Forward, Nemesis Memory Ledger, Transformation Arcs, and Fleet Logistics */
  chronicleSystems?: ChronicleSystemsState;
  /** Reactive Butterfly-Effect Divergence Engine state */
  divergenceEngine?: ReactiveDivergenceState;
  /** Local Offline AI Lore Master transcripts and chronicle plates */
  localLoreMaster?: LocalLoreMasterState;
  /** Founded Legacy Order / Academy / Clan / Syndicate */
  legacyInstitution?: LegacyInstitutionState | null;
  /** Inherited Ancestral Force Echoes & Dark Phantoms */
  ancestralEchoes?: AncestralEchoState;
  /** Interactive Multi-Room Starship Interior & Bulkhead Trophy Wall */
  shipInterior?: ShipInteriorState;
  /** Expanded Everyday Galactic Life (Districts, Higher Education, Sports/Arts, Wills, Courtroom) */
  everydayExpanded?: EverydayExpandedState;
  /** Optional 15-Second Tactile Skill Encounter statistics & auto-resolve preference */
  skillEncounterStats?: SkillEncounterStats;
  /** Multi-tier Galactic Office Election & Appointment Campaign state */
  electionState?: ElectionState;
  /** Real estate portfolio, household furnishings, tenants & domestic activities */
  realEstate?: RealEstateState;
  /** Persistent underworld syndicate rackets & local cantina life */
  underworldCantina?: UnderworldCantinaState;
  /** Persistent planetary standing, homeworld root trait, arrival vignettes, and multi-chapter world storylines */
  worldStory?: WorldStoryState;
  /** Species heritage, languages, plagues/illnesses, vices, mental wellness, wardrobe, epithets, insurance, and deeper family dynamics */
  deepLife?: DeepLifeState;
  /** Custom sandbox & challenge mode rules active for this run */
  lifeLine?: import('./infiniteLives').LifeLine;
  postcards?: import('./immersion').Postcard[];
  affairs?: import('./shadows').Affairs;
  timeline?: import('./butterfly').Timeline;
  sandboxRules?: SandboxRulesConfig;
  /** Active curated Star Wars scenario progress & victory goals */
  activeScenario?: ActiveScenarioProgress | null;
  /** Persistent cross-decade NPC favors, debts, betrayals, spared targets, and alliances */
  npcMemoryLedger?: NpcMemoryEntry[];
  /** Star Wars Ace Pilot & Fleet Commander progression, salvage parts, and equipped combat perks */
  combatProgression?: CombatProgressionState;
  chronicle: ChronicleEntry[];
}

export type AcePerkBranch = 'strike_wing' | 'capital_command' | 'defense_salvage';

export interface AcePerkModifiers {
  damagePct?: number;
  hardpointDamagePct?: number;
  shieldCapacityPct?: number;
  shieldRegenPct?: number;
  cooldownReductionPct?: number;
  cpRateBonus?: number;
  salvageBonusParts?: number;
  bountyCaptureBonusPct?: number;
  lootCreditsBonusPct?: number;
}

export interface AcePerkDef {
  id: string;
  name: string;
  branch: AcePerkBranch;
  xpCost: number;
  salvageCost: number;
  summary: string;
  loreNote: string;
  modifiers: AcePerkModifiers;
}

export interface CombatProgressionState {
  aceXp: number;
  salvageParts: number;
  unlockedPerkIds: string[];
  equippedPerkIds: string[];
  salvageRefits: {
    hullReinforceLevel: number;
    shieldCapacitorLevel: number;
    targetingComputerLevel: number;
  };
  battlesWon: number;
  hardpointsDestroyedTotal: number;
  bountiesCapturedAlive: number;
}

export type NpcMemoryKind = 'favor' | 'debt' | 'betrayal' | 'spared' | 'rivalry' | 'alliance';

export interface NpcMemoryEntry {
  id: string;
  npcName: string;
  role: string;
  factionId: string;
  planetId?: string;
  kind: NpcMemoryKind;
  intensity: number;
  originAge: number;
  originYear: number;
  summary: string;
  resolved: boolean;
  lastEchoAge?: number;
  minWaitYears?: number;
  arcStage?: number;
}

export interface NemesisMemoryEntry {
  id: string;
  name: string;
  factionId: string;
  tags: string[];
  encounters: number;
  lastSeenYear: number;
  adaptationNote: string;
}

export interface CharacterScarRecord {
  id: string;
  arcId: string;
  title: string;
  acquiredYear: number;
  origin: string;
  bonusSummary: string;
}

export interface FleetLogisticsState {
  combatReadiness: number;
  mothballed: boolean;
  lastUpkeepPaid: number;
  lastMobilizedYear: number | null;
}

export interface ChronicleSystemsState {
  nemesisLedger: NemesisMemoryEntry[];
  scarsAndTransformations: CharacterScarRecord[];
  fleetLogistics: FleetLogisticsState;
  blueOptionsUsedCount: number;
  failForwardCount: number;
}

export interface PinnedCareerGoal {
  jobId: string;
  title: string;
  factionId: string;
  eraId: string;
  rankTier: number;
  salary: number;
  pinnedYear: number;
  minAge?: number;
  minFactionRep?: number;
  requiredPlanetIds?: string[];
  minStats?: {
    health?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
  };
  forceRequired?: boolean;
  minForceLevel?: number;
  allowedSpecies?: string[];
}

export type AnnualRoutineTrainFocus =
  | 'none'
  | 'weakest'
  | 'intellect'
  | 'combat'
  | 'charisma'
  | 'force';

export type AnnualRoutinePresetId =
  | 'balanced'
  | 'career'
  | 'spacer'
  | 'syndicate'
  | 'youth_growth'
  | 'custom';

export interface AutopilotYear {
  year: number;
  age: number;
  steps: string[];
  actionsSpent: number;
  trainingFees: number;
  creditDelta: number;
  statDeltas: CharacterStats & { forceLevel: number };
}

export interface AnnualRoutineConfig {
  presetId?: AnnualRoutinePresetId;
  autoMedbay: boolean;
  autoFamilyCheckIn: boolean;
  autoWorkShift: boolean;
  autoTrainFocus: AnnualRoutineTrainFocus;
  /** Shared by Autopilot and pinned goal training. Null or absent means unlimited. */
  autoTrainBudget?: number | null;
  autoYouthFocus?: boolean;
  autoHouseholdSteward?: boolean;
  autoShipErrand?: boolean;
  autoRacketCollect?: boolean;
  autoMentorCheckIn?: boolean;
  stopOnEvent?: boolean;
  stopOnLowHealth?: boolean;
  stopOnPromotion?: boolean;
  stopOnRival?: boolean;
}

export interface GalacticOpportunityChoice {
  id: string;
  label: string;
  tag: string;
  costCredits?: number;
  statCheck?: { stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'; threshold: number };
  successText: string;
  failText?: string;
  successEffects: {
    credits?: number;
    health?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    forceLevel?: number;
    forceAlignment?: number;
    factionRep?: number;
  };
  failEffects?: {
    credits?: number;
    health?: number;
    morale?: number;
    factionRep?: number;
  };
}

export interface GalacticOpportunity {
  id: string;
  title: string;
  category: 'commerce' | 'intrigue' | 'force' | 'combat' | 'youth' | 'civic';
  locationLabel: string;
  prompt: string;
  choices: [GalacticOpportunityChoice, GalacticOpportunityChoice];
}

export interface FastForwardResult {
  state: CharacterState;
  yearsAdvanced: number;
  stoppedEarly: boolean;
  stopReason: string;
}

export type HousingTierId =
  | 'spacer_berth'
  | 'sector_apartment'
  | 'core_spire'
  | 'planetary_estate';

export interface HousingTierDefinition {
  id: HousingTierId;
  name: string;
  annualCost: number;
  annualMoraleDelta: number;
  annualCharismaDelta: number;
  minCreditsToLease: number;
  description: string;
}

export type YouthTrackId =
  | 'force_initiate_study'
  | 'cadet_academy'
  | 'core_university'
  | 'outer_rim_hustle';

export interface YouthTrackDefinition {
  id: YouthTrackId;
  name: string;
  subtitle: string;
  annualStatBonus: StatModifiers;
  annualCreditsDelta: number;
  requiresForceSensitive?: boolean;
  description: string;
}

export interface SpouseCareerInfo {
  spouseName: string;
  occupation: string;
  sector: string;
  annualIncome: number;
}

export type MedicalTreatmentOptionId = 'bacta_therapy' | 'cybernetic_prosthetic';

export interface ActiveInjuryState {
  id: string;
  name: string;
  severity: 'moderate' | 'severe';
  sustainedYear: number;
  healthPenalty: number;
  combatPenalty: number;
  description: string;
}

export type MythicSovereignActionId =
  | 'multi_system_concord'
  | 'dynastic_heir_investiture'
  | 'galactic_armada_mobilization'
  | 'oversector_vassal_tribute'
  | 'superweapon_orbital_deterrence'
  | 'galactic_force_conclave'
  | 'transcendent_eternal_pax';

export interface MythicSovereignActionOption {
  id: MythicSovereignActionId;
  title: string;
  subtitle: string;
  minTier: 13 | 14 | 15 | 16 | 17 | 19 | 20;
  tierRoman: 'XIII' | 'XIV' | 'XV' | 'XVI' | 'XVII' | 'XIX' | 'XX';
  costCredits: number;
  unlocked: boolean;
  usedThisYear: boolean;
  lockReason: string | null;
  rewardSummary: string;
}

export type DynasticSuccessionLawId =
  | 'hereditary_primogeniture'
  | 'meritocratic_council'
  | 'force_crucible_trial'
  | 'syndicate_bloodline_pact';

export interface DynasticSuccessionLawOption {
  id: DynasticSuccessionLawId;
  title: string;
  subtitle: string;
  minTier: 18 | 19 | 20;
  tierRoman: 'XVIII' | 'XIX' | 'XX';
  guaranteedHeirTier: number;
  inheritanceVaultBonusPct: number;
  statAffinityLabel: string;
  costCredits: number;
  unlocked: boolean;
  enacted: boolean;
  lockReason: string | null;
}

export type CrisisApproach = 'military' | 'diplomatic' | 'covert';

export interface AlternateEraCrisisCampaign {
  stage: 0 | 1 | 2 | 3;
  maxStages: 3;
  status: 'active' | 'resolved';
  stageLog: string[];
  rewardTitle?: string;
  rewardAssetName?: string;
}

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
}

export interface SaveSlotSummary {
  timelineName?: string;
  slotId: string;
  slotIndex: number;
  label: string;
  isEmpty: boolean;
  updatedAt: string | null;
  characterName?: string;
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
  projectedPayoutCredits: number;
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
  /** Annual passive income/tariff bonus from active trade pacts and coalitions */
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
  bactaStart?: boolean;
  refugeeStart?: boolean;
  stationStart?: boolean;
  signalStart?: boolean;
  redlineStart?: boolean;
  beaconStart?: boolean;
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

export interface MinigameOutcomePayload {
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

// ============================================================================
// SANDBOX EXPANSION SYSTEMS (Mentorship, Planetary Trade, Stronghold,
// Cybernetic Loadouts, Sector Sieges, Starship Refits)
// ============================================================================

export interface MasterCandidateDef {
  id: string;
  name: string;
  title: string;
  species: string;
  specialty: TrainableStatKey;
  requiresForceSensitive?: boolean;
  minAge: number;
  tuitionCost: number;
  capBreakthrough: number;
  loreNote: string;
}

export interface ActiveMasterRecord {
  id: string;
  name: string;
  title: string;
  species: string;
  specialty: TrainableStatKey;
  bond: number;
  trainedYears: number;
  capBonusGranted: number;
  breakthroughUnlocked: boolean;
}

export interface ApprenticeRecord {
  id: string;
  name: string;
  species: string;
  specialty: TrainableStatKey;
  age: number;
  skill: number;
  loyalty: number;
  alignmentTone: 'light' | 'pragmatic' | 'shadow';
  status: 'training' | 'graduated_ally' | 'fallen_rival';
  yearsTrained: number;
}

export type ApprenticeDoctrineId = 'balanced' | 'aggressive' | 'diplomatic' | 'clandestine';

export interface MentorshipState {
  activeMaster: ActiveMasterRecord | null;
  completedMasterIds: string[];
  apprentice: ApprenticeRecord | null;
  capBreakthroughs: Partial<Record<TrainableStatKey, number>>;
  masterStage?: number;
  unlockedManeuvers?: string[];
  apprenticeDoctrine?: ApprenticeDoctrineId;
  apprenticeMissionsDone?: number;
}

export type TradeCommodityId =
  | 'coaxium'
  | 'bacta_vials'
  | 'beskar_ore'
  | 'tibanna_gas'
  | 'spice_ryll'
  | 'kyber_shards';

export interface TradeCommodityDef {
  id: TradeCommodityId;
  name: string;
  basePrice: number;
  unitMass: number;
  contraband: boolean;
  description: string;
}

export interface PlanetCommodityQuote {
  commodityId: TradeCommodityId;
  price: number;
  trend: 'surplus' | 'steady' | 'shortage' | 'blockade_boom';
  deltaPct: number;
}

export interface TradeManifestState {
  cargo: Partial<Record<TradeCommodityId, number>>;
  avgCost: Partial<Record<TradeCommodityId, number>>;
  totalProfitEarned: number;
  smugglingRunsCompleted: number;
}

export type StrongholdId =
  | 'coruscant_spire'
  | 'mandalorian_enclave'
  | 'outer_rim_bastion'
  | 'hidden_temple';

export type StrongholdWingId =
  | 'bacta_suite'
  | 'holocron_archive'
  | 'shadow_relay'
  | 'orbital_hangar';

export interface StrongholdTemplateDef {
  id: StrongholdId;
  name: string;
  planetId: string;
  cost: number;
  annualUpkeep: number;
  annualIncome: number;
  tagline: string;
  description: string;
}

export interface StrongholdWingDef {
  id: StrongholdWingId;
  name: string;
  maxLevel: number;
  baseCost: number;
  annualIncomePerLevel: number;
  annualUpkeepPerLevel: number;
  effectSummary: string;
}

export interface StrongholdState {
  strongholdId: StrongholdId;
  name: string;
  planetId: string;
  foundedYear: number;
  wingLevels: Partial<Record<StrongholdWingId, number>>;
}

export type LoadoutSlotType =
  | 'weapon_relic'
  | 'armor_chassis'
  | 'cyber_implant'
  | 'kyber_crystal';

export interface LoadoutItemDef {
  id: string;
  name: string;
  slot: LoadoutSlotType;
  price: number;
  minAge: number;
  requiresForceSensitive?: boolean;
  isCybernetic?: boolean;
  checkBonuses: Partial<Record<'all' | 'combat' | 'intellect' | 'charisma' | 'forceLevel', number>>;
  capModifiers: Partial<Record<TrainableStatKey, number>>;
  summary: string;
  description: string;
}

export interface CharacterLoadoutState {
  ownedItemIds: string[];
  equippedBySlot: Partial<Record<LoadoutSlotType, string | null>>;
}

export type StarshipUpgradeId =
  | 'hyperdrive_coils'
  | 'deflector_plating'
  | 'smuggling_baffles'
  | 'quad_turrets';

export interface StarshipUpgradeDef {
  id: StarshipUpgradeId;
  name: string;
  price: number;
  summary: string;
  description: string;
}

export interface SectorSiegeRecord {
  id: string;
  planetId: string;
  planetName: string;
  attackerFactionId: string;
  defenderFactionId: string;
  /** 0 (defender routs attackers) to 100 (attacker conquers & flips world) */
  warfrontProgress: number;
  intensity: number;
  blockadeActive: boolean;
  startedYear: number;
  yearsActive: number;
}

export type JediTrialId =
  | 'trial_of_skill'
  | 'trial_of_flesh'
  | 'trial_of_spirit'
  | 'trial_of_insight';

export type JediOrderTitle =
  | 'Youngling'
  | 'Initiate'
  | 'Padawan'
  | 'Jedi Knight'
  | 'Jedi Master'
  | 'Jedi Grand Master';

export type SithRuleRole =
  | 'Uninitiated'
  | 'Sith Acolyte'
  | 'Rule of Two Apprentice'
  | 'Dark Lord of the Sith';

export type ForcePathActionId =
  | 'toggle_conceal_force'
  | 'walk_hidden_path'
  | 'confront_inquisitor'
  | 'attempt_jedi_trial'
  | 'pledge_rule_of_two'
  | 'challenge_sith_master'
  | 'recruit_secret_apprentice';

export interface ForcePathState {
  /** 0-100: Imperial Inquisitorius / Sith Hunter / Jedi Watchman detection meter during hostile eras */
  inquisitorScrutiny: number;
  /** True when the Force user is actively masking their signature (-18 scrutiny/yr, lowers open Force gains slightly) */
  concealedSignature: boolean;
  completedJediTrialIds: JediTrialId[];
  jediOrderTitle: JediOrderTitle | null;
  sithRuleRole: SithRuleRole | null;
  sithMasterName: string | null;
  secretApprenticeName: string | null;
  inquisitorsDefeated: number;
  hiddenPathSavedCount: number;
}

export type SenateLobbyActionId =
  | 'persuade_delegation'
  | 'bribe_bloc'
  | 'coerce_rivals'
  | 'toggle_stance'
  | 'call_roll_vote';

export interface SenateLawPolicyEffects {
  salaryPct?: number;
  militarySalaryPct?: number;
  taxCostPct?: number;
  travelFarePct?: number;
  annualHeatDelta?: number;
  underworldHeatDelta?: number;
  inquisitorScrutinyDelta?: number;
  forceTrainingRiskDelta?: number;
  moraleAnnualDelta?: number;
  annualStipendDelta?: number;
  campaignScandalRiskDelta?: number;
}

export type SenateLawApplicabilityScope =
  | 'all_citizens'
  | 'military_and_underworld'
  | 'force_sensitives'
  | 'political_and_civic'
  | 'travelers_and_merchants';

export interface EnactedSenateLaw {
  id: string;
  lawKey: string;
  title: string;
  chamberName: string;
  source: 'senate_floor' | 'draft_legislation';
  category: SenateBillRecord['category'];
  enactedYear: number;
  expiresYear: number;
  durationYears: number;
  scope: SenateLawApplicabilityScope;
  appliesToLabel: string;
  effectSummary: string;
  effects: SenateLawPolicyEffects;
}

export interface ActiveSenateLawImpactItem {
  law: EnactedSenateLaw;
  yearsRemaining: number;
  appliesToPlayer: boolean;
  applicabilityNote: string;
}

export interface ActiveSenatePolicySummary {
  activeLaws: ActiveSenateLawImpactItem[];
  applicableCount: number;
  salaryPct: number;
  taxCostPct: number;
  travelFarePct: number;
  annualHeatDelta: number;
  inquisitorScrutinyDelta: number;
  forceTrainingRiskDelta: number;
  moraleAnnualDelta: number;
  annualStipendDelta: number;
  campaignScandalRiskDelta: number;
  highlights: string[];
}

export interface SenateBillRecord {
  id: string;
  title: string;
  chamberName: string;
  category: 'military' | 'taxation' | 'force_oversight' | 'superproject' | 'executive';
  sponsorFactionId: string;
  summary: string;
  /** 0-100: Current projected Aye vote share in the chamber (passes at >= 51%) */
  supportPct: number;
  /** Whether the player is campaigning for Aye ('aye') or Nay ('nay') */
  playerStance: 'aye' | 'nay';
  lobbyActionsThisBill: number;
  introducedYear: number;
  ayeEffectSummary: string;
  nayEffectSummary: string;
  ayeLawSummary?: string;
  nayLawSummary?: string;
}

export interface SenateVoteHistoryEntry {
  billId: string;
  title: string;
  year: number;
  passed: boolean;
  finalSupportPct: number;
  playerStance: 'aye' | 'nay';
  playerWonVote: boolean;
}

export interface SenateChamberState {
  activeBill: SenateBillRecord | null;
  billsPassedCount: number;
  billsDefeatedCount: number;
  annualSenateStipendBonus: number;
  history: SenateVoteHistoryEntry[];
  activeLaws?: EnactedSenateLaw[];
}

// ============================================================================
// PERSONAL DROID WORKSHOP & EXOTIC STAR WARS CREATURES
// ============================================================================

export type CustomDroidModelId =
  | 'astromech_r_series'
  | 'protocol_3po'
  | 'assassin_hk_ig'
  | 'explorer_bd_unit'
  | 'med_21b_surgical';

export type DroidTaskId =
  | 'slice_terminal'
  | 'starship_overhaul'
  | 'tactical_sweep'
  | 'diplomatic_protocol';

export interface CustomDroidRecord {
  id: string;
  designation: string;
  modelId: CustomDroidModelId;
  modelName: string;
  chassisClass: string;
  rescueMarks?: number;
  markLevel: 1 | 2 | 3;
  personalityQuirk: string;
  memoryYearsIntact: number;
  inheritedFromGeneration: number;
  annualDividend: number;
  passiveBonusLabel: string;
  lastTaskYear?: number;
}

export type ExoticCreatureSpeciesId =
  | 'loth_cat'
  | 'tooka'
  | 'voorpak'
  | 'massiff_tracker'
  | 'blurrg_mount'
  | 'juvenile_rancor';

export interface TamedCreatureRecord {
  id: string;
  name: string;
  speciesId: ExoticCreatureSpeciesId;
  speciesName: string;
  homeworld: string;
  bondLevel: number;
  moraleBonus: number;
  combatBonus: number;
  charismaBonus: number;
  annualUpkeep: number;
  lastBondYear?: number;
}

// ============================================================================
// CANTINA BUSINESS & CRIMINAL SYNDICATE VENUE EMPIRE
// ============================================================================

export type VenueTypeId =
  | 'spaceport_cantina'
  | 'nar_shaddaa_casino'
  | 'corellian_drydock'
  | 'spice_bacta_refinery';

export type VenueOperatingPolicy = 'legitimate' | 'high_roller' | 'shadow_front';

export type VenueActionId = 'upgrade_security' | 'cycle_policy' | 'host_special_event';

export interface OwnedVenueRecord {
  id: string;
  name: string;
  typeId: VenueTypeId;
  planet: string;
  securityTier: 1 | 2 | 3;
  operatingPolicy: VenueOperatingPolicy;
  baseAnnualProfit: number;
  lastEventYear?: number;
}

// ============================================================================
// FORCE GHOST & HOLOCRON LEGACY SYSTEM (MULTI-GENERATION DYNASTY)
// ============================================================================

export type HolocronTradition = 'jedi' | 'sith' | 'unaligned';

export type HolocronActionId =
  | 'record_personal_holocron'
  | 'attune_force_ghost'
  | 'study_holocron'
  | 'commune_ancestor_ghost';

export interface HolocronArtifactRecord {
  id: string;
  title: string;
  creatorName: string;
  creatorGeneration: number;
  tradition: HolocronTradition;
  recordedPowerIds: string[];
  wisdomBonus: number;
  chaptersRecorded: number;
  createdYear: number;
}

export interface ForceGhostSpiritRecord {
  ancestorName: string;
  ancestorGeneration: number;
  tradition: HolocronTradition;
  forceLevelAtPassing: number;
  masteredPowerIds: string[];
  epitaph: string;
}

export interface HolocronLegacyState {
  personalHolocron?: HolocronArtifactRecord;
  inheritedHolocrons: HolocronArtifactRecord[];
  attunedForceGhost: boolean;
  ghostTradition?: HolocronTradition;
  ancestorGhost?: ForceGhostSpiritRecord;
  lastCommuneYear?: number;
}

// ============================================================================
// #2 PODRACING & SWOOP CIRCUIT CHAMPIONSHIP
// ============================================================================

export type RacerVehicleClass = 'podracer' | 'swoop';
export type RacerUpgradePart = 'engine' | 'cooling' | 'steering';

export interface OwnedRacerRecord {
  chassisId: string;
  name: string;
  vehicleClass: RacerVehicleClass;
  baseSpeed: number;
  engineLevel: number;
  coolingLevel: number;
  steeringLevel: number;
  inheritedFromGeneration?: number;
}

export interface RacingCareerState {
  ownedRacer: OwnedRacerRecord | null;
  racesEntered: number;
  wins: number;
  podiums: number;
  championshipTrophies: string[];
  lastRaceYear?: number;
  /** Paid Redline entry, valid only during lastRaceYear. */
  liveCircuit?: string;
  bestTimes?: Record<string, number>;
}

// ============================================================================
// #3 STARFIGHTER SQUADRON & CAPITAL FLAGSHIP COMMAND
// ============================================================================

export type FleetCategory = 'starfighter_squadron' | 'capital_flagship';
export type FleetShipClass =
  | 'starfighter_squadron'
  | 'corvette'
  | 'frigate'
  | 'cruiser'
  | 'carrier'
  | 'capital_flagship';

export type FleetOperationId =
  | 'sector_patrol'
  | 'convoy_escort'
  | 'corsair_interdiction'
  | 'deep_recon_sweep'
  | 'fleet_strike';

export type FleetLoadoutSlot = 'weapons' | 'defenses' | 'flightDeck';

export type FleetOfficerRole =
  | 'tactician'
  | 'wing_commander'
  | 'chief_engineer'
  | 'boarding_captain';

export type FleetPatrolDirectiveId =
  | 'standby_reserve'
  | 'trade_guard'
  | 'anti_piracy_sweep'
  | 'escort_charter'
  | 'blockade_duty';

export type FleetBattleTheaterId =
  | 'pirate_armada_clash'
  | 'planetary_blockade_assault'
  | 'orbital_shipyard_raid'
  | 'contested_sector_siege';

export type FleetBattleManeuverId =
  | 'hyper_ambush'
  | 'long_range_salvo'
  | 'fighter_screen'
  | 'formation_doctrine'
  | 'focus_flagship'
  | 'ion_boarding_run'
  | 'full_broadside'
  | 'prize_capture_push'
  | 'tactical_withdrawal';

export interface FleetEscortShip {
  id: string;
  hullId: string;
  name: string;
  hullName: string;
  shipClass: FleetShipClass;
  category: FleetCategory;
  power: number;
  integrity: number; // 0-100
  annualUpkeep: number;
  acquiredVia: 'purchased' | 'requisitioned' | 'captured';
  eraAcquired: string;
}

export interface FleetOfficerRecord {
  id: string;
  templateId: string;
  name: string;
  species: string;
  role: FleetOfficerRole;
  roleLabel: string;
  traitName: string;
  rank: 1 | 2 | 3 | 4; // 1=Ensign, 2=Lieutenant, 3=Commander, 4=Commodore
  xp: number;
  battlesFought: number;
  hireCost: number;
  annualSalary: number;
  combatPowerBonus: number;
  tacticalEdgeBonus: number;
  readinessRetentionPct: number;
  repairDiscountPct: number;
  captureChanceBonus: number;
  patrolIncomePct: number;
  upkeepDiscountPct: number;
}

export interface FleetLoadoutState {
  weapons: string | null;
  defenses: string | null;
  flightDeck: string | null;
  ownedIds: string[];
}

export interface FleetPatrolState {
  directiveId: FleetPatrolDirectiveId;
  sectorName: string;
  lastPatrolYear?: number;
}

export interface FleetBattleLogEntry {
  phase: 1 | 2 | 3;
  maneuverLabel: string;
  summary: string;
  edgeDelta: number;
  integrityDelta: number;
  enemyDelta: number;
}

export interface FleetPrizeOffer {
  hullId: string;
  hullName: string;
  shipClass: FleetShipClass;
  category: FleetCategory;
  power: number;
  annualUpkeep: number;
  salvageCredits: number;
  enemyCallsign: string;
}

export interface FleetActiveBattleState {
  id: string;
  theaterId: FleetBattleTheaterId;
  theaterTitle: string;
  sectorName: string;
  enemyCallsign: string;
  enemyCommander: string;
  enemyHullId: string;
  enemyHullName: string;
  phase: 1 | 2 | 3 | 4; // 4 = resolved awaiting prize/close
  fleetIntegrity: number; // 0-100
  enemyStrength: number; // 0-100
  tacticalEdge: number; // -50 to +50
  boardingProgress: number; // 0-100
  outcome?: 'victory' | 'retreat' | 'defeat';
  creditsEarned?: number;
  repEarned?: number;
  prizeOffer?: FleetPrizeOffer | null;
  prizeResolved?: boolean;
  log: FleetBattleLogEntry[];
}

export interface FleetBattleRecordStats {
  sortiesWon: number;
  majorBattlesWon: number;
  shipsCaptured: number;
}

export interface FleetCommandState {
  hullId: string;
  hullName: string;
  callsign: string;
  category: FleetCategory;
  wingmenCount: number;
  maxWingmen: number;
  upgradeLevel: 1 | 2 | 3;
  readiness: number;
  annualUpkeep: number;
  missionsCompleted: number;
  eraCommissioned: string;
  inheritedFromGeneration?: number;
  lastMissionYear?: number;
  // Expanded Path Fleet Command fields (optional for seamless legacy save migration)
  escortShips?: FleetEscortShip[];
  officers?: FleetOfficerRecord[];
  officerRecruitPool?: FleetOfficerRecord[];
  lastOfficerRefreshYear?: number;
  loadouts?: FleetLoadoutState;
  patrol?: FleetPatrolState;
  activeBattle?: FleetActiveBattleState | null;
  lastMajorBattleYear?: number;
  battleStats?: FleetBattleRecordStats;
}

// ============================================================================
// #4 BOUNTY HUNTERS' GUILD & CARBONITE QUARRY BOARD
// ============================================================================

export type BountyGuildRank =
  | 'Initiate'
  | 'Tracker'
  | 'Licensed Hunter'
  | 'Guild Master'
  | 'Mythosaur Legend';

export type BountyDeliveryMode = 'warm_carbonite' | 'cold_disintegration';

export interface BountyContractRecord {
  id: string;
  targetName: string;
  targetSpecies: string;
  targetRole: string;
  planetName: string;
  difficulty: number;
  warmPayout: number;
  coldPayout: number;
  trackingStage: number; // 0 = Unstarted/Trail, 1 = Sighted, 2 = Cornered (ready to resolve)
  issuerLabel: string;
}

export interface BountyGuildState {
  isMember: boolean;
  guildStanding: number;
  guildRank: BountyGuildRank;
  completedWarm: number;
  completedCold: number;
  activeContract: BountyContractRecord | null;
  availableBoard: BountyContractRecord[];
  lastBoardRefreshYear?: number;
}

// ============================================================================
// #5 SECRET IDENTITY, DOUBLE-AGENT ESPIONAGE & FULCRUM NETWORK
// ============================================================================

export type SecretHandlerId =
  | 'rebel_fulcrum'
  | 'cis_shadow_intel'
  | 'isb_sleeper_cell'
  | 'hutt_informant_ring'
  | 'jedi_shadow_watch';

export type EspionageOpId =
  | 'leak_classified_intel'
  | 'sabotage_supply_line'
  | 'siphon_black_budget'
  | 'reinforce_cover';

export interface EspionageIdentityState {
  active: boolean;
  codename: string;
  handlerId: SecretHandlerId;
  handlerName: string;
  coverIntegrity: number; // 0..100
  opsCompleted: number;
  creditsSiphoned: number;
  compromised: boolean;
  lastOpYear?: number;
}

// ============================================================================
// #6 GALACTIC HOLODRAMA CELEBRITY, SPORTS & HIGH-SOCIETY FAME
// ============================================================================

export type CelebrityVentureId =
  | 'holodrama_role'
  | 'huttball_match'
  | 'shockboxing_bout'
  | 'coruscant_gala';

export type CelebritySponsorshipId =
  | 'corellian_engineering'
  | 'sorosuub_luxury'
  | 'coruscant_opera_patron'
  | 'holonet_prime_brand';

export interface CelebrityFameState {
  fame: number; // 0..100
  holoNetFollowers: number;
  specialty: string;
  activeSponsorshipId: CelebritySponsorshipId | null;
  productionsCompleted: number;
  sportsVictories: number;
  galasHosted: number;
  lastVentureYear?: number;
}

// ============================================================================
// #7 UNKNOWN REGIONS CARTOGRAPHY & ANCIENT ARTIFACT ARCHAEOLOGY
// ============================================================================

export type UnknownSectorId =
  | 'csilla_fringe'
  | 'lehon_rakatan'
  | 'zeffo_tombs'
  | 'wild_space_spurs'
  | 'exegol_outer_veil';

export interface ExcavatedRelicRecord {
  id: string;
  relicDefId: string;
  name: string;
  originCulture: string;
  passiveBonusLabel: string;
  statKey: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
  statBonus: number;
  museumValue: number;
  discoveredYear: number;
  discoveredGeneration: number;
}

export interface ArchaeologyState {
  chartedHyperlanes: number;
  expeditionsCompleted: number;
  ownedRelics: ExcavatedRelicRecord[];
  relicsDonated: number;
  lastExpeditionYear?: number;
}

// ============================================================================
// #8 SUBORDINATE DELEGATION (TIER 3+), HIGH-LEVEL POLICIES & CONFLICTS (TIER 6+)
// ============================================================================

export type SubordinateDelegationTask =
  | 'duty_merit'
  | 'logistics_revenue'
  | 'counter_intel'
  | 'security_patrol'
  | 'tactical_training';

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

export type CareerPathMilestoneTier = 1 | 3 | 6 | 10 | 12 | 15 | 18 | 20;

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
}

export interface RegimeStabilitySummary {
  controlledPlanetsCount: number;
  totalPlanetsCount: number;
  hegemonyPct: number;
  isPreservedRegime: boolean;
  isSupremeSovereign: boolean;
  canFortifySector: boolean;
  fortifyCost: number;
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

export interface LorePerkDefinition {
  id: string;
  title: string;
  summary: string;
  requirementLabel: string;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
}

export interface LoreMasterySummary {
  studiedCount: number;
  livedEventsCount: number;
  totalMasteryPoints: number;
  countsByCategory: Record<LoreCategory, number>;
  perks: LorePerkDefinition[];
  unlockedPerks: LorePerkDefinition[];
  eventCheckBonusAll: number;
  historicalCheckBonus: number;
  diplomacyCheckBonus: number;
  forceCheckBonus: number;
  checkpointRiskReduction: number;
  heatDampeningPct: number;
}

export type DecisionRippleScope = 'personal' | 'local' | 'sector' | 'galactic';
export type DecisionRippleTone = 'boon' | 'burden' | 'debt' | 'notoriety' | 'alliance';

export interface PersonalRippleTemplate {
  title: string;
  summary: string;
  delayYears?: number;
  tone: DecisionRippleTone;
  followUpHeadline: string;
  followUpText: string;
  creditsDelta?: number;
  moraleDelta?: number;
  healthDelta?: number;
  heatDelta?: number;
  statBonus?: Partial<Record<'intellect' | 'combat' | 'charisma', number>>;
  factionRepDelta?: Record<string, number>;
}

export interface DecisionRippleRecord {
  id: string;
  title: string;
  summary: string;
  sourceEventId: string;
  sourceEventTitle: string;
  createdYear: number;
  triggerYear: number;
  scope: DecisionRippleScope;
  tone: DecisionRippleTone;
  status: 'pending' | 'resolved';
  followUpHeadline: string;
  followUpText: string;
  creditsDelta?: number;
  moraleDelta?: number;
  healthDelta?: number;
  heatDelta?: number;
  statBonus?: Partial<Record<'intellect' | 'combat' | 'charisma', number>>;
  factionRepDelta?: Record<string, number>;
}

export type DailyRoutineId =
  | 'family_homestead_care'
  | 'youngling_school_rhythm'
  | 'youth_club_schedule'
  | 'dawn_commuter'
  | 'cantina_regular'
  | 'garage_tinkerer'
  | 'holo_night_owl'
  | 'quiet_contemplative';

export type HobbyId =
  | 'swoop_racing'
  | 'sabacc_nights'
  | 'holodramas'
  | 'tinkering';

export type CurfewLevel = 'open' | 'cautious' | 'curfew' | 'martial';

export type DailySceneCategory =
  | 'family_childhood'
  | 'checkpoint_law'
  | 'street_encounter'
  | 'cantina_life'
  | 'hobby_moment'
  | 'roommate_home'
  | 'festival_moment';

export type WeddingStyleId = 'intimate_rite' | 'cantina_banquet' | 'planetary_gala';

export interface PlanetLocalDishDef {
  name: string;
  price: number;
  description: string;
  healthDelta: number;
  moraleDelta: number;
}

export interface PlanetDateSpotDef {
  title: string;
  description: string;
  cost: number;
}

export interface PlanetWeddingTraditionDef {
  name: string;
  vowSnippet: string;
  description: string;
}

export interface PlanetNeighborTemplate {
  name: string;
  occupation: string;
  species: string;
}

export interface PlanetLivingProfileData {
  weatherOptions: string[];
  localDish: PlanetLocalDishDef;
  streetSights: string[];
  cantinaName: string;
  dateSpot: PlanetDateSpotDef;
  weddingTradition: PlanetWeddingTraditionDef;
  localCustoms: string;
  neighborNames: PlanetNeighborTemplate[];
}

export interface EraCivicProfileData {
  curfewLevel: CurfewLevel;
  curfewLabel: string;
  patrolPresence: string;
  trendingHoloDrama: string;
  streetMood: string;
}

export interface DailyRoutineDef {
  id: DailyRoutineId;
  name: string;
  tagline: string;
  minAge?: number;
  maxAge?: number;
  annualEffectSummary: string;
  annualDeltas: {
    health?: number;
    morale?: number;
    intellect?: number;
    charisma?: number;
    credits?: number;
    forceIfSensitive?: number;
  };
}

export interface PlanetaryFestivalDef {
  id: string;
  name: string;
  subtitle: string;
  yearMod: number;
  yearOffset: number;
  regions?: string[];
  planetIds?: string[];
  eraIds?: string[];
  cost: number;
  moraleDelta: number;
  affinityDelta: number;
  marketCantinaBoost: number;
  marketCasinoBoost: number;
  marketDrydockBoost: number;
}

export interface HobbyTrackDef {
  id: HobbyId;
  name: string;
  subtitle: string;
  minAge?: number;
  cost: number;
  primaryStat: 'combat' | 'charisma' | 'intellect';
  xpPerSession: number;
  winCredits: number;
  baseMorale: number;
}

export interface DailySceneChoiceEffects {
  credits?: number;
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  reputation?: number;
  heat?: number;
  roommateAffinity?: number;
}

export interface DailySceneChoiceDef {
  id: string;
  label: string;
  creditCost?: number;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma';
    threshold: number;
  };
  successText: string;
  failText: string;
  successEffects: DailySceneChoiceEffects;
  failEffects: DailySceneChoiceEffects;
}

export interface DailySceneDef {
  id: string;
  category: DailySceneCategory;
  title: string;
  prompt: string;
  minAge?: number;
  maxAge?: number;
  requiresCurfew?: CurfewLevel[];
  requiresRoommate?: boolean;
  requiresFestival?: boolean;
  choices: DailySceneChoiceDef[];
}

export interface DailyLifeCatalogData {
  planetProfiles: Record<string, PlanetLivingProfileData>;
  regionFallbacks: Record<string, PlanetLivingProfileData>;
  eraCivicProfiles: Record<string, EraCivicProfileData>;
  housingViews: Record<HousingTierId, string>;
  routines: DailyRoutineDef[];
  festivals: PlanetaryFestivalDef[];
  hobbies: HobbyTrackDef[];
  scenes: DailySceneDef[];
}

export interface WeddingRecord {
  year: number;
  partnerName: string;
  planetName: string;
  traditionName: string;
  styleId: WeddingStyleId;
}

export interface DailyLifeState {
  routineId: DailyRoutineId;
  roommateRelationshipId: string | null;
  hobbyMastery: Record<HobbyId, number>;
  resolvedSceneYear: number | null;
  lastSceneSummary: string | null;
  lastMealYear: number | null;
  lastFestivalYear: number | null;
  lastHobbyYear: number | null;
  lastDateYear: number | null;
  lastNeighborYear: number | null;
  weddingHistory: WeddingRecord[];
}

// ============================================================================
// THE LIVING FRONTIER — STARSHIP HOME, HYPERSPACE VOYAGES, SMUGGLING,
// SHADOW RELIC AUCTIONS, PERSONAL STORY ARCS & ECONOMY HISTORY
// ============================================================================

export type CabinAmenityId =
  | 'dejarik_lounge'
  | 'smuggler_hold'
  | 'bacta_bunk'
  | 'tinker_bench';

export type HyperlaneRouteId = 'safe_core' | 'rim_shortcut' | 'shadow_run';

export type PersonalArcCastSlot = 'roommate' | 'parent' | 'partner' | 'rival' | 'crew';

export interface CabinAmenityDef {
  id: CabinAmenityId;
  name: string;
  cost: number;
  subtitle: string;
  effectSummary: string;
  annualMoraleDelta: number;
  annualHealthDelta: number;
  smugglingEvadeBonus: number;
  transitDiplomacyBonus: number;
  cargoBonus: number;
}

export type FleetFormationId =
  | 'solo_outrider'
  | 'vanguard_wedge'
  | 'convoy_escort_diamond'
  | 'shadow_picket_echelon'
  | 'ackbar_slash'
  | 'marg_sabl_closure';

export interface FleetFormationDef {
  id: FleetFormationId;
  name: string;
  doctrineTag: string;
  subtitle: string;
  effectSummary: string;
  minFleetUnits: number;
  requiresCapitalFlagship?: boolean;
  fleetCombatPowerBonus: number;
  readinessDrainMultiplier: number;
  fleetRewardMultiplier: number;
  fuelFareMultiplier: number;
  encounterChanceDelta: number;
  smugglingPayoutBonusPct: number;
  smugglingEvadeBonus: number;
  transitCombatBonus: number;
  transitDiplomacyBonus: number;
  transitManeuverBonus: number;
  heatDeltaOnRun: number;
}

export interface HyperlaneRouteDef {
  id: HyperlaneRouteId;
  name: string;
  subtitle: string;
  fareMultiplier: number;
  encounterChance: number;
  smugglingBonusPct: number;
  heatDeltaOnRun: number;
}

export interface FrontierChoiceEffects {
  credits?: number;
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  reputation?: number;
  heat?: number;
  npcAffinity?: number;
}

export interface HyperspaceEncounterChoiceDef {
  id: string;
  label: string;
  costCredits?: number;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma';
    threshold: number;
  };
  usesSmugglerHold?: boolean;
  usesDiplomacy?: boolean;
  successText: string;
  failText: string;
  successEffects: FrontierChoiceEffects;
  failEffects: FrontierChoiceEffects;
}

export interface HyperspaceEncounterDef {
  id: string;
  title: string;
  category: 'patrol' | 'salvage' | 'pirates' | 'story' | 'rescue' | 'hazard';
  routes: HyperlaneRouteId[];
  prompt: string;
  choices: HyperspaceEncounterChoiceDef[];
}

export interface SmugglingContractTemplate {
  id: string;
  cargoName: string;
  isContraband: boolean;
  venueSynergy: VenueTypeId;
  basePayout: number;
  heatOnComplete: number;
  loreBlurb: string;
}

export interface ActiveSmugglingContract {
  id: string;
  templateId: string;
  cargoName: string;
  isContraband: boolean;
  venueSynergy: VenueTypeId;
  originPlanetId: string;
  originPlanetName: string;
  destinationPlanetId: string;
  destinationPlanetName: string;
  payoutCredits: number;
  marketMultiplier: number;
  heatOnComplete: number;
  acceptedYear: number;
  expiresYear: number;
}

export interface ShadowRelicDef {
  id: string;
  name: string;
  eraTag: string;
  openingBid: number;
  maxValuation: number;
  legacyPoints: number;
  bonusSummary: string;
  statBonus: Partial<Record<'combat' | 'intellect' | 'charisma' | 'morale', number>>;
  lore: string;
}

export interface AuctionBidderDef {
  id: string;
  name: string;
  factionLabel: string;
  aggressiveness: number;
  bluffSusceptibility: number;
}

export interface PersonalArcChoiceDef {
  id: string;
  label: string;
  costCredits?: number;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma';
    threshold: number;
  };
  successText: string;
  failText: string;
  successEffects: FrontierChoiceEffects;
  failEffects: FrontierChoiceEffects;
}

export interface PersonalArcChapterDef {
  chapterNumber: number;
  title: string;
  prompt: string;
  choices: PersonalArcChoiceDef[];
}

export interface PersonalArcTemplateDef {
  id: string;
  title: string;
  castSlot: PersonalArcCastSlot;
  minAge?: number;
  subtitle: string;
  chapters: PersonalArcChapterDef[];
}

export interface ActivePersonalArcRecord {
  arcId: string;
  castSlot: PersonalArcCastSlot;
  castNpcId: string;
  castNpcName: string;
  planetName: string;
  currentChapter: number;
  startedYear: number;
  lastPlayedYear: number | null;
}

export interface PendingHyperspaceTransit {
  destinationPlanetId: string;
  destinationPlanetName: string;
  routeId: HyperlaneRouteId;
  encounterId: string;
  fareCredits: number;
  hasContraband: boolean;
}

export interface EconomyHistoryPoint {
  year: number;
  age: number;
  credits: number;
  netAnnual: number;
}

export type ShipModuleCategory = 'weapon' | 'shield';

export type ShipReactorFocus = 'balanced' | 'weapons' | 'shields' | 'engines';

export interface ShipWeaponModuleDef {
  id: string;
  name: string;
  manufacturer: string;
  price: number;
  subtitle: string;
  effectSummary: string;
  firepowerBonus: number;
  spaceCombatBonus: number;
  encounterCombatBonus: number;
  ionDisableBonusPct: number;
  hardpointBreachPct: number;
  fleetPowerBonus: number;
}

export interface ShipShieldModuleDef {
  id: string;
  name: string;
  manufacturer: string;
  price: number;
  subtitle: string;
  effectSummary: string;
  shieldCapacityBonus: number;
  mitigationPct: number;
  shieldRegenBonusPct: number;
  hullIntegrityBonus: number;
  smugglingEvadeBonus: number;
  encounterChanceDelta: number;
  heatDeltaOnRun: number;
  annualHealthDelta: number;
}

export interface ShipModularLoadout {
  weaponSlots: [string | null, string | null];
  shieldSlots: [string | null, string | null];
}

export interface ActiveModularShipBonuses {
  shipId: string | null;
  weaponModules: ShipWeaponModuleDef[];
  shieldModules: ShipShieldModuleDef[];
  firepowerBonus: number;
  spaceCombatBonus: number;
  encounterCombatBonus: number;
  ionDisableBonusPct: number;
  hardpointBreachPct: number;
  fleetPowerBonus: number;
  shieldCapacityBonus: number;
  mitigationPct: number;
  shieldRegenBonusPct: number;
  hullIntegrityBonus: number;
  smugglingEvadeBonus: number;
  encounterChanceDelta: number;
  heatDeltaOnRun: number;
  annualHealthDelta: number;
}

export interface FrontierCatalogData {
  cabinAmenities: CabinAmenityDef[];
  routeProfiles: HyperlaneRouteDef[];
  fleetFormations: FleetFormationDef[];
  shipWeaponModules?: ShipWeaponModuleDef[];
  shipShieldModules?: ShipShieldModuleDef[];
  crewBanterTemplates: string[];
  hyperspaceEncounters: HyperspaceEncounterDef[];
  smugglingTemplates: SmugglingContractTemplate[];
  shadowRelics: ShadowRelicDef[];
  auctionBidders: AuctionBidderDef[];
  personalArcTemplates: PersonalArcTemplateDef[];
}

export interface FrontierState {
  flagshipName: string;
  cabinAmenityId: CabinAmenityId | null;
  selectedRouteId: HyperlaneRouteId;
  selectedFormationId: FleetFormationId;
  reactorFocus?: ShipReactorFocus;
  ownedShipModules?: string[];
  modularLoadoutsByShipId?: Record<string, ShipModularLoadout>;
  lastCrewBanterYear: number | null;
  lastBanterLine: string | null;
  pendingTransit: PendingHyperspaceTransit | null;
  activeContracts: ActiveSmugglingContract[];
  completedContractsCount: number;
  ownedRelicIds: string[];
  lastAuctionYear: number | null;
  activePersonalArcs: ActivePersonalArcRecord[];
  completedPersonalArcIds: string[];
  sabaccWins: number;
  swoopWins: number;
  economyHistory: EconomyHistoryPoint[];
}

export type MilitaryTheater = 'space' | 'ground';
export type MilitaryBranchClassification = 'navy' | 'army' | 'combined';
export type MilitaryCommandScale = 'frontline' | 'officer' | 'high_command';
export type MilitaryEnemyIntentId =
  | 'heavy_assault'
  | 'defensive_brace'
  | 'flank_surge'
  | 'vulnerable_opening';
export type MilitaryOrderRole = 'strike' | 'defend' | 'flank' | 'special';
export type MilitaryBattleOutcome = 'ongoing' | 'victory' | 'defeat' | 'retreat';

export interface MilitaryMedalRecord {
  id: string;
  name: string;
  theater: MilitaryTheater;
  description: string;
  awardedYear: number;
  battleTitle: string;
}

export interface MilitaryBattleStats {
  damageDealt: number;
  damageTaken: number;
  integrityRestored: number;
  countersLanded: number;
  countersAttempted: number;
  criticalHitsLanded: number;
  criticalHitsTaken: number;
  highestSingleHit: number;
  roundsFought: number;
}

export type MilitaryApproachTacticId = 'stealth_spoof' | 'spearhead_assault' | 'recon_lock';
export type MilitaryObjectiveDirectiveId = 'secure_primary' | 'salvage_intel' | 'protect_squad';

export interface MilitarySquadmateRecord {
  replacementNumber?: number;
  id: string;
  name: string;
  species: string;
  role: string;
  specialtyTrait: string;
  trust: number;
  tours: number;
  readyYear: number;
  lastPost: string;
  morale?: number;
  status: 'ready' | 'wounded' | 'kia' | 'captured' | 'deserted' | 'defected';
  kiaYear?: number;
  kiaLocation?: string;
}

export interface MilitaryKiaMemorial {
  honored?: boolean;
  squadmateId: string;
  name: string;
  species: string;
  role: string;
  toursCompleted: number;
  year: number;
  locationName: string;
  battleTitle: string;
}

export interface MilitaryShipBayBuffs {
  medbayTier: 1 | 2 | 3;
  armoryTier: 1 | 2 | 3;
  holoTableTier: 1 | 2 | 3;
  medbayHealBonus: number;
  armoryAttackBonus: number;
  holoDefenseBonus: number;
  holoStartingMomentum: number;
  summaryParts: string[];
}

export interface MilitaryCombatState {
  wingRecord?: Partial<Record<'sol'|'orin'|'renn',{tours:number; readyYear:number; lastPost:string}>>;
  squadmates?: MilitarySquadmateRecord[];
  kiaMemorials?: MilitaryKiaMemorial[];
  receipts?: string[];
  battlesWon: number;
  battlesLost: number;
  battlesRetreated: number;
  spaceWins: number;
  groundWins: number;
  currentStreak: number;
  bestStreak: number;
  medals: MilitaryMedalRecord[];
  deploymentsUsedThisYear: number;
  lastSurpriseYear: number | null;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalCountersLanded: number;
  totalRoundsFought: number;
  criticalHitsLanded: number;
  highestSingleHit: number;
}

export interface MilitaryOrderOption {
  id: string;
  role: MilitaryOrderRole;
  primaryStat: 'combat' | 'intellect' | 'charisma';
  countersIntent: MilitaryEnemyIntentId;
  resourceCost: number;
  resourceGain: number;
  baseDamage: number;
  selfRestore: number;
  defensePct: number;
  momentumGain: number;
  title: string;
  subtitle: string;
}

export interface MilitaryDeploymentOption {
  front?: import('./frontlines').FrontOrder;
  beacon?: import('./beacon').BeaconTicket;
  id: string;
  theater: MilitaryTheater;
  difficulty: 'standard' | 'veteran' | 'elite';
  minScale: MilitaryCommandScale;
  title: string;
  briefing: string;
  locationName: string;
  targetPlanetId: string | null;
  enemyFactionName: string;
  enemyForceName: string;
  maxRounds: number;
  enemyIntegrity: number;
  enemyPower: number;
  rewardCredits: number;
  rewardMerit: number;
  rewardRep: number;
  warfrontShift: number;
  hegemonyShift: number;
  isSurpriseEngagement?: boolean;
}

export interface MilitaryRoundLogEntry {
  round: number;
  orderTitle: string;
  enemyIntentLabel: string;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
  damageDealt: number;
  damageTaken: number;
  restored: number;
  summary: string;
}

export interface MilitaryBattleSession {
  wing?: 'sol' | 'orin' | 'renn';
  approachId?: MilitaryApproachTacticId;
  approachLabel?: string;
  objectiveId?: MilitaryObjectiveDirectiveId;
  shipBayBuffs?: MilitaryShipBayBuffs;
  id: string;
  theater: MilitaryTheater;
  scale: MilitaryCommandScale;
  deployment: MilitaryDeploymentOption;
  unitDesignation: string;
  round: number;
  maxRounds: number;
  playerIntegrity: number;
  playerMaxIntegrity: number;
  enemyIntegrity: number;
  enemyMaxIntegrity: number;
  tacticalResource: number;
  maxTacticalResource: number;
  momentum: number;
  enemyIntent: MilitaryEnemyIntentId;
  enemyIntentLabel: string;
  enemyIntentWarning: string;
  orders: MilitaryOrderOption[];
  log: MilitaryRoundLogEntry[];
  stats: MilitaryBattleStats;
  outcome: MilitaryBattleOutcome;
  statBonusesSummary: string;
  playerAttackBonus: number;
  playerDefenseBonus: number;
  rankTier?: number;
}

export interface MilitaryBattleCommitSummary {
  outcome: Exclude<MilitaryBattleOutcome, 'ongoing'>;
  creditsDelta: number;
  meritDelta: number;
  repDelta: number;
  warfrontNote: string | null;
  newMedal: MilitaryMedalRecord | null;
  injurySustained: ActiveInjuryState | null;
  headline: string;
  battleStats: MilitaryBattleStats;
  repairCost?: number;
  streakBonusCredits?: number;
  forgedNpcSummary?: string | null;
}

export interface MilitaryBattleCommitResult {
  state: CharacterState;
  summary: MilitaryBattleCommitSummary;
}

export interface WartimeSurpriseEngagement {
  deployment: MilitaryDeploymentOption;
  scale: MilitaryCommandScale;
  branch: MilitaryBranchClassification;
  alertHeadline: string;
  alertBody: string;
}

// ============================================================================
// 4-PILLAR GALACTIC LIFE EXPANSION TYPES
// ============================================================================

export type CompanionAlignment = 'light' | 'pragmatic' | 'underworld';
export type CompanionBonusType =
  | 'convoy_safety'
  | 'combat_attack'
  | 'combat_defense'
  | 'bounty_power'
  | 'duel_focus'
  | 'espionage_edge';

export interface CompanionRosterMember {
  id: string;
  name: string;
  role: string;
  species: string;
  alignment: CompanionAlignment;
  loyalty: number; // 0-100
  bonusType: CompanionBonusType;
  bonusValue: number;
  bonusLabel: string;
  annualUpkeep: number;
  lastReaction: string;
  interactedThisYear: boolean;
}

export interface ActiveRumorLead {
  id: string;
  title: string;
  category: 'forge' | 'convoy' | 'bounty' | 'espionage';
  summary: string;
  discountPct: number;
  targetSector: string;
  consumed: boolean;
}

export type ForgedItemCategory =
  | 'lightsaber'
  | 'beskar_armor'
  | 'custom_blaster'
  | 'starship_hardpoint';

export interface ForgedGearItem {
  id: string;
  category: ForgedItemCategory;
  customName: string;
  kyberId?: string;
  kyberName?: string;
  bladeHex?: string;
  bladeGlowHex?: string;
  hiltFormId?: string;
  hiltFormName?: string;
  emitterId?: string;
  powerCellId?: string;
  accentHex: string;
  combatBonus: number;
  duelBonus: number;
  intimidationBonus: number;
  equipped: boolean;
  vaultedAsHeirloom: boolean;
  forgedEraId: string;
  forgedYear: number;
  forgedByName: string;
}

export interface ForceDuelCareerStats {
  duelsFought: number;
  duelsWon: number;
  duelsLost: number;
  masteredFormIds: string[];
  criticalClashes: number;
}

export interface BountyHuntCareerStats {
  huntsCompleted: number;
  capturedAliveCount: number;
  eliminatedCount: number;
  rivalHuntersDefeated: number;
  totalBountyCredits: number;
}

export interface ConvoyRunRecord {
  id: string;
  hyperlaneId: string;
  hyperlaneName: string;
  stopsVisited: string[];
  profitCredits: number;
  survivedAmbush: boolean;
  year: number;
}

export interface ProxyEspionageState {
  covertIntel: number; // 0-100
  plantedMoles: string[];
  coupsExecuted: number;
  bribedEnclaves: string[];
}

export interface DynastyAncestorSummary {
  generation: number;
  name: string;
  eraName: string;
  yearsLived: string;
  careerTitle: string;
  notableHeirloom: string | null;
  battlesWon: number;
  duelsWon: number;
  bountiesCompleted: number;
  worldsFlipped: number;
}

export interface DynastyVaultState {
  dynastyName: string;
  generationNumber: number;
  vaultedItemIds: string[];
  vaultedFlagshipId: string | null;
  ancestors: DynastyAncestorSummary[];
}

export interface TravelLogRecord {
  planetId: string;
  fromPlanetId?: string | null;
  year: number;
  age: number;
  eraId: string;
  mode: 'birth' | 'ship' | 'commercial' | 'convoy' | 'blockade' | 'stationed';
  controllerId: string;
}

export interface GalacticExpansionState {
  crew: CompanionRosterMember[];
  strongholdSafeHouseActive: boolean;
  sabaccHandsWon: number;
  sabaccHandsPlayed: number;
  sabaccNetCredits: number;
  activeRumors: ActiveRumorLead[];
  forgedArsenal: ForgedGearItem[];
  duelStats: ForceDuelCareerStats;
  bountyStats: BountyHuntCareerStats;
  convoyHistory: ConvoyRunRecord[];
  proxyEspionage: ProxyEspionageState;
  dynastyVault: DynastyVaultState;
  visitedPlanetIds: string[];
  travelHistory?: TravelLogRecord[];
  factionsServed: string[];
  factionsBetrayed: string[];
}

export interface ForceDuelRoundEntry {
  round: number;
  actionName: string;
  enemyStanceLabel: string;
  damageDealt: number;
  damageTaken: number;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
  summary: string;
}

export interface ForceDuelSession {
  id: string;
  opponentId: string;
  opponentName: string;
  opponentTitle: string;
  opponentAlignment: 'light' | 'dark';
  round: number;
  maxRounds: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  forcePool: number;
  maxForcePool: number;
  enemyStance: string;
  enemyStanceLabel: string;
  enemyStanceWarning: string;
  rewardCredits: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
  log: ForceDuelRoundEntry[];
  weaponName: string;
  bladeHex: string;
  playerBonusAttack: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  countersLanded: number;
  criticalHitsLanded: number;
  alignmentShiftTotal: number;
}

export interface SabaccCard {
  id: string;
  value: number; // -10 to +10, or 0 (Sylop)
  suit: 'Circle' | 'Triangle' | 'Square' | 'Sylop';
}

export interface SabaccTableSession {
  phase: 'wager' | 'playing' | 'showdown';
  stakeId: string;
  wager: number;
  pot: number;
  opponentTitle: string;
  aiSkill: number;
  turn: number;
  maxTurns: number;
  playerHand: SabaccCard[];
  opponentHand: SabaccCard[];
  faceUpDiscard: SabaccCard;
  stood: boolean;
  cheated: boolean;
  caughtCheating: boolean;
  shiftTriggered: boolean;
  statusMessage: string;
  outcome: 'ongoing' | 'win' | 'lose' | 'push' | 'caught';
  payoutDelta: number;
}

export interface BountyHuntSession {
  id: string;
  contractId: string;
  targetName: string;
  species: string;
  charge: string;
  targetPlanetId: string;
  targetPlanetName: string;
  targetGridCoord: string;
  hyperlaneHint: string;
  sectorHint: string;
  localIntel: string;
  basePayout: number;
  difficulty: number;
  rivalHunterName: string;
  stage: 'track' | 'confront' | 'resolved';
  cluesUnlocked: number; // 1 to 3
  candidatePlanetIds: string[];
  rivalAmbushActive: boolean;
  rivalDefeated: boolean;
  outcome: 'ongoing' | 'captured_alive' | 'eliminated' | 'escaped';
  payoutEarned: number;
  summaryText: string;
}

export interface HyperlaneConvoySession {
  id: string;
  hyperlaneId: string;
  hyperlaneName: string;
  hyperlaneColor: string;
  routePlanetIds: string[];
  routePlanetNames: string[];
  currentStopIndex: number;
  cargoUnits: number;
  cargoInvestment: number;
  escortLevel: 'none' | 'gunship' | 'corvette';
  escortCost: number;
  hullIntegrity: number;
  accumulatedRevenue: number;
  activeEncounter: {
    kind: 'clear' | 'customs_checkpoint' | 'pirate_ambush' | 'booming_port';
    title: string;
    description: string;
  } | null;
  log: string[];
  completed: boolean;
  netProfit: number;
  survivedAmbush: boolean;
}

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
}

// ============================================================================
// UNDERWORLD SYNDICATE SMUGGLING ROUTE CONTROL & ALL-FACTION APEX LADDERS
// ============================================================================

export type UnderworldRouteControlTier =
  | 'outsider'
  | 'foothold'
  | 'contested'
  | 'dominant'
  | 'monopoly';

export type UnderworldRouteActionId =
  | 'bribe_customs'
  | 'deploy_enforcers'
  | 'run_ghost_convoy'
  | 'sabotage_rival_cartel';

export interface UnderworldRouteDef {
  id: string;
  name: string;
  sectorSpan: string;
  commodity: string;
  baseAnnualYield: number;
  baseCustomsRisk: number;
  preferredSyndicates: string[];
  defaultRivals: Record<string, number>;
  loreNote: string;
  eraYieldMultiplier?: Record<string, number>;
}

export interface UnderworldRouteState {
  routeId: string;
  playerInfluence: number; // 0..100
  rivalInfluences: Record<string, number>; // factionId -> 0..100
  customsHeat: number; // 0..100
  controlTier: UnderworldRouteControlTier;
  opsUsedThisYear: number;
  lastActionYear?: number;
}

export interface UnderworldSmugglingState {
  routes: Record<string, UnderworldRouteState>;
  totalDividendsEarned: number;
  routesControlledCount: number;
  monopolyCount: number;
  vigoCouncilStanding: number; // 0..100
  lastAuditYear?: number;
}

export interface UnderworldRouteActionOption {
  id: UnderworldRouteActionId;
  label: string;
  costCredits: number;
  summary: string;
  heatDeltaPreview: number;
  influenceDeltaPreview: string;
  disabledReason: string | null;
}

export interface UnderworldRouteSummary {
  def: UnderworldRouteDef;
  state: UnderworldRouteState;
  controlTierLabel: string;
  topRivalFactionId: string | null;
  topRivalName: string;
  topRivalInfluence: number;
  projectedAnnualDividend: number;
  maxOpsPerYear: number;
  actions: UnderworldRouteActionOption[];
}

export interface UnderworldVigoStep {
  job: JobData;
  tier: number;
  isVigoRole: boolean;
  isShadowVigoRole: boolean;
  status: 'completed' | 'current' | 'next_eligible' | 'next_locked' | 'available_entry' | 'upcoming';
  eligible: boolean;
  unmetReasons: string[];
}

export interface UnderworldSyndicateSummary {
  isUnderworldFaction: boolean;
  activeSyndicateId: string;
  activeSyndicateName: string;
  currentRoleIsVigo: boolean;
  currentRoleIsShadowVigo: boolean;
  vigoCouncilStanding: number;
  routesControlledCount: number;
  monopolyCount: number;
  totalProjectedAnnualDividend: number;
  totalDividendsEarned: number;
  averageCustomsHeat: number;
  promotionFastTrackActive: boolean;
  smugglingPromotionMeritBonus: number;
  vigoLadder: UnderworldVigoStep[];
  routes: UnderworldRouteSummary[];
}

export interface UnderworldRouteActionResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'fail' | 'blocked';
  message: string;
  creditsDelta: number;
  influenceDelta: number;
  heatDelta: number;
}

export interface FactionApexLadderGroup {
  factionId: string;
  factionName: string;
  factionShortName: string;
  isPlayerFaction: boolean;
  trackLabel: string;
  steps: Array<{
    job: JobData;
    tier: number;
    roman: string;
    echelonLabel: string;
    isCurrent: boolean;
    isEligibleNext: boolean;
    requiredStatsSummary: string;
  }>;
}

// ============================================================================
// BUTTERFLY-EFFECT CANON DIVERGENCE, BESKAR/SHIP FORGE, SHOWDOWNS & SHADOW RIVALS
// ============================================================================

export interface CanonDivergenceFlashpointDef {
  id: string;
  linkedThreadId?: DivergenceThreadId;
  title: string;
  shortLabel: string;
  eraIds: string[];
  minRankTier: number;
  minStat: { stat: 'intellect' | 'combat' | 'charisma'; threshold: number };
  costCredits: number;
  summary: string;
  butterflyEffects: string[];
  repBonuses: Record<string, number>;
  annualCreditDividend: number;
  meritBonus: number;
  holoNetBureau: string;
  holoNetHeadline: string;
  holoNetSummary: string;
}

export interface CanonDivergenceRecord {
  flashpointId: string;
  title: string;
  shortLabel: string;
  enactedYear: number;
  enactedEraId: string;
  enactedByName: string;
  enactedByGeneration: number;
  annualCreditDividend: number;
  butterflyEffects: string[];
  holoNetBureau: string;
  holoNetHeadline: string;
  holoNetSummary: string;
}

export type StarshipDeckModuleId =
  | 'hidden_smuggling_hold'
  | 'class_05_hyperdrive'
  | 'automated_bacta_medbay'
  | 'stealth_transponder_suite'
  | 'quad_turbolaser_bay';

export interface BeskarArmorBuild {
  id: string;
  customName: string;
  alloyId: string;
  alloyName: string;
  signetId: string;
  signetName: string;
  moduleId: string;
  moduleName: string;
  plateHex: string;
  accentHex: string;
  combatBonus: number;
  defenseBonus: number;
  charismaBonus: number;
  showdownBonus: number;
  forgedYear: number;
  forgedByName: string;
  inheritedFromGeneration?: number;
}

export type TacticalShowdownMode = 'duel' | 'senate' | 'blockade' | 'sabacc';

export interface TacticalShowdownStats {
  totalWins: number;
  totalLosses: number;
  winsByMode: Record<TacticalShowdownMode, number>;
  lastShowdownYear?: number;
}

export interface ShadowRivalDossier {
  id: string;
  name: string;
  title: string;
  factionId: string;
  eraId: string;
  rankTier: number;
  specialty: TacticalShowdownMode;
  powerRating: number;
  taunt: string;
  bountyReward: number;
  source: 'curated' | 'hall_of_legends' | 'imported';
  defeatedCount: number;
  bloodFeudGeneration?: number;
  grudgeIntensity?: number;
  grudgeHistory?: string[];
  cyberneticUpgrades?: string[];
  lastRetaliationYear?: number;
}

export interface ShadowGalaxyRivalState {
  rivals: ShadowRivalDossier[];
  activeNemesisId: string | null;
  totalRivalsDefeated: number;
}

export interface LivingCompanionQuestChoice {
  id: string;
  label: string;
  loyaltyDelta: number;
  creditsDelta: number;
  moraleDelta: number;
  outcome: string;
}

export interface LivingCompanionQuestDef {
  title: string;
  prompt: string;
  choices: LivingCompanionQuestChoice[];
}

export interface LivingCompanionDef {
  id: string;
  name: string;
  archetype: string;
  species: string;
  isDroid: boolean;
  hireCost: number;
  preferredAlignment: 'light' | 'dark' | 'neutral' | 'any';
  specialty: string;
  perkLabel: string;
  smugglingYieldBonusPct: number;
  heatReduction: number;
  showdownBonus: number;
  annualCreditBonus: number;
  greeting: string;
  banterByContext: {
    war: string;
    underworld: string;
    peace: string;
    dark: string;
  };
  stageOneQuest: LivingCompanionQuestDef;
  stageTwoQuest: LivingCompanionQuestDef;
}

export interface RecruitedLivingCompanion {
  companionId: string;
  recruitedYear: number;
  loyalty: number; // -100..100
  stageOneCompleted: boolean;
  stageTwoCompleted: boolean;
  bloodOathActive: boolean;
  bloodOathUsed?: boolean;
  inheritedFromGeneration?: number;
  lastBanterYear?: number;
  lastInteractionYear?: number;
}

export interface LivingCompanionSystemState {
  roster: RecruitedLivingCompanion[];
  featuredCompanionId: string | null;
  lastBanterLine: string | null;
}

export interface GalacticCommodityDef {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  volatility: number;
  illegal: boolean;
  warMultiplier: number;
  cheapBiomes: string[];
  expensiveBiomes: string[];
  loreSummary: string;
}

export interface CargoHoldEntry {
  commodityId: string;
  units: number;
  avgCostBasis: number;
}

export interface GalacticMarketPortfolio {
  cargo: Record<string, CargoHoldEntry>;
  totalProfitEarned: number;
  tradesCompleted: number;
  lastTradeYear?: number;
}

export type MilitarySpecializationId =
  | 'starfighter_ace'
  | 'fleet_tactician'
  | 'spec_ops_commando'
  | 'combat_medic'
  | 'naval_intelligence';

export type PlanetaryDistrictId =
  | 'upper_spire'
  | 'civic_plaza'
  | 'industrial_works'
  | 'lower_underworld';

export type RegimeDecreeId =
  | 'declare_emergency_powers'
  | 'suspend_elections'
  | 'purge_political_rival'
  | 'siphon_sector_treasury'
  | 'proclaim_sovereign_mandate';

export interface WorkColleagueRecord {
  id: string;
  name: string;
  roleTitle: string;
  personality: string;
  affinity: number;
  isRival: boolean;
  romanced?: boolean;
  lastInteractedYear?: number;
}

export interface NightUniversityEnrollment {
  programId: string;
  programName: string;
  yearsCompleted: number;
  yearsRequired: number;
  salaryBonusPct: number;
}

export interface LivingGalaxyOverhaulState {
  lastSpendTimeAllYear: number | null;
  activeNightUniversity: NightUniversityEnrollment | null;
  completedNightDegrees: string[];
  nightDegreeSalaryBonusPct: number;
  careerRaisePct: number;
  lastRaiseRequestYear: number | null;
  colleaguesJobId: string | null;
  colleagues: WorkColleagueRecord[];
  militarySpecializationId: MilitarySpecializationId | null;
  lastCombatTherapyYear: number | null;
  awolCount: number;
  regimeAuthority: number;
  regimeCoupRisk: number;
  regimeTitle: string;
  electionsSuspended: boolean;
  enactedDecreeIds: RegimeDecreeId[];
  lastDecreeYear: number | null;
  currentDistrictId: PlanetaryDistrictId;
  estateStewardEnabled: boolean;
  lastPetBredYear: number | null;
}

export type DivergenceThreadCategory = 'force' | 'state' | 'commerce' | 'frontier';

export type DivergenceThreadId =
  | 'order_survival'
  | 'sith_ascendancy'
  | 'force_mysticism'
  | 'lost_jedi_archives'
  | 'forbidden_sith_archives'
  | 'diplomatic_reform'
  | 'imperial_doctrine'
  | 'clone_emancipation'
  | 'hapes_corellian_fringe'
  | 'warlord_splinter_factions'
  | 'syndicate_dominance'
  | 'corporate_hegemony'
  | 'droid_liberation'
  | 'fringe_corsair_armadas'
  | 'rim_independence'
  | 'beskar_ascendancy'
  | 'unknown_regions'
  | 'ancient_fringe_enclaves';

export type DivergenceForkChoice =
  | 'fracture_open'
  | 'stabilize_canon'
  | 'shadow_compromise';

export type DivergenceInputSource =
  | 'lore_master'
  | 'canon_flashpoint'
  | 'event'
  | 'skill_encounter'
  | 'decree'
  | 'age_pulse'
  | 'diplomatic_summit'
  | 'election'
  | 'legislation'
  | 'conquest'
  | 'heist'
  | 'force_trial'
  | 'career'
  | 'auto_tipping';

export interface DivergenceInputRecord {
  id: string;
  year: number;
  source: DivergenceInputSource;
  threadId: DivergenceThreadId;
  secondaryThreadId?: DivergenceThreadId | null;
  pressureDelta: number;
  divergenceDelta: number;
  summary: string;
}

export interface DivergenceCausalThread {
  id: DivergenceThreadId;
  label: string;
  domainSummary: string;
  progress: number;
  stage: 'latent' | 'simmering' | 'critical' | 'fractured';
  forkChoice: DivergenceForkChoice | null;
  forkYear: number | null;
  keynoteShift: string;
}

export interface ReactiveDivergenceRipple {
  id: string;
  threadId: DivergenceThreadId;
  forkChoice: DivergenceForkChoice;
  title: string;
  summary: string;
  enactedYear: number;
  enactedByGeneration: number;
  active: boolean;
  automated?: boolean;
}

export interface ReactiveDivergenceState {
  divergenceIndex: number;
  timelineBranchTitle: string;
  threads: DivergenceCausalThread[];
  ripples: ReactiveDivergenceRipple[];
  inputLog: DivergenceInputRecord[];
  lastAftermathYear: number | null;
  aftermathCount: number;
  promptedTurningPointYears?: Record<string, number>;
  autoResolvedCount?: number;
}

export interface ActiveDivergenceWorldEffects {
  annualRippleDividend: number;
  annualHeatDrift: number;
  stabilityAnnualDrift: number;
  repSwayBonus: number;
  activeFractureCount: number;
  activeCompromiseCount: number;
  activeStabilizedCount: number;
  dominantBranchSummary: string;
  activeModifiers: string[];
}

export type LoreMasterHearingMode =
  | 'senate_floor'
  | 'jedi_council'
  | 'cantina_rumor'
  | 'divergence_oracle';

export interface LoreMasterTranscript {
  id: string;
  year: number;
  mode: LoreMasterHearingMode;
  prompt: string;
  speakerTitle: string;
  oracleReply: string;
  canonContext: string;
  divergenceSummary: string;
  linkedThreadId: DivergenceThreadId;
  secondaryThreadId: DivergenceThreadId | null;
  pressureApplied: number;
}

export interface LocalLoreMasterState {
  transcripts: LoreMasterTranscript[];
  chroniclePlateSeeds: string[];
  lastConsultedYear: number | null;
}

export type LegacyInstitutionKind =
  | 'jedi_enclave'
  | 'sith_academy'
  | 'mando_covert'
  | 'trade_syndicate'
  | 'rebel_cell';

export type LegacyInstitutionWingId =
  | 'holocron_archives'
  | 'sparring_arena'
  | 'beskar_foundry'
  | 'shadow_vault'
  | 'med_bay_sanctum';

export interface LegacyApprenticeRecord {
  id: string;
  name: string;
  speciesName: string;
  roleTitle: string;
  skill: number;
  recruitedYear: number;
}

export interface LegacyInstitutionState {
  id: string;
  name: string;
  kind: LegacyInstitutionKind;
  tenets: string[];
  planetId: string;
  planetName: string;
  foundedYear: number;
  foundedByName: string;
  generationsEndured: number;
  prestige: number;
  treasury: number;
  wings: LegacyInstitutionWingId[];
  apprentices: LegacyApprenticeRecord[];
}

export type AncestralEchoKind = 'luminous_spirit' | 'sith_phantom';

export interface AncestralEchoRecord {
  id: string;
  name: string;
  title: string;
  eraName: string;
  generation: number;
  kind: AncestralEchoKind;
  alignmentAtPassing: number;
  whisperQuote: string;
  resolvedTrial?: boolean;
}

export interface AncestralEchoState {
  echoes: AncestralEchoRecord[];
  lastCommuneYear: number | null;
  communionCount: number;
  purifiedPhantomCount: number;
  activeWhisper: string | null;
}

export type ShipRoomId =
  | 'cockpit'
  | 'holotable'
  | 'engineering'
  | 'medbay'
  | 'quarters'
  | 'cargo_hold';

export interface ShipTrophyRecord {
  id: string;
  title: string;
  origin: string;
  yearEarned: number;
  accentHex: string;
}

export type ShipDutyStationId =
  | 'pilot'
  | 'chief_engineer'
  | 'ship_medic'
  | 'quartermaster'
  | 'gunner';

export interface ShipInteriorState {
  cabinLight?: 'amber' | 'aurora' | 'midnight';
  displayTrophy?: string;
  activeRoomId: ShipRoomId;
  lastRoomActionYear: Partial<Record<ShipRoomId, number>>;
  trophies: ShipTrophyRecord[];
  dejarikWins: number;
  hyperdriveTunedYear: number | null;
  roomTiers?: Partial<Record<ShipRoomId, 1 | 2 | 3>>;
  dutyStations?: Partial<Record<ShipDutyStationId, string>>;
  lastErrandYear?: number | null;
  errandsCompleted?: number;
  lastErrandSummary?: string | null;
}

export type NeighborhoodDistrictId =
  | 'level_1313_underworld'
  | 'outer_rim_homestead'
  | 'mid_level_spacer_quarter'
  | 'cloud_spire_promenade'
  | 'republica_500_heights';

export type HigherEducationId =
  | 'coruscant_university'
  | 'imperial_academy_carida'
  | 'mandalorian_verdgoten'
  | 'corellian_droidsmith_guild';

export type EstateWillPlanId =
  | 'balanced_family'
  | 'eldest_heir_vault'
  | 'institution_endowment'
  | 'charitable_relief';

export interface EverydayLegalCase {
  id: string;
  chargeTitle: string;
  fineRisk: number;
  kind: 'courtroom_trial' | 'guild_audit';
}

export interface EverydayExpandedState {
  neighborhoodId: NeighborhoodDistrictId;
  activeAcademyId: HigherEducationId | null;
  academyYearsCompleted: number;
  completedAcademyIds: HigherEducationId[];
  academyRoommateName: string | null;
  podracingPoints: number;
  podracingTitles: number;
  artsFameScore: number;
  lastSportOrArtYear: number | null;
  estateWillPlan: EstateWillPlanId;
  legalCasePending: EverydayLegalCase | null;
  lastLegalYear: number | null;
}

export type SkillEncounterKind =
  | 'lightsaber_forms'
  | 'terminal_slicing'
  | 'senate_whipping';

export interface SkillEncounterStats {
  autoResolvePreferred: boolean;
  duelsWon: number;
  terminalsSliced: number;
  billsWhipped: number;
  lastEncounterYear: number | null;
}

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

export interface DiplomaticSummitSession {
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

export interface ElectionState {
  activeCampaign: ActiveElectionCampaign | null;
  heldOffice: HeldPoliticalOffice | null;
  pendingResolution: PendingElectionResolution | null;
  history: ElectionHistoryEntry[];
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

// ============================================================================
// STREAMLINED YOUTH FOCUS, REAL ESTATE, SHIP OPS, RACKETS & CANTINA
// ============================================================================

export type YouthFocusTrackId =
  | 'scholarly'
  | 'scrappy'
  | 'force_attuned'
  | 'streetwise'
  | 'social';

export interface RealEstateListingDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  archetypeLabel: string;
  purchasePrice: number;
  leaseCostAnnual: number;
  annualUpkeep: number;
  baseAnnualRent: number;
  moraleBonus: number;
  charismaBonus: number;
  healthBonus: number;
  minAge: number;
  districtAffinity: string;
  description: string;
}

export interface HomeFurnishingDef {
  id: string;
  name: string;
  cost: number;
  annualUpkeep: number;
  moraleBonus: number;
  intellectBonus: number;
  combatBonus: number;
  charismaBonus: number;
  healthBonus: number;
  forceBonus: number;
  rentBoostPct: number;
  heatShield: number;
  description: string;
}

export interface HouseholdActivityDef {
  id: string;
  name: string;
  costCredits: number;
  apCost: number;
  moraleDelta: number;
  healthDelta: number;
  charismaDelta: number;
  affinityDelta: number;
  description: string;
}

export interface OwnedPropertyRecord {
  id: string;
  listingId: string;
  name: string;
  planetId: string;
  planetName: string;
  tier: 1 | 2 | 3 | 4;
  ownership: 'owned' | 'leased';
  mode: 'residence' | 'rental';
  condition: number;
  purchaseValue: number;
  annualUpkeep: number;
  baseAnnualRent: number;
  installedFurnishings: string[];
  acquiredYear: number;
  tenantHappiness: number;
}

export interface RealEstateState {
  properties: OwnedPropertyRecord[];
  primaryPropertyId: string | null;
  stewardAutoCollect: boolean;
  lastHouseholdActivityYear: number | null;
  sharedDinnersHosted: number;
  totalRentCollected: number;
}

export interface ShipRoomUpgradeDef {
  roomId: ShipRoomId;
  tierNames: [string, string, string];
  upgradeCosts: [number, number, number];
  passiveSummaries: [string, string, string];
}

export interface ShipDutyStationDef {
  id: ShipDutyStationId;
  title: string;
  roomId: ShipRoomId;
  statFocus: 'intellect' | 'combat' | 'charisma' | 'health';
  summary: string;
}

export interface ShipErrandDef {
  id: string;
  title: string;
  subtitle: string;
  riskLevel: 'low' | 'medium' | 'high';
  apCost: number;
  costCredits: number;
  rewardCreditsMin: number;
  rewardCreditsMax: number;
  moraleDelta: number;
  healthDelta: number;
  heatDelta: number;
  meritDelta: number;
  safeForAutopilot: boolean;
}

export interface MasterTrialDef {
  stage: 1 | 2 | 3 | 4;
  title: string;
  bondRequired: number;
  costCredits: number;
  trialPrompt: string;
  statReward: number;
  meritReward: number;
  signatureAbilityLabel: string;
}

export interface ApprenticeDoctrineDef {
  id: ApprenticeDoctrineId;
  name: string;
  skillGainPerMission: number;
  loyaltyDeltaPerMission: number;
  graduationTrait: string;
  summary: string;
}

export interface ApprenticeMissionDef {
  id: string;
  title: string;
  costCredits: number;
  rewardCredits: number;
  readinessGain: number;
  loyaltyDelta: number;
  meritGain: number;
}

export interface RivalChapterDef {
  chapter: 1 | 2 | 3 | 4;
  title: string;
  summary: string;
  counterLabel: string;
  escalationNote: string;
}

export interface SyndicateRacketDef {
  id: string;
  name: string;
  planetFlavor: string;
  setupCost: number;
  baseIncome: number;
  baseHeat: number;
  upgradeCosts: [number, number, number];
  description: string;
}

export interface ActiveRacketRecord {
  id: string;
  racketId: string;
  name: string;
  planetId: string;
  planetName: string;
  tier: 1 | 2 | 3;
  heatLevel: number;
  bustedUntilYear: number | null;
  totalEarned: number;
  lastOpYear: number | null;
}

export interface CantinaRumorLead {
  id: string;
  title: string;
  category: 'market' | 'bounty' | 'heat' | 'smuggling' | 'standing' | 'gambling';
  summary: string;
  yearHeard: number;
  planetName: string;
  claimed: boolean;
  creditBonus: number;
  heatDelta: number;
}

export interface CantinaRegularDef {
  id: string;
  name: string;
  role: string;
  species: string;
  giftCost: number;
  perkSummary: string;
}

export interface CantinaHotLead {
  id: string;
  kind: 'bounty_intel' | 'sabacc_tell' | 'smuggle_corridor' | 'customs_bribe';
  title: string;
  summary: string;
  yearFound: number;
  bonusPct: number;
  used: boolean;
}

export interface UnderworldCantinaState {
  rackets: ActiveRacketRecord[];
  lastCantinaYear: number | null;
  cantinaVisits: number;
  stageStreak: number;
  activeRumors: CantinaRumorLead[];
  bondedRegularIds: string[];
  totalRacketRevenue: number;
  hotLeads?: CantinaHotLead[];
  lastNightOutYear?: number | null;
  lastHustleYear?: number | null;
}

export type WorldStandingTierId =
  | 'pariah'
  | 'wary_stranger'
  | 'outsider'
  | 'known_face'
  | 'local_fixture'
  | 'pillar'
  | 'legend';

export interface WorldStandingTierDef {
  id: WorldStandingTierId;
  label: string;
  minScore: number;
  maxScore: number;
  rentDiscountPct: number;
  mealDiscountPct: number;
  checkpointProtection: boolean;
  annualMoraleDelta: number;
  perkSummary: string;
}

export interface HomeworldRootTraitDef {
  id: string;
  name: string;
  tagline: string;
  bonusSummary: string;
  bonuses: {
    intellect?: number;
    combat?: number;
    charisma?: number;
    forceLevel?: number;
    morale?: number;
    travelDiscountPct?: number;
    rentDiscountPct?: number;
    standingGainBonus?: number;
  };
}

export interface WorldStoryChoiceDef {
  id: string;
  label: string;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
    difficulty: number;
  };
  costCredits?: number;
  standingDelta: number;
  creditsDelta: number;
  moraleDelta: number;
  repDelta: number;
  heatDelta: number;
  outcomeSuccess: string;
  outcomeFail: string;
}

export interface WorldStoryChapterDef {
  chapter: 1 | 2 | 3;
  title: string;
  landmark: string;
  memoryTag: string;
  prompt: string;
  choices: WorldStoryChoiceDef[];
}

export interface WorldNarrativeProfileDef {
  id: string;
  landmarks: string[];
  sensoryFlavor: string;
  homeworldTrait: HomeworldRootTraitDef;
  arrivalIntro: string;
  storylineTitle: string;
  chapters: WorldStoryChapterDef[];
}

export interface PlanetWorldRecord {
  planetId: string;
  planetName: string;
  standing: number;
  yearsLived: number;
  visits: number;
  lastSeenControllerId: string;
  storyChapter: 0 | 1 | 2 | 3;
  storyCompleted: boolean;
  notableMemories: string[];
  firstVisitYear: number;
  lastVisitYear: number;
}

export interface PendingWorldArrivalChoice {
  id: string;
  label: string;
  hint: string;
  costCredits?: number;
  statCheck?: { stat: 'intellect' | 'combat' | 'charisma'; difficulty: number };
  standingDelta: number;
  creditsDelta: number;
  moraleDelta: number;
  repDelta: number;
  heatDelta: number;
  outcomeText: string;
}

export interface PendingWorldArrival {
  planetId: string;
  planetName: string;
  region: string;
  controllerId: string;
  controllerName: string;
  landmark: string;
  reason: 'first_visit' | 'regime_change';
  previousControllerName?: string;
  frictionLevel: 'allied' | 'neutral' | 'tense' | 'hostile';
  curfewLabel: string;
  introProse: string;
  checkpointNote: string;
  choices: PendingWorldArrivalChoice[];
}

export interface WorldRegimeAssessment {
  controllerId: string;
  controllerName: string;
  frictionLevel: 'allied' | 'neutral' | 'tense' | 'hostile';
  frictionLabel: string;
  curfewLevel: 'open' | 'cautious' | 'curfew' | 'martial';
  curfewLabel: string;
  travelFareModifierPct: number;
  checkpointRiskPct: number;
  heatGainModifier: number;
  summary: string;
}

export interface WorldStoryState {
  homeworldPlanetId: string;
  homeworldName: string;
  homeworldTraitId: string;
  homeworldTraitName: string;
  worldRecords: Record<string, PlanetWorldRecord>;
  pendingArrival: PendingWorldArrival | null;
  lastStoryStepYear: number | null;
  lastRegimeAlertYear: number | null;
}

export interface SpeciesHeritageActionDef {
  id: string;
  label: string;
  description: string;
  cost: number;
  cooldownYears: number;
  effects: {
    health?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    credits?: number;
    factionRep?: number;
    relationshipBoost?: number;
    stressDelta?: number;
  };
  chronicleText: string;
}

export interface SpeciesHeritageDef {
  speciesId: string;
  title: string;
  summary: string;
  passiveNote: string;
  nativeLanguages: string[];
  actions: SpeciesHeritageActionDef[];
}

export interface GalacticLanguageDef {
  id: string;
  name: string;
  region: string;
  studyCost: number;
  minIntellect: number;
  protocolDroidCovers: boolean;
  bonusSummary: string;
}

export interface StarWarsIllnessDef {
  id: string;
  name: string;
  severity: 'mild' | 'moderate' | 'severe';
  annualHealthPenalty: number;
  annualMoralePenalty: number;
  cureCost: number;
  treatmentLabel: string;
  description: string;
  loreFlavor: string;
}

export interface ActiveIllnessRecord {
  id: string;
  name: string;
  severity: 'mild' | 'moderate' | 'severe';
  contractedYear: number;
  yearsActive: number;
}

export interface ViceDef {
  id: string;
  name: string;
  costPerUse: number;
  stressRelief: number;
  moraleBoost: number;
  healthRisk: number;
  rehabCost: number;
  rehabLabel: string;
  description: string;
}

export interface ActiveViceRecord {
  id: string;
  severity: number; // 0-100
  lastIndulgedYear: number | null;
}

export interface MentalWellnessActionDef {
  id: string;
  label: string;
  cost: number;
  stressDelta: number;
  moraleDelta: number;
  healthDelta: number;
  description: string;
}

export interface WardrobeStyleDef {
  id: string;
  name: string;
  cost: number;
  description: string;
  charismaBonus: number;
  attireOverride?: string;
  outfitPrimary?: string;
  outfitTrim?: string;
}

export interface EpithetDef {
  id: string;
  title: string;
  requirement: string;
  flavor: string;
}

export interface InsurancePlanDef {
  id: 'medbay_life' | 'starship_hull' | 'property_siege';
  name: string;
  annualPremium: number;
  coverageSummary: string;
}

export interface ChildUpbringingRecord {
  childId: string;
  focus: 'academy' | 'trade' | 'force_watch' | 'compassion' | 'martial';
  personalityTrait: string;
  lastGuidedYear: number;
  sessionsCount: number;
}

export interface SandboxRulesConfig {
  challenge?: number;
  difficulty?: 'casual' | 'standard' | 'survival';
  history?: 'fixed' | 'adaptive' | 'free';
  instability?: number;
  frequency?: number;
  startingAge?: number;
  profession?: number;
  vocationRank?: number;
  forcePotential?: number;
  lifespan?: number;
  extraLives?: boolean;
  unlimitedActions?: boolean;
  ironman?: boolean;
  noAgeLimit?: boolean;
  startingCreditsOverride?: number;
  forceLock?: 'default' | 'always' | 'never';
}

export interface ScenarioGoalDef {
  id: string;
  label: string;
  type: string;
  target: number;
  targetStr?: string;
}

export interface ScenarioDef {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Standard' | 'Hard';
  eraId: string;
  startingYear: number;
  speciesId: string;
  homeworld: string;
  factionId: string;
  originId: CharacterOriginId;
  startingAge: number;
  forceSensitive: boolean;
  startingCredits: number;
  statBonuses?: Partial<Record<'health' | 'morale' | 'intellect' | 'combat' | 'charisma', number>>;
  briefing: string;
  goals: ScenarioGoalDef[];
}

export interface ActiveScenarioProgress {
  scenarioId: string;
  title: string;
  subtitle: string;
  completedGoalIds: string[];
  completed: boolean;
  completedYear: number | null;
}

export interface LifetimeAchievementDef {
  id: string;
  title: string;
  category: string;
  description: string;
}

export type WillDirectiveId =
  | 'primary_heir'
  | 'equal_children'
  | 'spouse_and_heirs'
  | 'galactic_charity';

export interface AdultActivityDef {
  id: string;
  name: string;
  category: 'nightlife' | 'romance' | 'high_stakes' | 'underbelly';
  cost: number;
  summary: string;
  requiresPartnerOrSpouse?: boolean;
  moraleDelta: number;
  stressDelta: number;
  charismaDelta?: number;
  combatDelta?: number;
  healthRisk?: number;
  heatDelta?: number;
  scandalChance?: number;
  gambleWinMin?: number;
  gambleWinMax?: number;
  gambleWinChance?: number;
  viceRiskId?: string;
}

export interface BodyModDef {
  id: string;
  name: string;
  kind: 'tattoo' | 'cyber_aesthetic';
  cost: number;
  description: string;
  statBonuses: Partial<Record<'morale' | 'intellect' | 'combat' | 'charisma', number>>;
  alignmentDelta?: number;
}

export interface DeepLifeState {
  knownLanguages: string[];
  speciesActionCooldowns: Record<string, number>;
  speciesActionsPerformed: number;
  activeIllnesses: ActiveIllnessRecord[];
  curedIllnessCount: number;
  vices: Record<string, ActiveViceRecord>;
  rehabCompletedCount: number;
  stress: number;
  traumaNote: string | null;
  lastWellnessYear: number | null;
  ownedWardrobeIds: string[];
  equippedWardrobeId: string;
  showScarsOnPortrait: boolean;
  unlockedEpithetIds: string[];
  equippedEpithetId: string | null;
  activeInsuranceIds: Array<'medbay_life' | 'starship_hull' | 'property_siege'>;
  bankruptciesFiled: number;
  lastBankruptcyYear: number | null;
  prenupSigned: boolean;
  divorceCount: number;
  childFocusById: Record<string, ChildUpbringingRecord>;
  parentCareCount: number;
  siblingReconcileCount: number;
  lastFamilyActionYear: number | null;
  /** 18+ Adult life systems */
  matureContentEnabled: boolean;
  ownedBodyModIds: string[];
  willDirective: WillDirectiveId;
  willFiled?: boolean;
  adultNightsCount: number;
  scandalsSurvived: number;
  lastAdultActivityYear: number | null;
}







