import { advanceBeacon, openBeacon, readBeacon } from './beacon';
import { advanceHome, readHome, workshopPay } from './homecoming';
import { advanceGalaxy, invokeSeal, openingPassage } from './galaxyPulse';
import {
  calculateYearlyApCapacity,
  createEmptyAnnualApLedger,
  ensureAnnualApLedger,
  hasActionPoints,
  isOutOfActions,
  sanitizeApStateForLoad,
  scaleRewardByMultiplier,
  spendActionPoint,
  syncYearlyApCapacity,
} from './actionPoints';
export {
  DIMINISHING_RETURNS_CURVE,
  MAX_BONUS_AP_PER_YEAR,
  MAX_OVERTIME_AP_PER_YEAR,
  MAX_YEARLY_AP,
  MIN_YEARLY_AP,
  OVERTIME_MIN_HEALTH,
  OVERTIME_MIN_MORALE,
  OVERTIME_STEPS,
  calculateYearlyApCapacity,
  canTakeFreeRoutine,
  createEmptyAnnualApLedger,
  ensureAnnualApLedger,
  getActionRepeatPreview,
  getAnnualApSummary,
  getBonusApStatus,
  getDiminishingReturnsMultiplier,
  getOvertimeStatus,
  grantBonusActionPoints,
  markFreeRoutineUsed,
  scaleRewardByMultiplier,
  spendActionPoint,
  syncYearlyApCapacity,
  takeOvertimeActionPoint,
} from './actionPoints';
import { openingConvoy } from './bacta';
import { restoreHistory,schoolFor,redeemReference,followUp } from './fieldNotes';
import { settleYear } from './annualBudget';
import {
  expireOverdueBuybacksOnAgeUp,
  recordLastingScarFromHealedInjury,
} from './recoveryArcs';
import { tickSenateCoalitionMeasuresOnAgeUp } from './senateCoalition';
import { syncLegacyScenarioBadges } from './expansionPacks';
import { applyEraPrologueCarryoversOnAgeUp } from './eraPrologues';
import { inheritDestinies, restoreDestinies } from './destinies';
import { inheritRescue, restoreRescue } from './lastLight';
import { advanceLegends, inheritLegends, legendAlert, restoreLegends } from './legends';
import { advanceFarshore, alertFarshore, inheritSector, production, restoreSector } from './farshore';
import { restoreWorld, boardAlert } from './companies';
import { opening, storedWinds, inheritedWinds, localEconomy } from './regions';
import { visitClinic, clearInspection } from './bacta';
import { advanceWinds } from './freight';
import { advanceMail, due, inheritMail, loadMail } from './letters';
import { restoreServiceRecord } from './serviceRecord';
import { bactaRecoveryNote, hasRecordedBactaRecovery } from './bactaRecovery';
import { activateWorld, applySandboxRules, evolveWorld, inheritWorld, livingCostFactor, worldIncome, worldPay } from './livingWorld';
import { dedupeChronicleEntries, makeMonotonicChronicleId } from './chronicleIds';
import { generateRandomCitizenName } from './characterRandomizer';
import {
  createDefaultMilitaryCombatState,
  ensureMilitaryCombatState,
} from './militaryCombat';
import {
  inheritSagaExpansionForHeir,
  tickSagaExpansionYear,
} from './sagaExpansionEngine';
import {
  applyStoryEnginePostChoice,
  createInitialStoryEngineState,
  ensureStoryEngineState,
  recordCharacterToHallOfLegends,
  recordLivingMemory,
  tickStoryEngineYear,
} from './storyEngine';
import {
  buildInheritedChronicleSystemsForChild,
  tickChronicleSystemsOnAgeUp,
} from './chronicleSystems';
import {
  buildJobDataForHeldOffice,
  computeElectedOfficeSalaryEquivalent,
  declareCandidacy,
  dismissPendingElectionResolution,
  ensureElectionState,
  evaluateElectionTierEligibility,
  getAnnualOfficeStipend,
  getCampaignActionCost,
  getCampaignActionLabel,
  getElectionOverview,
  getLegislativeBills,
  getRegisteredElectedOfficeJob,
  isElectedOfficeJobId,
  makeElectedOfficeJobId,
  registerElectedOfficeJobFromState,
  resolveElectionDay,
  resolveElectionRegimeMode,
  resolveLocalizedOfficeTitle,
  runCampaignAction,
  tickElectionsOnAgeUp,
  withdrawFromCampaign,
} from './elections';
import {
  applyAnnualYouthFocusGrowth,
  getAnnualYouthClubProgression,
  graduateYouthToAdulthood,
} from './youthEngine';
import { tickAnnualRealEstate } from './realEstateHousehold';
import { tickAnnualShipOperations } from './shipInteriorEngine';
import { tickAnnualRacketsAndCantina } from './underworldRackets';
import {
  advanceWorldStoryChapter,
  assessWorldRegime,
  computeWorldChoiceChance,
  ensureWorldStoryState,
  formatWorldLandmarkProse,
  getActiveWorldStandingInfo,
  getActiveWorldStoryChapter,
  getCombinedWorldCostDiscounts,
  getHomeworldRootTrait,
  getPlanetTravelPreview,
  getStandingTierForScore,
  getWorldFootprintsSummary,
  inheritWorldStoryForHeir,
  recordWorldArrivalOnTravel,
  resolveWorldArrivalChoice,
  resolveWorldProfile,
  tickAnnualWorldStory,
} from './worldStoryEngine';
export {
  advanceWorldStoryChapter,
  assessWorldRegime,
  computeWorldChoiceChance,
  ensureWorldStoryState,
  formatWorldLandmarkProse,
  getActiveWorldStandingInfo,
  getActiveWorldStoryChapter,
  getCombinedWorldCostDiscounts,
  getHomeworldRootTrait,
  getPlanetTravelPreview,
  getStandingTierForScore,
  getWorldFootprintsSummary,
  inheritWorldStoryForHeir,
  recordWorldArrivalOnTravel,
  resolveWorldArrivalChoice,
  resolveWorldProfile,
  tickAnnualWorldStory,
};
import {
  attendRehabForVice,
  buildSandboxRulesSummary,
  careForAgingParentOrSibling,
  createInitialDeepLifeState,
  createScenarioInitialProgress,
  divorceSpouse,
  ensureDeepLifeState,
  equipEpithet,
  evaluateLifetimeAchievements,
  evaluateScenarioProgress,
  evaluateUnlockedEpithets,
  fileGalacticBankruptcy,
  getActiveLivingSpouse,
  getAnnualInsurancePremiumTotal,
  getBodyModOrTattoo,
  getDeepLifeCatalog,
  getEffectiveLanguagesInfo,
  getEpithetById,
  getScenarioById,
  getSpeciesHeritageProfile,
  getWardrobeStyleById,
  guideChildUpbringing,
  hasProtocolDroidTranslator,
  indulgeVice,
  isAdultCompanion,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  loadUnlockedAchievements,
  performAdultActivity,
  performSpeciesHeritageAction,
  proposeWithVows,
  saveUnlockedAchievements,
  selectOrBuyWardrobeStyle,
  studyGalacticLanguage,
  syncDeepLifeMilestones,
  takeMentalWellnessAction,
  tickAnnualDeepLife,
  toggleInsurancePlan,
  toggleMatureContentMode,
  togglePortraitScarsVisibility,
  treatActiveIllness,
  updateWillDirective,
} from './deepLifeEngine';
export {
  attendRehabForVice,
  buildSandboxRulesSummary,
  careForAgingParentOrSibling,
  createInitialDeepLifeState,
  createScenarioInitialProgress,
  divorceSpouse,
  ensureDeepLifeState,
  equipEpithet,
  evaluateLifetimeAchievements,
  evaluateScenarioProgress,
  evaluateUnlockedEpithets,
  fileGalacticBankruptcy,
  getActiveLivingSpouse,
  getAnnualInsurancePremiumTotal,
  getBodyModOrTattoo,
  getDeepLifeCatalog,
  getEffectiveLanguagesInfo,
  getEpithetById,
  getScenarioById,
  getSpeciesHeritageProfile,
  getWardrobeStyleById,
  guideChildUpbringing,
  hasProtocolDroidTranslator,
  indulgeVice,
  isAdultCompanion,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  loadUnlockedAchievements,
  performAdultActivity,
  performSpeciesHeritageAction,
  proposeWithVows,
  saveUnlockedAchievements,
  selectOrBuyWardrobeStyle,
  studyGalacticLanguage,
  syncDeepLifeMilestones,
  takeMentalWellnessAction,
  tickAnnualDeepLife,
  toggleInsurancePlan,
  toggleMatureContentMode,
  togglePortraitScarsVisibility,
  treatActiveIllness,
  updateWillDirective,
};
import {
  evaluateWeeklyGoalsForState,
  generateWeeklySeededChallenge,
  getWeeklyChallengeByScenarioId,
  loadWeeklyChallengeRecords,
  saveWeeklyChallengeRecord,
} from './weeklyChallenge';
export {
  evaluateWeeklyGoalsForState,
  generateWeeklySeededChallenge,
  loadWeeklyChallengeRecords,
  saveWeeklyChallengeRecord,
};
import {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  buildDecisionRippleForChoice,
  computeLoreMasterySummary,
  evaluateAnnualEraPressure,
  evaluateTravelEraCheckpoint,
  getAllEraClimates,
  getCharacterRankTier,
  getDecisionImpactScope,
  getEraAdjustedHeatDelta,
  getEraAdjustedLivingCost,
  getEraAdjustedTravelCost,
  getEraClimateProfile,
  getLoreStatBonusForEventChoice,
  resolveDueDecisionRipples,
  sanitizeDecisionRipples,
  sanitizeLoreMasteryState,
  studyLoreEntry,
} from './livingHistory';
import {
  getAllJobThemes,
  getJobThemeById,
  resolveJobThemeProfile,
  type JobThemeId,
  type JobThemeProfile,
} from './jobTheme';
import {
  MAX_ACTIVE_LOANS,
  OVERDRAFT_MIN_FEE,
  OVERDRAFT_RATE,
  WEALTH_TITHE_CAP,
  WEALTH_TITHE_RATE,
  WEALTH_TITHE_THRESHOLD,
  calculateAnnualTaxAndInterest,
  ensureDebtState,
  executeCreditSinkAction,
  getCreditSinkActionsCatalog,
  getCreditSinkActionsForCharacter,
  getLoanCatalog,
  getLoanOffersForCharacter,
  getUniversalCreditRiskEventById,
  getUniversalCreditRiskEvents,
  processAnnualDebtAndCollectors,
  repayLoan,
  takeLoan,
} from './creditSinks';
import type {
  ActiveTempEraEvent,
  ActivityData,
  ActivityEligibilityResult,
  AnnualEconomyBreakdown,
  BranchingEventOutcome,
  CareerHistoryEntry,
  CareerMilestoneData,
  CharacterGender,
  CharacterOriginId,
  CharacterState,
  ChildInheritancePreview,
  ChronicleEntry,
  ContinueAsChildResult,
  CreateCharacterOptions,
  CrimeSidegig,
  EligibilityResult,
  EraCycleTempEventDef,
  EraData,
  EraTransition,
  EventChoice,
  EventData,
  FactionData,
  FastForwardResult,
  ForceAlignmentTag,
  ForcePassiveBonusType,
  ForcePowerData,
  FunMinigameDef,
  GameCatalog,
  JobData,
  JobMinigameDef,
  JobOperationDef,
  LifeActivity,
  LifeAsset,
  LoadEraDataOptions,
  LoreCategory,
  LoreEntry,
  MinigameOutcomePayload,
  MinigameStatsRecord,
  MinigameType,
  OriginTraitDef,
  PerformActivityResult,
  PlanetData,
  PoliticalActionId,
  PoliticalActionResult,
  PoliticalMenuSummary,
  PrisonState,
  PromotionBranchOption,
  QuickTravelPlanetEntry,
  QuickTravelReachStatus,
  QuickTravelSummary,
  ActiveEducationState,
  GalacticMarketSecurity,
  OwnedPetRecord,
  PortfolioHolding,
  RelationshipInteractionType,
  RelationshipRecord,
  RetireActionResult,
  RetirementEligibilityResult,
  RetirementState,
  StarshipData,
  StatCheck,
  StatModifiers,
  TransitionFactionOutcome,
  TransitionJobEligibility,
  TransitionContinuationResolution,
  TurnAdvisorHint,
  UnlockedMilestoneItem,
  SubordinateDelegationTask,
  SubordinateDirectOrderId,
  SubordinateRecord,
  CommandPolicyId,
  CommandPolicyDef,
  ConflictInstigationVectorId,
  ConflictInstigationDef,
  CommandHierarchyState,
  CareerPathMilestone,
  CareerPathMilestoneTier,
  CareerPathRequirement,
  CareerPathShortcutType,
  CareerPathSummary,
  EraHorizonForecast,
  EventChoiceOutcomePreview,
  HeirMentorshipFocus,
  PlanetDistrictExpedition,
  PromotionGapAnalysis,
  PromotionGapEntry,
  RegimeStabilitySummary,
  FactionApexLadderGroup,
  UnderworldRouteActionId,
  UnderworldRouteActionResult,
  UnderworldRouteControlTier,
  UnderworldRouteDef,
  UnderworldRouteState,
  UnderworldRouteSummary,
  DivergenceThreadId,
  UnderworldSmugglingState,
  UnderworldSyndicateSummary,
  UnderworldVigoStep,
} from './types';
import {
  UNDERWORLD_FACTION_IDS,
  isUnderworldFaction,
  isVigoJobTitle,
  isShadowVigoJobTitle,
  ensureUnderworldSmugglingState,
  getUnderworldRouteControlTier,
  getUnderworldControlTierLabel,
  getUnderworldPromotionBonuses,
  buildUnderworldSyndicateSummary,
  executeSmugglingRouteAction,
  advanceUnderworldRoutesOnAgeUp,
  inheritUnderworldNetworkForHeir,
} from './underworldSmuggling';
import {
  getAllCanonFlashpoints,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
  getCanonDivergenceBonusSummary,
  advanceCanonDivergencesOnAgeUp,
  inheritCanonDivergencesForHeir,
  evaluateAutomatedDivergenceTurningPointEvent,
  applyAutomatedDivergenceEventChoice,
} from './canonDivergence';
import {
  getAnnualTreatyDividendTotal,
  tickDiplomaticSummitsOnAgeUp,
  inheritDiplomaticSummitsForHeir,
} from './diplomaticSummit';
import {
  ensureShadowGalaxyRivals,
  exportCharacterAsShadowRivalCode,
  importShadowRivalCode,
  recordShadowRivalShowdownResult,
  evaluateNemesisRetaliationEvent,
  inheritShadowRivalsForHeir,
} from './shadowGalaxyRivals';
import {
  advanceReactiveDivergenceOnAgeUp,
  computeActiveDivergenceWorldEffects,
  evaluateDivergenceAftermathEvent,
  inheritDivergenceEngineForHeir,
  recordDivergenceInput,
  recordGameplayDivergenceSignal,
} from './divergenceEngine';
import {
  crystallizeAncestralEchoOnDeath,
  inheritAncestralEchoesForHeir,
} from './ancestralEchoes';
import {
  advanceLegacyInstitutionOnAgeUp,
  inheritLegacyInstitutionForHeir,
} from './legacyInstitutionEngine';
import { districtBill, advanceEverydayExpandedOnAgeUp } from './everydayExpanded';
import {
  BESKAR_ALLOYS,
  CLAN_SIGNETS,
  BESKAR_TACTICAL_MODULES,
  STARSHIP_DECK_MODULES,
  TACTICAL_SHOWDOWN_MOVES,
  forgeBeskarArmorSet,
  installStarshipDeckModule,
  getStarshipDeckBonuses,
  createTacticalShowdownSession,
  resolveTacticalShowdownRound,
  applyTacticalShowdownOutcome,
  inheritForgeAssetsForHeir,
} from './forgeAndShowdowns';
import {
  getAllLivingCompanions,
  getLivingCompanionDef,
  ensureLivingCompanionState,
  getCompanionLoyaltyTier,
  getLivingCompanionBonuses,
  pickCompanionBanter,
  recruitLivingCompanion,
  dismissLivingCompanion,
  bondWithLivingCompanion,
  resolveLivingCompanionQuest,
  advanceLivingCompanionsOnAgeUp,
  tryConsumeBloodOathShield,
  inheritLivingCompanionsForHeir,
} from './livingCompanions';
import {
  getAllGalacticCommodities,
  ensureGalacticMarketPortfolio,
  getCargoHoldCapacity,
  resolvePlanetMarketBiome,
  getGalacticMarketQuotes,
  buyGalacticCommodity,
  sellGalacticCommodity,
  inheritGalacticMarketForHeir,
} from './galacticMarket';
import { compileSagaHolocron } from './sagaChapters';
import {
  getAllFactionDossierRecords,
  getFactionDossierRecord,
  getFactionTopLeadershipThreshold,
  getPlayerActiveFactionRank,
  resolveFactionDossier,
} from './factionDossiers';
export type {
  FactionDossierRecord,
  FactionEraLeadershipProfile,
  FactionHighCommandMember,
  FactionLeaderProfile,
  PlayerFactionRankStatus,
  ResolvedFactionDossier,
  ResolvedFactionLeader,
  ResolvedFactionRankItem,
  ResolvedFactionRelation,
} from './factionDossiers';
export {
  getAllLivingCompanions,
  getLivingCompanionDef,
  ensureLivingCompanionState,
  getCompanionLoyaltyTier,
  getLivingCompanionBonuses,
  pickCompanionBanter,
  recruitLivingCompanion,
  dismissLivingCompanion,
  bondWithLivingCompanion,
  resolveLivingCompanionQuest,
  advanceLivingCompanionsOnAgeUp,
  tryConsumeBloodOathShield,
  inheritLivingCompanionsForHeir,
  getAllGalacticCommodities,
  ensureGalacticMarketPortfolio,
  getCargoHoldCapacity,
  resolvePlanetMarketBiome,
  getGalacticMarketQuotes,
  buyGalacticCommodity,
  sellGalacticCommodity,
  inheritGalacticMarketForHeir,
  compileSagaHolocron,
  getAllFactionDossierRecords,
  getFactionDossierRecord,
  getFactionTopLeadershipThreshold,
  getPlayerActiveFactionRank,
  resolveFactionDossier,
  evaluateNemesisRetaliationEvent,
};
import {
  COMMAND_POLICY_CATALOG,
  CONFLICT_INSTIGATION_CATALOG,
  MAX_ACTIVE_COMMAND_POLICIES,
  MIN_POLICY_AND_CONFLICT_TIER,
  MIN_SUBORDINATE_COMMAND_TIER,
  SUBORDINATE_TASK_META,
  assignSubordinateTask,
  ensureCommandHierarchyState,
  getEffectiveCommandTier,
  getMaxCommandPoliciesForTier,
  instigateGalacticConflict,
  issueSubordinateOrder,
  recruitSubordinate,
  tickCommandHierarchyYear,
  toggleCommandPolicy,
} from './commandHierarchy';
import {
  generateFamilyBackgroundSeed,
  getFamilyStructureLabel,
  rebuildFamilyPrologue,
} from './familyLore';
export {
  generateFamilyBackgroundSeed,
  getFamilyStructureLabel,
  rebuildFamilyPrologue,
};
import {
  AGE_UP_ERA_EVENTS,
  applyAgeUpPromotionCheck,
  composeApexAscensionSummary,
  composeCharacterChronicleSynopsis,
  composeEraDispatchNarrative,
  composePromotionNarrative,
  evaluateAgeUpPromotionCheck,
  formatTempEraEventEffectSummary,
  getActiveEventRiskLevelDelta,
  getActiveTempSalaryMultiplier,
  getEffectiveJobSalaryWithTempEvent,
  getEraCycleEventsForEra,
  getEraCycleEventsForEraAndFaction,
  getFactionSagaEpigraph,
  handleAgeUpEraEvent,
  isEventPromotionFastTrackActive,
  revertActiveTempEventStats,
  selectRandomEraCycleEvent,
  stepActiveTempEraEventAtCycleStart,
} from '../engine.js';
export {
  AGE_UP_ERA_EVENTS,
  applyAgeUpPromotionCheck,
  composeApexAscensionSummary,
  composeCharacterChronicleSynopsis,
  composeEraDispatchNarrative,
  composePromotionNarrative,
  evaluateAgeUpPromotionCheck,
  formatTempEraEventEffectSummary,
  getActiveEventRiskLevelDelta,
  getActiveTempSalaryMultiplier,
  getEffectiveJobSalaryWithTempEvent,
  getEraCycleEventsForEra,
  getEraCycleEventsForEraAndFaction,
  getFactionSagaEpigraph,
  handleAgeUpEraEvent,
  isEventPromotionFastTrackActive,
  revertActiveTempEventStats,
  selectRandomEraCycleEvent,
  stepActiveTempEraEventAtCycleStart,
};
import {
  DOCTRINE_PILLAR_LABELS,
  advanceAlternateEraCrisis,
  classifyCareerAuthorityTrack,
  createInitialGalacticTimelineState,
  enactDynasticSuccessionLaw,
  ensureGalacticTimelineState,
  executeFactionDiplomacy,
  executeGalacticDirective,
  executeMythicSovereignAction,
  findEventInStateOrCatalog,
  findJobInStateOrCatalog,
  generateHighTierGovernanceEvents,
  generatePreservedRegimeAlternateEra,
  generateProceduralAlternateEra,
  getAvailableDecreeDoctrines,
  getAvailableDivergenceScenarios,
  evaluateDivergenceEngine,
  getDoctrineCabinetSummary,
  getDynasticSuccessionLaws,
  getEffectiveEraData,
  getEffectivePlanetController,
  getFactionDiplomacyOptions,
  getGalacticDirectivesForCharacter,
  getHighTierTransitionChoices,
  getJobTrackInfo,
  getMythicSovereignActions,
  getRegisteredProceduralEvent,
  getRegisteredProceduralJob,
  getRegisteredProceduralJobsForEra,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  getTierImpactPercentage,
  getWarAndDiplomacyEconomyModifiers,
  inferDecreeKind,
  inferDecreePillar,
  isSupremeJob,
  registerProceduralJobsAndEvents,
  registerProceduralStateContent,
  repealGalacticDecree,
  stepProceduralGalacticYear,
} from './proceduralLoreEngine';
import {
  HOUSING_TIERS,
  YOUTH_TRACKS,
  applyMedicalTreatment,
  createInjuryForCharacter,
  getHousingTierById,
  getMedicalTreatmentOptions,
  getSpouseCareerInfo,
  getSpouseHouseholdIncome,
  getYouthTrackById,
  selectHousingTier,
  selectYouthTrack,
} from './everydayLife';
import {
  ACTIVE_SAVE_SLOT_KEY,
  MAX_SAVE_SLOTS,
  SAVE_SLOTS_STORAGE_KEY,
  SAVE_SLOT_IDS,
  deleteSaveSlot,
  exportCharacterSaveJson,
  getActiveSaveSlotId,
  listSaveSlots,
  loadRawStateFromSlot,
  parseImportedSaveJson,
  saveCharacterToSlot,
  setActiveSaveSlotId,
  type SaveSlotId,
} from './saveSlots';
import {
  getYearlyGalacticOpportunity,
  resolveGalacticOpportunity,
} from './galacticOpportunities';
import {
  JEDI_YOUNGLING_CONFIG,
  buildAge4JediSeekerEvent,
  buildTempleYounglingDrills,
  getTempleYounglingDrillConfig,
  isJediYounglingJob,
  isTempleYounglingDrillId,
  shouldTriggerAge4JediSeekerEvent,
} from './jediYounglingRecruitment';
import {
  applyDefectionRelationshipRipples,
  evaluateReactiveConsequenceEvent,
} from './reactiveConsequences';
import {
  evaluateMultiDecadeCallbackEvent,
  getNpcMemoryKindLabel,
  getUnresolvedNpcMemories,
  recordNpcMemory,
  syncNpcMemoryFromEventResolution,
} from './npcMemory';
export {
  evaluateMultiDecadeCallbackEvent,
  getNpcMemoryKindLabel,
  getUnresolvedNpcMemories,
  recordNpcMemory,
};
import {
  HALL_OF_FAME_STORAGE_KEY,
  LEGACY_HEIRLOOMS,
  MAX_ACTIVE_RIVALS,
  MAX_ACTIVE_STORY_ARCS,
  MAX_TOTAL_CREW,
  STARSHIP_CREW_CATALOG,
  STORY_ARCS_CATALOG,
  advanceStoryArcStage,
  buildHallOfFameEntry,
  checkCrewRecruitEligibility,
  checkStoryArcStartEligibility,
  clearHallOfFame,
  dismissShipCrew,
  getCrewPassiveBonuses,
  getEffectiveStatForExpanded,
  getEraAccurateRivalTemplates,
  getHeirloomById,
  getMaxCrewCapacity,
  getUnlockedHeirlooms,
  loadHallOfFame,
  maybeSpawnAnnualRival,
  recruitShipCrew,
  resolveAnnualRivalPressure,
  resolveRivalEncounter,
  saveHallOfFameEntry,
  scanForRivalLead,
  startStoryArc,
} from './expandedSystems';
import {
  APTITUDE_ARCHETYPES,
  ATTRIBUTE_HARD_MAX,
  ATTRIBUTE_HARD_MIN,
  applyAttributeModPatch,
  applyScaledStatMods,
  enforceAttributeHardCaps,
  formatStatProfileSummary,
  getDynamicCapAdjustment,
  getEffectiveAttributeCap,
  getEffectiveStatProfile,
  getStatGrowthEfficiency,
  rollStatGrowthProfile,
} from './statGrowth';
import {
  ALL_ORIGIN_IDS,
  ORIGIN_CATEGORIES,
  ORIGIN_TRAITS,
  getOriginCategories,
  getOriginTraitById,
  getOriginTraits,
  resolveOriginActiveRepDeltas,
  resolveOriginEraFlavor,
} from './origins';
import {
  MEET_NEIGHBOR_COST,
  ROOMMATE_ELIGIBLE_HOUSING,
  ROOMMATE_RENT_DISCOUNT_RATIO,
  WEDDING_STYLE_OPTIONS,
  applyAnnualDailyRoutineEffects,
  celebrateActiveFestival,
  enjoyLocalPlanetaryMeal,
  ensureDailyLifeState,
  getActivePlanetFestival,
  getActiveRoommate,
  getAnnualSliceOfLifeScene,
  getDailyRoutines,
  getEffectiveAnnualHousingCost,
  getEraCivicProfile,
  getHobbyMasteryRank,
  getHobbyTracks,
  getPlanetLivingProfile,
  getPlanetaryLivingAlmanac,
  goOnPlanetaryDate,
  hostCulturalWedding,
  meetLocalNeighbor,
  practiceHobby,
  resolveSliceOfLifeScene,
  selectDailyRoutine,
  toggleRoommate,
} from './dailyLife';
import {
  abandonSmugglingContract,
  acceptSmugglingContract,
  commitPlayableSabaccResult,
  commitPlayableSwoopResult,
  commitShadowAuctionOutcome,
  computeFleetComplementCount,
  computeRouteAdjustedFare,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getActiveHyperspaceEncounterView,
  getActiveModularShipBonuses,
  getActivePersonalArcView,
  getAuctionBidders,
  getAvailableSmugglingContracts,
  getCabinAmenities,
  getCrewBanterDispatch,
  getEligiblePersonalArcs,
  getFleetFormations,
  getHyperlaneRoutes,
  getLegacyPosterSummary,
  getMaxActiveContracts,
  getPersonalArcTemplates,
  getSeasonalAuctionLot,
  getShadowRelics,
  getShipModularLoadout,
  getShipShieldModules,
  getShipWeaponModules,
  hostCrewLoungeEvening,
  initiateHyperspaceVoyage,
  installCabinAmenity,
  installShipModularUpgrade,
  isFleetFormationUnlocked,
  renameFlagship,
  resolveHyperspaceEncounter,
  resolvePersonalArcChapter,
  selectFleetFormation,
  selectHyperlaneRoute,
  setShipReactorFocus,
  settleArrivingSmugglingContracts,
  startPersonalStoryArc,
  tickFrontierYear,
  unequipShipModularUpgrade,
} from './frontier';
export {
  SHIP_REACTOR_FOCUS_MODES,
  computeShieldBayTelemetry,
  computeShipPowerAllocation,
  computeWeaponBayTelemetry,
} from './shipPowerTelemetry';
import {
  LOADOUT_CATALOG,
  MASTER_CANDIDATES,
  STARSHIP_UPGRADES,
  STRONGHOLD_TEMPLATES,
  STRONGHOLD_WINGS,
  TRADE_COMMODITIES,
  buyLoadoutItem,
  buyTradeCargo,
  dismissMaster,
  ensureLoadoutState,
  ensureMentorshipState,
  ensureTradeManifest,
  equipLoadoutItem,
  establishStronghold,
  getEffectiveShipStats,
  getEraAccurateMasterCandidates,
  getLoadoutCapModifiers,
  getLoadoutCheckBonuses,
  getMasterCapBreakthroughs,
  getMaxCargoCapacity,
  getPlanetCommodityQuotes,
  getStrongholdAnnualEconomy,
  getStrongholdCapBonuses,
  getUsedCargoSpace,
  installStarshipUpgrade,
  mentorApprentice,
  participateInSectorSiege,
  pickSiegeCandidatePlanet,
  recruitApprentice,
  seekMaster,
  sellTradeCargo,
  stepAnnualMentorship,
  stepAnnualSectorSieges,
  trainWithMaster,
  upgradeStrongholdWing,
} from './sandboxFeatures';
import {
  ensureGalacticCrisesState,
  getRelevantActiveCrises,
  interveneInGalacticCrisis,
  stepAnnualGalacticCrises,
} from './galacticCrises';
import {
  HOLONET_CATEGORY_LABELS,
  formatTurnsAgoLabel,
  getHoloNetNewsHistory,
  seedInitialHoloNetNews,
  stepTurnHoloNetNews,
} from './holoNetNews';
import {
  JEDI_TRIALS_CATALOG,
  computeActiveSenateLawEffects,
  ensureForcePathState,
  ensureSenateChamberState,
  executeForcePathAction,
  executeSenateLobbyAction,
  getChamberTitleForEra,
  getEraAccurateSecretApprentices,
  isForcePurgeOrHostileContext,
  registerEnactedSenateLaw,
  syncJediOrderTitleForJob,
  tickActiveSenateLawsOnAgeUp,
  tickForcePathYear,
} from './forceAndSenate';
import {
  BUSINESS_OWNER_DEED_DISCOUNT,
  BUSINESS_OWNER_PROFIT_BONUS,
  DROID_WORKSHOP_CATALOG,
  EXOTIC_CREATURES_CATALOG,
  UNDERWORLD_FRONT_BONUS,
  UNDERWORLD_FRONT_FACTIONS,
  VENUE_EMPIRE_CATALOG,
  acquireVenueBusiness,
  bondWithExoticCreature,
  buildInheritedHolocronAndDroidsForChild,
  buildOrPurchaseCustomDroid,
  computeVenueAnnualNetProfit,
  ensureHolocronLegacyState,
  executeCustomDroidTask,
  executeHolocronLegacyAction,
  getAnnualVenueAndDroidEconomy,
  getBusinessOwnerPortfolioSummary,
  getEffectiveVenuePurchaseCost,
  isBusinessOwnerJob,
  isUnderworldFrontOperator,
  manageVenueBusiness,
  tameExoticCreature,
  upgradeCustomDroid,
  type BusinessOwnerPortfolioSummary,
} from './droidsVenuesHolocrons';
import {
  VENUE_SHORT_LABELS,
  classifyMarketDemandTier,
  computeAllPlanetsMarketDemand,
  computePlanetMarketDemand,
  formatMarketMultiplierPct,
  getMarketDemandVisuals,
  getPlanetMarketDemandByIdOrName,
  getVenueMarketDemandMultiplier,
  type MarketDemandTier,
  type PlanetMarketDemand,
} from './localMarketDemand';
import {
  ANCIENT_RELICS_CATALOG,
  CELEBRITY_SPONSORSHIPS_CATALOG,
  FLEET_HULLS_CATALOG,
  RACER_CHASSIS_CATALOG,
  RACING_CIRCUITS_CATALOG,
  SECRET_HANDLER_CATALOG,
  UNKNOWN_REGIONS_SECTORS_CATALOG,
  acceptBountyContract,
  buildInheritedSystems2To7ForChild,
  commissionFleetCommand,
  computeFleetCombatPower,
  computeRacerRating,
  disposeExcavatedRelic,
  ensureArchaeologyState,
  ensureBountyGuildState,
  ensureCelebrityState,
  ensureRacingState,
  enterCircuitRace,
  establishSecretIdentity,
  executeEspionageOp,
  executeFleetOperation,
  generateBountyBoard,
  getAnnualSystems2To7Economy,
  getAvailableFleetHullsForEra,
  getEraAccurateBountyPool,
  getEraAccurateSecretHandlers,
  joinBountyGuild,
  launchUnknownRegionsExpedition,
  performCelebrityVenture,
  purchaseRacerChassis,
  recruitSquadronWingman,
  resolveBountyContract,
  resolveBountyGuildRank,
  retireSecretIdentity,
  signCelebritySponsorship,
  tickSystems2To7Year,
  trackBountyQuarry,
  upgradeFleetHull,
  upgradeRacerPart,
} from './galacticSystems2To7';
export {
  OFFICER_RANK_LABELS,
  acquireTaskForceShip,
  checkFactionRequisitionEligibility,
  clearResolvedBattle,
  computeFleetAggregateModifiers,
  computeFleetRepairCost,
  dismissFleetOfficer,
  generateOfficerRecruitPool,
  getAvailableOfficerCandidates,
  getEffectiveMaxWingmen,
  getFleetCatalogData,
  getFleetHullById,
  getFleetHullCatalogForEra,
  getFleetLoadouts,
  getFleetPatrolDirectives,
  getFleetQuickSorties,
  getFleetTacticalTheaters,
  getTacticalPhaseOptions,
  installFleetLoadout,
  normalizeFleetLoadouts,
  promoteEscortToFlagship,
  recruitFleetOfficer,
  refreshOfficerRecruitPool,
  renameFleetCallsign,
  repairFleetDrydock,
  repairSingleEscortHull,
  resolveBattlePrizeDecision,
  resolveTacticalBattlePhase,
  scrapTaskForceEscort,
  setFleetPatrolDirective,
  startTacticalNavalBattle,
} from './fleetExpansion';
export type {
  FleetActionResult,
  FleetAggregateModifiers,
  FleetCommandCatalogData,
  FleetHullCatalogEntry,
  FleetLoadoutCatalogEntry,
  FleetOfficerTemplateEntry,
  FleetPatrolDirectiveEntry,
  FleetQuickSortieEntry,
  FleetTacticalTheaterEntry,
  TacticalPhaseOptionDef,
} from './fleetExpansion';
import {
  AGE_GATES,
  checkCharityEndowmentAccess,
  checkCreditLaunderingAccess,
  checkDroidWorkshopAccess,
  checkEndgameProjectAccess,
  checkExoticCreatureAccess,
  checkFleetCommandAccess,
  checkForcePathActionAccess,
  checkGalacticExchangeAccess,
  checkHobbyAccess,
  checkIndependentHousingAccess,
  checkMeetNeighborAccess,
  checkPersonalArcAccess,
  checkPetAdoptionAccess,
  checkPlanetaryDateAccess,
  checkRacingCircuitAccess,
  checkRoommateAccess,
  checkSenateFloorDutyAccess,
  checkShadowAuctionAccess,
  checkSmugglingContractAccess,
  checkSoloTravelAccess,
  checkStarshipHomeAccess,
  checkSurfaceDistrictAccess,
  checkTradeCargoAccess,
  checkVenueBusinessAccess,
  getDefaultRoutineIdForAge,
  getLifeStage,
  isRoutineAllowedForAge,
  type GateCheckResult,
  type LifeStageId,
  type LifeStageInfo,
} from './ageAndRoleGates';

export {
  AGE_GATES,
  checkCharityEndowmentAccess,
  checkCreditLaunderingAccess,
  checkDroidWorkshopAccess,
  checkEndgameProjectAccess,
  checkExoticCreatureAccess,
  checkFleetCommandAccess,
  checkForcePathActionAccess,
  checkGalacticExchangeAccess,
  checkHobbyAccess,
  checkIndependentHousingAccess,
  checkMeetNeighborAccess,
  checkPersonalArcAccess,
  checkPetAdoptionAccess,
  checkPlanetaryDateAccess,
  checkRacingCircuitAccess,
  checkRoommateAccess,
  checkSenateFloorDutyAccess,
  checkShadowAuctionAccess,
  checkSmugglingContractAccess,
  checkSoloTravelAccess,
  checkStarshipHomeAccess,
  checkSurfaceDistrictAccess,
  checkTradeCargoAccess,
  checkVenueBusinessAccess,
  getDefaultRoutineIdForAge,
  getLifeStage,
  isRoutineAllowedForAge,
  type GateCheckResult,
  type LifeStageId,
  type LifeStageInfo,
  ACTIVE_SAVE_SLOT_KEY,
  ANCIENT_RELICS_CATALOG,
  BUSINESS_OWNER_DEED_DISCOUNT,
  BUSINESS_OWNER_PROFIT_BONUS,
  CELEBRITY_SPONSORSHIPS_CATALOG,
  DROID_WORKSHOP_CATALOG,
  EXOTIC_CREATURES_CATALOG,
  FLEET_HULLS_CATALOG,
  HOUSING_TIERS,
  MAX_SAVE_SLOTS,
  RACER_CHASSIS_CATALOG,
  RACING_CIRCUITS_CATALOG,
  SAVE_SLOTS_STORAGE_KEY,
  SAVE_SLOT_IDS,
  SECRET_HANDLER_CATALOG,
  UNDERWORLD_FRONT_BONUS,
  UNDERWORLD_FRONT_FACTIONS,
  UNKNOWN_REGIONS_SECTORS_CATALOG,
  VENUE_EMPIRE_CATALOG,
  YOUTH_TRACKS,
  acceptBountyContract,
  acquireVenueBusiness,
  advanceAlternateEraCrisis,
  applyMedicalTreatment,
  bondWithExoticCreature,
  buildInheritedHolocronAndDroidsForChild,
  buildInheritedSystems2To7ForChild,
  buildOrPurchaseCustomDroid,
  commissionFleetCommand,
  computeFleetCombatPower,
  computeRacerRating,
  computeVenueAnnualNetProfit,
  getBusinessOwnerPortfolioSummary,
  getEffectiveVenuePurchaseCost,
  isBusinessOwnerJob,
  isUnderworldFrontOperator,
  VENUE_SHORT_LABELS,
  classifyMarketDemandTier,
  computeAllPlanetsMarketDemand,
  computePlanetMarketDemand,
  formatMarketMultiplierPct,
  getMarketDemandVisuals,
  getPlanetMarketDemandByIdOrName,
  getVenueMarketDemandMultiplier,
  createInjuryForCharacter,
  deleteSaveSlot,
  disposeExcavatedRelic,
  ensureArchaeologyState,
  ensureBountyGuildState,
  ensureCelebrityState,
  ensureHolocronLegacyState,
  ensureRacingState,
  enterCircuitRace,
  establishSecretIdentity,
  executeCustomDroidTask,
  executeEspionageOp,
  executeFactionDiplomacy,
  executeFleetOperation,
  executeHolocronLegacyAction,
  executeMythicSovereignAction,
  exportCharacterSaveJson,
  generateBountyBoard,
  getActiveSaveSlotId,
  getAnnualSystems2To7Economy,
  getAnnualVenueAndDroidEconomy,
  getAvailableFleetHullsForEra,
  getEraAccurateBountyPool,
  getEraAccurateSecretHandlers,
  getFactionDiplomacyOptions,
  getHousingTierById,
  getMedicalTreatmentOptions,
  MEET_NEIGHBOR_COST,
  ROOMMATE_ELIGIBLE_HOUSING,
  ROOMMATE_RENT_DISCOUNT_RATIO,
  WEDDING_STYLE_OPTIONS,
  applyAnnualDailyRoutineEffects,
  celebrateActiveFestival,
  enjoyLocalPlanetaryMeal,
  ensureDailyLifeState,
  getActivePlanetFestival,
  getActiveRoommate,
  getAnnualSliceOfLifeScene,
  getDailyRoutines,
  getEffectiveAnnualHousingCost,
  getEraCivicProfile,
  getHobbyMasteryRank,
  getHobbyTracks,
  getPlanetLivingProfile,
  getPlanetaryLivingAlmanac,
  goOnPlanetaryDate,
  hostCulturalWedding,
  meetLocalNeighbor,
  practiceHobby,
  resolveSliceOfLifeScene,
  selectDailyRoutine,
  toggleRoommate,
  abandonSmugglingContract,
  acceptSmugglingContract,
  commitPlayableSabaccResult,
  commitPlayableSwoopResult,
  commitShadowAuctionOutcome,
  computeFleetComplementCount,
  computeRouteAdjustedFare,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getActiveHyperspaceEncounterView,
  getActiveModularShipBonuses,
  getActivePersonalArcView,
  getAuctionBidders,
  getAvailableSmugglingContracts,
  getCabinAmenities,
  getCrewBanterDispatch,
  getEligiblePersonalArcs,
  getFleetFormations,
  getHyperlaneRoutes,
  getLegacyPosterSummary,
  getMaxActiveContracts,
  getPersonalArcTemplates,
  getSeasonalAuctionLot,
  getShadowRelics,
  getShipModularLoadout,
  getShipShieldModules,
  getShipWeaponModules,
  hostCrewLoungeEvening,
  initiateHyperspaceVoyage,
  installCabinAmenity,
  installShipModularUpgrade,
  isFleetFormationUnlocked,
  renameFlagship,
  resolveHyperspaceEncounter,
  resolvePersonalArcChapter,
  selectFleetFormation,
  selectHyperlaneRoute,
  setShipReactorFocus,
  settleArrivingSmugglingContracts,
  startPersonalStoryArc,
  tickFrontierYear,
  unequipShipModularUpgrade,
  getMythicSovereignActions,
  getSpouseCareerInfo,
  getSpouseHouseholdIncome,
  getWarAndDiplomacyEconomyModifiers,
  getYouthTrackById,
  joinBountyGuild,
  launchUnknownRegionsExpedition,
  listSaveSlots,
  manageVenueBusiness,
  parseImportedSaveJson,
  performCelebrityVenture,
  purchaseRacerChassis,
  recruitSquadronWingman,
  resolveBountyContract,
  resolveBountyGuildRank,
  retireSecretIdentity,
  saveCharacterToSlot,
  selectHousingTier,
  selectYouthTrack,
  signCelebritySponsorship,
  tameExoticCreature,
  tickSystems2To7Year,
  trackBountyQuarry,
  upgradeCustomDroid,
  upgradeFleetHull,
  upgradeRacerPart,

  setActiveSaveSlotId,
  getYearlyGalacticOpportunity,
  resolveGalacticOpportunity,
  MAX_ACTIVE_LOANS,
  OVERDRAFT_MIN_FEE,
  OVERDRAFT_RATE,
  WEALTH_TITHE_CAP,
  WEALTH_TITHE_RATE,
  WEALTH_TITHE_THRESHOLD,
  calculateAnnualTaxAndInterest,
  ensureDebtState,
  executeCreditSinkAction,
  getCreditSinkActionsCatalog,
  getCreditSinkActionsForCharacter,
  getLoanCatalog,
  getLoanOffersForCharacter,
  getUniversalCreditRiskEventById,
  getUniversalCreditRiskEvents,
  processAnnualDebtAndCollectors,
  repayLoan,
  takeLoan,
  HOLONET_CATEGORY_LABELS,
  formatTurnsAgoLabel,
  getHoloNetNewsHistory,
  seedInitialHoloNetNews,
  stepTurnHoloNetNews,
  JEDI_TRIALS_CATALOG,
  ensureForcePathState,
  ensureSenateChamberState,
  executeForcePathAction,
  executeSenateLobbyAction,
  getChamberTitleForEra,
  getEraAccurateSecretApprentices,
  isForcePurgeOrHostileContext,
  tickForcePathYear,
  APTITUDE_ARCHETYPES,
  HALL_OF_FAME_STORAGE_KEY,
  LEGACY_HEIRLOOMS,
  LOADOUT_CATALOG,
  MASTER_CANDIDATES,
  MAX_ACTIVE_RIVALS,
  MAX_ACTIVE_STORY_ARCS,
  MAX_TOTAL_CREW,
  STARSHIP_CREW_CATALOG,
  STARSHIP_UPGRADES,
  STORY_ARCS_CATALOG,
  ALL_ORIGIN_IDS,
  ATTRIBUTE_HARD_MAX,
  ATTRIBUTE_HARD_MIN,
  ORIGIN_CATEGORIES,
  ORIGIN_TRAITS,
  STRONGHOLD_TEMPLATES,
  STRONGHOLD_WINGS,
  TRADE_COMMODITIES,
  advanceStoryArcStage,
  applyAttributeModPatch,
  applyScaledStatMods,
  enforceAttributeHardCaps,
  getEffectiveAttributeCap,
  getOriginCategories,
  getOriginTraitById,
  getOriginTraits,
  resolveOriginActiveRepDeltas,
  resolveOriginEraFlavor,
  buildHallOfFameEntry,
  buyLoadoutItem,
  buyTradeCargo,
  checkCrewRecruitEligibility,
  checkStoryArcStartEligibility,
  classifyCareerAuthorityTrack,
  clearHallOfFame,
  createInitialGalacticTimelineState,
  dismissMaster,
  dismissShipCrew,
  ensureGalacticTimelineState,
  ensureLoadoutState,
  ensureMentorshipState,
  ensureTradeManifest,
  equipLoadoutItem,
  establishStronghold,
  evaluateDivergenceEngine,
  executeGalacticDirective,
  findEventInStateOrCatalog,
  findJobInStateOrCatalog,
  formatStatProfileSummary,
  generateHighTierGovernanceEvents,
  generateProceduralAlternateEra,
  DOCTRINE_PILLAR_LABELS,
  getAvailableDecreeDoctrines,
  getAvailableDivergenceScenarios,
  getCrewPassiveBonuses,
  getDoctrineCabinetSummary,
  getDynamicCapAdjustment,
  getEffectiveEraData,
  getEffectivePlanetController,
  getEffectiveShipStats,
  getEffectiveStatForExpanded,
  getEffectiveStatProfile,
  getEraAccurateMasterCandidates,
  getEraAccurateRivalTemplates,
  getGalacticDirectivesForCharacter,
  getHeirloomById,
  getHighTierTransitionChoices,
  getJobTrackInfo,
  getLoadoutCapModifiers,
  getLoadoutCheckBonuses,
  getMasterCapBreakthroughs,
  getMaxCargoCapacity,
  getMaxCrewCapacity,
  getPlanetCommodityQuotes,
  getSovereigntySummaryForCharacter,
  getStatGrowthEfficiency,
  getStrongholdAnnualEconomy,
  getStrongholdCapBonuses,
  getTierAuthorityProfile,
  getTierImpactPercentage,
  getUnlockedHeirlooms,
  getUsedCargoSpace,
  inferDecreeKind,
  inferDecreePillar,
  installStarshipUpgrade,
  isSupremeJob,
  loadHallOfFame,
  maybeSpawnAnnualRival,
  repealGalacticDecree,
  mentorApprentice,
  participateInSectorSiege,
  pickSiegeCandidatePlanet,
  recruitApprentice,
  recruitShipCrew,
  registerProceduralJobsAndEvents,
  registerProceduralStateContent,
  resolveAnnualRivalPressure,
  resolveRivalEncounter,
  rollStatGrowthProfile,
  saveHallOfFameEntry,
  scanForRivalLead,
  seekMaster,
  sellTradeCargo,
  startStoryArc,
  stepAnnualMentorship,
  stepAnnualSectorSieges,
  stepProceduralGalacticYear,
  trainWithMaster,
  upgradeStrongholdWing,
  COMMAND_POLICY_CATALOG,
  CONFLICT_INSTIGATION_CATALOG,
  MAX_ACTIVE_COMMAND_POLICIES,
  MIN_POLICY_AND_CONFLICT_TIER,
  MIN_SUBORDINATE_COMMAND_TIER,
  SUBORDINATE_TASK_META,
  assignSubordinateTask,
  ensureCommandHierarchyState,
  getEffectiveCommandTier,
  getMaxCommandPoliciesForTier,
  instigateGalacticConflict,
  issueSubordinateOrder,
  recruitSubordinate,
  tickCommandHierarchyYear,
  toggleCommandPolicy,
  enactDynasticSuccessionLaw,
  getDynasticSuccessionLaws,
  ensureGalacticCrisesState,
  getRelevantActiveCrises,
  interveneInGalacticCrisis,
  stepAnnualGalacticCrises,
};
export {
  executeSovereigntyStatecraftAction,
  getSovereigntyStatecraftOptions,
} from './sovereigntyActions';
export {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  computeLoreMasterySummary,
  getAllEraClimates,
  getCharacterRankTier,
  getDecisionImpactScope,
  getEraAdjustedHeatDelta,
  getEraAdjustedLivingCost,
  getEraAdjustedTravelCost,
  getEraClimateProfile,
  getLoreStatBonusForEventChoice,
  studyLoreEntry,
  getAllJobThemes,
  getJobThemeById,
  resolveJobThemeProfile,
  type JobThemeId,
  type JobThemeProfile,
};
export {
  MAX_MILITARY_DEPLOYMENTS_PER_YEAR,
  applyMilitaryApproachToSession,
  applyMilitaryBattleOutcome,
  applyMilitaryObjectiveToSession,
  classifyMilitaryCareer,
  computeMilitaryShipBayBuffs,
  createDefaultMilitaryCombatState,
  createMilitaryBattleSession,
  declineWartimeSurpriseEngagement,
  ensureMilitaryCombatState,
  ensureMilitarySquadmates,
  getAvailableMilitaryDeployments,
  getCombatCommandScale,
  getCommandScaleLabel,
  getMilitaryApproachOptions,
  getMilitaryObjectiveOptions,
  pickSupport,
  recruitReplacementSquadmate,
  resolveBattleRound,
  retreatFromMilitaryBattle,
  rollWartimeSurpriseEngagement,
  supportOptions,
} from './militaryCombat';
import {
  generateInLawsForSpouse,
  getDistrictLivingCostMultiplier,
  getOverhaulSalaryMultiplier,
  tickLivingGalaxyOverhaulYear,
} from './livingGalaxyOverhaul';
export type {
  TransitionContinuationResolution,
  SubordinateDelegationTask,
  SubordinateDirectOrderId,
  SubordinateRecord,
  CommandPolicyId,
  CommandPolicyDef,
  ConflictInstigationVectorId,
  ConflictInstigationDef,
  CommandHierarchyState,
  BusinessOwnerPortfolioSummary,
  MarketDemandTier,
  PlanetMarketDemand,
};

import {
  ADULT_AGE,
  CHARACTER_GENDERS,
  MIN_DEFECTION_AGE,
  MIN_MARRIAGE_AGE,
  MIN_RETIREMENT_AGE,
  MIN_RETIREMENT_SERVICE_YEARS,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
  clamp,
  clampStartYearForEra,
  closeCurrentCareerEntry,
  emptyMinigameStats,
  extractDynastySurname,
  formatGalacticYear,
  getForceAlignmentLabel,
  getForceAlignmentTag,
  getGenderLabel,
  getGenderPronouns,
  getPlayableChildren,
  getReputationStanding,
  isChildRelationship,
  makeLogId,
  normalizeCharacterGender,
  type RngFn,
} from './enginePrimitives';
export {
  ADULT_AGE,
  CHARACTER_GENDERS,
  MIN_DEFECTION_AGE,
  MIN_MARRIAGE_AGE,
  MIN_RETIREMENT_AGE,
  MIN_RETIREMENT_SERVICE_YEARS,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
  clamp,
  clampStartYearForEra,
  closeCurrentCareerEntry,
  emptyMinigameStats,
  extractDynastySurname,
  formatGalacticYear,
  getForceAlignmentLabel,
  getForceAlignmentTag,
  getGenderLabel,
  getGenderPronouns,
  getPlayableChildren,
  getReputationStanding,
  isChildRelationship,
  makeLogId,
  normalizeCharacterGender,
  type RngFn,
};

import {
  filterLoreEntries,
  getAllLoreEntries,
  getLoreForChronicleEntry,
  getLoreForEra,
  getLoreForEvent,
  getLoreForFaction,
  getLoreForPlanet,
  getLoreForSpecies,
  getRelevantLoreEntries,
  isLoreRelevantToCharacter,
} from './loreQueries';
export {
  filterLoreEntries,
  getAllLoreEntries,
  getLoreForChronicleEntry,
  getLoreForEra,
  getLoreForEvent,
  getLoreForFaction,
  getLoreForPlanet,
  getLoreForSpecies,
  getRelevantLoreEntries,
  isLoreRelevantToCharacter,
};

import {
  HOMEWORLD_ALIASES,
  checkActivityEligibility,
  checkAssetEligibility,
  checkCrimeEligibility,
  checkFunMinigameEligibility,
  evaluateStatCheck,
  findTriggeredCareerMilestone,
  formatStatCheckLabel,
  getActiveFactionsForEra,
  getAnnualPensionTotal,
  getAvailableActivitiesForCharacter,
  getAvailableStarshipsForEra,
  getBestHyperdriveShip,
  getCareerMilestoneById,
  getCharacterCareerTier,
  getCurrentPlanet,
  getEffectivePlanets,
  getEraById,
  getEventById,
  getFactionById,
  getForcePowerById,
  getForcePowerPassiveBonusTotal,
  getJobArchetype,
  getJobById,
  getJobsForEra,
  getMilestoneAnnualStipendTotal,
  getMilestonePassiveBonusTotal,
  getMinigamesForJob,
  getPlanetById,
  getStarshipById,
  getTotalCareerYearsServed,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getTransitionOutcomeForFaction,
  getUpcomingCareerMilestonesForEra,
  getVisibleActivitiesForCharacter,
  normalizeHomeworldSlug,
  resolveHomeworldPlanet,
  validateCatalog,
} from './catalogIndex';
export {
  checkActivityEligibility,
  checkAssetEligibility,
  checkCrimeEligibility,
  checkFunMinigameEligibility,
  evaluateStatCheck,
  findTriggeredCareerMilestone,
  formatStatCheckLabel,
  getActiveFactionsForEra,
  getAnnualPensionTotal,
  getAvailableActivitiesForCharacter,
  getAvailableStarshipsForEra,
  getBestHyperdriveShip,
  getCareerMilestoneById,
  getCharacterCareerTier,
  getCurrentPlanet,
  getEffectivePlanets,
  getEraById,
  getEventById,
  getFactionById,
  getForcePowerById,
  getForcePowerPassiveBonusTotal,
  getJobArchetype,
  getJobById,
  getJobsForEra,
  getMilestoneAnnualStipendTotal,
  getMilestonePassiveBonusTotal,
  getMinigamesForJob,
  getPlanetById,
  getStarshipById,
  getTotalCareerYearsServed,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getTransitionOutcomeForFaction,
  getUpcomingCareerMilestonesForEra,
  getVisibleActivitiesForCharacter,
  resolveHomeworldPlanet,
  validateCatalog,
};

import {
  donateGalacticCharity,
  evaluateLifeRibbons,
  fundEndgameProject,
  getLegacyScore,
  publishHoloMemoirs,
} from './legacyAndCharity';
export {
  donateGalacticCharity,
  evaluateLifeRibbons,
  fundEndgameProject,
  getLegacyScore,
  publishHoloMemoirs,
};

import {
  attemptPrisonEscape,
  bribePrisonGuard,
  commitCrimeSidegig,
  getCrimeRankLabel,
  hirePrisonLawyer,
  incarcerateCharacter,
  joinPrisonGang,
  launderCredits,
  prisonYardWorkout,
  servePrisonLabor,
  startPrisonRiot,
} from './prisonAndCrime';
export {
  attemptPrisonEscape,
  bribePrisonGuard,
  commitCrimeSidegig,
  getCrimeRankLabel,
  hirePrisonLawyer,
  incarcerateCharacter,
  joinPrisonGang,
  launderCredits,
  prisonYardWorkout,
  servePrisonLabor,
  startPrisonRiot,
};

import {
  ADOPTION_COST,
  CHILD_FIRST_NAMES,
  MAX_CHILDREN,
  MIN_PARENT_AGE,
  adoptFoundling,
  calculateChildInheritance,
  canCourtRelationship,
  continueAsChild,
  courtCompanion,
  designateDynastyHeir,
  getSuccessionReadinessPreview,
  haveChildWithPartner,
  mentorDynastyChild,
  reconcileWillDirectives,
  relocateChildToParentPlanet,
  setUnifiedEstateWill,
} from './dynastySuccession';
export {
  ADOPTION_COST,
  CHILD_FIRST_NAMES,
  MAX_CHILDREN,
  MIN_PARENT_AGE,
  adoptFoundling,
  calculateChildInheritance,
  canCourtRelationship,
  continueAsChild,
  courtCompanion,
  designateDynastyHeir,
  getSuccessionReadinessPreview,
  haveChildWithPartner,
  mentorDynastyChild,
  reconcileWillDirectives,
  relocateChildToParentPlanet,
  setUnifiedEstateWill,
};

export const DEFAULT_DATA_BASE_PATH = './data';
export const DEFAULT_JOBS_BASE_PATH = DEFAULT_DATA_BASE_PATH;
export const RANDOM_EVENT_CHANCE = 0.65;

// Per-era caches so only the active era's jobs_[era_id].json and events_[era_id].json are fetched
const eraJobsCache = new Map<string, JobData[]>();
const eraEventsCache = new Map<string, EventData[]>();
let transitionsCache: EraTransition[] | null = null;
let planetsCache: PlanetData[] | null = null;
let starshipsCache: StarshipData[] | null = null;
let forcePowersCache: ForcePowerData[] | null = null;
let careerMilestonesCache: CareerMilestoneData[] | null = null;
let activitiesCache: ActivityData[] | null = null;

export function clearEraJobsCache(eraId?: string): void {
  if (eraId) {
    eraJobsCache.delete(eraId);
  } else {
    eraJobsCache.clear();
  }
}

export function clearEraDataCaches(eraId?: string): void {
  if (eraId) {
    eraJobsCache.delete(eraId);
    eraEventsCache.delete(eraId);
  } else {
    eraJobsCache.clear();
    eraEventsCache.clear();
    transitionsCache = null;
    planetsCache = null;
    starshipsCache = null;
    forcePowersCache = null;
    careerMilestonesCache = null;
    activitiesCache = null;
  }
}

export function getEraJobsUrl(
  eraId: string,
  basePath: string = DEFAULT_DATA_BASE_PATH
): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  const safeEraId = encodeURIComponent(eraId.trim());
  return `${cleanBase}/jobs_${safeEraId}.json`;
}

export function getEraEventsUrl(
  eraId: string,
  basePath: string = DEFAULT_DATA_BASE_PATH
): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  const safeEraId = encodeURIComponent(eraId.trim());
  return `${cleanBase}/events_${safeEraId}.json`;
}

export function getTransitionsUrl(basePath: string = DEFAULT_DATA_BASE_PATH): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return `${cleanBase}/transitions.json`;
}

export function getPlanetsUrl(basePath: string = DEFAULT_DATA_BASE_PATH): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return `${cleanBase}/planets.json`;
}

export function getStarshipsUrl(basePath: string = DEFAULT_DATA_BASE_PATH): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return `${cleanBase}/starships.json`;
}

export function getForcePowersUrl(basePath: string = DEFAULT_DATA_BASE_PATH): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return `${cleanBase}/force_powers.json`;
}

export function getCareerMilestonesUrl(basePath: string = DEFAULT_DATA_BASE_PATH): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return `${cleanBase}/career_milestones.json`;
}

export function getActivitiesUrl(basePath: string = DEFAULT_DATA_BASE_PATH): string {
  const cleanBase = basePath.replace(/\/+$/, '');
  return `${cleanBase}/activities.json`;
}

function readLocalJsonViaXhr(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error(`XMLHttpRequest unavailable for local asset ${url}`));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.overrideMimeType?.('application/json');
    xhr.onload = () => {
      if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (parseErr) {
          reject(parseErr);
        }
      } else {
        reject(new Error(`Local XHR failed for ${url} (status ${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error(`Local XHR network error for ${url}`));
    xhr.send();
  });
}

async function fetchJsonArray<T>(
  url: string,
  label: string,
  fetcher?: (url: string) => Promise<unknown>
): Promise<T[]> {
  let payload: unknown;
  if (fetcher) {
    payload = await fetcher(url);
  } else {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok && response.status !== 0) {
        throw new Error(`Failed to fetch ${label} from ${url} (HTTP ${response.status})`);
      }
      payload = await response.json();
    } catch (fetchErr) {
      // Android WebView offline APKs running on file:// can block fetch() while permitting XHR
      const isFileProtocol =
        typeof window !== 'undefined' && window.location?.protocol === 'file:';
      if (isFileProtocol) {
        payload = await readLocalJsonViaXhr(url);
      } else {
        throw fetchErr;
      }
    }
  }
  if (!Array.isArray(payload)) {
    throw new Error(`Invalid ${label} payload at ${url}: expected JSON array.`);
  }
  return payload as T[];
}

/**
 * Fetches ONLY the matching `data/jobs_[era_id].json` file.
 */
export async function loadJobsForEra(
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<JobData[]> {
  if (!eraId) {
    throw new Error('Cannot load era jobs without a valid eraId.');
  }
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && eraJobsCache.has(eraId)) {
    return eraJobsCache.get(eraId)!;
  }

  const url = getEraJobsUrl(eraId, basePath);
  const jobs = await fetchJsonArray<JobData>(url, `jobs for era "${eraId}"`, fetcher);
  eraJobsCache.set(eraId, jobs);
  return jobs;
}

/**
 * Fetches ONLY the matching `data/events_[era_id].json` file.
 */
export async function loadEventsForEra(
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<EventData[]> {
  if (!eraId) {
    throw new Error('Cannot load era events without a valid eraId.');
  }
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && eraEventsCache.has(eraId)) {
    return eraEventsCache.get(eraId)!;
  }

  const url = getEraEventsUrl(eraId, basePath);
  const events = await fetchJsonArray<EventData>(url, `events for era "${eraId}"`, fetcher);
  eraEventsCache.set(eraId, events);
  return events;
}

/**
 * Fetches `data/transitions.json` containing fixed-year galactic era transition events.
 */
export async function loadTransitions(
  options: LoadEraDataOptions = {}
): Promise<EraTransition[]> {
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && transitionsCache) {
    return transitionsCache;
  }

  const url = getTransitionsUrl(basePath);
  const transitions = await fetchJsonArray<EraTransition>(url, 'galactic transitions', fetcher);
  transitionsCache = transitions;
  return transitions;
}

/**
 * Fetches `data/planets.json` containing galactic worlds and era controllers.
 */
export async function loadPlanets(
  options: LoadEraDataOptions = {}
): Promise<PlanetData[]> {
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && planetsCache) return planetsCache;
  const url = getPlanetsUrl(basePath);
  const planets = await fetchJsonArray<PlanetData>(url, 'galactic planets', fetcher);
  planetsCache = planets;
  return planets;
}

/**
 * Fetches `data/starships.json` containing purchasable era starships & speeders.
 */
export async function loadStarships(
  options: LoadEraDataOptions = {}
): Promise<StarshipData[]> {
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && starshipsCache) return starshipsCache;
  const url = getStarshipsUrl(basePath);
  const starships = await fetchJsonArray<StarshipData>(url, 'galactic starships', fetcher);
  starshipsCache = starships;
  return starships;
}

/**
 * Fetches `data/force_powers.json` containing learnable Light, Dark, and Neutral Force abilities.
 */
export async function loadForcePowers(
  options: LoadEraDataOptions = {}
): Promise<ForcePowerData[]> {
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && forcePowersCache) return forcePowersCache;
  const url = getForcePowersUrl(basePath);
  const powers = await fetchJsonArray<ForcePowerData>(url, 'Force powers', fetcher);
  forcePowersCache = powers;
  return powers;
}

/**
 * Fetches `data/career_milestones.json` containing high-tier career reward events.
 */
export async function loadCareerMilestones(
  options: LoadEraDataOptions = {}
): Promise<CareerMilestoneData[]> {
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && careerMilestonesCache) return careerMilestonesCache;
  const url = getCareerMilestonesUrl(basePath);
  const milestones = await fetchJsonArray<CareerMilestoneData>(
    url,
    'career milestones',
    fetcher
  );
  careerMilestonesCache = milestones;
  return milestones;
}

/**
 * Fetches `data/activities.json` containing the 15 categorized BitLife-style Star Wars activities.
 */
export async function loadActivities(
  options: LoadEraDataOptions = {}
): Promise<ActivityData[]> {
  const {
    basePath = DEFAULT_DATA_BASE_PATH,
    fetcher,
    forceReload = false,
  } = options;

  if (!forceReload && activitiesCache) return activitiesCache;
  const url = getActivitiesUrl(basePath);
  const activities = await fetchJsonArray<ActivityData>(
    url,
    'galactic activities',
    fetcher
  );
  activitiesCache = activities;
  return activities;
}

/**
 * Hydrates a base catalog with ONLY the requested era's `data/jobs_[era_id].json`,
 * `data/events_[era_id].json`, `data/transitions.json`, and expansion catalogs
 * (`planets.json`, `starships.json`, `force_powers.json`, `career_milestones.json`, `activities.json`).
 */
export async function hydrateCatalogForEra(
  baseCatalog: GameCatalog,
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<GameCatalog> {
  const [
    eraJobs,
    eraEvents,
    transitions,
    planets,
    starships,
    forcePowers,
    careerMilestones,
    activities,
  ] = await Promise.all([
    loadJobsForEra(eraId, options),
    loadEventsForEra(eraId, options),
    loadTransitions(options),
    loadPlanets(options).catch(() => baseCatalog.planets),
    loadStarships(options).catch(() => baseCatalog.starships),
    loadForcePowers(options).catch(() => baseCatalog.forcePowers),
    loadCareerMilestones(options).catch(() => baseCatalog.careerMilestones),
    loadActivities(options).catch(() => baseCatalog.activities),
  ]);

  return {
    ...baseCatalog,
    jobs: eraJobs,
    events: eraEvents,
    transitions,
    planets,
    starships,
    forcePowers,
    careerMilestones,
    activities,
  };
}

/**
 * Startup helper that resolves the target era and dynamically fetches
 * `data/jobs_[era_id].json`, `data/events_[era_id].json`, and `data/transitions.json`.
 */
export async function initializeEngineForEra(
  baseCatalog: GameCatalog,
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<{
  catalog: GameCatalog;
  jobs: JobData[];
  events: EventData[];
  transitions: EraTransition[];
  eraId: string;
}> {
  const validEra = getEraById(baseCatalog, eraId) ?? baseCatalog.eras[0];
  if (!validEra) {
    throw new Error('Catalog must contain at least one era.');
  }
  const catalog = await hydrateCatalogForEra(baseCatalog, validEra.id, options);
  return {
    eraId: validEra.id,
    jobs: catalog.jobs,
    events: catalog.events,
    transitions: catalog.transitions,
    catalog,
  };
}

// Primitives, catalog indices, and validation live in ./enginePrimitives and ./catalogIndex.

export function createCharacter(
  catalog: GameCatalog,
  options: CreateCharacterOptions,
  rng: RngFn = Math.random
): CharacterState {
  const era = getEraById(catalog, options.eraId) ?? catalog.eras[0];
  if (!era) {
    throw new Error('Catalog must define at least one era.');
  }

  const origin = options.originId ? getOriginTraitById(options.originId) : null;
  const heirloom = options.heirloomId ? getHeirloomById(options.heirloomId) : null;

  const species =
    era.speciesPool.find((s) => s.id === options.speciesId) ??
    era.speciesPool[Math.floor(rng() * era.speciesPool.length)] ??
    era.speciesPool[0];

  const validFactions = getActiveFactionsForEra(catalog, era.id);
  const startingFaction =
    validFactions.find((f) => f.id === options.factionId) ??
    validFactions.find((f) => f.id === era.defaultFactionId) ??
    validFactions[0];

  const requestedHomeworld = options.homeworld?.trim();
  const matchedPoolHomeworld = requestedHomeworld
    ? species.homeworlds.find((w) => w.toLowerCase() === requestedHomeworld.toLowerCase())
    : undefined;

  let factionHubHomeworld: string | undefined;
  if (!requestedHomeworld && startingFaction.id !== 'independent_civilian') {
    const facEntryJobs = (catalog.jobs ?? [])
      .filter(
        (j) =>
          j.era.includes(era.id) &&
          j.faction === startingFaction.id &&
          j.rankTier <= 2
      )
      .sort((a, b) => a.rankTier - b.rankTier);
    if (facEntryJobs.length > 0) {
      const hasAnyPlanetFreeEntry = facEntryJobs.some(
        (j) => getRequiredPlanetsForJob(j, catalog).length === 0
      );
      if (!hasAnyPlanetFreeEntry) {
        const hubPlanets = getRequiredPlanetsForJob(facEntryJobs[0], catalog);
        if (hubPlanets.length > 0) {
          factionHubHomeworld = hubPlanets[0].name;
        }
      }
    }
  }

  const homeworld =
    matchedPoolHomeworld ??
    (requestedHomeworld && resolveHomeworldPlanet(catalog, requestedHomeworld)
      ? resolveHomeworldPlanet(catalog, requestedHomeworld)!.name
      : undefined) ??
    factionHubHomeworld ??
    species.homeworlds[Math.floor(rng() * species.homeworlds.length)] ??
    species.homeworlds[0];

  const forceSensitive =
    typeof options.forceSensitive === 'boolean'
      ? options.forceSensitive
      : rng() < 0.22 + species.forceAffinityBonus + (origin?.forceAffinityBonus ?? 0);

  const startingAge = clamp(options.startingAge ?? 0, 0, 30);
  const isChild = startingAge < ADULT_AGE;

  const rollStat = (base: number, mod = 0) =>
    clamp(base + Math.floor(rng() * 14) - 4 + mod, 6, 95);

  const stats = {
    health: clamp(
      86 +
        Math.floor(rng() * 12) +
        (species.statModifiers.health ?? 0) +
        (origin?.statBonuses.health ?? 0) +
        (heirloom?.statBonuses.health ?? 0),
      60,
      ATTRIBUTE_HARD_MAX
    ),
    morale: clamp(
      76 + Math.floor(rng() * 16) + (origin?.statBonuses.morale ?? 0),
      50,
      ATTRIBUTE_HARD_MAX
    ),
    intellect: rollStat(
      isChild ? 12 : 26,
      (species.statModifiers.intellect ?? 0) +
        (origin?.statBonuses.intellect ?? 0) +
        (heirloom?.statBonuses.intellect ?? 0)
    ),
    combat: rollStat(
      isChild ? 10 : 24,
      (species.statModifiers.combat ?? 0) +
        (origin?.statBonuses.combat ?? 0) +
        (heirloom?.statBonuses.combat ?? 0)
    ),
    charisma: rollStat(
      isChild ? 14 : 26,
      (species.statModifiers.charisma ?? 0) +
        (origin?.statBonuses.charisma ?? 0) +
        (heirloom?.statBonuses.charisma ?? 0)
    ),
  };

  const activeFactionIdSet = new Set(validFactions.map((f) => f.id));
  const factionRep: Record<string, number> = {};
  for (const fac of catalog.factions) {
    let baseRep = fac.startingRep;
    if (fac.id === startingFaction.id) {
      baseRep = Math.max(baseRep, 25) + (heirloom?.startingRepBonus ?? 0);
    } else if (startingFaction.rivals.includes(fac.id)) {
      baseRep = Math.min(baseRep, -25);
    }
    // Apply data-driven origin starting reputation deltas strictly for factions active in the selected era
    if (origin && activeFactionIdSet.has(fac.id)) {
      const originRepDelta = origin.startingRepDeltas?.[fac.id] ?? 0;
      if (originRepDelta !== 0) {
        baseRep += originRepDelta;
      }
    }
    factionRep[fac.id] = clamp(baseRep, -100, 100);
  }

  const startCredits =
    (isChild ? 0 : 1600 + Math.floor(rng() * 800)) +
    (origin?.startingCreditsBonus ?? 0) +
    (heirloom?.startingCreditsBonus ?? 0);
  const starterAsset = catalog.life.assets.find((a) => a.price === 0);
  const charName = options.name.trim() || 'Kaelen Vey';
  const charGender: CharacterGender = normalizeCharacterGender(options.gender ?? 'male');
  const genderLabel = getGenderLabel(charGender);
  const startYear = clampStartYearForEra(era, options.startingYear);

  const originEraFlavor = origin ? resolveOriginEraFlavor(origin, era.id) : '';
  const originClause = origin
    ? ` Background: ${origin.name} — ${originEraFlavor} (${origin.summary}).`
    : '';
  const heirloomClause = heirloom ? ` Dynasty Heirloom: ${heirloom.name} (${heirloom.summary}).` : '';

  const matchedHomePlanet = resolveHomeworldPlanet(catalog, homeworld);
  const birthPlanetId = matchedHomePlanet?.id ?? catalog.planets[0]?.id ?? 'coruscant';
  const currentPlanetId = birthPlanetId;

  const familySeed =
    options.familySeed ??
    generateFamilyBackgroundSeed(
      catalog,
      {
        characterName: charName,
        eraId: era.id,
        speciesId: species.id,
        homeworld,
        factionId: startingFaction.id,
        originId: origin?.id,
        startingAge,
        forceSensitive,
      },
      rng
    );

  const initialParentRelationships: RelationshipRecord[] = familySeed.parents.map((p) => ({
    id: p.id,
    name: p.name,
    role: p.relationshipRole,
    relationTitle: p.roleLabel,
    gender:
      p.roleLabel === 'Mother'
        ? 'female'
        : p.roleLabel === 'Father'
          ? 'male'
          : 'non-binary',
    species: p.speciesName || species.name,
    speciesId: p.speciesId || species.id,
    affinity: clamp(p.startingAffinity, 0, 100),
    age: p.age,
    occupation: p.occupation,
    careerTier: p.careerTier,
    loreBio: p.loreBio,
    alive: p.alive,
    deceasedYear: p.alive ? undefined : startYear - 2,
    causeOfDeath: p.causeOfDeath,
    birthPlanetId,
    birthHomeworld: homeworld,
  }));

  const initialChronicle: ChronicleEntry[] = [
    {
      id: makeLogId('birth', startYear, startingAge, 1),
      year: startYear,
      age: startingAge,
      type: 'milestone',
      title: isChild ? `Born on ${homeworld}` : `Chronicle Opened — ${era.name}`,
      body: isChild
        ? `${familySeed.familyPrologue} ${charName}, a newborn ${genderLabel.toLowerCase()} ${species.name}, enters the galaxy on ${homeworld} during ${era.name} (${formatGalacticYear(startYear)}) under the banner of ${startingFaction.name}.${originClause}${heirloomClause}${
            forceSensitive
              ? ' Even in infancy, a quiet resonance in the Force lingers around your crib.'
              : ''
          }`
        : `${familySeed.familyPrologue} ${charName}, a ${genderLabel.toLowerCase()} ${species.name} from ${homeworld}, steps into galactic history in ${formatGalacticYear(startYear)} aligned with ${startingFaction.name}.${originClause}${heirloomClause}${
            forceSensitive
              ? ' An unmistakable resonance in the Force hums quietly beneath your instincts.'
              : ''
          }`,
    },
  ];

  const triggeredMilestones: string[] = [];
  for (const ms of era.galacticMilestones) {
    if (ms.year < startYear) {
      triggeredMilestones.push(`${era.id}:${ms.year}`);
    } else if (ms.year === startYear) {
      triggeredMilestones.push(`${era.id}:${ms.year}`);
      initialChronicle.unshift({
        id: makeLogId('ms', startYear, startingAge, 2),
        year: startYear,
        age: startingAge,
        type: 'milestone',
        title: ms.title,
        body: ms.description,
      });
    }
  }

  // Mark transitions that already happened on or before the starting year as already passed
  const triggeredTransitions = catalog.transitions
    .filter((t) => t.trigger_year <= startYear)
    .map((t) => t.id);

  const initialAlignment =
    startingFaction.alignment === 'dark'
      ? -15
      : startingFaction.alignment === 'light' || startingFaction.alignment === 'rebellion'
        ? 15
        : 0;

  const charId = `char_${Date.now()}_${Math.floor(rng() * 10000)}`;
  const initialForceLevel = forceSensitive
    ? clamp(
        (isChild ? 12 + Math.floor(rng() * 10) : 24 + Math.floor(rng() * 12)) +
          (heirloom?.statBonuses.forceLevel ?? 0),
        0,
        100
      )
    : 0;

  const statProfile = rollStatGrowthProfile({
    species,
    origin,
    homePlanet: matchedHomePlanet ?? null,
    heirloom: heirloom ?? null,
    forceSensitive,
    rng,
  });

  const cappedStats = {
    ...stats,
    intellect: Math.min(stats.intellect, statProfile.caps.intellect),
    combat: Math.min(stats.combat, statProfile.caps.combat),
    charisma: Math.min(stats.charisma, statProfile.caps.charisma),
  };
  const cappedForceLevel = forceSensitive
    ? Math.min(initialForceLevel, statProfile.caps.forceLevel)
    : 0;

  const birthIndex = initialChronicle.findIndex((entry) => entry.id.startsWith('birth_'));
  const targetChronicleIdx = birthIndex >= 0 ? birthIndex : initialChronicle.length - 1;
  if (targetChronicleIdx >= 0) {
    initialChronicle[targetChronicleIdx] = {
      ...initialChronicle[targetChronicleIdx],
      body: `${initialChronicle[targetChronicleIdx].body} Innate Aptitude: ${formatStatProfileSummary(statProfile, forceSensitive)}.`,
    };
  }

  const baseCharacter: CharacterState = {
    version: SAVE_SCHEMA_VERSION,
    id: charId,
    name: charName,
    gender: charGender,
    speciesId: species.id,
    speciesName: species.name,
    homeworld,
    birthPlanetId,
    currentPlanetId,
    eraId: era.id,
    currentYear: startYear,
    age: startingAge,
    activeTempEvent: null,
    pendingPromotionOffer: null,
    lifespanMin: species.lifespanMin,
    lifespanMax: species.lifespanMax,
    alive: true,
    causeOfDeath: null,
    factionId: startingFaction.id,
    factionRep,
    stats: cappedStats,
    statProfile,
    statProgress: {},
    annualStatGains: {},
    credits: startCredits,
    peakCredits: Math.max(startCredits, 0),
    forceSensitive,
    forceLevel: cappedForceLevel,
    forceAlignment: forceSensitive ? initialAlignment : 0,
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: 1,
    retirement: null,
    careerHistory: [],
    ownedAssetIds: starterAsset ? [starterAsset.id] : [],
    ownedStarshipIds: [],
    completedEducationIds: [],
    activeEducation: null,
    ownedPets: [],
    portfolio: {},
    marketPrices: {},
    ownedEndgameProjectIds: [],
    unlockedRibbonIds: [],
    crimeNotoriety: 0,
    prisonGang: null,
    memoirsPublished: false,
    originId: origin?.id,
    originName: origin?.name,
    minigameStats: emptyMinigameStats(),
    promotionMerit: heirloom?.startingMeritBonus ?? 0,
    unlockedMilestoneIds: [],
    ownedUniqueGear: [],
    relationships: initialParentRelationships,
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    annualApLedger: createEmptyAnnualApLedger(),
    triggeredUniqueEvents: [],
    triggeredMilestones,
    triggeredTransitions,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    pendingEventId: null,
    prison: null,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    galactic_heat: 0,
    activities_this_year: {},
    generation: 1,
    dynastyName: extractDynastySurname(charName),
    parentSummary: null,
    familyPrologue: familySeed.familyPrologue,
    familyStructure: familySeed.structure,
    galacticState: createInitialGalacticTimelineState(era.id, catalog),
    rivals: [],
    shipCrew: [],
    activeStoryArcs: [],
    completedStoryArcIds: [],
    heirloomId: heirloom?.id ?? null,
    mentorship: {
      activeMaster: null,
      completedMasterIds: [],
      apprentice: null,
      capBreakthroughs: {},
    },
    tradeManifest: {
      cargo: {},
      avgCost: {},
      totalProfitEarned: 0,
      smugglingRunsCompleted: 0,
    },
    stronghold: null,
    loadout: {
      ownedItemIds: [],
      equippedBySlot: {},
    },
    shipUpgradesByShipId: {},
    activeSieges: (() => {
      const seedState = {
        eraId: era.id,
        currentYear: startYear,
        factionId: startingFaction.id,
        activeSieges: [],
        galacticState: { planetControlOverrides: {} },
      } as unknown as CharacterState;
      const initialSiege = pickSiegeCandidatePlanet(seedState, catalog, rng);
      return initialSiege ? [initialSiege] : [];
    })(),
    parentEntryId: null,
    electionState: ensureElectionState({}),
    debtState: ensureDebtState({}),
    holoNetNews: seedInitialHoloNetNews(era.id, startYear, catalog, rng),
    chronicle: initialChronicle,
  };

  const hydratedWorldStory = ensureWorldStoryState(baseCharacter, catalog);
  const homeRoot = getHomeworldRootTrait({ ...baseCharacter, worldStory: hydratedWorldStory }, catalog);
  const rootBonuses = homeRoot.trait.bonuses;
  const birthWorldLine = formatWorldLandmarkProse(
    { ...baseCharacter, worldStory: hydratedWorldStory },
    catalog,
    'birth'
  );
  const enrichedChronicle = baseCharacter.chronicle.map((entry, idx) =>
    idx === targetChronicleIdx
      ? { ...entry, body: `${entry.body} ${birthWorldLine}` }
      : entry
  );

  const scenarioDef = options.scenarioId ? getScenarioById(options.scenarioId) : null;
  const scenarioBonuses = scenarioDef?.statBonuses ?? {};
  const sandboxForceLocked = options.sandboxRules?.forceLock;
  const resolvedForceSensitive =
    sandboxForceLocked === 'always'
      ? true
      : sandboxForceLocked === 'never'
        ? false
        : baseCharacter.forceSensitive;
  const resolvedCredits =
    options.sandboxRules?.startingCreditsOverride !== undefined &&
    options.sandboxRules.startingCreditsOverride > 0
      ? options.sandboxRules.startingCreditsOverride
      : scenarioDef
        ? Math.max(baseCharacter.credits, scenarioDef.startingCredits)
        : baseCharacter.credits;

  const weeklyMeta = options.scenarioId
    ? getWeeklyChallengeByScenarioId(options.scenarioId, catalog)
    : null;
  const weeklyRepBonus = weeklyMeta
    ? weeklyMeta.mutators.reduce((sum, m) => sum + (m.startingRepBonus ?? 0), 0)
    : 0;
  const weeklyHeatBonus = weeklyMeta
    ? weeklyMeta.mutators.reduce((sum, m) => sum + (m.startingHeatDelta ?? 0), 0)
    : 0;
  const resolvedFactionRep =
    weeklyRepBonus !== 0
      ? {
          ...baseCharacter.factionRep,
          [baseCharacter.factionId]: clamp(
            (baseCharacter.factionRep[baseCharacter.factionId] ?? 0) + weeklyRepBonus,
            -100,
            100
          ),
        }
      : baseCharacter.factionRep;

  const createdCharacter: CharacterState = {
    ...baseCharacter,
    age: scenarioDef && options.startingAge === undefined ? scenarioDef.startingAge : baseCharacter.age,
    credits: resolvedCredits,
    peakCredits: Math.max(baseCharacter.peakCredits, resolvedCredits),
    factionRep: resolvedFactionRep,
    galactic_heat: clamp(baseCharacter.galactic_heat + weeklyHeatBonus, 0, 100),
    forceSensitive: resolvedForceSensitive,
    stats: {
      ...baseCharacter.stats,
      health: clamp(baseCharacter.stats.health + (scenarioBonuses.health ?? 0), 0, 100),
      intellect: clamp(baseCharacter.stats.intellect + (rootBonuses.intellect ?? 0) + (scenarioBonuses.intellect ?? 0), 0, 100),
      combat: clamp(baseCharacter.stats.combat + (rootBonuses.combat ?? 0) + (scenarioBonuses.combat ?? 0), 0, 100),
      charisma: clamp(baseCharacter.stats.charisma + (rootBonuses.charisma ?? 0) + (scenarioBonuses.charisma ?? 0), 0, 100),
      morale: clamp(baseCharacter.stats.morale + (rootBonuses.morale ?? 0) + (scenarioBonuses.morale ?? 0), 0, 100),
    },
    forceLevel: resolvedForceSensitive
      ? clamp(Math.max(12, baseCharacter.forceLevel) + (rootBonuses.forceLevel ?? 0), 0, 100)
      : 0,
    worldStory: hydratedWorldStory,
    deepLife: createInitialDeepLifeState(species.id),
    sandboxRules: options.sandboxRules,
    activeScenario: options.scenarioId ? createScenarioInitialProgress(options.scenarioId) : null,
    chronicle: enrichedChronicle,
    storyEngine: createInitialStoryEngineState(baseCharacter),
  };

  const fresh = syncDeepLifeMilestones(enforceAttributeHardCaps(createdCharacter));
  const player = options.livingGalaxy ? activateWorld(fresh) : fresh;
  const ready = catalog.planets.length ? { ...player, winds: opening(player, catalog, true) } : player;
  if (options.beaconStart) return openBeacon(ready,catalog);
  if (options.refugeeStart) return openingPassage(ready,catalog);
  return options.bactaStart ? openingConvoy(ready,catalog) : ready;
}

// Career tier, cumulative service years, and pension helpers are re-exported from ./catalogIndex.

const JOB_PLANET_TITLE_MATCHERS: ReadonlyArray<{ planetId: string; regex: RegExp }> = [
  { planetId: 'coruscant', regex: /\b(coruscant|coruscanti|level 1313)\b/i },
  { planetId: 'tatooine', regex: /\b(tatooine|mos eisley|mos espa)\b/i },
  { planetId: 'naboo', regex: /\b(naboo|theed)\b/i },
  { planetId: 'nar_shaddaa', regex: /\b(nar shaddaa|nar_shaddaa)\b/i },
  { planetId: 'mandalore', regex: /\b(mandalore|sundari)\b/i },
  { planetId: 'korriban', regex: /\b(korriban|moraband)\b/i },
  { planetId: 'lothal', regex: /\b(lothal)\b/i },
  { planetId: 'onderon', regex: /\b(onderon|iziz)\b/i },
  { planetId: 'christophsis', regex: /\b(christophsis)\b/i },
  { planetId: 'dantooine', regex: /\b(dantooine)\b/i },
  { planetId: 'corellia', regex: /\b(corellia|corellian|corsec)\b/i },
  { planetId: 'bespin', regex: /\b(bespin|cloud city|cloud_city)\b/i },
  { planetId: 'kashyyyk', regex: /\b(kashyyyk|kachirho|wroshyr)\b/i },
  { planetId: 'mon_cala', regex: /\b(mon cala|mon calamari|mon_cala|dac)\b/i },
  { planetId: 'csilla', regex: /\b(csilla)\b/i },
  { planetId: 'kamino', regex: /\b(kamino|kaminoan|tipoca)\b/i },
  { planetId: 'mustafar', regex: /\b(mustafar|fortress inquisitorius)\b/i },
  { planetId: 'dathomir', regex: /\b(dathomir)\b/i },
  { planetId: 'canto_bight', regex: /\b(canto bight|canto_bight|cantonica)\b/i },
  { planetId: 'dagobah', regex: /\b(dagobah)\b/i },
  { planetId: 'exegol', regex: /\b(exegol)\b/i },
  { planetId: 'alderaan', regex: /\b(alderaan|alderaanian)\b/i },
  { planetId: 'kuat', regex: /\b(kuat)\b/i },
  { planetId: 'tython', regex: /\b(tython)\b/i },
  { planetId: 'jakku', regex: /\b(jakku)\b/i },
  { planetId: 'ord_mantell', regex: /\b(ord mantell|ord_mantell)\b/i },
  { planetId: 'ryloth', regex: /\b(ryloth)\b/i },
  { planetId: 'geonosis', regex: /\b(geonosis|geonosian)\b/i },
  { planetId: 'kessel', regex: /\b(kessel)\b/i },
  { planetId: 'hoth', regex: /\b(hoth|echo base)\b/i },
  { planetId: 'endor', regex: /\b(endor)\b/i },
  { planetId: 'scarif', regex: /\b(scarif)\b/i },
  { planetId: 'taris', regex: /\b(taris)\b/i },
  { planetId: 'malachor', regex: /\b(malachor)\b/i },
  { planetId: 'odessen', regex: /\b(odessen)\b/i },
  { planetId: 'ilum', regex: /\b(ilum|starkiller)\b/i },
];

/**
 * Resolves any specific charted planet(s) a career role is stationed on,
 * either from explicit job.requirements.planetIds or when a planet / planetary landmark
 * is named in the job's title or identifier.
 */
export function getRequiredPlanetsForJob(
  job: JobData,
  catalog: GameCatalog
): PlanetData[] {
  const matchedIds = new Set<string>();

  if (Array.isArray(job.requirements?.planetIds) && job.requirements.planetIds.length > 0) {
    for (const pid of job.requirements.planetIds) {
      if (pid) matchedIds.add(pid);
    }
  } else {
    const titleAndId = `${job.title} ${job.id}`;
    for (const matcher of JOB_PLANET_TITLE_MATCHERS) {
      if (matcher.regex.test(titleAndId)) {
        matchedIds.add(matcher.planetId);
      }
    }
  }

  if (matchedIds.size === 0) return [];
  const planets: PlanetData[] = [];
  for (const pid of matchedIds) {
    const p = getPlanetById(catalog, pid);
    if (p) planets.push(p);
  }
  return planets;
}

export function checkJobEligibility(
  state: CharacterState,
  job: JobData,
  catalog: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];

  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Cannot apply while incarcerated');
  if (state.world?.collapsed.includes(job.faction)) reasons.push('This government has dissolved');
  if (!job.era.includes(state.eraId)) reasons.push('Unavailable in the current galactic era');
  if (state.currentJobId === job.id) reasons.push('Current active assignment');

  const isJediYouthInduction =
    job.faction === 'jedi_order' &&
    job.rankTier <= 2 &&
    /youngling|padawan|journeyer/i.test(job.title);
  const requiredPlanets = getRequiredPlanetsForJob(job, catalog);
  if (
    !isJediYouthInduction &&
    requiredPlanets.length > 0 &&
    !requiredPlanets.some((p) => p.id === state.currentPlanetId)
  ) {
    const currentPlanet = getPlanetById(catalog, state.currentPlanetId);
    const requiredLabel = requiredPlanets.map((p) => p.name).join(' or ');
    reasons.push(
      `Requires traveling to ${requiredLabel} (currently on ${currentPlanet?.name ?? state.currentPlanetId})`
    );
  }

  const playerTier = getCharacterCareerTier(state, catalog);
  const isDirectJediPadawanEntry =
    job.faction === 'jedi_order' &&
    job.rankTier === 2 &&
    /padawan|journeyer/i.test(job.title) &&
    state.forceSensitive &&
    state.age >= 12;
  if (job.rankTier > playerTier && !isDirectJediPadawanEntry) {
    reasons.push(
      `Requires Tier ${job.rankTier} (Current Tier: ${playerTier}) — earn higher tiers through promotion`
    );
  }

  const minAge = job.requirements.minAge ?? job.requirements.min_age ?? ADULT_AGE;
  if (state.age < minAge) reasons.push(`Requires Age ${minAge}+`);

  if (
    Array.isArray(job.requirements.species) &&
    job.requirements.species.length > 0 &&
    !job.requirements.species.includes(state.speciesId)
  ) {
    const allowedLabel = job.requirements.species
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' / ');
    reasons.push(`Restricted to ${allowedLabel} species`);
  }

  const faction = getFactionById(catalog, job.faction);
  const currentRep = state.factionRep[job.faction] ?? 0;
  const minRep = job.requirements.minFactionRep ?? job.requirements.reputation ?? -100;
  const effectiveMinRep =
    job.rankTier === 1 && job.faction === state.factionId && minRep <= 0
      ? Math.min(minRep, -25)
      : minRep;
  if (currentRep < effectiveMinRep) {
    reasons.push(`Requires ${effectiveMinRep}+ standing with ${faction?.shortName ?? job.faction}`);
  }

  if (job.faction !== state.factionId && job.faction !== 'independent_civilian') {
    const activeFaction = getFactionById(catalog, state.factionId);
    const isRival = activeFaction?.rivals.includes(job.faction);
    if (isRival) {
      reasons.push(`Rival faction — defect to ${faction?.shortName ?? job.faction} first`);
    }
  }

  const statLabels: Record<string, string> = {
    health: 'Health',
    intellect: 'Intellect',
    combat: 'Combat',
    charisma: 'Charisma',
  };
  for (const [key, reqVal] of Object.entries(job.requirements.minStats)) {
    if (typeof reqVal === 'number') {
      const statVal =
        key === 'intellect' || key === 'combat' || key === 'charisma'
          ? evaluateStatCheck(state, { stat: key, threshold: reqVal }, catalog).current
          : (state.stats[key as keyof typeof state.stats] ?? 0);
      if (statVal < reqVal) {
        reasons.push(`Requires ${statLabels[key] ?? key} ${reqVal}+`);
      }
    }
  }

  if (job.requirements.force.requiredSensitive) {
    if (!state.forceSensitive) {
      reasons.push('Requires Force Sensitivity');
    } else {
      const minFL = job.requirements.force.minForceLevel ?? 0;
      const effForce = evaluateStatCheck(
        state,
        { stat: 'forceLevel', threshold: minFL },
        catalog
      ).current;
      if (effForce < minFL) {
        reasons.push(`Requires Force Attunement ${minFL}+`);
      }
      if (
        job.requirements.force.allowedAlignment &&
        job.requirements.force.allowedAlignment.length > 0
      ) {
        const tag = getForceAlignmentTag(state.forceAlignment);
        if (!job.requirements.force.allowedAlignment.includes(tag)) {
          reasons.push(
            `Requires ${job.requirements.force.allowedAlignment.join(' or ')} Force alignment`
          );
        }
      }
    }
  }

  return { eligible: reasons.length === 0, reasons };
}

// closeCurrentCareerEntry is re-exported from ./enginePrimitives.

export function applyForJob(
  state: CharacterState,
  jobId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const job = getJobById(catalog, jobId);
  if (!job) {
    return { state, success: false, message: 'Role not found in galactic registry.' };
  }
  const check = checkJobEligibility(state, job, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Not eligible for this role.' };
  }

  const faction = getFactionById(catalog, job.faction);
  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  updatedHistory.push({
    jobId: job.id,
    title: job.title,
    factionId: job.faction,
    rankTier: job.rankTier,
    startYear: state.currentYear,
    endYear: null,
    yearsServed: 0,
  });

  const returningFromRetirement = Boolean(state.retirement);
  const newEntry: ChronicleEntry = {
    id: makeLogId('job', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: returningFromRetirement
      ? `Returned from Retirement: ${job.title}`
      : `Commissioned: ${job.title}`,
    body: returningFromRetirement
      ? `Came out of retirement to accept a ${job.rankLabel} post with ${faction?.name ?? job.faction} at ${job.salary.toLocaleString()} credits per year. Retirement pension is suspended while on active duty.`
      : `Accepted a ${job.rankLabel} post with ${faction?.name ?? job.faction} at ${job.salary.toLocaleString()} credits per year.`,
  };

  const nextFactionId =
    job.faction !== 'independent_civilian' ? job.faction : state.factionId;

  const isJediYouthInduction =
    job.faction === 'jedi_order' &&
    job.rankTier <= 2 &&
    /youngling|padawan|journeyer/i.test(job.title);
  const requiredTemplePlanets = isJediYouthInduction
    ? getRequiredPlanetsForJob(job, catalog)
    : [];
  const escortedPlanet =
    requiredTemplePlanets.length > 0 &&
    !requiredTemplePlanets.some((p) => p.id === state.currentPlanetId)
      ? requiredTemplePlanets[0]
      : null;

  const unlockedTier = getCharacterCareerTier(state, catalog);
  const syncedForcePath = syncJediOrderTitleForJob(state, job);

  const prevHeldOffice = state.electionState?.heldOffice ?? null;
  const vacatedOfficeNote = prevHeldOffice
    ? ` Taking this post automatically vacated your elected seat as ${prevHeldOffice.officeTitle}.`
    : '';
  const finalEntry: ChronicleEntry = {
    ...newEntry,
    body: `${newEntry.body}${vacatedOfficeNote}${
      escortedPlanet ? ` Jedi Seekers escorted you to the Temple enclave on ${escortedPlanet.name}.` : ''
    }`,
  };

  const nextElectionState = prevHeldOffice
    ? {
        ...ensureElectionState(state),
        heldOffice: null,
      }
    : state.electionState;

  const nextState: CharacterState = {
    ...state,
    factionId: nextFactionId,
    currentPlanetId: escortedPlanet ? escortedPlanet.id : state.currentPlanetId,
    currentJobId: job.id,
    yearsInCurrentJob: 0,
    highestRankTier: Math.max(unlockedTier, job.rankTier),
    retirement: null,
    politicalPromotionBoost: 0,
    pendingPromotionOffer: null,
    forcePathState: syncedForcePath ?? state.forcePathState,
    electionState: nextElectionState,
    careerHistory: updatedHistory,
    chronicle: [finalEntry, ...state.chronicle].slice(0, 120),
  };

  const triggeredMilestone = findTriggeredCareerMilestone(nextState, job, catalog, false);
  if (triggeredMilestone && !nextState.pendingCareerMilestoneId) {
    nextState.pendingCareerMilestoneId = triggeredMilestone.id;
  }

  return {
    success: true,
    message: triggeredMilestone
      ? `Assigned as ${job.title} — Career Milestone unlocked: ${triggeredMilestone.title}!`
      : prevHeldOffice
        ? `Assigned as ${job.title} (vacated ${prevHeldOffice.officeTitle}).`
        : `Assigned as ${job.title}.`,
    state: redeemReference(nextState,job),
  };
}

export function resignFromJob(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  if (!state.currentJobId) return state;
  const oldJob = getJobById(catalog, state.currentJobId);
  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  const prevHeldOffice = state.electionState?.heldOffice ?? null;
  const resigningElectedOffice = Boolean(
    prevHeldOffice &&
      (!prevHeldOffice.linkedJobId ||
        prevHeldOffice.linkedJobId === state.currentJobId ||
        isElectedOfficeJobId(state.currentJobId))
  );

  const entry: ChronicleEntry = {
    id: makeLogId('resign', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: resigningElectedOffice
      ? `Resigned from Office: ${prevHeldOffice!.officeTitle}`
      : `Resigned: ${oldJob?.title ?? 'Previous Role'}`,
    body: resigningElectedOffice
      ? `Stepped down from elected office as ${prevHeldOffice!.officeTitle}, returning to private citizenship.`
      : `Stepped down from active duty to pursue other opportunities across the sector.`,
  };

  const nextElectionState = resigningElectedOffice
    ? {
        ...ensureElectionState(state),
        heldOffice: null,
      }
    : state.electionState;

  return {
    ...state,
    currentJobId: null,
    yearsInCurrentJob: 0,
    politicalPromotionBoost: 0,
    pendingPromotionOffer: null,
    electionState: nextElectionState,
    careerHistory: updatedHistory,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
}

export function checkRetirementEligibility(
  state: CharacterState,
  catalog: GameCatalog
): RetirementEligibilityResult {
  const reasons: string[] = [];
  const currentJob = getJobById(catalog, state.currentJobId);
  const totalYearsServed = getTotalCareerYearsServed(state);

  // Determine reference role & salary (prefer active job; otherwise highest-tier/latest career record)
  let referenceJobTitle: string | null = currentJob?.title ?? null;
  let referenceSalary = currentJob?.salary ?? 0;

  if (!currentJob && state.careerHistory.length > 0) {
    const bestHistoryEntry = state.careerHistory.reduce((best, entry) =>
      entry.rankTier >= best.rankTier ? entry : best
    );
    referenceJobTitle = bestHistoryEntry.title;
    const matchedJob = getJobById(catalog, bestHistoryEntry.jobId);
    referenceSalary = matchedJob?.salary ?? Math.max(2400, bestHistoryEntry.rankTier * 2600);
  }

  const pensionRate = Math.min(0.75, 0.25 + totalYearsServed * 0.02);
  const estimatedAnnualPension =
    referenceSalary > 0 ? Math.max(600, Math.round(referenceSalary * pensionRate)) : 0;
  const estimatedBonus = Math.round(estimatedAnnualPension * 0.5);

  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Cannot retire while incarcerated');
  if (state.retirement) reasons.push('Already retired');
  if (!currentJob && state.careerHistory.length === 0) {
    reasons.push('Must hold a career role before retiring');
  }
  if (
    state.age < MIN_RETIREMENT_AGE &&
    totalYearsServed < MIN_RETIREMENT_SERVICE_YEARS
  ) {
    reasons.push(
      `Requires Age ${MIN_RETIREMENT_AGE}+ or ${MIN_RETIREMENT_SERVICE_YEARS}+ yrs total service (Age ${state.age}, ${totalYearsServed} yr${totalYearsServed === 1 ? '' : 's'})`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    totalYearsServed,
    estimatedAnnualPension,
    estimatedBonus,
    formerJobTitle: referenceJobTitle,
  };
}

export function retireFromCareer(
  state: CharacterState,
  catalog: GameCatalog
): RetireActionResult {
  const check = checkRetirementEligibility(state, catalog);
  if (!check.eligible) {
    return {
      state,
      success: false,
      message: check.reasons[0] ?? 'Not eligible to retire.',
      annualPension: 0,
      retirementBonus: 0,
    };
  }

  const currentJob = getJobById(catalog, state.currentJobId);
  const bestHistoryEntry =
    state.careerHistory.length > 0
      ? state.careerHistory.reduce((best, entry) =>
          entry.rankTier >= best.rankTier ? entry : best
        )
      : null;

  const formerJobTitle = currentJob?.title ?? bestHistoryEntry?.title ?? 'Galactic Veteran';
  const formerFactionId = currentJob?.faction ?? bestHistoryEntry?.factionId ?? state.factionId;
  const formerRankTier = Math.max(
    currentJob?.rankTier ?? 1,
    bestHistoryEntry?.rankTier ?? 1,
    state.highestRankTier ?? 1
  );

  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  const annualPension = check.estimatedAnnualPension;
  const retirementBonus = check.estimatedBonus;
  const nextCredits = state.credits + retirementBonus;

  const retirement: RetirementState = {
    retiredYear: state.currentYear,
    retiredAge: state.age,
    formerJobTitle,
    formerFactionId,
    formerRankTier,
    totalYearsServed: check.totalYearsServed,
    annualPension,
  };

  const entry: ChronicleEntry = {
    id: makeLogId('retire', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Retired from Active Service: ${formerJobTitle}`,
    body: `After ${check.totalYearsServed} year${check.totalYearsServed === 1 ? '' : 's'} of service, you retired with honors, receiving a ${retirementBonus.toLocaleString()} cr commendation bonus and an annual pension of ${annualPension.toLocaleString()} cr/yr.`,
  };

  const prevHeldOffice = state.electionState?.heldOffice ?? null;
  const nextElectionState = prevHeldOffice
    ? {
        ...ensureElectionState(state),
        heldOffice: null,
      }
    : state.electionState;

  const retiredState: CharacterState = {
    ...state,
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: Math.max(state.highestRankTier ?? 1, formerRankTier),
    retirement,
    politicalPromotionBoost: 0,
    pendingPromotionOffer: null,
    electionState: nextElectionState,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 12, 0, 100),
    },
    careerHistory: updatedHistory,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
  retiredState.unlockedRibbonIds = evaluateLifeRibbons(retiredState, catalog).unlockedRibbonIds;

  return {
    success: true,
    annualPension,
    retirementBonus,
    message: `Retired as ${formerJobTitle}! +${retirementBonus.toLocaleString()} cr bonus & ${annualPension.toLocaleString()} cr/yr pension.`,
    state: retiredState,
  };
}

export function endRetirement(state: CharacterState): CharacterState {
  if (!state.retirement) return state;
  const prevTitle = state.retirement.formerJobTitle;
  const entry: ChronicleEntry = {
    id: makeLogId('unretire', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: 'Returned to Active Duty',
    body: `Stepped out of retirement (${prevTitle}) to rejoin the galactic workforce. Your annual pension is suspended while seeking new assignments.`,
  };
  return {
    ...state,
    retirement: null,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
}

function getBranchTargetIds(job: JobData): string[] {
  const list =
    job.promotionPath.branchJobIds && job.promotionPath.branchJobIds.length > 0
      ? job.promotionPath.branchJobIds
      : job.promotion_paths && job.promotion_paths.length > 0
        ? job.promotion_paths
        : job.promotionPath.nextJobId
          ? [job.promotionPath.nextJobId]
          : [];
  return Array.from(new Set(list));
}

const INVESTITURE_COMMENDATION_NAMES: Record<number, { title: string; stipend: number; bonus: number }> = {
  3: { title: 'Planetary Officer’s Signet & Garrison Warrant', stipend: 600, bonus: 3 },
  5: { title: 'Sector Command Baton & Diplomatic Immunity Seal', stipend: 1400, bonus: 5 },
  7: { title: 'High Command Oversector Medallion & War-Chest Charter', stipend: 2800, bonus: 7 },
  9: { title: 'Grand Council Sovereign Scepter & Fleet Endowment', stipend: 4500, bonus: 9 },
  10: { title: 'Apex Galactic Sovereign Regalia & Eternal Treasury Seal', stipend: 6500, bonus: 12 },
  11: { title: 'Supreme High Command Seal & Armada Charter', stipend: 7500, bonus: 13 },
  12: { title: 'Mythic Galactic Sovereign Mantle & Deep-Core Star Charter', stipend: 8500, bonus: 14 },
  13: { title: 'Sovereign Conclave Holocron & Grand Dynasty Charter', stipend: 9600, bonus: 15 },
  14: { title: 'Grand Armada Baton & Oversector Regency Mandate', stipend: 10800, bonus: 16 },
  15: { title: 'Eternal Apex Crown & Transcendent Galactic Mandate', stipend: 12000, bonus: 18 },
  16: { title: 'Over-Sector Suzerain Scepter & Tributary Warrant', stipend: 13500, bonus: 19 },
  17: { title: 'Superweapon Deterrence Key & Dreadnought Crest', stipend: 15000, bonus: 20 },
  18: { title: 'Dynastic Regent Seal & Five-Doctrine Covenant', stipend: 16800, bonus: 21 },
  19: { title: 'Pan-Galactic Conclave Primarch Reliquary', stipend: 18500, bonus: 22 },
  20: { title: 'Tier XX Eternal Cosmic Sovereign Regalia', stipend: 21000, bonus: 24 },
};

function computePromotionSigningBonus(nextJob: JobData): number {
  const tierFactor = 0.35 + clamp(nextJob.rankTier, 1, 20) * 0.08;
  return Math.max(500, Math.round((nextJob.salary * tierFactor) / 50) * 50);
}

function evaluateSinglePromotionTarget(
  state: CharacterState,
  currentJob: JobData,
  targetJob: JobData,
  catalog?: GameCatalog
): PromotionBranchOption {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (!targetJob.era.includes(state.eraId)) reasons.push('Rank unavailable in current era');

  const nextMinAge = targetJob.requirements.minAge ?? targetJob.requirements.min_age ?? 0;
  if (state.age < nextMinAge) reasons.push(`Requires Age ${nextMinAge}+`);

  if (
    Array.isArray(targetJob.requirements.species) &&
    targetJob.requirements.species.length > 0 &&
    !targetJob.requirements.species.includes(state.speciesId)
  ) {
    reasons.push(`Restricted to ${targetJob.requirements.species.join('/')} species`);
  }

  const isJediYounglingToPadawanEarly =
    currentJob.faction === 'jedi_order' &&
    currentJob.rankTier === 1 &&
    targetJob.rankTier === 2 &&
    /padawan|journeyer/i.test(targetJob.title);

  if (catalog && !isJediYounglingToPadawanEarly) {
    const requiredPlanets = getRequiredPlanetsForJob(targetJob, catalog);
    if (
      requiredPlanets.length > 0 &&
      !requiredPlanets.some((p) => p.id === state.currentPlanetId)
    ) {
      const currentPlanet = getPlanetById(catalog, state.currentPlanetId);
      const requiredLabel = requiredPlanets.map((p) => p.name).join(' or ');
      reasons.push(
        `Requires traveling to ${requiredLabel} (currently on ${currentPlanet?.name ?? state.currentPlanetId})`
      );
    }
  }

  const targetTier = clamp(targetJob.rankTier, 1, 20);
  const isJediYounglingToPadawan =
    currentJob.faction === 'jedi_order' &&
    currentJob.rankTier === 1 &&
    targetTier === 2 &&
    /padawan|journeyer/i.test(targetJob.title);
  // Tier-scaled base tenure: climbing high galactic hierarchies demands years of sustained service
  const tierTenureFloor = isJediYounglingToPadawan
    ? 1
    : targetTier >= 13
      ? 12
      : targetTier >= 11
        ? 10
        : targetTier >= 9
          ? 9
          : targetTier >= 7
            ? 7
            : targetTier >= 5
              ? 6
              : targetTier >= 3
                ? 4
                : 3;
  const baseYearsRequired = isJediYounglingToPadawan
    ? 1
    : Math.max(currentJob.promotionPath.yearsRequired, tierTenureFloor);

  const promoBoost = isPoliticalJob(currentJob)
    ? clamp(state.politicalPromotionBoost ?? 0, 0, 60)
    : 0;
  const meritPoints = clamp(state.promotionMerit ?? 0, 0, 100);
  const rawRep = state.factionRep[currentJob.faction] ?? 0;
  const maxPrimaryStat = Math.max(
    state.stats.intellect,
    state.stats.combat,
    state.stats.charisma,
    state.forceSensitive ? state.forceLevel : 0
  );
  // Exceptional Mastery (80+ primary stat & 80+ rep) or high Duty Merit (40/80+) trims tenure without trivializing the climb
  const eventFastTrack = isEventPromotionFastTrackActive(state);
  const hasHeroicMastery = maxPrimaryStat >= 80 && rawRep >= 80;
  const meritDiscount = Math.min(2, Math.floor(meritPoints / 40));
  const politicalDiscount =
    promoBoost >= 40 ? baseYearsRequired : Math.min(2, Math.floor(promoBoost / 20));
  const masteryDiscount = hasHeroicMastery ? 1 : 0;
  const eventFastTrackDiscount = eventFastTrack ? 1 : 0;
  const underworldBonus = isUnderworldFaction(targetJob.faction)
    ? getUnderworldPromotionBonuses(state)
    : null;
  const underworldTenureDiscount = underworldBonus?.tenureDiscount ?? 0;

  const totalDiscount =
    meritDiscount +
    politicalDiscount +
    masteryDiscount +
    eventFastTrackDiscount +
    underworldTenureDiscount;
  const minFloorYears =
    promoBoost >= 40
      ? 0
      : isJediYounglingToPadawan
        ? 1
        : eventFastTrack || underworldTenureDiscount > 0
          ? Math.max(1, currentJob.promotionPath.yearsRequired - 1, Math.ceil(baseYearsRequired * 0.5) - 1)
          : Math.max(2, currentJob.promotionPath.yearsRequired, Math.ceil(baseYearsRequired * 0.5));
  const effectiveYearsRequired = Math.max(
    minFloorYears,
    baseYearsRequired - totalDiscount
  );
  const fastTrackActive =
    effectiveYearsRequired < baseYearsRequired || eventFastTrack || underworldTenureDiscount > 0;

  if (state.yearsInCurrentJob < effectiveYearsRequired) {
    const left = effectiveYearsRequired - state.yearsInCurrentJob;
    reasons.push(
      `Need ${left} more year${left === 1 ? '' : 's'} in current role (${state.yearsInCurrentJob}/${effectiveYearsRequired} yrs — earn Duty Merit to fast-track)`
    );
  }

  // Proven on-the-job excellence (Duty Merit) required from Tier 3 onward unless bypassed by political coup
  const baseRequiredMerit =
    promoBoost >= 40
      ? 0
      : targetTier >= 13
        ? 95
        : targetTier >= 11
          ? 85
          : targetTier >= 9
            ? 70
            : targetTier >= 7
              ? 55
              : targetTier >= 5
                ? 40
                : targetTier >= 3
                  ? 20
                  : 0;
  const underworldMeritDiscount = underworldBonus?.promotionMeritBonus ?? 0;
  const requiredMerit = Math.max(
    0,
    baseRequiredMerit - (eventFastTrack ? 5 : 0) - underworldMeritDiscount
  );
  if (requiredMerit > 0 && meritPoints < requiredMerit) {
    reasons.push(
      `Requires ${requiredMerit}+ Duty Merit (${meritPoints}/${requiredMerit} — run Duty Minigames or Active Operations)`
    );
  }

  // Tier-scaled faction standing floor so mid/high/mythic ranks require genuine loyalty
  const tierRepFloor =
    targetTier >= 11
      ? 65
      : targetTier >= 9
        ? 55
        : targetTier >= 7
          ? 42
          : targetTier >= 5
            ? 28
            : targetTier >= 3
              ? 15
              : -100;
  const reqRep = Math.max(
    currentJob.promotionPath.minFactionRep ?? -100,
    targetJob.requirements.minFactionRep ?? targetJob.requirements.reputation ?? -100,
    tierRepFloor
  );
  const effectiveFactionRep =
    rawRep + Math.floor(promoBoost / 4) + Math.floor(meritPoints / 15) + (eventFastTrack ? 5 : 0);
  if (reqRep > -100 && effectiveFactionRep < reqRep) {
    reasons.push(`Requires ${reqRep}+ faction standing (Current: ${effectiveFactionRep})`);
  }

  const reqForce = Math.max(
    currentJob.promotionPath.minForceLevel ?? 0,
    targetJob.requirements.force.requiredSensitive
      ? (targetJob.requirements.force.minForceLevel ?? 1)
      : 0
  );
  const effForceForPromo = evaluateStatCheck(
    state,
    { stat: 'forceLevel', threshold: reqForce },
    catalog
  ).current;
  if (targetJob.requirements.force.requiredSensitive && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  } else if (reqForce > 0 && effForceForPromo < reqForce) {
    reasons.push(`Requires Force Attunement ${reqForce}+`);
  }

  const perfStats: Record<string, number> = {
    ...(currentJob.promotionPath.minPerformanceStats ?? {}),
  };
  for (const [k, v] of Object.entries(targetJob.requirements.minStats ?? {})) {
    if (typeof v === 'number') {
      perfStats[k] = Math.max(perfStats[k] ?? 0, v);
    }
  }
  const tierStatFloor =
    targetTier >= 13
      ? 86
      : targetTier >= 11
        ? 78
        : targetTier >= 9
          ? 70
          : targetTier >= 7
            ? 58
            : targetTier >= 5
              ? 46
              : targetTier >= 3
                ? 34
                : 0;
  const targetArch = getJobArchetype(targetJob);
  const primaryArchetypeStat =
    targetArch === 'politics_intel' || targetArch === 'artisan_merchant'
      ? 'charisma'
      : targetArch === 'civilian_tech'
        ? 'intellect'
        : 'combat';
  if (tierStatFloor > 0 && !targetJob.requirements.force.requiredSensitive) {
    perfStats[primaryArchetypeStat] = Math.max(
      perfStats[primaryArchetypeStat] ?? 0,
      tierStatFloor
    );
  }
  const charismaBoost = Math.floor(promoBoost / 5);
  for (const [key, reqVal] of Object.entries(perfStats)) {
    if (typeof reqVal === 'number' && reqVal > 0) {
      const effStat =
        key === 'intellect' || key === 'combat' || key === 'charisma'
          ? evaluateStatCheck(state, { stat: key, threshold: reqVal }, catalog).current
          : (state.stats[key as keyof typeof state.stats] ?? 0);
      const val = effStat + (key === 'charisma' ? charismaBoost : 0);
      if (val < reqVal) {
        reasons.push(`Requires ${key[0].toUpperCase() + key.slice(1)} ${reqVal}+`);
      }
    }
  }

  // Compute rich Promotion Reward Preview so every promotion clearly shows its impact
  const currentImpactPct = catalog
    ? getTierAuthorityProfile(state, catalog).impactPct
    : getTierImpactPercentage(currentJob.rankTier);
  const targetIsApex = catalog ? getJobTrackInfo(targetJob, catalog).isTrackApex : targetTier >= 12;
  const newImpactPct = getTierImpactPercentage(targetJob.rankTier, targetIsApex);
  const signingBonusCredits = computePromotionSigningBonus(targetJob);
  const factionRepGain = clamp(3 + Math.round(targetTier * 1.3), 4, 18);
  const statBump = targetTier >= 16 ? 6 : targetTier >= 8 ? 5 : targetTier >= 5 ? 4 : 3;
  const commendation = INVESTITURE_COMMENDATION_NAMES[targetTier]?.title ?? null;

  // Count how many new strategic objectives unlock across Tiers 1-20 at targetJob's tier
  const curEffTier = catalog
    ? getTierAuthorityProfile(state, catalog).effectiveAuthorityTier
    : clamp(currentJob.rankTier, 1, 20);
  const nextEffTier = clamp(targetJob.rankTier, 1, 20);
  const directiveUnlockTiers = [1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 7, 8, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const newlyUnlockedDirectivesCount = directiveUnlockTiers.filter(
    (t) => t > curEffTier && t <= nextEffTier
  ).length;

  return {
    targetJob,
    eligible: reasons.length === 0,
    reasons,
    baseYearsRequired,
    effectiveYearsRequired,
    yearsServed: state.yearsInCurrentJob,
    reqRep: reqRep > -100 ? reqRep : 0,
    currentRep: effectiveFactionRep,
    meritPoints,
    requiredMerit,
    fastTrackActive,
    rewardPreview: {
      signingBonusCredits,
      currentImpactPct,
      newImpactPct,
      factionRepGain,
      statGainSummary: `+${statBump} Command Stats, +${10 + targetTier} Morale`,
      newlyUnlockedDirectivesCount,
      investitureCommendationName: commendation,
    },
  };
}

/**
 * Returns ALL branching promotion options from the character's current job
 * (e.g., Trooper -> Squad Sergeant OR Special Ops Commando).
 */
export function getPromotionOptions(
  state: CharacterState,
  catalog: GameCatalog
): PromotionBranchOption[] {
  const currentJob = getJobById(catalog, state.currentJobId);
  if (!currentJob) return [];
  const targetIds = getBranchTargetIds(currentJob);
  const options: PromotionBranchOption[] = [];
  for (const tid of targetIds) {
    const targetJob = getJobById(catalog, tid);
    if (targetJob) {
      options.push(evaluateSinglePromotionTarget(state, currentJob, targetJob, catalog));
    }
  }
  return options;
}

export function checkPromotionEligibility(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): EligibilityResult & { nextJob: JobData | null; options: PromotionBranchOption[] } {
  const options = getPromotionOptions(state, catalog);
  if (options.length === 0) {
    return {
      eligible: false,
      reasons: ['At highest rank in this career track'],
      nextJob: null,
      options: [],
    };
  }

  const chosen = targetJobId
    ? options.find((o) => o.targetJob.id === targetJobId)
    : options.find((o) => o.eligible) ?? options[0];

  if (!chosen) {
    return {
      eligible: false,
      reasons: ['Selected promotion branch is not linked to your current role'],
      nextJob: null,
      options,
    };
  }

  return {
    eligible: chosen.eligible,
    reasons: chosen.reasons,
    nextJob: chosen.targetJob,
    options,
  };
}

export function promoteCharacter(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): { state: CharacterState; success: boolean; message: string } {
  const check = checkPromotionEligibility(state, catalog, targetJobId);
  if (!check.eligible || !check.nextJob) {
    return { state, success: false, message: check.reasons[0] ?? 'Not eligible for promotion.' };
  }

  const nextJob = check.nextJob;
  const chosenOption =
    check.options.find((o) => o.targetJob.id === nextJob.id) ?? check.options[0];
  const preview = chosenOption?.rewardPreview;

  const signingBonus = preview?.signingBonusCredits ?? computePromotionSigningBonus(nextJob);
  const nextCredits = state.credits + signingBonus;
  const targetTier = clamp(nextJob.rankTier, 1, 20);
  const statBump = targetTier >= 16 ? 6 : targetTier >= 8 ? 5 : targetTier >= 5 ? 4 : 3;
  const moraleBump = 10 + targetTier;
  const repBump = preview?.factionRepGain ?? clamp(3 + Math.round(targetTier * 1.3), 4, 18);
  const hegemonyBump =
    targetTier >= 16
      ? 14
      : targetTier >= 12
        ? 12
        : targetTier >= 9
          ? 10
          : targetTier >= 7
            ? 7
            : targetTier >= 5
              ? 4
              : targetTier >= 3
                ? 2
                : 1;

  const nextRep = { ...state.factionRep };
  nextRep[nextJob.faction] = clamp((nextRep[nextJob.faction] ?? 0) + repBump, -100, 100);

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPower = { ...gState.factionPowerBalance };
  nextPower[nextJob.faction] = clamp((nextPower[nextJob.faction] ?? 45) + hegemonyBump, 5, 100);

  // Grant a Procedural Investiture Commendation item at major tier thresholds (Tier 3, 5, 7, 9, 10)
  // if not already owned, so every major milestone rank grants permanent passive power & stipend!
  let nextOwnedGear = [...(state.ownedUniqueGear ?? [])];
  const commDef = INVESTITURE_COMMENDATION_NAMES[targetTier];
  const commItemId = `investiture_tier_${targetTier}_${nextJob.faction}`;
  let commendationGrantedLabel = '';
  if (commDef && !nextOwnedGear.some((g) => g.itemId === commItemId)) {
    const newCommItem: UnlockedMilestoneItem = {
      milestoneId: `ms_${commItemId}`,
      path: isPoliticalJob(nextJob) ? 'political' : 'military',
      rewardType: 'unique_gear',
      itemId: commItemId,
      itemName: commDef.title,
      itemDescription: `Investiture regalia conferred upon elevation to Tier ${targetTier} (${nextJob.title}).`,
      annualStipend: commDef.stipend,
      passiveBonus: {
        type: 'all_checks',
        value: commDef.bonus,
        summary: `+${commDef.bonus} to all Stat & Command Checks from Tier ${targetTier} Investiture`,
      },
      unlockedYear: state.currentYear,
      unlockedJobTitle: nextJob.title,
    };
    nextOwnedGear = [newCommItem, ...nextOwnedGear];
    commendationGrantedLabel = ` Conferred "${commDef.title}" (+${commDef.stipend.toLocaleString()} cr/yr stipend, +${commDef.bonus} All Checks).`;
  }

  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  updatedHistory.push({
    jobId: nextJob.id,
    title: nextJob.title,
    factionId: nextJob.faction,
    rankTier: nextJob.rankTier,
    startYear: state.currentYear,
    endYear: null,
    yearsServed: 0,
  });

  const oldImpact = preview?.currentImpactPct ?? 5;
  const newImpact = preview?.newImpactPct ?? getTierImpactPercentage(nextJob.rankTier);
  const unlockedDirs = preview?.newlyUnlockedDirectivesCount ?? 0;

  const promoVitals = applyScaledStatMods(state, {
    intellect: statBump,
    combat: statBump,
    charisma: statBump,
    morale: moraleBump,
    forceLevel: state.forceSensitive ? Math.ceil(statBump * 0.8) : 0,
  });
  const promoGainParts: string[] = [];
  if (promoVitals.applied.intellect > 0) promoGainParts.push(`+${promoVitals.applied.intellect} INT`);
  if (promoVitals.applied.combat > 0) promoGainParts.push(`+${promoVitals.applied.combat} CBM`);
  if (promoVitals.applied.charisma > 0) promoGainParts.push(`+${promoVitals.applied.charisma} CHR`);
  if (promoVitals.applied.forceLevel > 0) promoGainParts.push(`+${promoVitals.applied.forceLevel} FRC`);
  const promoStatNote = promoGainParts.length > 0 ? promoGainParts.join(', ') : 'Command experience logged';

  const entry: ChronicleEntry = {
    id: makeLogId('promo', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: targetTier >= 5 ? 'milestone' : 'career',
    title: `Rank Investiture: Promoted to ${nextJob.title} (Tier ${nextJob.rankTier})`,
    body: `Command recognized your service record with elevation to ${nextJob.rankLabel} (${nextJob.salary.toLocaleString()} cr/yr). Received +${signingBonus.toLocaleString()} cr Signing Bonus, ${promoStatNote}, +${repBump} Standing, and +${hegemonyBump}% Faction Hegemony. Galactic Impact rose from ${oldImpact}% → ${newImpact}%${unlockedDirs > 0 ? ` (${unlockedDirs} new Galactic Command Directive${unlockedDirs === 1 ? '' : 's'} unlocked!)` : ''}.${commendationGrantedLabel}`,
  };

  const syncedPromoForcePath = syncJediOrderTitleForJob(
    { ...state, currentJobId: nextJob.id, forceLevel: promoVitals.forceLevel },
    nextJob
  );

  const nextState: CharacterState = {
    ...state,
    currentJobId: nextJob.id,
    yearsInCurrentJob: 0,
    highestRankTier: Math.max(
      state.highestRankTier ?? 1,
      getCharacterCareerTier(state, catalog),
      nextJob.rankTier
    ),
    retirement: null,
    pendingPromotionOffer: null,
    politicalPromotionBoost: 0,
    promotionMerit: 0,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    factionRep: nextRep,
    ownedUniqueGear: nextOwnedGear,
    forceLevel: promoVitals.forceLevel,
    forcePathState: syncedPromoForcePath ?? state.forcePathState,
    stats: promoVitals.stats,
    statProgress: promoVitals.statProgress,
    galacticState: {
      ...gState,
      factionPowerBalance: nextPower,
    },
    careerHistory: updatedHistory,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  const syncedPromoState = syncYearlyApCapacity(nextState, catalog, { refillOnIncrease: true });
  const triggeredMilestone = findTriggeredCareerMilestone(syncedPromoState, nextJob, catalog);
  if (triggeredMilestone && !syncedPromoState.pendingCareerMilestoneId) {
    syncedPromoState.pendingCareerMilestoneId = triggeredMilestone.id;
  }

  return {
    success: true,
    message: triggeredMilestone
      ? `Promoted to ${nextJob.title} (+${signingBonus.toLocaleString()} cr Signing Bonus, Impact ${oldImpact}% → ${newImpact}%) — Career Milestone unlocked: ${triggeredMilestone.title}!`
      : `Promoted to ${nextJob.title}! +${signingBonus.toLocaleString()} cr Signing Bonus · Galactic Impact ${oldImpact}% → ${newImpact}% · ${promoStatNote}.`,
    state: syncedPromoState,
  };
}

const NON_POLITICAL_FACTIONS = new Set([
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'bounty_hunters_guild',
  'jedi_order',
  'mandalorians',
]);

const CORPORATE_BRIBE_PATRONS_BY_ERA: Record<string, string[]> = {
  dawn_of_jedi: ['Deep Core Hyperspace Guild', 'Tythonian Forge Charter', 'Core Founders Syndicate'],
  mandalorian_wars: ['Czerka Arms Division', 'Tarisian Merchant Cartel', 'Rendili StarDrive Consortium'],
  old_republic: ['Czerka Corporation', 'Exchange Core Lobby', 'Kuat Foundry Consortium'],
  high_republic: ['San Tekka Prospecting Guild', 'Byne Guild Freight Cartel', 'Core Worlds Banking Trust'],
  late_republic: ['Trade Federation Directorate', 'InterGalactic Banking Clan', 'Commerce Guild Lobby'],
  clone_wars: ['Trade Federation Directorate', 'InterGalactic Banking Clan', 'Techno Union Lobby'],
  reign_of_empire: ['Sienar Fleet Systems', 'Kuat Drive Yards', 'TaggeCo Directorate'],
  age_of_rebellion: ['Kuat Drive Yards', 'Corporate Sector Authority', 'BlasTech Industries'],
  new_republic: ['Corellian Engineering Lobby', 'SoroSuub Conglomerate', 'Canto Bight Arms Brokers'],
  rise_of_first_order: ['Canto Bight Munitions Syndicate', 'Sienar-Jaemus Fleet Systems', 'Sonn-Blas Corporation'],
  new_jedi_order: ['Core Reconstruction Trust', 'Free Systems Trade League', 'Mon Cala Shipyards Guild'],
};

const AUTHORITARIAN_FACTIONS = new Set(['galactic_empire', 'sith_empire', 'first_order']);

/**
 * Returns true when a data-driven job belongs to a legislative, diplomatic,
 * civic governance, or executive political career track.
 */
export function isPoliticalJob(job: JobData | undefined): boolean {
  if (!job) return false;
  if (job.requirements.force.requiredSensitive) return false;
  if (NON_POLITICAL_FACTIONS.has(job.faction)) return false;

  const combined = `${job.title} ${job.rankLabel}`.toLowerCase();
  if (
    /death trooper|cell courier|dispatch courier|marshal aide|blockade runner|spice|pilot|trooper|commando|sergeant|fleet admiral|grand admiral|vice admiral|rear admiral|army general|high general|major general|brigadier general|lieutenant general|jedi general|rebel general|resistance general/.test(
      combined
    )
  ) {
    return false;
  }

  return (
    job.id.includes('_pol_') ||
    getJobArchetype(job) === 'politics_intel' ||
    /senat|chancellor|moff|governor|minister|ambassador|representative|magistrate|mayor|vizier|prefect|commissar|councilor|chief of state|head of state|parliament|legislat|diplomat|lobbyist|civic|policy|envoy|delegate/.test(
      combined
    )
  );
}

/**
 * Walks the current political career ladder to find the supreme executive office
 * (e.g., Supreme Chancellor, Head of State, Grand Vizier, Chief of State, High Chair).
 */
export function getPoliticalApexJob(
  job: JobData | undefined,
  catalog: GameCatalog
): JobData | null {
  if (!isPoliticalJob(job) || !job) return null;
  let current: JobData = job;
  const visited = new Set<string>([current.id]);
  let hops = 0;

  while (hops < 25) {
    if (current.rankTier >= 12) break;
    const nextId = current.promotionPath.nextJobId;
    if (!nextId || visited.has(nextId)) break;
    const nextJob = getJobById(catalog, nextId);
    if (!nextJob || !isPoliticalJob(nextJob)) break;
    visited.add(nextJob.id);
    current = nextJob;
    hops += 1;
  }

  return current;
}

/**
 * Returns true when the character holds a Galactic Senator-tier or higher political
 * office (strictly below the supreme apex) eligible to call a Vote of No Confidence.
 */
export function isSenatorTierOrHigher(
  job: JobData | undefined,
  catalog: GameCatalog
): boolean {
  if (!isPoliticalJob(job) || !job) return false;
  const apex = getPoliticalApexJob(job, catalog);
  if (!apex || apex.id === job.id) return false;

  const titleLower = job.title.toLowerCase();
  if (
    /senator|committee chair|vice chair|first senator|majority leader|cabinet minister|minister of|supreme court|high court justice|ruling council|moff|grand moff|prime minister|summit envoy|shadow minister|coalition speaker|sector governor|sector administrator|council chair|allied.*delegate|sector delegate|high minister/.test(
      titleLower
    )
  ) {
    return true;
  }

  const requiredTier = apex.rankTier >= 9 ? 6 : 4;
  return job.rankTier >= requiredTier;
}

/**
 * Computes all dynamic costs, payouts, thresholds, and odds for the Politics action menu.
 */
export function getPoliticalMenuSummary(
  state: CharacterState,
  catalog: GameCatalog
): PoliticalMenuSummary {
  const currentJob = getJobById(catalog, state.currentJobId) ?? null;
  const isPoliticalRole = isPoliticalJob(currentJob ?? undefined);
  const corruptionRisk = clamp(state.politicalCorruption ?? 0, 0, 100);
  const promotionBoost = clamp(state.politicalPromotionBoost ?? 0, 0, 60);

  if (!isPoliticalRole || !currentJob) {
    return {
      isPoliticalRole: false,
      currentJob,
      apexJob: null,
      isAtApex: false,
      canCallVoteOfNoConfidence: false,
      voteUnlockReason: null,
      campaignCost: 0,
      bribePayout: 0,
      legislationThreshold: 50,
      voteSuccessChance: 0,
      corruptionRisk,
      promotionBoost,
    };
  }

  const apexJob = getPoliticalApexJob(currentJob, catalog);
  const isAtApex = Boolean(apexJob && apexJob.id === currentJob.id);
  const canCallVote = !isAtApex && isSenatorTierOrHigher(currentJob, catalog);

  let voteUnlockReason: string | null = null;
  if (isAtApex) {
    voteUnlockReason = 'You already hold the supreme executive office of this chamber.';
  } else if (!canCallVote) {
    let probe: JobData | undefined = currentJob;
    const seen = new Set<string>([currentJob.id]);
    let unlockTarget: JobData | null = null;
    while (probe?.promotionPath.nextJobId && !seen.has(probe.promotionPath.nextJobId)) {
      seen.add(probe.promotionPath.nextJobId);
      const next = getJobById(catalog, probe.promotionPath.nextJobId);
      if (!next || !isPoliticalJob(next)) break;
      if (isSenatorTierOrHigher(next, catalog)) {
        unlockTarget = next;
        break;
      }
      probe = next;
    }
    voteUnlockReason = unlockTarget
      ? `Unlocks at ${unlockTarget.title} (Tier ${unlockTarget.rankTier}+)`
      : 'Unlocks at Galactic Senator tier or higher';
  }

  const campaignCost = Math.max(800, Math.round((currentJob.salary * 0.22) / 50) * 50);
  const bribePayout = Math.max(4500, Math.round((currentJob.salary * 0.78) / 100) * 100);
  const legislationThreshold = clamp(42 + currentJob.rankTier * 4, 46, 78);

  // Vote of No Confidence odds: high-risk political gambit boosted by Charisma, Intellect,
  // Faction Standing, Campaign Leverage, and Diplomacy Force/Milestone passives, penalized by Corruption.
  const facRep = state.factionRep[currentJob.faction] ?? 0;
  const effCharisma = evaluateStatCheck(state, { stat: 'charisma', threshold: 0 }, catalog).current;
  const effIntellect = evaluateStatCheck(state, { stat: 'intellect', threshold: 0 }, catalog).current;
  const tierProximityBonus = apexJob
    ? Math.max(0, 14 - Math.max(0, apexJob.rankTier - currentJob.rankTier) * 3)
    : 0;
  const rawVoteChance =
    14 +
    Math.round((effCharisma - 45) * 0.35) +
    Math.round((effIntellect - 45) * 0.2) +
    Math.round(Math.max(-20, facRep) * 0.22) +
    Math.round(promotionBoost * 0.45) +
    tierProximityBonus -
    Math.round(corruptionRisk * 0.35);

  const voteSuccessChance = clamp(rawVoteChance, 8, 78);

  return {
    isPoliticalRole: true,
    currentJob,
    apexJob,
    isAtApex,
    canCallVoteOfNoConfidence: canCallVote,
    voteUnlockReason,
    campaignCost,
    bribePayout,
    legislationThreshold,
    voteSuccessChance,
    corruptionRisk,
    promotionBoost,
  };
}

/**
 * Executes a political action from the Politics menu:
 * - `campaign_lobby`: Spends credits to boost faction reputation & promotion odds/leverage.
 * - `accept_bribe`: Big credit gain from era-authentic megacorps, raising corruption/scandal risk.
 * - `draft_legislation`: Intellect check for major reputation gain & reform credibility.
 * - `vote_no_confidence`: High-risk Senator+ gambit to jump directly to Chancellor / Head of State.
 */
export function performPoliticalAction(
  state: CharacterState,
  actionId: PoliticalActionId,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  billId?: string
): PoliticalActionResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, outcome: 'blocked', message: 'Political actions unavailable while incarcerated.' };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Political actions require Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
    };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return { state, success: false, outcome: 'blocked', message: 'Resolve active galactic alert first.' };
  }
  const summary = getPoliticalMenuSummary(state, catalog);
  if (!summary.isPoliticalRole || !summary.currentJob) {
    return { state, success: false, outcome: 'blocked', message: 'Requires an active political office.' };
  }

  if (actionId === 'campaign_lobby' && state.credits < summary.campaignCost) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Need ${summary.campaignCost.toLocaleString()} credits to fund a lobbying campaign.`,
    };
  }

  const apPol = spendActionPoint(state, `politics:${actionId}`);
  if (!apPol.allowed) {
    return { state, success: false, outcome: 'blocked', message: apPol.message };
  }

  const job = summary.currentJob;
  const faction = getFactionById(catalog, job.faction);
  const facName = faction?.shortName ?? job.faction;
  const nextRep = { ...state.factionRep };

  if (actionId === 'campaign_lobby') {
    const baseRepGain = 7 + (state.stats.charisma >= 65 ? 4 : state.stats.charisma >= 45 ? 2 : 0);
    const repGain = scaleRewardByMultiplier(baseRepGain, apPol.multiplier);
    const boostGain = scaleRewardByMultiplier(15, apPol.multiplier);
    const nextBoost = clamp((state.politicalPromotionBoost ?? 0) + boostGain, 0, 60);
    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repGain, -100, 100);
    const nextCredits = state.credits - summary.campaignCost;
    const polRepeatNote =
      (apPol.priorUses > 0 || apPol.overtimePenaltyApplied) && apPol.multiplier < 1
        ? ` (${apPol.priorUses > 0 ? `Repeat ${apPol.nextUseNumber}/yr` : 'Overtime #2'} · ${Math.round(apPol.multiplier * 100)}% gain)`
        : '';

    const scaled = applyScaledStatMods(apPol.state, {
      charisma: scaleRewardByMultiplier(2, apPol.multiplier),
      morale: scaleRewardByMultiplier(2, apPol.multiplier),
    });
    const entry: ChronicleEntry = {
      id: makeLogId('pol_camp', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Political Campaign & Lobbying — ${facName}`,
      body: `Invested ${summary.campaignCost.toLocaleString()} credits in sector holo-broadcasts and delegation receptions. ${facName} standing +${repGain}, Promotion Leverage now +${nextBoost}%.${polRepeatNote}`,
    };

    return {
      success: true,
      outcome: 'success',
      message: `Campaign succeeded! ${facName} Rep +${repGain}, Promotion Leverage +${nextBoost}% (-${summary.campaignCost.toLocaleString()} cr).${polRepeatNote}`,
      state: {
        ...apPol.state,
        credits: nextCredits,
        factionRep: nextRep,
        politicalPromotionBoost: nextBoost,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'accept_bribe') {
    const patrons =
      CORPORATE_BRIBE_PATRONS_BY_ERA[state.eraId] ?? ['Galactic Trade Consortium'];
    const patron = patrons[Math.floor(rng() * patrons.length)] ?? patrons[0];
    const corruptionDelta = 22 + Math.floor(rng() * 7);
    const nextCorruption = clamp((state.politicalCorruption ?? 0) + corruptionDelta, 0, 100);
    const nextForceAlign = state.forceSensitive
      ? clamp(state.forceAlignment - 6, -100, 100)
      : state.forceAlignment;

    // High-corruption immediate whistleblower check
    const instantLeakChance = nextCorruption >= 65 ? (nextCorruption - 50) * 0.6 : 0;
    const leaked = instantLeakChance > 0 && rng() * 100 < instantLeakChance;

    if (leaked) {
      nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 18, -100, 100);
      const entry: ChronicleEntry = {
        id: makeLogId('pol_bribe_leak', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Slush Fund Leak — ${patron}`,
        body: `Pocketed ${summary.bribePayout.toLocaleString()} credits from ${patron}, but a whistleblowing aide leaked encrypted transfer logs to the HoloNet! ${facName} Rep -18, Scandal Risk now ${nextCorruption}%.`,
      };
      return {
        success: true,
        outcome: 'fail',
        message: `Received +${summary.bribePayout.toLocaleString()} cr from ${patron}, but a whistleblower leaked it! (${facName} Rep -18, Scandal Risk ${nextCorruption}%)`,
        state: {
          ...apPol.state,
          credits: state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier),
          peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier)),
          factionRep: nextRep,
          politicalCorruption: nextCorruption,
          criminalRecord: state.criminalRecord + 1,
          forceAlignment: nextForceAlign,
          stats: {
            ...apPol.state.stats,
            morale: clamp(apPol.state.stats.morale - 10, 0, 100),
          },
          chronicle: [entry, ...state.chronicle].slice(0, 120),
        },
      };
    }

    const entry: ChronicleEntry = {
      id: makeLogId('pol_bribe', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'warning',
      title: `Off-Ledger Contribution — ${patron}`,
      body: `Quietly steered subcommittee votes for ${patron} in exchange for ${summary.bribePayout.toLocaleString()} untraceable credits. Scandal Risk rose to ${nextCorruption}%.`,
    };

    return {
      success: true,
      outcome: 'success',
      message: `Accepted +${summary.bribePayout.toLocaleString()} cr from ${patron}. Scandal Risk is now ${nextCorruption}%.`,
      state: {
        ...apPol.state,
        credits: state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier),
        peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier)),
        politicalCorruption: nextCorruption,
        forceAlignment: nextForceAlign,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  if (actionId === 'draft_legislation') {
    const bills = getLegislativeBills(catalog);
    const selectedBill =
      (billId ? bills.find((b) => b.id === billId) : undefined) ?? bills[0];

    const effectiveThreshold = selectedBill
      ? clamp(summary.legislationThreshold + selectedBill.thresholdOffset, 38, 84)
      : summary.legislationThreshold;

    const check = evaluateStatCheck(
      state,
      { stat: 'intellect', threshold: effectiveThreshold },
      catalog
    );

    if (check.passed) {
      const repBase = selectedBill?.repGainBase ?? 18;
      const repGain = repBase + Math.min(8, Math.floor((check.current - check.threshold) / 7));
      const promoDelta = selectedBill?.promotionBoostDelta ?? 12;
      const corruptionDelta = selectedBill?.corruptionDelta ?? -4;
      const creditReward = selectedBill
        ? selectedBill.creditRewardBase + job.rankTier * selectedBill.creditPerRankTier
        : 2400 + job.rankTier * 600;
      const heatDelta = selectedBill?.heatDelta ?? 0;

      const nextBoost = clamp((state.politicalPromotionBoost ?? 0) + promoDelta, 0, 60);
      const nextCorruption = clamp((state.politicalCorruption ?? 0) + corruptionDelta, 0, 100);
      const nextCredits = state.credits + creditReward;
      const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
      nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repGain, -100, 100);

      const scaled = applyScaledStatMods(apPol.state, {
        intellect: selectedBill?.intellectGain ?? 3,
        charisma: selectedBill?.charismaGain ?? 2,
        combat: selectedBill?.combatGain ?? 0,
        morale: selectedBill?.moraleGain ?? 5,
      });

      let nextElectionState = state.electionState;
      const synergyNotes: string[] = [];
      if (nextElectionState && selectedBill) {
        let updatedCampaign = nextElectionState.activeCampaign;
        let updatedOffice = nextElectionState.heldOffice;

        if (updatedCampaign && (selectedBill.campaignPollBonus !== 0 || selectedBill.campaignScandalDelta !== 0)) {
          const nextPoll = clamp(updatedCampaign.playerPollPct + selectedBill.campaignPollBonus, 5, 88);
          const nextRival =
            nextPoll + updatedCampaign.rivalPollPct > 96
              ? Math.max(4, 96 - nextPoll)
              : updatedCampaign.rivalPollPct;
          const nextScandal = clamp(
            updatedCampaign.scandalExposure + selectedBill.campaignScandalDelta,
            0,
            100
          );
          updatedCampaign = {
            ...updatedCampaign,
            playerPollPct: nextPoll,
            rivalPollPct: nextRival,
            scandalExposure: nextScandal,
          };
          if (selectedBill.campaignPollBonus > 0) {
            synergyNotes.push(`Campaign Polling +${selectedBill.campaignPollBonus}%`);
          }
          if (selectedBill.campaignScandalDelta < 0) {
            synergyNotes.push(`Campaign Scandal ${selectedBill.campaignScandalDelta}%`);
          }
        }

        if (updatedOffice && selectedBill.incumbentApprovalBonus !== 0) {
          const nextApproval = clamp(
            updatedOffice.approvalRating + selectedBill.incumbentApprovalBonus,
            0,
            100
          );
          updatedOffice = {
            ...updatedOffice,
            approvalRating: nextApproval,
          };
          synergyNotes.push(`Office Approval +${selectedBill.incumbentApprovalBonus}%`);
        }

        nextElectionState = {
          ...nextElectionState,
          activeCampaign: updatedCampaign,
          heldOffice: updatedOffice,
        };
      }

      let nextSenateChamberState = state.senateChamberState;
      let ongoingLawNote = '';
      if (selectedBill?.ongoingLaw) {
        const ol = selectedBill.ongoingLaw;
        const mappedCategory =
          selectedBill.id === 'trade_defense_charter'
            ? 'taxation'
            : selectedBill.id === 'sector_defense_appropriation'
              ? 'military'
              : 'executive';
        nextSenateChamberState = registerEnactedSenateLaw(state, {
          id: `law_${Math.abs(state.currentYear)}_${ol.lawKey}`,
          lawKey: ol.lawKey,
          title: ol.title,
          chamberName: getChamberTitleForEra(state),
          source: 'draft_legislation',
          category: mappedCategory,
          enactedYear: state.currentYear,
          expiresYear: state.currentYear + ol.durationYears,
          durationYears: ol.durationYears,
          scope: ol.scope,
          appliesToLabel: ol.appliesToLabel,
          effectSummary: ol.effectSummary,
          effects: { ...ol.effects },
        });
        ongoingLawNote = ` Active Law (${ol.durationYears} yrs): ${ol.title} (${ol.effectSummary}).`;
      }

      const intNote = scaled.applied.intellect > 0 ? `, Intellect +${scaled.applied.intellect}` : '';
      const creditNote = creditReward > 0 ? `, +${creditReward.toLocaleString()} cr` : '';
      const heatNote = heatDelta < 0 ? `, Heat ${heatDelta}` : heatDelta > 0 ? `, Heat +${heatDelta}` : '';
      const synergyNote = synergyNotes.length > 0 ? `, ${synergyNotes.join(', ')}` : '';
      const billTitle = selectedBill?.title ?? 'Hyperspace Trade & Tariff Charter';
      const entry: ChronicleEntry = {
        id: makeLogId('pol_bill_ok', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'career',
        title: selectedBill?.passTitle ?? 'Landmark Legislation Enacted',
        body: `[Intellect ${effectiveThreshold}+ Passed (${check.current})] ${selectedBill?.passBody ?? 'Your hyperspace trade and defense charter passed the chamber floor by a wide margin.'} ${facName} Rep +${repGain}${creditNote}${intNote}, Promotion Leverage +${nextBoost}%${heatNote}${synergyNote}.${ongoingLawNote}`,
      };

      let enactedState: CharacterState = {
        ...apPol.state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        galactic_heat: nextHeat,
        factionRep: nextRep,
        politicalPromotionBoost: nextBoost,
        politicalCorruption: nextCorruption,
        electionState: nextElectionState,
        senateChamberState: nextSenateChamberState,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      };
      enactedState = recordGameplayDivergenceSignal(
        enactedState,
        {
          kind: 'legislation_enacted',
          lawTitle: billTitle,
          lawKey: selectedBill?.ongoingLaw?.lawKey ?? selectedBill?.id,
        },
        catalog
      );

      return {
        success: true,
        outcome: 'success',
        billId: selectedBill?.id,
        message: `${billTitle} passed! ${facName} Rep +${repGain}${creditNote}${intNote}${synergyNote}.${ongoingLawNote}`,
        state: enactedState,
      };
    }

    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 5, -100, 100);
    const failScaled = applyScaledStatMods(apPol.state, { intellect: 1, morale: -4 });
    const billTitle = selectedBill?.title ?? 'Legislation';
    const entry: ChronicleEntry = {
      id: makeLogId('pol_bill_fail', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: selectedBill?.failTitle ?? 'Legislation Stalled in Committee',
      body: `[Intellect ${effectiveThreshold}+ Failed (${check.current})] ${selectedBill?.failBody ?? "Rival delegations dismantled your bill's budget projections on the floor."} ${facName} Rep -5${failScaled.applied.intellect > 0 ? `, though you sharpened your policy grasp (+${failScaled.applied.intellect} Intellect)` : ''}.`,
    };

    return {
      success: true,
      outcome: 'fail',
      billId: selectedBill?.id,
      message: `${billTitle} stalled in committee (Intellect ${check.current}/${effectiveThreshold}). ${facName} Rep -5.`,
      state: {
        ...apPol.state,
        factionRep: nextRep,
        stats: failScaled.stats,
        statProgress: failScaled.statProgress,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Action 4: Call Vote of No Confidence (Senator tier or higher)
  if (!summary.canCallVoteOfNoConfidence || !summary.apexJob) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: summary.voteUnlockReason ?? 'Vote of No Confidence is unavailable at your current rank.',
    };
  }

  const apexJob = summary.apexJob;
  const roll = rng() * 100;
  const succeeded = roll < summary.voteSuccessChance;

  if (succeeded) {
    const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
    updatedHistory.push({
      jobId: apexJob.id,
      title: apexJob.title,
      factionId: apexJob.faction,
      rankTier: apexJob.rankTier,
      startYear: state.currentYear,
      endYear: null,
      yearsServed: 0,
    });
    nextRep[apexJob.faction] = clamp((nextRep[apexJob.faction] ?? 0) + 15, -100, 100);

    const entry: ChronicleEntry = {
      id: makeLogId('pol_vonc_win', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Vote of No Confidence Carried — ${apexJob.title}!`,
      body: `With thunderous applause across the rotunda, your Vote of No Confidence toppled the incumbent leadership. The chamber elected you immediately as ${apexJob.title} (${apexJob.salary.toLocaleString()} cr/yr)!`,
    };

    const voncScaled = applyScaledStatMods(apPol.state, { charisma: 4, morale: 18 });
    const nextState: CharacterState = {
      ...apPol.state,
      factionId: apexJob.faction !== 'independent_civilian' ? apexJob.faction : state.factionId,
      factionRep: nextRep,
      currentJobId: apexJob.id,
      yearsInCurrentJob: 0,
      politicalPromotionBoost: 0,
      careerHistory: updatedHistory,
      stats: voncScaled.stats,
      statProgress: voncScaled.statProgress,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    };

    const triggeredMilestone = findTriggeredCareerMilestone(nextState, apexJob, catalog);
    if (triggeredMilestone && !nextState.pendingCareerMilestoneId) {
      nextState.pendingCareerMilestoneId = triggeredMilestone.id;
    }

    return {
      success: true,
      outcome: 'success',
      message: triggeredMilestone
        ? `Vote of No Confidence carried! You are now ${apexJob.title} — Milestone unlocked: ${triggeredMilestone.title}!`
        : `Vote of No Confidence carried! Elected early as ${apexJob.title}!`,
      state: nextState,
    };
  }

  // Failed Vote of No Confidence: heavy backlash, expulsion risk, and authoritarian sedition risk
  const isAuthoritarian = AUTHORITARIAN_FACTIONS.has(job.faction);
  const expulsionChance = isAuthoritarian ? 0.65 : 0.45;
  const expelled = rng() < expulsionChance;
  const arrested = expelled && isAuthoritarian && rng() < 0.35;

  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 24, -100, 100);
  const nextCorruption = clamp((state.politicalCorruption ?? 0) + 10, 0, 100);

  let updatedHistory = state.careerHistory;
  let nextJobId: string | null = state.currentJobId;
  let nextYearsInJob = state.yearsInCurrentJob;

  if (expelled) {
    updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
    nextJobId = null;
    nextYearsInJob = 0;
  }

  const entry: ChronicleEntry = {
    id: makeLogId('pol_vonc_fail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: expelled
      ? `Vote of No Confidence Defeated — Expelled from Office`
      : `Vote of No Confidence Defeated — Formal Censure`,
    body: expelled
      ? `The incumbent rallied loyalist blocs and crushed your Vote of No Confidence. You were stripped of your seat as ${job.title} (${facName} Rep -24).`
      : `Your Vote of No Confidence fell short on the floor. Rival whips censured your delegation and wiped out your political leverage (${facName} Rep -24).`,
  };

  let nextState: CharacterState = {
    ...apPol.state,
    factionRep: nextRep,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory: updatedHistory,
    politicalPromotionBoost: 0,
    politicalCorruption: nextCorruption,
    stats: {
      ...apPol.state.stats,
      morale: clamp(apPol.state.stats.morale - 14, 0, 100),
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  if (arrested) {
    nextState = incarcerateCharacter(
      nextState,
      2,
      'Failed Vote of No Confidence — Sedition Indictment',
      catalog
    );
  }

  return {
    success: true,
    outcome: 'fail',
    message: arrested
      ? `Vote of No Confidence crushed! Stripped of office and arrested for sedition (${facName} Rep -24).`
      : expelled
        ? `Vote of No Confidence backfired! Expelled from ${job.title} (${facName} Rep -24).`
        : `Vote of No Confidence failed! Formally censured on the floor (${facName} Rep -24).`,
    state: nextState,
  };
}

/**
 * Resolves an active high-tier career milestone ceremony event, permanently unlocking
 * the character's command ship, unique gear, relic, credits bonus, and passive effects.
 */
export function resolveCareerMilestone(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; unlockedItem?: UnlockedMilestoneItem } {
  const milestone = getCareerMilestoneById(catalog, state.pendingCareerMilestoneId);
  if (!milestone) {
    return { state, success: false, message: 'No active career milestone ceremony.' };
  }
  const choice = milestone.choices.find((c) => c.id === choiceId) ?? milestone.choices[0];
  if (!choice) {
    return { state, success: false, message: 'Invalid milestone choice.' };
  }

  const combinedStats: StatModifiers = {
    health: (milestone.reward.stat_bonuses.health ?? 0) + (choice.extra_stats.health ?? 0),
    morale: (milestone.reward.stat_bonuses.morale ?? 0) + (choice.extra_stats.morale ?? 0),
    intellect: (milestone.reward.stat_bonuses.intellect ?? 0) + (choice.extra_stats.intellect ?? 0),
    combat: (milestone.reward.stat_bonuses.combat ?? 0) + (choice.extra_stats.combat ?? 0),
    charisma: (milestone.reward.stat_bonuses.charisma ?? 0) + (choice.extra_stats.charisma ?? 0),
    forceLevel:
      (milestone.reward.stat_bonuses.forceLevel ?? 0) + (choice.extra_stats.forceLevel ?? 0),
    forceAlignment:
      (milestone.reward.stat_bonuses.forceAlignment ?? 0) +
      (choice.extra_stats.forceAlignment ?? 0),
  };

  const updatedVitals = applyScaledStatMods(state, combinedStats);

  const nextRep = { ...state.factionRep };
  for (const [fid, delta] of Object.entries(milestone.reward.reputation_bonuses ?? {})) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }
  for (const [fid, delta] of Object.entries(choice.extra_reputation ?? {})) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }

  const totalCreditsDelta = milestone.reward.credits_bonus + (choice.extra_credits ?? 0);
  const nextCredits = state.credits + totalCreditsDelta;

  const ownedStarshipIds = [...(state.ownedStarshipIds ?? [])];
  let grantedShipNote = '';
  if (
    milestone.reward.grant_starship_id &&
    !ownedStarshipIds.includes(milestone.reward.grant_starship_id)
  ) {
    const ship = getStarshipById(catalog, milestone.reward.grant_starship_id);
    if (ship) {
      ownedStarshipIds.push(ship.id);
      grantedShipNote = ` Added ${ship.name} to your starship hangar.`;
    }
  }

  const currentJob = getJobById(catalog, state.currentJobId);
  const unlockedItem: UnlockedMilestoneItem = {
    milestoneId: milestone.id,
    path: milestone.path,
    rewardType: milestone.reward.reward_type,
    itemId: milestone.reward.item_id,
    itemName: milestone.reward.item_name,
    itemDescription: milestone.reward.item_description,
    annualStipend: milestone.reward.annual_stipend,
    passiveBonus: milestone.reward.passive_bonus,
    unlockedYear: state.currentYear,
    unlockedJobTitle: currentJob?.title ?? 'High Command',
  };

  const unlockedMilestoneIds = Array.from(
    new Set([...(state.unlockedMilestoneIds ?? []), milestone.id])
  );
  const ownedUniqueGear = [
    ...(state.ownedUniqueGear ?? []).filter((g) => g.itemId !== unlockedItem.itemId),
    unlockedItem,
  ];

  const entry: ChronicleEntry = {
    id: makeLogId('cms', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Career Honor: ${milestone.title}`,
    body: `${choice.outcome_text} Unlocked ${unlockedItem.itemName} (${milestone.reward.passive_bonus.summary}).${grantedShipNote}`,
  };

  return {
    success: true,
    unlockedItem,
    message: `Unlocked ${unlockedItem.itemName}!${grantedShipNote}`,
    state: {
      ...state,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      factionRep: nextRep,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      ownedStarshipIds,
      unlockedMilestoneIds,
      ownedUniqueGear,
      pendingCareerMilestoneId: null,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function canDefectToFaction(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Cannot defect while incarcerated');
  if (state.factionId === targetFactionId) reasons.push('Already aligned with this faction');

  if (state.age < MIN_DEFECTION_AGE) {
    reasons.push(`Requires Age ${MIN_DEFECTION_AGE}+ to pledge or defect independently`);
  }

  const currentFaction = getFactionById(catalog, state.factionId);
  const targetFaction = getFactionById(catalog, targetFactionId);
  if (!currentFaction || !targetFaction) {
    return { eligible: false, reasons: ['Unknown faction'] };
  }

  if (!targetFaction.eras.includes(state.eraId)) {
    reasons.push('Faction is not active in the current era');
  }
  if (!currentFaction.can_defect_to.includes(targetFactionId)) {
    reasons.push(
      `Direct defection from ${currentFaction.shortName} to ${targetFaction.shortName} is not permitted`
    );
  }

  const targetRep = state.factionRep[targetFactionId] ?? 0;
  if (targetRep < currentFaction.defectionRules.minRepRequired) {
    reasons.push(
      `Need at least ${currentFaction.defectionRules.minRepRequired} standing with ${targetFaction.shortName}`
    );
  }

  return { eligible: reasons.length === 0, reasons };
}

export function defectToFaction(
  state: CharacterState,
  targetFactionId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const check = canDefectToFaction(state, targetFactionId, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot defect.' };
  }

  const oldFaction = getFactionById(catalog, state.factionId)!;
  const newFaction = getFactionById(catalog, targetFactionId)!;

  const nextRep = { ...state.factionRep };
  nextRep[oldFaction.id] = clamp(
    (nextRep[oldFaction.id] ?? 0) - oldFaction.defectionRules.repPenaltyToOld,
    -100,
    100
  );
  nextRep[newFaction.id] = clamp(Math.max((nextRep[newFaction.id] ?? 0) + 18, 15), -100, 100);

  let health = state.stats.health;
  let incidentNote = '';
  if (rng() < oldFaction.defectionRules.desertionRisk) {
    const dmg = 10 + Math.floor(rng() * 14);
    health = clamp(health - dmg, 5, 100);
    incidentNote = ` Pursuers from ${oldFaction.shortName} intercepted your transit shuttle, costing you ${dmg} Health before you escaped into hyperspace.`;
  }

  let currentJobId = state.currentJobId;
  let yearsInCurrentJob = state.yearsInCurrentJob;
  let careerHistory = state.careerHistory;
  const activeJob = getJobById(catalog, state.currentJobId);
  if (activeJob && activeJob.faction === oldFaction.id) {
    currentJobId = null;
    yearsInCurrentJob = 0;
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
  }

  const ripples = applyDefectionRelationshipRipples(state, oldFaction, newFaction);

  const entry: ChronicleEntry = {
    id: makeLogId('defect', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Allegiance Shifted to ${newFaction.name}`,
    body: `Severed ties with ${oldFaction.name} and pledged allegiance to ${newFaction.name}.${incidentNote}${ripples.rippleNote}`,
  };

  const defectThread: DivergenceThreadId =
    newFaction.id === 'jedi_order'
      ? 'order_survival'
      : newFaction.id === 'sith_empire'
        ? 'sith_ascendancy'
        : newFaction.id === 'eternal_alliance'
          ? 'force_mysticism'
          : newFaction.id === 'mandalorians'
            ? 'beskar_ascendancy'
            : newFaction.id === 'chiss_ascendancy'
              ? 'unknown_regions'
              : newFaction.id === 'corporate_sector_authority'
                ? 'corporate_hegemony'
                : newFaction.id === 'cis_separatists'
                  ? 'droid_liberation'
                  : newFaction.id === 'galactic_empire' || newFaction.id === 'first_order'
                    ? 'imperial_doctrine'
                    : newFaction.id === 'hutt_cartel' ||
                        newFaction.id === 'crimson_dawn' ||
                        newFaction.id === 'pyke_syndicate' ||
                        newFaction.id === 'black_sun'
                      ? 'syndicate_dominance'
                      : newFaction.id === 'rebel_alliance' ||
                          newFaction.id === 'resistance' ||
                          newFaction.id === 'separatist_alliance'
                        ? 'rim_independence'
                        : 'diplomatic_reform';

  const prevElection = ensureElectionState(state);
  const losingElectedOffice = Boolean(
    prevElection.heldOffice && prevElection.heldOffice.factionId === oldFaction.id
  );
  if (
    losingElectedOffice &&
    currentJobId &&
    (currentJobId === prevElection.heldOffice?.linkedJobId || isElectedOfficeJobId(currentJobId))
  ) {
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
    currentJobId = null;
    yearsInCurrentJob = 0;
  }
  const nextElectionState =
    (prevElection.activeCampaign && prevElection.activeCampaign.factionId === oldFaction.id) ||
    losingElectedOffice
      ? {
          ...prevElection,
          activeCampaign:
            prevElection.activeCampaign?.factionId === oldFaction.id
              ? null
              : prevElection.activeCampaign,
          heldOffice: losingElectedOffice ? null : prevElection.heldOffice,
        }
      : prevElection;

  let defectedState: CharacterState = {
    ...state,
    factionId: newFaction.id,
    factionRep: nextRep,
    stats: { ...state.stats, health },
    currentJobId,
    yearsInCurrentJob,
    careerHistory,
    electionState: nextElectionState,
    relationships: ripples.relationships,
    expansionState: ripples.expansionState,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  defectedState = recordDivergenceInput(defectedState, {
    source: 'decree',
    threadId: defectThread,
    pressureDelta: 10,
    divergenceDelta: 5,
    summary: `${state.name} defected from ${oldFaction.name} to ${newFaction.name}.`,
  });

  const betrayedHandlerName = generateRandomCitizenName(undefined, rng, {
    factionId: oldFaction.id,
    eraId: state.eraId,
    style: 'species_era',
  });
  defectedState = recordNpcMemory(defectedState, {
    npcName: betrayedHandlerName,
    role: `${oldFaction.shortName} Sector Commander`,
    factionId: oldFaction.id,
    planetId: state.currentPlanetId,
    kind: 'betrayal',
    intensity: 82,
    originAge: state.age,
    originYear: state.currentYear,
    summary: `Walked away from ${oldFaction.name} in favor of ${newFaction.shortName}.`,
  });

  return {
    success: true,
    message: `Defected to ${newFaction.shortName}.${incidentNote}${ripples.rippleNote}`,
    state: defectedState,
  };
}

// Incarceration, crime sidegigs, prison labor, and escape live in ./prisonAndCrime.

function recordMinigameStats(
  prev: MinigameStatsRecord | undefined,
  mgType: MinigameType | undefined,
  won: boolean,
  score: number
): MinigameStatsRecord {
  const base: MinigameStatsRecord = {
    played: (prev?.played ?? 0) + 1,
    won: (prev?.won ?? 0) + (won ? 1 : 0),
    masteries: (prev?.masteries ?? 0) + (won && score >= 90 ? 1 : 0),
    bestScoreByType: { ...(prev?.bestScoreByType ?? {}) },
  };
  if (mgType) {
    const prevBest = base.bestScoreByType[mgType] ?? 0;
    base.bestScoreByType[mgType] = Math.max(prevBest, Math.round(score));
  }
  return base;
}

/**
 * Resolves rewards or penalties after completing any interactive fun, job, crime, or escape minigame.
 */
export function applyMinigameOutcome(
  state: CharacterState,
  payload: MinigameOutcomePayload,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };

  const isMastery = payload.won && payload.score >= 90;

  if (payload.mode === 'crime') {
    const crime = catalog.crimes.find((c) => c.id === payload.id);
    const bonus = payload.won ? (isMastery ? 30 : 24) : -10;
    const crimeRes = commitCrimeSidegig(state, payload.id, catalog, bonus, rng);
    return {
      ...crimeRes,
      state: {
        ...crimeRes.state,
        minigameStats: recordMinigameStats(
          crimeRes.state.minigameStats,
          crime?.minigameType,
          payload.won,
          payload.score
        ),
      },
    };
  }

  if (payload.mode === 'escape') {
    const escRes = attemptPrisonEscape(state, 'slice', catalog, payload.won, rng);
    return {
      ...escRes,
      state: {
        ...escRes.state,
        minigameStats: recordMinigameStats(
          escRes.state.minigameStats,
          'slicer_override',
          payload.won,
          payload.score
        ),
      },
    };
  }

  const apMg = spendActionPoint(state, `minigame:${payload.mode}:${payload.id}`);
  if (!apMg.allowed) {
    return { state, success: false, message: apMg.message };
  }

  if (payload.mode === 'fun') {
    const mg = catalog.minigames.funMinigames.find((m) => m.id === payload.id);
    if (!mg) return { state, success: false, message: 'Minigame not found.' };
    const elig = checkFunMinigameEligibility(state, mg);
    if (!elig.eligible) {
      return { state, success: false, message: elig.reasons[0] ?? 'Minigame unavailable.' };
    }

    const creditDelta = payload.won ? mg.rewardCredits - mg.cost : -mg.cost;
    const nextCredits = state.credits + creditDelta;
    const baseMods = payload.won ? mg.rewardStats : mg.failStats;
    const mods: StatModifiers = isMastery
      ? {
          ...baseMods,
          morale: (baseMods.morale ?? 0) + 2,
          intellect: baseMods.intellect ? baseMods.intellect + 2 : baseMods.intellect,
          combat: baseMods.combat ? baseMods.combat + 2 : baseMods.combat,
          charisma: baseMods.charisma ? baseMods.charisma + 2 : baseMods.charisma,
          forceLevel: baseMods.forceLevel ? baseMods.forceLevel + 2 : baseMods.forceLevel,
        }
      : baseMods;
    const updated = applyScaledStatMods(apMg.state, mods);

    const masteryTag = isMastery ? ' [MASTERY]' : '';
    const mgParts: string[] = [];
    if (updated.applied.intellect > 0) mgParts.push(`+${updated.applied.intellect} INT`);
    if (updated.applied.combat > 0) mgParts.push(`+${updated.applied.combat} CBM`);
    if (updated.applied.charisma > 0) mgParts.push(`+${updated.applied.charisma} CHR`);
    if (updated.applied.forceLevel > 0) mgParts.push(`+${updated.applied.forceLevel} FRC`);
    const mgStatNote = mgParts.length > 0 ? ` · ${mgParts.join(', ')}` : '';
    const entry: ChronicleEntry = {
      id: makeLogId('mg_fun', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: payload.won ? `Won ${mg.name}${masteryTag}` : `Played ${mg.name}`,
      body: payload.won
        ? `Triumphed in ${mg.name} (Score ${payload.score}${isMastery ? ' · Mastery' : ''})!${
            mg.rewardCredits > 0 ? ` Collected ${mg.rewardCredits.toLocaleString()} credits.` : ''
          }${mgStatNote}`
        : `Fell short in ${mg.name} (Score ${payload.score}), walking away with lessons learned.`,
    };

    return {
      success: true,
      message: payload.won
        ? `${isMastery ? 'Mastery in' : 'Victory in'} ${mg.name} (${payload.score} pts)!${
            mg.rewardCredits > 0 ? ` +${mg.rewardCredits} cr` : ''
          }${mgStatNote}`
        : `Completed ${mg.name} (${payload.score} pts). Better luck next round.`,
      state: {
        ...apMg.state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        stats: updated.stats,
        statProgress: updated.statProgress,
        forceLevel: updated.forceLevel,
        forceAlignment: updated.forceAlignment,
        minigameStats: recordMinigameStats(state.minigameStats, mg.type, payload.won, payload.score),
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Job duty minigame
  const job = getJobById(catalog, state.currentJobId);
  if (!job) return { state, success: false, message: 'No active job assignment.' };
  const jobMinigames = getMinigamesForJob(job, catalog);
  const mg = jobMinigames.find((m) => m.id === payload.id) ?? jobMinigames[0];
  if (!mg) return { state, success: false, message: 'Duty minigame not found.' };

  const rawBonus = payload.won ? mg.bonusCredits : Math.round(mg.bonusCredits * 0.2);
  const bonusCredits = payload.won && isMastery ? Math.round(rawBonus * 1.45) : rawBonus;
  const nextCredits = state.credits + bonusCredits;
  const repGain = payload.won ? (isMastery ? 11 : 7) : -2;
  const meritGain = payload.won ? (isMastery ? 34 : 22) : 6;
  const nextMerit = clamp((state.promotionMerit ?? 0) + meritGain, 0, 100);
  const nextRep = { ...state.factionRep };
  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repGain, -100, 100);

  const statBoost: StatModifiers = payload.won
    ? { [mg.primaryStat]: isMastery ? 7 : 5, morale: isMastery ? 7 : 5 }
    : { [mg.primaryStat]: 1, morale: -2 };
  const updated = applyScaledStatMods(apMg.state, statBoost);
  const jobMgStatVal = updated.applied[mg.primaryStat];
  const jobMgStatLabel =
    mg.primaryStat === 'forceLevel'
      ? 'FRC'
      : mg.primaryStat === 'intellect'
        ? 'INT'
        : mg.primaryStat === 'combat'
          ? 'CBM'
          : 'CHR';
  const jobMgStatNote = jobMgStatVal > 0 ? ` · +${jobMgStatVal} ${jobMgStatLabel}` : '';

  const entry: ChronicleEntry = {
    id: makeLogId('mg_job', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: payload.won
      ? `${isMastery ? 'Exemplary Duty Mastery' : 'Duty Mastery'}: ${mg.title}`
      : `Duty Shift: ${mg.title}`,
    body: payload.won
      ? `Excelled on assignment (Score ${payload.score}), earning a ${bonusCredits.toLocaleString()}-credit commendation bonus, +${repGain} faction standing, and +${meritGain} Promotion Merit (${nextMerit}/100)${jobMgStatNote}.`
      : `Completed the shift with minor snags (Score ${payload.score}), earning ${bonusCredits.toLocaleString()} credits in overtime and +${meritGain} Promotion Merit.`,
  };

  return {
    success: true,
    message: payload.won
      ? `${isMastery ? 'Duty Mastery!' : 'Duty excelled!'} +${bonusCredits.toLocaleString()} cr · +${repGain} standing · +${meritGain} Promotion Merit${jobMgStatNote}.`
      : `Duty logged (+${bonusCredits.toLocaleString()} cr · +${meritGain} Merit).`,
    state: {
      ...apMg.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextRep,
      promotionMerit: nextMerit,
      stats: updated.stats,
      statProgress: updated.statProgress,
      forceLevel: updated.forceLevel,
      forceAlignment: updated.forceAlignment,
      minigameStats: recordMinigameStats(state.minigameStats, mg.type, payload.won, payload.score),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function performLifeActivity(
  state: CharacterState,
  activityId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const activity: LifeActivity | undefined = catalog.life.activities.find(
    (a) => a.id === activityId
  );
  if (!activity) return { state, success: false, message: 'Activity not found.' };

  const eligibility = checkActivityEligibility(state, activity);
  if (!eligibility.eligible) {
    return {
      state,
      success: false,
      message: eligibility.reasons[0] ?? 'Activity unavailable.',
    };
  }

  const apSpend = spendActionPoint(state, `life:${activity.id}`, 1);
  if (!apSpend.allowed) {
    return {
      state,
      success: false,
      message: apSpend.message ?? 'No annual actions remaining.',
    };
  }
  const effMult = apSpend.multiplier;
  const scaledEffects: StatModifiers = {
    health: scaleRewardByMultiplier(activity.effects.health ?? 0, effMult),
    morale: scaleRewardByMultiplier(activity.effects.morale ?? 0, effMult),
    intellect: scaleRewardByMultiplier(activity.effects.intellect ?? 0, effMult),
    combat: scaleRewardByMultiplier(activity.effects.combat ?? 0, effMult),
    charisma: scaleRewardByMultiplier(activity.effects.charisma ?? 0, effMult),
    forceLevel: scaleRewardByMultiplier(activity.effects.forceLevel ?? 0, effMult),
  };
  const creditGain = scaleRewardByMultiplier(activity.effects.credits ?? 0, effMult);
  const nextCredits = state.credits - activity.cost + creditGain;
  const lifeScaled = applyScaledStatMods(apSpend.state, scaledEffects, 0, { minHealth: 1 });
  const isBacta = activity.id === 'bacta_treatment';
  const recovery = isBacta ? bactaRecoveryNote(state) : '';
  const repeatParts: string[] = [];
  if (apSpend.priorUses > 0) repeatParts.push(`Repeat ${apSpend.nextUseNumber}/yr`);
  if (apSpend.overtimePenaltyApplied) repeatParts.push('Overtime #2');
  const repeatNote =
    repeatParts.length > 0 && effMult < 1
      ? ` (${repeatParts.join(' · ')} · ${Math.round(effMult * 100)}% gain)`
      : '';

  const relationships = [...state.relationships];
  let companionNote = '';
  if (activity.canMeetCompanion && rng() < 0.55) {
    const existingNames = new Set(relationships.map((r) => r.name));
    const candidates = catalog.life.companionPool.filter((c) => !existingNames.has(c.name));
    if (candidates.length > 0 && rng() < 0.72) {
      const pick = candidates[Math.floor(rng() * candidates.length)];
      relationships.push({
        id: `rel_${Date.now()}_${relationships.length}`,
        name: pick.name,
        role: pick.role,
        species: pick.species,
        affinity: 52 + Math.floor(rng() * 18),
      });
      companionNote = ` You hit it off with ${pick.name} (${pick.species} ${pick.role}).`;
    } else {
      const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
      const spPool = era?.speciesPool?.length ? era.speciesPool : [{ id: 'human', name: 'Human' }];
      const chosenSp = spPool[Math.floor(rng() * spPool.length)] ?? spPool[0];
      const procRoles = [
        'Starfighter Mechanic',
        'HoloNet Correspondent',
        'Cantina Sabacc Regular',
        'Freighter Navigator',
        'Archivist Scholar',
        'Sector Diplomat',
        'Bacta Clinic Medic',
        'Bounty Guild Scout',
        'Kyber Artisan',
        'Orbital Dockmaster',
        'Outrider Pilot',
        'Spice Lane Broker',
      ];
      const procSurnames = [
        'Vey', 'Ordo', 'Sol', 'Kestrel', 'Nall', 'Halcyon', 'Kryze', 'Shan', 'Wren', 'Syndulla',
        'Bridger', 'Rendar', 'Vanto', 'Nuruodo', 'Sunrider', 'Trennis', 'Rwoh', 'Kestis', 'Gios', 'Mann',
        'Farr', 'Secura', 'Fisto', 'Koon', 'Offee', 'Unduli', 'Tano', 'Bralor', 'Skirata', 'Carrick',
      ];
      let procName = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const f = CHILD_FIRST_NAMES[Math.floor(rng() * CHILD_FIRST_NAMES.length)];
        const l = procSurnames[Math.floor(rng() * procSurnames.length)];
        const candidateName = `${f} ${l}`;
        if (!existingNames.has(candidateName)) {
          procName = candidateName;
          break;
        }
      }
      if (procName) {
        const role = procRoles[Math.floor(rng() * procRoles.length)];
        relationships.push({
          id: `rel_${Date.now()}_${relationships.length}`,
          name: procName,
          role,
          species: chosenSp.name,
          affinity: 52 + Math.floor(rng() * 18),
        });
        companionNote = ` You hit it off with ${procName} (${chosenSp.name} ${role}).`;
      }
    }
  }

  const entry: ChronicleEntry = {
    id: makeLogId('act', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: activity.name,
    body: `${activity.logText}${companionNote}${recovery}${repeatNote}`,
  };

  return {
    success: true,
    message: `${activity.name} completed.${companionNote}${recovery}${repeatNote}`,
    state: enforceAttributeHardCaps({
      ...apSpend.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      activeInjury: isBacta ? null : state.activeInjury,
      stats: lifeScaled.stats,
      statProgress: lifeScaled.statProgress,
      annualStatGains: lifeScaled.annualStatGains,
      forceLevel: lifeScaled.forceLevel,
      forceAlignment: lifeScaled.forceAlignment,
      relationships,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    }),
  };
}

export function bondWithRelationship(
  state: CharacterState,
  relationshipId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const apBond = spendActionPoint(state, `relationship:bond:${relationshipId}`);
  if (!apBond.allowed) {
    return { state, success: false, message: apBond.message };
  }
  const idx = state.relationships.findIndex((r) => r.id === relationshipId);
  if (idx === -1) return { state, success: false, message: 'Companion not found.' };

  const rel = state.relationships[idx];
  if (rel.alive === false || rel.detained) {
    return { state, success: false, message: 'This companion is unavailable.' };
  }
  const nextAffinity = clamp(rel.affinity + 12, 0, 100);
  const existingSpouse = getActiveLivingSpouse(state);
  const canMarryNow =
    state.age >= MIN_MARRIAGE_AGE &&
    rel.role === 'Partner' &&
    !rel.married &&
    !existingSpouse &&
    isAdultCompanion(rel) &&
    !isKinIneligibleForRomance(rel) &&
    nextAffinity >= 88;

  const updatedRel = {
    ...rel,
    affinity: nextAffinity,
    role: canMarryNow ? 'Spouse' : rel.role,
    married: canMarryNow ? true : rel.married,
    alive: canMarryNow ? true : rel.alive,
  };

  const relationships = [...state.relationships];
  relationships[idx] = updatedRel;
  if (canMarryNow) {
    const inLaws = generateInLawsForSpouse(state, updatedRel);
    if (inLaws.length > 0) {
      relationships.push(...inLaws);
    }
  }

  const entry: ChronicleEntry = {
    id: makeLogId('bond', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: canMarryNow ? `Married ${rel.name}` : `Time with ${rel.name}`,
    body: canMarryNow
      ? `You and ${rel.name} exchanged vows under the stars, building a home amidst an uncertain galaxy.`
      : `Shared a quiet evening with ${rel.name} (${rel.role}), strengthening your bond.`,
  };

  const nextState: CharacterState = {
    ...apBond.state,
    relationships,
    stats: { ...apBond.state.stats, morale: clamp(apBond.state.stats.morale + (canMarryNow ? 15 : 6), 0, 100) },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  return {
    success: true,
    message: canMarryNow ? `You married ${rel.name}!` : `Bond with ${rel.name} strengthened.`,
    state: canMarryNow ? syncDeepLifeMilestones(nextState) : nextState,
  };
}

export function purchaseAsset(
  state: CharacterState,
  assetId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const asset: LifeAsset | undefined = catalog.life.assets.find((a) => a.id === assetId);
  if (!asset) return { state, success: false, message: 'Asset not found.' };

  const eligibility = checkAssetEligibility(state, asset);
  if (!eligibility.eligible) {
    return {
      state,
      success: false,
      message: eligibility.reasons[0] ?? 'Cannot purchase asset.',
    };
  }

  const entry: ChronicleEntry = {
    id: makeLogId('asset', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Acquired ${asset.name}`,
    body: `Purchased ${asset.name} for ${asset.price.toLocaleString()} credits.`,
  };

  const sb = asset.statBonus ?? {};
  const assetScaled = applyScaledStatMods(state, { ...sb, morale: 6 + (sb.morale ?? 0) });
  return {
    success: true,
    message: `Acquired ${asset.name}.`,
    state: {
      ...state,
      credits: state.credits - asset.price,
      ownedAssetIds: [...state.ownedAssetIds, asset.id],
      stats: assetScaled.stats,
      statProgress: assetScaled.statProgress,
      forceLevel: assetScaled.forceLevel,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// UNKNOWN_REGIONS_MAX_HYPERDRIVE & getBestHyperdriveShip live in ./enginePrimitives and ./catalogIndex.

/**
 * Builds a complete, data-driven quick-travel summary distinguishing the player's
 * current home base from planets reachable via personal hyperdrive vs. commercial passage
 * vs. ship-locked deep-space sectors (Unknown Regions require Class <= 1.8 hyperdrive).
 */
export function getQuickTravelSummary(
  state: CharacterState,
  catalog: GameCatalog
): QuickTravelSummary {
  const homeBasePlanet = getCurrentPlanet(state, catalog) ?? null;
  const ownedStarships = (state.ownedStarshipIds ?? [])
    .map((id) => getStarshipById(catalog, id))
    .filter((s): s is StarshipData => Boolean(s));
  const bestHyperdriveShip = getBestHyperdriveShip(state, catalog);
  const bestEffectiveHyperdrive = bestHyperdriveShip
    ? getEffectiveShipStats(state, bestHyperdriveShip).hyperdriveRating
    : null;
  const hasHyperdrive = Boolean(bestHyperdriveShip);
  const canReachUnknownRegions = Boolean(
    bestEffectiveHyperdrive !== null &&
      bestEffectiveHyperdrive <= UNKNOWN_REGIONS_MAX_HYPERDRIVE
  );
  const travelBlocked =
    !state.alive ||
    Boolean(state.prison) ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);

  let reachableCount = 0;
  let shipDirectCount = 0;
  let commercialCount = 0;
  let lockedCount = 0;

  const senateLawFx = computeActiveSenateLawEffects(state, catalog);
  const entries: QuickTravelPlanetEntry[] = (catalog.planets ?? []).map((planet) => {
    const isHomeBase = homeBasePlanet?.id === planet.id;
    const controllerId = getEffectivePlanetController(state, planet.id, catalog);
    const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;
    const isUnknownRegion = planet.region.toLowerCase().includes('unknown');
    const rawFare = isHomeBase ? 0 : getEraAdjustedTravelCost(hasHyperdrive ? 150 : 650, state.eraId);
    const fare = isHomeBase
      ? 0
      : Math.max(25, Math.round(rawFare * (1 + senateLawFx.travelFarePct)));

    let status: QuickTravelReachStatus;
    let reachableByFleet = true;
    let travelModeLabel = 'Home Base';
    let lockReason: string | null = null;

    const soloTravelGate = checkSoloTravelAccess(state.age);

    if (isHomeBase) {
      status = 'home_base';
      travelModeLabel = 'Current Home Base';
    } else if (!soloTravelGate.allowed) {
      status = 'locked_ship';
      reachableByFleet = false;
      lockedCount += 1;
      travelModeLabel = `Requires Age ${AGE_GATES.SOLO_TRAVEL}+`;
      lockReason = soloTravelGate.reason;
    } else if (isUnknownRegion && !canReachUnknownRegions) {
      status = 'locked_ship';
      reachableByFleet = false;
      lockedCount += 1;
      travelModeLabel = `Requires Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} Hyperdrive`;
      lockReason = hasHyperdrive
        ? `${bestHyperdriveShip?.name} (Class ${bestEffectiveHyperdrive}) lacks navicomputer range for the Unknown Regions (needs Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster, or install Hyperdrive Coils refit).`
        : `Commercial starliners do not chart the Unknown Regions. Commission a Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster hyperdrive ship.`;
    } else if (state.credits < fare) {
      status = 'insufficient_credits';
      reachableCount += 1;
      if (hasHyperdrive) shipDirectCount += 1;
      else commercialCount += 1;
      travelModeLabel = hasHyperdrive
        ? `Personal Ship · ${fare} cr Fuel`
        : `Commercial Lane · ${fare} cr`;
      lockReason = `Need ${fare.toLocaleString()} credits`;
    } else if (hasHyperdrive) {
      status = 'ship_direct';
      reachableCount += 1;
      shipDirectCount += 1;
      travelModeLabel = `Personal Hyperdrive · ${fare} cr`;
    } else {
      status = 'commercial';
      reachableCount += 1;
      commercialCount += 1;
      travelModeLabel = `Commercial Passage · ${fare} cr`;
    }

    const canJumpNow =
      !isHomeBase &&
      !travelBlocked &&
      soloTravelGate.allowed &&
      reachableByFleet &&
      state.credits >= fare;

    return {
      planet,
      status,
      isHomeBase,
      reachableByFleet,
      canJumpNow,
      fare,
      controllerId,
      controllerName,
      travelModeLabel,
      lockReason,
    };
  });

  return {
    homeBasePlanet,
    ownedStarships,
    bestHyperdriveShip,
    hasHyperdrive,
    canReachUnknownRegions,
    reachableCount,
    shipDirectCount,
    commercialCount,
    lockedCount,
    entries,
  };
}

/**
 * Computes hyperlane transit cost. Owning any hyperdrive-equipped starship
 * drops jump costs to basic coaxium fuel (150 cr); otherwise commercial passage is 650 cr.
 */
export function getTravelCost(
  state: CharacterState,
  targetPlanetId: string,
  catalog: GameCatalog
): number {
  if (state.currentPlanetId === targetPlanetId) return 0;
  const hasHyperdriveShip = Boolean(getBestHyperdriveShip(state, catalog));
  const baseFare = hasHyperdriveShip ? 150 : 650;
  const eraFare = getEraAdjustedTravelCost(baseFare, state.eraId);
  const senateLawFx = computeActiveSenateLawEffects(state, catalog);
  const worldDiscounts = getCombinedWorldCostDiscounts(state, targetPlanetId, catalog);
  const regime = assessWorldRegime(state, targetPlanetId, catalog);
  const regimeFactor = 1 + regime.travelFareModifierPct / 100;
  const homeDiscountFactor = 1 - worldDiscounts.travelDiscountPct / 100;
  return Math.max(
    25,
    Math.round(eraFare * (1 + senateLawFx.travelFarePct) * regimeFactor * homeDiscountFactor)
  );
}

export function travelToPlanet(
  state: CharacterState,
  targetPlanetId: string,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot travel while incarcerated.' };
  const soloTravelGate = checkSoloTravelAccess(state.age);
  if (!soloTravelGate.allowed) {
    return { state, success: false, message: soloTravelGate.reason! };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return { state, success: false, message: 'Resolve active galactic alert first.' };
  }
  const planet = getPlanetById(catalog, targetPlanetId);
  if (!planet) return { state, success: false, message: 'Destination planet not found.' };
  if (state.currentPlanetId === planet.id) {
    return { state, success: false, message: `Already stationed on ${planet.name}.` };
  }

  const bestShip = getBestHyperdriveShip(state, catalog);
  const bestShipEff = bestShip ? getEffectiveShipStats(state, bestShip) : null;
  if (
    planet.region.toLowerCase().includes('unknown') &&
    (!bestShip ||
      !bestShipEff ||
      bestShipEff.hyperdriveRating === null ||
      bestShipEff.hyperdriveRating > UNKNOWN_REGIONS_MAX_HYPERDRIVE)
  ) {
    return {
      state,
      success: false,
      message: `${planet.name} lies in the Unknown Regions and requires a personal starship with a Class ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} or faster hyperdrive.`,
    };
  }

  const cost = getTravelCost(state, planet.id, catalog);
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} credits for hyperspace passage.` };
  }

  const controllerId = getEffectivePlanetController(state, planet.id, catalog);
  const controller = getFactionById(catalog, controllerId);
  const transitMode = bestShip
    ? `aboard your ${bestShip.name} (Class ${bestShipEff?.hyperdriveRating ?? bestShip.hyperdrive_rating})`
    : 'via commercial starliner';
  const worldArrival = recordWorldArrivalOnTravel(state, planet.id, catalog);
  const entry: ChronicleEntry = {
    id: makeLogId('travel', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Relocated to ${planet.name} (${planet.region})`,
    body: `Jumped along the hyperlanes ${transitMode} to ${planet.name}, currently under ${controller?.shortName ?? controllerId} influence. ${worldArrival.returnProse}${
      planet.force_nexus ? ' A potent Force Nexus resonates across this world.' : ''
    }`,
  };

  const prevExp = state.expansionState;
  const baseVisited = new Set<string>(prevExp?.visitedPlanetIds ?? []);
  if (state.birthPlanetId) baseVisited.add(state.birthPlanetId);
  if (state.currentPlanetId) baseVisited.add(state.currentPlanetId);
  baseVisited.add(planet.id);

  const existingTrail =
    prevExp?.travelHistory && prevExp.travelHistory.length > 0
      ? prevExp.travelHistory
      : state.birthPlanetId
        ? [
            {
              planetId: state.birthPlanetId,
              fromPlanetId: null,
              year: state.currentYear - state.age,
              age: 0,
              eraId: state.eraId,
              mode: 'birth' as const,
              controllerId: state.factionId,
            },
          ]
        : [];
  const nextTravelHistory = [
    ...existingTrail,
    {
      planetId: planet.id,
      fromPlanetId: state.currentPlanetId || null,
      year: state.currentYear,
      age: state.age,
      eraId: state.eraId,
      mode: bestShip ? ('ship' as const) : ('commercial' as const),
      controllerId,
    },
  ].slice(-160);

  const landedState: CharacterState = {
    ...state,
    currentPlanetId: planet.id,
    credits: state.credits - cost,
    stats: { ...state.stats, morale: clamp(state.stats.morale + 3, 0, 100) },
    worldStory: worldArrival.worldStory,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
    expansionState: prevExp
      ? {
          ...prevExp,
          visitedPlanetIds: Array.from(baseVisited),
          travelHistory: nextTravelHistory,
        }
      : {
          crew: [],
          strongholdSafeHouseActive: false,
          sabaccHandsWon: 0,
          sabaccHandsPlayed: 0,
          sabaccNetCredits: 0,
          activeRumors: [],
          forgedArsenal: [],
          duelStats: {
            duelsFought: 0,
            duelsWon: 0,
            duelsLost: 0,
            masteredFormIds: [],
            criticalClashes: 0,
          },
          bountyStats: {
            huntsCompleted: 0,
            capturedAliveCount: 0,
            eliminatedCount: 0,
            rivalHuntersDefeated: 0,
            totalBountyCredits: 0,
          },
          convoyHistory: [],
          proxyEspionage: {
            covertIntel: 20,
            plantedMoles: [],
            coupsExecuted: 0,
            bribedEnclaves: [],
          },
          dynastyVault: {
            dynastyName: state.dynastyName || state.name.trim().split(/\s+/).slice(-1)[0] || 'Skywalker',
            generationNumber: state.generation ?? 1,
            vaultedItemIds: [],
            vaultedFlagshipId: state.ownedStarshipIds?.[0] ?? null,
            ancestors: [],
          },
          visitedPlanetIds: Array.from(baseVisited),
          travelHistory: nextTravelHistory,
          factionsServed: state.factionId ? [state.factionId] : [],
          factionsBetrayed: [],
        },
  };
  const activeRouteId = state.frontier?.selectedRouteId ?? 'safe_core';
  const settled = settleArrivingSmugglingContracts(landedState, planet.id, activeRouteId, catalog);

  // Era-specific transit checkpoint / customs / purge patrol inspection
  const checkpoint = evaluateTravelEraCheckpoint(settled.state, planet.name, catalog, rng);
  let finalTravelState = settled.state;
  let checkpointNote = '';
  if (checkpoint.triggered && (checkpoint.fineCredits > 0 || checkpoint.heatDelta > 0))
    finalTravelState = clearInspection(settled.state);
  if (finalTravelState !== settled.state) {
    checkpointNote = ' Nera vouched for you. Customs waived the penalty.';
    finalTravelState = {...finalTravelState, chronicle:[{
      id:makeLogId('nera',state.currentYear,state.age,settled.state.chronicle.length+2),
      age:state.age, year:state.currentYear, type:'life' as const, title:'A call from the clinic',
      body:'Nera Venn vouched for your cargo at '+planet.name+'. Customs waived the penalty. Her favor is repaid.',
    }, ...settled.state.chronicle].slice(0,120)};
  } else if (checkpoint.triggered) {
    const checkpointLog: ChronicleEntry = {
      id: makeLogId('chk', state.currentYear, state.age, settled.state.chronicle.length + 2),
      year: state.currentYear,
      age: state.age,
      type: checkpoint.fineCredits > 0 || checkpoint.heatDelta > 0 ? 'warning' : 'life',
      title: checkpoint.headline,
      body: checkpoint.body,
    };
    finalTravelState = {
      ...settled.state,
      credits: Math.max(0, settled.state.credits - checkpoint.fineCredits),
      galactic_heat: clamp((settled.state.galactic_heat ?? 0) + checkpoint.heatDelta, 0, 100),
      stats: {
        ...settled.state.stats,
        morale: clamp(settled.state.stats.morale + checkpoint.moraleDelta, 0, 100),
      },
      chronicle: [checkpointLog, ...settled.state.chronicle].slice(0, 120),
    };
    checkpointNote = ` ${checkpoint.headline}.`;
  }

  const visited = visitClinic(finalTravelState);
  if (visited !== finalTravelState) checkpointNote += ' ' + visited.chronicle[0].title + ' · See your chronicle.';
  return {
    success: true,
    message:
      settled.deliveredCount > 0
        ? `Arrived on ${planet.name} (-${cost.toLocaleString()} cr). ${settled.summaryNote}${checkpointNote}`
        : `Arrived on ${planet.name} (-${cost.toLocaleString()} cr).${checkpointNote}`,
    state: visited,
  };
}

export function checkStarshipEligibility(
  state: CharacterState,
  ship: StarshipData,
  catalog: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if ((state.ownedStarshipIds ?? []).includes(ship.id)) reasons.push('Already in hangar');
  if (!ship.eras.includes(state.eraId)) reasons.push('Unavailable in current galactic era');
  if (state.age < AGE_GATES.STARSHIP_COMMAND) {
    reasons.push(`Requires Age ${AGE_GATES.STARSHIP_COMMAND}+ to register starships`);
  }
  if (ship.faction_restriction && state.factionId !== ship.faction_restriction) {
    const reqFac = getFactionById(catalog, ship.faction_restriction);
    reasons.push(`Restricted to ${reqFac?.shortName ?? ship.faction_restriction}`);
  }
  if (state.credits < ship.price) {
    reasons.push(`Need ${ship.price.toLocaleString()} credits`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function purchaseStarship(
  state: CharacterState,
  shipId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const ship = getStarshipById(catalog, shipId);
  if (!ship) return { state, success: false, message: 'Starship not found in shipyard registry.' };
  const check = checkStarshipEligibility(state, ship, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot purchase starship.' };
  }

  const entry: ChronicleEntry = {
    id: makeLogId('ship', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Commissioned ${ship.name}`,
    body: `Acquired a ${ship.class} (${ship.hyperdrive_rating !== null ? `Class ${ship.hyperdrive_rating} Hyperdrive` : 'Sublight/Repulsor'}, Combat ${ship.combat_rating}/100) for ${ship.price.toLocaleString()} credits.`,
  };

  return {
    success: true,
    message: `Added ${ship.name} to your personal hangar!`,
    state: {
      ...state,
      credits: state.credits - ship.price,
      ownedStarshipIds: [...(state.ownedStarshipIds ?? []), ship.id],
      stats: { ...state.stats, morale: clamp(state.stats.morale + 8, 0, 100) },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function checkForcePowerEligibility(
  state: CharacterState,
  power: ForcePowerData
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId || state.pendingEventId) reasons.push('Resolve active alert first');
  if (!state.forceSensitive) reasons.push('Requires Force Sensitivity');
  if ((state.learnedForcePowerIds ?? []).includes(power.id)) reasons.push('Already mastered');
  if (state.forceLevel < power.min_force_stat) {
    reasons.push(`Requires Force Attunement ${power.min_force_stat}+`);
  }
  if (isOutOfActions(state)) reasons.push('No annual actions remaining');
  return { eligible: reasons.length === 0, reasons };
}

export function trainForcePower(
  state: CharacterState,
  powerId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const power = getForcePowerById(catalog, powerId);
  if (!power) return { state, success: false, message: 'Force power not found.' };
  const check = checkForcePowerEligibility(state, power);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot train this power.' };
  }

  const apSpend = spendActionPoint(state, 'force:train_power', 1);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'Need 1 AP to train a Force power.' };
  }
  const baseState = apSpend.state;
  const repeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && apSpend.multiplier < 1
      ? ` · ${Math.round(apSpend.multiplier * 100)}% gain`
      : '';

  const currentPlanet = getCurrentPlanet(baseState, catalog);
  const senateLawFx = computeActiveSenateLawEffects(baseState, catalog);
  const baseRisk = currentPlanet?.force_nexus
    ? Math.max(2, Math.round(power.training_risk * 0.5))
    : power.training_risk;
  const effectiveRisk = clamp(baseRisk + senateLawFx.forceTrainingRiskDelta, 2, 75);
  const failed = rng() * 100 < effectiveRisk;

  if (failed) {
    const backlash = 6 + Math.floor(rng() * 10);
    const failVitals = applyScaledStatMods(
      baseState,
      {
        forceLevel: scaleRewardByMultiplier(2, apSpend.multiplier),
        health: -backlash,
        morale: -4,
      },
      power.alignment_shift,
      { minHealth: 5 }
    );
    const entry: ChronicleEntry = {
      id: makeLogId('fp_fail', baseState.currentYear, baseState.age, baseState.chronicle.length + 1),
      year: baseState.currentYear,
      age: baseState.age,
      type: 'warning',
      title: `Force Training Backlash — ${power.name}`,
      body: `The currents of the Force surged unpredictably during ${power.name} training (-${backlash} Health). You survived wiser and more attuned.${repeatNote}`,
    };
    return {
      success: false,
      message: `${power.name} training surged back (-${backlash} Health). Try again next cycle.${repeatNote}`,
      state: {
        ...baseState,
        forceLevel: failVitals.forceLevel,
        forceAlignment: failVitals.forceAlignment,
        stats: failVitals.stats,
        statProgress: failVitals.statProgress,
        chronicle: [entry, ...baseState.chronicle].slice(0, 120),
      },
    };
  }

  const okVitals = applyScaledStatMods(
    baseState,
    {
      forceLevel: scaleRewardByMultiplier(4, apSpend.multiplier),
      morale: scaleRewardByMultiplier(7, apSpend.multiplier),
    },
    power.alignment_shift
  );
  const entry: ChronicleEntry = {
    id: makeLogId('fp_ok', baseState.currentYear, baseState.age, baseState.chronicle.length + 1),
    year: baseState.currentYear,
    age: baseState.age,
    type: 'milestone',
    title: `Force Power Mastered: ${power.name}`,
    body: `Unlocked ${power.name} (Tier ${power.tier} ${power.alignment.toUpperCase()}). Passive bonus active: ${power.passive_bonus.summary}.${repeatNote}`,
  };

  const prevFp = ensureForcePathState(baseState);
  const purgeCtx = isForcePurgeOrHostileContext(baseState);
  const scrutinyDelta = purgeCtx.hostile
    ? prevFp.concealedSignature
      ? 5
      : 16
    : 0;
  const nextFp = {
    ...prevFp,
    inquisitorScrutiny: clamp(prevFp.inquisitorScrutiny + scrutinyDelta, 0, 100),
  };

  return {
    success: true,
    message: `Mastered ${power.name}! (${power.passive_bonus.summary})${repeatNote}`,
    state: {
      ...baseState,
      forceLevel: okVitals.forceLevel,
      forceAlignment: okVitals.forceAlignment,
      learnedForcePowerIds: [...(baseState.learnedForcePowerIds ?? []), power.id],
      forcePathState: nextFp,
      stats: okVitals.stats,
      statProgress: okVitals.statProgress,
      chronicle: [entry, ...baseState.chronicle].slice(0, 120),
    },
  };
}

export function selectWeightedEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): EventData | null {
  registerProceduralStateContent(state);
  const isMinor = state.age < ADULT_AGE;
  const altEvents = state.galacticState?.activeAlternateEra?.proceduralEvents ?? [];
  const highTierEvents = generateHighTierGovernanceEvents(state, catalog);
  const universalCreditRiskEvents =
    catalog.events.length >= 5 ? getUniversalCreditRiskEvents() : [];
  const combinedPool = [
    ...altEvents,
    ...highTierEvents,
    ...universalCreditRiskEvents,
    ...catalog.events,
  ];
  const eligible = combinedPool.filter((ev) => {
    if (ev.unique && state.triggeredUniqueEvents.includes(ev.id)) return false;
    const minAge = ev.min_age ?? ev.minAge ?? 0;
    const maxAge = ev.max_age ?? ev.maxAge ?? 200;
    if (state.age < minAge || state.age > maxAge) return false;
    const reqForce = ev.force_sensitive_only ?? ev.requiresForceSensitive ?? false;
    if (reqForce && !state.forceSensitive) return false;
    const eras = ev.eras ?? [];
    if (eras.length > 0 && !eras.includes(state.eraId)) return false;
    const reqFactions = ev.required_factions ?? ev.factions ?? [];
    if (reqFactions.length > 0 && !reqFactions.includes(state.factionId)) return false;
    const reqJobs = ev.required_jobs ?? ev.jobIds ?? [];
    if (reqJobs.length > 0 && (!state.currentJobId || !reqJobs.includes(state.currentJobId))) {
      return false;
    }
    // Age-appropriateness guard: infants/toddlers (0-4) only roll early-childhood events (maxAge <= 12),
    // and unemployed minors never roll adult career or underworld events.
    if (state.age <= 4 && maxAge > 12) {
      return false;
    }
    if (isMinor) {
      if (ev.category === 'career' && (reqJobs.length === 0 || !state.currentJobId)) {
        return false;
      }
      if (ev.category === 'underworld' && maxAge > ADULT_AGE) {
        return false;
      }
    }
    // Ensure at least one choice in the event is actually available to the character
    if (
      ev.choices.length > 0 &&
      !ev.choices.some((c) => checkEventChoiceAvailable(state, c, catalog).eligible)
    ) {
      return false;
    }
    return true;
  });

  if (eligible.length === 0) return null;

  const totalWeight = eligible.reduce((sum, ev) => sum + Math.max(1, ev.weight), 0);
  let roll = rng() * totalWeight;
  for (const ev of eligible) {
    roll -= Math.max(1, ev.weight);
    if (roll <= 0) return ev;
  }
  return eligible[eligible.length - 1];
}

export function checkEventChoiceAvailable(
  state: CharacterState,
  choice: EventChoice,
  catalog?: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];

  if (choice.requirements) {
    if (
      typeof choice.requirements.minAge === 'number' &&
      state.age < choice.requirements.minAge
    ) {
      reasons.push(`Requires Age ${choice.requirements.minAge}+`);
    }
    if (
      typeof choice.requirements.minCredits === 'number' &&
      state.credits < choice.requirements.minCredits
    ) {
      reasons.push(`Need ${choice.requirements.minCredits.toLocaleString()} cr`);
    }
    if (choice.requirements.requiresForceSensitive && !state.forceSensitive) {
      reasons.push('Force Sensitive only');
    }
    if (choice.requirements.minStats) {
      for (const [k, reqVal] of Object.entries(choice.requirements.minStats)) {
        if (typeof reqVal === 'number') {
          const cur =
            k === 'intellect' || k === 'combat' || k === 'charisma'
              ? evaluateStatCheck(state, { stat: k, threshold: reqVal }, catalog).current
              : (state.stats[k as keyof typeof state.stats] ?? 0);
          if (cur < reqVal) {
            reasons.push(`${k[0].toUpperCase() + k.slice(1)} ${reqVal}+`);
          }
        }
      }
    }
    if (typeof choice.requirements.minRankTier === 'number') {
      const rankTier = getCharacterRankTier(state, catalog);
      if (rankTier < choice.requirements.minRankTier) {
        reasons.push(`Requires Rank Tier ${choice.requirements.minRankTier}+ (Current: Tier ${rankTier})`);
      }
    }
    if (choice.requirements.requiresLoreCategory) {
      const loreSum = computeLoreMasterySummary(state, catalog);
      const count = loreSum.countsByCategory[choice.requirements.requiresLoreCategory] ?? 0;
      if (count < 1) {
        const catNice = choice.requirements.requiresLoreCategory.replace(/_/g, ' ');
        reasons.push(`Requires studying 1 ${catNice} Codex entry`);
      }
    }
    if (typeof choice.requirements.minLoreStudied === 'number') {
      const loreSum = computeLoreMasterySummary(state, catalog);
      if (loreSum.totalMasteryPoints < choice.requirements.minLoreStudied) {
        reasons.push(`Requires Lore Mastery ${choice.requirements.minLoreStudied}+ (Current: ${loreSum.totalMasteryPoints})`);
      }
    }
  }

  // Prevent minors from choosing adult romantic partner outcomes in special events
  const relRole = choice.effects?.addRelationship?.role?.toLowerCase();
  if (
    (relRole === 'partner' || relRole === 'spouse') &&
    state.age < MIN_MARRIAGE_AGE &&
    !reasons.some((r) => r.includes('Requires Age'))
  ) {
    reasons.push(`Requires Age ${MIN_MARRIAGE_AGE}+`);
  }

  return { eligible: reasons.length === 0, reasons };
}

/**
 * Step 4C Age-Up Order of Operations:
 * 1. Advance the galactic year by 1 (counting down for BBY toward 0, then up for ABY).
 * 2. Check `data/transitions.json` FIRST: if the new year matches a `trigger_year`,
 *    pause the turn (`pendingTransitionId`) so the UI displays the full-screen
 *    red/gold Galactic Alert modal before hydrating the new era's jobs & events.
 * 3. Otherwise apply annual life/prison/career/premature-death simulation and roll
 *    a 65% chance to trigger a weighted eligible event from `data/events_[era_id].json`.
 */
export function ageUpYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (
    !state.alive ||
    state.pendingEventId ||
    state.pendingTransitionId ||
    state.pendingCareerMilestoneId
  ) {
    return state;
  }

  let era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const nextAge = state.age + 1;
  const nextYear = state.currentYear + 1;

  // Step or expire any active temporary era-cycle event from a previous turn
  const tempCycleStep = stepActiveTempEraEventAtCycleStart(state, state.eraId);
  const baseCycleState = tempCycleStep.state as CharacterState;

  let nextEraId = baseCycleState.eraId;
  let nextFactionId = baseCycleState.factionId;
  let nextJobId = baseCycleState.currentJobId;
  let nextYearsInJob = baseCycleState.yearsInCurrentJob;
  let careerHistory = [...baseCycleState.careerHistory];
  const nextRep = { ...baseCycleState.factionRep };
  const chronicle = [...baseCycleState.chronicle];
  const triggeredMilestones = [...baseCycleState.triggeredMilestones];
  let nextPrison = baseCycleState.prison ? { ...baseCycleState.prison } : null;

  let health = baseCycleState.stats.health;
  let morale = baseCycleState.stats.morale;
  let intellect = baseCycleState.stats.intellect;
  let combat = baseCycleState.stats.combat;
  let charisma = baseCycleState.stats.charisma;
  let forceLevel = baseCycleState.forceLevel;
  let statProgress = { ...(baseCycleState.statProgress ?? {}) };
  let credits = baseCycleState.credits;
  let politicalCorruption = clamp(baseCycleState.politicalCorruption ?? 0, 0, 100);
  let politicalPromotionBoost = clamp(baseCycleState.politicalPromotionBoost ?? 0, 0, 60);
  let galacticHeat = clamp(baseCycleState.galactic_heat ?? 0, 0, 100);
  let criminalRecord = baseCycleState.criminalRecord;
  let activeTempEvent: ActiveTempEraEvent | null = baseCycleState.activeTempEvent ?? null;

  const applyYearScaled = (mods: StatModifiers, minHealth = 1) => {
    const res = applyScaledStatMods(
      {
        ...state,
        age: nextAge,
        stats: { health, morale, intellect, combat, charisma },
        forceLevel,
        statProgress,
      },
      mods,
      0,
      { minHealth }
    );
    health = res.stats.health;
    morale = res.stats.morale;
    intellect = res.stats.intellect;
    combat = res.stats.combat;
    charisma = res.stats.charisma;
    forceLevel = res.forceLevel;
    statProgress = res.statProgress;
    return res.applied;
  };

  const pushLog = (
    type: ChronicleEntry['type'],
    title: string,
    body: string
  ) => {
    chronicle.unshift({
      id: makeLogId(type, nextYear, nextAge, chronicle.length + 1),
      year: nextYear,
      age: nextAge,
      type,
      title,
      body,
    });
  };

  // Prison sentence progression if incarcerated
  if (nextPrison) {
    nextPrison.yearsRemaining -= 1;
    if (nextPrison.yearsRemaining <= 0) {
      pushLog(
        'milestone',
        `Released from ${nextPrison.facilityName}`,
        `Your sentence in ${nextPrison.facilityName} has concluded. You reclaim your belongings and step back into the galaxy.`
      );
      nextPrison = null;
      morale = clamp(morale + 14, 0, 100);
    } else {
      health = clamp(health - 3, 5, 100);
      morale = clamp(morale - 4, 0, 100);
      pushLog(
        'warning',
        `Incarcerated — ${nextPrison.facilityName}`,
        `Another year passes behind ray-shielded walls (${nextPrison.yearsRemaining} year${nextPrison.yearsRemaining === 1 ? '' : 's'} remaining).`
      );
    }
  }

  registerProceduralStateContent(state);
  era = getEffectiveEraData(state, catalog) ?? getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const isDivergentTimeline = state.galacticState?.timelineMode === 'divergent';

  // STEP 2 (PRIORITY): Check data/transitions.json FIRST (suspended once player has forged an alternate divergent timeline)
  const matchedTransition = isDivergentTimeline
    ? undefined
    : catalog.transitions.find(
        (tr) =>
          tr.trigger_year === nextYear &&
          !state.triggeredTransitions.includes(tr.id) &&
          (tr.from_era === state.eraId || tr.to_era !== state.eraId)
      );

  // Fallback cross-era check ONLY when no explicit transition JSON matched and timeline is canonical
  if (!matchedTransition && !isDivergentTimeline && nextYear > era.endYear && era.nextEraId) {
    const nextEra = getEraById(catalog, era.nextEraId);
    if (nextEra && nextYear >= nextEra.startYear) {
      const transitionMap = era.factionTransitions ?? {};
      era = nextEra;
      nextEraId = nextEra.id;

      const oldFaction = getFactionById(catalog, nextFactionId);
      if (!oldFaction || !nextEra.activeFactions.includes(nextFactionId)) {
        const mapped = transitionMap[nextFactionId];
        nextFactionId =
          mapped && nextEra.activeFactions.includes(mapped)
            ? mapped
            : nextEra.defaultFactionId;
      }

      const activeJob = getJobById(catalog, nextJobId);
      if (activeJob && !activeJob.era.includes(nextEra.id)) {
        careerHistory = closeCurrentCareerEntry(careerHistory, nextYear);
        nextJobId = null;
        nextYearsInJob = 0;
      }

      pushLog(
        'milestone',
        `New Galactic Era: ${nextEra.name}`,
        `History turns a new page. ${nextEra.summary}`
      );
    }
  }

  // Historical flavor milestones for years that are NOT a major interactive transition
  if (!matchedTransition) {
    for (const ms of era.galacticMilestones) {
      const key = `${era.id}:${ms.year}`;
      if (ms.year === nextYear && !triggeredMilestones.includes(key)) {
        triggeredMilestones.push(key);
        if (ms.moraleDelta) morale = clamp(morale + ms.moraleDelta, 0, 100);
        if (ms.factionRepShift) {
          for (const [fid, delta] of Object.entries(ms.factionRepShift)) {
            nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
          }
        }
        pushLog('milestone', ms.title, ms.description);
      }
    }
  }

  // Childhood maturation vs Adult economy
  const isNowAdult = nextAge >= ADULT_AGE;
  if (nextAge === ADULT_AGE) {
    pushLog(
      'life',
      'Coming of Age — Full Galactic Citizenship',
      `At age ${ADULT_AGE}, you step out on your own. Adult careers, underworld sidegigs, independent apartments, and annual living expenses now apply.`
    );
  }
  if (!isNowAdult) {
    applyYearScaled({ intellect: 1, combat: 1, charisma: 1 }, 1);
    const activeYouth = getYouthTrackById(state.youthTrackId);
    if (activeYouth) {
      applyYearScaled(activeYouth.annualStatBonus, 1);
      if (activeYouth.annualCreditsDelta !== 0) {
        credits += activeYouth.annualCreditsDelta;
      }
    }
    const youthProg = getAnnualYouthClubProgression(state, nextAge);
    applyYearScaled(youthProg.statDelta, 1);
    if (youthProg.creditsDelta !== 0) {
      credits += youthProg.creditsDelta;
    }
    if (youthProg.forceDelta > 0 && state.forceSensitive) {
      applyYearScaled({ forceLevel: youthProg.forceDelta }, 1);
    }
    if (youthProg.milestoneEntry) {
      pushLog('milestone', youthProg.milestoneEntry.title, youthProg.milestoneEntry.text);
    }
  }

  // Salary, planetary living costs, asset & starship upkeep + hauling income (suspended while incarcerated)
  const activeJob = nextPrison ? undefined : getJobById(catalog, nextJobId);
  const currentPlanet = getCurrentPlanet(state, catalog);
  const portfolioIncome = annualHoldings(state,catalog);
  let { assetUpkeep, assetMorale, bestShipCombat } = portfolioIncome;
  let assetIncome = portfolioIncome.assetIncome + portfolioIncome.starshipIncome + portfolioIncome.endgameIncome;
  const {senateLawFx, salary:salaryEarned, livingCost:baseLivingCost} =
    annualRates(state,catalog,activeJob?.salary,Boolean(nextPrison),nextEraId,era.costOfLivingBase);

  // Pet upkeep, aging & morale bonuses
  const nextPets: OwnedPetRecord[] = [];
  for (const pet of state.ownedPets ?? []) {
    const aged = pet.age + 1;
    if (aged > pet.maxLifespan) {
      pushLog(
        'life',
        `Farewell, ${pet.name}`,
        `Your loyal ${pet.species} companion ${pet.name} passed away peacefully at age ${pet.age}.`
      );
      morale = clamp(morale - 6, 0, 100);
    } else {
      assetUpkeep += pet.annualUpkeep;
      assetMorale += Math.ceil(pet.moraleBonus / 2);
      nextPets.push({
        ...pet,
        age: aged,
        happiness: clamp(pet.happiness - 4, 20, 100),
      });
    }
  }

  // Everyday Life: Housing tier (with roommate rent split), daily routine, spouse income, and diplomatic trade
  const activeHousing = getHousingTierById(state.housingTierId);
  const housingRent = getEffectiveAnnualHousingCost(state);
  if (isNowAdult && !nextPrison) {
    assetUpkeep += housingRent.effectiveCost;
    assetMorale += activeHousing.annualMoraleDelta;
    if (activeHousing.annualCharismaDelta > 0) {
      applyYearScaled({ charisma: activeHousing.annualCharismaDelta }, 1);
    }
    if (state.dailyLife) {
      const activeRoutine = getDailyRoutines(catalog).find(
        (r) => r.id === state.dailyLife?.routineId
      );
      if (activeRoutine) {
        const rd = activeRoutine.annualDeltas;
        if (rd.credits && rd.credits > 0) assetIncome += rd.credits;
        if (rd.credits && rd.credits < 0) assetUpkeep += Math.abs(rd.credits);
        if (rd.morale) assetMorale += rd.morale;
        if (rd.health || rd.intellect || rd.charisma) {
          applyYearScaled(
            {
              health: rd.health,
              intellect: rd.intellect,
              charisma: rd.charisma,
            },
            1
          );
        }
        if (rd.forceIfSensitive && state.forceSensitive) {
          applyYearScaled({ forceLevel: rd.forceIfSensitive }, 1);
        }
      }
    }
    const spouseIncome = getSpouseHouseholdIncome(state);
    if (spouseIncome > 0) {
      assetIncome += spouseIncome;
    }
    const dipTradeIncome = state.galacticState?.diplomaticTradeIncome ?? 0;
    if (dipTradeIncome > 0) {
      assetIncome += dipTradeIncome;
    }
  }

  // Active Injury tracking & severe health wound check
  let nextActiveInjury = state.activeInjury ?? null;
  if (nextActiveInjury && !nextPrison) {
    health = clamp(health - 2, 1, 100);
  } else if (!nextActiveInjury && !nextPrison && isNowAdult && health <= 28 && rng() < 0.25) {
    nextActiveInjury = createInjuryForCharacter({ ...state, currentYear: nextYear }, rng);
    pushLog(
      'warning',
      `Medical Alert: ${nextActiveInjury.name}`,
      `${nextActiveInjury.description} Visit the Med-Bay in the Life tab for Bacta Tank Therapy or a Cybernetic Prosthetic.`
    );
  }

  // Galactic Exchange annual price step & dividend payout (reactive to wars, sieges, pacts & decrees)
  const warEcon = getWarAndDiplomacyEconomyModifiers(state);
  const nextMarketPrices: Record<string, number> = { ...(state.marketPrices ?? {}) };
  const portfolio = state.portfolio ?? {};
  for (const sec of catalog.life.galacticMarket ?? []) {
    const prevPrice = nextMarketPrices[sec.id] ?? sec.basePrice;
    const sectorLower = (sec.sector ?? '').toLowerCase();
    const isDefenseStock = /defense|military|shipyard|weapons|arms|imperial|naval/.test(sectorLower);
    const isCommerceStock = /bank|trade|commerce|finance|transport|medical|media/.test(sectorLower);
    const targetBase = isDefenseStock
      ? Math.round(sec.basePrice * warEcon.defenseStockMultiplier)
      : isCommerceStock
        ? Math.round(sec.basePrice * warEcon.commerceStockMultiplier)
        : sec.basePrice;
    const drift = (rng() * 2 - 0.94) * sec.volatility;
    const meanRev = ((targetBase - prevPrice) / Math.max(1, targetBase)) * 0.18;
    const updatedPrice = Math.max(
      Math.round(sec.basePrice * 0.25),
      Math.round(prevPrice * (1 + drift + meanRev))
    );
    nextMarketPrices[sec.id] = updatedPrice;
    const holding = portfolio[sec.id];
    if (holding && holding.shares > 0 && !nextPrison) {
      assetIncome += Math.round(holding.shares * updatedPrice * sec.dividendYield);
    }
  }

  // Active Education progression & graduation
  let nextActiveEducation: ActiveEducationState | null = state.activeEducation ?? null;
  let nextCompletedEducationIds = [...(state.completedEducationIds ?? [])];
  if (nextActiveEducation && !nextPrison) {
    const remaining = nextActiveEducation.yearsRemaining - 1;
    if (remaining <= 0) {
      const prog = (catalog.life.educationPrograms ?? []).find(
        (p) => p.id === nextActiveEducation?.programId
      );
      if (prog && !nextCompletedEducationIds.includes(prog.id)) {
        nextCompletedEducationIds.push(prog.id);
        applyYearScaled(
          {
            ...prog.statBonus,
            morale: prog.statBonus.morale ?? 8,
          },
          1
        );
        pushLog(
          'milestone',
          `Graduated: ${prog.name}`,
          `You completed ${prog.name}! Career salary permanently boosted by +${prog.salaryBonusPct}%.`
        );
      }
      nextActiveEducation = null;
    } else {
      nextActiveEducation = { ...nextActiveEducation, yearsRemaining: remaining };
    }
  }
  const procStep = stepProceduralGalacticYear(state, catalog, nextYear, nextAge, rng);
  for (const disp of procStep.dispatchEntries) {
    chronicle.unshift(disp);
  }
  const crewBonus = getCrewPassiveBonuses(state);
  const strongholdEco = nextPrison
    ? { income: 0, upkeep: 0, healthRegen: 0, moraleRegen: 0, heatReduction: 0 }
    : getStrongholdAnnualEconomy(state);
  const venueDroidEco = nextPrison
    ? { venueIncome: 0, droidIncome: 0, creatureUpkeep: 0, venueHeatDelta: 0 }
    : getAnnualVenueAndDroidEconomy(state, catalog);
  const systems27Eco = nextPrison
    ? { sponsorshipIncome: 0, hyperlaneRoyalties: 0, fleetUpkeep: 0, fleetPatrolIncome: 0 }
    : getAnnualSystems2To7Economy(state);
  assetUpkeep +=
    strongholdEco.upkeep +
    venueDroidEco.creatureUpkeep +
    systems27Eco.fleetUpkeep +
    (nextPrison ? 0 : procStep.decreeUpkeep);
  assetIncome +=
    strongholdEco.income +
    venueDroidEco.venueIncome +
    venueDroidEco.droidIncome +
    systems27Eco.sponsorshipIncome +
    systems27Eco.hyperlaneRoyalties +
    systems27Eco.fleetPatrolIncome;
  if (venueDroidEco.venueHeatDelta > 0) {
    galacticHeat = clamp(galacticHeat + venueDroidEco.venueHeatDelta, 0, 100);
  }
  if (!nextPrison && procStep.annualHeatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + procStep.annualHeatDelta, 0, 100);
  }
  if (!nextPrison && procStep.annualCorruptionDelta !== 0) {
    politicalCorruption = clamp(politicalCorruption + procStep.annualCorruptionDelta, 0, 100);
  }
  if (!nextPrison && senateLawFx.annualHeatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + senateLawFx.annualHeatDelta, 0, 100);
  }
  const pensionEarned = nextPrison ? 0 : getAnnualPensionTotal(state);
  const senateStipend = nextPrison
    ? 0
    : (state.senateChamberState?.annualSenateStipendBonus ?? 0) +
      senateLawFx.annualStipendDelta +
      getAnnualTreatyDividendTotal(state) +
      getAnnualOfficeStipend(state);
  const milestoneStipend =
    (nextPrison ? 0 : getMilestoneAnnualStipendTotal(state)) +
    (nextPrison ? 0 : procStep.decreeRevenue) +
    senateStipend;
  const { taxAndInterest, net:netCredits } = settleYear(
    state, credits, Boolean(nextPrison), salaryEarned, senateLawFx.taxCostPct,
    pensionEarned + milestoneStipend, assetIncome + crewBonus.annualCargoIncome,
    baseLivingCost, assetUpkeep + crewBonus.annualUpkeep
  );
  credits += netCredits;

  const debtTick = processAnnualDebtAndCollectors(
    { ...state, credits, chronicle },
    nextYear,
    nextAge,
    Boolean(nextPrison),
    taxAndInterest,
    rng
  );
  if (debtTick.creditsDelta !== 0) {
    credits += debtTick.creditsDelta;
  }
  if (debtTick.healthDelta !== 0) {
    health = clamp(health + debtTick.healthDelta, 1, 100);
  }
  if (debtTick.moraleDelta !== 0) {
    morale = clamp(morale + debtTick.moraleDelta, 0, 100);
  }
  if (debtTick.heatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + debtTick.heatDelta, 0, 100);
  }
  for (const dlog of debtTick.logs) {
    chronicle.unshift(dlog);
  }

  if (credits < 0) {
    morale = clamp(morale - 6, 0, 100);
  } else if (!nextPrison) {
    const retirementMorale = state.retirement ? 2 : 0;
    morale = clamp(morale + Math.min(4, Math.floor(assetMorale / 2)) + retirementMorale, 0, 100);
  }

  // Passive Force power + Career Milestone unique gear + Ship Crew + Stronghold + natural annual rest regeneration
  if (!nextPrison) {
    const naturalRestRegen =
      health >= 30 && !nextActiveInjury && nextAge < state.lifespanMin - 15 ? 4 : 0;
    const fpHealthRegen =
      naturalRestRegen +
      (state.forceSensitive ? getForcePowerPassiveBonusTotal(state, catalog, 'health_regen') : 0) +
      getMilestonePassiveBonusTotal(state, 'health_regen') +
      crewBonus.healthRegen +
      strongholdEco.healthRegen;
    const fpMoraleRegen =
      (state.forceSensitive ? getForcePowerPassiveBonusTotal(state, catalog, 'morale_regen') : 0) +
      getMilestonePassiveBonusTotal(state, 'morale_regen') +
      strongholdEco.moraleRegen;
    if (fpHealthRegen > 0) health = clamp(health + fpHealthRegen, 1, 100);
    if (fpMoraleRegen + senateLawFx.moraleAnnualDelta !== 0) {
      morale = clamp(morale + fpMoraleRegen + senateLawFx.moraleAnnualDelta, 0, 100);
    }
    const totalHeatMitigation = crewBonus.annualHeatMitigation + strongholdEco.heatReduction;
    if (totalHeatMitigation > 0 && galacticHeat > 0) {
      galacticHeat = Math.max(0, galacticHeat - totalHeatMitigation);
    }
    if (state.forceSensitive && (state.learnedForcePowerIds ?? []).includes('fp_battle_meditation')) {
      nextRep[nextFactionId] = clamp((nextRep[nextFactionId] ?? 0) + 5, -100, 100);
    }
  }

  let alive = true;
  let causeOfDeath: string | null = null;

  // Job annual growth & occupational hazard checks (mitigated by Force combat survival & starship rating)
  if (activeJob) {
    nextYearsInJob += 1;
    if (careerHistory.length > 0) {
      const last = careerHistory[careerHistory.length - 1];
      if (last && last.jobId === activeJob.id && last.endYear === null) {
        careerHistory[careerHistory.length - 1] = {
          ...last,
          yearsServed: last.yearsServed + 1,
        };
      }
    }

    applyYearScaled(
      {
        intellect: activeJob.annualStatGrowth.intellect ?? 0,
        combat: activeJob.annualStatGrowth.combat ?? 0,
        charisma: activeJob.annualStatGrowth.charisma ?? 0,
        forceLevel:
          state.forceSensitive && activeJob.annualStatGrowth.forceLevel
            ? activeJob.annualStatGrowth.forceLevel + (currentPlanet?.force_nexus ? 2 : 0)
            : 0,
      },
      1
    );
    if (activeJob.annualStatGrowth.factionRep) {
      nextRep[activeJob.faction] = clamp(
        (nextRep[activeJob.faction] ?? 0) + activeJob.annualStatGrowth.factionRep,
        -100,
        100
      );
    }

    if (!matchedTransition) {
      // Political corruption & ethics scandal audit when holding political office
      if (isPoliticalJob(activeJob) && politicalCorruption > 0) {
        const scandalProb = (politicalCorruption / 100) * 0.45;
        if (rng() < scandalProb) {
          politicalPromotionBoost = 0;
          criminalRecord += 1;
          if (politicalCorruption >= 60) {
            nextRep[activeJob.faction] = clamp((nextRep[activeJob.faction] ?? 0) - 30, -100, 100);
            morale = clamp(morale - 18, 0, 100);
            careerHistory = closeCurrentCareerEntry(careerHistory, nextYear);
            nextJobId = null;
            nextYearsInJob = 0;
            const facility = catalog.prisonsByEra[nextEraId] ?? {
              facilityName: 'Sector Maximum Security Detention',
              rulingFactionId: activeJob.faction,
              securityLevel: 75,
              flavorText: 'Ray-shielded detention cells deep in the sector core.',
            };
            nextPrison = {
              facilityName: facility.facilityName,
              rulingFactionId: facility.rulingFactionId,
              yearsRemaining: 2,
              totalSentence: 2,
              securityLevel: facility.securityLevel,
              crimeReason: 'Galactic Corruption & Corporate Bribery Indictment',
              escapeAttempts: 0,
            };
            politicalCorruption = Math.max(0, Math.round(politicalCorruption * 0.5));
            pushLog(
              'warning',
              `Corruption Indictment — Expelled & Jailed`,
              `Ethics investigators exposed your off-ledger corporate bribes across the HoloNet! You were expelled from ${activeJob.title} and sentenced to 2 years in ${facility.facilityName}.`
            );
          } else {
            const fine = Math.min(Math.max(0, credits), 4500);
            credits -= fine;
            nextRep[activeJob.faction] = clamp((nextRep[activeJob.faction] ?? 0) - 20, -100, 100);
            morale = clamp(morale - 12, 0, 100);
            politicalCorruption = Math.max(0, politicalCorruption - 15);
            pushLog(
              'warning',
              `HoloNet Ethics Scandal — Formal Censure`,
              `Auditors flagged suspicious corporate donations tied to your office. Paid ${fine.toLocaleString()} credits in ethics fines and lost 20 faction standing.`
            );
          }
        } else {
          politicalCorruption = Math.max(0, politicalCorruption - 3);
        }
      } else if (politicalCorruption > 0) {
        politicalCorruption = Math.max(0, politicalCorruption - 4);
      }

      const personalStatMitigation =
        combat * 0.0035 +
        intellect * 0.0015 +
        (state.forceSensitive ? forceLevel * 0.0025 : 0);
      const survivalBonus =
        personalStatMitigation +
        (getForcePowerPassiveBonusTotal(state, catalog, 'combat_survival') +
          getMilestonePassiveBonusTotal(state, 'combat_survival')) /
          100 +
        bestShipCombat * 0.001;
      const eventRiskShift = getActiveEventRiskLevelDelta(baseCycleState);
      const eventRiskMultiplier = clamp(1 + eventRiskShift * 0.25, 0.55, 1.75);
      const fatalityChance = Math.max(
        0.0008,
        activeJob.riskLevel.annualFatalityChance *
          0.28 *
          eventRiskMultiplier *
          (1 - Math.min(0.82, survivalBonus))
      );
      const injuryChance = Math.max(
        0.008,
        activeJob.riskLevel.annualInjuryChance *
          0.65 *
          eventRiskMultiplier *
          (1 - Math.min(0.65, survivalBonus))
      );

      if (rng() < fatalityChance) {
        if (health >= 38) {
          // Second-chance survival: healthy characters survive a lethal career roll with a severe wound instead of instant death
          const severeWound = 18 + Math.floor(rng() * 10);
          health = Math.max(18, health - severeWound);
          pushLog(
            'warning',
            `Narrow Escape in the Line of Duty — ${activeJob.title}`,
            `You survived a near-fatal ambush on assignment (-${severeWound} Health). Emergency med-evac stabilized your vitals.`
          );
        } else {
          alive = false;
          health = 0;
          causeOfDeath = `Killed in the line of duty serving as ${activeJob.title} (${formatGalacticYear(nextYear)}).`;
          pushLog('death', `Fallen in Service`, causeOfDeath);
        }
      } else if (rng() < injuryChance) {
        const wound = 5 + Math.floor(rng() * 8);
        health = clamp(health - wound, 1, 100);
        pushLog(
          'warning',
          `Duty Injury — ${activeJob.title}`,
          `Sustained combat or operational wounds on assignment (-${wound} Health). Consider a bacta tank recovery session.`
        );
      }
    }
  }

  // Lore-accurate premature death & natural aging checks (skipped during fixed era crisis pause)
  if (alive && !matchedTransition) {
    const wartimeEras = ['mandalorian_wars', 'clone_wars', 'age_of_rebellion', 'rise_of_first_order'];
    const isWartime = wartimeEras.includes(nextEraId);
    const prematureRisk =
      health < 30
        ? 0.035
        : isWartime
          ? 0.0012
          : 0.0005;

    if (rng() < prematureRisk) {
      alive = false;
      health = 0;
      const prematureCauses =
        nextAge < 16
          ? [
              `Succumbed to an Outer Rim Krytos-strain fever on ${state.homeworld} at age ${nextAge}.`,
              `Caught in stray orbital skirmish debris during a turbulent year on ${state.homeworld}.`,
            ]
          : isWartime
            ? [
                `Perished in an unexpected starport orbital bombardment during wartime (${formatGalacticYear(nextYear)}).`,
                `Lost when a commercial shuttle's hyperdrive ruptured mid-jump along the Rim (${formatGalacticYear(nextYear)}).`,
              ]
            : [
                `Killed in a high-speed swoop canyon collision on ${state.homeworld} (${formatGalacticYear(nextYear)}).`,
                `Succumbed suddenly to untreated Blue Shadow toxin exposure in the lower levels (${formatGalacticYear(nextYear)}).`,
              ];
      causeOfDeath = prematureCauses[Math.floor(rng() * prematureCauses.length)] ?? prematureCauses[0];
      pushLog('death', 'Untimely Passing', causeOfDeath);
    }
  }

  if (alive && !state.sandboxRules?.noAgeLimit && nextAge >= state.lifespanMin - 15) {
    const ageDecay = nextAge >= state.lifespanMin ? 6 : 2;
    health = clamp(health - ageDecay, 0, 100);
    if (health <= 0 || nextAge >= state.lifespanMax) {
      alive = false;
      causeOfDeath = `Passed peacefully at age ${nextAge} in ${formatGalacticYear(nextYear)}, leaving behind a lasting galactic legacy.`;
      pushLog('death', 'Into the Force', causeOfDeath);
    } else if (nextAge >= state.lifespanMin) {
      const span = Math.max(1, state.lifespanMax - state.lifespanMin);
      const naturalChance = ((nextAge - state.lifespanMin) / span) * 0.38;
      if (rng() < naturalChance) {
        alive = false;
        health = 0;
        causeOfDeath = `Passed peacefully of old age at ${nextAge} in ${formatGalacticYear(nextYear)}.`;
        pushLog('death', 'Into the Force', causeOfDeath);
      }
    }
  }

  // Galactic Heat annual patrol / bounty-hunter crackdown or natural cooldown
  if (alive && !matchedTransition && !nextPrison && galacticHeat > 0) {
    if (galacticHeat >= 70) {
      const crackdownProb = ((galacticHeat - 55) / 100) * 0.65;
      if (rng() < crackdownProb) {
        if (galacticHeat >= 85) {
          const facility = catalog.prisonsByEra[nextEraId] ?? {
            facilityName: 'Sector Maximum Security Detention',
            rulingFactionId: nextFactionId,
            securityLevel: 75,
            flavorText: 'Ray-shielded detention cells deep in the sector core.',
          };
          nextPrison = {
            facilityName: facility.facilityName,
            rulingFactionId: facility.rulingFactionId,
            yearsRemaining: 2,
            totalSentence: 2,
            securityLevel: facility.securityLevel,
            crimeReason: 'Galactic Bounty Warrant & High Sector Heat',
            escapeAttempts: 0,
          };
          careerHistory = closeCurrentCareerEntry(careerHistory, nextYear);
          nextJobId = null;
          nextYearsInJob = 0;
          galacticHeat = Math.max(0, galacticHeat - 40);
          criminalRecord += 1;
          morale = clamp(morale - 15, 0, 100);
          pushLog(
            'warning',
            `Sector Warrant Executed — Detained`,
            `Your Galactic Heat reached critical levels. Sector patrol & bounty trackers cornered you at the starport and committed you to ${facility.facilityName} for 2 years.`
          );
        } else {
          const fine = Math.min(Math.max(0, credits), 2500);
          credits -= fine;
          galacticHeat = Math.max(0, galacticHeat - 22);
          morale = clamp(morale - 8, 0, 100);
          pushLog(
            'warning',
            `Bounty Hunter Shakedown — Paid Off`,
            `With Galactic Heat flaring across the sector, you paid ${fine.toLocaleString()} credits in emergency port bribes to slip past customs checkpoints.`
          );
        }
      } else {
        galacticHeat = Math.max(0, galacticHeat - 5);
      }
    } else {
      galacticHeat = Math.max(0, galacticHeat - 5);
    }
  }

  // Age up living children, parents, and any relationship tracking an explicit age
  const agedRelationships: RelationshipRecord[] = state.relationships.map((rel) => {
    if (rel.alive === false) {
      return rel;
    }
    if (typeof rel.age === 'number') {
      const nextRelAge = rel.age + 1;
      const isParentOrGuardian = rel.role === 'Parent' || rel.role === 'Guardian';
      if (isParentOrGuardian && alive) {
        const parentSpeciesSpan =
          era.speciesPool.find((s) => s.id === (rel.speciesId ?? state.speciesId))?.lifespanMax ??
          state.lifespanMax ??
          88;
        const pastElderlyThreshold = nextRelAge >= Math.max(76, parentSpeciesSpan - 4);
        const oldAgePassChance =
          nextRelAge >= parentSpeciesSpan + 8 ? 1 : pastElderlyThreshold ? 0.24 : 0;
        if (oldAgePassChance > 0 && rng() < oldAgePassChance) {
          const keepsakeCredits =
            rel.affinity >= 55
              ? rel.careerTier === 'elite'
                ? 1400
                : rel.careerTier === 'established'
                  ? 750
                  : 350
              : 0;
          if (keepsakeCredits > 0) {
            credits += keepsakeCredits;
          }
          chronicle.unshift({
            id: makeLogId('parent_pass', nextYear, nextAge, chronicle.length + 1),
            year: nextYear,
            age: nextAge,
            type: 'life',
            title: `${rel.relationTitle ?? rel.role} ${rel.name} Passed Away`,
            body: `${rel.name}${
              rel.occupation ? ` (${rel.occupation})` : ''
            } passed peacefully of old age at Age ${nextRelAge} in ${formatGalacticYear(
              nextYear
            )}.${
              keepsakeCredits > 0
                ? ` You inherited a family keepsake worth ${keepsakeCredits.toLocaleString()} credits.`
                : ''
            }`,
          });
          return {
            ...rel,
            age: nextRelAge,
            alive: false,
            deceasedYear: nextYear,
            causeOfDeath: 'Passed peacefully of old age',
          };
        }
      }
      return { ...rel, age: nextRelAge };
    }
    if (isChildRelationship(rel)) {
      return { ...rel, isChild: true, age: 1 };
    }
    return rel;
  });

  // Persistent Rivals & Bounty Contracts pressure + spontaneous spawn
  let nextRivals = [...(state.rivals ?? [])];
  if (alive && !matchedTransition && !nextPrison && nextAge >= ADULT_AGE) {
    const pressure = resolveAnnualRivalPressure(
      nextRivals,
      { ...state, currentYear: nextYear, age: nextAge, credits, prison: nextPrison },
      rng
    );
    nextRivals = pressure.rivals;
    if (pressure.healthDelta !== 0) health = clamp(health + pressure.healthDelta, 1, 100);
    if (pressure.moraleDelta !== 0) morale = clamp(morale + pressure.moraleDelta, 0, 100);
    if (pressure.creditsDelta !== 0) credits = Math.max(0, credits + pressure.creditsDelta);
    if (pressure.repDelta !== 0) {
      nextRep[nextFactionId] = clamp((nextRep[nextFactionId] ?? 0) + pressure.repDelta, -100, 100);
    }
    for (const rlog of pressure.logEntries) {
      chronicle.unshift(rlog);
    }
    const spawnRes = maybeSpawnAnnualRival(
      {
        ...state,
        currentYear: nextYear,
        age: nextAge,
        alive,
        prison: nextPrison,
        galactic_heat: galacticHeat,
        politicalCorruption,
        rivals: nextRivals,
      },
      catalog,
      rng
    );
    if (spawnRes.newRival) {
      nextRivals = [spawnRes.newRival, ...nextRivals];
    }
    if (spawnRes.logEntry) {
      chronicle.unshift(spawnRes.logEntry);
    }
  }

  const nextMentorship = !nextPrison && alive ? stepAnnualMentorship(state) : ensureMentorshipState(state);

  let nextActiveSieges = state.activeSieges ?? [];
  let finalGalacticState = procStep.galacticState;
  if (alive && !matchedTransition && !nextPrison && nextAge >= ADULT_AGE) {
    const siegeStep = stepAnnualSectorSieges(
      { ...state, eraId: nextEraId, currentYear: nextYear, galacticState: finalGalacticState },
      catalog,
      nextYear,
      nextAge,
      rng
    );
    nextActiveSieges = siegeStep.activeSieges;
    finalGalacticState = {
      ...finalGalacticState,
      planetControlOverrides: siegeStep.planetControlOverrides,
    };
    for (const slog of siegeStep.logEntries) {
      chronicle.unshift(slog);
    }
  }

  if (alive && !matchedTransition && !nextPrison) {
    const crisisStep = stepAnnualGalacticCrises(
      {
        ...state,
        eraId: nextEraId,
        currentYear: nextYear,
        factionId: nextFactionId,
        galacticState: finalGalacticState,
      },
      catalog,
      nextYear,
      nextAge,
      rng
    );
    finalGalacticState = crisisStep.galacticState;
    for (const clog of crisisStep.logEntries) {
      chronicle.unshift(clog);
    }
  }

  // Annual live era conditions (war drafts, Jedi Purge surveillance) & due personal decision ripples
  const eraPressureTick = alive
    ? evaluateAnnualEraPressure(
        { ...state, eraId: nextEraId, credits, galactic_heat: galacticHeat, prison: nextPrison, chronicle },
        nextYear,
        nextAge,
        catalog,
        rng
      )
    : { creditsDelta: 0, moraleDelta: 0, heatDelta: 0, repDelta: {}, logs: [] };
  if (eraPressureTick.creditsDelta !== 0) credits += eraPressureTick.creditsDelta;
  if (eraPressureTick.moraleDelta !== 0) morale = clamp(morale + eraPressureTick.moraleDelta, 0, 100);
  if (eraPressureTick.heatDelta !== 0) galacticHeat = clamp(galacticHeat + eraPressureTick.heatDelta, 0, 100);
  for (const plog of eraPressureTick.logs) chronicle.unshift(plog);

  const rippleTick = alive
    ? resolveDueDecisionRipples({ ...state, chronicle }, nextYear, nextAge)
    : {
        nextRipples: sanitizeDecisionRipples(state.decisionRipples),
        creditsDelta: 0,
        moraleDelta: 0,
        healthDelta: 0,
        heatDelta: 0,
        statBonuses: { intellect: 0, combat: 0, charisma: 0 },
        repDeltas: {},
        logs: [],
      };
  if (rippleTick.creditsDelta !== 0) credits += rippleTick.creditsDelta;
  if (rippleTick.moraleDelta !== 0) morale = clamp(morale + rippleTick.moraleDelta, 0, 100);
  if (rippleTick.healthDelta !== 0) health = clamp(health + rippleTick.healthDelta, 1, 100);
  if (rippleTick.heatDelta !== 0) galacticHeat = clamp(galacticHeat + rippleTick.heatDelta, 0, 100);
  if (rippleTick.statBonuses.intellect) intellect = clamp(intellect + rippleTick.statBonuses.intellect, 0, 100);
  if (rippleTick.statBonuses.combat) combat = clamp(combat + rippleTick.statBonuses.combat, 0, 100);
  if (rippleTick.statBonuses.charisma) charisma = clamp(charisma + rippleTick.statBonuses.charisma, 0, 100);
  for (const [rfid, rdelta] of Object.entries(rippleTick.repDeltas)) {
    nextRep[rfid] = clamp((nextRep[rfid] ?? 0) + rdelta, -100, 100);
  }
  for (const rlog of rippleTick.logs) chronicle.unshift(rlog);

  let nextState: CharacterState = {
    ...state,
    eraId: nextEraId,
    currentYear: nextYear,
    age: nextAge,
    activeTempEvent,
    alive,
    causeOfDeath,
    factionId: nextFactionId,
    factionRep: nextRep,
    stats: { health, morale, intellect, combat, charisma },
    statProgress,
    credits,
    peakCredits: Math.max(state.peakCredits, credits),
    forceLevel,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory,
    relationships: agedRelationships,
    actionsRemaining: calculateYearlyApCapacity(
      {
        age: nextAge,
        highestRankTier: state.highestRankTier,
        currentJobId: nextJobId,
      },
      catalog
    ),
    maxActionsPerYear: calculateYearlyApCapacity(
      {
        age: nextAge,
        highestRankTier: state.highestRankTier,
        currentJobId: nextJobId,
      },
      catalog
    ),
    annualApLedger: createEmptyAnnualApLedger(),
    triggeredMilestones,
    pendingTransitionId: matchedTransition && alive ? matchedTransition.id : null,
    pendingEventId: null,
    pendingProceduralEvent: null,
    prison: nextPrison,
    criminalRecord,
    politicalCorruption,
    politicalPromotionBoost,
    galactic_heat: galacticHeat,
    activities_this_year: {},
    annualStatGains: {},
    ownedPets: nextPets,
    marketPrices: nextMarketPrices,
    activeEducation: nextActiveEducation,
    completedEducationIds: nextCompletedEducationIds,
    galacticState: finalGalacticState,
    rivals: nextRivals,
    mentorship: nextMentorship,
    activeSieges: nextActiveSieges,
    activeInjury: nextActiveInjury,
    youthTrackId: isNowAdult ? null : (state.youthTrackId ?? null),
    spouseCareer: getSpouseCareerInfo({ ...state, relationships: agedRelationships }),
    mythicActionsUsedThisYear: [],
    sovereigntyActionsUsedThisYear: [],
    militaryCombat: state.militaryCombat
      ? {
          ...ensureMilitaryCombatState(state.militaryCombat),
          deploymentsUsedThisYear: 0,
        }
      : undefined,
    customDroids: (state.customDroids ?? []).map((d) => ({
      ...d,
      memoryYearsIntact: d.memoryYearsIntact + 1,
    })),
    debtState: debtTick.debtState,
    decisionRipples: rippleTick.nextRipples,
    chronicle: chronicle.slice(0, 120),
  };

  if (alive && !nextPrison) {
    nextState = tickForcePathYear(nextState, catalog, rng);
    if (nextState.forceSensitive && senateLawFx.inquisitorScrutinyDelta !== 0) {
      const fp = ensureForcePathState(nextState);
      nextState = {
        ...nextState,
        forcePathState: {
          ...fp,
          inquisitorScrutiny: clamp(
            fp.inquisitorScrutiny + senateLawFx.inquisitorScrutinyDelta,
            0,
            100
          ),
        },
      };
    }
    nextState = tickCommandHierarchyYear(nextState, catalog);
  }
  let districtAndInsurance=0;
  if (alive) {
    const senateLawTick = tickActiveSenateLawsOnAgeUp(nextState, nextYear, nextAge);
    if (senateLawTick.expiredChronicleEntries.length > 0) {
      nextState = {
        ...nextState,
        senateChamberState: senateLawTick.senateChamberState,
        chronicle: [
          ...senateLawTick.expiredChronicleEntries,
          ...nextState.chronicle,
        ].slice(0, 120),
      };
    }
    nextState = tickSystems2To7Year(nextState, catalog, rng);
    nextState = tickFrontierYear(nextState, netCredits, catalog);
    nextState = advanceUnderworldRoutesOnAgeUp(nextState, catalog, rng);
    nextState = advanceCanonDivergencesOnAgeUp(nextState);
    nextState = advanceReactiveDivergenceOnAgeUp(nextState, catalog);
    const summitTick = tickDiplomaticSummitsOnAgeUp(nextState, nextYear, nextAge);
    if (summitTick.diplomaticSummitState) {
      nextState = {
        ...nextState,
        diplomaticSummitState: summitTick.diplomaticSummitState,
        chronicle:
          summitTick.expiredChronicleEntries.length > 0
            ? [...summitTick.expiredChronicleEntries, ...nextState.chronicle].slice(0, 120)
            : nextState.chronicle,
      };
    }
    nextState = advanceLegacyInstitutionOnAgeUp(nextState);
    districtAndInsurance=districtBill(nextState);
    nextState = advanceEverydayExpandedOnAgeUp(nextState, rng);
    nextState = advanceLivingCompanionsOnAgeUp(nextState);
    nextState = tickLivingGalaxyOverhaulYear(nextState, catalog, rng);
    nextState = tickAnnualRealEstate(nextState, rng);
    nextState = tickAnnualShipOperations(nextState);
    nextState = tickAnnualRacketsAndCantina(nextState, rng);
    nextState = tickAnnualWorldStory(nextState, catalog).state;
    const premium=getAnnualInsurancePremiumTotal(nextState);
    if(nextState.credits>=premium) districtAndInsurance+=premium;
    nextState = tickAnnualDeepLife(nextState, rng);
    if (nextAge <= 16) {
      nextState = applyAnnualYouthFocusGrowth(nextState, nextAge);
    }
    if (nextAge === ADULT_AGE && state.age < ADULT_AGE) {
      const grad = graduateYouthToAdulthood(nextState, nextAge);
      nextState = grad.state;
      if (grad.milestoneEntry) {
        nextState = {
          ...nextState,
          chronicle: [
            {
              id: makeLogId('youth_grad', nextYear, nextAge, nextState.chronicle.length + 1),
              year: nextYear,
              age: nextAge,
              type: 'milestone' as const,
              title: grad.milestoneEntry.title,
              body: grad.milestoneEntry.text,
            },
            ...nextState.chronicle,
          ].slice(0, 120),
        };
      }
    }
    nextState = tickElectionsOnAgeUp(nextState, catalog, rng);
  }
  if (!nextState.alive) {
    nextState = tryConsumeBloodOathShield(nextState);
  }

  nextState.holoNetNews = stepTurnHoloNetNews(state, nextState, catalog, rng);

  // Evaluate newly earned BitLife-style Life Ribbons
  const ribbonCheck = evaluateLifeRibbons(nextState, catalog);
  nextState.unlockedRibbonIds = ribbonCheck.unlockedRibbonIds;
  if (ribbonCheck.newlyUnlocked.length > 0) {
    nextState.chronicle = [
      ...ribbonCheck.newlyUnlocked.map((r, i) => ({
        id: makeLogId(`rib_${i}`, nextYear, nextAge, nextState.chronicle.length + 1 + i),
        year: nextYear,
        age: nextAge,
        type: 'milestone' as const,
        title: `Life Ribbon Earned: ${r.name}`,
        body: r.description,
      })),
      ...nextState.chronicle,
    ].slice(0, 120);
  }

  // Randomly select an era- and faction-matched event from events.json at the end of every age-up cycle
  // to affect credits, promotion eligibility, risk level, stats, and current job salary.
  const beforeDispatch=nextState.credits;
  if (alive) {
    nextState = handleAgeUpEraEvent(nextState, {
      rng,
      eraId: nextEraId,
      factionId: nextState.factionId,
      events: AGE_UP_ERA_EVENTS as unknown as EraCycleTempEventDef[],
    }) as CharacterState;
  }

  const dispatchCredits=nextState.credits-beforeDispatch;
  // Yearly Galactic Expansion maintenance: cool down safe-house cover, prune consumed rumors, track visited planet
  if (alive && nextState.expansionState) {
    const exp = nextState.expansionState;
    const nextVisited =
      nextState.currentPlanetId && !exp.visitedPlanetIds.includes(nextState.currentPlanetId)
        ? [...exp.visitedPlanetIds, nextState.currentPlanetId]
        : exp.visitedPlanetIds;
    nextState = {
      ...nextState,
      expansionState: {
        ...exp,
        crew: exp.crew.map((member) =>
          member.interactedThisYear ? { ...member, interactedThisYear: false } : member
        ),
        strongholdSafeHouseActive: false,
        activeRumors: exp.activeRumors.filter((r) => !r.consumed),
        visitedPlanetIds: nextVisited,
      },
    };
  }

  const finishBudget = (end: CharacterState) => {
    end = advanceBeacon(advanceHome(advanceGalaxy(state, end, catalog)));
    end = expireOverdueBuybacksOnAgeUp(end, nextYear);
    end = tickSenateCoalitionMeasuresOnAgeUp(end, nextYear);
    end = applyEraPrologueCarryoversOnAgeUp(end, nextYear);
    end = syncLegacyScenarioBadges(end, catalog);
    const expected = getAnnualEconomyBreakdown(state,catalog,true).net;
    const shipped = state.winds?.manifest && end.winds?.completed === state.winds.completed+1;
    const shipment = shipped ? end.winds!.net - state.winds!.net + state.winds!.manifest!.cost : 0;
    return enforceAttributeHardCaps({...followUp(end), lastBudget: {
      year:nextYear, expected, recurring:netCredits-districtAndInsurance, events:dispatchCredits+eraPressureTick.creditsDelta+rippleTick.creditsDelta, actual:end.credits-state.credits, shipment,
    }});
  };

  // If a major galactic transition fired, pause the turn for the Red/Gold Galactic Alert modal
  if (matchedTransition && alive) {
    return finishBudget(advanceLegends(advanceFarshore(advanceWinds(state, advanceMail(evolveWorld(state, nextState, catalog)), catalog))));
  }

  // STEP 3: Trigger Guaranteed Age 4 Jedi Seeker Recruitment, Regime Scrutiny Audit Crisis, or weighted event
  if (alive && !nextPrison) {
    if (shouldTriggerAge4JediSeekerEvent(nextState, catalog)) {
      const seekerEvent = buildAge4JediSeekerEvent(nextState, catalog);
      if (seekerEvent) {
        registerProceduralJobsAndEvents([], [seekerEvent]);
        nextState.pendingEventId = seekerEvent.id;
        nextState.pendingProceduralEvent = seekerEvent;
      }
    } else if (procStep.triggeredAnnualCrisisEventId) {
      nextState.pendingEventId = procStep.triggeredAnnualCrisisEventId;
      nextState.pendingProceduralEvent =
        getRegisteredProceduralEvent(procStep.triggeredAnnualCrisisEventId) ?? null;
    } else {
      const turningPoint = evaluateAutomatedDivergenceTurningPointEvent(nextState, catalog);
      if (turningPoint) {
        registerProceduralJobsAndEvents([], [turningPoint.event]);
        nextState = {
          ...turningPoint.stateWithCooldown,
          pendingEventId: turningPoint.event.id,
          pendingProceduralEvent: turningPoint.event,
        };
      } else {
        const eventChance = (nextAge < 4 ? 0.3 : RANDOM_EVENT_CHANCE) * (state.sandboxRules?.frequency ?? 1);
        if (rng() < eventChance) {
          const picked = selectWeightedEvent(nextState, catalog, rng);
          if (picked) {
            nextState.pendingEventId = picked.id;
            nextState.pendingProceduralEvent = getRegisteredProceduralEvent(picked.id) ?? null;
          }
        }
      }
    }
  }

  // Major Saga Expansion annual tick (turf dividends, veteran med-bay healing, Grey Force balance, Year-End Digest)
  nextState = tickSagaExpansionYear(state, nextState, catalog);

  // 5-Pillar Emergent Story Engine annual tick (Storyteller pacing, Countdown Clocks, Delayed Ripples, NPC Schemes, QBN Storylets)
  if (alive && !nextPrison) {
    const seStep = tickStoryEngineYear(nextState, catalog, rng);
    nextState = seStep.state;
    if (
      seStep.emergentEvent &&
      !nextState.pendingEventId &&
      !nextState.pendingTransitionId &&
      nextAge >= 4
    ) {
      registerProceduralJobsAndEvents([], [seStep.emergentEvent]);
      nextState = {
        ...nextState,
        pendingEventId: seStep.emergentEvent.id,
        pendingProceduralEvent: seStep.emergentEvent,
      };
    }
    // Reactive domestic, defection fallout, Dark Side plea, and growing-child milestone events
    if (!nextState.pendingEventId && !nextState.pendingTransitionId && nextAge >= 12) {
      const reactiveEvent = evaluateReactiveConsequenceEvent(nextState, catalog, rng);
      if (reactiveEvent) {
        registerProceduralJobsAndEvents([], [reactiveEvent]);
        nextState = {
          ...nextState,
          pendingEventId: reactiveEvent.id,
          pendingProceduralEvent: reactiveEvent,
        };
      }
    }
    if (!nextState.pendingEventId && !nextState.pendingTransitionId && nextAge >= 16) {
      const aftermathEvent = evaluateDivergenceAftermathEvent(nextState, catalog, rng);
      if (aftermathEvent) {
        registerProceduralJobsAndEvents([], [aftermathEvent]);
        nextState = {
          ...nextState,
          pendingEventId: aftermathEvent.id,
          pendingProceduralEvent: aftermathEvent,
          divergenceEngine: nextState.divergenceEngine
            ? {
                ...nextState.divergenceEngine,
                lastAftermathYear: nextYear,
                aftermathCount: (nextState.divergenceEngine.aftermathCount ?? 0) + 1,
              }
            : undefined,
        };
      } else {
        const retaliation = evaluateNemesisRetaliationEvent(nextState, catalog, rng);
        if (retaliation) {
          registerProceduralJobsAndEvents([], [retaliation.event]);
          nextState = {
            ...retaliation.state,
            pendingEventId: retaliation.event.id,
            pendingProceduralEvent: retaliation.event,
          };
        }
      }
    }
    // Interlocking Chronicle Systems annual tick (Annual Fate Dice, Sawtooth Galactic Director, Relief Years, Fleet Logistics)
    nextState = tickChronicleSystemsOnAgeUp(nextState, catalog, rng);
  }

  // Run automatic Age-Up Promotion Check after stats, tenure, and era/faction event resolve
  if (alive && !nextPrison) {
    nextState = applyAgeUpPromotionCheck(nextState, catalog) as CharacterState;
  } else {
    nextState = {
      ...nextState,
      pendingPromotionOffer: null,
    };
  }

  nextState = advanceLegends(advanceFarshore(advanceWinds(state, advanceMail(evolveWorld(state, applySandboxRules(nextState), catalog)), catalog)));

  // Crystallize Ancestral Force Echo & archive completed lives into Galactic Hall of Legends
  if (state.alive && !nextState.alive) {
    nextState = crystallizeAncestralEchoOnDeath(nextState, catalog);
    recordCharacterToHallOfLegends(nextState, catalog, getLegacyScore(nextState, catalog));
  }

  return finishBudget(nextState);
}

/**
 * Evaluates whether a character is eligible to immediately assume a Galactic Era Transition's
 * assigned `new_job_id` (checking minimum age, Force sensitivity, and species restrictions).
 * Children below the job's minimum age are safely deferred to Youth Dependent status instead
 * of starting an age-inappropriate adult career during special galactic events.
 */
export function evaluateTransitionJobEligibility(
  state: CharacterState,
  jobId: string | null,
  catalog: GameCatalog,
  targetEraJobs?: JobData[]
): TransitionJobEligibility {
  if (!jobId) {
    return { eligible: false, job: null, minAge: ADULT_AGE, reason: null };
  }

  const targetJob =
    (targetEraJobs && targetEraJobs.find((j) => j.id === jobId)) ??
    getJobById(catalog, jobId) ??
    null;

  const minAge = targetJob?.requirements.minAge ?? targetJob?.requirements.min_age ?? ADULT_AGE;

  if (state.age < minAge) {
    return {
      eligible: false,
      job: targetJob,
      minAge,
      reason: `Requires Age ${minAge}+`,
    };
  }

  if (
    targetJob &&
    (targetJob.requirements.force?.requiredSensitive || targetJob.requirements.force_sensitivity) &&
    !state.forceSensitive
  ) {
    return {
      eligible: false,
      job: targetJob,
      minAge,
      reason: 'Requires Force Sensitivity',
    };
  }

  if (
    targetJob &&
    Array.isArray(targetJob.requirements.species) &&
    targetJob.requirements.species.length > 0 &&
    !targetJob.requirements.species.includes(state.speciesId)
  ) {
    const allowedLabel = targetJob.requirements.species
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' / ');
    return {
      eligible: false,
      job: targetJob,
      minAge,
      reason: `Restricted to ${allowedLabel} species`,
    };
  }

  return {
    eligible: true,
    job: targetJob,
    minAge,
    reason: null,
  };
}

/**
 * Resolves the career-continuity job when a Galactic Era Transition occurs.
 * If the character held an active career posting prior to the transition, matches
 * their previous rank tier and specialty track in the destination era and faction
 * (falling back to the nearest available rank tier in the same track and faction),
 * while preserving their accumulated tenure (`yearsInCurrentJob`) and `promotionMerit`.
 */
export function resolveTransitionContinuationJob(
  state: CharacterState,
  choiceJobId: string | null,
  targetFactionId: string,
  catalog: GameCatalog,
  targetEraJobs?: JobData[],
  targetEraId?: string
): TransitionContinuationResolution {
  const destJobs: JobData[] = (() => {
    if (targetEraJobs && targetEraJobs.length > 0) {
      return targetEraJobs;
    }
    if (targetEraId) {
      const fromCatalog = (catalog.jobs ?? []).filter((j) => j.era.includes(targetEraId));
      if (fromCatalog.length > 0) return fromCatalog;
      const fromCache = eraJobsCache.get(targetEraId);
      if (fromCache && fromCache.length > 0) return fromCache;
    }
    return catalog.jobs ?? [];
  })();

  const lookupPreviousJob = (): JobData | undefined => {
    if (!state.currentJobId) return undefined;
    const fromCurrentEraCache = eraJobsCache
      .get(state.eraId)
      ?.find((j) => j.id === state.currentJobId);
    if (fromCurrentEraCache) return fromCurrentEraCache;

    const fromCatalog = getJobById(catalog, state.currentJobId);
    if (fromCatalog) return fromCatalog;

    for (const cachedList of eraJobsCache.values()) {
      const found = cachedList.find((j) => j.id === state.currentJobId);
      if (found) return found;
    }

    const activeHistory =
      state.careerHistory.find((e) => e.endYear === null && e.jobId === state.currentJobId) ??
      [...state.careerHistory].reverse().find((e) => e.jobId === state.currentJobId) ??
      [...state.careerHistory].reverse()[0];

    if (activeHistory) {
      return {
        id: activeHistory.jobId,
        title: activeHistory.title,
        faction: activeHistory.factionId,
        rankTier: activeHistory.rankTier,
        rankLabel: `Tier ${activeHistory.rankTier}`,
        salary: 0,
        era: [state.eraId],
        description: activeHistory.title,
        requirements: {
          minAge: ADULT_AGE,
          min_age: ADULT_AGE,
          force: { requiredSensitive: false },
          minStats: {},
        },
        promotionPath: {
          nextJobId: null,
          yearsRequired: 2,
        },
        riskLevel: {
          level: 'low',
          annualInjuryChance: 2,
          annualFatalityChance: 0,
          notes: '',
        },
        annualStatGrowth: {},
      };
    }
    return undefined;
  };

  const prevJob = lookupPreviousJob();
  const hadActiveJob = Boolean(state.currentJobId && prevJob);
  const previousRankTier = prevJob?.rankTier ?? null;
  const previousJobTitle = prevJob?.title ?? null;
  const previousTrack = prevJob ? classifyCareerAuthorityTrack(prevJob).trackCategory : null;
  const previousArchetype = prevJob ? getJobArchetype(prevJob) : null;
  const preservedTenureYears = hadActiveJob ? Math.max(0, state.yearsInCurrentJob ?? 0) : 0;
  const preservedPromotionMerit = hadActiveJob ? Math.max(0, state.promotionMerit ?? 0) : (state.promotionMerit ?? 0);

  if (!choiceJobId) {
    return {
      eligible: false,
      job: null,
      minAge: ADULT_AGE,
      reason: null,
      matchedFromCareer: false,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears: 0,
      preservedPromotionMerit,
    };
  }

  const seedCheck = evaluateTransitionJobEligibility(state, choiceJobId, catalog, destJobs);

  // If the character had no active job (or is a youth below the seed job's minimum age),
  // use standard transition job eligibility on the seed choiceJobId.
  if (!hadActiveJob || !prevJob || previousRankTier === null) {
    return {
      ...seedCheck,
      matchedFromCareer: false,
      previousJobTitle: null,
      previousRankTier: null,
      previousTrack: null,
      preservedTenureYears: 0,
      preservedPromotionMerit,
    };
  }

  if (!seedCheck.eligible && state.age < seedCheck.minAge) {
    return {
      ...seedCheck,
      matchedFromCareer: false,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears: 0,
      preservedPromotionMerit: 0,
    };
  }

  // If the seed job already matches the target faction, track, and rank tier and is eligible, keep it directly.
  if (
    seedCheck.eligible &&
    seedCheck.job &&
    seedCheck.job.faction === targetFactionId &&
    seedCheck.job.rankTier === previousRankTier &&
    classifyCareerAuthorityTrack(seedCheck.job).trackCategory === previousTrack
  ) {
    return {
      ...seedCheck,
      matchedFromCareer: previousRankTier > 1 || preservedTenureYears > 0,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears,
      preservedPromotionMerit,
    };
  }

  // Gather all eligible destination jobs in targetFactionId
  const eligibleFactionJobs = destJobs.filter((candidate) => {
    if (candidate.faction !== targetFactionId) return false;
    return evaluateTransitionJobEligibility(state, candidate.id, catalog, destJobs).eligible;
  });

  if (eligibleFactionJobs.length === 0) {
    return {
      ...seedCheck,
      matchedFromCareer: false,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears: seedCheck.eligible ? preservedTenureYears : 0,
      preservedPromotionMerit,
    };
  }

  // Prefer candidates in the same specialty track; fall back to all eligible jobs in targetFactionId
  const sameTrackCandidates = previousTrack
    ? eligibleFactionJobs.filter(
        (candidate) => classifyCareerAuthorityTrack(candidate).trackCategory === previousTrack
      )
    : [];

  const candidatePool =
    sameTrackCandidates.length > 0 ? sameTrackCandidates : eligibleFactionJobs;

  const sortedCandidates = [...candidatePool].sort((a, b) => {
    const distA = Math.abs(a.rankTier - previousRankTier);
    const distB = Math.abs(b.rankTier - previousRankTier);
    if (distA !== distB) return distA - distB;

    if (previousArchetype) {
      const archMatchA = getJobArchetype(a) === previousArchetype ? 0 : 1;
      const archMatchB = getJobArchetype(b) === previousArchetype ? 0 : 1;
      if (archMatchA !== archMatchB) return archMatchA - archMatchB;
    }

    // Prefer not demoting on equal tier distance
    const noDemoteA = a.rankTier >= previousRankTier ? 0 : 1;
    const noDemoteB = b.rankTier >= previousRankTier ? 0 : 1;
    if (noDemoteA !== noDemoteB) return noDemoteA - noDemoteB;

    // Prefer explicit choice seed job on tie
    const seedA = a.id === choiceJobId ? 0 : 1;
    const seedB = b.id === choiceJobId ? 0 : 1;
    if (seedA !== seedB) return seedA - seedB;

    return b.salary - a.salary;
  });

  const matchedJob = sortedCandidates[0]!;
  const matchedEligibility = evaluateTransitionJobEligibility(
    state,
    matchedJob.id,
    catalog,
    destJobs
  );

  return {
    ...matchedEligibility,
    job: matchedJob,
    matchedFromCareer:
      matchedJob.id !== choiceJobId ||
      matchedJob.rankTier > 1 ||
      preservedTenureYears > 0,
    previousJobTitle,
    previousRankTier,
    previousTrack,
    preservedTenureYears,
    preservedPromotionMerit,
  };
}

/**
 * Resolves the player's faction-specific choice during a major Galactic Era Transition
 * (e.g., 22 BBY Geonosis, 19 BBY Order 66, 0 BBY Yavin, 4 ABY Endor, 34 ABY Hosnian).
 */
export function resolveEraTransition(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string; nextEraId: string } {
  const transition = getTransitionById(catalog, state.pendingTransitionId);
  if (!transition) {
    return {
      state,
      success: false,
      message: 'No active galactic era transition.',
      nextEraId: state.eraId,
    };
  }

  const factionOutcome = getTransitionOutcomeForCharacter(transition, state, catalog);
  const choice = factionOutcome.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      state,
      success: false,
      message: 'Invalid transition choice.',
      nextEraId: state.eraId,
    };
  }

  const updatedVitals = applyScaledStatMods(
    state,
    choice.stat_changes,
    choice.force_alignment_delta ?? 0
  );

  const factionRep = { ...state.factionRep };
  for (const [fid, delta] of Object.entries(choice.reputation_changes ?? {})) {
    factionRep[fid] = clamp((factionRep[fid] ?? 0) + delta, -100, 100);
  }

  // Handle Tier 6+ Faction Preservation Choice inside Era Transition (keeps current rank & tenure without crowning Emperor)
  if (choice.isFactionPreservation) {
    const profile = getTierAuthorityProfile(state, catalog);
    if (profile.rankTier < 6) {
      return {
        state,
        success: false,
        message: `Faction Preservation requires Rank Tier 6+ (Current: Tier ${profile.rankTier}).`,
        nextEraId: state.eraId,
      };
    }

    const preservedEra = generatePreservedRegimeAlternateEra(
      state,
      catalog,
      choice.divergenceScenarioId
    );
    const gState = ensureGalacticTimelineState(state, catalog);
    const nextOverrides = { ...gState.planetControlOverrides };
    const nextPower = { ...gState.factionPowerBalance };
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + 18, 10, 100);
    if (state.currentPlanetId) {
      nextOverrides[state.currentPlanetId] = state.factionId;
    }

    const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
    const preservedTenure = state.currentJobId ? Math.max(0, state.yearsInCurrentJob ?? 0) : 0;
    const triggeredTransitions = Array.from(
      new Set([...state.triggeredTransitions, transition.id])
    );

    const newLore: LoreEntry = {
      id: `lore_pres_${preservedEra.id}`,
      title: `${preservedEra.shortName} — Defying ${transition.title}`,
      category: 'eras',
      subtitle: preservedEra.loreTradition,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: choice.outcome_text,
      body: `${choice.outcome_text} ${preservedEra.summary}`,
      keyFigures: [state.name],
    };

    const entry: ChronicleEntry = {
      id: makeLogId('trans_pres', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `FACTION PRESERVED: ${preservedEra.name}`,
      body: `${choice.outcome_text} You remain ${currentJob?.title ?? `Tier ${profile.rankTier} Officer`} (Tier ${profile.rankTier}) with full promotion access toward Tier 12+ Sovereignty.`,
    };

    const preservedState: CharacterState = {
      ...state,
      factionId: choice.new_faction_id,
      factionRep,
      currentJobId: state.currentJobId,
      highestRankTier: Math.max(state.highestRankTier ?? 1, profile.rankTier),
      yearsInCurrentJob: preservedTenure,
      promotionMerit: state.promotionMerit,
      careerHistory: state.careerHistory,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      triggeredTransitions,
      pendingTransitionId: null,
      galacticState: {
        ...gState,
        timelineMode: 'divergent',
        divergenceCount: Math.max(1, gState.divergenceCount + 1),
        galacticStability: clamp(gState.galacticStability + 10, 0, 100),
        activeAlternateEra: preservedEra,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextPower,
        proceduralLoreLog: [newLore, ...gState.proceduralLoreLog].slice(0, 20),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    };

    return {
      success: true,
      message: `${choice.outcome_text}`,
      nextEraId: state.eraId,
      state: preservedState,
    };
  }

  // Handle Tier 12+ Sovereign Timeline Divergence Choice inside Era Transition
  if (choice.isTimelineDivergence) {
    const profile = getTierAuthorityProfile(state, catalog);
    if (profile.rankTier < 12) {
      return {
        state,
        success: false,
        message: `Requires Rank Tier 12+ to claim the Emperor / Supreme Sovereign throne (Current: Tier ${profile.rankTier}). Choose Faction Preservation to keep your faction alive while promoting to Tier 12+.`,
        nextEraId: state.eraId,
      };
    }

    const altEra = generateProceduralAlternateEra(
      state,
      catalog,
      choice.divergenceScenarioId,
      rng
    );
    const gState = ensureGalacticTimelineState(state, catalog);
    const nextOverrides = { ...gState.planetControlOverrides };
    const nextPower = { ...gState.factionPowerBalance };
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 55) + 22, 10, 100);

    for (const p of catalog.planets.slice(0, 3)) {
      nextOverrides[p.id] = state.factionId;
    }

    const sovereignJob = altEra.proceduralJobs[0];
    const sovereignTier = sovereignJob?.rankTier ?? 15;
    const nextJobId = sovereignJob ? sovereignJob.id : state.currentJobId;
    const preservedSovereignTenure = state.currentJobId ? Math.max(0, state.yearsInCurrentJob ?? 0) : 0;
    let careerHistory = [...state.careerHistory];
    if (sovereignJob && nextJobId !== state.currentJobId) {
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      careerHistory.push({
        jobId: sovereignJob.id,
        title: sovereignJob.title,
        factionId: state.factionId,
        rankTier: sovereignJob.rankTier,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: preservedSovereignTenure,
      });
    }

    const newLore: LoreEntry = {
      id: `lore_trans_${altEra.id}`,
      title: `${altEra.name} — Defying ${transition.title}`,
      category: 'eras',
      subtitle: altEra.loreTradition,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: choice.outcome_text,
      body: `${choice.outcome_text} ${altEra.summary}`,
      keyFigures: [state.name],
    };

    const triggeredTransitions = Array.from(
      new Set([...state.triggeredTransitions, transition.id])
    );

    const entry: ChronicleEntry = {
      id: makeLogId('trans_div', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `TIMELINE DIVERGENCE: ${altEra.name}`,
      body: `${choice.outcome_text} ${altEra.summary}`,
    };

    const divergedState: CharacterState = {
      ...state,
      factionId: choice.new_faction_id,
      factionRep,
      currentJobId: nextJobId,
      highestRankTier: Math.max(state.highestRankTier ?? 0, sovereignTier),
      yearsInCurrentJob: preservedSovereignTenure,
      promotionMerit: state.promotionMerit,
      careerHistory,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      triggeredTransitions,
      pendingTransitionId: null,
      galacticState: {
        timelineMode: 'divergent',
        divergenceCount: gState.divergenceCount + 1,
        galacticStability: clamp(gState.galacticStability + 15, 0, 100),
        activeAlternateEra: altEra,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextPower,
        activeGalacticDecrees: [
          {
            id: `dec_trans_${state.currentYear}`,
            title: `Sovereign Charter of ${altEra.name}`,
            kind: 'institution' as const,
            loreReference: altEra.loreTradition,
            enactedYear: state.currentYear,
            enactedByTitle: sovereignJob?.title ?? 'Supreme Sovereign',
            factionId: state.factionId,
            rankTier: sovereignTier,
            impactPct: 100,
            summary: choice.outcome_text,
            annualCreditModifier: 5000,
            statBonus: { charisma: 5, intellect: 5, combat: 4, morale: 12 },
          },
          ...gState.activeGalacticDecrees,
        ].slice(0, 12),
        proceduralLoreLog: [newLore, ...gState.proceduralLoreLog].slice(0, 20),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    };

    return {
      success: true,
      message: `${choice.outcome_text} Welcome to ${altEra.name}!`,
      nextEraId: state.eraId,
      state: divergedState,
    };
  }

  let careerHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  const continuation = resolveTransitionContinuationJob(
    state,
    choice.new_job_id,
    choice.new_faction_id,
    catalog,
    undefined,
    transition.to_era
  );
  const nextJobId = continuation.eligible && continuation.job ? continuation.job.id : null;
  const nextEra = getEraById(catalog, transition.to_era);
  let resolvedNarrative = choice.outcome_text;
  const retainedTenureYears = nextJobId ? continuation.preservedTenureYears : 0;
  const retainedPromotionMerit = nextJobId
    ? continuation.preservedPromotionMerit
    : state.promotionMerit;

  if (nextJobId) {
    const targetJob = continuation.job ?? getJobById(catalog, nextJobId);
    careerHistory = [
      ...careerHistory,
      {
        jobId: nextJobId,
        title: targetJob?.title ?? nextJobId.replace(/_/g, ' '),
        factionId: targetJob?.faction ?? choice.new_faction_id,
        rankTier: targetJob?.rankTier ?? 1,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: retainedTenureYears,
      },
    ];
    if (
      continuation.matchedFromCareer &&
      targetJob &&
      (targetJob.id !== choice.new_job_id || retainedTenureYears > 0)
    ) {
      const tenureClause =
        retainedTenureYears > 0
          ? `, retaining ${retainedTenureYears} yr${retainedTenureYears === 1 ? '' : 's'} of service tenure`
          : '';
      resolvedNarrative = `${choice.outcome_text} Continuing at your rank tier as ${targetJob.title} (Tier ${targetJob.rankTier}${tenureClause}).`;
    }
  } else if (choice.new_job_id && continuation.reason) {
    const targetFactionName =
      getFactionById(catalog, choice.new_faction_id)?.name ?? choice.new_faction_id;
    const roleLabel = continuation.job?.title ?? 'an adult posting';
    if (state.age < continuation.minAge) {
      resolvedNarrative = `As ${transition.title} reshapes the galaxy, your family aligns with ${targetFactionName} entering ${nextEra?.name ?? transition.to_era}. At age ${state.age}, you are too young to begin ${roleLabel} (requires Age ${continuation.minAge}+), so you grow up as a youth dependent.`;
    } else {
      resolvedNarrative = `${choice.outcome_text} Unable to assume ${roleLabel} (${continuation.reason}); you enter the new era unassigned under ${targetFactionName}.`;
    }
  }

  const isYouthDependentTransition =
    state.age < 16 || Boolean(choice.new_job_id && state.age < continuation.minAge);

  let alive = state.alive;
  let causeOfDeath = state.causeOfDeath;
  let health = updatedVitals.stats.health;

  if (isYouthDependentTransition) {
    // Young children / youth dependents transition safely with their families rather than
    // rolling adult frontline combat fatality or lethal wound penalties.
    const rawHealthDelta = choice.stat_changes?.health ?? 0;
    if (rawHealthDelta < -4) {
      health = clamp(state.stats.health - 4, 25, 100);
    } else if (health < 25) {
      health = 25;
    }
  } else if (choice.death_chance > 0 && rng() * 100 < choice.death_chance) {
    alive = false;
    health = 0;
    causeOfDeath = `Perished during ${transition.title} (${formatGalacticYear(state.currentYear)}).`;
  } else if (health <= 0) {
    alive = false;
    causeOfDeath = `Died from wounds suffered during ${transition.title} (${formatGalacticYear(state.currentYear)}).`;
  }

  const triggeredTransitions = Array.from(
    new Set([...state.triggeredTransitions, transition.id])
  );

  const entry: ChronicleEntry = {
    id: makeLogId('trans', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: alive ? 'milestone' : 'death',
    title: `${transition.title} → ${nextEra?.name ?? transition.to_era}`,
    body: alive ? resolvedNarrative : `${resolvedNarrative} ${causeOfDeath}`,
  };

  const transitionedRankTier = continuation.job?.rankTier ?? 1;

  const transitionedState: CharacterState = {
    ...state,
    eraId: transition.to_era,
    factionId: choice.new_faction_id,
    factionRep,
    currentJobId: nextJobId,
    highestRankTier: Math.max(
      state.highestRankTier ?? 1,
      nextJobId ? transitionedRankTier : 1,
      continuation.previousRankTier ?? 1
    ),
    yearsInCurrentJob: retainedTenureYears,
    promotionMerit: retainedPromotionMerit,
    careerHistory,
    alive,
    causeOfDeath,
    stats: { ...updatedVitals.stats, health },
    statProgress: updatedVitals.statProgress,
    forceLevel: updatedVitals.forceLevel,
    forceAlignment: updatedVitals.forceAlignment,
    triggeredTransitions,
    pendingTransitionId: null,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  const guardedTransitionState = !transitionedState.alive
    ? tryConsumeBloodOathShield(transitionedState)
    : transitionedState;
  const survivedTransition = guardedTransitionState.alive;

  if (survivedTransition && nextJobId) {
    const nextJob = continuation.job ?? getJobById(catalog, nextJobId);
    const ms = findTriggeredCareerMilestone(guardedTransitionState, nextJob, catalog);
    if (ms && !guardedTransitionState.pendingCareerMilestoneId) {
      guardedTransitionState.pendingCareerMilestoneId = ms.id;
    }
  }

  // If a Force-sensitive child turned 4 on the exact year of an era transition,
  // queue the Age 4 Jedi Seeker recruitment pop-up right after the transition resolves.
  if (
    survivedTransition &&
    !guardedTransitionState.pendingEventId &&
    shouldTriggerAge4JediSeekerEvent(guardedTransitionState, catalog)
  ) {
    const seekerEvent = buildAge4JediSeekerEvent(guardedTransitionState, catalog);
    if (seekerEvent) {
      registerProceduralJobsAndEvents([], [seekerEvent]);
      guardedTransitionState.pendingEventId = seekerEvent.id;
      guardedTransitionState.pendingProceduralEvent = seekerEvent;
    }
  }

  return {
    success: true,
    message: survivedTransition ? resolvedNarrative : causeOfDeath ?? resolvedNarrative,
    nextEraId: transition.to_era,
    state: guardedTransitionState,
  };
}

/**
 * Resolves a branching random event choice, supporting Step 4B `stat_check`,
 * `success_outcome`/`fail_outcome`, `death_chance` (0-100), `grant_faction`,
 * `fire_from_job`, and `jail_years` (as well as legacy event formats).
 */
export function resolveEventChoice(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string; checkPassed?: boolean } {
  const event =
    getEventById(catalog, state.pendingEventId) ??
    (state.pendingProceduralEvent && state.pendingProceduralEvent.id === state.pendingEventId
      ? state.pendingProceduralEvent
      : undefined);
  if (!event) return { state, success: false, message: 'No active event.' };

  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) return { state, success: false, message: 'Invalid choice.' };

  const check = checkEventChoiceAvailable(state, choice, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Choice unavailable.' };
  }

  // Step 4B Branching Event format
  if (choice.success_outcome) {
    const loreBonus = getLoreStatBonusForEventChoice(state, event, choice, catalog);
    const statEval = evaluateStatCheck(state, choice.stat_check, catalog, loreBonus.bonus);
    const outcome: BranchingEventOutcome = statEval.passed
      ? choice.success_outcome
      : choice.fail_outcome ?? choice.success_outcome;

    const vitals = applyScaledStatMods(
      state,
      outcome.stat_changes,
      outcome.force_alignment_delta ?? 0
    );
    let health = vitals.stats.health;
    const credits = state.credits + (outcome.credits_delta ?? 0);

    const factionRep = { ...state.factionRep };
    for (const [fid, delta] of Object.entries(outcome.reputation_delta ?? {})) {
      factionRep[fid] = clamp((factionRep[fid] ?? 0) + delta, -100, 100);
    }

    let factionId = state.factionId;
    let currentJobId = state.currentJobId;
    let yearsInCurrentJob = state.yearsInCurrentJob;
    let careerHistory = [...state.careerHistory];
    let politicalCorruption = clamp(
      (state.politicalCorruption ?? 0) + (outcome.corruption_delta ?? 0),
      0,
      100
    );
    const adjustedHeatDelta = getEraAdjustedHeatDelta(outcome.heat_delta ?? 0, state, catalog);
    let galacticHeat = clamp((state.galactic_heat ?? 0) + adjustedHeatDelta, 0, 100);
    let promotionMerit = state.promotionMerit ?? 0;

    let nextElectionState = state.electionState;
    if (outcome.grant_faction && getFactionById(catalog, outcome.grant_faction)) {
      const oldFactionId = factionId;
      factionId = outcome.grant_faction;
      const job = getJobById(catalog, currentJobId);
      if (job && job.faction === oldFactionId) {
        careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
        currentJobId = null;
        yearsInCurrentJob = 0;
        if (nextElectionState?.heldOffice && nextElectionState.heldOffice.factionId === oldFactionId) {
          nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
        }
      }
    }

    if (outcome.fire_from_job && currentJobId) {
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      currentJobId = null;
      yearsInCurrentJob = 0;
      if (nextElectionState?.heldOffice) {
        nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
      }
    }

    let nextPlanetId = state.currentPlanetId;
    let nextExpansionState = state.expansionState;
    if (outcome.move_to_planet_id) {
      const targetPlanet = getPlanetById(catalog, outcome.move_to_planet_id);
      if (targetPlanet) {
        nextPlanetId = targetPlanet.id;
        const prevExp = state.expansionState;
        const visitedSet = new Set<string>(prevExp?.visitedPlanetIds ?? []);
        if (state.birthPlanetId) visitedSet.add(state.birthPlanetId);
        if (state.currentPlanetId) visitedSet.add(state.currentPlanetId);
        visitedSet.add(targetPlanet.id);
        if (prevExp) {
          nextExpansionState = {
            ...prevExp,
            visitedPlanetIds: Array.from(visitedSet),
          };
        }
      }
    }

    let nextForceLevel = vitals.forceLevel;
    if (state.forceSensitive && typeof outcome.min_force_level === 'number') {
      nextForceLevel = clamp(Math.max(nextForceLevel, outcome.min_force_level), 0, 100);
    }

    let nextHighestRankTier = state.highestRankTier ?? 1;
    let nextForcePathState = state.forcePathState;
    let nextRetirement = state.retirement;
    let nextPendingPromotionOffer = state.pendingPromotionOffer;
    if (outcome.assign_job_id) {
      const assignedJob = findJobInStateOrCatalog(state, catalog, outcome.assign_job_id);
      if (assignedJob) {
        if (currentJobId && currentJobId !== assignedJob.id) {
          careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
        }
        if (currentJobId !== assignedJob.id) {
          careerHistory.push({
            jobId: assignedJob.id,
            title: assignedJob.title,
            factionId: assignedJob.faction !== 'independent_civilian' ? assignedJob.faction : factionId,
            rankTier: assignedJob.rankTier,
            startYear: state.currentYear,
            endYear: null,
            yearsServed: 0,
          });
        }
        if (assignedJob.faction !== 'independent_civilian') {
          factionId = assignedJob.faction;
        }
        currentJobId = assignedJob.id;
        yearsInCurrentJob = 0;
        nextHighestRankTier = Math.max(nextHighestRankTier, assignedJob.rankTier);
        nextRetirement = null;
        nextPendingPromotionOffer = null;
        if (
          nextElectionState?.heldOffice &&
          nextElectionState.heldOffice.linkedJobId !== assignedJob.id
        ) {
          nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
        }
        nextForcePathState =
          syncJediOrderTitleForJob(
            {
              ...state,
              factionId,
              currentJobId,
              forceLevel: nextForceLevel,
              forceAlignment: vitals.forceAlignment,
            },
            assignedJob
          ) ?? nextForcePathState;
      }
    }

    let nextRelationships = state.relationships;
    if (typeof outcome.parent_affinity_delta === 'number' && outcome.parent_affinity_delta !== 0) {
      nextRelationships = state.relationships.map((rel) => {
        const isGuardian =
          rel.alive !== false &&
          (rel.role === 'Parent' ||
            rel.role === 'Guardian' ||
            rel.role === 'parent' ||
            rel.role === 'guardian');
        if (!isGuardian) return rel;
        return {
          ...rel,
          affinity: clamp((rel.affinity ?? 50) + outcome.parent_affinity_delta!, 0, 100),
        };
      });
    }

    const extraCrisisLogs: ChronicleEntry[] = [];
    if (outcome.impeach_or_demote && currentJobId) {
      const curJob = findJobInStateOrCatalog(state, catalog, currentJobId);
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      promotionMerit = 0;
      if (nextElectionState?.heldOffice) {
        nextElectionState = { ...ensureElectionState({ electionState: nextElectionState }), heldOffice: null };
      }
      const demotionCandidates = catalog.jobs
        .filter(
          (j) =>
            j.faction === factionId &&
            j.era.includes(state.eraId) &&
            j.rankTier < (curJob?.rankTier ?? 2)
        )
        .sort((a, b) => b.rankTier - a.rankTier);
      const targetTierMax = Math.max(1, (curJob?.rankTier ?? 3) - 2);
      const lowerJob =
        demotionCandidates.find((j) => j.rankTier <= targetTierMax) ?? demotionCandidates[0];
      if (lowerJob) {
        currentJobId = lowerJob.id;
        yearsInCurrentJob = 0;
        careerHistory.push({
          jobId: lowerJob.id,
          title: lowerJob.title,
          factionId,
          rankTier: lowerJob.rankTier,
          startYear: state.currentYear,
          endYear: null,
          yearsServed: 0,
        });
        extraCrisisLogs.push({
          id: makeLogId('impeach', state.currentYear, state.age, state.chronicle.length + 2),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: `Impeached & Demoted: ${lowerJob.title}`,
          body: `Following the governance crisis, you were stripped of ${curJob?.title ?? 'high office'} and demoted down to ${lowerJob.title} (Tier ${lowerJob.rankTier}).`,
        });
      } else {
        currentJobId = null;
        yearsInCurrentJob = 0;
        extraCrisisLogs.push({
          id: makeLogId('impeach', state.currentYear, state.age, state.chronicle.length + 2),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: `Expelled From Office`,
          body: `Following the governance crisis, you were impeached and removed from ${curJob?.title ?? 'office'}.`,
        });
      }
    }

    // Strict Very-High-Tier Gate: only Tier 12+ characters can alter galactic stability, power balance, or planetary control via event outcomes.
    const actorRankTier = getCharacterRankTier(state, catalog);
    const canMutateGalaxy = actorRankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER;
    let nextGalacticState = state.galacticState
      ? {
          ...state.galacticState,
          planetControlOverrides: { ...state.galacticState.planetControlOverrides },
          factionPowerBalance: { ...state.galacticState.factionPowerBalance },
          activeGalacticDecrees: [...state.galacticState.activeGalacticDecrees],
        }
      : canMutateGalaxy &&
          (outcome.stability_delta ||
            outcome.rival_power_shift ||
            outcome.rival_seize_planets ||
            outcome.repeal_newest_decree)
        ? ensureGalacticTimelineState(state, catalog)
        : undefined;

    if (nextGalacticState && canMutateGalaxy) {
      if (outcome.stability_delta) {
        nextGalacticState.galacticStability = clamp(
          nextGalacticState.galacticStability + outcome.stability_delta,
          0,
          100
        );
      }
      if (outcome.rival_power_shift) {
        const shift = outcome.rival_power_shift;
        nextGalacticState.factionPowerBalance[factionId] = clamp(
          (nextGalacticState.factionPowerBalance[factionId] ?? 50) - Math.round(shift * 0.5),
          5,
          100
        );
        for (const fid of Object.keys(nextGalacticState.factionPowerBalance)) {
          if (fid !== factionId) {
            nextGalacticState.factionPowerBalance[fid] = clamp(
              nextGalacticState.factionPowerBalance[fid] + shift,
              5,
              100
            );
          }
        }
      }
      if (outcome.rival_seize_planets && outcome.rival_seize_planets > 0) {
        const currentFac = getFactionById(catalog, factionId);
        const rivalId =
          currentFac?.rivals.find(
            (rid) => typeof nextGalacticState!.factionPowerBalance[rid] === 'number'
          ) ??
          Object.keys(nextGalacticState.factionPowerBalance).find((fid) => fid !== factionId) ??
          'independent_civilian';
        const seizedNames: string[] = [];
        const tempStateForCtrl: CharacterState = {
          ...state,
          factionId,
          galacticState: nextGalacticState,
        };
        const candidateWorlds = [
          ...catalog.planets.filter(
            (p) =>
              p.id !== state.currentPlanetId &&
              getEffectivePlanetController(tempStateForCtrl, p.id, catalog) === factionId
          ),
          ...catalog.planets.filter(
            (p) =>
              p.id === state.currentPlanetId &&
              getEffectivePlanetController(tempStateForCtrl, p.id, catalog) === factionId
          ),
        ];
        for (const p of candidateWorlds) {
          if (seizedNames.length >= outcome.rival_seize_planets) break;
          nextGalacticState.planetControlOverrides[p.id] = rivalId;
          seizedNames.push(p.name);
        }
        if (seizedNames.length > 0) {
          const rivalShort = getFactionById(catalog, rivalId)?.shortName ?? rivalId;
          extraCrisisLogs.push({
            id: makeLogId('seize', state.currentYear, state.age, state.chronicle.length + 3),
            year: state.currentYear,
            age: state.age,
            type: 'warning',
            title: `Worlds Lost to ${rivalShort}`,
            body: `Rival fleets capitalized on the crisis to seize ${seizedNames.join(' and ')}.`,
          });
        }
      }
      if (outcome.repeal_newest_decree) {
        const idx = nextGalacticState.activeGalacticDecrees.findIndex(
          (d) => inferDecreeKind(d) === 'doctrine'
        );
        if (idx >= 0) {
          const [repealed] = nextGalacticState.activeGalacticDecrees.splice(idx, 1);
          nextGalacticState.decreeCooldownUntilYear = Math.max(
            nextGalacticState.decreeCooldownUntilYear ?? state.currentYear,
            state.currentYear + 2
          );
          extraCrisisLogs.push({
            id: makeLogId('rep_ev', state.currentYear, state.age, state.chronicle.length + 4),
            year: state.currentYear,
            age: state.age,
            type: 'career',
            title: `Decree Repealed in Settlement: ${repealed.title}`,
            body: `As part of the crisis resolution, "${repealed.title}" was repealed from the Doctrine Cabinet.`,
          });
        }
      }
    }

    let alive = state.alive;
    let causeOfDeath = state.causeOfDeath;
    if (outcome.death_chance > 0 && rng() * 100 < outcome.death_chance) {
      health = 0;
      alive = false;
      causeOfDeath = `Perished during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
    } else if (health <= 0) {
      alive = false;
      causeOfDeath = `Died from wounds suffered during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
    }

    const triggeredUniqueEvents = event.unique
      ? Array.from(new Set([...state.triggeredUniqueEvents, event.id]))
      : state.triggeredUniqueEvents;

    const checkPrefix = choice.stat_check
      ? `[${formatStatCheckLabel(choice.stat_check)} — ${statEval.passed ? 'Passed' : 'Failed'}] `
      : '';

    const entry: ChronicleEntry = {
      id: makeLogId('ev', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: alive ? 'event' : 'death',
      title: event.title,
      body: alive
        ? `${checkPrefix}${outcome.text}`
        : `${checkPrefix}${outcome.text} ${causeOfDeath}`,
    };

    // Record historical experience into Lore Mastery and schedule personal/high-tier decision ripples
    const prevMastery = sanitizeLoreMasteryState(state.loreMastery);
    const nextLoreMastery =
      event.category === 'galactic' || event.category === 'faction'
        ? {
            ...prevMastery,
            livedHistoricalEventIds: Array.from(
              new Set([...prevMastery.livedHistoricalEventIds, event.id])
            ),
          }
        : prevMastery;

    const scheduledRipple = buildDecisionRippleForChoice(
      state,
      event,
      choice,
      outcome,
      statEval.passed,
      catalog
    );
    const existingRipples = sanitizeDecisionRipples(state.decisionRipples);
    const nextDecisionRipples = scheduledRipple
      ? [scheduledRipple, ...existingRipples].slice(0, 36)
      : existingRipples;

    let nextState: CharacterState = {
      ...state,
      alive,
      causeOfDeath,
      factionId,
      factionRep,
      currentPlanetId: nextPlanetId,
      expansionState: nextExpansionState,
      politicalCorruption,
      galactic_heat: galacticHeat,
      promotionMerit,
      stats: { ...vitals.stats, health },
      statProgress: vitals.statProgress,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      forceLevel: nextForceLevel,
      forceAlignment: vitals.forceAlignment,
      forcePathState: nextForcePathState,
      currentJobId,
      yearsInCurrentJob,
      highestRankTier: nextHighestRankTier,
      retirement: nextRetirement,
      pendingPromotionOffer: nextPendingPromotionOffer,
      electionState: nextElectionState,
      careerHistory,
      relationships: nextRelationships,
      galacticState: nextGalacticState,
      triggeredUniqueEvents,
      pendingEventId: null,
      pendingProceduralEvent: null,
      loreMastery: nextLoreMastery,
      decisionRipples: nextDecisionRipples,
      chronicle: [...extraCrisisLogs, entry, ...state.chronicle].slice(0, 120),
    };

    if (alive && outcome.jail_years && outcome.jail_years > 0) {
      if (state.age < ADULT_AGE) {
        // Children/minors receive a sector curfew warning instead of adult maximum-security prison
        const curfewEntry: ChronicleEntry = {
          id: makeLogId('warn', state.currentYear, state.age, nextState.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'warning',
          title: 'Sector Youth Curfew Warning',
          body: `Because you are a minor (Age ${state.age}), authorities released you to your guardians with a strict sector curfew warning instead of adult prison detention.`,
        };
        nextState = {
          ...nextState,
          stats: {
            ...nextState.stats,
            morale: clamp(nextState.stats.morale - 5, 0, 100),
          },
          chronicle: [curfewEntry, ...nextState.chronicle].slice(0, 120),
        };
      } else {
        nextState = incarcerateCharacter(nextState, outcome.jail_years, event.title, catalog);
      }
    }

    nextState = applyStoryEnginePostChoice(
      nextState,
      event,
      choice,
      statEval.passed,
      catalog,
      rng
    );

    nextState = syncNpcMemoryFromEventResolution(
      nextState,
      event,
      choice,
      statEval.passed,
      catalog,
      rng
    );

    const divBranchOutcome = applyAutomatedDivergenceEventChoice(
      nextState,
      event,
      choice,
      catalog
    );
    nextState = divBranchOutcome.state;

    if (state.alive && !nextState.alive) {
      nextState = tryConsumeBloodOathShield(nextState);
    }
    if (state.alive && !nextState.alive) {
      recordCharacterToHallOfLegends(nextState, catalog, getLegacyScore(nextState, catalog));
    }

    return {
      success: true,
      checkPassed: statEval.passed,
      message: divBranchOutcome.overrideMessage ?? `${checkPrefix}${outcome.text}`,
      state: nextState,
    };
  }

  // Legacy event format fallback
  const eff = choice.effects ?? {};
  const legacyVitals = applyScaledStatMods(state, eff);
  let health = legacyVitals.stats.health;
  const credits = state.credits + (eff.credits ?? 0);

  const factionRep = { ...state.factionRep };
  if (eff.factionRep) {
    for (const [fid, delta] of Object.entries(eff.factionRep)) {
      factionRep[fid] = clamp((factionRep[fid] ?? 0) + delta, -100, 100);
    }
  }

  let factionId = state.factionId;
  let currentJobId = state.currentJobId;
  let yearsInCurrentJob = state.yearsInCurrentJob;
  let careerHistory = [...state.careerHistory];

  let legacyElectionState = state.electionState;
  if (eff.defectToFaction && getFactionById(catalog, eff.defectToFaction)) {
    const oldFactionId = factionId;
    factionId = eff.defectToFaction;
    const job = getJobById(catalog, currentJobId);
    if (job && job.faction === oldFactionId) {
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      currentJobId = null;
      yearsInCurrentJob = 0;
      if (legacyElectionState?.heldOffice && legacyElectionState.heldOffice.factionId === oldFactionId) {
        legacyElectionState = { ...ensureElectionState({ electionState: legacyElectionState }), heldOffice: null };
      }
    }
  }
  if (eff.loseJob && currentJobId) {
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
    currentJobId = null;
    yearsInCurrentJob = 0;
    if (legacyElectionState?.heldOffice) {
      legacyElectionState = { ...ensureElectionState({ electionState: legacyElectionState }), heldOffice: null };
    }
  }

  const relationships = [...state.relationships];
  if (eff.addRelationship) {
    const relRole = eff.addRelationship.role.toLowerCase();
    const isAdultRomance = relRole === 'partner' || relRole === 'spouse';
    const exists = relationships.some((r) => r.name === eff.addRelationship!.name);
    if (!exists && (!isAdultRomance || state.age >= MIN_MARRIAGE_AGE)) {
      relationships.push({
        id: `rel_${Date.now()}_${relationships.length}`,
        ...eff.addRelationship,
      });
    }
  }

  let alive = state.alive;
  let causeOfDeath = state.causeOfDeath;
  if (eff.fatalChance && rng() < eff.fatalChance) {
    health = 0;
    alive = false;
    causeOfDeath = `Perished during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
  } else if (health <= 0) {
    alive = false;
    causeOfDeath = `Died from wounds suffered during "${event.title}" (${formatGalacticYear(state.currentYear)}).`;
  }

  const triggeredUniqueEvents = event.unique
    ? Array.from(new Set([...state.triggeredUniqueEvents, event.id]))
    : state.triggeredUniqueEvents;

  const outcomeText = choice.outcomeText ?? 'Event resolved.';
  const entry: ChronicleEntry = {
    id: makeLogId('ev', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: alive ? 'event' : 'death',
    title: event.title,
    body: alive ? outcomeText : `${outcomeText} ${causeOfDeath}`,
  };

  let legacyNextState: CharacterState = {
    ...state,
    alive,
    causeOfDeath,
    factionId,
    factionRep,
    stats: { ...legacyVitals.stats, health },
    statProgress: legacyVitals.statProgress,
    credits,
    peakCredits: Math.max(state.peakCredits, credits),
    forceLevel: legacyVitals.forceLevel,
    forceAlignment: legacyVitals.forceAlignment,
    currentJobId,
    yearsInCurrentJob,
    electionState: legacyElectionState,
    careerHistory,
    relationships,
    triggeredUniqueEvents,
    pendingEventId: null,
    pendingProceduralEvent: null,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  legacyNextState = applyStoryEnginePostChoice(
    legacyNextState,
    event,
    choice,
    true,
    catalog,
    rng
  );

  legacyNextState = syncNpcMemoryFromEventResolution(
    legacyNextState,
    event,
    choice,
    true,
    catalog,
    rng
  );

  const divLegacyOutcome = applyAutomatedDivergenceEventChoice(
    legacyNextState,
    event,
    choice,
    catalog
  );
  legacyNextState = divLegacyOutcome.state;

  if (state.alive && !legacyNextState.alive) {
    legacyNextState = tryConsumeBloodOathShield(legacyNextState);
  }
  if (state.alive && !legacyNextState.alive) {
    recordCharacterToHallOfLegends(
      legacyNextState,
      catalog,
      getLegacyScore(legacyNextState, catalog)
    );
  }

  return {
    success: true,
    message: divLegacyOutcome.overrideMessage ?? outcomeText,
    state: legacyNextState,
  };
}

export function migrateCharacterState(parsed: Partial<CharacterState> | null | undefined): CharacterState | null {
  if (!parsed || !parsed.eraId || !parsed.stats) return null;
  if (parsed.version !== undefined && parsed.version !== SAVE_SCHEMA_VERSION && parsed.version !== 2) {
    return null;
  }

  // Auto-upgrade legacy Tier 10 alternate-timeline sovereign jobs, history, and decrees to Tier 15/14/13
  const upgradedCareerHistory = Array.isArray(parsed.careerHistory)
    ? parsed.careerHistory.map((entry) => {
        if (entry?.jobId?.startsWith('alt_sovereign_') && (entry.rankTier ?? 1) < 15) {
          return { ...entry, rankTier: 15 };
        }
        if (entry?.jobId?.startsWith('alt_warmaster_') && (entry.rankTier ?? 1) < 14) {
          return { ...entry, rankTier: 14 };
        }
        if (entry?.jobId?.startsWith('alt_archon_') && (entry.rankTier ?? 1) < 13) {
          return { ...entry, rankTier: 13 };
        }
        return entry;
      })
    : [];

  let upgradedGalacticState = parsed.galacticState;
  if (upgradedGalacticState?.activeAlternateEra) {
    const alt = upgradedGalacticState.activeAlternateEra;
    const upgradedJobs = (alt.proceduralJobs ?? []).map((j) => {
      if (j.id.startsWith('alt_sovereign_')) {
        return {
          ...j,
          rankTier: Math.max(j.rankTier, 15),
          rankLabel: j.rankLabel.replace(/^Tier X\b/, 'Tier XV'),
          salary: Math.max(j.salary, 85000),
        };
      }
      if (j.id.startsWith('alt_warmaster_')) {
        return {
          ...j,
          rankTier: Math.max(j.rankTier, 14),
          rankLabel: j.rankLabel.replace(/^Tier IX\b/, 'Tier XIV'),
          salary: Math.max(j.salary, 64000),
        };
      }
      if (j.id.startsWith('alt_archon_')) {
        return {
          ...j,
          rankTier: Math.max(j.rankTier, 13),
          rankLabel: j.rankLabel.replace(/^Tier VIII\b/, 'Tier XIII'),
          salary: Math.max(j.salary, 50000),
        };
      }
      return j;
    });
    const upgradedDecrees = (upgradedGalacticState.activeGalacticDecrees ?? []).map((d) => {
      const kind = inferDecreeKind(d);
      const base = {
        ...d,
        kind,
        pillar: d.pillar ?? (kind === 'doctrine' ? inferDecreePillar(d) : undefined),
      };
      return base.id.startsWith('decree_div_') || base.id.startsWith('dec_trans_')
        ? { ...base, rankTier: Math.max(base.rankTier, 15) }
        : base;
    });
    upgradedGalacticState = {
      ...upgradedGalacticState,
      activeGalacticDecrees: upgradedDecrees,
      activeAlternateEra: {
        ...alt,
        proceduralJobs: upgradedJobs,
        crisisCampaign: alt.crisisCampaign ?? {
          stage: 0,
          maxStages: 3,
          status: 'active',
          stageLog: [],
        },
      },
    };
  } else if (upgradedGalacticState?.activeGalacticDecrees) {
    upgradedGalacticState = {
      ...upgradedGalacticState,
      activeGalacticDecrees: upgradedGalacticState.activeGalacticDecrees.map((d) => {
        const kind = inferDecreeKind(d);
        return {
          ...d,
          kind,
          pillar: d.pillar ?? (kind === 'doctrine' ? inferDecreePillar(d) : undefined),
        };
      }),
    };
  }
  if (upgradedGalacticState) {
    const normalizedCrises = ensureGalacticCrisesState(upgradedGalacticState);
    upgradedGalacticState = {
      ...upgradedGalacticState,
      activeCrises: normalizedCrises.activeCrises,
      crisisHistory: normalizedCrises.crisisHistory,
      lastCrisisYear: normalizedCrises.lastCrisisYear,
    };
  }

  const holdsAltSovereign =
    typeof parsed.currentJobId === 'string' && parsed.currentJobId.startsWith('alt_sovereign_');

  const inferredBirthPlanetId =
    parsed.birthPlanetId ??
    parsed.currentPlanetId ??
    (parsed.homeworld
      ? HOMEWORLD_ALIASES[parsed.homeworld.trim().toLowerCase()] ??
        normalizeHomeworldSlug(parsed.homeworld)
      : 'coruscant');

  const restored: CharacterState = {
    ...(parsed as CharacterState),
    version: SAVE_SCHEMA_VERSION,
    gender: normalizeCharacterGender(parsed.gender ?? 'male'),
    activeTempEvent: parsed.activeTempEvent ?? null,
    birthPlanetId: inferredBirthPlanetId || 'coruscant',
    currentPlanetId: parsed.currentPlanetId ?? inferredBirthPlanetId ?? 'coruscant',
    ownedStarshipIds: Array.isArray(parsed.ownedStarshipIds) ? parsed.ownedStarshipIds : [],
    unlockedMilestoneIds: Array.isArray(parsed.unlockedMilestoneIds)
      ? parsed.unlockedMilestoneIds
      : [],
    ownedUniqueGear: Array.isArray(parsed.ownedUniqueGear) ? parsed.ownedUniqueGear : [],
    learnedForcePowerIds: Array.isArray(parsed.learnedForcePowerIds)
      ? parsed.learnedForcePowerIds
      : [],
    triggeredTransitions: Array.isArray(parsed.triggeredTransitions)
      ? parsed.triggeredTransitions
      : [],
    pendingTransitionId: parsed.pendingTransitionId ?? null,
    pendingCareerMilestoneId: parsed.pendingCareerMilestoneId ?? null,
    pendingProceduralEvent: parsed.pendingProceduralEvent ?? null,
    pendingPromotionOffer: parsed.pendingPromotionOffer ?? null,
    prison: parsed.prison ?? null,
    criminalRecord: typeof parsed.criminalRecord === 'number' ? parsed.criminalRecord : 0,
    politicalCorruption:
      typeof parsed.politicalCorruption === 'number' ? parsed.politicalCorruption : 0,
    politicalPromotionBoost:
      typeof parsed.politicalPromotionBoost === 'number' ? parsed.politicalPromotionBoost : 0,
    galactic_heat: typeof parsed.galactic_heat === 'number' ? parsed.galactic_heat : 0,
    activities_this_year:
      parsed.activities_this_year &&
      typeof parsed.activities_this_year === 'object' &&
      !Array.isArray(parsed.activities_this_year)
        ? parsed.activities_this_year
        : {},
    generation: typeof parsed.generation === 'number' && parsed.generation >= 1 ? parsed.generation : 1,
    dynastyName:
      typeof parsed.dynastyName === 'string' && parsed.dynastyName.trim().length > 0
        ? parsed.dynastyName
        : extractDynastySurname(parsed.name ?? 'Citizen'),
    parentSummary: parsed.parentSummary ?? null,
    familyPrologue: parsed.familyPrologue,
    familyStructure: parsed.familyStructure,
    careerHistory: upgradedCareerHistory,
    highestRankTier: Math.max(
      1,
      holdsAltSovereign ? 15 : 1,
      typeof parsed.highestRankTier === 'number' ? parsed.highestRankTier : 1,
      ...upgradedCareerHistory.map((e) => (typeof e?.rankTier === 'number' ? e.rankTier : 1))
    ),
    retirement: parsed.retirement ?? null,
    minigameStats: parsed.minigameStats ?? emptyMinigameStats(),
    galacticState: upgradedGalacticState,
    rivals: Array.isArray(parsed.rivals) ? parsed.rivals : [],
    shipCrew: Array.isArray(parsed.shipCrew) ? parsed.shipCrew : [],
    activeStoryArcs: Array.isArray(parsed.activeStoryArcs) ? parsed.activeStoryArcs : [],
    completedStoryArcIds: Array.isArray(parsed.completedStoryArcIds) ? parsed.completedStoryArcIds : [],
    heirloomId: parsed.heirloomId ?? null,
    statProfile: parsed.statProfile,
    statProgress:
      parsed.statProgress && typeof parsed.statProgress === 'object' ? parsed.statProgress : {},
    housingTierId: parsed.housingTierId ?? 'spacer_berth',
    dailyLife: parsed.dailyLife
      ? ensureDailyLifeState(parsed as CharacterState)
      : undefined,
    frontier: parsed.frontier
      ? ensureFrontierState(parsed as CharacterState)
      : undefined,
    youthTrackId: parsed.youthTrackId ?? null,
    activeInjury: parsed.activeInjury ?? null,
    mythicActionsUsedThisYear: Array.isArray(parsed.mythicActionsUsedThisYear)
      ? parsed.mythicActionsUsedThisYear
      : [],
    sovereigntyActionsUsedThisYear: Array.isArray(parsed.sovereigntyActionsUsedThisYear)
      ? parsed.sovereigntyActionsUsedThisYear
      : [],
    sovereigntyActionCooldowns:
      parsed.sovereigntyActionCooldowns &&
      typeof parsed.sovereigntyActionCooldowns === 'object' &&
      !Array.isArray(parsed.sovereigntyActionCooldowns)
        ? parsed.sovereigntyActionCooldowns
        : {},
    world: restoreWorld(parsed.world),
    destinies: restoreDestinies(parsed.destinies),
    lastLight: restoreRescue(parsed.lastLight),
    legends: restoreLegends(parsed.legends, parsed.age),
    farshore: restoreSector(parsed.farshore),
    winds: storedWinds(parsed.winds),
    fieldHistory: restoreHistory(parsed.fieldHistory),
    apprenticeship: schoolFor(parsed as CharacterState) && Number.isInteger(parsed.apprenticeship?.year) ?
      parsed.apprenticeship : undefined,
    lastBudget: parsed.lastBudget && [parsed.lastBudget.year,parsed.lastBudget.expected,parsed.lastBudget.actual,
      parsed.lastBudget.recurring,parsed.lastBudget.shipment,parsed.lastBudget.events].every(Number.isFinite) ? parsed.lastBudget : undefined,
    beacon: readBeacon(parsed.beacon),
    homecoming: readHome(parsed.homecoming),
    mail: loadMail(parsed.mail),
    serviceRecord: restoreServiceRecord(parsed.serviceRecord),
    militaryCombat: ensureMilitaryCombatState(parsed.militaryCombat),
    commandState: parsed.commandState
      ? ensureCommandHierarchyState(parsed as CharacterState)
      : undefined,
    debtState: ensureDebtState({ debtState: parsed.debtState }),
    underworldNetwork: parsed.underworldNetwork
      ? ensureUnderworldSmugglingState(parsed as CharacterState)
      : undefined,
    loreMastery: sanitizeLoreMasteryState(parsed.loreMastery),
    decisionRipples: sanitizeDecisionRipples(parsed.decisionRipples),
    electionState: ensureElectionState({ electionState: parsed.electionState }),
    lastingScars: Array.isArray(parsed.lastingScars) ? parsed.lastingScars : undefined,
    pendingCourtMartial: parsed.pendingCourtMartial ?? null,
    pendingAssetBuybacks: Array.isArray(parsed.pendingAssetBuybacks)
      ? parsed.pendingAssetBuybacks
      : undefined,
    outerRimAlias: parsed.outerRimAlias ?? null,
    activeMarriagePact: parsed.activeMarriagePact ?? null,
    forceChildDecisions:
      parsed.forceChildDecisions && typeof parsed.forceChildDecisions === 'object'
        ? parsed.forceChildDecisions
        : undefined,
    senateCoalitionMeasures: Array.isArray(parsed.senateCoalitionMeasures)
      ? parsed.senateCoalitionMeasures
      : undefined,
    expansionPackState: parsed.expansionPackState,
    eraPrologueDecisions:
      parsed.eraPrologueDecisions && typeof parsed.eraPrologueDecisions === 'object'
        ? parsed.eraPrologueDecisions
        : undefined,
    pinnedTodayGoalId: parsed.pinnedTodayGoalId ?? null,
    relationships: Array.isArray(parsed.relationships)
      ? parsed.relationships
          .filter((r): r is NonNullable<typeof r> => Boolean(r) && typeof r === 'object')
          .map((r, idx) => ({
            ...r,
            id: typeof r.id === 'string' && r.id ? r.id : `rel_migrated_${idx}`,
            name: typeof r.name === 'string' && r.name ? r.name : 'Galactic Contact',
            role: typeof r.role === 'string' && r.role ? r.role : 'Acquaintance',
            species: typeof r.species === 'string' && r.species ? r.species : 'Human',
            affinity: typeof r.affinity === 'number' && Number.isFinite(r.affinity) ? r.affinity : 50,
          }))
      : [],
    chronicle: Array.isArray(parsed.chronicle)
      ? dedupeChronicleEntries(parsed.chronicle)
      : [],
  };
  if (hasRecordedBactaRecovery(restored)) restored.activeInjury = null;
  restored.spouseCareer = getSpouseCareerInfo(restored);
  const sanitizedAp = sanitizeApStateForLoad(restored);
  restored.annualApLedger = sanitizedAp.annualApLedger;
  restored.maxActionsPerYear = sanitizedAp.maxActionsPerYear;
  restored.actionsRemaining = sanitizedAp.actionsRemaining;
  registerProceduralStateContent(restored);
  registerElectedOfficeJobFromState(restored);
  // Defensive recovery: if a legacy save has a pending procedural event ID that no longer exists
  // in the in-memory registry (e.g. saved before pendingProceduralEvent persistence), clear it so
  // the player is never permanently soft-locked behind an unresolvable alert.
  if (
    restored.pendingEventId &&
    (restored.pendingEventId.startsWith('proc_') ||
      restored.pendingEventId.startsWith('story_') ||
      restored.pendingEventId.startsWith('reactive_') ||
      restored.pendingEventId === JEDI_YOUNGLING_CONFIG.eventId) &&
    !getRegisteredProceduralEvent(restored.pendingEventId)
  ) {
    restored.pendingEventId = null;
    restored.pendingProceduralEvent = null;
  }
  return enforceAttributeHardCaps(restored);
}

export function saveGameState(state: CharacterState, slotId?: SaveSlotId): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    saveCharacterToSlot(state, slotId ?? getActiveSaveSlotId());
    return true;
  } catch {
    return false;
  }
}

export function loadGameState(slotId?: SaveSlotId): CharacterState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const rawFromSlot = loadRawStateFromSlot(slotId ?? getActiveSaveSlotId());
    if (rawFromSlot) {
      return migrateCharacterState(rawFromSlot);
    }
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CharacterState>;
    return migrateCharacterState(parsed);
  } catch {
    return null;
  }
}

export function importGameStateFromJson(
  rawJson: string,
  targetSlotId?: SaveSlotId
): { success: boolean; state: CharacterState | null; message: string } {
  const parsed = parseImportedSaveJson(rawJson);
  if (!parsed.success || !parsed.state) {
    return { success: false, state: null, message: parsed.error ?? 'Import failed.' };
  }
  const migrated = migrateCharacterState(parsed.state);
  if (!migrated) {
    return { success: false, state: null, message: 'Save file version or structure is incompatible.' };
  }
  saveGameState(migrated, targetSlotId ?? getActiveSaveSlotId());
  return {
    success: true,
    state: migrated,
    message: `Imported ${migrated.name} into ${(targetSlotId ?? getActiveSaveSlotId()).replace('_', ' ').toUpperCase()}.`,
  };
}

export function getActivityById(
  catalog: GameCatalog,
  activityId: string | null | undefined
): ActivityData | undefined {
  if (!activityId) return undefined;
  return (catalog.activities ?? []).find((a) => a.id === activityId);
}

export function formatPlanetServiceLabel(serviceTag: string): string {
  return serviceTag
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function getPlanetsWithService(
  catalog: GameCatalog,
  serviceTag: string
): PlanetData[] {
  return (catalog.planets ?? []).filter((p) => p.available_services.includes(serviceTag));
}

/**
 * Evaluates whether the character can perform a BitLife-style activity from `data/activities.json`,
 * verifying yearly usage cap (`activities_this_year`), credits, age gate, and current planet services.
 */
export function checkGalacticActivityEligibility(
  state: CharacterState,
  activity: ActivityData,
  catalog: GameCatalog
): ActivityEligibilityResult {
  const reasons: string[] = [];
  const currentPlanet = getCurrentPlanet(state, catalog);
  const currentPlanetName = currentPlanet?.name ?? state.homeworld;
  const usedThisYear = (state.activities_this_year ?? {})[activity.id] ?? 0;
  const maxPerYear = Math.max(1, activity.max_per_year);
  const completedThisYear = usedThisYear >= maxPerYear;

  const serviceAvailable =
    !activity.required_service ||
    Boolean(currentPlanet?.available_services.includes(activity.required_service));
  const missingService = serviceAvailable ? null : activity.required_service;

  const minAge = activity.min_age ?? 0;
  const maxAge = activity.max_age;
  const ageLocked = state.age < minAge || (typeof maxAge === 'number' && state.age > maxAge);
  const insufficientCredits = activity.cost > 0 && state.credits < activity.cost;

  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    reasons.push('Resolve active galactic alert first');
  }
  if (completedThisYear) {
    reasons.push(`Completed for this year (${usedThisYear}/${maxPerYear}) — resets on Age Up`);
  }
  if (state.age < minAge) reasons.push(`Unlocks at Age ${minAge}+`);
  if (typeof maxAge === 'number' && state.age > maxAge) {
    reasons.push(`Youth-only (Ages ${minAge}–${maxAge})`);
  }
  if (!serviceAvailable && missingService) {
    reasons.push(
      `Requires ${formatPlanetServiceLabel(missingService)} (unavailable on ${currentPlanetName})`
    );
  }
  if (insufficientCredits) {
    reasons.push(`Need ${activity.cost.toLocaleString()} credits`);
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    completedThisYear,
    usedThisYear,
    maxPerYear,
    serviceAvailable,
    missingService,
    currentPlanetName,
    ageLocked,
    insufficientCredits,
  };
}

/**
 * Performs a BitLife-style yearly activity from `data/activities.json`:
 * - Verifies credits, current planet `available_services`, and `activities_this_year` cap
 * - Resolves gambling wagers (Sabacc/Pazaak, Podraces/Swoops, Dejarik, Contraband Fencing)
 * - Resolves `risk_chance` rolls (cantina brawls, training injuries, cybernetic rejection, forgery arrest)
 * - Applies stat, Force alignment, faction reputation, minor-rivalry clear, and `galactic_heat` changes
 * - Logs a concise Star Wars narrative entry to the chronicle and auto-saves to `localStorage`
 */
export function performActivity(
  state: CharacterState,
  activityId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  options: { deferSave?: boolean } = {}
): PerformActivityResult {
  const activity = getActivityById(catalog, activityId);
  if (!activity) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Activity not found in galactic registry.',
    };
  }

  const check = checkGalacticActivityEligibility(state, activity, catalog);
  if (!check.eligible) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: check.reasons[0] ?? 'Activity currently unavailable.',
    };
  }

  const currentPlanet = getCurrentPlanet(state, catalog);
  const planetName = currentPlanet?.name ?? state.homeworld;
  const activeFaction = getFactionById(catalog, state.factionId);
  const facName = activeFaction?.shortName ?? state.factionId;

  const nextUsedMap: Record<string, number> = {
    ...(state.activities_this_year ?? {}),
    [activity.id]: check.usedThisYear + 1,
  };

  let credits = state.credits - activity.cost;
  let health = state.stats.health;
  let morale = state.stats.morale;
  let intellect = state.stats.intellect;
  let combat = state.stats.combat;
  let charisma = state.stats.charisma;
  let forceLevel = state.forceLevel;
  let forceAlignment = state.forceAlignment;
  let statProgress = { ...(state.statProgress ?? {}) };
  let galacticHeat = clamp(state.galactic_heat ?? 0, 0, 100);
  const nextRep = { ...state.factionRep };

  const applyActScaled = (mods: StatModifiers, forceAlignDelta = 0, minHealth = 5) => {
    const res = applyScaledStatMods(
      {
        ...state,
        stats: { health, morale, intellect, combat, charisma },
        forceLevel,
        forceAlignment,
        statProgress,
      },
      mods,
      forceAlignDelta,
      { minHealth }
    );
    health = res.stats.health;
    morale = res.stats.morale;
    intellect = res.stats.intellect;
    combat = res.stats.combat;
    charisma = res.stats.charisma;
    forceLevel = res.forceLevel;
    forceAlignment = res.forceAlignment;
    statProgress = res.statProgress;
    return res.applied;
  };

  const fx = activity.stat_effects ?? {};
  let outcome: PerformActivityResult['outcome'] = 'success';
  let logType: ChronicleEntry['type'] = 'life';
  let logTitle = activity.name;
  let logBody = '';
  let message = '';
  let triggerArrest = false;

  const riskTriggered = activity.risk_chance > 0 && rng() * 100 < activity.risk_chance;

  if (activity.gambling) {
    const g = activity.gambling;
    const relevantStat = state.stats[g.stat] ?? 40;
    const bonus =
      getMilestonePassiveBonusTotal(state, 'all_checks') +
      getForcePowerPassiveBonusTotal(state, catalog, 'all_checks') +
      (g.stat === 'intellect'
        ? getForcePowerPassiveBonusTotal(state, catalog, 'intellect_check')
        : g.stat === 'charisma'
          ? getForcePowerPassiveBonusTotal(state, catalog, 'diplomacy_check')
          : 0);
    const baseWinChance =
      g.type === 'podrace'
        ? 34
        : g.type === 'fence'
          ? 56
          : g.type === 'dejarik'
            ? 54
            : 46;
    const winChance = clamp(baseWinChance + Math.round((relevantStat + bonus - 45) * 0.45), 18, 82);
    const won = rng() * 100 < winChance;

    if (won) {
      const payout =
        g.min_payout + Math.floor(rng() * Math.max(1, g.max_payout - g.min_payout + 1));
      credits += payout;
      const netProfit = payout - activity.cost;
      applyActScaled({
        morale: fx.morale ?? 6,
        intellect: fx.intellect ?? 0,
        charisma: fx.charisma ?? 0,
        combat: fx.combat ?? 0,
      });
      if (fx.galactic_heat) {
        galacticHeat = clamp(galacticHeat + fx.galactic_heat, 0, 100);
      }
      outcome = 'win';
      logTitle = `${activity.name} — Big Win on ${planetName}`;
      logBody =
        g.type === 'podrace'
          ? `Your favored podracer screamed across the finish canyon! Collected ${payout.toLocaleString()} credits (+${netProfit.toLocaleString()} cr net profit).`
          : g.type === 'fence'
            ? `Moved the unmarked salvage through ${planetName}'s shadow brokers for ${payout.toLocaleString()} credits (+${netProfit.toLocaleString()} cr net; Heat now ${galacticHeat}%).`
            : `Outplayed the table on ${planetName} and swept the pot for ${payout.toLocaleString()} credits (+${netProfit.toLocaleString()} cr net)!`;
      message = `${activity.name}: Won ${payout.toLocaleString()} cr (+${netProfit.toLocaleString()} cr profit)!`;
    } else if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      morale = clamp(morale - 6, 0, 100);
      if (g.type === 'fence') {
        galacticHeat = clamp(galacticHeat + 22, 0, 100);
        health = clamp(health - 8, 5, 100);
        logTitle = `${activity.name} — Customs Ambush!`;
        logBody = `Sector customs raided the ${planetName} drop point! You ditched the cargo and lost your ${activity.cost.toLocaleString()} cr stake (-8 Health, Galactic Heat ${galacticHeat}%).`;
        message = `Customs raid on ${planetName}! Lost ${activity.cost.toLocaleString()} cr (-8 Health, Heat ${galacticHeat}%).`;
      } else {
        health = clamp(health - 10, 5, 100);
        galacticHeat = clamp(galacticHeat + 8, 0, 100);
        logTitle = `${activity.name} — Cantina Brawl!`;
        logBody = `Your wager went bust on ${planetName} and a bruised Trandoshan accused you of skimming the pot. Took -10 Health in the brawl and lost ${activity.cost.toLocaleString()} cr.`;
        message = `Lost ${activity.cost.toLocaleString()} cr and caught in a cantina brawl (-10 Health, +8 Heat)!`;
      }
    } else {
      outcome = 'loss';
      morale = clamp(morale - 4, 0, 100);
      if (fx.galactic_heat && fx.galactic_heat > 0) {
        galacticHeat = clamp(galacticHeat + Math.round(fx.galactic_heat * 0.5), 0, 100);
      }
      logTitle = `${activity.name} — Tough Break`;
      logBody = `Luck turned cold on ${planetName}. Walked away down ${activity.cost.toLocaleString()} credits without incident.`;
      message = `${activity.name}: Lost your ${activity.cost.toLocaleString()} cr wager on ${planetName}.`;
    }
  } else if (activity.id === 'act_forge_identity') {
    if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      galacticHeat = clamp(galacticHeat + 15, 0, 100);
      morale = clamp(morale - 12, 0, 100);
      triggerArrest = true;
      logTitle = `Identity Forgery Sting on ${planetName}!`;
      logBody = `The black-market slicer on ${planetName} was an undercover sector informant! Security forces seized your ${activity.cost.toLocaleString()} cr and placed you under arrest.`;
      message = `Forgery sting on ${planetName}! Arrested for biometric chain-code fraud.`;
    } else {
      galacticHeat = clamp(galacticHeat + (fx.galactic_heat ?? -45), 0, 100);
      let clearedCount = 0;
      if (fx.clear_minor_rivalries) {
        for (const [fid, repVal] of Object.entries(nextRep)) {
          if (fid !== state.factionId && repVal < 0 && repVal >= -45) {
            nextRep[fid] = 0;
            clearedCount += 1;
          }
        }
      }
      logTitle = `New Biometric Chain-Code Forged`;
      logBody = `Acquired spotless forged transit papers in ${planetName}'s underground. Galactic Heat plunged to ${galacticHeat}%${
        clearedCount > 0
          ? ` and ${clearedCount} minor faction rivalr${clearedCount === 1 ? 'y was' : 'ies were'} wiped clean`
          : ''
      }.`;
      message = `Forged clean identity papers! Galactic Heat ${galacticHeat}%${
        clearedCount > 0 ? ` · ${clearedCount} minor rivalries cleared` : ''
      }.`;
    }
  } else if (activity.id === 'act_install_cybernetics') {
    if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      const applied = applyActScaled(
        {
          combat: Math.ceil((fx.combat ?? 10) * 0.5),
          intellect: Math.ceil((fx.intellect ?? 6) * 0.5),
          health: -14,
          morale: -5,
        },
        0,
        5
      );
      logTitle = `Cybernetic Augmentation — Neural Rejection`;
      logBody = `The black-market mod-doc on ${planetName} hit nerve scar tissue during surgery (-14 Health), though partial implants yielded +${applied.combat} Combat and +${applied.intellect} Intellect.`;
      message = `Surgical complication (-14 Health), partial cybernetics yielded +${applied.combat} Combat & +${applied.intellect} Intellect.`;
    } else {
      const applied = applyActScaled(
        {
          combat: fx.combat ?? 10,
          intellect: fx.intellect ?? 6,
          health: fx.health ?? -4,
          morale: 5,
        },
        0,
        5
      );
      logTitle = `Cybernetics Installed on ${planetName}`;
      logBody = `A master mod-artist integrated military ocular targeting and a neural co-processor (+${applied.combat} Combat, +${applied.intellect} Intellect, -4 Health recovery strain).`;
      message = `Cybernetics online! Combat +${applied.combat}, Intellect +${applied.intellect}.`;
    }
  } else if (activity.id === 'act_hit_cantina') {
    if (riskTriggered) {
      outcome = 'risk';
      logType = 'warning';
      health = clamp(health - 8, 5, 100);
      galacticHeat = clamp(galacticHeat + 6, 0, 100);
      morale = clamp(morale + 2, 0, 100);
      logTitle = `Rowdy Night at the ${planetName} Cantina`;
      logBody = `A spilled Corellian whiskey escalated into a chair-throwing scuffle (-8 Health, +6 Heat), though you still blew off steam.`;
      message = `Cantina night turned into a scuffle (-8 Health, +6 Heat).`;
    } else {
      const applied = applyActScaled({
        morale: fx.morale ?? 12,
        charisma: fx.charisma ?? 4,
      });
      const gotTip = rng() < 0.48;
      if (gotTip) {
        const repBonus = (fx.faction_rep ?? 4) + 5;
        nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repBonus, -100, 100);
        credits += 450;
        logTitle = `Cantina Rumor & Faction Tip — ${planetName}`;
        logBody = `While sharing drinks at a bustling ${planetName} cantina, an off-duty scout passed you a hot sector tip! +${repBonus} ${facName} Rep, +450 cr finder's fee, +${applied.morale} Morale, +${applied.charisma} Charisma.`;
        message = `Great night at the cantina! Overheard a faction tip (+${repBonus} ${facName} Rep, +450 cr, +${applied.morale} Morale).`;
      } else {
        nextRep[state.factionId] = clamp(
          (nextRep[state.factionId] ?? 0) + (fx.faction_rep ?? 4),
          -100,
          100
        );
        logTitle = `Social Night at the ${planetName} Cantina`;
        logBody = `Unwound to live jizz music and spacer banter on ${planetName}. Morale +${applied.morale}, Charisma +${applied.charisma}, ${facName} Rep +${fx.faction_rep ?? 4}.`;
        message = `Hit the cantina on ${planetName}: Morale +${applied.morale}, Charisma +${applied.charisma}.`;
      }
    }
  } else if (activity.id === 'act_blaster_combat_sim' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    const applied = applyActScaled({ combat: 3, health: -8 }, 0, 5);
    logTitle = `Combat Sim Training Bruise`;
    logBody = `Took an overpowered stun bolt to the ribs during live-fire drills (-8 Health), sharpening your reflexes (+${applied.combat} Combat).`;
    message = `Minor training injury in the combat sim (-8 Health, +${applied.combat} Combat).`;
  } else if (activity.id === 'act_medbay_bacta' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    health = clamp(health + 12, 1, 100);
    morale = clamp(morale + 1, 0, 100);
    logTitle = `Bacta Tank Mild Reaction`;
    logBody = `Experienced mild synthetic-bacta chills in the ${planetName} med-bay, recovering +12 Health instead of a full flush.`;
    message = `Mild bacta reaction — restored +12 Health on ${planetName}.`;
  } else if (activity.id === 'act_scrub_transponder' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    galacticHeat = clamp(galacticHeat - 10, 0, 100);
    logTitle = `Partial Transponder Scrub`;
    logBody = `Patrol probes interrupted your dockyard slicer mid-wipe. Galactic Heat dropped modestly to ${galacticHeat}%.`;
    message = `Patrol sweep cut the scrub short — Galactic Heat down to ${galacticHeat}%.`;
  } else if (activity.id === 'act_coruscant_opera' && riskTriggered) {
    outcome = 'risk';
    logType = 'warning';
    const applied = applyActScaled({ charisma: 2, morale: -4 });
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + 4, -100, 100);
    logTitle = `Diplomatic Faux Pas at the Gala`;
    logBody = `You misaddressed a Core World dignitary during intermission (-4 Morale), though networking still netted +${applied.charisma} Charisma and +4 ${facName} Rep.`;
    message = `Awkward moment at the Opera Gala (+${applied.charisma} Charisma, +4 ${facName} Rep, -4 Morale).`;
  } else {
    // Clean standard resolution for Mind & Body, Underworld & Heat, and Social & Status activities
    const nexusBonus = state.forceSensitive && fx.forceLevel && currentPlanet?.force_nexus ? 3 : 0;
    const rawForce = state.forceSensitive && fx.forceLevel ? fx.forceLevel + nexusBonus : 0;
    const applied = applyActScaled(
      {
        health: (fx.health ?? 0) + (riskTriggered && activity.id === 'act_refugee_aid' ? -5 : 0),
        morale: fx.morale ?? 0,
        intellect: fx.intellect ?? 0,
        combat: fx.combat ?? 0,
        charisma: fx.charisma ?? 0,
        forceLevel: rawForce,
        forceAlignment: state.forceSensitive ? (fx.forceAlignment ?? 0) : 0,
      },
      0,
      1
    );

    if (fx.galactic_heat) {
      galacticHeat = clamp(galacticHeat + fx.galactic_heat, 0, 100);
    }
    if (riskTriggered && activity.id === 'act_holonet_study') {
      galacticHeat = clamp(galacticHeat + 4, 0, 100);
    }
    if (fx.faction_rep) {
      nextRep[state.factionId] = clamp(
        (nextRep[state.factionId] ?? 0) + fx.faction_rep,
        -100,
        100
      );
    }

    let clearedCount = 0;
    if (fx.clear_minor_rivalries) {
      for (const [fid, repVal] of Object.entries(nextRep)) {
        if (fid !== state.factionId && repVal < 0 && repVal >= -45) {
          nextRep[fid] = 0;
          clearedCount += 1;
        }
      }
    }

    let forceNote = '';
    if (state.forceSensitive) {
      if (fx.forceLevel) {
        forceNote += ` Force +${applied.forceLevel}${nexusBonus > 0 ? ` (${planetName} Nexus)` : ''}.`;
      }
      if (fx.forceAlignment) {
        forceNote +=
          fx.forceAlignment > 0
            ? ` Light Side +${fx.forceAlignment}.`
            : ` Dark Side +${Math.abs(fx.forceAlignment)}.`;
      }
    }

    const parts: string[] = [];
    if (applied.health) parts.push(`${applied.health > 0 ? '+' : ''}${applied.health} Health`);
    if (applied.morale) parts.push(`+${applied.morale} Morale`);
    if (fx.intellect) {
      parts.push(applied.intellect > 0 ? `+${applied.intellect} Intellect` : '+0 Intellect (Cap)');
    }
    if (fx.combat) {
      parts.push(applied.combat > 0 ? `+${applied.combat} Combat` : '+0 Combat (Cap)');
    }
    if (fx.charisma) {
      parts.push(applied.charisma > 0 ? `+${applied.charisma} Charisma` : '+0 Charisma (Cap)');
    }
    if (fx.faction_rep) parts.push(`+${fx.faction_rep} ${facName} Rep`);
    if (fx.galactic_heat) {
      parts.push(`${fx.galactic_heat > 0 ? '+' : ''}${fx.galactic_heat} Heat`);
    }
    if (clearedCount > 0) {
      parts.push(`${clearedCount} minor rivalr${clearedCount === 1 ? 'y' : 'ies'} cleared`);
    }
    const effectSummary = parts.join(', ');
    logTitle = `${activity.name} — ${planetName}`;
    const description = activity.id === 'act_medbay_bacta'
      ? 'Completed a full bacta tank session.'
      : activity.description;
    logBody = `${description} (${effectSummary || 'Completed'}.${forceNote})`;
    message = `${activity.name} completed! ${effectSummary}${forceNote}`;
  }

  const isBacta = activity.id === 'act_medbay_bacta';
  if (isBacta && state.activeInjury) {
    const recovery = bactaRecoveryNote(state);
    logBody += recovery;
    message += recovery;
    if (health <= 28) message += ` Health remains critical at ${health}/100.`;
  }

  let riskCreditsLoss = 0;
  if (!activity.gambling && riskTriggered && (activity.risk_credits_loss ?? 0) > 0) {
    riskCreditsLoss = activity.risk_credits_loss ?? 0;
    credits -= riskCreditsLoss;
    outcome = 'risk';
    logType = 'warning';
    if (!logTitle.includes('— Unexpected Expense') && logTitle === `${activity.name} — ${planetName}`) {
      logTitle = `${activity.name} — Unexpected Expense on ${planetName}`;
    }
    logBody = `${logBody} Surprise setback cost an extra -${riskCreditsLoss.toLocaleString()} cr.`;
    message = `${message} (-${riskCreditsLoss.toLocaleString()} cr surprise loss)`;
  }

  const prevDebtState = ensureDebtState(state);
  const sinkLossIncrement =
    riskCreditsLoss +
    (activity.gambling && (outcome === 'loss' || outcome === 'risk') && credits < state.credits
      ? state.credits - credits
      : 0);

  const entry: ChronicleEntry = {
    id: makeLogId('gact', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: logType,
    title: logTitle,
    body: logBody,
  };

  let nextState: CharacterState = {
    ...state,
    credits,
    peakCredits: Math.max(state.peakCredits, credits),
    factionRep: nextRep,
    stats: { health, morale, intellect, combat, charisma },
    statProgress,
    forceLevel,
    forceAlignment,
    galactic_heat: galacticHeat,
    activeInjury: isBacta ? null : state.activeInjury,
    activities_this_year: nextUsedMap,
    debtState:
      sinkLossIncrement > 0
        ? {
            ...prevDebtState,
            totalCreditsLostToSinks: prevDebtState.totalCreditsLostToSinks + sinkLossIncrement,
          }
        : prevDebtState,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  if (triggerArrest) {
    nextState = incarcerateCharacter(
      nextState,
      1,
      'Biometric Chain-Code Forgery Sting',
      catalog
    );
  }

  // Composite turns commit once, after AP and training fees have been applied.
  if (!options.deferSave) saveGameState(nextState);

  return {
    state: nextState,
    success: true,
    outcome,
    message,
    creditsDelta: credits - state.credits,
  };
}

export function clearGameState(): void {
  try {
    deleteSaveSlot(getActiveSaveSlotId());
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage clear failures
  }
}

// ============================================================================
// FAMILY, CHILDREN & DYNASTY CONTINUATION ("PLAY AS YOUR CHILD")
// ============================================================================

// Family creation, child heir succession, and will reconciliation live in ./dynastySuccession.



// ============================================================================
// EXPANSION SYSTEMS: BITLIFE, SHOP SELLING, PETS, EDUCATION, EXCHANGE,
// DEEP CRIME & PRISON, ENDGAME MEGASTRUCTURES & LIFE RIBBONS
// ============================================================================

export function sellAsset(
  state: CharacterState,
  assetId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string; salePrice: number } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot sell assets right now.', salePrice: 0 };
  }
  if (!state.ownedAssetIds.includes(assetId)) {
    return { state, success: false, message: 'You do not own this asset.', salePrice: 0 };
  }
  const asset = catalog.life.assets.find((a) => a.id === assetId);
  if (!asset || asset.price <= 0) {
    return { state, success: false, message: 'Basic quarters cannot be sold.', salePrice: 0 };
  }
  const salePrice = Math.round(asset.price * 0.72);
  const nextCredits = state.credits + salePrice;
  const entry: ChronicleEntry = {
    id: makeLogId('sell_asset', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Sold Asset: ${asset.name}`,
    body: `Liquidated ${asset.name} on the sector exchange for ${salePrice.toLocaleString()} credits.`,
  };
  return {
    success: true,
    salePrice,
    message: `Sold ${asset.name} for +${salePrice.toLocaleString()} cr.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      ownedAssetIds: state.ownedAssetIds.filter((id) => id !== assetId),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function adoptPet(
  state: CharacterState,
  petTemplateId: string,
  catalog: GameCatalog,
  customName?: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot adopt a companion right now.' };
  }
  const tpl = (catalog.life.pets ?? []).find((p) => p.id === petTemplateId);
  if (!tpl) {
    return { state, success: false, message: 'Pet species not found.' };
  }
  const petGate = checkPetAdoptionAccess(tpl, state.age);
  if (!petGate.allowed) {
    return { state, success: false, message: petGate.reason! };
  }
  const currentPets = state.ownedPets ?? [];
  if (currentPets.length >= 6) {
    return { state, success: false, message: 'Maximum of 6 galactic pets/droids reached.' };
  }
  if (state.credits < tpl.price) {
    return { state, success: false, message: `Requires ${tpl.price.toLocaleString()} credits.` };
  }
  const petName = customName?.trim() || tpl.name;
  const record: OwnedPetRecord = {
    id: `pet_${tpl.id}_${Date.now().toString(36)}_${currentPets.length}`,
    templateId: tpl.id,
    name: petName,
    species: tpl.species,
    age: 1,
    maxLifespan: tpl.lifespan,
    happiness: 85,
    health: 95,
    annualUpkeep: tpl.annualUpkeep,
    moraleBonus: tpl.moraleBonus,
    combatBonus: tpl.combatBonus,
  };
  const entry: ChronicleEntry = {
    id: makeLogId('adopt_pet', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Adopted ${petName}`,
    body: `Welcomed a ${tpl.name} (${tpl.species}) into your crew for ${tpl.price.toLocaleString()} credits.`,
  };
  const petAdoptVitals = applyScaledStatMods(state, {
    morale: tpl.moraleBonus,
    combat: Math.min(4, tpl.combatBonus),
  });
  const adoptedState: CharacterState = {
    ...state,
    credits: state.credits - tpl.price,
    ownedPets: [...currentPets, record],
    stats: petAdoptVitals.stats,
    statProgress: petAdoptVitals.statProgress,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
  adoptedState.unlockedRibbonIds = evaluateLifeRibbons(adoptedState, catalog).unlockedRibbonIds;
  return {
    success: true,
    message: `Adopted ${petName}! +${tpl.moraleBonus} Morale.`,
    state: adoptedState,
  };
}

export function interactWithPet(
  state: CharacterState,
  petId: string,
  action: 'play' | 'train' | 'treat'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable right now.' };
  }
  const apPet = spendActionPoint(state, `pet:${action}:${petId}`);
  if (!apPet.allowed) {
    return { state, success: false, message: apPet.message };
  }
  const pets = state.ownedPets ?? [];
  const target = pets.find((p) => p.id === petId);
  if (!target) {
    return { state, success: false, message: 'Pet not found.' };
  }
  const cost = action === 'treat' ? 180 : 0;
  if (state.credits < cost) {
    return { state, success: false, message: `Requires ${cost} credits.` };
  }
  const updated = pets.map((p) => {
    if (p.id !== petId) return p;
    if (action === 'play') return { ...p, happiness: clamp(p.happiness + 18, 0, 100) };
    if (action === 'train') return { ...p, happiness: clamp(p.happiness + 8, 0, 100), combatBonus: p.combatBonus + 1 };
    return { ...p, health: 100, happiness: clamp(p.happiness + 10, 0, 100) };
  });
  const moraleGain = action === 'play' ? 6 : action === 'treat' ? 4 : 3;
  const combatGain = action === 'train' ? 3 : 0;
  const petTrainVitals = applyScaledStatMods(apPet.state, {
    morale: scaleRewardByMultiplier(moraleGain, apPet.multiplier),
    combat: combatGain > 0 ? Math.max(1, scaleRewardByMultiplier(combatGain, apPet.multiplier)) : 0,
  });
  return {
    success: true,
    message:
      action === 'play'
        ? `Played with ${target.name}! (+${moraleGain} Morale)`
        : action === 'train'
          ? `Trained ${target.name}! (${petTrainVitals.applied.combat > 0 ? `+${petTrainVitals.applied.combat} Combat, ` : ''}+${moraleGain} Morale)`
          : `${target.name} received a full med-bay checkup!`,
    state: {
      ...apPet.state,
      credits: state.credits - cost,
      ownedPets: updated,
      stats: petTrainVitals.stats,
      statProgress: petTrainVitals.statProgress,
    },
  };
}

export function getEducationSalaryMultiplier(state: CharacterState, catalog: GameCatalog): number {
  const done = state.completedEducationIds ?? [];
  if (done.length === 0) return 1;
  let pct = 0;
  for (const id of done) {
    const prog = (catalog.life.educationPrograms ?? []).find((p) => p.id === id);
    if (prog) pct += prog.salaryBonusPct;
  }
  return 1 + Math.min(1.2, pct / 100);
}

export function enrollEducation(
  state: CharacterState,
  programId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot enroll while incarcerated.' };
  }
  if (state.activeEducation) {
    return {
      state,
      success: false,
      message: `Already enrolled in ${state.activeEducation.programName} (${state.activeEducation.yearsRemaining} yr left).`,
    };
  }
  const prog = (catalog.life.educationPrograms ?? []).find((p) => p.id === programId);
  if (!prog) {
    return { state, success: false, message: 'Education program not found.' };
  }
  if ((state.completedEducationIds ?? []).includes(prog.id)) {
    return { state, success: false, message: 'Degree already earned.' };
  }
  if (state.age < prog.minAge) {
    return { state, success: false, message: `Requires age ${prog.minAge}+.` };
  }
  if (prog.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity.' };
  }
  if (state.credits < prog.cost) {
    return { state, success: false, message: `Tuition requires ${prog.cost.toLocaleString()} cr.` };
  }
  const entry: ChronicleEntry = {
    id: makeLogId('edu_enroll', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Enrolled: ${prog.name}`,
    body: `Paid ${prog.cost.toLocaleString()} credits tuition to begin ${prog.name} (${prog.years}-year program).`,
  };
  return {
    success: true,
    message: `Enrolled in ${prog.name} (${prog.years} years).`,
    state: {
      ...state,
      credits: state.credits - prog.cost,
      activeEducation: {
        programId: prog.id,
        programName: prog.name,
        yearsRemaining: prog.years,
        totalYears: prog.years,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function interactWithRelationship(
  state: CharacterState,
  relId: string,
  action: RelationshipInteractionType,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  const rel = state.relationships.find((r) => r.id === relId);
  if (!rel) {
    return { state, success: false, message: 'Relationship not found.' };
  }

  if (rel.alive === false) {
    return {
      state,
      success: false,
      message: `${rel.name} has passed away and remains in family remembrance.`,
    };
  }

  const isParentRel = rel.role === 'Parent' || rel.role === 'Guardian';
  if (action === 'breakup' && isParentRel) {
    return {
      state,
      success: false,
      message: 'Family parent bonds cannot be dissolved via Break Up.',
    };
  }

  const apRel = spendActionPoint(state, `relationship:${action}:${relId}`);
  if (!apRel.allowed) {
    return { state, success: false, message: apRel.message };
  }

  if (action === 'breakup') {
    if (isLivingSpouseRelationship(rel)) {
      const divRes = divorceSpouse(state, relId);
      if (!divRes.ok) {
        return { state, success: false, message: divRes.message };
      }
      return {
        success: true,
        message: divRes.message,
        state: {
          ...divRes.state,
          actionsRemaining: apRel.state.actionsRemaining,
          annualApLedger: apRel.state.annualApLedger,
        },
      };
    }
    const entry: ChronicleEntry = {
      id: makeLogId('breakup', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: `Parted Ways with ${rel.name}`,
      body: `You ended your relationship with ${rel.name}.`,
    };
    return {
      success: true,
      message: `Parted ways with ${rel.name}.`,
      state: {
        ...apRel.state,
        relationships: state.relationships.filter((r) => r.id !== relId),
        stats: { ...apRel.state.stats, morale: clamp(apRel.state.stats.morale - 6, 0, 100) },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  let cost = 0;
  let affinityDelta = 0;
  let moraleDelta = 0;
  let charismaDelta = 0;
  let intellectDelta = 0;
  let combatDelta = 0;
  let creditsGain = 0;
  let msg = '';
  let extraEntry: ChronicleEntry | null = null;

  if (action === 'gift') {
    cost = 350;
    if (state.credits < cost) {
      return { state, success: false, message: 'Gift requires 350 credits.' };
    }
    affinityDelta = 16;
    moraleDelta = 5;
    msg = `Gifted a Corellian keepsake to ${rel.name} (+16 Affinity).`;
  } else if (action === 'compliment') {
    affinityDelta = 8;
    moraleDelta = 3;
    charismaDelta = 1;
    msg = `Shared a heartfelt compliment with ${rel.name} (+8 Affinity).`;
  } else if (action === 'deep_talk') {
    affinityDelta = 11;
    moraleDelta = 4;
    intellectDelta = 1;
    msg = `Had a deep conversation over caf with ${rel.name} (+11 Affinity).`;
  } else if (action === 'argue') {
    affinityDelta = -18;
    moraleDelta = -4;
    msg = `Got into a heated argument with ${rel.name} (-18 Affinity).`;
  } else if (action === 'mentor_child') {
    affinityDelta = 14;
    moraleDelta = 6;
    intellectDelta = 2;
    msg = `Mentored ${rel.name} in galactic skills (+14 Affinity, +6 Morale).`;
  } else if (action === 'seek_advice') {
    if (rel.lastAdvisedYear === state.currentYear) {
      return {
        state,
        success: false,
        message: `${rel.name} already counseled you this year.`,
      };
    }
    affinityDelta = 9;
    moraleDelta = 5;
    if (rel.careerTier === 'elite') {
      charismaDelta = 2;
      intellectDelta = 2;
      msg = `Sought counsel from ${rel.name} (${rel.occupation ?? rel.role}): +2 INT, +2 CHA, +5 Morale, +9 Affinity.`;
    } else if (rel.careerTier === 'established') {
      intellectDelta = 2;
      charismaDelta = 1;
      msg = `Sought counsel from ${rel.name} (${rel.occupation ?? rel.role}): +2 INT, +1 CHA, +5 Morale, +9 Affinity.`;
    } else {
      combatDelta = 2;
      intellectDelta = 1;
      msg = `Learned practical Rim survival lessons from ${rel.name}: +2 CMB, +1 INT, +5 Morale, +9 Affinity.`;
    }
    extraEntry = {
      id: makeLogId('advice', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'life',
      title: `Counsel from ${rel.relationTitle ?? rel.role} ${rel.name}`,
      body: msg,
    };
  } else if (action === 'ask_loan') {
    const baseChance = isParentRel
      ? Math.min(0.94, Math.max(0.35, rel.affinity / 95))
      : Math.min(0.88, Math.max(0.15, rel.affinity / 110));
    if (rng() < baseChance) {
      if (isParentRel) {
        const tierMin =
          rel.careerTier === 'elite' ? 900 : rel.careerTier === 'established' ? 500 : 250;
        const tierSpan =
          rel.careerTier === 'elite' ? 1300 : rel.careerTier === 'established' ? 700 : 400;
        creditsGain = tierMin + Math.floor(rng() * tierSpan);
        affinityDelta = -4;
        msg = `${rel.name} sent a family stipend of ${creditsGain.toLocaleString()} credits! (-4 Affinity)`;
      } else {
        creditsGain = 400 + Math.floor(rng() * 1100);
        affinityDelta = -6;
        msg = `${rel.name} wired you ${creditsGain.toLocaleString()} credits! (-6 Affinity)`;
      }
    } else {
      affinityDelta = -10;
      moraleDelta = -3;
      msg = `${rel.name} politely refused your credit request (-10 Affinity).`;
    }
  }

  const apSpend = spendActionPoint(state, `rel:${action}`, 1);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'No actions remaining this year.' };
  }
  const relMult = apSpend.multiplier;
  const effAffinityDelta = scaleRewardByMultiplier(affinityDelta, relMult);
  const effCreditsGain = scaleRewardByMultiplier(creditsGain, relMult);
  const relRepeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && relMult < 1
      ? ` (${apSpend.priorUses > 0 ? `Repeat ${apSpend.nextUseNumber}/yr` : 'Overtime #2'} · ${Math.round(relMult * 100)}% gain)`
      : '';

  const nextCredits = state.credits - cost + effCreditsGain;
  const relVitals = applyScaledStatMods(apSpend.state, {
    morale: scaleRewardByMultiplier(moraleDelta, relMult),
    charisma: scaleRewardByMultiplier(charismaDelta, relMult),
    intellect: scaleRewardByMultiplier(intellectDelta, relMult),
    combat: scaleRewardByMultiplier(combatDelta, relMult),
  });
  return {
    success: true,
    message: `${msg}${relRepeatNote}`,
    state: {
      ...apSpend.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      relationships: state.relationships.map((r) => {
        if (r.id !== relId) return r;
        const nextAffinity = clamp(r.affinity + effAffinityDelta, 0, 100);
        if (action === 'mentor_child') {
          const prevBonuses = r.mentorStatBonuses ?? {};
          return {
            ...r,
            affinity: nextAffinity,
            mentorshipPoints: (r.mentorshipPoints ?? 0) + 1,
            mentorStatBonuses: {
              ...prevBonuses,
              intellect: clamp((prevBonuses.intellect ?? 0) + 2, 0, 24),
            },
          };
        }
        if (action === 'seek_advice') {
          return {
            ...r,
            affinity: nextAffinity,
            lastAdvisedYear: state.currentYear,
          };
        }
        return { ...r, affinity: nextAffinity };
      }),
      stats: relVitals.stats,
      statProgress: relVitals.statProgress,
      chronicle: extraEntry ? [extraEntry, ...state.chronicle].slice(0, 120) : state.chronicle,
    },
  };
}

export function getMarketPrice(state: CharacterState, sec: GalacticMarketSecurity): number {
  return state.marketPrices?.[sec.id] ?? sec.basePrice;
}

export function buyMarketAsset(
  state: CharacterState,
  securityId: string,
  shares: number,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison || shares <= 0) {
    return { state, success: false, message: 'Trade unavailable.' };
  }
  const marketGate = checkGalacticExchangeAccess(state.age);
  if (!marketGate.allowed) {
    return { state, success: false, message: marketGate.reason! };
  }
  const sec = (catalog.life.galacticMarket ?? []).find((s) => s.id === securityId);
  if (!sec) return { state, success: false, message: 'Security not found.' };
  const price = getMarketPrice(state, sec);
  const totalCost = price * shares;
  if (state.credits < totalCost) {
    return { state, success: false, message: `Requires ${totalCost.toLocaleString()} cr.` };
  }
  const prev = state.portfolio?.[sec.id] ?? { shares: 0, avgCost: 0 };
  const newShares = prev.shares + shares;
  const newAvg = Math.round((prev.shares * prev.avgCost + totalCost) / newShares);
  const boughtState: CharacterState = {
    ...state,
    credits: state.credits - totalCost,
    portfolio: {
      ...(state.portfolio ?? {}),
      [sec.id]: { shares: newShares, avgCost: newAvg },
    },
    marketPrices: {
      ...(state.marketPrices ?? {}),
      [sec.id]: price,
    },
  };
  boughtState.unlockedRibbonIds = evaluateLifeRibbons(boughtState, catalog).unlockedRibbonIds;
  return {
    success: true,
    message: `Bought ${shares} ${sec.ticker} @ ${price.toLocaleString()} cr.`,
    state: boughtState,
  };
}

export function sellMarketAsset(
  state: CharacterState,
  securityId: string,
  shares: number,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison || shares <= 0) {
    return { state, success: false, message: 'Trade unavailable.' };
  }
  const marketGate = checkGalacticExchangeAccess(state.age);
  if (!marketGate.allowed) {
    return { state, success: false, message: marketGate.reason! };
  }
  const sec = (catalog.life.galacticMarket ?? []).find((s) => s.id === securityId);
  if (!sec) return { state, success: false, message: 'Security not found.' };
  const prev = state.portfolio?.[sec.id];
  if (!prev || prev.shares <= 0) {
    return { state, success: false, message: 'No shares owned.' };
  }
  const qty = Math.min(shares, prev.shares);
  const price = getMarketPrice(state, sec);
  const proceeds = qty * price;
  const nextCredits = state.credits + proceeds;
  const nextPortfolio: Record<string, PortfolioHolding> = { ...(state.portfolio ?? {}) };
  if (prev.shares - qty <= 0) {
    delete nextPortfolio[sec.id];
  } else {
    nextPortfolio[sec.id] = { shares: prev.shares - qty, avgCost: prev.avgCost };
  }
  return {
    success: true,
    message: `Sold ${qty} ${sec.ticker} for +${proceeds.toLocaleString()} cr.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      portfolio: nextPortfolio,
    },
  };
}

// Underworld crime helpers, endgame projects/charity/ribbons, and lore queries live in ./prisonAndCrime, ./legacyAndCharity, and ./loreQueries.

// Keep the forecast and the actual turn on the same rates. Random dividends,
// incidents and changes of job or government can still change the final receipt.
function annualHoldings(state:CharacterState, catalog:GameCatalog) {
  let assetIncome=workshopPay(state), assetUpkeep=0, assetMorale=0, bestShipCombat=0, starshipIncome=0, endgameIncome=0;
  for (const id of state.ownedAssetIds) {
    const a=catalog.life.assets.find(v=>v.id===id);
    if (!a) continue;
    assetUpkeep+=a.annualUpkeep;
    assetMorale+=a.annualMoraleBonus;
    assetIncome+=a.annualIncomeBonus??0;
  }
  for (const id of state.ownedStarshipIds??[]) {
    const ship=getStarshipById(catalog,id);
    if(!ship) continue;
    const stats=getEffectiveShipStats(state,ship);
    assetUpkeep+=ship.annual_upkeep;
    if(stats.cargoCapacity>=5) starshipIncome+=stats.cargoCapacity*32;
    bestShipCombat=Math.max(bestShipCombat,stats.combatRating);
  }
  for(const id of state.ownedEndgameProjectIds??[])
    endgameIncome+=catalog.life.endgameProjects?.find(v=>v.id===id)?.annualIncome??0;
  return {assetIncome,assetUpkeep,assetMorale,bestShipCombat,starshipIncome,endgameIncome};
}
function annualRates(state:CharacterState,catalog:GameCatalog,basePay:number|undefined,
  detained:boolean,eraId:string,baseCost:number, age = state.age+1) {
  const regional=localEconomy(state,catalog);
  const senateLawFx=computeActiveSenateLawEffects(state,catalog);
  const factor=getOverhaulSalaryMultiplier(state)*worldPay(state)*(1+regional.pay/100);
  const salary=detained || !basePay ? 0 : Math.max(0,Math.round(basePay *
    getEducationSalaryMultiplier(state,catalog) * getActiveTempSalaryMultiplier(state) *
    factor * (1+senateLawFx.salaryPct)));
  const cost=getCurrentPlanet(state,catalog)?.cost_of_living ?? baseCost;
  const raw=age<ADULT_AGE || detained ? 0 : getEraAdjustedLivingCost(cost,eraId) *
    livingCostFactor(state)*(1+regional.cost/100)*getDistrictLivingCostMultiplier(state);
  const livingCost=Math.max(0,Math.round(raw*(1+senateLawFx.taxCostPct)));
  return {salary,senateLawFx,regional,livingCost,baseLiving:Math.round(raw)};
}

/**
 * Computes a complete itemized breakdown of annual credits income & upkeep matching ageUpYear().
 */
export function getAnnualEconomyBreakdown(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear = false
): AnnualEconomyBreakdown {
  const age=state.age+Number(nextYear);
  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const activeJob = state.prison ? undefined : getJobById(catalog, state.currentJobId);
  const {salary,senateLawFx,regional,livingCost,baseLiving} =
    annualRates(state,catalog,activeJob?.salary,!!state.prison,state.eraId,era?.costOfLivingBase??1200,age);
  const pension = state.prison ? 0 : getAnnualPensionTotal(state);
  const cabinet = getDoctrineCabinetSummary(state, catalog);
  const decreeRevenue = state.prison ? 0 : cabinet.netAnnualRevenue;
  const decreeUpkeep = state.prison ? 0 : cabinet.netAnnualUpkeep;
  const senateAndSithStipends = state.prison
    ? 0
    : (state.senateChamberState?.annualSenateStipendBonus ?? 0) +
      senateLawFx.annualStipendDelta +
      getAnnualTreatyDividendTotal(state) +
      getAnnualOfficeStipend(state);
  const milestoneStipend = state.prison
    ? 0
    : getMilestoneAnnualStipendTotal(state) + decreeRevenue + senateAndSithStipends;

  const holdings=annualHoldings(state,catalog);
  const {starshipIncome,endgameIncome}=holdings;
  let {assetUpkeep,assetIncome}=holdings;
  assetUpkeep+=decreeUpkeep;
  const strongholdEco = getStrongholdAnnualEconomy(state);
  const venueDroidEco = getAnnualVenueAndDroidEconomy(state, catalog);
  const systems27Eco = getAnnualSystems2To7Economy(state);
  assetUpkeep += strongholdEco.upkeep + venueDroidEco.creatureUpkeep + systems27Eco.fleetUpkeep;
  assetIncome +=
    venueDroidEco.venueIncome +
    venueDroidEco.droidIncome +
    systems27Eco.sponsorshipIncome +
    systems27Eco.hyperlaneRoyalties +
    systems27Eco.fleetPatrolIncome;

  for (const pet of state.ownedPets ?? []) {
    if(pet.age+1<=pet.maxLifespan) assetUpkeep += pet.annualUpkeep;
  }

  const crewBonus = getCrewPassiveBonuses(state);
  assetUpkeep += crewBonus.annualUpkeep;
  const crewIncome = crewBonus.annualCargoIncome;

  const housingRent = getEffectiveAnnualHousingCost(state);
  if (age >= ADULT_AGE && !state.prison) {
    assetUpkeep += housingRent.effectiveCost;
    if (state.dailyLife) {
      const activeRoutine = getDailyRoutines(catalog).find(
        (r) => r.id === state.dailyLife?.routineId
      );
      if (activeRoutine?.annualDeltas.credits) {
        if (activeRoutine.annualDeltas.credits > 0) {
          assetIncome += activeRoutine.annualDeltas.credits;
        } else {
          assetUpkeep += Math.abs(activeRoutine.annualDeltas.credits);
        }
      }
    }
    assetIncome += getSpouseHouseholdIncome(state);
    assetIncome += state.galacticState?.diplomaticTradeIncome ?? 0;
  } else if (age < ADULT_AGE && !state.prison) {
    assetIncome += getYouthTrackById(state.youthTrackId)?.annualCreditsDelta ?? 0;
    assetIncome += getAnnualYouthClubProgression(state,age).creditsDelta;
  }
  if (state.world) assetIncome += worldIncome(state, state.world, regional.business);
  if (state.farshore && !state.prison) assetIncome += production(state.farshore).credits;
  const effectiveUpkeep = state.prison ? 0 : assetUpkeep;
  const strongholdIncome = state.prison ? 0 : strongholdEco.income;
  const freight=nextYear ? state.winds?.manifest?.quote??0 : 0;
  const {taxAndInterest, adjustedSectorTax, net:recurring}=settleYear(state,state.credits,!!state.prison,
    salary,senateLawFx.taxCostPct,pension+milestoneStipend,
    assetIncome+starshipIncome+endgameIncome+crewIncome+strongholdIncome,livingCost,effectiveUpkeep,age);
  // Rent and premiums settle before freight arrives and only if affordable.
  const available=state.credits+recurring;
  const district=nextYear?districtBill({...state,age,credits:available}):0;
  const premium=nextYear?getAnnualInsurancePremiumTotal(state):0;
  const insurance=available-district>=premium?premium:0;
  const net=recurring+freight-district-insurance;
  return {
    district,insurance,freight,
    fleetCost:state.prison?0:systems27Eco.fleetUpkeep,
    policyAdjustment:livingCost-baseLiving+adjustedSectorTax-taxAndInterest.sectorTax,
    salary,
    pension,
    milestoneStipend,
    decreeRevenue,
    decreeUpkeep,
    assetIncome:state.prison?0:assetIncome,
    starshipIncome:state.prison?0:starshipIncome,
    endgameIncome:state.prison?0:endgameIncome,
    crewIncome: state.prison ? 0 : crewIncome,
    strongholdIncome,
    livingCost,
    assetUpkeep: effectiveUpkeep,
    sectorTax: adjustedSectorTax,
    debtInterest: taxAndInterest.debtInterest,
    net,
  };
}

/**
 * Returns a single concise tactical next-move hint for the Chronicle workspace.
 */
export function getTurnAdvisorHint(
  state: CharacterState,
  catalog: GameCatalog
): TurnAdvisorHint | null {
  if (!state.alive) return null;
  if (state.prison) {
    return {
      tone: 'red',
      title: `Detained at ${state.prison.facilityName}`,
      detail: `${state.prison.yearsRemaining} yr left on sentence. Visit the Life tab to work shifts, hire counsel, or slice the security grid.`,
      targetTab: 'life',
    };
  }
  if (state.activeInjury) {
    return {
      tone: 'red',
      title: `Active Injury: ${state.activeInjury.name}`,
      detail: `Untreated trauma (-${state.activeInjury.combatPenalty} Combat, -2 HP/yr). Visit the Life Med-Bay for Bacta Therapy or a Cybernetic Prosthetic.`,
      targetTab: 'life',
    };
  }
  if (state.stats.health <= 40) {
    return {
      tone: 'red',
      title: 'Critical Trauma Warning',
      detail: `Health is down to ${state.stats.health}/100. Use Bacta Recovery in the Vitals sidebar or Life tab before aging up.`,
      targetTab: 'life',
    };
  }
  const heldOfficeForAdvisor = state.electionState?.heldOffice;
  if (
    heldOfficeForAdvisor &&
    heldOfficeForAdvisor.termYearsLeft === 1 &&
    !state.electionState?.activeCampaign
  ) {
    return {
      tone: 'amber',
      title: `Final Year as ${heldOfficeForAdvisor.officeTitle} — Re-Run Now`,
      detail: `Your ${heldOfficeForAdvisor.termYears}-year term expires next year. File a 1-year re-election campaign in Run for Office now, or you will leave office and become unemployed.`,
      targetTab: 'career',
      targetAction: 'run_for_office',
    };
  }
  const eligibleYounglingJob =
    state.forceSensitive &&
    state.age >= 4 &&
    state.age < 12 &&
    !state.currentJobId &&
    state.forceAlignment >= 0
      ? catalog.jobs.find(
          (j) =>
            j.faction === 'jedi_order' &&
            j.rankTier === 1 &&
            j.era.includes(state.eraId) &&
            checkJobEligibility(state, j, catalog).eligible
        )
      : undefined;
  if (eligibleYounglingJob) {
    return {
      tone: 'blue',
      title: `Jedi Temple Induction Open (Age ${state.age})`,
      detail: `Your Force sensitivity qualifies you to join as a ${eligibleYounglingJob.title} now, then advance to Jedi Padawan at Age 12.`,
      targetTab: 'career',
    };
  }
  if (state.age >= 6 && state.age < ADULT_AGE && !state.youthTrackId) {
    return {
      tone: 'blue',
      title: 'Select a Youth Focus Track',
      detail: 'Shape your formative years in the Life tab—pick Preparatory Academy, Cadets, Spaceport Hustle, or Temple Meditations.',
      targetTab: 'life',
    };
  }
  if (state.currentJobId && checkPromotionEligibility(state, catalog).eligible) {
    return {
      tone: 'green',
      title: 'Promotion Ready!',
      detail: 'You meet the tenure, reputation, and stat requirements to advance to the next rank tier.',
      targetTab: 'career',
    };
  }
  const activeCrisis = state.galacticState?.activeAlternateEra?.crisisCampaign;
  if (
    state.galacticState?.timelineMode === 'divergent' &&
    activeCrisis &&
    activeCrisis.status === 'active' &&
    hasActionPoints(state)
  ) {
    return {
      tone: 'amber',
      title: `Crisis Campaign Stage ${activeCrisis.stage + 1}/${activeCrisis.maxStages}`,
      detail: `Lead a military, diplomatic, or covert strike against ${state.galacticState.activeAlternateEra?.crisisVector ?? 'the galactic crisis'} in Careers.`,
      targetTab: 'career',
    };
  }
  const mythicAvailable = getMythicSovereignActions(state, catalog).some(
    (m) => m.unlocked && !m.usedThisYear && state.credits >= m.costCredits
  );
  if (mythicAvailable && hasActionPoints(state)) {
    return {
      tone: 'amber',
      title: 'Mythic Tier XIII–XV Decree Ready',
      detail: 'Your transcendent sovereign office unlocks exclusive Multi-System Concord, Heir Investiture, or Armada Mobilization powers in Careers.',
      targetTab: 'career',
    };
  }
  if (state.age >= ADULT_AGE && !state.currentJobId && !state.retirement) {
    return {
      tone: 'amber',
      title: 'Unassigned Adult Citizen',
      detail: 'Apply for an entry career in Careers or enroll in a Galactic Academy in Life to grow your income.',
      targetTab: 'career',
    };
  }
  if (state.sagaExpansion?.activeConquest && state.sagaExpansion.activeConquest.stage !== 'completed') {
    const conq = state.sagaExpansion.activeConquest;
    return {
      tone: 'amber',
      title: `Planetary Conquest: ${conq.planetName}`,
      detail: conq.lastUpdateNote,
      targetAction: 'planetary_conquest',
    };
  }
  const activeHeist = state.sagaExpansion?.underworldEmpire?.activeHeist;
  if (activeHeist && !activeHeist.completed) {
    return {
      tone: 'amber',
      title: `Active Heist: ${activeHeist.title}`,
      detail: activeHeist.requiresXcomEscape
        ? 'Extraction alarms triggered! Open Underworld Empire to fight your XCOM 2 breakout.'
        : `Phase ${Math.max(1, activeHeist.currentPhase)}/3 ready in the Underworld Heist Planner.`,
      targetAction: 'underworld_heists',
    };
  }
  const readySaga = state.sagaExpansion?.activeSagas?.find(
    (s) => s.lastPlayedYear !== state.currentYear
  );
  if (readySaga) {
    return {
      tone: 'blue',
      title: `Saga Chapter Ready: ${readySaga.title}`,
      detail: `Chapter ${readySaga.currentChapter}/3 is ready to resolve in Personal & Family Stories.`,
      targetAction: 'personal_stories',
    };
  }
  if (hasActionPoints(state) && (state.minigameStats?.played ?? 0) === 0 && state.age >= 10) {
    return {
      tone: 'blue',
      title: 'Holo-Minigames & Training Ready',
      detail: `You have ${state.actionsRemaining} annual actions left—play Sabacc, Pazaak, or Turret Defense in Life or run a Career Duty shift.`,
      targetTab: 'life',
    };
  }
  return null;
}

/**
 * Safely fast-forwards up to `maxYears` (default 5) one year at a time, automatically
 * pausing whenever an important decision, turning point, promotion, injury, or adulthood occurs.
 */
export function fastForwardYears(
  state: CharacterState,
  maxYears: number,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): FastForwardResult {
  const targetYears = clamp(maxYears, 1, 10);
  let cur = state;
  let yearsAdvanced = 0;

  for (let i = 0; i < targetYears; i += 1) {
    const meeting = boardAlert(cur) ?? alertFarshore(cur) ?? legendAlert(cur);
    if (meeting) return {state:cur,yearsAdvanced,stoppedEarly:true,stopReason:meeting};
    const promise = due(cur);
    if (promise) return {state:cur,yearsAdvanced,stoppedEarly:true,stopReason:`You promised to meet ${promise.name}. Open Letters in Story.`};
    if (
      !cur.alive ||
      cur.pendingTransitionId ||
      cur.pendingEventId ||
      cur.pendingCareerMilestoneId
    ) {
      break;
    }

    const prevAge = cur.age;
    const prevHadInjury = Boolean(cur.activeInjury);
    const prevWasPromoReady =
      Boolean(cur.currentJobId) && checkPromotionEligibility(cur, catalog).eligible;
    const prevWasInPrison = Boolean(cur.prison);
    const prevWasFinalTermYear = Boolean(
      cur.electionState?.heldOffice?.termYearsLeft === 1 && !cur.electionState?.activeCampaign
    );

    cur = ageUpYear(cur, catalog, rng);
    yearsAdvanced += 1;

    if (!cur.alive) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Stopped after ${yearsAdvanced} yr: ${cur.name} passed away (${cur.causeOfDeath ?? 'final chapter'}).`,
      };
    }
    if (cur.pendingTransitionId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Galactic Era Turning Point triggered!`,
      };
    }
    if (cur.pendingCareerMilestoneId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Career Milestone unlocked!`,
      };
    }
    if (cur.pendingEventId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Branching Encounter awaits your decision.`,
      };
    }
    if (cur.electionState?.pendingResolution) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: ${cur.electionState.pendingResolution.decisionDayLabel} results are in!`,
      };
    }
    if (!prevWasInPrison && cur.prison) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Detained at ${cur.prison.facilityName}.`,
      };
    }
    if (prevAge < ADULT_AGE && cur.age >= ADULT_AGE) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Coming of Age (${ADULT_AGE}) — adult careers & housing unlocked!`,
      };
    }
    if (!prevHadInjury && cur.activeInjury) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Sustained injury (${cur.activeInjury.name}).`,
      };
    }
    if (cur.stats.health <= 38) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Low Health warning (${cur.stats.health}/100).`,
      };
    }
    const nowFinalTermOffice = cur.electionState?.heldOffice;
    const nowIsFinalTermYear = Boolean(
      nowFinalTermOffice &&
        nowFinalTermOffice.termYearsLeft === 1 &&
        !cur.electionState?.activeCampaign
    );
    if (!prevWasFinalTermYear && nowIsFinalTermYear && nowFinalTermOffice) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Final year as ${nowFinalTermOffice.officeTitle} — re-election window is open!`,
      };
    }
    const nowPromoReady =
      Boolean(cur.currentJobId) && checkPromotionEligibility(cur, catalog).eligible;
    if (!prevWasPromoReady && nowPromoReady) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Promotion Ready in Careers!`,
      };
    }
  }

  return {
    state: cur,
    yearsAdvanced,
    stoppedEarly: false,
    stopReason: `Fast-forwarded ${yearsAdvanced} year${yearsAdvanced === 1 ? '' : 's'} to ${formatGalacticYear(cur.currentYear)} (Age ${cur.age}).`,
  };
}

export const MEDBAY_PATCH_COST = 250;

/**
 * Quick emergency Med-Bay bacta patch accessible directly when wounded.
 */
export function treatWoundsMedbay(
  state: CharacterState,
  _catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (isOutOfActions(state)) {
    return { state, success: false, message: 'No annual actions remaining.' };
  }
  if (state.credits < MEDBAY_PATCH_COST) {
    return {
      state,
      success: false,
      message: `Need ${MEDBAY_PATCH_COST} credits for emergency Med-Bay bacta treatment.`,
    };
  }
  if (state.stats.health >= 95 && !state.activeInjury) {
    return { state, success: false, message: 'Vitals are already at peak condition.' };
  }

  const nextHealth = clamp(state.stats.health + 24, 1, 100);
  const recovery = bactaRecoveryNote(state);
  const entry: ChronicleEntry = {
    id: makeLogId('medbay', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: 'Emergency Med-Bay Bacta Patch',
    body: `Checked into an orbital 2-1B surgical clinic for ${MEDBAY_PATCH_COST} credits (${nextHealth}/100 Health).${recovery}`,
  };

  const medAp = spendActionPoint(state, 'medbay_patch', 1);
  if (!medAp.allowed) {
    return { state, success: false, message: medAp.message ?? 'No annual actions remaining.' };
  }
  const baseTreated: CharacterState = {
    ...medAp.state,
    activeInjury: null,
    credits: state.credits - MEDBAY_PATCH_COST,
    stats: {
      ...state.stats,
      health: nextHealth,
      morale: clamp(state.stats.morale + 3, 0, 100),
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
  const treatedWithScar = state.activeInjury
    ? recordLastingScarFromHealedInjury(baseTreated, state.activeInjury)
    : baseTreated;

  return {
    success: true,
    message: `Bacta treatment complete (${nextHealth}/100 HP, -${MEDBAY_PATCH_COST} cr).${recovery}`,
    state: treatedWithScar,
  };
}

export function getCareerStandingLabel(merit: number, yearsInJob: number): {
  label: string;
  colorClass: string;
} {
  const score = merit + yearsInJob * 4;
  if (score >= 100) return { label: 'Corps Exemplar', colorClass: 'text-[#4EBA87]' };
  if (score >= 70) return { label: 'Distinguished', colorClass: 'text-[#7DD3FC]' };
  if (score >= 40) return { label: 'Commended', colorClass: 'text-[#E0A43E]' };
  if (score >= 15) return { label: 'Reliable', colorClass: 'text-[#CBD5E1]' };
  return { label: 'Probationary', colorClass: 'text-[#94A3B8]' };
}

const ARCHETYPE_OPERATIONS: Record<
  string,
  Array<{
    suffix: string;
    riskTier: 'routine' | 'tactical' | 'high_stakes';
    stat: 'combat' | 'intellect' | 'charisma' | 'forceLevel';
    title: string;
    subtitle: string;
    loreTag: string;
  }>
> = {
  military_combat: [
    {
      suffix: 'patrol',
      riskTier: 'routine',
      stat: 'combat',
      title: 'Sector Perimeter Sweep & Readiness Drill',
      subtitle: 'Run live drills with your squad to sharpen reflexes and log reliable service.',
      loreTag: 'Standard Garrison Protocol',
    },
    {
      suffix: 'breach',
      riskTier: 'tactical',
      stat: 'combat',
      title: 'Breach & Clear Hostile Stronghold',
      subtitle: 'Lead a tactical assault on entrenched enemy forward sensors for hazard pay.',
      loreTag: 'Assault Detachment Order',
    },
    {
      suffix: 'spearhead',
      riskTier: 'high_stakes',
      stat: 'combat',
      title: 'Spearhead Behind-the-Lines Decapitation Strike',
      subtitle: 'High-risk deep infiltration to capture enemy command codes and turn a front.',
      loreTag: 'Special Operations Priority',
    },
  ],
  pilot_navy: [
    {
      suffix: 'escort',
      riskTier: 'routine',
      stat: 'combat',
      title: 'Convoy Escort & Sensor Sweep',
      subtitle: 'Screen merchant lanes and calibrate deflector harmonics across orbital sectors.',
      loreTag: 'Fleet Patrol Wing',
    },
    {
      suffix: 'gauntlet',
      riskTier: 'tactical',
      stat: 'intellect',
      title: 'Thread Minefield & Ambush Raider Squadron',
      subtitle: 'Plot razor-tight micro-jumps through asteroid debris to bag enemy interceptors.',
      loreTag: 'Naval Intercept Doctrine',
    },
    {
      suffix: 'flagship_duel',
      riskTier: 'high_stakes',
      stat: 'combat',
      title: 'Break Enemy Capital Blockade',
      subtitle: 'Dive through turbolaser flak to cripple an opposing dreadnought bridge.',
      loreTag: 'Armada Ace Citation',
    },
  ],
  force_order: [
    {
      suffix: 'kata',
      riskTier: 'routine',
      stat: 'forceLevel',
      title: 'Temple Sparring & Force Meditation',
      subtitle: 'Refine lightsaber velocity and center your presence within the Living Force.',
      loreTag: 'Enclave Discipline',
    },
    {
      suffix: 'vergence',
      riskTier: 'tactical',
      stat: 'forceLevel',
      title: 'Investigate Disturbed Force Vergence',
      subtitle: 'Travel to a planetary anomaly to calm dark echoes and recover ancient temple lore.',
      loreTag: 'Wayseeker Investigation',
    },
    {
      suffix: 'duel_nexus',
      riskTier: 'high_stakes',
      stat: 'combat',
      title: 'Confront Rogue Force Adept at Ancient Nexus',
      subtitle: 'High-stakes duel over a volatile holocron vault—immense mastery on victory.',
      loreTag: 'Council Trial by Combat',
    },
  ],
  underworld_bounty: [
    {
      suffix: 'shake',
      riskTier: 'routine',
      stat: 'combat',
      title: 'Cantina Ledger Shakedown & Street Sweep',
      subtitle: 'Collect protection tributes and track low-level skips across the spaceport docks.',
      loreTag: 'Syndicate Street Work',
    },
    {
      suffix: 'bounty_hunt',
      riskTier: 'tactical',
      stat: 'combat',
      title: 'Execute High-Value Guild Fob Extraction',
      subtitle: 'Track an armed fugitive across orbital cantinas and haul them into carbon-stasis.',
      loreTag: 'Guild Priority Puck',
    },
    {
      suffix: 'vault_cap',
      riskTier: 'high_stakes',
      stat: 'intellect',
      title: 'Pull Unmarked Consortium Treasury Job',
      subtitle: 'Bypass armored syndicate vaults for a massive black-market payday and notoriety.',
      loreTag: 'High-Table Contract',
    },
  ],
  politics_intel: [
    {
      suffix: 'committee',
      riskTier: 'routine',
      stat: 'charisma',
      title: 'Sector Committee Briefing & Coalition Whip',
      subtitle: 'Build floor consensus across undecided delegates and secure committee credits.',
      loreTag: 'Chamber Protocol',
    },
    {
      suffix: 'sting',
      riskTier: 'tactical',
      stat: 'intellect',
      title: 'Run Counter-Intelligence Dossier Sting',
      subtitle: 'Expose rival kickbacks or foreign sleeper cells to elevate your faction clearance.',
      loreTag: 'Directorate Intel',
    },
    {
      suffix: 'treaty_coup',
      riskTier: 'high_stakes',
      stat: 'charisma',
      title: 'Broker Secret Multi-Sector Peace & Trade Accord',
      subtitle: 'Risk your political capital on a landmark summit that wins massive acclaim.',
      loreTag: 'Galactic Statecraft',
    },
  ],
  civilian_tech: [
    {
      suffix: 'diag',
      riskTier: 'routine',
      stat: 'intellect',
      title: 'Hyperdrive & Droid Core Overhaul',
      subtitle: 'Tune commercial propulsion rigs and submit clean technical certification logs.',
      loreTag: 'Engineering Guild Shift',
    },
    {
      suffix: 'salvage',
      riskTier: 'tactical',
      stat: 'intellect',
      title: 'Emergency Orbital Reactor Stabilization',
      subtitle: 'Enter a failing station core under radiation timers to earn triple hazard fees.',
      loreTag: 'Critical Field Contract',
    },
    {
      suffix: 'prototype',
      riskTier: 'high_stakes',
      stat: 'intellect',
      title: 'Patent & Pitch Next-Gen Starship Sub-System',
      subtitle: 'Present a breakthrough blueprint to shipyard barons for a huge licensing windfall.',
      loreTag: 'Core Worlds Patent Board',
    },
  ],
  artisan_merchant: [
    {
      suffix: 'guild_order',
      riskTier: 'routine',
      stat: 'charisma',
      title: 'Fulfill Priority Guild Craft & Freight Order',
      subtitle: 'Deliver bespoke gear or trade goods to regular Outer Rim clientele.',
      loreTag: 'Merchant Guild Ledger',
    },
    {
      suffix: 'caravan',
      riskTier: 'tactical',
      stat: 'charisma',
      title: 'Escort & Auction Rare Beskar/Spice Caravan',
      subtitle: 'Haggle fiercely at a high-stakes Rim bazaar while fending off opportunistic raiders.',
      loreTag: 'Perlemian Trade Run',
    },
    {
      suffix: 'monopoly',
      riskTier: 'high_stakes',
      stat: 'intellect',
      title: 'Corner Sector Kyber & Alloy Futures',
      subtitle: 'Time a daring planetary supply buyout for colossal guild dividends and prestige.',
      loreTag: 'Grand Consortium Coup',
    },
  ],
};

export function getAvailableJobOperations(
  state: CharacterState,
  catalog: GameCatalog
): JobOperationDef[] {
  const job = getJobById(catalog, state.currentJobId);
  if (!job) return [];
  if (isJediYounglingJob(job)) {
    return buildTempleYounglingDrills(job, state);
  }
  const tier = clamp(job.rankTier, 1, 20);
  const salaryBase = Math.max(320, Math.round(job.salary * 0.12));

  if (isBusinessOwnerJob(job.id)) {
    const ownedVenues = state.ownedVenues ?? [];
    const ownedCount = ownedVenues.length;
    const venueBonus = Math.min(6, ownedCount) * 280;
    const isFront = isUnderworldFrontOperator(state);
    const localDemand = getPlanetMarketDemandByIdOrName(state.currentPlanetId, state, catalog);
    const localLedgerMult = localDemand?.ledgerMultiplier ?? 1.0;
    const portfolioAvgMult =
      ownedCount > 0
        ? ownedVenues.reduce(
            (sum, v) => sum + getVenueMarketDemandMultiplier(v, state, catalog),
            0
          ) / ownedCount
        : localLedgerMult;
    const effectiveLedgerMult = Number(
      (localLedgerMult * 0.6 + portfolioAvgMult * 0.4).toFixed(2)
    );
    const marketTag = localDemand
      ? `×${effectiveLedgerMult.toFixed(2)} ${localDemand.tierLabel} (${localDemand.planetName})`
      : `×${effectiveLedgerMult.toFixed(2)} Market`;
    const routinePay = Math.round((salaryBase + venueBonus) * effectiveLedgerMult);
    const tacticalPay = Math.round((salaryBase + venueBonus) * 1.85 * effectiveLedgerMult);
    const highPay = Math.round((salaryBase + venueBonus) * 2.75 * effectiveLedgerMult);

    const ops: JobOperationDef[] = [
      {
        id: `${job.id}__op_floor_audit`,
        title: 'Inspect Floor & Optimize Venue Margins',
        subtitle:
          ownedCount > 0
            ? `Review staff rosters, bar pours, and docking tabs across your ${ownedCount} owned venue${ownedCount === 1 ? '' : 's'} · Scaled by ${marketTag}.`
            : `Tighten vendor contracts and local customer outreach while preparing to open your first cantina · Scaled by ${marketTag}.`,
        riskTier: 'routine',
        meritReward: 14,
        creditReward: routinePay,
        repReward: 3,
        statDeltaSummary: '+3 Charisma, +4 Morale',
        loreTag: `Proprietor Ledger · ${marketTag}`,
      },
      {
        id: `${job.id}__op_supply_charter`,
        title: 'Negotiate Bulk Ale, Fuel & Parts Charter',
        subtitle:
          `Lock in preferential Corellian supply routes aligned to current local demand (${marketTag}).`,
        riskTier: 'tactical',
        statCheck: { stat: 'intellect', threshold: 34 },
        meritReward: 24,
        creditReward: tacticalPay,
        repReward: 7,
        statDeltaSummary: '+4 Intellect, +6 Morale',
        loreTag: `Merchant Charter · ${marketTag}`,
      },
      isFront
        ? {
            id: `${job.id}__op_front_ledger`,
            title: 'Wash Syndicate Credits Through Front Ledgers',
            subtitle:
              `Route illicit cartel proceeds cleanly through cantina and casino receipts (${marketTag}) to earn big payouts and cool galactic heat (-6 Heat).`,
            riskTier: 'high_stakes',
            statCheck: { stat: 'intellect', threshold: 44 },
            meritReward: 36,
            creditReward: highPay,
            repReward: 12,
            statDeltaSummary: '+6 Intellect, +9 Morale, -6 Heat',
            loreTag: `Underworld Front Ledger · ${marketTag}`,
          }
        : {
            id: `${job.id}__op_sector_franchise`,
            title: 'Host Sector Trade Showcase & VIP Buyout',
            subtitle:
              `Pitch flagship hospitality and docking rights to affluent spacers and planetary factors (${marketTag}).`,
            riskTier: 'high_stakes',
            statCheck: { stat: 'charisma', threshold: 44 },
            meritReward: 36,
            creditReward: highPay,
            repReward: 12,
            statDeltaSummary: '+6 Charisma, +9 Morale',
            loreTag: `Sector Proprietor Gala · ${marketTag}`,
          },
    ];
    return ops;
  }

  const arch = getJobArchetype(job);
  const templates = ARCHETYPE_OPERATIONS[arch] ?? ARCHETYPE_OPERATIONS.civilian_tech;

  return templates.map((tpl) => {
    const isRoutine = tpl.riskTier === 'routine';
    const isHigh = tpl.riskTier === 'high_stakes';
    const threshold = isRoutine
      ? undefined
      : Math.min(92, (isHigh ? 44 : 32) + Math.round(tier * 2.4));
    const creditReward = isRoutine
      ? salaryBase
      : isHigh
        ? Math.round(salaryBase * 2.8)
        : Math.round(salaryBase * 1.85);
    const meritReward = isRoutine ? 14 : isHigh ? 36 : 24;
    const repReward = isRoutine ? 3 : isHigh ? 12 : 7;
    const statKey =
      tpl.stat === 'forceLevel' && !state.forceSensitive ? 'intellect' : tpl.stat;
    const statLabel = statKey === 'forceLevel' ? 'Force' : statKey[0].toUpperCase() + statKey.slice(1);
    const statDeltaSummary = isRoutine
      ? `+3 ${statLabel}, +4 Morale`
      : isHigh
        ? `+6 ${statLabel}, +9 Morale`
        : `+4 ${statLabel}, +6 Morale`;

    return {
      id: `${job.id}__op_${tpl.suffix}`,
      title: tpl.title,
      subtitle: tpl.subtitle,
      riskTier: tpl.riskTier,
      statCheck: threshold ? { stat: statKey, threshold } : undefined,
      meritReward,
      creditReward,
      repReward,
      statDeltaSummary,
      loreTag: tpl.loreTag,
    };
  });
}

export function executeJobOperation(
  state: CharacterState,
  operationId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; passed: boolean; message: string } {
  if (!state.alive) return { state, success: false, passed: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, passed: false, message: 'Unavailable while incarcerated.' };
  const apJobOp = spendActionPoint(state, `job_op:${operationId}`);
  if (!apJobOp.allowed) {
    return { state, success: false, passed: false, message: apJobOp.message };
  }
  const job = getJobById(catalog, state.currentJobId);
  if (!job) return { state, success: false, passed: false, message: 'No active career assignment.' };

  const ops = getAvailableJobOperations(state, catalog);
  const op = ops.find((o) => o.id === operationId);
  if (!op) return { state, success: false, passed: false, message: 'Career operation not found.' };

  let passed = true;
  if (op.statCheck) {
    const chk = evaluateStatCheck(state, op.statCheck, catalog);
    if (!chk.passed) {
      // Allow narrow underdog upset roll when within 10 points of threshold
      const gap = chk.threshold - chk.current;
      passed = gap <= 10 ? rng() < Math.max(0.12, 0.45 - gap * 0.03) : false;
    }
  }

  const nextRep = { ...state.factionRep };
  const curMerit = clamp(state.promotionMerit ?? 0, 0, 100);
  const targetStatKey = op.statCheck?.stat ?? 'morale';
  const younglingDrill = isTempleYounglingDrillId(op.id)
    ? getTempleYounglingDrillConfig(op.id)
    : null;

  if (passed) {
    const nextCredits = state.credits + op.creditReward;
    const nextMerit = clamp(curMerit + op.meritReward, 0, 100);
    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + op.repReward, -100, 100);

    const statGain = younglingDrill
      ? op.riskTier === 'high_stakes'
        ? 5
        : op.riskTier === 'tactical'
          ? 4
          : 3
      : op.riskTier === 'high_stakes'
        ? 6
        : op.riskTier === 'tactical'
          ? 4
          : 3;
    const moraleGain = younglingDrill
      ? op.riskTier === 'high_stakes'
        ? 8
        : op.riskTier === 'tactical'
          ? 6
          : 4
      : op.riskTier === 'high_stakes'
        ? 9
        : op.riskTier === 'tactical'
          ? 6
          : 4;
    const mods: StatModifiers = { morale: moraleGain };
    const effectiveStat = younglingDrill ? younglingDrill.stat : targetStatKey;
    if (effectiveStat === 'combat') mods.combat = statGain;
    else if (effectiveStat === 'charisma') mods.charisma = statGain;
    else if (effectiveStat === 'forceLevel' && state.forceSensitive) mods.forceLevel = statGain;
    else mods.intellect = statGain;

    const updatedStats = applyScaledStatMods(
      state,
      mods,
      younglingDrill ? younglingDrill.forceAlignmentDelta : 0
    );
    const opStatKey: 'intellect' | 'combat' | 'charisma' | 'forceLevel' =
      effectiveStat === 'combat'
        ? 'combat'
        : effectiveStat === 'charisma'
          ? 'charisma'
          : effectiveStat === 'forceLevel' && state.forceSensitive
            ? 'forceLevel'
            : 'intellect';
    const actualStatGain = updatedStats.applied[opStatKey];
    const opStatLabel =
      opStatKey === 'forceLevel' ? 'FRC' : opStatKey === 'combat' ? 'CBM' : opStatKey === 'charisma' ? 'CHR' : 'INT';
    const opStatNote = actualStatGain > 0 ? ` · +${actualStatGain} ${opStatLabel}` : '';

    const isFrontLedgerOp = op.id.endsWith('__op_front_ledger');
    const nextHeat = isFrontLedgerOp
      ? clamp((state.galactic_heat ?? 0) - 6, 0, 100)
      : state.galactic_heat;
    const heatNote = isFrontLedgerOp ? ' · -6 Galactic Heat' : '';
    const lightNote = younglingDrill ? ` · +${younglingDrill.forceAlignmentDelta} Light` : '';

    const entry: ChronicleEntry = {
      id: makeLogId('job_op', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: younglingDrill
        ? `Temple Drill Complete: ${op.title}`
        : `Operation Complete: ${op.title}`,
      body: younglingDrill
        ? `Completed ${op.title} as ${job.title} at the Coruscant Jedi Temple — earned +${op.creditReward.toLocaleString()} cr Temple stipend, +${op.repReward} Order Standing, and +${op.meritReward} Duty Merit (${nextMerit}/100)${opStatNote}${lightNote}.`
        : `Executed ${op.title} as ${job.title} — earned +${op.creditReward.toLocaleString()} cr hazard payout, +${op.repReward} Standing, and +${op.meritReward} Duty Merit (${nextMerit}/100)${opStatNote}${heatNote}.`,
    };

    let nextState: CharacterState = {
      ...apJobOp.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      promotionMerit: nextMerit,
      factionRep: nextRep,
      stats: updatedStats.stats,
      statProgress: updatedStats.statProgress,
      forceLevel: updatedStats.forceLevel,
      forceAlignment: updatedStats.forceAlignment,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    };

    if (!younglingDrill && job.rankTier >= 4) {
      nextState = recordGameplayDivergenceSignal(
        nextState,
        {
          kind: 'career_milestone',
          title: job.title,
          rankTier: job.rankTier,
          isPromotion: false,
        },
        catalog
      );
    }

    return {
      success: true,
      passed: true,
      message: younglingDrill
        ? `${op.title} complete! +${op.creditReward.toLocaleString()} cr stipend · +${op.meritReward} Merit (${nextMerit}/100) · +${op.repReward} Jedi Rep${opStatNote}${lightNote}.`
        : `${op.title} succeeded! +${op.creditReward.toLocaleString()} cr · +${op.meritReward} Merit (${nextMerit}/100) · +${op.repReward} Rep${opStatNote}${heatNote}.`,
      state: nextState,
    };
  }

  // Safe instructor feedback for Temple Youngling drills vs. adult setback
  if (younglingDrill) {
    const meritConsolation = 6;
    const nextMerit = clamp(curMerit + meritConsolation, 0, 100);
    const entry: ChronicleEntry = {
      id: makeLogId('job_op_fail', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Temple Drill Practice: ${op.title}`,
      body: `Your Temple instructor paused ${op.title} to help refine your focus and posture (+${meritConsolation} Duty Merit for perseverance).`,
    };
    return {
      success: true,
      passed: false,
      message: `${op.title} needed more focus — your instructor guided your form (+${meritConsolation} Merit, -2 Health fatigue, -3 Morale).`,
      state: {
        ...apJobOp.state,
        promotionMerit: nextMerit,
        stats: {
          ...apJobOp.state.stats,
          health: clamp(apJobOp.state.stats.health - 2, 10, 100),
          morale: clamp(apJobOp.state.stats.morale - 3, 0, 100),
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Failed high-stakes or tactical operation: modest grit merit, minor injury/morale bruise
  const meritConsolation = op.riskTier === 'high_stakes' ? 6 : 8;
  const nextMerit = clamp(curMerit + meritConsolation, 0, 100);
  const healthLoss = op.riskTier === 'high_stakes' ? -12 : -7;
  const moraleLoss = op.riskTier === 'high_stakes' ? -8 : -5;
  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 3, -100, 100);

  const entry: ChronicleEntry = {
    id: makeLogId('job_op_fail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Operation Setback: ${op.title}`,
    body: `${op.title} encountered heavy resistance—you extracted safely (+${meritConsolation} Duty Merit for effort, ${healthLoss} Health).`,
  };

  return {
    success: true,
    passed: false,
    message: `${op.title} hit resistance (${healthLoss} Health, ${moraleLoss} Morale, +${meritConsolation} grit Merit).`,
    state: {
      ...apJobOp.state,
      promotionMerit: nextMerit,
      factionRep: nextRep,
      stats: {
        ...apJobOp.state.stats,
        health: clamp(apJobOp.state.stats.health + healthLoss, 5, 100),
        morale: clamp(apJobOp.state.stats.morale + moraleLoss, 0, 100),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

const CAREER_PATH_ROMAN: Record<number, string> = {
  0: '0',
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
  11: 'XI',
  12: 'XII',
  13: 'XIII',
  14: 'XIV',
  15: 'XV',
  16: 'XVI',
  17: 'XVII',
  18: 'XVIII',
  19: 'XIX',
  20: 'XX',
};

function findShortestLadderToTier(
  startJob: JobData | null,
  targetTier: number,
  catalog: GameCatalog
): Array<{ jobId: string; title: string; rankTier: number }> {
  if (!startJob || startJob.rankTier >= targetTier) return [];
  const queue: Array<{ job: JobData; path: Array<{ jobId: string; title: string; rankTier: number }> }> = [
    { job: startJob, path: [] },
  ];
  const visited = new Set<string>([startJob.id]);
  let bestPartial: Array<{ jobId: string; title: string; rankTier: number }> = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const branchIds = getBranchTargetIds(current.job);
    for (const nextId of branchIds) {
      if (visited.has(nextId)) continue;
      visited.add(nextId);
      const nextJob = getJobById(catalog, nextId);
      if (!nextJob) continue;
      const nextPath = [
        ...current.path,
        { jobId: nextJob.id, title: nextJob.title, rankTier: nextJob.rankTier },
      ];
      if (nextJob.rankTier >= targetTier) {
        return nextPath;
      }
      if (nextPath.length > bestPartial.length) {
        bestPartial = nextPath;
      }
      if (nextPath.length < 22) {
        queue.push({ job: nextJob, path: nextPath });
      }
    }
  }
  return bestPartial;
}

/**
 * Computes a complete Tier 1–20 Career Path projection for the Active Duty tab,
 * showing current rank tier, milestones (T1, T3, T6, T10, T12, T15, T18, T20),
 * exact requirement checklists, and direct UI shortcuts.
 */
export function getCareerPathSummary(
  state: CharacterState,
  catalog: GameCatalog
): CareerPathSummary {
  const currentJob = getJobById(catalog, state.currentJobId);
  const profile = getTierAuthorityProfile(state, catalog);
  const currentTier = profile.rankTier;
  const highestRankTier = Math.max(currentTier, state.highestRankTier ?? 0);
  const factionObj = catalog.factions.find((f) => f.id === state.factionId);
  const factionName = factionObj?.shortName ?? factionObj?.name ?? state.factionId;

  const altEra =
    state.galacticState?.timelineMode === 'divergent'
      ? state.galacticState.activeAlternateEra ?? null
      : null;
  const isFactionPreserved = Boolean(altEra);
  const isSovereign = Boolean(
    currentTier >= 15 || (altEra && altEra.sovereignClaimed !== false)
  );

  const promoCheck = checkPromotionEligibility(state, catalog);
  const primaryPromoOpt =
    promoCheck.options.find((o) => o.eligible) ?? promoCheck.options[0] ?? null;
  const directives = getGalacticDirectivesForCharacter(state, catalog);
  const preserveDir = directives.find((d) => d.id === 'preserve_faction_regime');
  const sovereignDir = directives.find((d) => d.id === 'diverge_timeline');

  const blockedAlertReason = state.prison
    ? 'Unavailable while incarcerated'
    : state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId
      ? 'Resolve active alert modal first'
      : isOutOfActions(state)
        ? 'No actions left this year'
        : null;

  const buildPromotionRequirements = (targetTier: number): CareerPathRequirement[] => {
    const reqs: CareerPathRequirement[] = [
      {
        id: `tier_${targetTier}_rank`,
        label: `Reach Rank Tier ${targetTier}+`,
        met: currentTier >= targetTier,
        detail: `Current: Tier ${currentTier}`,
      },
    ];
    if (currentTier >= targetTier) {
      return reqs;
    }
    if (!currentJob) {
      reqs.push({
        id: `tier_${targetTier}_job`,
        label: 'Hold an active career posting',
        met: false,
        detail: 'Select an entry career in Job Board',
      });
      return reqs;
    }
    if (primaryPromoOpt) {
      const effYrs =
        primaryPromoOpt.effectiveYearsRequired ?? currentJob.promotionPath.yearsRequired;
      const yrsServed = primaryPromoOpt.yearsServed ?? state.yearsInCurrentJob;
      const reqMerit = primaryPromoOpt.requiredMerit ?? 0;
      const curMerit = state.promotionMerit ?? 0;
      const reqRep = primaryPromoOpt.reqRep ?? 0;
      const curRep = primaryPromoOpt.currentRep ?? 0;

      reqs.push({
        id: `tier_${targetTier}_tenure`,
        label: `Next Step (${primaryPromoOpt.targetJob.title}): Tenure ${yrsServed}/${effYrs} yrs`,
        met: yrsServed >= effYrs,
      });
      if (reqMerit > 0) {
        reqs.push({
          id: `tier_${targetTier}_merit`,
          label: `Duty Merit ${curMerit}/${reqMerit}`,
          met: curMerit >= reqMerit,
        });
      }
      if (reqRep > 0) {
        reqs.push({
          id: `tier_${targetTier}_rep`,
          label: `${factionName} Standing ${curRep}/${reqRep}`,
          met: curRep >= reqRep,
        });
      }
      const extraBlockers = primaryPromoOpt.reasons.filter(
        (r) =>
          !/Requires \d+ yr|Requires Duty Merit|faction standing/i.test(r)
      );
      if (extraBlockers.length > 0) {
        reqs.push({
          id: `tier_${targetTier}_extra`,
          label: extraBlockers[0],
          met: false,
        });
      }
    }
    return reqs;
  };

  const resolvePromoOrJobsShortcut = (): {
    type: CareerPathShortcutType;
    label: string | null;
    targetJobId?: string;
    disabledReason?: string | null;
  } => {
    if (!currentJob) {
      return {
        type: 'open_jobs',
        label: state.age >= 16 ? 'Browse Job Board' : 'Youth (Age 16+ Required)',
        disabledReason: state.age < 16 ? 'Must reach Age 16 to enlist' : null,
      };
    }
    if (promoCheck.eligible && promoCheck.nextJob) {
      return {
        type: 'promote_next',
        label: `Promote to ${promoCheck.nextJob.title}`,
        targetJobId: promoCheck.nextJob.id,
        disabledReason: state.prison ? 'Unavailable in prison' : null,
      };
    }
    return {
      type: 'open_jobs',
      label: 'Explore Career Board',
      disabledReason: null,
    };
  };

  // Milestone 1: Tier 1 First Commission
  const m1Reached = currentTier >= 1;
  const m1Shortcut = !m1Reached
    ? {
        type: 'open_jobs' as CareerPathShortcutType,
        label: state.age >= 16 ? 'Browse Job Board' : 'Unlock Jobs at Age 16',
        disabledReason: state.age < 16 ? 'Must be Age 16+ to hold a career' : null,
      }
    : {
        type: 'open_jobs' as CareerPathShortcutType,
        label: 'View Career Board',
        disabledReason: null,
      };

  // Milestone 3: Tier 3 Officer / Specialist Commission
  const m3Reached = currentTier >= 3;
  const m3Shortcut = m3Reached
    ? {
        type: 'open_sovereignty' as CareerPathShortcutType,
        label: 'Open Sovereignty Matrix',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 6: Tier 6 Faction Survival & Sector Command
  const m6Reached = currentTier >= 6;
  let m6Shortcut: {
    type: CareerPathShortcutType;
    label: string | null;
    targetJobId?: string;
    disabledReason?: string | null;
  };
  if (isFactionPreserved) {
    m6Shortcut = {
      type: 'open_sovereignty',
      label: 'View Preserved Regime',
      disabledReason: null,
    };
  } else if (m6Reached && preserveDir?.unlocked) {
    const costShortfall =
      state.credits < preserveDir.costCredits
        ? `Need ${preserveDir.costCredits.toLocaleString()} cr`
        : null;
    m6Shortcut = {
      type: 'preserve_faction',
      label: `Preserve ${factionName} Order`,
      disabledReason: blockedAlertReason ?? costShortfall,
    };
  } else {
    m6Shortcut = resolvePromoOrJobsShortcut();
  }

  // Milestone 10: Tier 10 High Command & Cabinet Authority
  const m10Reached = currentTier >= 10;
  const m10Shortcut = m10Reached
    ? {
        type: 'open_leadership' as CareerPathShortcutType,
        label: 'Open Leadership & Cabinet',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 12: Tier 12 Supreme Apex Authority
  const m12Reached = currentTier >= 12;
  const m12Shortcut = m12Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'Open Supremacy Throne Panel',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 15: Tier 15 Emperor / Supreme Sovereign
  const m15Reached = isSovereign;
  let m15Shortcut: {
    type: CareerPathShortcutType;
    label: string | null;
    targetJobId?: string;
    disabledReason?: string | null;
  };
  if (m15Reached) {
    m15Shortcut = {
      type: 'open_supremacy',
      label: 'Open Mythic Sovereign Powers',
      disabledReason: null,
    };
  } else if (m12Reached && sovereignDir?.unlocked) {
    const costShortfall =
      state.credits < sovereignDir.costCredits
        ? `Need ${sovereignDir.costCredits.toLocaleString()} cr`
        : null;
    m15Shortcut = {
      type: 'claim_throne',
      label: 'Claim Sovereign Throne',
      disabledReason: blockedAlertReason ?? costShortfall,
    };
  } else if (m6Reached) {
    m15Shortcut =
      promoCheck.eligible && promoCheck.nextJob
        ? {
            type: 'promote_next',
            label: `Promote to ${promoCheck.nextJob.title}`,
            targetJobId: promoCheck.nextJob.id,
            disabledReason: state.prison ? 'Unavailable in prison' : null,
          }
        : {
            type: 'open_supremacy',
            label: 'Inspect Throne Requirements',
            disabledReason: null,
          };
  } else {
    m15Shortcut = resolvePromoOrJobsShortcut();
  }

  // Milestone 18: Tier 18 Dynastic Sovereign-Regent & 5-Slot Cabinet
  const m18Reached = currentTier >= 18;
  const m18Shortcut = m18Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'Enact Dynastic Succession Laws',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  // Milestone 20: Tier 20 Eternal Cosmic Sovereign
  const m20Reached = currentTier >= 20;
  const m20Shortcut = m20Reached
    ? {
        type: 'open_supremacy' as CareerPathShortcutType,
        label: 'Proclaim Eternal Galactic Pax',
        disabledReason: null,
      }
    : resolvePromoOrJobsShortcut();

  const m6Requirements: CareerPathRequirement[] = [
    ...buildPromotionRequirements(6),
    {
      id: 'tier_6_preserve_directive',
      label: `Preserve ${factionName} Order & Defy Collapse`,
      met: isFactionPreserved,
      detail: isFactionPreserved
        ? `${altEra?.shortName ?? factionName} is protected from dissolution`
        : m6Reached && preserveDir
          ? `Ready (${preserveDir.costCredits.toLocaleString()} cr · 1 Action · ${preserveDir.successChance}% odds)`
          : 'Unlocks at Rank Tier 6+ or during Era Collapse Alerts',
    },
  ];

  const m10Ladder = findShortestLadderToTier(currentJob ?? null, 10, catalog);
  const m12Ladder = findShortestLadderToTier(currentJob ?? null, 12, catalog);
  const m12Requirements: CareerPathRequirement[] = [
    ...buildPromotionRequirements(12),
    {
      id: 'tier_12_ladder',
      label:
        m12Reached
          ? `Supreme Apex Office Held (${currentJob?.title ?? 'Tier 12+'})`
          : m12Ladder.length > 0
            ? `${m12Ladder.length} rank${m12Ladder.length === 1 ? '' : 's'} remaining on ladder to Tier 12`
            : currentJob
              ? 'Switch to a Supreme-track career on Job Board if branch caps below Tier 12'
              : 'Commission into a faction career first',
      met: m12Reached,
    },
  ];

  const throneCost = sovereignDir?.costCredits ?? 5000;
  const m15Requirements: CareerPathRequirement[] = [
    {
      id: 'tier_15_tier12_gate',
      label: 'Hold Rank Tier 12+ Supreme Office',
      met: m12Reached,
      detail: m12Reached ? `Cleared (${currentJob?.title ?? 'Tier 12+'})` : `Current: Tier ${currentTier} / 12`,
    },
    {
      id: 'tier_15_resources',
      label: `Have 1 Annual Action & ${throneCost.toLocaleString()} cr Treasury`,
      met: isSovereign || (hasActionPoints(state) && state.credits >= throneCost),
      detail: `${state.actionsRemaining} action · ${state.credits.toLocaleString()} cr`,
    },
    {
      id: 'tier_15_directive',
      label: 'Reach Rank Tier 15+ or Execute Claim Sovereign Throne',
      met: m15Reached,
      detail: isSovereign
        ? `Crowned in ${altEra?.name ?? currentJob?.title ?? 'Sovereign Office'}`
        : sovereignDir?.unlocked
          ? `${sovereignDir.successChance}% Ascension Odds`
          : 'Locked until Rank Tier 12+',
    },
  ];

  const m18Ladder = findShortestLadderToTier(currentJob ?? null, 18, catalog);
  const m20Ladder = findShortestLadderToTier(currentJob ?? null, 20, catalog);

  const rawMilestones: Array<Omit<CareerPathMilestone, 'status'> & { reached: boolean }> = [
    {
      tier: 1,
      tierRoman: 'I',
      title: 'Enlistment & First Commission',
      shortLabel: 'T1 Enlist',
      subtitle: 'Enter an active faction or civilian career track to begin earning salary and Duty Merit.',
      reached: m1Reached,
      unlockSummary: 'Unlocks Local Field Operations (Tier I) & Duty Minigames',
      requirements: [
        {
          id: 'tier_1_age',
          label: 'Reach Age 16+',
          met: state.age >= 16,
          detail: `Current Age: ${state.age}`,
        },
        {
          id: 'tier_1_job',
          label: 'Hold an Active Career Posting',
          met: m1Reached,
          detail: currentJob ? `${currentJob.title} (Tier ${currentJob.rankTier})` : 'Unassigned',
        },
      ],
      ladderPreview: [],
      shortcutType: m1Shortcut.type,
      shortcutLabel: m1Shortcut.label,
      shortcutDisabledReason: m1Shortcut.disabledReason,
    },
    {
      tier: 3,
      tierRoman: 'III',
      title: 'Officer & Specialist Rank',
      shortLabel: 'T3 Officer',
      subtitle: 'Mid-tier command standing unlocking Planetary Charters, Rank Investiture Regalia, and Subordinate Officers.',
      reached: m3Reached,
      unlockSummary: 'Unlocks Planetary Charters, Subordinate Delegation & Regalia',
      requirements: buildPromotionRequirements(3),
      ladderPreview: findShortestLadderToTier(currentJob ?? null, 3, catalog),
      shortcutType: m3Shortcut.type,
      shortcutLabel: m3Shortcut.label,
      shortcutTargetJobId: m3Shortcut.targetJobId,
      shortcutDisabledReason: m3Shortcut.disabledReason,
    },
    {
      tier: 6,
      tierRoman: 'VI',
      title: 'Faction Survival & Sector Command',
      shortLabel: 'T6 Survival',
      subtitle: 'Critical survival threshold: keep your faction from dissolving at era collapse while keeping your exact rank & career ladder.',
      reached: m6Reached,
      unlockSummary: 'Unlocks Preserve Faction Order, Sabotage & Command Policies',
      requirements: m6Requirements,
      ladderPreview: findShortestLadderToTier(currentJob ?? null, 6, catalog),
      shortcutType: m6Shortcut.type,
      shortcutLabel: m6Shortcut.label,
      shortcutTargetJobId: m6Shortcut.targetJobId,
      shortcutDisabledReason: m6Shortcut.disabledReason,
    },
    {
      tier: 10,
      tierRoman: 'X',
      title: 'High Command & 4-Slot Council',
      shortLabel: 'T10 Command',
      subtitle: 'Oversector High Command standing unlocking 4 Subordinate Council seats, 2 Doctrine Slots, and Echelon V Statecraft.',
      reached: m10Reached,
      unlockSummary: 'Unlocks 4 Subordinate Council Slots & Echelon V Prerogatives',
      requirements: buildPromotionRequirements(10),
      ladderPreview: m10Ladder,
      shortcutType: m10Shortcut.type,
      shortcutLabel: m10Shortcut.label,
      shortcutTargetJobId: m10Shortcut.targetJobId,
      shortcutDisabledReason: m10Shortcut.disabledReason,
    },
    {
      tier: 12,
      tierRoman: 'XII',
      title: 'Supreme Apex Office',
      shortLabel: 'T12 Apex',
      subtitle: 'Supreme faction head of state or commander (Grand Moff, Grand Admiral, Supreme Chancellor, Dark Lord, or Grand Master).',
      reached: m12Reached,
      unlockSummary: 'Unlocks 3 Doctrine Slots, Claim Sovereign Throne & Era Override',
      requirements: m12Requirements,
      ladderPreview: m12Ladder,
      shortcutType: m12Shortcut.type,
      shortcutLabel: m12Shortcut.label,
      shortcutTargetJobId: m12Shortcut.targetJobId,
      shortcutDisabledReason: m12Shortcut.disabledReason,
    },
    {
      tier: 15,
      tierRoman: 'XV',
      title: 'Emperor / Supreme Sovereign',
      shortLabel: 'T15 Throne',
      subtitle: 'Ascend above canonical history to inaugurate your own Alternate Era, unlock 4 Doctrine Slots, and wield Mythic Powers.',
      reached: m15Reached,
      unlockSummary: 'Unlocks 4th Doctrine Slot, Tier XV Reign & Crisis Campaign',
      requirements: m15Requirements,
      ladderPreview: findShortestLadderToTier(currentJob ?? null, 15, catalog),
      shortcutType: m15Shortcut.type,
      shortcutLabel: m15Shortcut.label,
      shortcutTargetJobId: m15Shortcut.targetJobId,
      shortcutDisabledReason: m15Shortcut.disabledReason,
    },
    {
      tier: 18,
      tierRoman: 'XVIII',
      title: 'Dynastic Sovereign-Regent',
      shortLabel: 'T18 Dynasty',
      subtitle: 'Unlocks Echelon VII Supremacy, 5 Doctrine Chamber Slots, 6 Subordinate Council seats, and binding Dynastic Succession Laws.',
      reached: m18Reached,
      unlockSummary: 'Unlocks 5th Doctrine Slot, 6th Council Seat & Succession Laws',
      requirements: buildPromotionRequirements(18),
      ladderPreview: m18Ladder,
      shortcutType: m18Shortcut.type,
      shortcutLabel: m18Shortcut.label,
      shortcutTargetJobId: m18Shortcut.targetJobId,
      shortcutDisabledReason: m18Shortcut.disabledReason,
    },
    {
      tier: 20,
      tierRoman: 'XX',
      title: 'Eternal Cosmic Sovereign',
      shortLabel: 'T20 Eternal',
      subtitle: 'Ultimate Tier XX pinnacle of all 15 Star Wars eras: Proclaim Eternal Galactic Hegemony and automatic Tier XII heir investiture.',
      reached: m20Reached,
      unlockSummary: 'Unlocks Tier XX Eternal Galactic Pax & Eternal Cosmic Regalia',
      requirements: buildPromotionRequirements(20),
      ladderPreview: m20Ladder,
      shortcutType: m20Shortcut.type,
      shortcutLabel: m20Shortcut.label,
      shortcutTargetJobId: m20Shortcut.targetJobId,
      shortcutDisabledReason: m20Shortcut.disabledReason,
    },
  ];

  let nextGoalAssigned = false;
  let nextMilestoneTier: CareerPathMilestoneTier | null = null;
  const milestones: CareerPathMilestone[] = rawMilestones.map((m) => {
    let status: 'reached' | 'current_goal' | 'locked' = 'locked';
    if (m.reached) {
      status = 'reached';
    } else if (!nextGoalAssigned) {
      status = 'current_goal';
      nextGoalAssigned = true;
      nextMilestoneTier = m.tier;
    }
    const { reached: _r, ...rest } = m;
    return { ...rest, status };
  });

  const displayTier = Math.min(20, Math.max(isSovereign ? 15 : 0, currentTier));
  const progressPct = Math.round((displayTier / 20) * 100);

  return {
    currentTier: displayTier,
    currentTierRoman: CAREER_PATH_ROMAN[displayTier] ?? String(displayTier),
    currentJobTitle: currentJob
      ? currentJob.title
      : state.retirement
        ? `Retired ${state.retirement.formerJobTitle}`
        : 'Unassigned Citizen',
    factionName,
    highestRankTier,
    maxTier: 20,
    progressPct,
    isFactionPreserved,
    isSovereign,
    nextMilestoneTier,
    activeAlternateEraName: altEra?.name ?? null,
    milestones,
  };
}

/**
 * Projects the next approaching galactic era transition or era end-year so Chronicle
 * and Career views can warn players within 5 years and surface Tier 6+ Survival vs Tier 12+ Throne readiness.
 */
export function getEraHorizonForecast(
  state: CharacterState,
  catalog: GameCatalog
): EraHorizonForecast | null {
  const era = getEffectiveEraData(state, catalog) ?? getEraById(catalog, state.eraId);
  if (!era) return null;

  const isDivergentTimeline = state.galacticState?.timelineMode === 'divergent';
  const profile = getTierAuthorityProfile(state, catalog);
  const rankTier = profile.rankTier;
  const currentFaction = getFactionById(catalog, state.factionId);
  const currentFactionName = currentFaction?.name ?? state.factionId;

  const candidateTransitions = isDivergentTimeline
    ? []
    : (catalog.transitions ?? [])
        .filter(
          (tr) =>
            !state.triggeredTransitions.includes(tr.id) &&
            tr.trigger_year >= state.currentYear &&
            (tr.from_era === state.eraId || tr.to_era !== state.eraId)
        )
        .sort((a, b) => a.trigger_year - b.trigger_year);

  const nextTransition = candidateTransitions[0] ?? null;
  const nextEraId = nextTransition?.to_era ?? era.nextEraId ?? null;
  const nextEra = nextEraId ? getEraById(catalog, nextEraId) : undefined;
  const nextEraName = nextEra?.name ?? (nextEraId ? nextEraId.replace(/_/g, ' ') : null);

  if (!nextTransition && !nextEraId && !isDivergentTimeline) {
    return null;
  }

  const triggerYear = nextTransition ? nextTransition.trigger_year : era.endYear;
  const yearsRemaining = Math.max(0, triggerYear - state.currentYear);
  const withinWarningWindow = !isDivergentTimeline && yearsRemaining <= 5;

  const transitionMap = era.factionTransitions ?? {};
  const mappedNextFactionId = transitionMap[state.factionId];
  let projectedFactionId = state.factionId;
  if (nextEra) {
    if (nextEra.activeFactions.includes(state.factionId)) {
      projectedFactionId = state.factionId;
    } else if (mappedNextFactionId && nextEra.activeFactions.includes(mappedNextFactionId)) {
      projectedFactionId = mappedNextFactionId;
    } else {
      projectedFactionId = nextEra.defaultFactionId;
    }
  } else if (mappedNextFactionId) {
    projectedFactionId = mappedNextFactionId;
  }

  const projectedFaction = getFactionById(catalog, projectedFactionId);
  const projectedFactionName = projectedFaction?.name ?? projectedFactionId;
  const factionTransitionSummary =
    projectedFactionId === state.factionId
      ? `${currentFactionName} persists into ${nextEraName ?? 'the coming era'}`
      : `${currentFactionName} → Transforms into ${projectedFactionName}`;

  const canPreserveFaction = rankTier >= 6;
  const canClaimSupremeThrone = rankTier >= 12;

  const survivalReadinessLabel = canPreserveFaction
    ? `Tier ${rankTier}/6+ Ready — Can keep ${currentFactionName} alive`
    : `Locked (Tier ${rankTier}/6) — Need Tier 6+ to prevent collapse`;
  const throneReadinessLabel = canClaimSupremeThrone
    ? `Tier ${rankTier}/12+ Ready — Can claim Emperor / Supreme Throne`
    : `Locked (Tier ${rankTier}/12) — Reach Tier 12+ to claim Throne`;

  let recommendedStep = 'Advance your career to Tier 6+ before the era shift to keep your faction intact.';
  if (isDivergentTimeline) {
    recommendedStep = canClaimSupremeThrone
      ? 'Sovereign authority active — enforce Sector Stability and Mythic Directives in Career.'
      : 'Faction preserved — promote through your career ladder to Tier 12+ to claim the Supreme Throne.';
  } else if (canClaimSupremeThrone) {
    recommendedStep = 'Supreme Throne unlocked — seize Sovereign Command or reshape the coming transition.';
  } else if (canPreserveFaction) {
    recommendedStep = `Tier ${rankTier} grants Faction Preservation! Prepare credits/hegemony or promote toward Tier 12+ for the Throne.`;
  }

  return {
    currentEraId: era.id,
    currentEraName: era.name,
    nextEraId,
    nextEraName,
    transitionId: nextTransition?.id ?? null,
    transitionTitle: nextTransition?.title ?? `${era.name} Transition`,
    triggerYear,
    yearsRemaining,
    withinWarningWindow,
    isDivergentTimeline,
    currentFactionId: state.factionId,
    currentFactionName,
    projectedFactionId,
    projectedFactionName,
    factionTransitionSummary,
    canPreserveFaction,
    canClaimSupremeThrone,
    rankTier,
    survivalReadinessLabel,
    throneReadinessLabel,
    recommendedStep,
  };
}

export interface ApexJobLadderStep {
  job: JobData;
  tier: number;
  roman: string;
  echelonLabel: string;
  status: 'completed' | 'current' | 'next_eligible' | 'next_locked' | 'upcoming';
  isDirectNext: boolean;
  eligibleToPromote: boolean;
  unmetReasons: string[];
  requiredStatsSummary: string;
}

const APEX_TIER_ROMAN: Record<number, string> = {
  16: 'XVI',
  17: 'XVII',
  18: 'XVIII',
  19: 'XIX',
  20: 'XX',
};

/**
 * Resolves the character's Tier 16–20 Apex & Supremacy job ladder from the era's career data.
 * Traces the active job's promotion chain first (both backward and forward across Tiers 16–20),
 * falling back to the active faction's primary Tier 16–20 ladder when unassigned or on a standalone role.
 */
export function getApexJobLadderForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): ApexJobLadderStep[] {
  const eraJobs = getJobsForEra(catalog, state.eraId);
  if (eraJobs.length === 0) return [];

  const byId = new Map<string, JobData>();
  for (const job of catalog.jobs) {
    byId.set(job.id, job);
  }
  const currentJob = getJobById(catalog, state.currentJobId);
  const promoOptions = currentJob ? getPromotionOptions(state, catalog) : [];
  const promoById = new Map(promoOptions.map((opt) => [opt.targetJob.id, opt]));

  const getNextId = (job: JobData): string | null =>
    job.promotionPath?.nextJobId ??
    job.promotion_path ??
    (Array.isArray(job.promotion_paths) && job.promotion_paths.length > 0
      ? job.promotion_paths[0]
      : null);

  const collected = new Map<number, JobData>();

  // 1. Trace forward from currentJob up through Tier 20
  if (currentJob) {
    let cursor: JobData | undefined = currentJob;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      if (cursor.rankTier >= 16 && cursor.rankTier <= 20 && !collected.has(cursor.rankTier)) {
        collected.set(cursor.rankTier, cursor);
      }
      const nextId = getNextId(cursor);
      cursor = nextId ? byId.get(nextId) : undefined;
    }

    // Also trace backward if currently inside Tier 17–20 so passed Tier 16–19 steps are shown
    if (currentJob.rankTier >= 17) {
      let backTargetId: string | null = currentJob.id;
      let guard = 0;
      while (backTargetId && guard < 10) {
        guard += 1;
        const parent = eraJobs.find((j) => {
          const nid = getNextId(j);
          return (
            nid === backTargetId ||
            (Array.isArray(j.promotion_paths) && j.promotion_paths.includes(backTargetId!))
          );
        });
        if (!parent) break;
        if (parent.rankTier >= 16 && parent.rankTier <= 20 && !collected.has(parent.rankTier)) {
          collected.set(parent.rankTier, parent);
        }
        if (parent.rankTier <= 16) break;
        backTargetId = parent.id;
      }
    }
  }

  // 2. If active career doesn't reach Tier 16–20 (e.g. unassigned or Business Owner),
  // resolve the primary Tier 16→20 chain for the player's current faction in this era.
  if (collected.size < 5) {
    const factionT16 = eraJobs.filter(
      (j) => j.rankTier === 16 && j.faction === state.factionId
    );
    const poolT16 =
      factionT16.length > 0
        ? factionT16
        : eraJobs.filter((j) => j.rankTier === 16);

    const preferredSeed =
      poolT16.find((j) => Boolean(j.requirements?.force_sensitivity) === Boolean(state.forceSensitive)) ??
      poolT16[0];

    if (preferredSeed) {
      let cursor: JobData | undefined = preferredSeed;
      const visited = new Set<string>();
      while (cursor && !visited.has(cursor.id)) {
        visited.add(cursor.id);
        if (cursor.rankTier >= 16 && cursor.rankTier <= 20 && !collected.has(cursor.rankTier)) {
          collected.set(cursor.rankTier, cursor);
        }
        const nextId = getNextId(cursor);
        cursor = nextId ? byId.get(nextId) : undefined;
      }
    }
  }

  const currentTier = getCharacterCareerTier(state, catalog);
  const steps: ApexJobLadderStep[] = [];
  for (const tier of [16, 17, 18, 19, 20]) {
    const job = collected.get(tier);
    if (!job) continue;
    const directOpt = promoById.get(job.id);
    const isCurrent = currentJob?.id === job.id;
    const isCompleted = !isCurrent && currentTier > tier;
    const isDirectNext = Boolean(directOpt);
    const eligibleToPromote = Boolean(directOpt?.eligible);

    const status: ApexJobLadderStep['status'] = isCurrent
      ? 'current'
      : isCompleted
        ? 'completed'
        : isDirectNext
          ? eligibleToPromote
            ? 'next_eligible'
            : 'next_locked'
          : 'upcoming';

    const minStats = job.requirements?.minStats ?? {};
    const statParts: string[] = [];
    if (minStats.intellect) statParts.push(`INT ${minStats.intellect}+`);
    if (minStats.combat) statParts.push(`CMB ${minStats.combat}+`);
    if (minStats.charisma) statParts.push(`CHR ${minStats.charisma}+`);
    if (job.requirements?.force_sensitivity) {
      statParts.push(`Force ${job.requirements.force?.minForceLevel ?? 60}+`);
    }
    const minRep = job.requirements?.minFactionRep ?? job.requirements?.reputation ?? 0;
    if (minRep > 0) statParts.push(`Rep ${minRep}+`);

    steps.push({
      job,
      tier,
      roman: APEX_TIER_ROMAN[tier] ?? `${tier}`,
      echelonLabel:
        tier >= 18
          ? 'Echelon VII · Eternal Cosmic Sovereignty'
          : 'Echelon VI · Superweapon & Sector Hegemony',
      status,
      isDirectNext,
      eligibleToPromote,
      unmetReasons: directOpt?.reasons ?? [],
      requiredStatsSummary: statParts.length > 0 ? statParts.join(' · ') : 'Sovereign Charter',
    });
  }

  return steps;
}

/**
 * Resolves all distinct Tier 16–20 Apex & Supremacy career ladders available across every
 * active faction in the current era, ordered with the player's active faction first.
 */
export function getAllFactionApexLaddersForEra(
  state: CharacterState,
  catalog: GameCatalog
): FactionApexLadderGroup[] {
  const eraJobs = getJobsForEra(catalog, state.eraId);
  if (eraJobs.length === 0) return [];

  const byId = new Map<string, JobData>(catalog.jobs.map((j) => [j.id, j]));
  const currentJob = getJobById(catalog, state.currentJobId);
  const promoOptions = currentJob ? getPromotionOptions(state, catalog) : [];
  const eligiblePromoIds = new Set(
    promoOptions.filter((o) => o.eligible).map((o) => o.targetJob.id)
  );

  const getNextId = (job: JobData): string | null =>
    job.promotionPath?.nextJobId ??
    job.promotion_path ??
    (Array.isArray(job.promotion_paths) && job.promotion_paths.length > 0
      ? job.promotion_paths[0]
      : null);

  const tier16Seeds = eraJobs.filter((j) => j.rankTier === 16);
  const groups: FactionApexLadderGroup[] = [];
  const seenKeys = new Set<string>();

  for (const seed of tier16Seeds) {
    const chain: JobData[] = [];
    let cursor: JobData | undefined = seed;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      if (cursor.rankTier >= 16 && cursor.rankTier <= 20) {
        chain.push(cursor);
      }
      const nextId = getNextId(cursor);
      cursor = nextId ? byId.get(nextId) : undefined;
    }
    if (chain.length === 0) continue;

    const isShadowTrack = seed.id.includes('_uw_shadow_vigo_');
    const isForceTrack = Boolean(seed.requirements?.force_sensitivity);
    const trackLabel = isShadowTrack
      ? 'Shadow Vigo Syndicate'
      : isForceTrack
        ? 'Force Apex Order'
        : 'Sovereign Command';
    const dedupeKey = `${seed.faction}:${trackLabel}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const faction = getFactionById(catalog, seed.faction);
    groups.push({
      factionId: seed.faction,
      factionName: faction?.name ?? seed.faction,
      factionShortName: faction?.shortName ?? seed.faction,
      isPlayerFaction: seed.faction === state.factionId,
      trackLabel,
      steps: chain
        .sort((a, b) => a.rankTier - b.rankTier)
        .map((job) => {
          const minStats = job.requirements?.minStats ?? {};
          const parts: string[] = [];
          if (minStats.intellect) parts.push(`INT ${minStats.intellect}+`);
          if (minStats.combat) parts.push(`CMB ${minStats.combat}+`);
          if (minStats.charisma) parts.push(`CHR ${minStats.charisma}+`);
          if (job.requirements?.force_sensitivity) {
            parts.push(`Force ${job.requirements.force?.minForceLevel ?? 60}+`);
          }
          const minRep = job.requirements?.minFactionRep ?? job.requirements?.reputation ?? 0;
          if (minRep > 0) parts.push(`Rep ${minRep}+`);
          return {
            job,
            tier: job.rankTier,
            roman: APEX_TIER_ROMAN[job.rankTier] ?? `${job.rankTier}`,
            echelonLabel:
              job.rankTier >= 18
                ? 'Echelon VII · Eternal Sovereignty'
                : 'Echelon VI · Sector Hegemony',
            isCurrent: currentJob?.id === job.id,
            isEligibleNext: eligiblePromoIds.has(job.id),
            requiredStatsSummary: parts.length > 0 ? parts.join(' · ') : 'Sovereign Charter',
          };
        }),
    });
  }

  return groups.sort((a, b) => {
    if (a.isPlayerFaction !== b.isPlayerFaction) return a.isPlayerFaction ? -1 : 1;
    return a.factionName.localeCompare(b.factionName) || a.trackLabel.localeCompare(b.trackLabel);
  });
}

export function getUnderworldSyndicateSummary(
  state: CharacterState,
  catalog: GameCatalog
): UnderworldSyndicateSummary {
  return buildUnderworldSyndicateSummary(state, catalog, {
    getJobById,
    getJobsForEra,
    getFactionById,
    getPromotionOptions,
    checkJobEligibility,
  });
}

export {
  UNDERWORLD_FACTION_IDS,
  isUnderworldFaction,
  isVigoJobTitle,
  isShadowVigoJobTitle,
  ensureUnderworldSmugglingState,
  getUnderworldRouteControlTier,
  getUnderworldControlTierLabel,
  getUnderworldPromotionBonuses,
  executeSmugglingRouteAction,
  advanceUnderworldRoutesOnAgeUp,
  getAllCanonFlashpoints,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
  getCanonDivergenceBonusSummary,
  ensureShadowGalaxyRivals,
  exportCharacterAsShadowRivalCode,
  importShadowRivalCode,
  recordShadowRivalShowdownResult,
  BESKAR_ALLOYS,
  CLAN_SIGNETS,
  BESKAR_TACTICAL_MODULES,
  STARSHIP_DECK_MODULES,
  TACTICAL_SHOWDOWN_MOVES,
  forgeBeskarArmorSet,
  installStarshipDeckModule,
  getStarshipDeckBonuses,
  createTacticalShowdownSession,
  resolveTacticalShowdownRound,
  applyTacticalShowdownOutcome,
};

/**
 * Analyzes exact gaps between the character's current stats/merit/rep/tenure/planet
 * and the selected promotion branch, providing 1-tap prep shortcuts for mobile UI.
 */
export function getPromotionGapAnalysis(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): PromotionGapAnalysis | null {
  const check = checkPromotionEligibility(state, catalog, targetJobId);
  const opt =
    (targetJobId ? check.options.find((o) => o.targetJob.id === targetJobId) : undefined) ??
    check.options.find((o) => o.eligible) ??
    check.options[0];
  if (!opt) return null;

  const gaps: PromotionGapEntry[] = [];
  const currentJob = getJobById(catalog, state.currentJobId);
  const effYrs = opt.effectiveYearsRequired ?? currentJob?.promotionPath.yearsRequired ?? 2;
  const yrsServed = opt.yearsServed ?? state.yearsInCurrentJob;
  if (yrsServed < effYrs) {
    const missing = effYrs - yrsServed;
    gaps.push({
      kind: 'tenure',
      label: `Tenure (${yrsServed}/${effYrs} yrs)`,
      currentText: `${yrsServed} yrs`,
      requiredText: `${effYrs} yrs`,
      missingAmount: missing,
      shortcut: 'age_up',
      shortcutLabel: `Advance +${missing} yr${missing === 1 ? '' : 's'} (or earn 40 Merit)`,
    });
  }

  const reqMerit = opt.requiredMerit ?? 0;
  const curMerit = clamp(state.promotionMerit ?? 0, 0, 100);
  if (reqMerit > 0 && curMerit < reqMerit) {
    const missing = reqMerit - curMerit;
    gaps.push({
      kind: 'merit',
      label: `Duty Merit (${curMerit}/${reqMerit})`,
      currentText: `${curMerit}`,
      requiredText: `${reqMerit}`,
      missingAmount: missing,
      shortcut: 'duty_op',
      shortcutLabel: 'Run Field Op (+14–36 Merit)',
    });
  }

  const reqRep = opt.reqRep ?? 0;
  const curRep = opt.currentRep ?? 0;
  if (reqRep > 0 && curRep < reqRep) {
    const missing = reqRep - curRep;
    gaps.push({
      kind: 'rep',
      label: `Faction Standing (${curRep}/${reqRep})`,
      currentText: `${curRep}`,
      requiredText: `${reqRep}`,
      missingAmount: missing,
      shortcut: 'duty_op',
      shortcutLabel: 'Run Duty Op (+3–12 Rep)',
    });
  }

  const requiredPlanets = getRequiredPlanetsForJob(opt.targetJob, catalog);
  if (
    requiredPlanets.length > 0 &&
    !requiredPlanets.some((p) => p.id === state.currentPlanetId)
  ) {
    const dest = requiredPlanets[0];
    gaps.push({
      kind: 'planet',
      label: `Posting World (${dest.name})`,
      currentText: getCurrentPlanet(state, catalog)?.name ?? state.homeworld,
      requiredText: dest.name,
      missingAmount: 1,
      shortcut: 'travel_planet',
      shortcutLabel: `Travel to ${dest.name}`,
      planetId: dest.id,
      planetName: dest.name,
    });
  }

  // Parse stat/force/age blockers cleanly from evaluation reasons
  for (const reason of opt.reasons) {
    const statMatch = reason.match(/^Requires (Intellect|Combat|Charisma) (\d+)\+/i);
    if (statMatch) {
      const statKey = statMatch[1].toLowerCase() as 'intellect' | 'combat' | 'charisma';
      const reqVal = Number(statMatch[2]);
      const charismaBoost = statKey === 'charisma' ? Math.floor((state.politicalPromotionBoost ?? 0) / 5) : 0;
      const curVal =
        evaluateStatCheck(state, { stat: statKey, threshold: reqVal }, catalog).current +
        charismaBoost;
      gaps.push({
        kind: 'stat',
        label: `${statMatch[1]} (${curVal}/${reqVal}+)`,
        currentText: `${curVal}`,
        requiredText: `${reqVal}+`,
        missingAmount: Math.max(1, reqVal - curVal),
        shortcut: 'train_stat',
        shortcutLabel: `Boost ${statMatch[1]} via Duty Ops`,
      });
    } else if (/^Requires Force Attunement (\d+)\+/i.test(reason)) {
      const reqForce = Number(reason.match(/(\d+)\+/)?.[1] ?? 10);
      const curForce = evaluateStatCheck(
        state,
        { stat: 'forceLevel', threshold: reqForce },
        catalog
      ).current;
      gaps.push({
        kind: 'force',
        label: `Force Attunement (${curForce}/${reqForce}+)`,
        currentText: `${curForce}`,
        requiredText: `${reqForce}+`,
        missingAmount: Math.max(1, reqForce - curForce),
        shortcut: 'force_train',
        shortcutLabel: 'Train Force Power in Life',
      });
    } else if (/^Requires Age (\d+)\+/i.test(reason)) {
      const reqAge = Number(reason.match(/(\d+)\+/)?.[1] ?? 18);
      gaps.push({
        kind: 'age',
        label: `Minimum Age (${state.age}/${reqAge}+)`,
        currentText: `${state.age}`,
        requiredText: `${reqAge}+`,
        missingAmount: Math.max(1, reqAge - state.age),
        shortcut: 'age_up',
        shortcutLabel: `Age Up +${Math.max(1, reqAge - state.age)} yr`,
      });
    }
  }

  return {
    targetJobId: opt.targetJob.id,
    targetJobTitle: opt.targetJob.title,
    ready: opt.eligible,
    gaps,
    summaryText: opt.eligible
      ? `All requirements met — ready to promote to ${opt.targetJob.title}.`
      : gaps.length > 0
        ? `${gaps.length} gate${gaps.length === 1 ? '' : 's'} remaining: ${gaps.map((g) => g.label).join(' · ')}`
        : opt.reasons.join(' · '),
  };
}

/**
 * Summarizes planetary territory control, regime preservation, and stability readiness
 * for the Sovereignty War Room header.
 */
export function getRegimeStabilitySummary(
  state: CharacterState,
  catalog: GameCatalog
): RegimeStabilitySummary {
  const planets = catalog.planets ?? [];
  const controlledPlanetsCount = planets.filter(
    (p) => getEffectivePlanetController(state, p.id, catalog) === state.factionId
  ).length;
  const gState = ensureGalacticTimelineState(state, catalog);
  const profile = getTierAuthorityProfile(state, catalog);
  const altEra =
    gState.timelineMode === 'divergent' ? gState.activeAlternateEra ?? null : null;
  const isPreservedRegime = Boolean(altEra);
  const isSupremeSovereign = Boolean(
    profile.rankTier >= 12 || profile.isTrackApex || (altEra && altEra.sovereignClaimed !== false)
  );
  const rankTier = Math.max(profile.rankTier, profile.effectiveAuthorityTier);
  const canFortifySector = rankTier >= 6 || isPreservedRegime || isSupremeSovereign;
  const fortifyCost = isSupremeSovereign ? 2500 : 1200;
  const activePoliciesCount = state.commandState?.activePolicyIds?.length ?? 0;

  return {
    controlledPlanetsCount,
    totalPlanetsCount: planets.length,
    hegemonyPct: gState.factionPowerBalance[state.factionId] ?? 50,
    isPreservedRegime,
    isSupremeSovereign,
    canFortifySector,
    fortifyCost,
    activePoliciesCount,
    rankTier: profile.rankTier,
  };
}

/**
 * Tier 6+ / Sovereign action to fortify sector garrisons, reinforce hegemony,
 * and stabilize contested worlds across the galaxy.
 */
export function executeRegimeStabilityAction(
  state: CharacterState,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Sector fortification requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
    };
  }
  const apFortify = spendActionPoint(state, 'regime:fortify_sector');
  if (!apFortify.allowed) {
    return { state, success: false, message: apFortify.message };
  }
  const summary = getRegimeStabilitySummary(state, catalog);
  if (!summary.canFortifySector) {
    return {
      state,
      success: false,
      message: 'Requires Rank Tier VI+ or Preserved Regime leadership to fortify sectors.',
    };
  }
  if (state.credits < summary.fortifyCost) {
    return {
      state,
      success: false,
      message: `Requires ${summary.fortifyCost.toLocaleString()} credits to deploy sector garrisons.`,
    };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const hegemonyBoost = summary.isSupremeSovereign ? 9 : 6;
  const repBoost = summary.isSupremeSovereign ? 7 : 5;
  const meritBoost = state.currentJobId ? 8 : 0;

  const nextPower = {
    ...gState.factionPowerBalance,
    [state.factionId]: clamp((gState.factionPowerBalance[state.factionId] ?? 50) + hegemonyBoost, 5, 100),
  };

  // If stationed on a planet not currently held by our faction and Tier 12+, bring it under garrison charter
  const curPlanet = getCurrentPlanet(state, catalog);
  const nextPlanetControllers = { ...(gState.planetControlOverrides ?? {}) };
  let garrisonPlanetNote = '';
  if (
    curPlanet &&
    getEffectivePlanetController(state, curPlanet.id, catalog) !== state.factionId &&
    summary.isSupremeSovereign
  ) {
    nextPlanetControllers[curPlanet.id] = state.factionId;
    garrisonPlanetNote = ` Brought ${curPlanet.name} under loyal garrison control.`;
  }

  const nextCredits = state.credits - summary.fortifyCost;
  const factionName = getFactionById(catalog, state.factionId)?.name ?? state.factionId;
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repBoost, -100, 100),
  };

  const entry: ChronicleEntry = {
    id: makeLogId('regime', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Sector Stability Fortified (${factionName})`,
    body: `Deployed ${summary.fortifyCost.toLocaleString()} credits to reinforce regional garrisons and supply corridors (+${hegemonyBoost}% ${factionName} Hegemony, +${repBoost} Standing).${garrisonPlanetNote}`,
  };

  return {
    success: true,
    message: `Sector fortified (+${hegemonyBoost}% Hegemony, +${repBoost} Standing).${garrisonPlanetNote}`,
    state: {
      ...apFortify.state,
      credits: nextCredits,
      promotionMerit: clamp((state.promotionMerit ?? 0) + meritBoost, 0, 100),
      factionRep: nextRep,
      stats: {
        ...apFortify.state.stats,
        morale: clamp(apFortify.state.stats.morale + 4, 0, 100),
      },
      galacticState: {
        ...gState,
        factionPowerBalance: nextPower,
        planetControlOverrides: nextPlanetControllers,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Dynamically generates 3 planet-biome & lore-driven local district expeditions
 * for any of the 178 charted worlds in planets.json.
 */
export function getPlanetDistrictExpeditions(
  state: CharacterState,
  catalog: GameCatalog
): PlanetDistrictExpedition[] {
  const planet = getCurrentPlanet(state, catalog) ?? catalog.planets[0];
  if (!planet) return [];

  const controllerId = getEffectivePlanetController(state, planet.id, catalog);
  const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;
  const services = new Set(planet.available_services ?? []);
  const regionLower = planet.region.toLowerCase();
  const isCore = regionLower.includes('core');
  const isUnknown = regionLower.includes('unknown');
  const highCrime = planet.crime_rate >= 55;

  const civicTitle = services.has('senate_access') || isCore
    ? `${planet.name} Senate & Civic Concourse`
    : services.has('research_labs') || services.has('medical_center')
      ? `${planet.name} Scholarly & Med-Lab Quarter`
      : `${planet.name} Governor's Citadel & Guild Hall`;

  const marketTitle = highCrime || services.has('black_market')
    ? `${planet.name} Shadow Cantina & Smuggler Docks`
    : services.has('shipyard')
      ? `${planet.name} Orbital Shipyard Ring`
      : `${planet.name} Starport Bazaar & Exchange`;

  const frontierTitle = planet.force_nexus
    ? `${planet.name} Ancient Force Vergence Ruins`
    : isUnknown
      ? `${planet.name} Uncharted Hyperlane Observatory`
      : `${planet.name} Outer Garrison & Frontier Sector`;

  return [
    {
      id: `district:${planet.id}:civic_hub`,
      planetId: planet.id,
      planetName: planet.name,
      districtType: 'civic_hub',
      title: civicTitle,
      subtitle: `Network with ${controllerName} administrators, archive clerks, and local dignitaries.`,
      loreTag: `${planet.region} · ${controllerName} Hub`,
      actionCost: 1,
      creditCost: 0,
      recommendedStat: 'charisma',
      rewardSummary: `+4–8 ${controllerName} Rep · +2 Charisma/Intellect · +250–650 cr`,
    },
    {
      id: `district:${planet.id}:spaceport_market`,
      planetId: planet.id,
      planetName: planet.name,
      districtType: 'spaceport_market',
      title: marketTitle,
      subtitle: highCrime
        ? `Run freelance freight brokering and hazard salvage along ${planet.name}'s crime-ridden docks (${planet.crime_rate}% crime).`
        : `Haggle with starport traders, shipwrights, and off-world merchants on ${planet.name}.`,
      loreTag: highCrime ? `Crime ${planet.crime_rate}% · Underworld Docks` : 'Trade & Shipyard Ring',
      actionCost: 1,
      creditCost: 0,
      recommendedStat: highCrime ? 'combat' : 'intellect',
      rewardSummary: `+550–1,450 cr · +2 ${highCrime ? 'Combat' : 'Intellect'} · Local Intel`,
    },
    {
      id: `district:${planet.id}:nexus_frontier`,
      planetId: planet.id,
      planetName: planet.name,
      districtType: 'nexus_frontier',
      title: frontierTitle,
      subtitle: planet.force_nexus
        ? `Meditate amid living Force echoes and explore ancient stone shrines unique to ${planet.name}.`
        : `Scout ${planet.name}'s wild outer reaches and uncharted perimeter ruins for relics.`,
      loreTag: planet.force_nexus ? 'Force Nexus Vergence' : `${planet.region} Frontier`,
      actionCost: 1,
      creditCost: 0,
      recommendedStat: planet.force_nexus ? 'forceLevel' : 'combat',
      rewardSummary: planet.force_nexus
        ? '+4 Force/Morale · +2 Intellect · Codex Echo'
        : '+3 Combat · +4 Morale · +350–900 cr',
    },
  ];
}

/**
 * Resolves a local planetary surface district expedition on the character's current world.
 */
export function explorePlanetDistrict(
  state: CharacterState,
  districtId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const districtGate = checkSurfaceDistrictAccess(state.age);
  if (!districtGate.allowed) {
    return { state, success: false, message: districtGate.reason! };
  }
  const apDist = spendActionPoint(state, `district:${districtId}`);
  if (!apDist.allowed) {
    return { state, success: false, message: apDist.message };
  }

  const options = getPlanetDistrictExpeditions(state, catalog);
  const chosen = options.find((o) => o.id === districtId);
  if (!chosen) {
    return { state, success: false, message: 'Selected planetary district not found on your current world.' };
  }

  const planet = getCurrentPlanet(state, catalog);
  const controllerId = planet ? getEffectivePlanetController(state, planet.id, catalog) : state.factionId;
  const controllerName = getFactionById(catalog, controllerId)?.shortName ?? controllerId;

  let creditsGain = 0;
  let repGain = 0;
  let forceGain = 0;
  const statMods: StatModifiers = { morale: 4 };

  if (chosen.districtType === 'civic_hub') {
    creditsGain = 250 + Math.floor(rng() * 400);
    repGain = 4 + Math.floor(rng() * 5);
    statMods.charisma = 2;
    statMods.intellect = 1;
  } else if (chosen.districtType === 'spaceport_market') {
    const highCrime = (planet?.crime_rate ?? 20) >= 55;
    creditsGain = 550 + Math.floor(rng() * 900);
    if (highCrime) {
      statMods.combat = 2;
      statMods.charisma = 1;
    } else {
      statMods.intellect = 2;
      statMods.charisma = 1;
    }
    repGain = 2;
  } else {
    if (planet?.force_nexus) {
      creditsGain = 200 + Math.floor(rng() * 350);
      statMods.intellect = 2;
      statMods.morale = 6;
      if (state.forceSensitive) {
        forceGain = 4;
      } else {
        statMods.charisma = 2;
      }
    } else {
      creditsGain = 350 + Math.floor(rng() * 550);
      statMods.combat = 3;
      statMods.morale = 4;
    }
  }

  const vitals = applyScaledStatMods(apDist.state, {
    ...statMods,
    forceLevel: forceGain > 0 ? Math.max(1, scaleRewardByMultiplier(forceGain, apDist.multiplier)) : 0,
  });
  const scaledDistCredits = scaleRewardByMultiplier(creditsGain, apDist.multiplier);
  const nextCredits = state.credits + scaledDistCredits;
  const nextRep = {
    ...state.factionRep,
    [controllerId]: clamp((state.factionRep[controllerId] ?? 0) + repGain, -100, 100),
  };

  const parts = [`+${scaledDistCredits.toLocaleString()} cr`];
  if (repGain > 0) parts.push(`+${repGain} ${controllerName} Rep`);
  if (forceGain > 0) parts.push(`+${forceGain} Force`);

  const entry: ChronicleEntry = {
    id: makeLogId('district', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Explored ${chosen.title}`,
    body: `Spent time navigating ${chosen.planetName}'s ${chosen.title} (${chosen.loreTag}), earning ${parts.join(', ')}.`,
  };

  return {
    success: true,
    message: `Explored ${chosen.title} (${parts.join(' · ')}).`,
    state: {
      ...apDist.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextRep,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      forceLevel: vitals.forceLevel,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// mentorDynastyChild and relocateChildToParentPlanet live in ./dynastySuccession.

/**
 * Pure helper generating transparent consequence & stat-check previews for EventModal choices.
 */
export function getEventChoiceOutcomePreview(
  state: CharacterState,
  choice: EventChoice,
  catalog?: GameCatalog,
  event?: EventData
): EventChoiceOutcomePreview {
  const loreBonus = getLoreStatBonusForEventChoice(state, event, choice, catalog);
  let statCheck: EventChoiceOutcomePreview['statCheck'] = null;
  if (choice.stat_check) {
    const evalRes = evaluateStatCheck(state, choice.stat_check, catalog, loreBonus.bonus);
    const diff = evalRes.current - evalRes.threshold;
    const oddsPct = evalRes.passed ? 100 : clamp(Math.round(50 + diff * 3), 5, 95);
    statCheck = {
      label: formatStatCheckLabel(choice.stat_check),
      current: evalRes.current,
      threshold: evalRes.threshold,
      passed: evalRes.passed,
      oddsPct,
    };
  }

  const statDeltas: string[] = [];
  const factionRepDeltas: Array<{ factionName: string; delta: number }> = [];
  let creditsDelta: number | null = null;
  let forceAlignmentLabel: string | null = null;
  let fatalityRiskPct = 0;
  const specialFlags: string[] = [];

  if (choice.success_outcome) {
    const activeOutcome =
      statCheck && !statCheck.passed && choice.fail_outcome
        ? choice.fail_outcome
        : choice.success_outcome;

    if (activeOutcome.credits_delta !== 0) {
      creditsDelta = activeOutcome.credits_delta;
    }
    const sc = activeOutcome.stat_changes ?? {};
    const statLabels: Array<[keyof StatModifiers, string]> = [
      ['health', 'HP'],
      ['morale', 'Morale'],
      ['intellect', 'INT'],
      ['combat', 'CMB'],
      ['charisma', 'CHA'],
      ['forceLevel', 'Force'],
    ];
    for (const [k, label] of statLabels) {
      const val = sc[k];
      if (typeof val === 'number' && val !== 0) {
        statDeltas.push(`${val > 0 ? '+' : ''}${val} ${label}`);
      }
    }
    for (const [fid, delta] of Object.entries(activeOutcome.reputation_delta ?? {})) {
      if (delta !== 0) {
        const fac = catalog ? getFactionById(catalog, fid) : undefined;
        factionRepDeltas.push({ factionName: fac?.shortName ?? fid, delta });
      }
    }
    if (activeOutcome.force_alignment_delta) {
      forceAlignmentLabel =
        activeOutcome.force_alignment_delta > 0
          ? `+${activeOutcome.force_alignment_delta} Light`
          : `${activeOutcome.force_alignment_delta} Dark`;
    }
    fatalityRiskPct = activeOutcome.death_chance ?? 0;
    if (activeOutcome.grant_faction) {
      const fac = catalog ? getFactionById(catalog, activeOutcome.grant_faction) : undefined;
      specialFlags.push(`Switches Allegiance → ${fac?.shortName ?? activeOutcome.grant_faction}`);
    }
    if (activeOutcome.fire_from_job) specialFlags.push('May forfeit current job');
    if (activeOutcome.jail_years && activeOutcome.jail_years > 0) {
      specialFlags.push(`Risk: ${activeOutcome.jail_years} yr detention`);
    }
  } else if (choice.effects) {
    const eff = choice.effects;
    if (typeof eff.credits === 'number' && eff.credits !== 0) creditsDelta = eff.credits;
    if (eff.health) statDeltas.push(`${eff.health > 0 ? '+' : ''}${eff.health} HP`);
    if (eff.morale) statDeltas.push(`${eff.morale > 0 ? '+' : ''}${eff.morale} Morale`);
    if (eff.intellect) statDeltas.push(`${eff.intellect > 0 ? '+' : ''}${eff.intellect} INT`);
    if (eff.combat) statDeltas.push(`${eff.combat > 0 ? '+' : ''}${eff.combat} CMB`);
    if (eff.charisma) statDeltas.push(`${eff.charisma > 0 ? '+' : ''}${eff.charisma} CHA`);
    if (eff.forceLevel) statDeltas.push(`${eff.forceLevel > 0 ? '+' : ''}${eff.forceLevel} Force`);
    for (const [fid, delta] of Object.entries(eff.factionRep ?? {})) {
      if (delta !== 0) {
        const fac = catalog ? getFactionById(catalog, fid) : undefined;
        factionRepDeltas.push({ factionName: fac?.shortName ?? fid, delta });
      }
    }
    if (eff.forceAlignment) {
      forceAlignmentLabel =
        eff.forceAlignment > 0 ? `+${eff.forceAlignment} Light` : `${eff.forceAlignment} Dark`;
    }
    fatalityRiskPct = eff.fatalChance ? Math.round(eff.fatalChance * 100) : 0;
    if (eff.defectToFaction) {
      const fac = catalog ? getFactionById(catalog, eff.defectToFaction) : undefined;
      specialFlags.push(`Defects → ${fac?.shortName ?? eff.defectToFaction}`);
    }
    if (eff.loseJob) specialFlags.push('Forfeits current job');
    if (eff.addRelationship) specialFlags.push(`Meets ${eff.addRelationship.name}`);
  }

  const rankTier = getCharacterRankTier(state, catalog);
  const scopeInfo = getDecisionImpactScope(rankTier);
  if (choice.personal_ripple) {
    specialFlags.push(`Lasting Ripple: ${choice.personal_ripple.title}`);
  }

  return {
    statCheck,
    creditsDelta,
    statDeltas: statDeltas.slice(0, 4),
    factionRepDeltas: factionRepDeltas.slice(0, 2),
    forceAlignmentLabel,
    fatalityRiskPct,
    specialFlags,
    loreBonusLabel: loreBonus.label,
    impactScopeLabel: scopeInfo.label,
  };
}

export {
  BATTLE_SCARS_CATALOG,
  QBN_STORYLETS,
  HALL_OF_LEGENDS_STORAGE_KEY,
  loadHallOfLegends,
  saveHallOfLegends,
  clearHallOfLegendsForTests,
  recordCharacterToHallOfLegends,
  toggleHallOfLegendsCameo,
  removeHallOfLegendsEntry,
  createInitialStoryEngineState,
  ensureStoryEngineState,
  getStoryEngineStatBonuses,
  awardBattleScarOrMark,
  inferChoiceTags,
  recordLivingMemory,
  tryGenerateEmergentStorylet,
  queueDelayedRipple,
  tickStoryEngineYear,
  applyStoryEnginePostChoice,
} from './storyEngine';

export {
  declareCandidacy,
  dismissPendingElectionResolution,
  ensureElectionState,
  evaluateElectionTierEligibility,
  getAnnualOfficeStipend,
  getCampaignActionCost,
  getCampaignActionLabel,
  buildJobDataForHeldOffice,
  computeElectedOfficeSalaryEquivalent,
  getElectionCatalog,
  getElectionOverview,
  getHighestWonElectionTier,
  getLegislativeBills,
  getRallyApplausePhrases,
  getRegisteredElectedOfficeJob,
  isElectedOfficeJobId,
  makeElectedOfficeJobId,
  registerElectedOfficeJobFromState,
  resolveElectionDay,
  resolveElectionRegimeMode,
  resolveLocalizedOfficeTitle,
  runCampaignAction,
  tickElectionsOnAgeUp,
  withdrawFromCampaign,
} from './elections';

export {
  computeActiveSenateLawEffects,
  registerEnactedSenateLaw,
  tickActiveSenateLawsOnAgeUp,
} from './forceAndSenate';

export {
  computeActiveDivergenceWorldEffects,
  recordGameplayDivergenceSignal,
} from './divergenceEngine';

export {
  evaluateAutomatedDivergenceTurningPointEvent,
  applyAutomatedDivergenceEventChoice,
} from './canonDivergence';

export {
  OUTER_RIM_ALIAS_COST,
  recordLastingScarFromHealedInjury,
  buildCourtMartialNotice,
  triggerCourtMartialNotice,
  evaluateCourtMartialAppealChance,
  resolveCourtMartialAppeal,
  issueAssetBuybackNotice,
  redeemAssetBuyback,
  expireOverdueBuybacksOnAgeUp,
  canAdoptOuterRimAlias,
  adoptOuterRimAlias,
} from './recoveryArcs';

export {
  getMarriagePactOptions,
  proposeMarriageWithPact,
  getForceChildEraPrompt,
  resolveForceChildEraChoice,
  evaluateDynastyChronicleMilestones,
} from './dynastyPactsAndMilestones';

export {
  getActiveSenateCoalitionMeasures,
  aggregateSenateCoalitionEffects,
  getSenateCoalitionMeasurePreviews,
  proposeSenateCoalitionMeasure,
  tickSenateCoalitionMeasuresOnAgeUp,
  getBorderAuthorityQuote,
} from './senateCoalition';

export {
  ensureExpansionPackState,
  getAvailableExpansionPacks,
  advanceExpansionPackStep,
  evaluateLegacyScenarioStatuses,
  syncLegacyScenarioBadges,
} from './expansionPacks';

export {
  getAllEraPrologues,
  resolveEraPrologueCareerLens,
  getActiveEraPrologue,
  getPendingEraPrologueCarryovers,
  resolveEraPrologueChoice,
  applyEraPrologueCarryoversOnAgeUp,
} from './eraPrologues';

export {
  TODAY_GOAL_OPTIONS,
  getTodayGoalOption,
  setPinnedTodayGoal,
  evaluatePinnedGoalProgress,
  buildTodayPriorityDeck,
} from './todayDeck';



