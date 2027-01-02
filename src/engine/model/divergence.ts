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
  lastRecruitYear?: number;
}

export interface LivingCompanionSystemState {
  roster: RecruitedLivingCompanion[];
  /** Former companions of this life, bounded by the catalog. */
  departed?: { owner: string; entries: RecruitedLivingCompanion[] };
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
  | 'world_current'
  | 'personal_story'
  | 'diplomatic_summit'
  | 'election'
  | 'legislation'
  | 'conquest'
  | 'heist'
  | 'force_trial'
  | 'career'
  | 'auto_tipping'
  | 'regional_maneuver'
  | 'splinter_diplomacy';

export interface DivergenceInputRecord {
  id: string;
  year: number;
  source: DivergenceInputSource;
  threadId: DivergenceThreadId;
  secondaryThreadId?: DivergenceThreadId | null;
  pressureDelta: number;
  divergenceDelta: number;
  summary: string;
  actor?: 'player' | 'world';
  actorId?: string;
  actorName?: string;
  factionId?: string;
  planetId?: string;
  eraId?: string;
  generation?: number;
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
  counterPressure?: number;
  regionalCompactYear?: number | null;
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
  planetId?: string;
  affectedPlanetIds?: string[];
  actorPlanetId?: string;
  eraId?: string;
  actorId?: string;
  actorName?: string;
  actorFactionId?: string;
  catalystId?: string;
  catalystSummary?: string;
}

export type DivergenceSplinterPosture = 'allied' | 'contested' | 'hostile';
export type DivergenceSplinterAction = 'back' | 'contain' | 'parley';

export interface DivergenceSplinterMovement {
  id: string;
  name: string;
  linkedThreadId: DivergenceThreadId;
  sourceFlashpointId?: string | null;
  foundingCause: string;
  homeworldId: string;
  homeworldName: string;
  foundedYear: number;
  foundedEraId: string;
  activeEraId: string;
  posture: DivergenceSplinterPosture;
  strength: number;
  lastInteractedYear: number | null;
  eraNotes?: string;
}

export interface DivergenceRegionalCompact {
  id: string;
  threadId: DivergenceThreadId;
  title: string;
  summary: string;
  enactedYear: number;
  homeworldName: string;
  annualDividend: number;
  active: boolean;
  ownerId?: string;
  eraId?:string;
  planetId?:string;
}

export interface ReactiveDivergenceState {
  divergenceIndex: number;
  timelineBranchTitle: string;
  threads: DivergenceCausalThread[];
  ripples: ReactiveDivergenceRipple[];
  inputLog: DivergenceInputRecord[];
  inputSequence?: number;
  lastAftermathYear: number | null;
  aftermathCount: number;
  promptedTurningPointYears?: Record<string, number>;
  autoResolvedCount?: number;
  splinters?: DivergenceSplinterMovement[];
  regionalCompacts?: DivergenceRegionalCompact[];
  lastManeuverYear?: number | null;
}

export interface ActiveDivergenceWorldEffects {
  annualRippleDividend: number;
  annualHeatDrift: number;
  stabilityAnnualDrift: number;
  repSwayBonus: number;
  activeFractureCount: number;
  activeCompromiseCount: number;
  activeStabilizedCount: number;
  activeSplinterCount?: number;
  regionalCompactCount?: number;
  counterTensionCount?: number;
  dominantBranchSummary: string;
  activeModifiers: string[];
}

export interface CausalGraphNode {
  id: string;
  column: 'catalyst' | 'thread' | 'outcome';
  label: string;
  sublabel: string;
  accentHex: string;
  threadId?: DivergenceThreadId;
  splinterId?: string;
  progress?: number;
  stage?: 'latent' | 'simmering' | 'critical' | 'fractured';
  isCounter?: boolean;
}

export interface CausalGraphEdge {
  id: string;
  fromId: string;
  toId: string;
  kind: 'catalyst' | 'counter' | 'butterfly' | 'outcome';
  accentHex: string;
}

export interface CausalGraphSnapshot {
  selectedThreadId: DivergenceThreadId;
  catalysts: CausalGraphNode[];
  threads: CausalGraphNode[];
  outcomes: CausalGraphNode[];
  edges: CausalGraphEdge[];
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
