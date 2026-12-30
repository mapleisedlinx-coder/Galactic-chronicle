import { contactInvitations } from './contactLives';
import { deriveCrossSystemRipples } from './crossSystemRipples';
import { deriveYearlyDispatches } from './livingDrama';
import { lifePathStories } from './lifePath';
import { sagaStories } from './lifeSaga';
import { settlementView } from './settlements';
import type { CharacterState, GameCatalog } from './types';

export type OverviewLensId = 'daily' | 'world' | 'story' | 'archives';

export interface OverviewLensSummary {
  id: OverviewLensId;
  label: string;
  shortLabel: string;
  badge?: string;
  attention: boolean;
  visible: boolean;
}

export interface LifeConsoleRouteTarget {
  drawerId: string;
  consolePrefix: string;
  tabId: string;
}

const WORLD_ANCHORS = new Set([
  'galaxy-alive',
  'galaxy-alive-people',
  'local-world',
]);

const STORY_ANCHORS = new Set([
  'story-saga',
  'life-path',
]);

const ARCHIVE_ANCHORS = new Set([
  'lives',
  'horizons',
  'butterfly',
  'living-galaxy-5-panel',
  'life-visits',
  'family-archive',
  'subsystem-drawer',
  'life-tools',
]);

const DAILY_ANCHORS = new Set([
  'life-daily-hub',
  'quick-life-strip',
  'unified-year-brief',
  'momentum-hook-card',
]);

/**
 * Resolves which My Life Overview lens owns a given DOM anchor or testId,
 * so Quick Jump / Find / deep-links reveal the exact lens automatically.
 */
export function resolveOverviewLensForAnchor(anchor: string): OverviewLensId | null {
  if (!anchor) return null;
  if (anchor.startsWith('circle-person-') || WORLD_ANCHORS.has(anchor)) {
    return 'world';
  }
  if (STORY_ANCHORS.has(anchor)) {
    return 'story';
  }
  if (ARCHIVE_ANCHORS.has(anchor)) {
    return 'archives';
  }
  if (DAILY_ANCHORS.has(anchor)) {
    return 'daily';
  }
  return null;
}

/**
 * Maps LifePanel sub-tab anchors to their consolidated drawer + UnifiedConsoleTabs tab.
 */
export function resolveLifeConsoleTargetForAnchor(anchor: string): LifeConsoleRouteTarget | null {
  switch (anchor) {
    // Living & Health consolidated console deck
    case 'life-districts':
      return {
        drawerId: 'life-more-living',
        consolePrefix: 'life-living-consoles',
        tabId: 'districts',
      };
    case 'everyday-life-hub':
    case 'deep-life-wellness':
    case 'deep-life-adult':
    case 'deep-life-identity':
      return {
        drawerId: 'life-more-living',
        consolePrefix: 'life-living-consoles',
        tabId: 'everyday',
      };
    case 'life-minigames':
      return {
        drawerId: 'life-more-living',
        consolePrefix: 'life-living-consoles',
        tabId: 'holocade',
      };

    // People & Family consolidated console deck
    case 'bloodlines':
      return {
        drawerId: 'life-more-family',
        consolePrefix: 'life-family-consoles',
        tabId: 'bloodlines',
      };
    case 'family-album':
      return {
        drawerId: 'life-more-family',
        consolePrefix: 'life-family-consoles',
        tabId: 'family_album',
      };
    case 'letters':
      return {
        drawerId: 'life-more-family',
        consolePrefix: 'life-family-consoles',
        tabId: 'letters',
      };
    case 'personal-story-arcs':
      return {
        drawerId: 'life-more-family',
        consolePrefix: 'life-family-consoles',
        tabId: 'story_arcs',
      };
    case 'life-living-companions':
      return {
        drawerId: 'life-more-family',
        consolePrefix: 'life-family-consoles',
        tabId: 'companions',
      };
    case 'deep-life-family':
    case 'life-legacy-projects':
    case 'life-celebrity-fame':
      return {
        drawerId: 'life-more-family',
        consolePrefix: 'life-family-consoles',
        tabId: 'legacy',
      };

    // Money & Shop consolidated finance deck
    case 'trade-winds':
      return {
        drawerId: 'life-advanced-finance',
        consolePrefix: 'wealth-finance-consoles',
        tabId: 'trade_winds',
      };
    case 'life-credit-sinks':
    case 'life-exchange':
      return {
        drawerId: 'life-advanced-finance',
        consolePrefix: 'wealth-finance-consoles',
        tabId: 'banking',
      };
    case 'life-galactic-exchange':
      return {
        drawerId: 'life-advanced-finance',
        consolePrefix: 'wealth-finance-consoles',
        tabId: 'commodities',
      };
    case 'recovery-and-alias-panel':
    case 'life-crime':
    case 'life-trade-section':
      return {
        drawerId: 'life-advanced-finance',
        consolePrefix: 'wealth-finance-consoles',
        tabId: 'underworld',
      };

    // Ship & Gear consolidated upgrades deck
    case 'ace-perks-salvage':
      return {
        drawerId: 'life-more-gear',
        consolePrefix: 'gear-advanced-consoles',
        tabId: 'ace_perks',
      };
    case 'life-stronghold-section':
      return {
        drawerId: 'life-more-gear',
        consolePrefix: 'gear-advanced-consoles',
        tabId: 'stronghold',
      };
    default:
      return null;
  }
}

/**
 * Computes the 4 consolidated My Life Overview workspace lenses and their live status counts
 * so only one focused console renders below LifeScene at a time.
 */
export function buildOverviewWorkspaceLenses(
  state: CharacterState,
  catalog: GameCatalog,
): OverviewLensSummary[] {
  const isRestricted = Boolean(state.prison) || state.sandboxRules?.challenge != null;
  const openDispatches = state.alive
    ? deriveYearlyDispatches(state).filter((d) => !d.resolved).length
    : 0;
  const readyRipples = state.alive ? deriveCrossSystemRipples(state).availableCount : 0;
  const dailyCount = openDispatches + readyRipples;

  const showWorld = state.alive && !isRestricted;
  const invitations = showWorld ? contactInvitations(state).length : 0;
  const localSettlement = showWorld ? settlementView(state, catalog) : null;
  const projectPct = localSettlement?.record.project?.progress;
  const worldBadge =
    invitations > 0
      ? `${invitations}`
      : projectPct !== undefined
        ? `${projectPct}%`
        : undefined;

  const showStory = state.alive && !isRestricted && state.age >= 6;
  const openMoments = showStory
    ? sagaStories(state, catalog).length + lifePathStories(state, catalog).length
    : 0;

  return [
    {
      id: 'daily',
      label: 'Today & Actions',
      shortLabel: 'Today',
      badge: dailyCount > 0 ? String(dailyCount) : undefined,
      attention: openDispatches > 0,
      visible: state.alive,
    },
    {
      id: 'world',
      label: 'World & Circle',
      shortLabel: 'World',
      badge: worldBadge,
      attention: invitations > 0,
      visible: showWorld,
    },
    {
      id: 'story',
      label: 'Story & Path',
      shortLabel: 'Story',
      badge: openMoments > 0 ? String(openMoments) : undefined,
      attention: openMoments > 0,
      visible: showStory,
    },
    {
      id: 'archives',
      label: 'Archives & Systems',
      shortLabel: 'Archives',
      attention: false,
      visible: true,
    },
  ];
}

export function resolveValidOverviewLens(
  requested: OverviewLensId,
  lenses: OverviewLensSummary[],
): OverviewLensId {
  const visible = lenses.filter((l) => l.visible);
  if (visible.some((l) => l.id === requested)) {
    return requested;
  }
  return visible[0]?.id ?? 'archives';
}
