// Public exports for expansion.
export { EXPANSION_CATALOG } from './expansion/state';
export type {
  CrewPassiveSummary,
  DynastyInheritancePreview,
  ExpansionActionResult,
  ForgedGearBonusSummary,
  HoloBiographyReport,
} from './expansion/state';
export {
  activateStrongholdSafeHouse,
  applyCrewMoralReactions,
  dismissCompanion,
  getCrewPassiveBonuses,
  performCrewAction,
  recruitCompanion,
} from './expansion/companions';
export {
  buyCantinaRumor,
  commitSabaccOutcome,
  createSabaccSession,
  getSabaccHandTotal,
  stepSabaccAction,
} from './expansion/cantina';
export {
  equipForgedGear,
  forgeLightsaber,
  forgeNonForceGear,
  getForgedGearBonuses,
  toggleVaultHeirloom,
} from './expansion/forge';
export {
  commitForceDuelOutcome,
  computeForceDuelTrainingBonuses,
  createForceDuelSession,
  getEraDuelOpponents,
  resolveForceDuelRound,
} from './expansion/duels';
export type { ForceDuelTrainingBonuses } from './expansion/duels';
export {
  commitBountyHuntOutcome,
  createBountyHuntSession,
  resolveBountyConfrontation,
  submitBountyLocationGuess,
  unlockBountyClue,
} from './expansion/bountyHunts';
export {
  advanceConvoyHop,
  commitConvoyOutcome,
  createHyperlaneConvoySession,
} from './expansion/convoys';
export { executeFrontLineBlockadeRun, executeProxyEspionageOp } from './expansion/missions';
export { createHeirFromDynastyVault, getDynastyInheritancePreview } from './expansion/dynastyVault';
export {
  buildHoloBiographyReport,
  exportHoloBiographyMarkdown,
  exportLifeStoryText,
} from './expansion/biography';
export { ensureGalacticExpansionState } from './travelLog';
