import { AGE_GATES } from '../engine/ageAndRoleGates';
import { contactAmbition } from '../engine/contactLives';
import { socialLock } from '../engine/closeTies';
import type { InventoryTarget } from '../engine/inventory';
import { createContext, useMemo } from 'react';
import { actionLocations } from '../engine/locations';
import type { CharacterState, GameCatalog } from '../engine/types';
import { canAdoptOuterRimAlias } from '../engine/recoveryArcs';
import {activeAssetBuybacks} from '../engine/assetBuybackQuote';
import { routes } from '../engine/wayfinder';
import { getLifeStageProfile, type PrimaryTabId } from '../engine/navigation';
import { classifyMilitaryCareer, getJobById } from '../engine/engine';
import { contacts } from '../engine/letters';
import { adventureBlocked } from '../engine/adventureAvailability';
import { isActiveJediYouthApprentice } from '../engine/jediYounglingRecruitment';
import {
  ALL_GAME_ACTION_IDS,
  GAME_ACTION_CATALOG,
  getActionLockTag,
  type GameActionId,
} from './ActionLauncherGrid';
import type { QuickJumpDestination } from './DatapadQuickJumpModal';

import { evaluateAllStrategicGates } from '../engine/progressiveGates';
import { getCanonicalSubTabLabel, isGalaxySenateUnlocked } from '../engine/subTabNavigation';
import {
  resolveLifeConsoleTargetForAnchor,
  resolveOverviewLensForAnchor,
} from '../engine/lifeWorkspace';

export const DirectoryContext = createContext<QuickJumpDestination[]>([]);

const selfGroups: Record<string, ReturnType<typeof getLifeStageProfile>['visibleSelfSubTabs'][number]> =
  {
    overview: 'family_daily',
    year: 'family_daily',
    adventures: 'family_daily',
    news: 'family_daily',
    codex: 'family_daily',
    living: 'family_daily',
    home: 'family_daily',
    health: 'family_daily',
    wealth: 'trade_market',
    crime: 'trade_market',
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
  visit: (
    tab: PrimaryTabId | 'menu',
    view: string,
    title: string,
    anchor?: string,
    inventory?: InventoryTarget,
  ) => void,
  notes: () => void,
) {
  return useMemo<QuickJumpDestination[]>(() => {
    if (!s) return [];
    const profile = getLifeStageProfile(s, all);
    const jedi = isActiveJediYouthApprentice(s, c);
    const blocked = adventureBlocked(s);
    const gates = all ? null : evaluateAllStrategicGates(s, c, false);
    const military = s.serviceRecord || classifyMilitaryCareer(getJobById(c, s.currentJobId));
    const items: QuickJumpDestination[] = routes.flatMap(
      ([key, category, label, tab, view, hint, anchor]) => {
        if (['free-activities','year','circle','conditions','people-of-the-galaxy','local-world'].includes(key) && s.sandboxRules?.challenge != null) return [];
        if ((key === 'cell' && !s.prison) || (key === 'youth' && s.age >= 18)) return [];
        if (key === 'last-seat' && !s.world) return [];
        if (key === 'winds' && !profile.visibleSelfSubTabs.includes('trade_market') && !s.prison) {
          tab = 'self';
          view = 'news';
        }
        if (['dispatch', 'codex'].includes(key) && (s.age < 13 || s.prison) && !all) tab = 'self';
        if (key === 'bacta' && (s.activeInjury || s.stats.health < 75)) {
          hint = 'Treat injuries with bacta therapy or a prosthetic';
        }
        const lock = () => {
          if (key === 'free-activities') return socialLock(s);
          if (key === 'local-world' && s.prison) return 'Available outside detention';
          if (['year','circle','conditions','galaxy-of-stories','people-of-the-galaxy'].includes(key) && !s.alive) return 'This life has ended';
          if ((key === 'shadows' || key === 'ascendancy') && s.age < 18) return 'Age 18+';
          if (key === 'odyssey' || key === 'bloodlines') {
            if (s.prison) return 'In prison';
            if (s.age < 16) return 'Age 16+';
          }
          if (key === 'workshop' && s.age < 14) return 'Age 14+';
          if (key === 'garage') {
            if (s.prison) return 'In prison';
            if (s.age < 16) return 'Later in life';
          }
          if (
            s.prison &&
            (((tab === 'self' || tab === 'assets') && !['cell','dispatch','codex','year-plans'].includes(key)) ||
              ['adventures', 'shadows', 'ascendancy', 'frontlines', 'destinies', 'legends', 'letters', 'board', 'auto', 'farshore', 'world'].includes(key))
          )
            return 'In prison';
          if (
            (tab === 'self' || tab === 'assets') &&
            !['cell','dispatch','codex','year-plans'].includes(key) &&
            !profile.visibleSelfSubTabs.includes(selfGroups[view])
          )
            return 'Later in life';
          if (
            key === 'legends' &&
            (s.age < 6 || (!contacts(s).length && !s.legends?.active && !s.legends?.history.length && !s.legends?.inherited.length))
          )
            return s.age < 6 ? 'Age 6+' : 'No contacts yet';
          if (
            key === 'letters' &&
            (s.age < 6 || (!contacts(s).length && !s.mail?.history.length && !s.mail?.album.length))
          )
            return s.age < 6 ? 'Age 6+' : 'No contacts yet';
          if (['world', 'board', 'farshore'].includes(key) && blocked)
            return 'Resolve the current decision first';
          if (key === 'board' && s.age < 16) return 'Company management opens at age 16';
          if ((key === 'desk' || key === 'farshore') && s.age < 16) return 'Age 16+';
          if (['residence', 'debt'].includes(key) && s.age < 18) return 'Age 18+';
          if (['story-saga','life-path','galaxy-of-stories'].includes(key) && (s.age<6 || s.sandboxRules?.challenge!=null || s.prison)) return 'Available in ordinary lives from age 6';
          if (key === 'night' && s.age < 18) return 'Age 18+';
          if (key === 'powers' && !s.forceSensitive) return 'Requires Force sensitivity';
          if (key === 'history' && !s.careerHistory.length) return 'No previous roles yet';
          if (key === 'frontlines' && !(s.frontlines || (classifyMilitaryCareer(getJobById(c,s.currentJobId)) && s.age>=16))) return 'Join active service at age 16+';
          if (key === 'recovery' && !s.pendingCourtMartial && !activeAssetBuybacks(s).length &&
            !s.lastingScars?.length && !s.outerRimAlias?.active && !canAdoptOuterRimAlias(s).eligible)
            return 'No active recovery options';
          if (key === 'tribunal' && !s.pendingCourtMartial) return 'No pending summons';
          if (key === 'service' && !military) return 'Join the military first';
          if (gates) {
            if (
              (view === 'syndicate' ||
                view === 'fleet_covert' ||
                view === 'sovereignty' ||
                view === 'supremacy') &&
              !gates[view].unlocked
            ) {
              return gates[view].requirementLabel;
            }
            if (tab === 'galaxy' && view === 'senate' && !isGalaxySenateUnlocked(s, c, false)) {
              return 'Tier 4+';
            }
            if (
              tab === 'path' &&
              s.age <= 15 &&
              view !== 'planet' &&
              view !== 'missions' &&
              !(view === 'duty' && (jedi || s.currentJobId)) &&
              !(s.age >= 6 && ['jobs', 'force_stories'].includes(view))
            )
              return 'Age 16+';
            if (tab === 'galaxy' && view === 'timeline' && s.age <= 12) return 'Age 13+';
          }
        };
        const sub = tab === 'menu' ? 'menu' : profile.tabLabels[tab];
        const caption = tab === 'menu' ? 'Menu' :
          tab === 'path' && view === 'duty' && jedi ? 'Temple' :
          getCanonicalSubTabLabel(tab, view, s, all);
        return [
          {
            id: 'jump-' + key,
            category,
            tab, view,
            label,
            hint: (tab === 'menu' ? 'Menu' : sub + ' › ' + caption) + ' · ' + hint,
            keywords: [
              sub,
              tab === 'assets' ? 'assets empire' : tab === 'chronicle' ? 'story chronicle' : '',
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
    const shopLock = items.find((entry) => entry.id === 'jump-market')?.locked;
    for (const asset of c.life.assets) {
      const owned = s.ownedAssetIds.includes(asset.id);
      const price = asset.price.toLocaleString() + ' cr';
      items.push({
        id: 'item-' + asset.id,
        label: asset.name,
        category: 'Items',
        tab: 'assets', view:'wealth',
        keywords: asset.type,
        hint: asset.type + ' · ' + (owned ? 'Owned' : price) + ' · Assets › Wealth',
        locked: shopLock,
        action: () => visit('assets', 'wealth', asset.name, 'life-shop', { itemId: asset.id }),
      });
    }
    if(s.alive&&!s.prison&&s.sandboxRules?.challenge==null){
      for (const person of s.relationships.filter(p=>p.alive!==false||p.autonomousLife)){
        items.push({id:'person-'+person.id,category:'People',tab:'self',view:'overview',label:person.name,
          hint:[profile.tabLabels.self+' › Your circle',person.role,person.occupation,person.currentHomeworld].filter(Boolean).join(' · '),
          keywords:[person.name,person.role,'relationship friend NPC contact',person.occupation,person.currentHomeworld,contactAmbition(person)].filter(Boolean).join(' '),
          action:()=>visit('self','overview',person.name,'circle-person-'+person.id)});
      }
    }
    const actionTab = (group:string,view:string):PrimaryTabId=>{
      if(view==='lore_codex'||view==='codex') return (s.age<13||s.prison)&&!all?'self':'galaxy';
      if(view==='play') return 'self';
      if(group==='Story'||view==='saga_crawl') return 'chronicle';
      if(group==='Galaxy'||view==='holomap'||view==='timeline'||view==='senate'||view==='wars')return 'galaxy';
      if(group==='Work'||view==='fleet_covert'||view==='racing_guild'||view==='duty')return 'path';
      if(group==='Money'||['gear','crime','shop','ships'].includes(view))return 'assets';
      return 'self';
    };
    for (const id of ALL_GAME_ACTION_IDS) {
      const m = GAME_ACTION_CATALOG[id];
      items.push({
        id: 'jump-' + id,
        actionId: id,
        category: actionLocations[id][0],
        tab: actionTab(actionLocations[id][0],actionLocations[id][1]), view:actionLocations[id][1],
        label: m.title,
        hint: m.hint,
        keywords: m.keywords,
        locked:
          getActionLockTag(id, s) ??
          (['planet_travel', 'ship_quarters'].includes(id) &&
          !profile.visibleSelfSubTabs.includes('travel_fleet')
            ? `Age ${AGE_GATES.SOLO_TRAVEL}+`
            : ['black_market_auction', 'smuggling_runs', 'galactic_exchange'].includes(id)
              ? shopLock
              : id === 'personal_stories' && s.prison
                ? 'In prison'
                : undefined),
        action: () => select(id),
      });
    }
    items.push({
      id: 'jump-notes',
      category: 'Settings',
      tab:'menu',view:'updates',
      label: 'What’s new',
      hint: 'Read the latest release notes',
      keywords: 'version changelog updates',
      action: notes,
    });
    const seen=new Set<string>();
    return items.filter(item=>{if(seen.has(item.id))return false;seen.add(item.id);return true;});
  }, [s, c, all, select, visit, notes]);
}

// Simple mode unmounts closed sections. Open only navigation controls, never game actions.
const careerConsoles = new Map([
  ['service', 'service'],
  ['frontlines', 'frontlines'],
  ['shadows', 'affairs'],
  ['ascendancy', 'affairs'],
]);

function openContainers(key: string) {
  const overviewLens = resolveOverviewLensForAnchor(key);
  if (overviewLens) {
    document.dispatchEvent(
      new CustomEvent('overview-select-lens', {
        detail: { lens: overviewLens, category: overviewLens === 'archives' ? 'all' : undefined },
      }),
    );
    document
      .querySelector<HTMLButtonElement>(`[data-testid="overview-lens-${overviewLens}"][aria-selected="false"]`)
      ?.click();
    if (overviewLens === 'archives') {
      document
        .querySelector<HTMLButtonElement>('[data-testid="drawer-filter-all"][aria-pressed="false"]')
        ?.click();
    }
  }

  if (key.startsWith('circle-person-')) {
    const drawer = document.getElementById('galaxy-alive-people') as HTMLDetailsElement | null;
    if (drawer && !drawer.open) drawer.open = true;
    if (document.getElementById(key)?.hidden) document.dispatchEvent(new CustomEvent('circle-find'));
  }

  // Adventures now have their own My Life tile; reveal the exact console, not just its container.
  const adventureConsole =
    key === 'living-galaxy'
      ? 'living_galaxy'
      : key === 'expansion-packs-desk'
        ? 'expansion_packs'
        : null;
  if (adventureConsole) {
    document
      .querySelector<HTMLButtonElement>('[data-testid="chronicle-story-consoles-toggle"][aria-expanded="false"]')
      ?.click();
    document
      .querySelector<HTMLButtonElement>(
        '[data-testid="chronicle-story-consoles-tab-' + adventureConsole + '"][aria-selected="false"]',
      )
      ?.click();
  }

  const lifeTarget = resolveLifeConsoleTargetForAnchor(key);
  if (lifeTarget) {
    document
      .getElementById(lifeTarget.drawerId)
      ?.querySelector<HTMLButtonElement>(':scope > button[aria-expanded="false"]')
      ?.click();
    document
      .querySelector<HTMLButtonElement>(
        `[data-testid="${lifeTarget.consolePrefix}-toggle"][aria-expanded="false"]`,
      )
      ?.click();
    document
      .querySelector<HTMLButtonElement>(
        `[data-testid="${lifeTarget.consolePrefix}-tab-${lifeTarget.tabId}"][aria-selected="false"]`,
      )
      ?.click();
  }

  const careerTab = careerConsoles.get(key);
  if (careerTab) {
    document
      .querySelector<HTMLButtonElement>('[data-testid="career-duty-consoles-toggle"][aria-expanded="false"]')
      ?.click();
    document
      .querySelector<HTMLButtonElement>(
        '[data-testid="career-duty-consoles-tab-' + careerTab + '"][aria-selected="false"]',
      )
      ?.click();
  }
}

// Wait for lazy panels and React's scroll reset. Only declared launchers can open dialogs.
const launchers = new Set(['lives','lookout','shadows','ascendancy','butterfly','horizons','frontlines','bloodlines', 'odyssey', 'galaxy-pulse', 'destinies', 'legends', 'farshore', 'letters', 'living-galaxy', 'trade-winds']);
export function revealSection(key: string, canLaunch: boolean, onMissing: () => void) {
  let frame = 0;
  const deadline = performance.now() + 4000;
  function seek() {
    const el =
      document.getElementById(key) ??
      document.querySelector<HTMLElement>(`[data-testid="${CSS.escape(key)}"]`);
    if (el) {
      revealLifeTools(el);
      if (key === 'youth-crew-section') {
        el.querySelector<HTMLButtonElement>('button[aria-controls="youth-crew-options"][aria-expanded="false"]')?.click();
      }
      if(key.startsWith('circle-person-')) openContainers(key);
      if (['chronicle-log','story-saga-holocron'].includes(key)) {
        el.querySelector<HTMLButtonElement>(':scope > button[aria-expanded="false"]')?.click();
      }
    }
    if (!el || !el.getClientRects().length) {
      openContainers(key);
      if (key === 'droid-workshop-section') {
        document.querySelector<HTMLButtonElement>('#life-pets[data-collapsed="true"] > button[aria-expanded="false"]')?.click();
      }
      if (key.startsWith('youth-')) {
        document.querySelector<HTMLButtonElement>('[data-testid="youth-hub-card"][data-collapsed="true"] > button[aria-expanded="false"]')?.click();
      }
      // Focus Mode unmounts the drawer contents. Reveal it before seeking the lazy launcher.
      if (['legends','letters','annual-routine-strip'].includes(key)) {
        document.querySelector<HTMLButtonElement>('#story-focus-consoles[data-collapsed="true"] > button[aria-expanded="false"]')?.click();
      }
      if (performance.now() < deadline) frame = requestAnimationFrame(seek);
      else onMissing();
      return;
    }
    if (key === 'living-galaxy-5-panel') {
      revealGalaxyChapter('now');
      return;
    }
    focusPanel(el);
    if (
      (canLaunch || key !== 'living-galaxy') &&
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

// Navigation, Find and resume can land inside the optional life archive.
function revealLifeTools(el: HTMLElement) {
  const tools = el.closest<HTMLDetailsElement>('details[data-life-tools]');
  if (tools) tools.open = true;
}

// A jump must reveal the requested chapter even after Hide or a previous visit to History.
export function revealGalaxyChapter(tab: 'now' | 'people' | 'why') {
  const deadline = performance.now() + 2400;
  function reveal() {
    const panel = document.getElementById('living-galaxy-5-panel');
    if (!panel) {
      openContainers('living-galaxy-5-panel');
      if (
        performance.now() < deadline &&
        (document.querySelector('[data-life-tools]') || document.querySelector('[data-testid="overview-lens-archives"]'))
      ) {
        requestAnimationFrame(reveal);
      }
      return;
    }
    showChapter(panel, tab);
  }
  reveal();
}

function showChapter(panel: HTMLElement, tab: 'now' | 'people' | 'why') {
  revealLifeTools(panel);
  panel.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')?.click();
  requestAnimationFrame(() => {
    if (!panel.isConnected) return;
    const button = panel.querySelector<HTMLButtonElement>('[data-testid="lg5-tab-' + tab + '"]');
    if (button?.getAttribute('aria-selected') !== 'true') button?.click();
    requestAnimationFrame(() => {
      if (!panel.isConnected) return;
      const decision = tab === 'now' && panel.querySelector<HTMLElement>('[data-testid="lg5-active-beat"]');
      focusPanel(decision || panel);
    });
  });
}

export function focusPanel(el: HTMLElement) {
  revealLifeTools(el);
  let expandedAny = false;
  if (el instanceof HTMLDetailsElement && !el.open) {
    el.open = true;
    expandedAny = true;
  }
  let ancestor: HTMLElement | null = el.parentElement?.closest<HTMLElement>('[data-collapsed="true"]') ?? null;
  while (ancestor) {
    const ancestorHeader = ancestor.querySelector<HTMLButtonElement>(':scope > button[aria-expanded="false"]');
    if (ancestorHeader) {
      ancestorHeader.click();
      expandedAny = true;
    }
    ancestor = ancestor.parentElement?.closest<HTMLElement>('[data-collapsed="true"]') ?? null;
  }
  const header = el.matches('[data-collapsed]')
    ? el.querySelector<HTMLButtonElement>('button[aria-expanded]')
    : null;
  if (header?.getAttribute('aria-expanded') === 'false') {
    header.click();
    expandedAny = true;
  }
  if (expandedAny) {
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
