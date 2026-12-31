import type { CharacterState as Life, HoloNetNewsItem } from './types';
import type { Person } from './livingWorld';

export const ladders = {
  Politics: ['Page', 'Council aide', 'Clerk', 'Delegate', 'Governor', 'Senator'],
  Navy: ['Recruit', 'Ensign', 'Lieutenant', 'Commander', 'Captain', 'Admiral'],
  Trade: ['Loader', 'Purser', 'Broker', 'Factor', 'Port director', 'Guildmaster'],
  Science: [
    'Assistant',
    'Surveyor',
    'Cartographer',
    'Research lead',
    'Chief scientist',
    'Expedition director',
  ],
  Underworld: ['Lookout', 'Runner', 'Smuggler', 'Fence', 'Lieutenant', 'Crime boss'],
};
export type Path = keyof typeof ladders;

export function position(p: Pick<Person, 'age' | 'career' | 'rank'>) {
  if (p.age < 18) return p.age < 6 ? 'Child' : p.age < 12 ? 'Class delegate' : 'Academy student';
  return ladders[p.career as Path]?.[p.rank] ?? p.career;
}
export const shifts = {
  Boom: {
    cost: 4,
    pay: 12,
    cargo: -13,
    business: 15,
    text: 'Shipyards are hiring. New cargo holds are bringing prices down.',
  },
  Famine: {
    cost: 15,
    pay: -5,
    cargo: 20,
    business: -10,
    text: 'Ration queues circle the port. Food ships are selling out before they land.',
  },
  Occupation: {
    cost: 9,
    pay: -6,
    cargo: 14,
    business: -12,
    text: 'Checkpoints split the market. A resistance network is organizing.',
  },
  Revolution: {
    cost: 6,
    pay: 3,
    cargo: 10,
    business: -6,
    text: 'Striking port crews have taken the customs house and reopened the hiring hall.',
  },
  Blockade: {
    cost: 10,
    pay: -4,
    cargo: 18,
    business: -12,
    text: 'Warships are stopping freighters. Intervene under Galaxy → Wars.',
  },
  Treaty: {
    cost: -6,
    pay: 4,
    cargo: -10,
    business: 8,
    text: 'Dockworkers unload the first tariff-free shipments under a new agreement.',
  },
  Recovery: {
    cost: -5,
    pay: 6,
    cargo: -5,
    business: 6,
    text: 'Relief shipments have reached the port. Local crews have work again.',
  },
};
export type Shift = keyof typeof shifts;
export type Port = { id: string; kind: Shift; until: number; source?: string; startedYear?:number };
export type Pact = {
  a: string;
  b: string;
  stance: 'Talks' | 'Alliance' | 'War' | 'Truce';
  since: number;
  until: number;
  port: string;
  broken?: boolean;
};
export type Passage = {
  choice: 'seat' | 'forge' | 'sell';
  author: string;
  start: number;
  chapter: number;
  grant?: boolean;
  testified?: boolean;
  used?: boolean;
};
export type Profile = { career: Path; rank: number; savings: number };
export type RegionalInterventionReceipt={owner:string;route:string;year:number;planet:string;causeId:string;action:'relief'|'treaty';amount:number;ap:number};
export type Pulse = {
  year: number;
  era: string;
  ports: Port[];
  pacts: Pact[];
  story?: Passage;
  profiles: Record<string, Profile>;
  outbox: HoloNetNewsItem[];
  reports: HoloNetNewsItem[];
  helped?: number;
  relief?: number;
  mediation?: number;
  interventionReceipts?:RegionalInterventionReceipt[];
};
export function storedPulse(p?: Pulse): Pulse | undefined {
  const str = (s: unknown) => typeof s === 'string';
  const int = Number.isSafeInteger;
  const story = p?.story;
  if (!p || !int(p.year) || !str(p.era) || ![p.outbox, p.reports, p.ports, p.pacts].every(Array.isArray))
    return;
  const ok = (n: HoloNetNewsItem) =>
    n &&
    int(n.year) &&
    [n.id, n.eraId, n.planetId, n.planetName, n.headline, n.summary, n.category, n.bureau].every(str);
  const profile = (v: Profile) =>
    v && Object.hasOwn(ladders, v.career) && int(v.rank) && v.rank >= 0 && v.rank <= 5 && int(v.savings);
  return {
    ...p,
    profiles: Object.fromEntries(
      Object.entries(p.profiles ?? {})
        .filter(([k, v]) => k.startsWith('rel:') && profile(v))
        .slice(0, 80),
    ),
    interventionReceipts:Array.isArray(p.interventionReceipts)?p.interventionReceipts.slice(0,24).filter(r=>r&&[r.owner,r.route,r.planet,r.causeId].every(v=>str(v)&&v.length<=800)&&int(r.year)&&r.year<=p.year&&['relief','treaty'].includes(r.action)&&r.amount===(r.action==='relief'?-320:-200)&&int(r.ap)&&r.ap>=0&&r.ap<=1).map(r=>({owner:r.owner,route:r.route,year:r.year,planet:r.planet,causeId:r.causeId,action:r.action,amount:r.amount,ap:r.ap})):undefined,
    outbox: p.outbox.filter(ok).slice(0, 6),
    reports: p.reports.filter(ok).slice(0, 24),
    ports: p.ports
      .filter((v) => v && str(v.id) && int(v.until) && Object.hasOwn(shifts, v.kind)&& (v.startedYear===undefined||int(v.startedYear)&&v.startedYear<v.until))
      .slice(0, 16),
    pacts: p.pacts
      .filter(
        (v) =>
          v &&
          [v.a, v.b, v.port].every(str) &&
          int(v.since) &&
          int(v.until) &&
          ['Talks', 'Alliance', 'War', 'Truce'].includes(v.stance),
      )
      .slice(0, 6),
    story:
      story &&
      str(story.author) &&
      ['seat', 'forge', 'sell'].includes(story.choice) &&
      int(story.start) &&
      int(story.chapter) &&
      story.chapter >= 0 &&
      story.chapter <= 3
        ? {
            ...story,
            grant: story.grant === true,
            testified: story.testified === true,
            used: story.used === true,
          }
        : undefined,
  };
}
export function localShift(s: Life, id = s.currentPlanetId) {
  const p = s.world?.pulse;
  if (!p || p.era !== s.eraId || p.year>s.currentYear || s.sandboxRules?.instability === 0) return;
  const port = p.ports.find((v) => v.id === id && v.until > s.currentYear && (v.startedYear===undefined||v.startedYear<=s.currentYear));
  if (
    port &&
    s.sandboxRules?.history === 'fixed' &&
    ['Occupation', 'Revolution', 'Blockade', 'Treaty'].includes(port.kind)
  )
    return;
  return port?.kind;
}
