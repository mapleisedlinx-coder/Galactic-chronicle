import type { CharacterState, JobData } from './types';
import type { JobThemeProfile } from './jobTheme';
import { classifyCareerAuthorityTrack } from './governance/authority';
import type { PrimaryTabId } from './navigation';

type Frame = 'citadel' | 'hangar' | 'sanctum' | 'rotunda' | 'exchange' | 'frontier';

const headquarters: Record<Frame, string> = {
  citadel: 'starlight/deck-1', hangar: 'hangar', sanctum: 'theed',
  rotunda: 'coruscant', exchange: 'mos-eisley', frontier: 'flight/frontier',
};

function livery(frame: Frame, light: string, trim: string, route: string, base = headquarters[frame]) {
  return { frame, light, trim, route, base: './art/' + base + '.webp' };
}

// Allegiance belongs to the character. Changing employers must not change the flag.
export const liveries = {
  galactic_empire: livery('citadel', '#ff8783', '#aacbff', 'command'),
  first_order: livery('citadel', '#ff6b7c', '#edeaf6', 'wars'),
  chiss_ascendancy: livery('citadel', '#87bcff', '#fe8395', 'intel', 'orbit'),
  cis_separatists: livery('citadel', '#98afff', '#67def4', 'workshop'),
  rebel_alliance: livery('hangar', '#ffb561', '#6cdfed', 'frontlines'),
  resistance: livery('hangar', '#ff965f', '#83baff', 'crises'),
  mandalorians: livery('hangar', '#8fddcc', '#ffb951', 'gear', 'starlight/deck-2'),
  jedi_order: livery('sanctum', '#85eed4', '#f8db95', 'powers'),
  sith_empire: livery('sanctum', '#ff7497', '#ca99ff', 'lineage', 'storm'),
  eternal_alliance: livery('sanctum', '#ffce89', '#ade9ff', 'legends'),
  galactic_republic: livery('rotunda', '#b5a9ff', '#ffcc80', 'senate'),
  new_republic: livery('rotunda', '#89d8ff', '#ffbd7e', 'factions'),
  corporate_sector_authority: livery('rotunda', '#95dcc6', '#a7bbff', 'board'),
  black_sun: livery('exchange', '#d5a6ff', '#ffc66d', 'shadows'),
  pyke_syndicate: livery('exchange', '#65e5ee', '#de97ff', 'cargo', 'starlight/deck-5'),
  hutt_cartel: livery('exchange', '#bddf81', '#faad69', 'rackets'),
  crimson_dawn: livery('exchange', '#ff8c98', '#ffcd9c', 'syndicate'),
  bounty_hunters_guild: livery('frontier', '#ffcd70', '#9cccb5', 'guild', 'bacta'),
  independent_civilian: livery('frontier', '#f6d79c', '#9fdafa', 'horizons'),
};

export function colorsFor(id?: string) {
  return id && Object.hasOwn(liveries, id) ? liveries[id as keyof typeof liveries] : liveries.independent_civilian;
}

type Gauge = 'Health' | 'Morale' | 'Intellect' | 'Combat' | 'Charisma' | 'Merit' | 'Heat' | 'Force';
function station(label: string, art: string, gauge: Gauge, ...links: string[]) {
  return { label, art: './art/' + art + '.webp', gauge, links };
}

export const stations = {
  medical: station('Medical bay', 'starlight/deck-3', 'Health', 'bacta', 'health', 'desk'),
  courier: station('Dispatch relay', 'hangar', 'Heat', 'local', 'atlas', 'winds'),
  pilot: station('Flight control', 'starlight/deck-0', 'Merit', 'atlas', 'decks', 'refit'),
  navy: station('Fleet bridge', 'orbit', 'Merit', 'fleet', 'service', 'command'),
  infantry: station('Field command', 'starlight/deck-5', 'Combat', 'frontlines', 'loadout', 'service'),
  engineer: station('Engineering', 'starlight/deck-2', 'Intellect', 'workshop', 'refit', 'desk'),
  civic: station('Senate gallery', 'coruscant', 'Charisma', 'senate', 'ascendancy', 'factions'),
  agent: station('Intelligence', 'starlight/deck-1', 'Heat', 'intel', 'shadows', 'local'),
  science: station('Research lab', 'starlight/deck-3', 'Intellect', 'codex', 'workshop', 'mentors'),
  merchant: station('Trade exchange', 'mos-eisley', 'Charisma', 'cargo', 'winds', 'stocks'),
  syndicate: station('Black market', 'storm', 'Heat', 'shadows', 'syndicate', 'crime'),
  hunter: station('Tracking station', 'bacta', 'Combat', 'guild', 'gear', 'shadows'),
  force: station('Meditation hall', 'theed', 'Force', 'powers', 'lineage', 'mentors'),
  young: station('Learning centre', 'sunrise', 'Intellect', 'school', 'youth', 'people'),
  retired: station('Legacy archive', 'haven', 'Morale', 'legacy', 'album', 'history'),
  prison: station('Detention block', 'starlight/deck-5', 'Heat', 'cell', 'health', 'people'),
  free: station('Local network', 'flight/frontier', 'Morale', 'jobs', 'horizons', 'atlas'),
  work: station('Operations', 'starlight/deck-4', 'Merit', 'desk', 'ranks', 'mentors'),
};

export type Station = keyof typeof stations;
type Life = Pick<CharacterState, 'age' | 'prison' | 'retirement'>;

// Match specialties before ranks and broad authority tracks. A naval surgeon is a medic.
const specialties: [RegExp, Station][] = [
  [/medic|bacta|doctor|surgeon|healer|physician|nurse|triage/i, 'medical'],
  [/courier|messenger|\brunner\b|dispatch rider/i, 'courier'],
  [/bounty|tracker/i, 'hunter'],
  [/intelligence|infiltrat|espionage|slicer|operative|spy\b|isb\b/i, 'agent'],
  [/engineer|mechanic|technician|shipwright|smith|armorer|constructor/i, 'engineer'],
  [/scientist|research|analyst|biologist|archaeolog|chemist|archivist/i, 'science'],
  [/smuggl|pirate|enforcer|crime lord|gunrunner|assassin/i, 'syndicate'],
  [/pilot|aviator|starfighter|squadron|flight lead|\bace\b/i, 'pilot'],
  [/naval|navy|fleet|admiral|ensign|ship captain|commodore/i, 'navy'],
  [/trooper|infantry|marine|rifle|commando|army|soldier|artillery|guardsman/i, 'infantry'],
  [/senat|politic|diploma|governor|minister|chancellor|ambassador|legislat|administrat/i, 'civic'],
  [/trader|merchant|broker|financ|banker|hauler|freight|cargo/i, 'merchant'],
];

export function stationFor(s: Life, job?: JobData): Station {
  if (s.prison) return 'prison';
  if (!job) return s.age < 18 ? 'young' : s.retirement ? 'retired' : 'free';
  for (const [pattern, key] of specialties) if (pattern.test(job.title)) return key;
  switch (classifyCareerAuthorityTrack(job).trackCategory) {
    case 'force': return 'force';
    case 'underworld': return 'syndicate';
    case 'political': return 'civic';
    case 'military': return 'infantry';
    default: return 'work';
  }
}

export function reading(key: Gauge, s: CharacterState) {
  const { health, morale, combat, intellect, charisma } = s.stats;
  return Math.round({
    Health: health, Morale: morale, Combat: combat, Intellect: intellect, Charisma: charisma,
    Force: s.forceLevel, Merit: s.promotionMerit, Heat: s.galactic_heat,
  }[key] ?? 0);
}

const hubLinks: Record<PrimaryTabId, string[]> = {
  self: [], path: ['role', 'jobs'], galaxy: ['atlas', 'factions'], assets: ['market', 'homes'],
  chronicle: ['log', 'butterfly'],
};

// Only offer directory links. Never run a paid action or bypass a gate from the header.
export function deckLinks<T extends { id: string; locked?: string; actionId?: string }>(
  destinations: T[], tab: PrimaryTabId, key: Station, factionId: string, limit = 3,
) {
  const routes = new Map(destinations.filter(d => !d.locked && !d.actionId).map(d => [d.id, d]));
  const [first, second, fallback] = stations[key].links;
  const order = new Set([
    first, hubLinks[tab][0] ?? second, colorsFor(factionId).route, second, fallback,
    ...hubLinks[tab], ...(key === 'navy' || key === 'infantry' ? ['ranks', 'gear', 'intel'] : []),
    'people', 'log', 'codex',
  ]);
  return [...order].flatMap(id => routes.get('jump-' + id) ?? []).slice(0, limit);
}

const rgb = (hex: string) => hex.slice(1).match(/../g)!.map(v => parseInt(v, 16)).join(', ');

export function deckTheme(base: JobThemeProfile, key: Station, factionId: string): JobThemeProfile {
  const { light, trim } = colorsFor(factionId);
  const accentRgb = rgb(light);
  return {
    ...base, flightDeck: true, label: stations[key].label, terminalHeader: stations[key].label,
    accentHex: light, accentRgb, secondaryHex: trim, secondaryRgb: rgb(trim),
    borderRgba: 'rgba(' + accentRgb + ',.25)', glowTop: 'rgba(' + accentRgb + ',.09)',
    glowBottom: 'rgba(' + rgb(trim) + ',.06)',
  };
}
