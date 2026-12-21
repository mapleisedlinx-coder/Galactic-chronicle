// Public exports for operations.
export type { SystemActionResult } from './operations/results';
export {
  RACER_CHASSIS_CATALOG,
  RACING_CIRCUITS_CATALOG,
  computeRacerRating,
  ensureRacingState,
  enterCircuitRace,
  finishRedline,
  paidCircuit,
  purchaseRacerChassis,
  registerRedline,
  upgradeRacerPart,
} from './operations/racing';
export type { RacerChassisDef, RacingCircuitDef } from './operations/racing';
export {
  FLEET_HULLS_CATALOG,
  commissionFleetCommand,
  computeFleetCombatPower,
  executeFleetOperation,
  getAvailableFleetHullsForEra,
  recruitSquadronWingman,
  upgradeFleetHull,
} from './operations/fleet';
export type { FleetHullDef } from './operations/fleet';
export {
  acceptBountyContract,
  ensureBountyGuildState,
  generateBountyBoard,
  getEraAccurateBountyPool,
  joinBountyGuild,
  resolveBountyContract,
  resolveBountyGuildRank,
  trackBountyQuarry,
} from './operations/bountyGuild';
export {
  SECRET_HANDLER_CATALOG,
  establishSecretIdentity,
  executeEspionageOp,
  getEraAccurateSecretHandlers,
  retireSecretIdentity,
} from './operations/espionage';
export type { SecretHandlerDef } from './operations/espionage';
export {
  CELEBRITY_SPONSORSHIPS_CATALOG,
  ensureCelebrityState,
  performCelebrityVenture,
  signCelebritySponsorship,
} from './operations/celebrity';
export type { CelebritySponsorshipDef } from './operations/celebrity';
export {
  ANCIENT_RELICS_CATALOG,
  UNKNOWN_REGIONS_SECTORS_CATALOG,
  disposeExcavatedRelic,
  ensureArchaeologyState,
  launchUnknownRegionsExpedition,
} from './operations/archaeology';
export type { AncientRelicDef, UnknownSectorDef } from './operations/archaeology';
export {
  buildInheritedSystems2To7ForChild,
  getAnnualSystems2To7Economy,
  tickSystems2To7Year,
} from './operations/annualOperations';
