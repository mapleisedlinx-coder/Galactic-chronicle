// Public exports for military.
export {
  MAX_MILITARY_DEPLOYMENTS_PER_YEAR,
  partners,
  classifyMilitaryCareer,
  computeMilitaryDefeatRepairCost,
  computeMilitaryRetreatCost,
  createDefaultBattleStats,
  createDefaultMilitaryCombatState,
  ensureMilitaryCombatState,
  getCombatCommandScale,
  getCommandScaleLabel,
} from './military/rules';
export { getAvailableMilitaryDeployments } from './military/deployments';
export {
  computeMilitaryShipBayBuffs,
  ensureMilitarySquadmates,
  pickSupport,
  recruitReplacementSquadmate,
  relieveVeteran,
  supportOptions,
} from './military/squad';
export {
  applyMilitaryApproachToSession,
  applyMilitaryObjectiveToSession,
  getMilitaryApproachOptions,
  getMilitaryObjectiveOptions,
} from './military/tactics';
export type { MilitaryApproachOption, MilitaryObjectiveOption } from './military/tactics';
export {
  createMilitaryBattleSession,
  resolveBattleRound,
  retreatFromMilitaryBattle,
} from './military/battle';
export { applyMilitaryBattleOutcome } from './military/outcome';
export { declineWartimeSurpriseEngagement, rollWartimeSurpriseEngagement } from './military/surprises';
