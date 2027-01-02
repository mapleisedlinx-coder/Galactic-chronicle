import {sovereignAppointment,scenarioOfficeActive} from './sovereignScenario/model';
import {governingAppointment,isGoverningRuler} from './governance/historicalAuthority';
import {migrateLegacyTabId,routedTab} from './navigation/tabs';
import type { CharacterState, GameCatalog } from './types';
import type { PrimaryTabId } from './navigation';
import {
  evaluateAllStrategicGates,
  evaluateStrategicGate,
} from './progressiveGates';
import { checkSenateFloorDutyAccess } from './ageAndRoleGates';
import { isActiveJediYoungling } from './jediYounglingRecruitment';

export type StorySubTab = 'feed' | 'play' | 'dispatch' | 'archive';
export type SelfSubTab = 'overview' | 'living' | 'family' | 'wealth' | 'gear' | 'year' | 'adventures' | 'news' | 'codex';
export type PathSubTab = 'duty' | 'company' | 'jobs' | 'missions' | 'ops';
export type PathOpsDeskId = 'syndicate' | 'fleet_covert' | 'sovereignty' | 'supremacy';
export type GalaxySubTab = 'holomap' | 'factions' | 'timeline' | 'senate' | 'news' | 'codex';

export const STORY_SUBTAB_ORDER: StorySubTab[] = ['feed', 'archive'];
export const SELF_SUBTAB_ORDER: SelfSubTab[] = ['living', 'family', 'wealth', 'gear'];
export const PATH_SUBTAB_ORDER: PathSubTab[] = ['duty', 'company', 'jobs', 'missions', 'ops'];
export const GALAXY_SUBTAB_ORDER: GalaxySubTab[] = ['holomap', 'factions', 'timeline', 'news', 'codex', 'senate'];

export function resolveStorySubTab(raw: string | null | undefined): StorySubTab {
  switch (raw) {
    case 'feed':
    case 'today':
      return 'feed';
    case 'play':
    case 'adventures':
      return 'play';
    case 'dispatch':
    case 'news':
      return 'dispatch';
    case 'archive':
    case 'lore_codex':
    case 'codex':
    case 'saga_crawl':
    case 'saga':
    case 'pulse':
      return 'archive';
    default:
      return 'feed';
  }
}

export function resolveSelfSubTab(
  raw: string | null | undefined,
  isPrison = false
): SelfSubTab {
  if (isPrison && raw !== 'news' && raw !== 'codex' && raw !== 'year') return 'wealth';
  switch (raw) {
    case 'overview': return 'overview';
    case 'year': return 'year';
    case 'adventures': return 'adventures';
    case 'dispatch':
    case 'news': return 'news';
    case 'lore_codex':
    case 'codex': return 'codex';
    case 'living':
    case 'daily':
    case 'health':
    case 'home':
    case 'family_daily':
      return 'living';
    case 'family':
    case 'people':
    case 'pets':
    case 'legacy':
    case 'fame_legacy':
      return 'family';
    case 'wealth':
    case 'shop':
    case 'money':
    case 'trade_market':
    case 'crime':
    case 'cell':
      return 'wealth';
    case 'gear':
    case 'ships':
    case 'travel':
    case 'travel_fleet':
    case 'gear_force_crime':
      return 'gear';
    default:
      return 'living';
  }
}

export function resolvePathSubTab(
  raw: string | null | undefined,
  opsUnlocked = false,
  fallback: PathSubTab = 'duty'
): PathSubTab {
  switch (raw) {
    case 'duty':
    case 'active':
    case 'role':
      return 'duty';
    case 'company':
    case 'business':
    case 'hq':
      return 'company';
    case 'jobs':
    case 'careers':
    case 'market':
      return 'jobs';
    case 'missions':
    case 'planet':
    case 'racing_guild':
    case 'force_stories':
    case 'unknown_regions':
    case 'youth':
      return 'missions';
    case 'ops':
    case 'operations':
    case 'syndicate':
    case 'fleet_covert':
    case 'sovereignty':
    case 'supremacy':
      return opsUnlocked ? 'ops' : 'duty';
    default:
      return fallback;
  }
}

export function resolveGalaxySubTab(
  raw: string | null | undefined,
  senateUnlocked = false
): GalaxySubTab {
  switch (raw) {
    case 'dispatch':
    case 'news': return 'news';
    case 'lore_codex':
    case 'codex': return 'codex';
    case 'holomap':
    case 'map':
    case 'travel':
    case 'galaxy_sieges':
      return 'holomap';
    case 'factions':
    case 'wars':
    case 'senate_factions':
      return 'factions';
    case 'timeline':
    case 'era_intel':
    case 'canon_arcs':
      return 'timeline';
    case 'senate':
    case 'sovereignty':
      return senateUnlocked ? 'senate' : 'factions';
    default:
      return 'holomap';
  }
}

export function getUnlockedPathOperations(
  state: CharacterState,
  catalog: GameCatalog,
  showAllUnlocked = false
): PathOpsDeskId[] {
  const gates = evaluateAllStrategicGates(state, catalog, showAllUnlocked);
  const candidates: PathOpsDeskId[] = [
    'syndicate',
    'fleet_covert',
    'sovereignty',
    'supremacy',
  ];
  const appointment=governingAppointment(state,catalog),scopedOffice=!!sovereignAppointment(state,catalog)||scenarioOfficeActive(state)||isGoverningRuler(state,catalog);
  return candidates.filter((id) => showAllUnlocked || gates[id].unlocked || (id==='supremacy'&&scopedOffice)||(id==='sovereignty'&&!!appointment&&appointment.tier>=4));
}

export function isPathOperationsUnlocked(
  state: CharacterState,
  catalog: GameCatalog,
  showAllUnlocked = false
): boolean {
  if (!showAllUnlocked && state.age <= 15) return false;
  return getUnlockedPathOperations(state, catalog, showAllUnlocked).length > 0;
}

export function getVisiblePathSubTabs(
  state: CharacterState,
  catalog: GameCatalog,
  showAllUnlocked = false,
  isJediYouth = false
): PathSubTab[] {
  if (!showAllUnlocked && state.age <= 5 && isJediYouth) {
    return ['duty', 'missions'];
  }
  if (!showAllUnlocked && state.age <= 15) {
    const youthTabs: PathSubTab[] = [];
    if (isJediYouth || state.currentJobId) {
      youthTabs.push('duty');
    }
    youthTabs.push('missions', 'jobs');
    return youthTabs;
  }
  const tabs: PathSubTab[] = ['duty', 'company', 'jobs', 'missions'];
  if (isPathOperationsUnlocked(state, catalog, showAllUnlocked)) {
    tabs.push('ops');
  }
  return tabs;
}

export function isGalaxySenateUnlocked(
  state: CharacterState,
  catalog: GameCatalog,
  showAllUnlocked = false
): boolean {
  if (showAllUnlocked) return true;
  if (state.age < 17) return false;
  const progressiveGate = evaluateStrategicGate(state, catalog, 'senate', false);
  const senateAccess = checkSenateFloorDutyAccess(state, catalog);
  return progressiveGate.unlocked && senateAccess.allowed;
}

export function getVisibleGalaxySubTabs(
  state: CharacterState,
  catalog: GameCatalog,
  showAllUnlocked = false
): GalaxySubTab[] {
  if (!showAllUnlocked && state.age <= 12) {
    return ['holomap', 'factions', 'news', 'codex'];
  }
  const tabs: GalaxySubTab[] = ['holomap', 'factions', 'timeline', 'news', 'codex'];
  if (isGalaxySenateUnlocked(state, catalog, showAllUnlocked)) {
    tabs.push('senate');
  }
  return tabs;
}

export function getVisibleSelfSubTabs(
  state: CharacterState,
  showAllUnlocked = false
): SelfSubTab[] {
  if (state.prison) return ['wealth'];
  if (showAllUnlocked || state.age >= 13) {
    return ['living', 'family', 'wealth', 'gear'];
  }
  if (state.age <= 5) {
    return isActiveJediYoungling(state) ? ['living', 'family', 'gear'] : ['living', 'family'];
  }
  // Ages 6–12
  return ['living', 'family', 'gear'];
}

export function getCanonicalSubTabLabel(
  tab: PrimaryTabId,
  rawView: string,
  state?: Pick<CharacterState, 'age' | 'prison' | 'forceSensitive'> | null,
  showAllUnlocked = false
): string {
  const isPrison = Boolean(state?.prison);
  const isYouth = !showAllUnlocked && (state?.age ?? 20) <= 15;
  switch (tab) {
    case 'chronicle': {
      const resolved = resolveStorySubTab(rawView);
      if (resolved === 'feed') return 'History';
      if (resolved === 'play') return 'Adventures';
      if (resolved === 'dispatch') return 'News';
      return 'Story Maker';
    }
    case 'assets':
    case 'self': {
      const resolved = resolveSelfSubTab(rawView, isPrison);
      if (resolved === 'year') return 'Year plans';
      if (resolved === 'adventures') return 'Adventures';
      if (resolved === 'news') return 'News';
      if (resolved === 'codex') return 'Lore';
      if (isPrison) return 'Cell';
      if (resolved === 'overview') return 'Overview';
      if (resolved === 'living') return 'Living';
      if (resolved === 'family') return 'People';
      if (resolved === 'wealth') return 'Wealth';
      return state?.forceSensitive ? 'Gear & Force' : 'Gear';
    }
    case 'path': {
      const resolved = resolvePathSubTab(rawView, true);
      if (resolved === 'duty') return 'My Role';
      if (resolved === 'company') return 'Company HQ';
      if (resolved === 'jobs') return 'Careers';
      if (resolved === 'missions') return isYouth ? 'Youth' : 'Missions';
      return 'Operations';
    }
    case 'galaxy': {
      const resolved = resolveGalaxySubTab(rawView, true);
      if (resolved === 'holomap') return 'Map';
      if (resolved === 'factions') return 'Factions';
      if (resolved === 'timeline') return 'Timeline';
      if (resolved === 'news') return 'News';
      if (resolved === 'codex') return 'Lore';
      return 'Senate';
    }
  }
}

/** Canonical requested surface routing shared by directory and tab lifecycle.
 * Keep named Path desks in the request so Operations can select the real lens. */
export function resolveNavigationTarget(input:PrimaryTabId|string,view:string|undefined,state:Pick<CharacterState,'age'|'prison'>|null,showAll=false):{tab:PrimaryTabId;view:string|undefined}{
 let requested=migrateLegacyTabId(input);let target=view;
 if(requested==='chronicle'){
  if(target==='play'||target==='adventures'){requested='self';target='adventures';}
  else if(target==='dispatch'||target==='news'||target==='lore_codex'||target==='codex'){requested='galaxy';target=target==='dispatch'||target==='news'?'news':'codex';}
 }
 if(requested==='galaxy'&&['news','codex'].includes(target??'')&&state&&!showAll&&(state.age<13||state.prison))requested='self';
 return {tab:routedTab(requested,target),view:target};
}
