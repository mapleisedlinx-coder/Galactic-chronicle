export {
  PERSONAL_THREAD_PRESSURE_CAP,
  DIVERGENCE_THREAD_CATEGORIES,
  DIVERGENCE_THREAD_META,
  getThreadCategoryForId,
  filterThreadsByCategory,
  getThreadCategoryCounts,
  getPinnedActiveThreads,
  getEffectiveDivergenceRankTier,
  getReactiveDivergenceGateSummary,
  ensureReactiveDivergenceState,
  computeActiveDivergenceWorldEffects,
} from './divergence/threads';
export type {
  ReactiveDivergenceGateSummary,
  DivergenceThreadCategoryMeta,
  DivergenceThreadMeta,
} from './divergence/threads';
export {
  inferDivergenceThreadForText,
  recordGameplayDivergenceSignal,
  recordDivergenceInput,
} from './divergence/signals';
export type { GameplayDivergenceSignal } from './divergence/signals';
export { enactReactiveDivergenceFork } from './divergence/forks';
export {
  advanceReactiveDivergenceOnAgeUp,
  evaluateDivergenceAftermathEvent,
  inheritDivergenceEngineForHeir,
} from './divergence/annual';
