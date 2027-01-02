import { readSafeJson, writeSafeJson } from './safeStorage';
import type { PrimaryTabId } from './navigation';
import type {CharacterState} from './types';

export type Group = 'Story' | 'Life' | 'Work' | 'Travel' | 'Money' | 'Conflict' | 'Galaxy' | 'Settings';
export type Route = [
  key: string,
  group: Group,
  title: string,
  tab: PrimaryTabId | 'menu',
  view: string,
  description: string,
  anchor?: string,
];
export const routes: Route[] = [
  ['year', 'Story', 'Your year & decisions', 'self', 'overview', 'Read current year, questions, choices, personal encounters and annual activities', 'current-year'],
  ['galaxy-of-stories','Story','A Galaxy of Stories','self','overview','Story Director, character-driven historical consequences, personal crossroads, recurring chapters, story archive and family memories','current-year'],
  ['story-saga', 'Story', 'Your own story & legacy archive', 'self', 'overview', 'Lifelong branching stories, professional credentials, career failures, recovery, school friendships, service comrades, family and inherited choices', 'story-saga'],
  ['life-path', 'Life', 'Life journey: school, profession & family', 'self', 'overview', 'Childhood school projects, apprenticeships, scholarships, career situations, household budget, parenting mentorship and heirs', 'life-path'],
  ['circle', 'Life', 'Your circle', 'self', 'overview', 'Recurring people, NPCs, friends, family, careers, ambitions, loyalties and messages', 'galaxy-alive-people'],
  ['conditions', 'Galaxy', 'Living world conditions', 'self', 'overview', 'Current planet pressure, wages, household costs, corporate branch markets and affected contacts', 'galaxy-alive'],
  ['shadows', 'Conflict', 'Shadows', 'path', 'duty', 'Criminal network, informants, intelligence operations, syndicate and bounty hunting', 'shadows'],
  ['ascendancy', 'Work', 'Ascendancy', 'path', 'duty', 'Planetary council elections, politics, government, policy and treaties', 'ascendancy'],
  ['lives', 'Life', 'Infinite Lives', 'self', 'overview', 'Life goals, family history, awards, heir grants and recovery', 'lives'],
  ['lookout', 'Life', 'Lookout', 'self', 'overview', 'Immersion · weather, lighting, ambience, home and ship postcards', 'lookout'],
  ['local-world', 'Life', 'Your local world', 'self', 'overview', 'Planetary settlement, institutions, local projects, residence and migration', 'local-world'],
  ['people-of-the-galaxy', 'Life', 'People of the Galaxy', 'self', 'overview', 'Your circle · friends, rivals, NPC careers and relationships', 'galaxy-alive-people'],
  ['year-plans', 'Life', 'Year plans', 'self', 'year', 'Current choices, opportunities, annual routines and forecasts'],
  ['living-testament', 'Life', 'Living Testament', 'self', 'family', 'Heirs, dynasty and succession'],
  ['story-maker', 'Story', 'Story Maker', 'chronicle', 'archive', 'Cinematic opening crawl and saga maker', 'story-saga-holocron'],
  ['butterfly', 'Story', 'Timelines', 'self', 'overview', 'Butterfly Effect · Revisit a choice, branch history, compare saves and play another timeline', 'butterfly'],
  ['horizons', 'Galaxy', 'Horizons', 'self', 'overview', 'Explore local sites, meet guides, take paid shifts, find discoveries and plan return trips', 'horizons'],
  ['bloodlines', 'Life', 'Bloodlines', 'self', 'family', 'Found a house, build an estate, keep promises and settle inherited family disputes', 'bloodlines'],
  ['living-galaxy', 'Story', 'The Living Galaxy', 'self', 'overview', 'Changing worlds, autonomous people, blockade decisions and traceable history', 'living-galaxy-5-panel'],
  ['adventures', 'Life', 'Sector dispatches', 'self', 'adventures', 'Choose an adventure and follow its next chapter', 'expansion-packs-desk'],
  ['odyssey', 'Travel', 'Odyssey', 'galaxy', 'holomap', 'Travel passport, planet stamps and postcard stories', 'odyssey'],
  ['atlas', 'Galaxy', '3D atlas', 'galaxy', 'holomap', 'Rotate the galaxy, follow patrols, inspect planets and travel', 'factions-holomap-section'],
  ['studio', 'Life', 'Portrait studio', 'self', 'overview', 'Preview age, wardrobe, scars and uniforms', 'portrait-studio'],
  ['album', 'Life', 'Dynasty tree & bloodline', 'self', 'family', 'Interactive dynasty tree, bloodline arc, inherited family rivalries, political allies, and ancestor-shaped worlds', 'family-album'],
  ['decks', 'Travel', 'Ship interior', 'assets', 'gear', 'Deck tour, cabin lights and trophies', 'starship-quarters-section'],
  ['garage', 'Work', 'Racing garage', 'path', 'missions', 'Buy a swoop or podracer, upgrade parts and simulate a race', 'activities-podracing-section'],
  ['frontlines', 'Conflict', 'Frontlines', 'path', 'duty', 'Operation Meridian, military squad, supplies, command, rescue and pension', 'frontlines'],
  ['tribunal', 'Conflict', 'Court-martial', 'assets', 'wealth', 'Answer a summons or appeal your sentence', 'recovery-and-alias-panel'],
  ['recovery', 'Money', 'Asset recovery & aliases', 'assets', 'wealth', 'Buy back seized assets, review scars or adopt an alias', 'recovery-and-alias-panel'],
  ['free-activities', 'Life', 'Free activities', 'self', 'overview', '0 cr · Free basic chat, family call, keepsake, rest and strategy club · Adult deep talk may cost 1 AP', 'everyday'],
  ['overview', 'Life', 'Life overview', 'self', 'overview', 'Character, health and priorities for this year'],
  ['support', 'Life', 'Family support', 'self', 'living', 'Get a day of rest with a trusted friend or relative', 'family-support'],
  ['visits', 'Life', 'Family visits', 'self', 'overview', 'Homecoming, friendships, childhood, sibling claims and dreams', 'life-visits'],
  ['recorder', 'Life', 'Family archive', 'self', 'overview', 'Flight recorder, heirlooms, reputation, workshop and generations', 'family-archive'],
  [
    'daily',
    'Life',
    'Daily activities',
    'self',
    'living',
    'Practice skills, work out, meditate and earn credits',
    'life-daily',
  ],
  [
    'bacta',
    'Life',
    'Bacta med-bay & recovery',
    'self',
    'living',
    'Bacta clinic, injury treatment and recovery',
    'medbay-recovery-panel',
  ],
  [
    'health',
    'Life',
    'Health & wellness',
    'self',
    'living',
    'Stress, illness, habits and insurance',
    'deep-life-wellness',
  ],
  [
    'everyday',
    'Life',
    'Everyday life',
    'self',
    'living',
    'Habits, home and personal goals',
    'everyday-life-hub',
  ],
  [
    'school',
    'Life',
    'Education',
    'self',
    'living',
    'School, academies, tuition and degrees',
    'life-academies',
  ],
  [
    'youth',
    'Life',
    'Study focus & allowance',
    'self',
    'living',
    'Youth tracks and pocket money',
    'life-youth-study',
  ],
  ['games', 'Life', 'Minigames', 'self', 'living', 'Practice and play', 'life-minigames'],
  ['night', 'Life', 'After hours', 'self', 'living', 'Nightlife, tattoos and will', 'deep-life-adult'],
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
    'destinies',
    'Story',
    'Choose your destiny',
    'self', 'year',
    'Life paths, titles, goals and objectives',
    'destinies',
  ],
  [
    'legends',
    'Story',
    'Living Legends',
    'self', 'year',
    'Personal stories, NPC ambitions, trust, rivals, betrayal, projects and inherited perks',
    'legends',
  ],
  [
    'letters',
    'Life',
    'Letters from home',
    'self',
    'family',
    'Friends, promises, family album and memories',
    'letters',
  ],
  ['workshop', 'Life', 'Droid workshop', 'self', 'family', 'Build and upgrade custom droids', 'droid-workshop-section'],
  ['pets', 'Life', 'Pets & droids', 'self', 'family', 'Care for companions', 'life-pets'],
  [
    'homes',
    'Life',
    'Homes & real estate',
    'self',
    'living',
    'Buy, rent and manage properties',
    'life-real-estate',
  ],
  [
    'residence',
    'Life',
    'Residence & household income',
    'self',
    'living',
    'Housing tier, rent and partner pay',
    'life-residence',
  ],
  [
    'identity',
    'Life',
    'Appearance & heritage',
    'self',
    'living',
    'Wardrobe, identity, languages and style',
    'deep-life-identity',
  ],
  ['legacy', 'Life', 'Legacy', 'self', 'family', 'Fame, achievements, ribbons and heirlooms', 'life-celebrity-fame-section'],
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
    'role',
    'Work',
    'My role',
    'path',
    'duty',
    'Current assignment, work and promotions',
    'career-assignment-section',
  ],
  [
    'service',
    'Work',
    'Military service',
    'path',
    'duty',
    'Service record, deployments and officers',
    'service',
  ],
  [
    'ranks',
    'Work',
    'Ranks & promotions',
    'path',
    'duty',
    'Career ladder and promotion requirements',
    'career-path-section',
  ],
  [
    'desk',
    'Work',
    'Career desk',
    'path',
    'duty',
    'Pay negotiation, colleagues, night school and military specialization',
    'career-living-overhaul',
  ],
  [
    'history',
    'Work',
    'Employment history',
    'path',
    'duty',
    'Previous jobs and roles',
    'career-history-section',
  ],
  ['local', 'Work', 'Local missions', 'path', 'missions', 'Planet activities, operations and training'],
  ['guild', 'Work', 'Guild contracts', 'path', 'missions', 'Bounties, races and circuits'],
  [
    'mentors',
    'Work',
    'Mentors & rivals',
    'path',
    'missions',
    'Trials, apprenticeship and rival stories',
    'path-mentorship-rivals',
  ],
  ['command', 'Work', 'Command', 'path', 'sovereignty', 'Leadership, cabinet and governance'],
  ['apex', 'Work', 'Rule the galaxy', 'path', 'supremacy', 'Supremacy and high office'],
  [
    'ships',
    'Travel',
    'Starship market',
    'assets',
    'gear',
    'Shipyard, buy spacecraft, inspect cinematic ship art and grow your fleet',
    'starships-panel',
  ],
  [
    'refit',
    'Travel',
    'Stronghold & refits',
    'assets',
    'gear',
    'Fortified headquarters and ship hardware',
    'life-stronghold-section',
  ],
  ['explore', 'Travel', 'Exploration', 'path', 'missions', 'Expeditions to the unknown regions'],
  [
    'market',
    'Money',
    'Inventory & shop',
    'assets',
    'wealth',
    'All items, owned possessions, purchases and resale',
    'life-shop',
  ],
  [
    'venues',
    'Money',
    'Businesses & venues',
    'assets',
    'wealth',
    'Own a cantina, casino, drydock or refinery',
    'life-venues',
  ],
  [
    'board',
    'Money',
    'Company HQ',
    'path',
    'company',
    'Company HQ, megacorporation, tycoon, business, perks, executives, buyouts, IPO, house seat, politics, and contracts',
    'business-empire-hq',
  ],
  [
    'debt',
    'Money',
    'Credit & debt',
    'assets',
    'wealth',
    'Loans, repayments and spending',
    'life-credit-sinks',
  ],
  [
    'stocks',
    'Money',
    'Stock exchange',
    'assets',
    'wealth',
    'Invest in shares and manage holdings',
    'life-exchange',
  ],
  [
    'last-seat',
    'Story',
    'The Last Seat',
    'self', 'year',
    'A Living Galaxy · Ryloth, Seli, friends, diplomacy, news and planetary relief',
    'galaxy-pulse',
  ],
  [
    'winds',
    'Money',
    'Trade Winds',
    'assets',
    'wealth',
    'Regional cargo shipping, supply routes and freight deliveries',
    'trade-winds',
  ],
  [
    'cargo',
    'Money',
    'Planetary trade',
    'assets',
    'wealth',
    'Move surplus goods and contraband',
    'life-trade-section',
  ],
  [
    'gear',
    'Conflict',
    'Gear & armory',
    'assets',
    'gear',
    'Equipment, loadout and combat readiness',
    'combat-readiness-strip',
  ],
  [
    'loadout',
    'Conflict',
    'Equipment slots',
    'assets',
    'gear',
    'Equip cybernetics, armor, crystals and relics',
    'life-loadout-section',
  ],
  ['powers', 'Conflict', 'Force powers', 'assets', 'gear', 'Learn abilities and train', 'life-force'],
  [
    'lineage',
    'Conflict',
    'Masters & apprentices',
    'assets',
    'gear',
    'Train with a master or mentor an apprentice',
    'life-lineage-section',
  ],
  ['fleet', 'Conflict', 'Fleet command', 'path', 'fleet_covert', 'Covert missions and tactics'],
  ['crime', 'Conflict', 'Crime', 'assets', 'wealth', 'Underworld jobs and notoriety', 'life-crime'],
  [
    'rackets',
    'Conflict',
    'Cantina & rackets',
    'assets',
    'wealth',
    'Rumors, regulars and syndicates',
    'life-rackets-cantina',
  ],
  ['syndicate', 'Conflict', 'Syndicate', 'path', 'syndicate', 'Underworld and smuggling'],
  ['cell', 'Life', 'Prison cell', 'self', 'cell', 'Sentence, labor and escape', 'life-prison'],
  ['crises', 'Galaxy', 'Galactic crises', 'galaxy', 'factions', 'Choose a side in a border conflict', 'factions-crises'],
  [
    'wars',
    'Galaxy',
    'Wars & sieges',
    'galaxy',
    'factions',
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
    'timeline',
    'Galactic situation and history',
    'factions-era-overview',
  ],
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
    'farshore',
    'Travel',
    'Farshore',
    'galaxy',
    'holomap',
    'Exploration, colony building, colonies, crew, abandoned ships, stations and ancient worlds',
    'farshore',
  ],
  [
    'world',
    'Story',
    'Living Galaxy activities',
    'self', 'adventures',
    'People, vocations, frontier, politics and racing',
    'living-galaxy',
  ],
  [
    'auto',
    'Story',
    'Autopilot',
    'self', 'year',
    'Training, annual routine and fast forward',
    'annual-routine-strip',
  ],
  ['dispatch', 'Galaxy', 'News & dispatches', 'galaxy', 'news', 'News, operations and forecasts'],
  [
    'pulse',
    'Story',
    'Character profile',
    'self',
    'living',
    'Life overview, almanac and household',
  ],
  ['codex', 'Galaxy', 'Lore codex', 'galaxy', 'codex', 'Era guide, history and research'],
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

export type DirectoryReadinessStatus = 'ready'|'review'|'locked'|'absent'|'loading';
export type DirectoryReadiness = {status:DirectoryReadinessStatus;reason?:string};
export function canNavigateDirectory(status:DirectoryReadinessStatus):boolean{return status==='ready'||status==='review';}
/** A pending UI route belongs to one actual life, slot, era and year. */
export function directoryRouteScope(state:Pick<CharacterState,'id'|'timeline'|'currentYear'|'eraId'>|null,slot:string|null|undefined):string{return JSON.stringify([slot??null,state?.id??null,state?.timeline?.id??state?.id??null,state?.eraId??null,state?.currentYear??null]);}

export type Entry = {
  id: string;
  label: string;
  hint?: string;
  category: string;
  keywords: string;
  locked?: string;
  readiness?:DirectoryReadiness;
};
const normal = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
// Index each stable directory entry once. A one-character typo is only considered
// if exact token matching fails, and only for longer words in names/aliases.
type IndexedEntry = { title: string; text: string; tokens: string[] };
const indexCache = new WeakMap<Entry, IndexedEntry>();
function indexed(entry: Entry): IndexedEntry {
  const cached = indexCache.get(entry);
  if (cached) return cached;
  const title = normal(entry.label);
  const text = normal([title, entry.keywords, entry.category, entry.hint].join(' '));
  const tokens = [...new Set(text.split(' ').filter(w=>w.length>=4))];
  const value = {title,text,tokens};
  indexCache.set(entry,value);
  return value;
}
// Includes insertion, deletion, substitution and adjacent transposition. Never
// fuzz short codes, stats or credits and never make an unrelated result look exact.
export function oneEditAway(a: string,b: string): boolean {
  if(a===b)return true;
  if(Math.abs(a.length-b.length)>1)return false;
  if(a.length>b.length)return oneEditAway(b,a);
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1)||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function searchEntries<T extends Entry>(entries: readonly T[], query: string): T[] {
  const q=normal(query);
  if(!q)return [...entries];
  const words=q.split(' ').filter(Boolean);
  const exact: {entry:T;score:number}[]=[];
  const fuzzy: {entry:T;score:number}[]=[];
  for(const entry of entries){
    const {title,text,tokens}=indexed(entry);
    const matches=words.map(w=>text.includes(w));
    const score=(title===q?12:title.startsWith(q)?9:title.includes(q)?6:words.filter(w=>title.includes(w)).length)
      -(entry.readiness?.status==='review'?1:entry.locked?2:0)-(entry.category==='Items'&&q!==title&&!title.startsWith(q)?2:0);
    if(matches.every(Boolean)){exact.push({entry,score});continue;}
    if(matches.filter(x=>!x).length===1){
      const missing=words[matches.indexOf(false)];
      if(missing.length>=5&&tokens.some(t=>oneEditAway(missing,t))) {
        fuzzy.push({entry,score:score+(title.split(' ').some(w=>oneEditAway(missing,w))?3:0)});
      }
    }
  }
  // Prefer literal results; a spelling correction must never bury a real match.
  return (exact.length?exact:fuzzy).sort((a,b)=>b.score-a.score).map(r=>r.entry);
}

export type Shortcuts = { pinned: string[]; recent: string[] };
const key = 'gc_wayfinder_v1';
export function readShortcuts(): Shortcuts {
  const value = readSafeJson<Partial<Shortcuts>>(key, {});
  const list = (v: unknown, max: number) =>
    Array.isArray(v)
      ? Array.from(new Set(v.filter((id): id is string => typeof id === 'string'))).slice(0, max)
      : [];
  return { pinned: list(value.pinned, 8), recent: list(value.recent, 6) };
}
export function updateShortcuts(prev: Shortcuts, id: string, pin: boolean) {
  const next = { ...prev };
  if (pin)
    next.pinned = prev.pinned.includes(id)
      ? prev.pinned.filter((v) => v !== id)
      : [...prev.pinned, id].slice(0, 8);
  else next.recent = [id, ...prev.recent.filter((v) => v !== id)].slice(0, 6);
  writeSafeJson(key, next);
  return next;
}
