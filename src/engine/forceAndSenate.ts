// Public exports for institutions.
export {
  JEDI_TRIALS_CATALOG,
  deriveJediOrderTitleFromJob,
  ensureForcePathState,
  executeForcePathAction,
  getEraAccurateSecretApprentices,
  isForcePurgeOrHostileContext,
  syncJediOrderTitleForJob,
  tickForcePathYear,
} from './institutions/forcePath';
export type { ForcePathActionResult, JediTrialDefinition } from './institutions/forcePath';
export {
  computeActiveSenateLawEffects,
  ensureSenateChamberState,
  executeSenateLobbyAction,
  getChamberTitleForEra,
  registerEnactedSenateLaw,
  tickActiveSenateLawsOnAgeUp,
} from './institutions/senate';
export type { SenateLobbyActionResult } from './institutions/senate';
