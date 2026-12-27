import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life, CustomDroidRecord } from './types';
import { flightBlocked } from './afterlight';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { applyScaledStatMods } from './statGrowth';
import { checkDroidWorkshopAccess } from './ageAndRoleGates';

export const wrecks = [
  {
    name: 'Bellweather',
    sector: 'Taris orbit',
    kind: 'Mail cutter',
    power: 14,
    color: '#64f5de',
    call: 'Every night a mail cutter sends the same birthday greeting. It has been missing for eleven years.',
    tape: '“Happy birthday, Len. We took the long way to hide the convoy. Count the lights in the nursery window.” Three lights blink on the recording.',
    choices: ['Send the tape to Len', 'Sell the hidden route'],
    consequences: [
      'Len recognizes the lights as hospital call signs. She sends you the coordinates.',
      'The buyer marks three old hospital transponders on your chart.',
    ],
    grid: ['#..F.#', '+$#..*', '.~..#.', '.*#~.+', '#..$.#', '#.D..#'],
  },
  {
    name: 'White Lantern',
    sector: 'The dust belt',
    kind: 'Hospital frigate',
    power: 16,
    color: '#ffbe69',
    call: 'A sealed ward drifts in the belt. Someone has kept its lamps burning. Power the relay to open the ward.',
    tape: '“We can keep the sleepers cold or light the beacon. We cannot do both.” The ward clock shows that someone brought a second generator.',
    choices: ['Notify the families', 'License the medical logs'],
    consequences: [
      'A family identifies the tug that brought the generator.',
      'The archivist finds a tug registration in the ward ledger.',
    ],
    grid: ['.F|.+#', '+##~.#', '.~.*.$', '|##.#.', 'R.*~.+', '#$D..#'],
  },
  {
    name: 'Afterimage',
    sector: 'The silent ring',
    kind: 'Rescue tug',
    power: 16,
    color: '#bb9bff',
    call: 'The tug is broadcasting in your droid’s voice. Find its relay and bring the last message home.',
    tape: '“I copied every call I heard. I kept calling until someone answered.” A little maintenance unit has been running the rescue net alone.',
    choices: ['Keep the network open', 'Sell the dispatch charter'],
    consequences: [
      'The little unit signs on as the first keeper of the new rescue net.',
      'A freight combine starts charging passing ships for a place on the rescue net.',
    ],
    grid: ['#F|.+#', '.##.*R', '+~.*~.', '.#|#.$', '$.~..*', '#.D+.#'],
  },
].map((w) => ({ ...w, tiles: w.grid.join('') }));
export type Wreck = (typeof wrecks)[number];
export type Choice = 0 | 1;
export interface Flight {
  site: number;
  pilot: string;
  unitId?: string;
  power: number;
  arc: number;
  cargo: number;
  rescue: number;
  path: number[];
}
export interface Report {
  site: number;
  saved: number;
  cargo: number;
  power: number;
  choice: Choice;
  marked: boolean;
  score: number;
  credits: number;
  pilot: string;
}
export interface Signal {
  year: number;
  flight?: Flight;
  reports: Report[];
  lost?: boolean;
}
export const loaner = 'Pip';
export function deploy(site: number, d?: CustomDroidRecord): Flight {
  const model = d?.modelId;
  return {
    site,
    ...(d ? { unitId: d.id } : {}),
    pilot: d?.designation ?? loaner,
    power: wrecks[site].power + (d ? d.markLevel : 0) + (model === 'explorer_bd_unit' ? 2 : 0),
    arc: model === 'assassin_hk_ig' ? 1 : model === 'astromech_r_series' ? 2 : 3,
    cargo: model === 'protocol_3po' ? 600 : 350,
    rescue: model === 'med_21b_surgical' ? 500 : 200,
    path: [wrecks[site].tiles.indexOf('D')],
  };
}
export function perk(d: CustomDroidRecord) {
  const f = deploy(0, d);
  return (
    '+' +
    (f.power - wrecks[0].power) +
    ' power' +
    (f.arc < 3
      ? ' · arcs cost ' + f.arc
      : f.cargo > 350
        ? ' · 600 cr per crate'
        : f.rescue > 200
          ? ' · 500 cr per pod'
          : '')
  );
}
export function adjacent(n: number) {
  return [n - 6, n + 6, n - 1, n + 1].filter(
    (v) => v >= 0 && v < 36 && Math.abs((v % 6) - (n % 6)) <= 1,
  );
}
export function inspect(f: Flight) {
  const ship = wrecks[f.site];
  const seen = new Set(f.path);
  const count = (icon: string) => [...seen].filter((i) => ship.tiles[i] === icon).length;
  const pos = f.path[f.path.length - 1];
  const relay = !!count('R');
  const ready = !ship.tiles.includes('R') || relay;
  const record = !!count('F');
  const docked = pos === f.path[0];
  const saved = count('+'),
    cargo = count('$');
  const power = f.power - (f.path.length - 1) + 4 * count('*') - (f.arc - 1) * count('~');
  const cost = (n: number) => {
    const tile = ship.tiles[n];
    if (!tile || tile === '#' || (!ready && (tile === '|' || tile === 'F'))) return Infinity;
    return tile === '~' && !seen.has(n) ? f.arc : 1;
  };
  const moves = adjacent(pos).filter((n) => cost(n) <= power);
  return {
    ship,
    seen,
    pos,
    relay,
    ready,
    record,
    docked,
    saved,
    cargo,
    power,
    cost,
    moves,
    complete: docked && record,
    stranded: !moves.length && !(docked && record),
  };
}
export function step(f: Flight, n: number) {
  const info = inspect(f);
  if (info.complete || !info.moves.includes(n)) return f;
  return { ...f, path: [...f.path, n] };
}

// A conservative route home. Newly collected batteries and shortcuts can only improve it.
export function routeHome(f: Flight) {
  const { cost, pos } = inspect(f);
  const dist = Array<number>(36).fill(Infinity);
  const prev = Array<number>(36).fill(-1);
  const open = new Set([pos]);
  dist[pos] = 0;
  while (open.size) {
    const i = [...open].reduce((a, b) => (dist[a] < dist[b] ? a : b));
    open.delete(i);
    for (const j of adjacent(i)) {
      if (dist[j] <= dist[i] + cost(j)) continue;
      dist[j] = dist[i] + cost(j);
      prev[j] = i;
      open.add(j);
    }
  }
  const path: number[] = [];
  for (let i = f.path[0]; i !== pos && i >= 0; i = prev[i]) path.unshift(i);
  return { path, cost: dist[f.path[0]] };
}
export function reward(f: Flight, choice: Choice): Report {
  const { power, cargo, saved } = inspect(f);
  return {
    site: f.site,
    pilot: f.pilot,
    power,
    cargo,
    saved,
    choice,
    marked: !!f.unitId && saved > 0,
    credits: 900 + f.site * 400 + f.cargo * cargo + f.rescue * saved + (choice === 1 ? 750 : 0),
    score: 1000 + 500 * saved + 250 * cargo + power * 25,
  };
}
export function ending(reports: Report[]) {
  if (reports.length !== wrecks.length) return;
  const saved = reports.reduce((sum, r) => sum + r.saved, 0);
  if (saved === 8 && reports[2].choice === 0) return 'All lights home';
  return reports.filter((r) => r.choice === 0).length >= 2
    ? 'The open frequency'
    : 'Private channels';
}
export const epilogues = {
  'All lights home':
    'Eight lamps shine in Len’s window. One for each pod. On the anniversary of the rescue, eight voices answer the little unit’s roll call.',
  'The open frequency':
    'The families copy the tapes and teach passing crews to listen. The old birthday greeting becomes a signal for a safe harbor.',
  'Private channels':
    'The recordings disappear into private archives. Every year, on the same night, an unlicensed transmitter plays Len’s birthday greeting.',
};
export function signalLock(s: Life) {
  if (!checkDroidWorkshopAccess(s.age).allowed) return 'Available at age 14.';
  if (flightBlocked(s)) return 'Resolve pending decisions or leave detention first.';
  if (s.signal?.flight) return 'Return to your active wreck.';
  if ((s.signal?.reports.length ?? 0) >= wrecks.length) return 'All three recordings recovered.';
  if (s.signal?.year === s.currentYear) return 'Age up to launch again.';
  if (!s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1)
    return 'You need one action to launch.';
}
export function launchSignal(s: Life, id?: string): Life {
  if (signalLock(s)) return s;
  const d = s.customDroids?.find((x) => x.id === id);
  if (id !== undefined && (!d || d.lastTaskYear === s.currentYear)) return s;
  const entry = spendActionPoint(s, 'ghost-signal');
  if (!entry.allowed) return s;
  const reports = s.signal?.reports ?? [];
  return {
    ...entry.state,
    customDroids: d
      ? s.customDroids!.map((x) => (x === d ? { ...x, lastTaskYear: s.currentYear } : x))
      : s.customDroids,
    signal: { year: s.currentYear, reports, flight: deploy(reports.length, d) },
  };
}
export function moveSignal(s: Life, n: number): Life {
  const active = s.signal?.flight;
  if (!active || flightBlocked(s)) return s;
  const flight = step(active, n);
  return flight === active ? s : { ...s, signal: { ...s.signal!, flight } };
}
// A suspended mission may cross years. Claiming or recalling consumes that year's launch too.
export function settleSignal(s: Life, choice: Choice | 'recall'): Life {
  const f = s.signal?.flight;
  if (!f || flightBlocked(s) || f.site !== s.signal!.reports.length) return s;
  const info = inspect(f);
  if (choice === 'recall' ? info.complete : !info.complete || (choice !== 0 && choice !== 1))
    return s;
  const report = choice === 'recall' ? undefined : reward(f, choice);
  const reports = report ? [...s.signal!.reports, report] : s.signal!.reports;
  const credits = s.credits + (report?.credits ?? 0);
  const finale = ending(reports);
  const customDroids = report?.marked
    ? s.customDroids?.map((d) =>
        d.id === f.unitId
          ? { ...d, rescueMarks: (d.rescueMarks ?? 0) + 1, annualDividend: d.annualDividend + 75 }
          : d,
      )
    : s.customDroids;
  const scaled = applyScaledStatMods(s, { morale: report?.choice === 0 ? 6 : 0 });
  const title = finale ?? (report ? 'Signal recovered · ' : 'Droid recalled · ') + info.ship.name;
  const body = report
    ? f.pilot +
      ' recovered ' +
      info.ship.name +
      '’s recorder and ' +
      report.saved +
      (report.saved === 1 ? ' escape pod. ' : ' escape pods. ') +
      info.ship.consequences[report.choice] +
      ' +' +
      report.credits +
      ' cr.' +
      (finale ? ' ' + epilogues[finale] : '')
    : f.pilot + ' returned on a tow line. The recorder is still aboard.';
  return {
    ...s,
    credits,
    customDroids,
    annualStatGains: report?.choice === 0 ? scaled.annualStatGains : s.annualStatGains,
    peakCredits: Math.max(s.peakCredits, credits),
    stats: report?.choice === 0 ? scaled.stats : s.stats,
    statProgress: report?.choice === 0 ? scaled.statProgress : s.statProgress,
    signal: { year: s.currentYear, reports, lost: !report },
    chronicle: prependChronicle({
        id: makeUniqueChronicleId('signal', s.currentYear, s.chronicle, s.age),
        title,
        body,
        age: s.age,
        year: s.currentYear,
        type: finale ? ('milestone' as const) : ('life' as const),
      }, s.chronicle),
  };
}

// Replay the bounded move log on import. Invalid rooms must never trap a player in the panel.
export function restoreSignal(raw: Signal | undefined): Signal | undefined {
  if (
    !raw ||
    !Number.isInteger(raw.year) ||
    !Array.isArray(raw.reports) ||
    raw.reports.length > wrecks.length ||
    raw.reports.some(
      (r, i) =>
        !r ||
        r.site !== i ||
        ![0, 1].includes(r.choice) ||
        typeof r.pilot !== 'string' ||
        ![r.credits, r.score, r.cargo, r.power, r.saved].every(
          (x) => Number.isSafeInteger(x) && x >= 0,
        ),
    )
  )
    return;
  const f = raw.flight;
  if (!f) return raw;
  const stopped: Signal = { year: raw.year, reports: raw.reports, lost: true };
  if (
    f.site !== raw.reports.length ||
    !wrecks[f.site] ||
    !Array.isArray(f.path) ||
    f.path.length > 48 ||
    f.path[0] !== wrecks[f.site].tiles.indexOf('D') ||
    typeof f.pilot !== 'string' ||
    !Number.isInteger(f.power) ||
    f.power < 1 ||
    f.power > wrecks[f.site].power + 5 ||
    ![1, 2, 3].includes(f.arc) ||
    ![350, 600].includes(f.cargo) ||
    ![200, 500].includes(f.rescue)
  )
    return stopped;
  let replay = { ...f, path: [f.path[0]] };
  for (const n of f.path.slice(1)) {
    const next = step(replay, n);
    if (next === replay) return stopped;
    replay = next;
  }
  return raw;
}
