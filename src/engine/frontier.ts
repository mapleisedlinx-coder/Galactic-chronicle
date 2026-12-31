// Public exports for frontier.
export {
  computeFleetComplementCount,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getAuctionBidders,
  getCabinAmenities,
  getFleetFormations,
  getHyperlaneRoutes,
  getMaxActiveContracts,
  getPersonalArcTemplates,
  getShadowRelics,
  isFleetFormationUnlocked,
} from './frontier/state';
export type { ActiveFleetFormationBonuses } from './frontier/state';
export {
  getActiveModularShipBonuses,
  getShipModularLoadout,
  getShipShieldModules,
  getShipWeaponModules,
  installShipModularUpgrade,
  setShipReactorFocus,
  unequipShipModularUpgrade,
} from './frontier/shipLoadout';
export {
  getCrewBanterDispatch,
  hostCrewLoungeEvening,
  installCabinAmenity,
  renameFlagship,
  selectFleetFormation,
  selectHyperlaneRoute,
} from './frontier/shipLife';
export {
  abandonSmugglingContract,
  acceptSmugglingContract,
  getAvailableSmugglingContracts,
  settleArrivingSmugglingContracts,
} from './frontier/smuggling';
export {
  computeRouteAdjustedFare,
  getActiveHyperspaceEncounterView,
  initiateHyperspaceVoyage,
  resolveHyperspaceEncounter,
  resolveCurrentHyperspaceEncounter,
  boardQuotedVoyage,
  quoteHyperspaceVoyage,
} from './frontier/hyperspace';
export type { ResolvedHyperspaceEncounterView,VoyageTicket,VoyageQuote } from './frontier/hyperspace';
export { commitShadowAuctionOutcome, getSeasonalAuctionLot } from './frontier/auctions';
export {
  getActivePersonalArcView,
  getEligiblePersonalArcs,
  resolvePersonalArcChapter,
  startPersonalStoryArc,
} from './frontier/personalArcs';
export type { EligiblePersonalArcCandidate, ResolvedPersonalArcChapterView } from './frontier/personalArcs';
export { commitPlayableSabaccResult, commitPlayableSwoopResult } from './frontier/arcadeRewards';
export { tickFrontierYear } from './frontier/annualFrontier';
export { getLegacyPosterSummary } from './frontier/legacyPoster';
export type { LegacyPosterSummary } from './frontier/legacyPoster';
