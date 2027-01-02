import type {
  ActiveTempEraEvent,
  CharacterGender,
  PendingPromotionOffer,
  UnlockedMilestoneItem,
} from './catalog';
import type { FamilyStructureType, HandoffReceipt, VaultScenarioReceipt, ParentLegacySummary, RelationshipRecord } from './family';
import type { CharacterOriginId, EventData } from './timeline';
import type { MinigameStatsRecord, AnnualHouseholdReceipt } from './origins';
import type {
  ActiveEducationState,
  CharacterStats,
  OwnedPetRecord,
  PortfolioHolding,
  PrisonState,
} from './activities';
import type {
  ActiveMarriagePact,
  ActiveSenateCoalitionMeasure,
  AnnualApLedger,
  CareerHistoryEntry,
  ChronicleEntry,
  EraPrologueDecisionRecord,
  ExpansionPackProgressState,
  ForceChildDecisionRecord,
  HoloNetNewsItem,
  LastingScarRecord,
  OuterRimAliasRecord,
  PendingAssetBuyback,
  PendingCourtMartialNotice,
  RetirementState,
  TodayGoalId,
} from './career';
import type {
  ActiveInjuryState,
  AnnualRoutineConfig,
  AutopilotYear,
  ChronicleSystemsState,
  CombatProgressionState,
  DynasticSuccessionLawId,
  HousingTierId,
  MythicSovereignActionId,
  NpcMemoryEntry,
  PinnedCareerGoal,
  SpouseCareerInfo,
  YouthTrackId,
} from './progression';
import type { GalacticTimelineState, SovereigntyStatecraftActionId } from './sovereignty';
import type {
  ActiveStoryArcState,
  OwnedCrewRecord,
  RivalRecord,
  StatGrowthProfile,
  TrainableStatKey,
} from './story';
import type {
  CharacterLoadoutState,
  CustomDroidRecord,
  ForcePathState,
  HolocronLegacyState,
  MentorshipState,
  OwnedVenueRecord,
  SectorSiegeRecord,
  SenateChamberState,
  StarshipUpgradeId,
  StrongholdState,
  TamedCreatureRecord,
  TradeManifestState,
} from './sandbox';
import type {
  ArchaeologyState,
  BountyGuildState,
  CelebrityFameState,
  EspionageIdentityState,
  FleetCommandState,
  RacingCareerState,
} from './fleetAndGuilds';
import type { CommandHierarchyState, LoreMasteryState } from './command';
import type { DailyLifeState, DecisionRippleRecord } from './lore';
import type { FrontierState } from './frontier';
import type { MilitaryCombatState } from './combat';
import type { GalacticExpansionState } from './expansion';
import type { DebtAndCreditSinkState, SagaExpansionState, StoryEngineState } from './sagas';
import type { UnderworldSmugglingState } from './underworld';
import type {
  AncestralEchoState,
  BeskarArmorBuild,
  CanonDivergenceRecord,
  EverydayExpandedState,
  GalacticMarketPortfolio,
  LegacyInstitutionState,
  LivingCompanionSystemState,
  LivingGalaxyOverhaulState,
  LocalLoreMasterState,
  ReactiveDivergenceState,
  ShadowGalaxyRivalState,
  ShipInteriorState,
  SkillEncounterStats,
  StarshipDeckModuleId,
  TacticalShowdownStats,
} from './divergence';
import type { DiplomaticSummitState } from './diplomacy';
import type { ElectionState } from './elections';
import type { RealEstateState, UnderworldCantinaState, YouthFocusTrackId } from './settlement';
import type { ActiveScenarioProgress, DeepLifeState, SandboxRulesConfig, WorldStoryState } from './world';

export interface CharacterState {
  sovereignCouncil?: import('../sovereignCouncilModel').SovereignCouncilBook;
  sovereignScenario?: import("../sovereignScenario/model").SovereignScenarioRecord;
  replay?: import("../replay/model").ReplayRun;
  unwrittenPaths?: import("../unwritten/model").UnwrittenBook;
  powerAccountability?: import("../powerAccountability").AuthorityAccountability;
  authorityDismissals?: import("../reappointment").AuthorityDismissal[];
  serviceObligation?: { group: string; factionId: string; entryJobId: string; status: 'pending' | 'active' | 'released'; assignedYear?: number; } ;
  storySaga?: import("../lifeSaga/model").StorySaga;
  storyDirector?: import("../storyDirector/model").DirectorBook;
  careerWork?: import("../careerWork/model").CareerWorkBook;
  careerProject?: import("../careerWork/projectModel").CareerProjectBook;
  careerArcs?: import("../careerArcs/model").CareerArcBook;
  socialGalaxy?: import("../people/model").SocialGalaxy;
  interwoven?: import("../people/interwovenModel").InterwovenBook;
  formative?: import("../people/formativeModel").FormativeBook;
  dynastyLegacy?: import('../dynastyLegacy').DynastyLegacyState;
  unifiedHorizon?: import('../crossSystemRipples').UnifiedHorizonState;
  closeTieArchive?: import('../tieStories').CloseTieArchiveEntry[];
  closeTieCallbacks?: Record<string, string>;
  dock?: import('../dockside').Dockside;
  familyTrait?: import('../commandAndKin').Trait;
  commission?: import('../commandAndKin').Path;
  dispatches?: import('../commandAndKin').Dispatch[];
  fieldHistory?: {id:string; choice:'aid'|'record';year:number;closed?:boolean}[];
  designatedHeirId?: string;
  apprenticeship?: import('../fieldNotes').Apprenticeship;
  lifePath?: import("../lifePath").LifePath;
  regionalCauses?:import('../regionalLedger').RegionalLedger;
  lastBudget?: { year:number; expected:number; actual:number; recurring:number; shipment:number; events:number; receipt?:AnnualHouseholdReceipt };
  destinies?: import('../destinies').Destinies;
  legends?: import('../legendStories').Legends;
  farshore?: import('../farshore').Sector;
  winds?: import('../regions').Winds;
  bloodlines?: import('../bloodlines').Bloodlines;
  odyssey?: import('../odyssey').Odyssey;
  homecoming?: import('../homecoming').Homecoming;
  horizons?: import('../horizonAtlas').Horizons;
  settlements?: import('../settlements/model').SettlementBook;
  localChapters?: import('../daily/localChapters').LocalChapterBook;
  frontlines?: import('../frontlines').Frontlines;
  mail?: import('../letters').Mail;
  serviceRecord?: import('../serviceRecord').ServiceRecord;
  world?: import('../livingWorld').World;
  livingGalaxy5?: import('../livingGalaxy5').LivingGalaxy5State;
  lastingScars?: LastingScarRecord[];
  pendingCourtMartial?: PendingCourtMartialNotice | null;
  pendingAssetBuybacks?: PendingAssetBuyback[];
  outerRimAlias?: OuterRimAliasRecord | null;
  activeMarriagePact?: ActiveMarriagePact | null;
  forceChildDecisions?: Record<string, ForceChildDecisionRecord>;
  senateCoalitionMeasures?: ActiveSenateCoalitionMeasure[];
  expansionPackState?: ExpansionPackProgressState;
  eraPrologueDecisions?: Record<string, EraPrologueDecisionRecord>;
  /** Personal intentions are owned by this life, separate from reward-bearing goals. */
  personalAmbition?: import('../personalAmbition').PersonalAmbitionBook;
  pinnedTodayGoalId?: TodayGoalId | null;
  promotionGoal?: import('../promotionGoal').PromotionGoal;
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
  allegianceReview?: import('../allegianceReview').AllegianceReviewRecord;
  /** Latest actual voluntary affiliation change, preserved through quiet annual reviews. */
  lastAllegianceChange?: import('../allegianceReview').AllegianceReviewRecord;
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
  /** Life-owned one-time commendation; separate from current retirement status. */
  retirementAward?: { owner: string; year: number; amount: number | null };
  careerHistory: CareerHistoryEntry[];
  /** Earned professional evidence and qualifications, bound to this character. */
  professionMastery?: import('../professionMastery').ProfessionMasteryState;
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
  /** Defer the same assignment's automatic promotion reminder without changing eligibility. */
  deferredPromotionOffer?: { characterId: string; fromJobId: string; eligibleJobIds: string[]; untilAge: number; assignmentStartAge: number };
  /** Persisted payload for dynamically generated procedural events so page reloads never soft-lock */
  pendingProceduralEvent?: EventData | null;
  /** Center-stage major dramatic turning point awaiting deliberate resolution */
  guardianRescue?:import('../childMortality').GuardianRescueRecord;
  guardianRescueReceipts?:import('../childMortality').GuardianRescueReceipt[];
  pendingTurningPoint?: import('../dramaticPacing').DramaticTurningPointRecord | null;
  /** Quiet-year cadence & major turning point cooldown state */
  dramaticPacing?: import('../dramaticPacing').DramaticPacingState;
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
  /** The current life’s immediately preceding settlement (if known). */
  handoffReceipt?: HandoffReceipt;
  vaultScenario?: VaultScenarioReceipt;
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
  apexPromotionProof?: import('../governance/apexProof').ApexProofRecord;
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
    clubJoinedYear?:number;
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
  /** Inherited dynasty prestige title granted when succeeding a Tier 15+ Sovereign parent */
  inheritedSupremacyTitle?: string | null;
  /** Highest Supremacy milestone tier (15, 16, 18, 20) already acknowledged via Ascension Modal */
  acknowledgedSupremacyTier?: number;
  /** Most recent live Galaxy Reaction from rival factions & vassals under True Supremacy (Tier 15+) */
  lastGalaxyReaction?: import('./sovereignty').SupremacyGalaxyReaction | null;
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
  turningPoints?: import('../turningPoints/record').RecordBook;
  historicalCrossroads?: import('../historicalCrossroadsModel').HistoricalCrossroadsBook;
  lifeLine?: import('../infiniteLives').LifeLine;
  postcards?: import('../immersion').Postcard[];
  affairs?: import('../shadows').Affairs;
  timeline?: import('../butterfly').Timeline;
  sandboxRules?: SandboxRulesConfig;
  /** Active curated Star Wars scenario progress & victory goals */
  activeScenario?: ActiveScenarioProgress | null;
  /** Persistent cross-decade NPC favors, debts, betrayals, spared targets, and alliances */
  npcMemoryLedger?: NpcMemoryEntry[];
  /** Star Wars Ace Pilot & Fleet Commander progression, salvage parts, and equipped combat perks */
  combatProgression?: CombatProgressionState;
  /** v7.0.0 Sovereign Horizon state: proactive yearly dispatches, rival showdowns, and Living Testament */
  sovereignHorizon?: import('../livingDrama').SovereignHorizonState;
  /** Scenario-owned public account, never household/estate balances. */
  sovereignTreasury?: import('../sovereignScenario/treasury').SovereignTreasury;
  /** Yearly Sovereign Agenda & Regime Stability state */
  sovereignAgenda?: import('../sovereignAgenda').SovereignAgendaState;
  /** Persistent Band-Threshold Charters sworn upon crossing Tier VI, Tier XIV, and Tier XV */
  swornBandCharters?: import('./catalog').SwornBandChartersMap;
  /** Hot streak momentum, clutch shields, jackpot pity counter, and yearly gambit record */
  momentum?: MomentumState;
  /** v7.5 Golden Consortium: subsidiaries, IPO status, Ancestral House Seat, and Dynasty Politics */
  tycoonEmpire?: TycoonEmpireState;
  /** Tier 1-20 Business Career Company HQ: custom firm, staff, planetary branches, IPO & dividends */
  businessEmpire?: BusinessEmpireState;
  familyFinance?: import("../familyRealism").FamilyFinance;
  familyLastSettledYear?: number;
  /** v8.0 Line of Work: recurring workplace arcs, negotiated salary bonus, and promotion reviews */
  workplace?: import('../workplaceStories').WorkplaceState;
  careerNetwork?: import('../careerNetwork').CareerNetwork;
  /** Tracks last galactic year a face-to-face Character Drama scene occurred with each contact id */
  dramaSceneYears?: Record<string, number>;
  chronicle: ChronicleEntry[];
  /** Major, authentic chronicle moments retained outside the rolling feed. */
  milestoneArchive?: import('../chronicle/milestoneArchive').MilestoneArchive;
}

export type BusinessIndustryId =
  | 'logistics'
  | 'droid_tech'
  | 'hospitality'
  | 'shipyards'
  | 'interstellar_finance';

export interface BusinessBranchRecord {
  planetId: string;
  planetName: string;
  openedYear: number;
  isHeadquarters?: boolean;
}

export type BusinessDividendPolicyId = 'reinvest' | 'balanced' | 'cashout';

export type BusinessPerkCategoryId = 'executive' | 'workforce' | 'market' | 'cash';

export interface BusinessHistoryPoint {
  year: number;
  age: number;
  tier: number;
  revenue: number;
  dividend: number;
  branches: number;
  staff: number;
  valuation: number;
  sharePrice: number;
}

export interface BusinessEmpireState {
  /** Permanent charter identity, independent of company name and ticker. */
  charterId?: string;
  treasury?: import("../businessTreasury").BusinessTreasuryState;
  companyName: string;
  ticker: string;
  industryId: BusinessIndustryId;
  foundedYear: number;
  peakTier: number;
  staffCount: number;
  branches: BusinessBranchRecord[];
  isPublic: boolean;
  ipoYear?: number;
  founderEquityPct: number;
  valuationMultiplier: number;
  sharePrice: number;
  peakValuation: number;
  lifetimeDividends: number;
  lastDriveYear?: number;
  milestonesLogged?: string[];
  dividendPolicy?: BusinessDividendPolicyId;
  unlockedPerkIds?: string[];
  hiredExecutiveIds?: string[];
  acquiredRivalIds?: string[];
  lastPrCampaignYear?: number;
  lastContractYear?: number;
  contractsFulfilled?: number;
  history?: BusinessHistoryPoint[];
}

export interface TycoonEmpireState {
  consortiumName: string;
  acquiredSubsidiaryIds: string[];
  ipoPublic: boolean;
  ipoYear?: number;
  ipoValuation?: number;
  ancestralSeatPropertyId: string | null;
  ancestralSeatTier: 0 | 1 | 2 | 3 | 4;
  lastGalaYear?: number;
  houseClout: number;
  enactedCharterIds: string[];
  alliedHouseIds: string[];
  backedCandidatesCount: number;
  lastCandidateBackedYear?: number;
  lastNpcAutonomyYear?: number;
  lastBetrayalYear?: number;
  totalAcquisitions: number;
}

export interface MomentumState {
  streak: number;
  bestStreak: number;
  shields: number;
  yearsSinceWindfall: number;
  lastGambitYear?: number;
  lastGambitResult?: {
    tier: 'bust' | 'win' | 'hot' | 'jackpot';
    label: string;
    creditsDelta: number;
  } | null;
  totalJackpots: number;
  lifetimeGambitNet: number;
  milestoneFlags?: string[];
}
