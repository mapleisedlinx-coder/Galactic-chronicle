// Public exports for saga.
export { SAGA_EXPANSION_CATALOG, ensureSagaExpansionState, syncDynastyFamilyTree } from './saga/state';
export type { SagaActionResult, SagaCombatBonuses } from './saga/state';
export {
  abandonPlanetaryConquest,
  applyXcomBattleOutcomeToSquad,
  assignVeteranClass,
  completeConquestGroundStage,
  completeConquestOrbitalStage,
  getSagaCombatBonuses,
  healVeteranInMedbay,
  recruitVeteranTrooper,
  startPlanetaryConquest,
  toggleVeteranDeployment,
} from './saga/conquest';
export {
  advanceCompanionLoyaltyMission,
  getLoyaltyArcForCompanion,
  performEverydayLifeMilestone,
} from './saga/loyalty';
export {
  acquireBeskarIngot,
  awakenGreyForcePath,
  challengeForDarksaber,
  completeLivingWatersTrial,
  forgeBeskarPiece,
  learnGreyForcePower,
  rallyMandalorianClan,
  selectForceSpecialization,
  swearMandalorianCreed,
} from './saga/traditions';
export {
  abandonHeistPlan,
  advanceHeistPhase,
  assignHeistRole,
  claimSyndicateTurf,
  getAnnualTurfDividends,
  resolveHeistXcomEscape,
  runHeistRecon,
  setHeistApproach,
  startHeistPlan,
} from './saga/heists';
export {
  awardHeirloomRenown,
  forgeLivingHeirloom,
  getHeirloomTierLabel,
  upgradeLivingHeirloom,
} from './saga/heirlooms';
export {
  inheritSagaExpansionForHeir,
  resolveMultiYearSagaChapter,
  startMultiYearSaga,
  tickSagaExpansionYear,
} from './saga/chapters';
