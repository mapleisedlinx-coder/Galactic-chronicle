export {
  OFFICER_RANK_LABELS,
  getFleetCatalogData,
  getFleetHullCatalogForEra,
  getFleetHullById,
  getFleetLoadouts,
  getFleetPatrolDirectives,
  getFleetQuickSorties,
  getFleetTacticalTheaters,
  normalizeFleetLoadouts,
} from './fleet/catalog';
export type {
  FleetHullCatalogEntry,
  FleetLoadoutCatalogEntry,
  FleetOfficerTemplateEntry,
  FleetPatrolDirectiveEntry,
  FleetQuickSortieEntry,
  FleetTacticalTheaterEntry,
  FleetCommandCatalogData,
  FleetActionResult,
  FleetAggregateModifiers,
} from './fleet/catalog';
export { getEffectiveMaxWingmen, computeFleetAggregateModifiers } from './fleet/modifiers';
export {
  checkFactionRequisitionEligibility,
  acquireTaskForceShip,
  promoteEscortToFlagship,
  scrapTaskForceEscort,
  renameFleetCallsign,
} from './fleet/shipyard';
export {
  generateOfficerRecruitPool,
  getAvailableOfficerCandidates,
  refreshOfficerRecruitPool,
  recruitFleetOfficer,
  dismissFleetOfficer,
  grantFleetOfficersXp,
} from './fleet/officers';
export {
  computeFleetRepairCost,
  repairFleetDrydock,
  repairSingleEscortHull,
  installFleetLoadout,
  setFleetPatrolDirective,
} from './fleet/maintenance';
export {
  getTacticalPhaseOptions,
  startTacticalNavalBattle,
  resolveTacticalBattlePhase,
  resolveBattlePrizeDecision,
  clearResolvedBattle,
} from './fleet/battle';
export type { TacticalPhaseOptionDef } from './fleet/battle';
export { readinessGroups, hullRoster, summarizeHullReadiness } from './fleet/readiness';
export type { HullStatus, HullRow } from './fleet/readiness';
