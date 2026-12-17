import type { PrimaryTabId } from './navigation';

export type Group = 'Story' | 'Life' | 'Work' | 'Travel' | 'Money' | 'Conflict' | 'Galaxy' | 'Settings';
type Route = [
  key: string,
  group: Group,
  title: string,
  tab: PrimaryTabId | 'menu',
  view: string,
  description: string,
  anchor?: string,
];
export const routes: Route[] = [
  [
    'log',
    'Story',
    'Life history',
    'chronicle',
    'feed',
    'Read, search and export your life log',
    'chronicle-log',
  ],
  [
    'letters',
    'Story',
    'Letters from home',
    'chronicle',
    'feed',
    'Friends, promises, family album and memories',
    'letters',
  ],
  [
    'afterlight',
    'Story',
    'Afterlight',
    'chronicle',
    'feed',
    'Fly the rescue campaign and practice missions',
    'afterlight',
  ],
  [
    'world',
    'Story',
    'Living Galaxy',
    'chronicle',
    'feed',
    'People, vocations, frontier, politics and racing',
    'living-galaxy',
  ],
  [
    'auto',
    'Story',
    'Autopilot',
    'chronicle',
    'feed',
    'Training, annual routine and fast forward',
    'annual-routine-strip',
  ],
  ['dispatch', 'Story', 'Dispatch', 'chronicle', 'dispatch', 'News, operations and forecasts'],
  ['pulse', 'Story', 'Character pulse', 'chronicle', 'pulse', 'Life overview, finances and net worth'],
  ['codex', 'Story', 'Lore codex', 'chronicle', 'lore_codex', 'Era guide, history and research'],
  [
    'health',
    'Life',
    'Health & wellness',
    'self',
    'family',
    'Stress, illness, habits and insurance',
    'deep-life-wellness',
  ],
  [
    'bacta',
    'Life',
    'Med-bay & recovery',
    'self',
    'daily',
    'Bacta treatment, rest, injury and daily training',
    'life-daily',
  ],
  [
    'people',
    'Life',
    'Relationships',
    'self',
    'family',
    'Social life, friends, partners and children',
    'life-social',
  ],
  [
    'family',
    'Life',
    'Marriage & parenting',
    'self',
    'family',
    'Wedding, divorce, prenup, family and kin',
    'deep-life-family',
  ],
  [
    'identity',
    'Life',
    'Appearance & heritage',
    'self',
    'family',
    'Wardrobe, identity, languages and style',
    'deep-life-identity',
  ],
  [
    'homes',
    'Life',
    'Homes & real estate',
    'self',
    'family',
    'Buy, rent and manage properties',
    'life-real-estate',
  ],
  ['pets', 'Life', 'Pets & droids', 'self', 'family', 'Care for companions', 'life-pets'],
  ['night', 'Life', 'After hours', 'self', 'family', 'Nightlife, tattoos and will', 'deep-life-adult'],
  [
    'everyday',
    'Life',
    'Everyday life',
    'self',
    'daily',
    'Habits, home and personal goals',
    'everyday-life-hub',
  ],
  [
    'school',
    'Life',
    'Education',
    'self',
    'daily',
    'School, academies, tuition and degrees',
    'life-academies',
  ],
  ['games', 'Life', 'Minigames', 'self', 'daily', 'Practice and play', 'life-minigames'],
  ['legacy', 'Life', 'Legacy', 'self', 'legacy', 'Fame, achievements, ribbons and heirlooms'],
  [
    'gear',
    'Conflict',
    'Gear & armory',
    'self',
    'gear',
    'Equipment, loadout and combat readiness',
    'combat-readiness-strip',
  ],
  ['powers', 'Conflict', 'Force powers', 'self', 'gear', 'Learn abilities and train', 'life-force'],
  [
    'ships',
    'Travel',
    'Starship market',
    'self',
    'ships',
    'Buy ships and grow your fleet',
    'starships-panel',
  ],
  ['market', 'Money', 'Market & possessions', 'self', 'shop', 'Shop, assets and venues', 'life-shop'],
  [
    'stocks',
    'Money',
    'Stock exchange',
    'self',
    'shop',
    'Invest in shares and manage holdings',
    'life-exchange',
  ],
  [
    'winds',
    'Money',
    'Trade Winds',
    'chronicle',
    'dispatch',
    'Regional prices, cargo, relief and freight',
    'trade-winds',
  ],
  [
    'board',
    'Money',
    'Boardroom',
    'path',
    'duty',
    'Companies, business, executives and contracts',
    'boardroom',
  ],
  [
    'rackets',
    'Money',
    'Cantina & rackets',
    'self',
    'shop',
    'Rumors, regulars and syndicates',
    'life-rackets-cantina',
  ],
  ['crime', 'Conflict', 'Crime', 'self', 'shop', 'Underworld jobs and notoriety', 'life-crime'],
  ['cell', 'Life', 'Prison cell', 'self', 'shop', 'Sentence, labor and escape', 'life-prison'],
  [
    'role',
    'Work',
    'My role',
    'path',
    'duty',
    'Current assignment, work and promotions',
    'career-assignment-section',
  ],
  [
    'jobs',
    'Work',
    'Find a job',
    'path',
    'jobs',
    'Military jobs, civilian careers, enlistment and salary',
    'career-registry-section',
  ],
  [
    'service',
    'Conflict',
    'Military service',
    'path',
    'duty',
    'Service record, deployments and officers',
    'service',
  ],
  ['local', 'Work', 'Local activities', 'path', 'planet', 'Planet missions, operations and training'],
  ['command', 'Work', 'Command', 'path', 'sovereignty', 'Leadership, cabinet and governance'],
  ['apex', 'Work', 'Apex', 'path', 'supremacy', 'Supremacy and high office'],
  ['syndicate', 'Conflict', 'Syndicate', 'path', 'syndicate', 'Underworld and smuggling'],
  ['fleet', 'Conflict', 'Fleet command', 'path', 'fleet_covert', 'Covert missions and tactics'],
  ['guild', 'Work', 'Bounties & racing', 'path', 'racing_guild', 'Guild missions and circuits'],
  [
    'mentors',
    'Work',
    'Mentors & rivals',
    'path',
    'force_stories',
    'Trials, apprenticeship and rival stories',
    'path-mentorship-rivals',
  ],
  ['explore', 'Travel', 'Exploration', 'path', 'unknown_regions', 'Expeditions to the unknown regions'],
  [
    'wars',
    'Galaxy',
    'Wars & sieges',
    'galaxy',
    'wars',
    'Front lines, blockades and battles',
    'factions-sieges',
  ],
  [
    'factions',
    'Galaxy',
    'Factions',
    'galaxy',
    'factions',
    'Standing, allegiance and defection',
    'factions-directory',
  ],
  ['senate', 'Galaxy', 'Senate', 'galaxy', 'senate', 'Legislation, diplomacy and voting'],
  ['timeline', 'Galaxy', 'Timeline', 'galaxy', 'timeline', 'Eras and events', 'factions-era-timeline'],
  [
    'intel',
    'Galaxy',
    'Era intel',
    'galaxy',
    'era_intel',
    'Galactic situation and history',
    'factions-era-overview',
  ],
  [
    'display',
    'Settings',
    'Display & accessibility',
    'menu',
    'graphics',
    'Graphics, colors, density and motion',
    'menu-section-graphics',
  ],
  [
    'audio',
    'Settings',
    'Sound & music',
    'menu',
    'audio',
    'Volume, mute and soundtrack',
    'menu-section-audio',
  ],
  [
    'updates',
    'Settings',
    'App updates',
    'menu',
    'updates',
    'Check for updates and download',
    'menu-section-updates',
  ],
  [
    'save',
    'Settings',
    'Saves & backups',
    'menu',
    'system',
    'Export or restore a dynasty and return to title',
    'menu-section-system',
  ],
  ['settings', 'Settings', 'Game menu', 'menu', 'quick-actions', 'Settings, shortcuts and controls'],
];

export type Entry = {
  id: string;
  label: string;
  hint?: string;
  category: string;
  keywords: string;
  locked?: string;
};
const normal = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
export function searchEntries<T extends Entry>(entries: T[], query: string) {
  const q = normal(query),
    words = q.split(' ');
  const scores = new Map<T, number>();
  return entries
    .filter((e) => {
      const title = normal(e.label);
      const text = normal([title, e.keywords, e.category, e.hint].join(' '));
      if (!words.every((w) => text.includes(w))) return false;
      scores.set(
        e,
        (title === q
          ? 12
          : title.startsWith(q)
            ? 9
            : title.includes(q)
              ? 6
              : words.filter((x) => title.includes(x)).length) - (e.locked ? 2 : 0),
      );
      return true;
    })
    .sort((a, b) => scores.get(b)! - scores.get(a)!);
}

export type Shortcuts = { pinned: string[]; recent: string[] };
const key = 'gc_wayfinder_v1';
export function readShortcuts(): Shortcuts {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}');
    const list = (v: unknown, max: number) =>
      Array.isArray(v)
        ? Array.from(new Set(v.filter((id): id is string => typeof id === 'string'))).slice(0, max)
        : [];
    return { pinned: list(value.pinned, 8), recent: list(value.recent, 6) };
  } catch {
    return { pinned: [], recent: [] };
  }
}
export function updateShortcuts(prev: Shortcuts, id: string, pin: boolean) {
  const next = { ...prev };
  if (pin)
    next.pinned = prev.pinned.includes(id)
      ? prev.pinned.filter((v) => v !== id)
      : [...prev.pinned, id].slice(0, 8);
  else next.recent = [id, ...prev.recent.filter((v) => v !== id)].slice(0, 6);
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* Keep working in memory. */
  }
  return next;
}
