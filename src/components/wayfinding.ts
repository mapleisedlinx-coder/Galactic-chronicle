import { useMemo } from 'react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { routes, type Group } from '../engine/wayfinder';
import { getLifeStageProfile, type PrimaryTabId } from '../engine/navigation';
import { classifyMilitaryCareer, getJobById } from '../engine/engine';
import { contacts } from '../engine/letters';
import { flightBlocked } from '../engine/afterlight';
import { isActiveJediYouthApprentice } from '../engine/jediYounglingRecruitment';
import {
  ALL_GAME_ACTION_IDS,
  GAME_ACTION_CATALOG,
  getActionLockTag,
  type GameActionId,
} from './ActionLauncherGrid';
import type { QuickJumpDestination } from './DatapadQuickJumpModal';

const categories: Record<string, Group> = {
  combat: 'Conflict',
  crew_life: 'Life',
  galaxy: 'Galaxy',
  money: 'Money',
  legacy: 'Story',
};
const selfGroups: Record<string, ReturnType<typeof getLifeStageProfile>['visibleSelfSubTabs'][number]> =
  {
    family: 'family_daily',
    daily: 'family_daily',
    shop: 'trade_market',
    ships: 'travel_fleet',
    gear: 'gear_force_crime',
    legacy: 'fame_legacy',
  };

export function useDirectory(
  s: CharacterState | null,
  c: GameCatalog,
  all: boolean,
  select: (id: GameActionId) => void,
  visit: (tab: PrimaryTabId | 'menu', view: string, title: string, anchor?: string) => void,
  notes: () => void,
) {
  return useMemo<QuickJumpDestination[]>(() => {
    if (!s) return [];
    const profile = getLifeStageProfile(s, all);
    const jedi = isActiveJediYouthApprentice(s, c);
    const blocked = flightBlocked(s);
    const military = s.serviceRecord || classifyMilitaryCareer(getJobById(c, s.currentJobId));
    const items: QuickJumpDestination[] = routes.flatMap(
      ([key, category, label, tab, view, hint, anchor]) => {
        if (key === 'cell' && !s.prison) return [];
        if (key === 'bacta' && (s.activeInjury || s.stats.health < 75)) {
          view = 'family';
          anchor = 'medbay-recovery-panel';
          hint = 'Treat injuries with bacta therapy or a prosthetic';
        }
        const lock = () => {
          if (
            s.prison &&
            ((tab === 'self' && view !== 'shop') ||
              ['letters', 'board', 'auto', 'afterlight', 'world'].includes(key))
          )
            return 'In prison';
          if (
            tab === 'self' &&
            key !== 'cell' &&
            !profile.visibleSelfSubTabs.includes(selfGroups[view])
          )
            return 'Later in life';
          if (
            key === 'letters' &&
            (s.age < 6 || (!contacts(s).length && !s.mail?.history.length && !s.mail?.album.length))
          )
            return s.age < 6 ? 'Age 6+' : 'No contacts yet';
          if (['world', 'afterlight', 'board'].includes(key) && blocked)
            return 'Resolve the current decision first';
          if (key === 'bacta' && view === 'daily' && s.age < 10) return 'Age 10+';
          if (key === 'night' && s.age < 18) return 'Age 18+';
          if (key === 'powers' && !s.forceSensitive) return 'Requires Force sensitivity';
          if (key === 'service' && !military) return 'Join the military first';
          if (!all) {
            if (
              tab === 'path' &&
              s.age <= 15 &&
              view !== 'planet' &&
              !(view === 'duty' && (jedi || s.currentJobId)) &&
              !(s.age >= 6 && ['jobs', 'force_stories'].includes(view))
            )
              return 'Age 16+';
            if (tab === 'galaxy' && view === 'timeline' && s.age <= 12) return 'Age 13+';
          }
        };
        const sub = tab === 'menu' ? 'menu' : profile.tabLabels[tab];
        return [
          {
            id: 'jump-' + key,
            category,
            label,
            hint,
            keywords: [
              sub,
              view,
              key,
              hint,
              key === 'jobs'
                ? 'army navy officer rank soldier recruit'
                : key === 'bacta'
                  ? 'heal vitals critical injury hospital medbay clinic treatment bacteria tank'
                  : '',
            ].join(' '),
            locked: lock(),
            action: () => visit(tab, view, label, anchor),
          },
        ];
      },
    );
    for (const id of ALL_GAME_ACTION_IDS) {
      const m = GAME_ACTION_CATALOG[id];
      items.push({
        id: 'jump-' + id,
        actionId: id,
        category:
          id === 'planet_travel' || id === 'ship_quarters' || id === 'hyperlane_convoy'
            ? 'Travel'
            : categories[m.category],
        label: m.title,
        hint: m.hint,
        keywords: m.keywords,
        locked: getActionLockTag(id, s) ?? undefined,
        action: () => select(id),
      });
    }
    items.push({
      id: 'jump-notes',
      category: 'Settings',
      label: 'What’s new',
      hint: 'Read the latest release notes',
      keywords: 'version changelog updates',
      action: notes,
    });
    return items;
  }, [s, c, all, select, visit, notes]);
}

// Wait for lazy panels and React's scroll reset. Only declared launchers can open dialogs.
const launchers = new Set(['boardroom', 'letters', 'afterlight', 'living-galaxy', 'trade-winds']);
export function revealSection(key: string, canLaunch: boolean, onMissing: () => void) {
  let frame = 0;
  const deadline = performance.now() + 2400;
  function seek() {
    const el =
      document.getElementById(key) ??
      document.querySelector<HTMLElement>(`[data-testid="${CSS.escape(key)}"]`);
    if (!el || !el.getClientRects().length) {
      if (performance.now() < deadline) frame = requestAnimationFrame(seek);
      else onMissing();
      return;
    }
    focusPanel(el);
    if (
      (canLaunch || !['boardroom', 'living-galaxy'].includes(key)) &&
      launchers.has(key) &&
      el.matches('button:not(:disabled)')
    )
      el.click();
  }
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(seek);
    });
  });
  return () => cancelAnimationFrame(frame);
}

export function focusPanel(el: HTMLElement) {
  const header = el.matches('[data-collapsed]')
    ? el.querySelector<HTMLButtonElement>('button[aria-expanded]')
    : null;
  if (header?.getAttribute('aria-expanded') === 'false') {
    header.click();
    // Wait until the expanded content contributes to scroll height.
    requestAnimationFrame(() => {
      if (el.isConnected) positionPanel(el, header);
    });
    return;
  }
  positionPanel(el, header);
}

function positionPanel(el: HTMLElement, header: HTMLButtonElement | null) {
  const focus = header ?? el;
  if (!focus.matches('button,input,select,a,[tabindex]')) focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'start', behavior: 'instant' });
  el.classList.add('wf-arrived');
  window.setTimeout(() => el.classList.remove('wf-arrived'), 1500);
}
