import { prependChronicle } from './chronicle/entries';
import { spendActionPoint } from './actionPoints';
import { flightBlocked } from './afterlight';
import { makeUniqueChronicleId } from './chronicleIds';
import type { CharacterState as Life } from './types';

// The six berths form a ring. Partners on either side share a service line.
export const bays = [
  { name: 'Garden', cost: 2, perk: '+2 food', partner: 1, color: '#93ec9d' },
  { name: 'Clinic', cost: 3, perk: '+1 rescued', partner: 0, color: '#ff8f99' },
  { name: 'Foundry', cost: 3, perk: '+2 alloy', partner: 3, color: '#ffad65' },
  { name: 'Hangar', cost: 2, perk: '+1 rescued', partner: 2, color: '#77cffc' },
  { name: 'Bazaar', cost: 2, perk: '+100 cr/yr', partner: 5, color: '#ffdb83' },
  { name: 'Relay', cost: 2, perk: '+1 food', partner: 4, color: '#c7a3ff' },
];
export const links = ['+1 rescued', '+1 alloy', '+2 food'];
export const arrivals = [
  {
    ship: 'Blue Finch',
    crew: 'Ice miners',
    request: 'The freighter has lost its steering. Ten miners are drifting past the outer buoy.',
    need: 3,
    action: 'Launch a tug',
    base: 9,
    food: 1,
    alloy: 0,
    echo: 'The miners bolt their brass bell to the airlock. It rings with every new arrival.',
  },
  {
    ship: 'The Orchard',
    crew: 'Seed keepers',
    request:
      'The nursery ship is freezing. Its keepers refuse to leave the last trees from their valley.',
    need: 0,
    action: 'Transplant the grove',
    base: 9,
    food: 2,
    alloy: 1,
    echo: 'The first green shoots unfurl under glass. Someone hangs a swing from the tallest tree.',
  },
  {
    ship: 'Kestrel Nine',
    crew: 'Relay technicians',
    request:
      'A burst of static buried a distress call. The engineers are tapping their coordinates in pulses of light.',
    need: 5,
    action: 'Triangulate the flash',
    base: 9,
    food: 2,
    alloy: 0,
    echo: 'The technicians rig a lamp above the docks that answers every passing ship.',
  },
  {
    ship: 'Tin Choir',
    crew: 'Dock welders',
    request:
      'A passenger lock has fused shut. The crew is singing through the hull so you can find them.',
    need: 2,
    action: 'Cast a rescue collar',
    base: 9,
    food: 2,
    alloy: 2,
    echo: 'The welders teach the night shift the refrain. Even the loading arms seem to move in time.',
  },
  {
    ship: 'Daybreak',
    crew: 'Field medics',
    request: 'The storm has cut power to a hospital tender. Ten people need pressurized transport.',
    need: 1,
    action: 'Extend the pressure ward',
    base: 8,
    food: 3,
    alloy: 1,
    echo: 'A little paper sun appears in the clinic window. Each recovered patient adds a ray.',
  },
  {
    ship: 'Last Ferry',
    crew: 'Port families',
    request:
      'The last ferry is out of fuel. Its families offer their market stalls for a berth before the storm hits.',
    need: 4,
    action: 'Open the night market',
    base: 7,
    food: 4,
    alloy: 1,
    echo: 'Under the new awnings, the first meal after the storm lasts until dawn.',
  },
];
export const partners = [
  { label: 'Ghost Signal', key: 'signal', bonus: '+2 alloy', goal: 'Recover a recording' },
  { label: 'Redline', key: 'redline', bonus: '+2 food', goal: 'Finish on the podium' },
  { label: 'Ninth Beacon', key: 'beacon', bonus: '+1 alloy and food', goal: 'Rescue a civilian' },
];
export type Decision = { bay: number; slot: number; choice: number };
export type Turn = Decision & { year: number; grants: number };
export type Station = { turns: Turn[]; founder: string };
export function grants(s: Life) {
  return (
    (s.signal?.reports.length ? 1 : 0) |
    (s.racingState?.podiums ? 2 : 0) |
    (s.beacon?.rescued ? 4 : 0)
  );
}
export function layout(grid: number[]) {
  const has = (n: number) => Number(grid.includes(n));
  const pairs = [0, 2, 4].map((n) => {
    const a = grid.indexOf(n),
      b = grid.indexOf(n + 1);
    return a >= 0 && b >= 0 && [1, 5].includes(Math.abs(a - b));
  });
  return {
    pairs,
    food: 2 * has(0) + has(5) + 2 * Number(pairs[2]),
    alloy: 2 * has(2) + Number(pairs[1]),
    rescue: has(1) + has(3) + Number(pairs[0]),
    income: has(4) * 100 + pairs.filter(Boolean).length * 50,
  };
}
function blank() {
  return {
    grid: Array<number>(6).fill(-1),
    food: 6,
    alloy: 8,
    rescued: 0,
    grants: 0,
    records: [] as { turn: Turn; saved: number; action: string; pay: number }[],
  };
}
export type Port = ReturnType<typeof blank>;
function grant(p: Port, flags: number) {
  const add = flags & ~p.grants;
  return {
    ...p,
    grants: flags | p.grants,
    food: p.food + (add & 2 ? 2 : 0) + (add & 4 ? 1 : 0),
    alloy: p.alloy + (add & 1 ? 2 : 0) + (add & 4 ? 1 : 0),
  };
}
export function dockIncome(p: Port) {
  return p.records.length ? p.rescued * 5 + layout(p.grid).income : 0;
}
export function honors(n: number) {
  return n === 60
    ? 'No one left behind'
    : n >= 50
      ? 'Safe harbor'
      : n >= 40
        ? 'Keepers of the light'
        : 'Riding out the storm';
}
export function options(p: Port, bay: number, slot: number) {
  const v = arrivals[p.records.length];
  if (
    !v ||
    !Number.isInteger(bay) ||
    bay < -1 ||
    bay >= bays.length ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot >= 6
  )
    return [];
  const cost = bays[bay]?.cost ?? 0;
  const grid = p.grid.slice();
  if (bay !== -1) {
    if (grid[slot] !== -1 || grid.includes(bay)) return [];
    grid[slot] = bay;
  }
  const prod = layout(grid);
  return [
    { label: 'Salvage the hull', base: 4, alloy: -2, food: -1, bonus: 250 },
    { label: 'Share rations', base: p.records.length === 5 ? 6 : 7, alloy: 0, food: 2, bonus: 0 },
    { label: v.action, base: v.base, alloy: v.alloy, food: v.food, bonus: 100 },
  ].map((o, i) => {
    const alloy = p.alloy + 1 - cost + prod.alloy - o.alloy,
      food = p.food + prod.food - o.food;
    const saved = Math.min(10, o.base + prod.rescue);
    const lock =
      cost > p.alloy
        ? 'Need ' + cost + ' alloy to build'
        : i === 2 && !grid.includes(v.need)
          ? 'Needs ' + bays[v.need].name
          : alloy < 0
            ? 'Short ' + -alloy + ' alloy'
            : food < 0
              ? 'Short ' + -food + ' food'
              : '';
    return { label: o.label, food, alloy, saved, lock, grid, pay: 200 + saved * 40 + o.bonus };
  });
}
function apply(p: Port, t: Turn): Port | undefined {
  if (
    !t ||
    !Number.isSafeInteger(t.year) ||
    !Number.isInteger(t.grants) ||
    t.grants < 0 ||
    t.grants > 7 ||
    !Number.isInteger(t.choice)
  )
    return;
  const before = grant(p, t.grants);
  const o = options(before, t.bay, t.slot)[t.choice];
  if (!o || o.lock) return;
  return {
    ...before,
    grid: o.grid,
    food: o.food,
    alloy: o.alloy,
    rescued: p.rescued + o.saved,
    records: [...p.records, { turn: t, saved: o.saved, action: o.label, pay: o.pay }],
  };
}
// Store decisions instead of derived balances, so invalid save data cannot set income.
function replay(station?: Station) {
  if (
    !station ||
    typeof station.founder !== 'string' ||
    !Array.isArray(station.turns) ||
    station.turns.length > arrivals.length
  )
    return;
  let p = blank();
  for (const turn of station.turns) {
    const next = apply(p, turn);
    if (!next || (p.records.length && turn.year <= p.records.at(-1)!.turn.year)) return;
    p = next;
  }
  return p;
}
export function restoreStation(station?: Station) {
  return replay(station) ? station : undefined;
}
export function port(station?: Station, flags = 0) {
  const p = replay(station) ?? blank();
  return p.records.length === arrivals.length ? p : grant(p, flags);
}
export function stationPay(s: Life) {
  return s.station ? dockIncome(port(s.station)) : 0;
}
export function stationLock(s: Life) {
  if (s.age < 16) return 'Command opens at age 16.';
  if (flightBlocked(s)) return 'Resolve pending decisions or leave detention to continue.';
  if (s.station?.turns.length === arrivals.length) return 'The convoy is safe from the storm.';
  if ((s.station?.turns.at(-1)?.year ?? -Infinity) >= s.currentYear)
    return 'Age up for the next arrival.';
  if (!s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1) return 'One action required.';
}
export function resolveArrival(s: Life, decision: Decision): Life {
  if (stationLock(s)) return s;
  const turn = { ...decision, grants: grants(s), year: s.currentYear };
  const after = apply(port(s.station), turn);
  if (!after) return s;
  const ap = spendActionPoint(s, 'starhaven');
  if (!ap.allowed) return s;
  const last = after.records.at(-1)!;
  const n = after.records.length;
  const visitor = arrivals[n - 1],
    finale = n === arrivals.length;
  const credits = s.credits + last.pay;
  const station = {
    founder: s.station?.founder ?? s.name,
    turns: after.records.map((r) => r.turn),
  };
  return {
    ...ap.state,
    station,
    credits,
    peakCredits: Math.max(credits, s.peakCredits),
    chronicle: prependChronicle({
        id: makeUniqueChronicleId('starhaven', s.currentYear, s.chronicle, s.age),
        age: s.age,
        year: s.currentYear,
        title: 'Starhaven · ' + (finale ? honors(after.rescued) : visitor.ship),
        body:
          last.action +
          '. Welcomed ' +
          last.saved +
          ' of 10 from ' +
          visitor.ship +
          '. ' +
          (last.saved === 10 ? visitor.echo + ' ' : '') +
          'Station population ' +
          after.rescued +
          ' · +' +
          last.pay +
          ' cr · ' +
          dockIncome(after) +
          ' cr/year.',
        type: finale ? ('milestone' as const) : ('life' as const),
      }, s.chronicle),
  };
}
