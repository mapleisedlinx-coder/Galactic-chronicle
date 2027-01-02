export {
  PRIMARY_TAB_ORDER,
  PRIMARY_TAB_LABELS,
  routedTab,
  migrateLegacyTabId,
  getLifeStageProfile,
  getVisiblePrimaryTabs,
} from './navigation/tabs';
export type { PrimaryTabId, LegacyTabId, LifeStageId, LifeStageProfile } from './navigation/tabs';
export { computeNextTurnDirective, computePrioritySuggestions } from './navigation/priorities';
export type { TurnDirective, PriorityActionSuggestion } from './navigation/priorities';
export {
  NAV_PREFS_STORAGE_KEY,
  createDefaultNavigationPrefs,
  loadNavigationPrefs,
  saveNavigationPrefs,
  toggleSimpleMode,
  recordRecentPlanet,
  toggleBookmarkedPlanet,
  saveLastSubTab,
} from './navigation/preferences';
export type { NavigationPrefs, TabBadgeItem, TabBadgeInfo, NavFrame } from './navigation/preferences';
export { computeTabBadges } from './navigation/badges';
export {
  pushNavFrame,
  popNavFrame,
  buildBreadcrumbTrail,
  TAB_SWIPE_IGNORE_SELECTOR,
  shouldIgnoreTabSwipeTarget,
  detectHorizontalSwipe,
  getAdjacentTab,
} from './navigation/history';

export { computeNavigationSnapshot,currentNavigationDirective } from './navigation/snapshot';
export type {NavigationSnapshot} from './navigation/snapshot';
export {readNavigationAttention} from './navigation/attention';
export type {NavigationAttention,AttentionStatus} from './navigation/attention';
