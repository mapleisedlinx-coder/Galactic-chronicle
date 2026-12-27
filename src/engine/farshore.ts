import { prependChronicle } from './chronicle/entries';
import { benefit } from './lastLight';
import { getDestinyBonuses } from './destinies';
import { earned, markObjective } from './legendStories';
import type { CharacterState as Life } from './types';
import { hash, seeded } from './livingWorld';
import { flightBlocked } from './afterlight';
import { makeUniqueChronicleId } from './chronicleIds';
import { cases, farshoreResourceLabel, incidents, teams } from './farshoreStories';
import modulesLore from '../data/galactic_modules_lore.json';

export const alloyPrice = 350;
export const resourceLabel = farshoreResourceLabel;
export type Base = 'Colony' | 'Station';
export interface Settlement {
  kind: Base;
  name: string;
  tier: number;
  residents: number;
  improvements: number;
}
export interface RecordSite {
  crew: number;
  choice: number;
  logs: number;
  base?: Settlement;
}
interface Expedition {
  site: number;
  crew: number;
  tiles: number[];
  logs: number;
}
export interface Sector {
  seed: number;
  sites: (RecordSite | null)[];
  mission?: Expedition;
  year: number;
  alloy: number;
  income: number;
  seasons: number;
  incident?: number;
  message: string;
}
export const lanes = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 4],
  [1, 4],
  [2, 5],
  [3, 5],
  [4, 5],
  [3, 6],
  [4, 6],
  [5, 6],
];
export const points = [
  [14, 51],
  [32, 18],
  [36, 80],
  [62, 21],
  [53, 52],
  [72, 79],
  [88, 41],
];
export const terrain: [string, string, string, string][] =
  modulesLore.farshore.terrain as unknown as [string, string, string, string][];
const stems: string[] = modulesLore.farshore.stems;
const ends: string[] = modulesLore.farshore.ends;
const order = (seed: number, n: number) => {
  const draw = seeded(seed);
  const pool = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(draw() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
};
export function sectorFor(s: Life): Sector {
  return (
    s.farshore ?? {
      seed: hash('fs-' + (s.world?.seed ?? s.id)),
      sites: Array(7).fill(null),
      year: s.currentYear,
      alloy: 0,
      income: 0,
      seasons: 0,
      message: '',
    }
  );
}
export function planet(f: Sector, i: number) {
  const draw = seeded(hash(f.seed + 'planet' + i));
  const biome = order(f.seed, 7)[i];
  const name = stems[order(f.seed + 88, stems.length)[i]] + ends[Math.floor(draw() * ends.length)];
  const story = cases[i === 0 || i === 6 ? i : order(f.seed + 35, 5)[i - 1] + 1];
  const [type, light, shade, detail] = terrain[biome];
  return {
    name,
    type,
    light,
    shade,
    detail,
    biome,
    story,
    moons: 1 + Math.floor(draw() * 4),
    richness: 1 + Math.floor(draw() * 4),
  };
}
export const surveyed = (f: Sector) => f.sites.filter(Boolean).length;
export const neighbors = (i: number) =>
  lanes.filter((pair) => pair.includes(i)).map(([a, b]) => (a === i ? b : a));
export function canReach(f: Sector, i: number) {
  if (i === 0 || f.sites[i]) return true;
  if (i === 6 && surveyed(f) < 6) return false;
  return neighbors(i).some((j) => f.sites[j]);
}
export const crewRank = (f: Sector, crew: number) => f.sites.filter((v) => v?.crew === crew).length;

// Each mask uses N,E,S,W bits. A seeded spanning tree guarantees all three
// starboard terminals can connect to the port-side power supply at once.
const edges = [
  [0, -1, 1, 4],
  [1, 0, 2, 8],
  [0, 1, 4, 1],
  [-1, 0, 8, 2],
];
export const rotate = (m: number) => ((m << 1) & 15) | (m >> 3);
export function circuit(f: Sector, i: number, scramble = false) {
  const draw = seeded(hash(f.seed + 'wreck' + i));
  const masks = Array<number>(9).fill(0);
  const stack = [3];
  masks[3] = 8;
  while (stack.length) {
    const pos = stack.at(-1)!;
    const x = pos % 3,
      y = Math.floor(pos / 3);
    const options = edges.filter(
      ([dx, dy]) => x + dx >= 0 && x + dx < 3 && y + dy >= 0 && y + dy < 3 && !masks[pos + dx + dy * 3],
    );
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [dx, dy, out, back] = options[Math.floor(draw() * options.length)];
    const next = pos + dx + dy * 3;
    masks[pos] |= out;
    masks[next] = back;
    stack.push(next);
  }
  for (const j of [2, 5, 8]) masks[j] |= 2;
  if (scramble) {
    for (let j = 0; j < 9; j++)
      for (let n = Math.floor(draw() * 4); n > 0; n--) masks[j] = rotate(masks[j]);
    // Turn non-junction terminals away from their ports.
    for (const j of [2, 5, 8]) while (masks[j] !== 15 && masks[j] & 2) masks[j] = rotate(masks[j]);
  }
  return masks;
}
export function powered(tiles: number[]) {
  const live = new Set<number>();
  if (tiles[3] & 8) live.add(3);
  for (const j of live) {
    for (const [dx, dy, out, back] of edges) {
      const k = j + dx + 3 * dy;
      if ((j % 3) + dx >= 0 && (j % 3) + dx < 3 && tiles[j] & out && tiles[k] & back) live.add(k);
    }
  }
  return live;
}
function connect(m: Expedition) {
  const live = powered(m.tiles);
  [2, 5, 8].forEach((j, k) => {
    if (live.has(j) && m.tiles[j] & 2) m.logs |= 1 << k;
  });
}
export const logCount = (n: number) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export function reward(f: Sector, m: Expedition, k: number, ship = false, acePerkCount = 0, s?: Life) {
  const perfect = m.logs === 7;
  const aceBonus = Math.min(3, Math.max(0, acePerkCount)) * 150;
  return {
    credits:
      1300 + (earned(s, 'map') ? 300 : 0) +
      (perfect ? 350 : 0) +
      (perfect && m.crew === 0 ? 450 : 0) +
      (k === 1 ? 600 : 0) +
      100 * crewRank(f, m.crew) +
      aceBonus,
    alloy:
      3 +
      Number(benefit(s, 1)) +
      getDestinyBonuses(s).farshoreAlloyBonus +
      Number(earned(s, 'forge')) +
      Number(ship) +
      Number(m.crew === 1) +
      Number(k === 2) +
      Number(perfect),
    morale: k === 0 ? 6 : 2,
    aceBonus,
  };
}
export function price(site: RecordSite, kind: Base) {
  return site.base
    ? { credits: site.base.tier * 1450, alloy: 2 + site.base.tier }
    : {
        credits: (kind === 'Colony' ? 900 : 1200) - (site.crew === 2 ? 400 : 0),
        alloy: kind === 'Colony' ? 2 : 3,
      };
}
export function forecast(f: Sector, i: number, base = f.sites[i]?.base) {
  if (!base || f.incident === i) return { credits: 0, alloy: 0, growth: 0 };
  const world = planet(f, i);
  const partners = neighbors(i).filter(
    (j) => f.sites[j]?.base && f.sites[j]?.base?.kind !== base.kind && f.incident !== j,
  ).length;
  const colony = base.kind === 'Colony';
  const site = f.sites[i];
  const growth = (colony ? 10 : 4) * base.tier + (site?.choice === 0 ? 5 : 0);
  const credits =
    (colony ? 220 + world.richness * 35 : 125 + world.moons * 20) * base.tier +
    partners * 95 +
    base.improvements * 60 +
    Math.min(220, base.residents) +
    (site?.choice === 1 ? 75 : 0) +
    (f.sites[6] ? 100 : 0);
  return {
    credits,
    alloy: colony ? Number(site?.choice === 2) : base.tier + Number(site?.choice === 2),
    growth,
  };
}
export function production(f: Sector) {
  let credits = 0,
    alloy = 0,
    residents = 0,
    bases = 0;
  f.sites.forEach((site, i) => {
    if (!site?.base) return;
    const yieldNow = forecast(f, i);
    credits += yieldNow.credits;
    alloy += yieldNow.alloy;
    residents += site.base.residents;
    bases++;
  });
  return { credits, alloy, residents, bases };
}
export const welcome = (s:Life) => earned(s, 'garden') ? 20 : 10;
export function alertFarshore(s: Life) {
  const f = s.farshore;
  if (!f || f.incident == null || !s.alive || s.prison || s.age < 16) return;
  return f.sites[f.incident]?.base?.name + ' needs a decision. Open Farshore.';
}
export const crisis = (f: Sector) =>
  incidents[Math.max(0, Math.floor(f.seasons / 3) - 1) % incidents.length];
export const names = ['Bridge', 'Cargo bay', 'Relay'];
export function lockFarshore(s: Life) {
  return s.age < 16
    ? 'Available from age 16.'
    : s.prison
      ? 'Unavailable during detention.'
      : flightBlocked(s)
        ? 'Resolve the pending decision first.'
        : '';
}
type Command =
  | { do: 'board'; site: number; crew: number }
  | { do: 'turn'; tile: number }
  | { do: 'assist' }
  | { do: 'resolve'; choice: number }
  | { do: 'build'; site: number; kind: Base; name: string }
  | { do: 'upgrade'; site: number }
  | { do: 'buyAlloy' }
  | { do: 'respond'; invest: boolean };
const valid = (i: number, size = 7) => Number.isInteger(i) && i >= 0 && i < size;
function entry(s: Life, title: string, body: string) {
  return prependChronicle({
      id: makeUniqueChronicleId('farshore', s.currentYear, s.chronicle, s.age),
      age: s.age,
      year: s.currentYear,
      title,
      body,
      type: 'life' as const,
    }, s.chronicle);
}
export function perform(s: Life, a: Command): Life {
  if (lockFarshore(s)) return s;
  const f = structuredClone(sectorFor(s)),
    m = f.mission;
  const unlimited = s.sandboxRules?.unlimitedActions;
  let credits = s.credits,
    morale = 0,
    cost = 0,
    title = '';
  switch (a.do) {
    case 'board': {
      if (m || !valid(a.site) || !valid(a.crew, 3) || !canReach(f, a.site) || f.sites[a.site]) return s;
      const world = planet(f, a.site);
      cost = 1;
      f.mission = { site: a.site, crew: a.crew, tiles: circuit(f, a.site, true), logs: 0 };
      connect(f.mission);
      title = 'Boarded ' + world.story.ship;
      f.message = teams[a.crew].name + ' docked above ' + world.name + '.';
      break;
    }
    case 'turn':
    case 'assist': {
      if (!m || m.logs === 7) return s;
      if (a.do === 'turn') {
        if (!valid(a.tile, 9)) return s;
        m.tiles[a.tile] = rotate(m.tiles[a.tile]);
      } else {
        const answer = circuit(f, m.site);
        const j = answer.findIndex((mask, i) => mask !== m.tiles[i]);
        if (j < 0) return s;
        m.tiles[j] = answer[j];
      }
      connect(m);
      break;
    }
    case 'resolve': {
      if (!m || !valid(a.choice, 3) || logCount(m.logs) < 2 || !(m.logs & (1 << a.choice))) return s;
      const world = planet(f, m.site),
        r = reward(
          f,
          m,
          a.choice,
          s.ownedStarshipIds.length > 0,
          (s.combatProgression?.equippedPerkIds ?? []).length,
          s,
        );
      f.sites[m.site] = { crew: m.crew, choice: a.choice, logs: m.logs };
      delete f.mission;
      credits += r.credits;
      morale = r.morale;
      f.alloy = Math.min(999, f.alloy + r.alloy);
      title = world.name + ' · ' + world.story.tracks[a.choice][1];
      f.message =
        world.story.tracks[a.choice][2] +
        (m.site === 6
          ? ' All seven worlds are linked. Every base earns 100 extra credits per year.'
          : '');
      break;
    }
    case 'build':
    case 'upgrade': {
      if (!valid(a.site)) return s;
      const site = f.sites[a.site];
      if (!site) return s;
      const b = site.base;
      if (
        a.do === 'build'
          ? !!b || !['Colony', 'Station'].includes(a.kind)
          : !b || b.tier >= 3 || f.incident === a.site
      )
        return s;
      const kind = a.do === 'build' ? a.kind : b!.kind;
      const bill = price(site, kind);
      if (credits < bill.credits || f.alloy < bill.alloy) return s;
      credits -= bill.credits;
      f.alloy -= bill.alloy;
      cost = 1;
      if (a.do === 'build') {
        const name =
          a.name.trim().slice(0, 24) ||
          planet(f, a.site).name + (kind === 'Colony' ? ' Haven' : ' Orbital');
        site.base = { name, kind, tier: 1, residents: kind === 'Colony' ? 40 : 12, improvements: 0 };
        title = 'Founded ' + name;
        f.message = kind + ' online. Its first annual report arrives next year.';
      } else {
        b!.tier++;
        b!.residents = Math.min(5000, b!.residents + 20);
        title = b!.name + ' · Tier ' + b!.tier;
        f.message = 'A new habitat wing opens for 20 residents.';
      }
      break;
    }
    case 'buyAlloy': {
      if (!surveyed(f) || f.alloy >= 999 || credits < alloyPrice) return s;
      credits -= alloyPrice;
      f.alloy++;
      f.message = `One unit of ${resourceLabel.toLowerCase()} delivered to the sector.`;
      break;
    }
    case 'respond': {
      if (f.incident == null) return s;
      const b = f.sites[f.incident]!.base!;
      if (a.invest) {
        if (f.alloy < 2 || b.improvements >= 5) return s;
        f.alloy -= 2;
        b.improvements++;
      } else b.residents = Math.min(5000, b.residents + welcome(s));
      title = b.name + ' · ' + crisis(f)[a.invest ? 2 : 3];
      f.message = a.invest
        ? 'The permanent upgrade adds 60 credits a year.'
        : welcome(s) + ' more people have joined the community.';
      delete f.incident;
      break;
    }
    default:
      return s;
  }
  if (cost && !unlimited && s.actionsRemaining < cost) return s;
  let out=s;
  if (a.do==='resolve' && m) {
    if (m.logs===7) out=markObjective(out,'map');
    if (m.crew===1) out=markObjective(out,'forge');
  }
  if (a.do==='build' || a.do==='upgrade') out=markObjective(out,'garden');
  return {
    ...out,
    credits,
    peakCredits: Math.max(s.peakCredits, credits),
    stats: morale ? { ...s.stats, morale: Math.min(100, s.stats.morale + morale) } : s.stats,
    actionsRemaining: s.actionsRemaining - (unlimited ? 0 : cost),
    farshore: f,
    chronicle: title ? entry(s, title, f.message) : s.chronicle,
  };
}

export function advanceFarshore(s: Life): Life {
  if (!s.farshore || s.farshore.year >= s.currentYear) return s;
  const f = structuredClone(s.farshore);
  f.year = s.currentYear;
  const totals = production(f);
  if (!totals.bases || s.prison || !s.alive) return { ...s, farshore: f };
  f.income += totals.credits;
  f.alloy = Math.min(999, f.alloy + totals.alloy);
  const occupied: number[] = [];
  f.sites.forEach((site, i) => {
    if (!site?.base) return;
    occupied.push(i);
    site.base.residents = Math.min(5000, site.base.residents + forecast(f, i).growth);
  });
  const credits = s.credits + totals.credits;
  const next = { ...s, credits, peakCredits: Math.max(s.peakCredits, credits), farshore: f };
  if (f.incident == null && s.age >= 16) {
    f.seasons++;
    if (f.seasons % 3 === 0) {
      f.incident = occupied[(f.seasons / 3 - 1) % occupied.length];
      const b = f.sites[f.incident]!.base!;
      next.chronicle = entry(
        next,
        b.name + ' · ' + crisis(f)[0],
        'Production paused here. Open Farshore to help the community.',
      );
    }
  }
  return next;
}

const bounded = (n: number, limit = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) ? Math.max(0, Math.min(n, limit)) : 0;
export function restoreSector(raw?: Sector): Sector | undefined {
  if (
    !raw ||
    !Number.isInteger(raw.seed) ||
    !Array.isArray(raw.sites) ||
    raw.sites.length !== 7 ||
    !Number.isSafeInteger(raw.year)
  )
    return;
  const f: Sector = {
    seed: raw.seed >>> 0,
    year: raw.year,
    alloy: bounded(raw.alloy, 999),
    income: bounded(raw.income),
    seasons: bounded(raw.seasons),
    message: typeof raw.message === 'string' ? raw.message.slice(0, 500) : '',
    sites: Array(7).fill(null),
  };
  raw.sites.forEach((v, i) => {
    if (
      !v ||
      !valid(v.crew, 3) ||
      !valid(v.choice, 3) ||
      !valid(v.logs, 8) ||
      logCount(v.logs) < 2 ||
      !(v.logs & (1 << v.choice))
    )
      return;
    const site: RecordSite = { crew: v.crew, choice: v.choice, logs: v.logs };
    const b = v.base;
    if (
      b &&
      (b.kind === 'Colony' || b.kind === 'Station') &&
      typeof b.name === 'string' &&
      b.name.trim()
    ) {
      site.base = {
        name: b.name.trim().slice(0, 24),
        kind: b.kind,
        tier: Math.max(1, bounded(b.tier, 3)),
        residents: bounded(b.residents, 5000),
        improvements: bounded(b.improvements, 5),
      };
    }
    f.sites[i] = site;
  });
  if (raw.incident != null && valid(raw.incident) && f.sites[raw.incident]?.base)
    f.incident = raw.incident;
  const m = raw.mission;
  if (m && valid(m.site) && valid(m.crew, 3) && !f.sites[m.site] && canReach(f, m.site)) {
    const intact =
      Array.isArray(m.tiles) &&
      m.tiles.length === 9 &&
      circuit(f, m.site).every((mask, i) => {
        for (let j = 0; j < 4; j++, mask = rotate(mask)) if (mask === m.tiles[i]) return true;
        return false;
      });
    f.mission = {
      crew: m.crew,
      site: m.site,
      tiles: intact ? [...m.tiles] : circuit(f, m.site, true),
      logs: intact && valid(m.logs, 8) ? m.logs : 0,
    };
    connect(f.mission);
  }
  return f;
}
export function inheritSector(parent: Life, child: Life) {
  const f = restoreSector(parent.farshore);
  if (f) f.year = child.currentYear;
  return f;
}
