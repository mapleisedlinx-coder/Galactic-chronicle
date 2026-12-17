import type { CharacterState as Life, GameCatalog } from './types';
import type { Company, World } from './livingWorld';
import { adjustment, regionAt } from './regions';
import { getWarAndDiplomacyEconomyModifiers } from './economyModifiers';

export const industries = [
  'Passenger line',
  'Luxury resort',
  'Droid works',
  'Mining colony',
  'Film studio',
  'Credit union',
  'Cargo carrier',
  'Racing team',
  'News network',
] as const;
export const products = [
  'Sleeper cabin',
  'Tidal suite',
  'Repair drone',
  'Ore sorter',
  'Projection rig',
  'Merchant account',
  'Cold hold',
  'Vector engine',
  'Field uplink',
];
const orders = [
  'Evacuate flood victims',
  'House relief crews',
  'Fit clinic assistants',
  'Refine bridge steel',
  'Produce safety films',
  'Process pensions',
  'Supply frontier depots',
  'Test rescue engines',
  'Broadcast storm alerts',
];
export const directors = [
  { name: 'Lira Pell', job: 'Operations', benefit: 'Half payroll and fewer strikes', pay: 160 },
  { name: 'Aven Rook', job: 'Research', benefit: '300 cr per product level at each site', pay: 280 },
  { name: 'Mira Sol', job: 'Public affairs', benefit: 'Raise the tender ceiling by 600 cr', pay: 200 },
];
export type Branch = { id: string; name: string; region: string };
export type Deal = { task: string; price: number; remaining: number; penalty: number };
export interface Board {
  name: string;
  founder: string;
  generation: number;
  hq: Branch;
  branches: Branch[];
  acquired: string[];
  chief?: number;
  wins: number;
  contract?: Deal;
  losses: number;
  offer?: { name: string; value: number };
  trust?: boolean;
  cooperative?: boolean;
  history: { year: number; net: number; message: string }[];
}
export function office(s: Life, c: GameCatalog, f: Company): Board {
  if (f.board) return f.board;
  const p = c.planets.find((v) => v.id === s.currentPlanetId);
  return {
    name: industries[f.kind],
    founder: s.name,
    generation: 1,
    hq: { id: s.currentPlanetId, name: p?.name ?? s.homeworld, region: p?.region ?? '' },
    branches: [],
    acquired: [],
    wins: 0,
    losses: 0,
    history: [],
  };
}

export function rival(f: Company) {
  return (
    ['Amber', 'Sable', 'Quartz', 'Cinder', 'Ion', 'Blue', 'Nova', 'Silver', 'River'][
      (f.kind + f.sites * 2) % 9
    ] +
    ' ' +
    ['Transit', 'Shores', 'Machines', 'Metals', 'Pictures', 'Capital', 'Logistics', 'Circuit', 'Press'][
      f.kind
    ]
  );
}
export function tender(s: Life, f: Company, board: Board, term: number) {
  const { activeWars, activeSieges } = getWarAndDiplomacyEconomyModifiers(s);
  const emergency = activeWars + activeSieges > 0;
  const limit = Math.min(
    3600,
    800 +
      200 * (f.staff - 1) +
      200 * f.product +
      100 * Math.min(5, board.wins) +
      (board.chief === 2 ? 600 : 0) +
      (emergency ? 400 : 0) +
      (term === 1 ? 300 : 0),
  );
  const task = orders[f.kind];
  return {
    limit,
    task,
    waivedAt: limit - 200,
    agency: emergency ? 'Emergency cabinet' : 'Public works ministry',
  };
}

export function branchNet(s: Life | undefined, b: Branch, demand: number) {
  const r = s && regionAt(s, b.region);
  return Math.round((850 + (r?.docks ?? 0) * 110) * demand * (1 + adjustment(r).business / 100)) - 490;
}

// One calculation feeds the annual deposit, preview and closing statement.
export function statement(f: Company, w: World, demand: number, local: number, s?: Life) {
  const b = f.board;
  const hold = (b?.losses ?? 0) >= 2;
  const paused = hold || f.crisis;
  const regional = s && regionAt(s, b?.hq.region);
  const market = regional ? adjustment(regional).business : local;
  const synergy =
    f.kind === 7
      ? w.league.titles
      : f.kind === 8
        ? w.coalition.length
        : f.kind === 1
          ? Object.keys(w.land).length
          : 0;
  const sales = paused
    ? 0
    : Math.round(
        (380 + f.staff * 215 + f.product * (b?.chief === 1 ? 750 : 450) + synergy * 200) *
          f.sites *
          demand *
          (1 + market / 100) *
          (w.faction?.ideology === 1 ? 1.2 : 1),
      );
  const payroll = hold
    ? 0
    : f.crisis
      ? 200 * f.staff
      : f.staff * (b?.chief === 0 ? 70 : 140) + (directors[b?.chief ?? -1]?.pay ?? 0);
  const subsidiaries = paused ? 0 : (b?.branches.reduce((n, v) => n + branchNet(s, v, demand), 0) ?? 0);
  const government = hold || !b?.contract ? 0 : f.crisis ? -b.contract.penalty : b.contract.price;
  const earnings = sales + subsidiaries + government - payroll;
  const sharing = b?.cooperative ? Math.max(0, Math.round(earnings * 0.15)) : 0;
  return { sales, payroll, subsidiaries, government, sharing, net: earnings - sharing };
}

export const urgent = (f: Company) =>
  (f.board?.losses ?? 0) >= 2
    ? 'Bankruptcy'
    : f.board?.offer
      ? 'Hostile bid'
      : f.crisis
        ? 'Strike'
        : '';
export function boardAlert(s: Life) {
  if (!s.alive || s.age < 17 || s.prison) return;
  const f = s.world?.firms.find(urgent);
  if (f) return urgent(f) + ' at ' + (f.board?.name ?? industries[f.kind]) + '. Open the Boardroom.';
}

// Called once on the cloned world, after paying the closing year's income.
export function closeBooks(
  f: Company,
  b: Board,
  year: number,
  risk: number,
  headline: (text: string) => void,
) {
  if (b.losses >= 2) return;
  const notes: string[] = [];
  if (b.contract) {
    if (f.crisis) {
      notes.push(
        b.contract.penalty
          ? 'Missed delivery. Contract cancelled and penalty charged.'
          : 'Contract cancelled. The ministry waived the penalty.',
      );
      delete b.contract;
    } else if (--b.contract.remaining === 0) {
      notes.push('Government order fulfilled. Future bids gain standing.');
      b.wins++;
      delete b.contract;
    } else notes.push('Government delivery accepted.');
  }
  b.losses = f.lastProfit < 0 ? b.losses + 1 : 0;
  if (b.losses >= 2) {
    delete b.offer;
    notes.push('Two losses. Trading suspended pending restructuring.');
  } else if (
    !f.crisis &&
    !b.offer &&
    !b.cooperative &&
    (f.sites > 1 || b.branches.length > 0) &&
    risk < 0.18
  ) {
    const name = rival(f);
    b.offer = {
      name,
      value: Math.round(
        1800 + f.sites * 3500 + b.branches.length * 2200 + Math.max(0, f.lastProfit) * 2,
      ),
    };
    notes.push(name + ' wants control. Expansion is frozen until you respond.');
  }
  const message = notes.join(' ');
  if (message) headline(b.name + ' · ' + message);
  b.history = [{ year, net: f.lastProfit, message }, ...b.history].slice(0, 8);
}

export function restoreWorld(world?: World): World | undefined {
  if (!world || !Array.isArray(world.firms)) return;
  const valid = (p: Branch) => p && [p.id, p.name, p.region].every((v) => typeof v === 'string');
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  return {
    ...world,
    firms: world.firms.map((f) => {
      const b = f.board;
      if (!b) return f;
      const d = b.contract;
      if (
        typeof b.name === 'string' &&
        typeof b.founder === 'string' &&
        count(b.generation) &&
        valid(b.hq) &&
        Array.isArray(b.branches) &&
        b.branches.length <= 3 &&
        b.branches.every(valid) &&
        Array.isArray(b.acquired) &&
        b.acquired.every((x) => typeof x === 'string') &&
        count(b.losses) &&
        count(b.wins) &&
        (b.chief == null || (count(b.chief) && !!directors[b.chief])) &&
        (!d ||
          (typeof d.task === 'string' &&
            count(d.price) &&
            d.price <= 3600 &&
            count(d.penalty) &&
            count(d.remaining) &&
            d.remaining > 0 &&
            d.remaining <= 3)) &&
        (!b.offer || (typeof b.offer.name === 'string' && count(b.offer.value))) &&
        Array.isArray(b.history) &&
        b.history.length <= 8 &&
        b.history.every(
          (h) =>
            h &&
            Number.isSafeInteger(h.net) &&
            Number.isSafeInteger(h.year) &&
            typeof h.message === 'string',
        )
      )
        return f;
      return { ...f, board: undefined };
    }),
  };
}
