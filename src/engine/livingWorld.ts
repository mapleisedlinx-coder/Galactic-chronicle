import {siteExposure} from './economicExposure';
import {replayRun,replayHash} from './replay/model';
import { difficultyPolicy } from './difficulty';
import { prependChronicle } from './chronicle/entries';
import { position, type Pulse } from './pulseModel';
import { statement, closeBooks, office, type Board } from './companies';
import { planetEconomy, localEconomy } from './regions';
import type {
  CharacterState as Player,
  GameCatalog,
  SandboxRulesConfig,
  CreateCharacterOptions,
  FactionData,
  RelationshipRecord,
} from './types';
import { makeUniqueChronicleId } from './chronicleIds';

import type { Survey } from './survey';

export const careers = [
  ['Athlete', 'Enter the district trials', 'Run a youth clinic', 'Gravball captain', 'League champion'],
  [
    'Filmmaker',
    'Shoot a street documentary',
    'Pitch a studio feature',
    'Director',
    'Festival laureate',
  ],
  ['Musician', 'Play a cantina set', 'Record a live album', 'Touring artist', 'Arena headliner'],
  ['Journalist', 'Verify a tip', 'Break a council scandal', 'Correspondent', 'Editor in chief'],
  ['Explorer', 'Chart a moon', 'Publish a star atlas', 'Pathfinder', 'Expedition chief'],
  ['Chef', 'Cook at the night market', 'Host a tasting menu', 'Head chef', 'Celebrity chef'],
] as const;
export { industries } from './companies';
export const stages = ['Land parcel', 'Outpost', 'Settlement', 'Spaceport', 'City'];
export const climates = [
  { name: 'Open trade', price: 1, demand: 1, pay: 1 },
  { name: 'Fuel shortage', price: 1.38, demand: 0.76, pay: 0.94 },
  { name: 'Trade embargo', price: 1.55, demand: 0.58, pay: 0.88 },
  { name: 'Mineral discovery', price: 0.7, demand: 1.3, pay: 1.09 },
  { name: 'Reconstruction boom', price: 1.19, demand: 1.45, pay: 1.16 },
  { name: 'Shipping recession', price: 0.82, demand: 0.67, pay: 0.9 },
];
export const goals = [
  'Make a lifelong friend',
  'Open a company',
  'Build a city',
  'Finish an expedition',
  'Lead a coalition',
  'Master a vocation',
  'Win a racing title',
  'Solve the beacon mystery',
  'Save 25,000 credits',
  'Reconcile with a rival',
];
export const traitNames = ['Compassionate', 'Ambitious', 'Curious'] as const;
export const emblems = ['✦', '◈', '✺', '⬡'];
export const ideologies = ['Solidarity', 'Commerce', 'Discovery'];
export const governments = ['Assembly', 'Dynasty', 'Guild'];
export type Desk = 'People' | 'Work' | 'Council' | 'Frontier' | 'League' | 'Legacy';
export interface Company {
  board?: Board;
  kind: number;
  staff: number;
  product: number;
  sites: number;
  crisis: boolean;
  lastProfit: number;
}
export interface Person {
  savings?: number;
  favorYear?: number;
  port?: string;
  id: string;
  name: string;
  bond: number;
  career: string;
  rank: number;
  secret: boolean;
  partner?: string;
  ambition: string;
  grudge: number;
  house?: string;
  age: number;
  alive: boolean;
}
export interface World {
  pulse?: Pulse;
  seed: number;
  started: number;
  climate: number;
  home: string;
  news: { year: number; text: string }[];
  people: Person[];
  traits: number[];
  role: number;
  rank: number;
  practice: number;
  firms: Company[];
  land: Record<string, number>;
  votes: number;
  coalition: string[];
  scandal: number;
  office: boolean;
  faction?: {
    name: string;
    emblem: number;
    ideology: number;
    government: number;
    leader: string;
    worlds: string[];
  };
  collapsed: string[];
  succession?: string;
  split: boolean;
  contactYear?: number;
  survey?: Survey;
  finds: string[];
  species: string[];
  trips: number;
  clues: string[];
  solved: boolean;
  league: { round: number; points: number[]; titles: number; sponsor: number; last?: string };
  wishes: number[];
  completed: number[];
  badges: string[];
  rare?: string;
  photos: { age: number; label: string; name: string; species: string; faction: string }[];
  ancestors: { name: string; age: number; peak: number; points: number }[];
  actions: Record<string, number>;
  challenge?: number;
  finalScore?: number;
  lastDelta?: { credits: number; health: number; morale: number; year: number };
}
export function hash(text: string) {
  let n = 2166136261;
  for (const ch of text) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return n >>> 0;
}
export function seeded(seed: number) {
  let n = seed >>> 0;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}
export function challengeOptions(code: string, c: GameCatalog): CreateCharacterOptions | null {
  const m = /^GC4-(\d{1,6})(?:-(\d{1,9}))?$/.exec(code.trim().toUpperCase());
  if (!m) return null;
  const seed = Number(m[1]),
    era = c.eras[seed % c.eras.length];
  const species = era.speciesPool.find((s) => s.id === 'human') ?? era.speciesPool[0];
  return {
    name: 'Sol Vale',
    gender: 'non-binary',
    eraId: era.id,
    speciesId: species.id,
    homeworld: species.homeworlds[0],
    startingAge: 18,
    startingYear: era.startYear,
    factionId: era.defaultFactionId,
    forceSensitive: seed % 2 === 0,
    sandboxRules: { challenge: seed, startingCreditsOverride: 12000 },
  };
}
export function challengeCode(w: World) {
  return w.challenge == null
    ? ''
    : `GC4-${w.challenge}${w.finalScore == null ? '' : '-' + w.finalScore}`;
}
export function score(s: Player, w: World) {
  return Math.min(
    999999999,
    Math.max(
      0,
      Math.floor(s.credits / 100) +
        w.trips * 150 +
        w.league.titles * 500 +
        w.completed.length * 250 +
        w.votes * 3 +
        w.practice * 30 +
        (s.highestRankTier ?? 1) * 100,
    ),
  );
}
function photo(s: Player, label: string, rel?: RelationshipRecord) {
  return {
    name: rel?.name ?? s.name,
    age: rel?.age ?? s.age,
    label,
    species: rel?.speciesId ?? s.speciesId,
    faction: s.factionId,
  };
}
export function addNews(w: World, year: number, text: string) {
  w.news = [{ year, text }, ...w.news].slice(0, 24);
}
export function newWorld(s: Player): World {
  const challenge = s.sandboxRules?.challenge;
  const replay=replayRun(s);
  const seed = challenge ?? (replay?replayHash("replay-world/"+replay.templateId+"/"+replay.seed):hash(s.id));
  const names = [
    'Mira Fen',
    'Oren Voss',
    'Tali Venn',
    'Pax Leto',
    'Vela Tor',
    'Suri Kesh',
    'Ren Oris',
    'Ari Quill',
  ];
  const people = Array.from({ length: 3 }, (_, i): Person => ({
    id: 'circle_' + seed + '_' + i,
    name: names[(seed + i) % names.length],
    bond: i === 0 ? 30 : 54,
    career: ['Politics', 'Trade', 'Science'][i],
    rank: 0,
    secret: true,
    ambition: ['Lead the council', 'Control the ports', 'Chart the frontier'][i],
    grudge: i === 0 ? 25 : 0,
    age: s.age,
    alive: true,
  }));
  const wishes = goals
    .map((_, i) => i)
    .sort((a, b) => hash(seed + 'goal' + a) - hash(seed + 'goal' + b))
    .slice(0, 4);
  return {
    seed,
    challenge,
    started: s.currentYear,
    climate: 0,
    home: s.currentPlanetId,
    news: [
      {
        year: s.currentYear,
        text: `${people[0].name} wants a seat on the council. Will you help or compete?`,
      },
    ],
    people,
    traits: [0, 0, 0],
    role: -1,
    rank: 0,
    practice: 0,
    firms: [],
    land: {},
    votes: 15,
    coalition: [],
    scandal: 0,
    office: false,
    collapsed: [],
    split: false,
    finds: [],
    species: [],
    trips: 0,
    clues: [],
    solved: false,
    league: { round: 0, points: [0, 0, 0, 0], titles: 0, sponsor: 0 },
    wishes,
    completed: [],
    badges: [],
    photos: [photo(s, 'First portrait')],
    ancestors: [],
    actions: {},
  };
}
export const forkWorld = (s: Player): World => (s.world ? structuredClone(s.world) : newWorld(s));
export const bound = (n: number) => Math.max(0, Math.min(100, n));
export const market = (s: Player) => climates[s.world?.climate ?? 0] ?? climates[0];
export function livingCostFactor(s: Player) {
  return difficultyPolicy(s).livingCost * (1 + (market(s).price - 1) * 0.35);
}
export function worldPay(s: Player) {
  return market(s).pay * difficultyPolicy(s).wage;
}
export function activateWorld(s: Player, rules: SandboxRulesConfig = s.sandboxRules ?? {}): Player {
  const limit = rules.lifespan;
  const job = rules.profession ?? -1;
  const world = newWorld(s);
  if (s.age >= 17 && job >= 0 && job < careers.length) {
    world.role = job;
    world.rank = Math.max(0, Math.min(2, rules.vocationRank ?? 0));
    world.practice = world.rank * 3;
  }
  return {
    ...s,
    world,
    ...(limit && limit > s.age
      ? { lifespanMin: Math.max(s.age + 1, limit - 5), lifespanMax: limit }
      : {}),
    ...(rules.forcePotential && s.forceSensitive && s.statProfile
      ? {
          statProfile: {
            ...s.statProfile,
            caps: { ...s.statProfile.caps, forceLevel: rules.forcePotential },
          },
        }
      : {}),
  };
}
export function worldCatalog(c: GameCatalog, f: World['faction']): GameCatalog {
  if (!f) return c;
  const base = c.factions.find((item) => item.id === 'independent_civilian') ?? c.factions[0];
  const custom: FactionData = {
    ...base,
    id: 'player_union',
    name: f.name,
    shortName: f.name,
    accentColor: '#63cabe',
    headquarters: f.worlds[0] ?? 'Exile',
    description: `${governments[f.government]} · ${ideologies[f.ideology]} · ${f.leader}`,
    eras: c.eras.map((e) => e.id),
  };
  return { ...c, factions: [...c.factions.filter((a) => a.id !== custom.id), custom] };
}
export function territorialGovernments(s: Player, c: GameCatalog, w: World) {
  const era = c.eras.find((e) => e.id === s.eraId);
  const territories = new Set(
    c.planets.map(
      (p) => s.galacticState?.planetControlOverrides[p.id] ?? p.controlling_faction_by_era[s.eraId],
    ),
  );
  return (era?.activeFactions ?? []).filter(
    (id) => id !== 'independent_civilian' && territories.has(id) && !w.collapsed.includes(id),
  );
}
export function changeControl(s: Player, planet: string, id: string) {
  const g = s.galacticState;
  if (!g) return;
  s.galacticState = {
    ...g,
    planetControlOverrides: { ...g.planetControlOverrides, [planet]: id },
    factionPowerBalance: { ...g.factionPowerBalance, [id]: (g.factionPowerBalance[id] ?? 0) + 4 },
  };
}
export function finishWorld(s: Player, w: World, text: string) {
  const milestones = [
    w.people.some((p) => p.bond >= 85),
    w.firms.length > 0,
    Object.values(w.land).includes(5),
    w.trips > 0,
    w.office,
    w.rank >= 2,
    w.league.titles > 0,
    w.solved,
    s.credits >= 25000,
    w.people[0].grudge === 0 && w.people[0].bond >= 65,
  ];
  milestones.forEach((met, i) => {
    if (met && w.wishes.includes(i) && !w.completed.includes(i)) {
      w.completed.push(i);
      s.credits += 500;
      addNews(w, s.currentYear, `Wish fulfilled · ${goals[i]} (+500 cr)`);
    }
  });
  const awards: [boolean, string][] = [
    [w.solved, 'Signal keeper'],
    [w.league.titles > 0, 'Golden wheel'],
    [w.species.length >= 2, 'First contact'],
    [w.completed.length === 4, 'Four stars'],
    [w.people.every((p) => p.bond >= 80), 'Peace weaver'],
  ];
  for (const [met, badge] of awards)
    if (met && !w.badges.includes(badge)) {
      w.badges.push(badge);
      addNews(w, s.currentYear, `New portrait title · ${badge}`);
    }
  if (text) {
    addNews(w, s.currentYear, text);
    s.chronicle = prependChronicle({
        id: makeUniqueChronicleId('world', s.currentYear, s.chronicle, s.age),
        year: s.currentYear,
        age: s.age,
        type: 'life' as const,
        title: 'Living Galaxy',
        body: text,
      }, s.chronicle);
  }
  return { ...s, world: w, peakCredits: Math.max(s.peakCredits, s.credits) };
}

export function profit(f: Company, w: World, regionalDemand = 0, s?: Player,c?:GameCatalog) {
  return statement(f, w, climates[w.climate].demand, regionalDemand, s,c).net;
}
export function worldIncome(s: Player, w: World, regionalDemand = 0,c?:GameCatalog) {
  if (s.prison || s.age < 17) return 0;
  return (
    (w.role < 0 ? 0 : Math.round((1200 + 1550 * w.rank) * worldPay(s))) +
    w.firms.reduce((a, f) => a + profit(f, w, regionalDemand, s,c), 0) +
    Object.values(w.land).reduce((a, v) => a + Math.round(v * v * 85 * market(s).demand), 0) +
    (w.office ? 1500 : 0)
  );
}
/** Optional provenance for the business component of the mixed World Income
 * line. Weight describes the modeled firm-site count, not a cash allocation
 * across employment, land, public work or signed firm profits. */
export function worldIncomeSites(s:Player) {
  if(!s.world||s.prison||s.age<17||s.sandboxRules?.challenge!=null)return [];
  return s.world.firms.filter(f=>!f.crisis&&(f.board?.losses??0)<2)
    .flatMap(f=>f.board?[f.board.hq,...f.board.branches]:[]);
}
export function worldIncomeExposures(s:Player,c:GameCatalog) {
  const sites=worldIncomeSites(s);
  const counts=new Map<string,number>();
  for(const p of sites)counts.set(p.id,(counts.get(p.id)??0)+1);
  return [...counts].flatMap(([id,count])=>siteExposure(s,c,id,'business',planetEconomy(s,c,id).business,count/Math.max(1,sites.length)));
}
export function evolveWorld(prev: Player, next: Player, c: GameCatalog): Player {
  if (!prev.world) return next;
  const w = forkWorld(prev);
  const s = { ...next };
  const year = s.currentYear;
  const roll = seeded(hash(`${w.seed}/${year}`));
  const headline = (text: string) => addNews(w, year, text);
  if (s.alive) {
    const regionalDemand = localEconomy(prev, c).business;
    const income = worldIncome(prev, w, regionalDemand,c);
    if (income) {
      s.credits += income;
      headline(`Businesses, land and public work paid ${income.toLocaleString()} cr net.`);
    }
    const volatility = s.sandboxRules?.instability ?? 1;
    for (const f of w.firms) {
      const suspended = prev.prison || prev.age < 17;
      if (suspended) {
        f.lastProfit = 0;
        continue;
      }
      const books = statement(f, w, climates[w.climate].demand, regionalDemand, prev,c);
      f.lastProfit = books.net;
      const b = f.board ??= office(prev, c, f);
      const risk = seeded(hash(`${w.seed}/board/${year}/${f.kind}`))();
      closeBooks(f, b, year, volatility > 0 ? risk / volatility : 1, headline, books.yard);
      const strikeRisk = (b.chief === 0 ? 0.04 : 0.12) * (b.yard?.buildings.includes('homes') ? 0.5 : 1);
      if (!f.crisis && !b.offer && !b.cooperative && b.losses < 2 && roll() < strikeRisk * volatility) {
        f.crisis = true;
        headline(`Strike at ${b.name}. Staff want new terms.`);
      }
    }
    const crisis = roll() < 0.12 * volatility;
    w.climate = volatility === 0 ? 0 : crisis ? 2 : Math.floor(roll() * climates.length);
    const local = c.planets.find((p) => p.id === s.currentPlanetId)?.name ?? s.homeworld;
    const bulletins = [
      'New routes open',
      'Fuel depots run dry',
      'Ports close to imports',
      'Ore seams found',
      'Builders start hiring',
      'Two carriers merge as freight volumes fall',
    ];
    headline(`${local} · ${bulletins[w.climate]}. ${climates[w.climate].name} affects pay and prices.`);
    if (w.climate === 5 && w.role >= 0 && w.rank === 0 && roll() < 0.25) {
      headline(`Your ${careers[w.role][0]} contract was cut in the recession.`);
      w.role = -1;
      w.practice = 0;
    }
    const g = s.galacticState;
    if (g && s.sandboxRules?.history !== 'fixed') {
      const free = s.sandboxRules?.history === 'free';
      const candidates = territorialGovernments(s, c, w);
      if (
        (free || g.timelineMode === 'divergent') &&
        crisis &&
        candidates.length > 1 &&
        c.planets.length
      ) {
        const loser = candidates
          .filter((id) => id !== s.factionId)
          .sort((a, b) => (g.factionPowerBalance[a] ?? 0) - (g.factionPowerBalance[b] ?? 0))[0];
        const winner =
          w.faction?.worlds.length && w.office
            ? 'player_union'
            : candidates.find((id) => id !== loser)!;
        if (loser) {
          w.collapsed.push(loser);
          for (const p of c.planets)
            if ((g.planetControlOverrides[p.id] ?? p.controlling_faction_by_era[s.eraId]) === loser) {
              changeControl(s, p.id, winner);
              if (winner === 'player_union' && w.faction && !w.faction.worlds.includes(p.id))
                w.faction.worlds.push(p.id);
            }
          const latest = s.galacticState!;
          s.galacticState = {
            ...latest,
            factionPowerBalance: { ...latest.factionPowerBalance, [loser]: 0 },
          };
          headline(
            `${c.factions.find((f) => f.id === loser)?.name ?? loser} dissolved. Its worlds joined ${c.factions.find((f) => f.id === winner)?.name ?? winner}.`,
          );
        }
      }
    }
    w.people.forEach((p, i) => {
      const rel = s.relationships.find((r) => r.id === p.id);
      if (rel) {
        p.bond = bound(rel.affinity);
        if (rel.alive === false) p.alive = false;
      }
      if (!p.alive) return;
      p.age++;
      if (p.age > 75 && roll() < 0.12) {
        p.alive = false;
        headline(`${p.name} has died. Their family inherits their reputation.`);
        return;
      }
      if (
        p.rank < 5 &&
        (p.age === 6 || p.age === 13 || p.age === 18 || (p.age >= 19 && roll() < 0.24))
      ) {
        p.rank = Math.min(5, p.rank + 1);
        const title = position(p);
        headline(`${p.name} became ${title} in ${p.career}.`);
        if (i === 0 && p.grudge >= 40 && s.currentJobId) {
          s.promotionMerit = bound((s.promotionMerit ?? 0) - 15);
          if (s.pendingPromotionOffer) {
            s.pendingPromotionOffer = null;
            headline(`${p.name} took your promotion. Your offer was withdrawn.`);
          } else headline(`${p.name} took credit for your work. You lost up to 15 merit.`);
        }
      }
      if (!p.partner && p.age >= 19 && roll() < 0.13) {
        const former = s.relationships.find(
          (r) =>
            !r.married &&
            !r.isChild &&
            r.alive !== false &&
            /ex[ -]|former/i.test(r.role) &&
            (!r.age || r.age >= 18),
        );
        p.partner = (i === 0 && former?.name) || ['Nia Bell', 'Zev Vale', 'Piri Sol'][i];
        headline(`${p.name} married ${p.partner}.`);
      }
      if (p.rank >= 4 && p.grudge >= 40 && !p.house) {
        p.house = `House ${p.name.split(' ').at(-1)}`;
        headline(`${p.house} will oppose your family at the polls.`);
      }
    });
    s.relationships = s.relationships.map((r) => {
      const person = w.people.find((p) => p.id === r.id);
      return person ? { ...r, age: person.age, alive: person.alive, occupation: position(person) } : r;
    });
    w.coalition = w.coalition.filter((id) => w.people.some((p) => p.alive && p.id === id));
    if (s.age >= 17 && w.office && w.votes < 35) {
      w.office = false;
      headline('A no-confidence motion removed you from office.');
    }
    if (w.office) w.votes = bound(w.votes - (w.climate === 2 ? 12 : 3));
    if (w.faction?.government === 0 && w.votes < 25)
      w.faction.leader = w.people.find((p) => p.alive)?.name ?? s.name;
    const child = s.relationships.find(
      (r) => r.isChild && r.alive !== false && (r.age ?? 0) >= 14 && r.id !== w.succession,
    );
    if (child && w.succession && !w.split && roll() < 0.25) {
      w.split = true;
      headline(`${child.name} rejects your will and forms a rival house.`);
      s.relationships = s.relationships.map((r) =>
        r.id === child.id ? { ...r, affinity: bound(r.affinity - 25) } : r,
      );
    }
    if ([1, 6, 13, 17, 18, 25, 40, 60].includes(s.age) || s.age % 25 === 0) {
      w.photos = [...w.photos, photo(s, s.age === 17 ? 'Coming of age' : 'Birthday')].slice(-24);
    }
    if (!w.rare && !w.finds.includes('Violet starlight') && roll() < 0.005) {
      w.rare = 'A violet sun has appeared in the daytime sky.';
      headline(w.rare);
    }
  }
  const result = finishWorld(s, w, '');
  if (w.challenge != null && w.finalScore == null && (year - w.started >= 10 || !s.alive)) {
    w.finalScore = score(result, w);
    headline(`Challenge complete · ${w.finalScore} points`);
  }
  w.lastDelta = {
    year,
    credits: s.credits - prev.credits,
    health: s.stats.health - prev.stats.health,
    morale: s.stats.morale - prev.stats.morale,
  };
  return result;
}

export function inheritWorld(parent: Player, child: Player, chosenId?: string): Player {
  const old = parent.world;
  if (!old) return child;
  if (child.sandboxRules?.challenge != null) {
    child = { ...child, sandboxRules: { ...child.sandboxRules, challenge: undefined } };
  }
  const w = newWorld(child);
  if (old.pulse) {
    const { ports, pacts, story, reports, era } = structuredClone(old.pulse);
    w.pulse = { year: child.currentYear, era, ports, pacts, story, reports, profiles: {}, outbox: [] };
  }
  w.ancestors = [
    { name: parent.name, age: parent.age, peak: parent.peakCredits, points: score(parent, old) },
    ...old.ancestors,
  ].slice(0, 12);
  w.photos = [...old.photos.slice(-18), ...w.photos];
  w.finds = [...old.finds];
  w.species = [...old.species];
  w.firms = structuredClone(old.firms);
  for (const firm of w.firms) {
    if (firm.board) firm.board.generation++;
  }
  w.land = { ...old.land };
  w.collapsed = [...old.collapsed];
  w.faction = old.faction
    ? {
        ...old.faction,
        worlds: [...old.faction.worlds],
        leader: old.faction.government === 1 ? child.name : old.faction.leader,
      }
    : undefined;
  const rival = old.people[0];
  if (rival.house || rival.grudge >= 45)
    w.people[0] = {
      ...w.people[0],
      house: rival.house,
      grudge: rival.grudge,
      name: `${w.people[0].name.split(' ')[0]} ${rival.name.split(' ').at(-1)}`,
    };
  const contested = old.split || Boolean(chosenId && old.succession && chosenId !== old.succession);
  if (contested) {
    w.people[0].grudge = 85;
    const newest = w.firms.at(-1);
    if (newest) {
      if (newest.board?.trust) {
        addNews(w, child.currentYear, `The family trust protected ${newest.board.name} from a rival claim.`);
      } else {
        w.firms.pop();
        addNews(w, child.currentYear, 'A rival branch claimed the newest business in a contested inheritance.');
      }
    }
  }
  const s = { ...child, world: w };
  if (s.galacticState && parent.galacticState) {
    s.galacticState = {
      ...s.galacticState,
      planetControlOverrides: {
        ...s.galacticState.planetControlOverrides,
        ...parent.galacticState.planetControlOverrides,
      },
    };
  }
  for (const id of w.faction?.worlds ?? []) changeControl(s, id, 'player_union');
  return s;
}

export function recordLeague(s: Player, won: boolean, podium: boolean) {
  if (!s.world) return s;
  const w = forkWorld(s),
    l = w.league;
  const points = won ? 10 : podium ? 6 : 2;
  const roll = seeded(hash(`${w.seed}:race:${s.currentYear}`));
  l.points[0] += points;
  for (let i = 1; i < 4; i++) l.points[i] += Math.floor(roll() * 8) + 2;
  l.round++;
  const purse = l.sponsor === 1 ? 500 : l.sponsor === 2 && won ? 2000 : 0;
  const champion = l.round === 4 && l.points[0] > Math.max(...l.points.slice(1));
  l.last = `Round ${l.round} · +${points} pts · ${purse} cr sponsor pay`;
  if (l.round === 4) {
    if (champion) l.titles++;
    l.last += ` · ${champion ? 'Champion! +8,000 cr' : 'Season complete'} (${l.points.join(' / ')})`;
    l.points = [0, 0, 0, 0];
    l.round = 0;
    l.sponsor = 0;
  }
  return finishWorld({ ...s, credits: s.credits + purse + (champion ? 8000 : 0) }, w, l.last);
}

/** Applies at the commit boundary, never inside a loop that consumes remaining AP. */
export function applySandboxRules(state: Player) {
  const rules = state.sandboxRules;
  if (!rules) return state;
  let next = state;
  if (!state.alive && rules.extraLives && !rules.ironman) {
    next = {
      ...state,
      alive: true,
      causeOfDeath: null,
      credits: state.credits > 0 ? Math.floor(state.credits * 0.8) : state.credits,
      stats: { ...state.stats, health: 60 },
      lifespanMax: Math.max(state.age + 10, state.lifespanMax),
      lifespanMin: Math.max(state.age + 6, state.lifespanMin),
    };
    next.chronicle = prependChronicle({
        id: makeUniqueChronicleId('rescue', state.currentYear, state.chronicle, state.age),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: 'Second chance',
        body: 'Recovered at a clinic. Medical care cost 20% of available credits.',
      }, state.chronicle);
  }
  if (!next.alive && next.world?.challenge != null && next.world.finalScore == null) {
    next = { ...next, world: { ...next.world, finalScore: score(next, next.world) } };
  }
  return rules.unlimitedActions && next.alive && next.actionsRemaining !== next.maxActionsPerYear
    ? { ...next, actionsRemaining: next.maxActionsPerYear }
    : next;
}
