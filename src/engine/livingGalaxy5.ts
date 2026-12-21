// Public exports for livingGalaxy.
export type {
  AutonomousNpc,
  AutonomousNpcHistoryEntry,
  FuneralWitnessAccount,
  InheritedClassifiedRecord,
  LivingGalaxy5State,
  LivingGalaxyActiveBeat,
  LivingGalaxyChoiceOption,
  LivingGalaxyDashboardBrief,
  LivingGalaxyEconomyEffect,
  LivingGalaxyFeedback,
  LivingGalaxyNpcRole,
  LivingGalaxyRoleLens,
  LivingGalaxyStage,
  TraceableDecisionRecord,
  WorldConditionKind,
  WorldConditionRecord,
} from './livingGalaxy/records';
export { detectRoleLens, getRoleLensLabel } from './livingGalaxy/world';
export { buildFuneralAccounts, ensureLivingGalaxy5 } from './livingGalaxy/initialState';
export { tickLivingGalaxy5Year } from './livingGalaxy/annualSimulation';
export { resolveLivingGalaxy5Decision } from './livingGalaxy/decisions';
export {
  getLivingGalaxy5DashboardBrief,
  getLivingGalaxy5EconomyEffect,
  inheritLivingGalaxy5ForHeir,
} from './livingGalaxy/legacy';
