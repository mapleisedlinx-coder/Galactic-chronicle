import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life } from './types';
import { makeUniqueChronicleId } from './chronicleIds';
import { chart, count, replay, type Hull } from './rescueFlight';

export const calls: Record<string, string> = {
  dawn_of_jedi: 'The Je’daii on Tython sense a gap in the storm. Trust their coordinates.',
  great_hyperspace_war: 'Sith scouts are charting the supply lanes. Keep the beacon dark.',
  mandalorian_wars: 'A Mandalorian blockade cut the Republic convoy in two.',
  jedi_civil_war: 'Both sides are still broadcasting the same Republic clearance codes.',
  old_republic: 'The Republic and the Sith Empire both deny losing a ship.',
  new_sith_wars: 'A Jedi scout has gone silent along the Sith frontier.',
  high_republic: 'The Nihil have scattered a convoy across the hyperspace lanes.',
  late_republic: 'A Trade Federation embargo has stranded the relief crews.',
  clone_wars: 'Separatist jammers have silenced the clone escort.',
  reign_of_empire: 'The Imperial chain code registry lists these people as deceased.',
  age_of_rebellion: 'Rebel spotters have drawn the Imperial patrol away from the pods.',
  new_republic: 'An Imperial remnant has mined the New Republic supply route.',
  rise_of_first_order: 'A Resistance courier broke through the First Order cordon.',
  new_jedi_order: 'The Yuuzhan Vong invasion has driven refugees into uncharted space.',
  legacy_era: 'The Sith have seized the relay. Use the old Jedi rescue frequency.',
};
export const sectors = [
  ['The broken convoy', '8 rescued · +80 cr per Trade Winds relief convoy'],
  ['The false signal', '8 rescued · +1 durasteel per Farshore mystery'],
  ['The silent fleet', '8 rescued · +1 merit per military assignment'],
  ['After the dawn', 'Rescue everyone in the first 12 flights to find the lost ship.'],
];
function chapter(
  world: string,
  name: string,
  story: string,
  roster: string,
  after: string,
  rows: string,
  fuel: number,
) {
  return { world, name, story, people: roster.split('|'), after, board: chart(rows, fuel) };
}
export const missions = [
  chapter(
    'Corellia',
    'Three knocks',
    'A missing freighter taps three times on your comm. Someone is still awake out there.',
    'Nima · medic|Kell · deckhand|Ori · pilot',
    'The survivors tap back on the mess table. Three knocks becomes the code for “still here.”',
    '....E/.#.#p/..p../.###./Sp...',
    10,
  ),
  chapter(
    'Tatooine',
    'Twin shadows',
    'A sand hauler reports a fourth shadow crossing the twin suns. The ship casting it has no transponder.',
    'Tesh · mechanic|Vima · scout|Tulu · farmer',
    'A Jawa has scratched the missing ship’s silhouette into a scrap of durasteel.',
    'p..#E/.#.../+##.p/.#.#./S..p.',
    13,
  ),
  chapter(
    'Ryloth',
    'A name in static',
    'A Twi’lek singer holds one long note across the HoloNet. Three escape pods harmonize with her.',
    'Vela · singer|Neru · slicer|Pav · courier',
    'Played together, the four voices spell a call sign. Last Light.',
    'E..#p/.#.#./p0.+./.#.#./..p.S',
    13,
  ),
  chapter(
    'Kessel',
    'No manifest',
    'A spice tug dumps its cargo to outrun a patrol. The cargo is breathing.',
    'Ada · surveyor|Dax · miner|Tovo · miner',
    'The survivors remember a ship that smuggled prisoners out under cover of the spice convoys.',
    'S.1.p/##.#./p.+2./.#.#./..p#E',
    17,
  ),
  chapter(
    'Bespin',
    'The gas miners',
    'An old hyperspace buoy links two pockets of clear sky. The miners swear something is using it to listen.',
    'Wen · driller|Ami · rigger|Melo · welder',
    'A damaged recorder repeats an order to evacuate a fleet that has already vanished.',
    'p..#E/##.#./@.p.p/.####/S.+.@',
    14,
  ),
  chapter(
    'Nar Shaddaa',
    'Borrowed voice',
    'A Hutt broker is selling a rescue frequency. Your own voice is on the recording.',
    'Gara · broker|Ena · slicer|Zid · runner',
    'The broker’s ledger shows someone paid for every recording in bacta.',
    'S.#.p/.0#@./p.#.#/#+.1./@.p.E',
    12,
  ),
  chapter(
    'Kashyyyk',
    'Root signal',
    'A Wookiee rescue crew has lashed a beacon to a wroshyr branch. Their ship is still in orbit.',
    'Worr · climber|Lo · botanist|Sara · navigator',
    'A star chart hidden under the beacon leads away from every known hyperlane.',
    'E.p#@/.#..0/@##.p/.+2#./p.#.S',
    13,
  ),
  chapter(
    'Mon Cala',
    'The echo below',
    'A sunken shipyard is relaying an old distress call up through the ocean. The signal predates the wreck.',
    'Tal · diver|Nio · architect|Kora · cadet',
    'The transmission is a warning. The beacon itself is drawing ships into a gravity well.',
    '@.p.E/.#1##/p.#.S/.#2.@/.+.p.',
    12,
  ),
  chapter(
    'Mandalore',
    'Beskar rain',
    'Each fragment of armor rings against the hull. In between, you hear three knocks.',
    'Jera · armorer|Kar · outrider|Rann · foundling',
    'Beneath a scorched plate lies a map of the gravity well. There is a way through.',
    'p.#.S/0.#.p/.@+.1/##.#./E.p#@',
    14,
  ),
  chapter(
    'Kuat',
    'Ghost shift',
    'The orbital yards are building an empty hull with no engines. The workers trapped outside know why.',
    'Wyn · shipwright|Vee · engineer|Bex · apprentice',
    'The hull is a shelter. Thousands of empty bunks wait for a fleet that never arrived.',
    'S..@p/##0#./p.2+./.#.#1/@.p.E',
    12,
  ),
  chapter(
    'Hoth',
    'Whiteout',
    'Ice seals the antenna. An astromech has used its last charge to mark three warm shapes in the debris.',
    'Kesh · pathfinder|Mel · technician|Diri · cadet',
    'A burst of heat thaws the memory core. The missing fleet is orbiting a dead star.',
    'p.#.E/.1#2./@.p.#/#0#@p/S.+..',
    12,
  ),
  chapter(
    'Tython',
    'Light the way',
    'The fleet emerges from the dark. Three captains have stayed behind to hold the passage open.',
    'Io · captain|Belen · captain|Fen · captain',
    'The convoy sees the lights of Kuat. Every bridge goes quiet. Then, across a hundred hulls, three knocks.',
    'E#.p@/2#.#./..0+./p##1./@.p.S',
    12,
  ),
  chapter(
    'The Maw',
    'The fourth knock',
    'One voice still calls from the edge of the Maw. It belongs to the first ship that turned back to help.',
    'Rin · pilot|Azu · engineer|Sol · signaler',
    'Last Light slips into the hangar. Someone knocks a fourth time. Now it means “home.”',
    'p.0#E/.#.#2/@.p+./#1#.#/S..p@',
    12,
  ),
];

export interface Rescue {
  book: number[]; // One bit for each named passenger, credited only once.
  records: number[]; // Fewest inputs on an all-three run.
  paid: number;
  legacy: number;
  active?: { index: number; hull: Hull; path: number[] };
  ledger?: 'wipe' | 'deal';
  refit?: 'tank' | 'bacta';
  ending?: 'fleet' | 'open';
}
export function flightBoard(r: Rescue, index: number) {
  const board = missions[index].board;
  return r.refit === 'tank' ? { ...board, fuel: board.fuel + 1 } : board;
}
export function blank(): Rescue {
  return { book: missions.map(() => 0), records: missions.map(() => 0), paid: 0, legacy: 0 };
}
export const rescued = (r: Rescue, sector: number) =>
  r.book.slice(sector * 4, sector * 4 + 4).reduce((a, m) => a + count(m), 0);
export const total = (r: Rescue) => r.book.reduce((a, m) => a + count(m), 0);
export function benefit(s: Life | undefined, sector: number) {
  const r = s?.lastLight;
  return !!r && ((r.legacy & (1 << sector)) !== 0 || rescued(r, sector) >= 8);
}
export function unlocked(r: Rescue, i: number) {
  return (
    Number.isInteger(i) &&
    i >= 0 &&
    i < missions.length &&
    (i === 0 || (i === 12 ? r.book.slice(0, 12).every((m) => m === 7) : !!r.book[i - 1]))
  );
}
export function recommended(r: Rescue) {
  if (r.active) return r.active.index;
  const first = r.book.findIndex((m, i) => !m && unlocked(r, i));
  if (first !== -1) return first;
  return Math.max(
    0,
    r.book.findIndex((m) => m !== 7),
  );
}
export const available = (r: Rescue, h: Hull) =>
  h === 0 || (h === 1 && !!r.book[0]) || (h === 2 && !!r.book[3]);
export const paidFor = (r: Rescue, i: number) => !!(r.paid & (1 << Math.floor(i / 4))) || i === 12;
export function restoreRescue(raw?: Rescue) {
  if (!raw || !Array.isArray(raw.book) || !Array.isArray(raw.records)) return;
  const r = blank();
  if (Number.isSafeInteger(raw.legacy)) r.legacy = raw.legacy & 7;
  if (Number.isSafeInteger(raw.paid)) r.paid = raw.paid & 7;
  missions.forEach(({ board }, i) => {
    const mask = raw.book[i],
      score = raw.records[i];
    if (!unlocked(r, i) || !paidFor(r, i) || !Number.isInteger(mask) || mask < 1 || mask > 7)
      return;
    r.book[i] = mask;
    if (mask === 7 && Number.isInteger(score) && score > 0 && score <= board.fuel + 6)
      r.records[i] = score;
  });
  if (r.book[3] && (raw.ledger === 'wipe' || raw.ledger === 'deal')) r.ledger = raw.ledger;
  if (r.book[7] && (raw.refit === 'tank' || raw.refit === 'bacta')) r.refit = raw.refit;
  if (r.book[11] && (raw.ending === 'fleet' || raw.ending === 'open')) r.ending = raw.ending;
  const a = raw.active;
  if (
    a &&
    unlocked(r, a.index) &&
    paidFor(r, a.index) &&
    available(r, a.hull) &&
    replay(flightBoard(r, a.index), a.hull, a.path)
  )
    r.active = { index: a.index, hull: a.hull, path: [...a.path] };
  return r;
}
export function inheritRescue(s: Life) {
  if (!s.lastLight) return;
  const r = blank();
  for (let i = 0; i < 3; i++) if (benefit(s, i)) r.legacy |= 1 << i;
  return r.legacy ? r : undefined;
}
export type Order =
  | { kind: 'launch'; index: number; hull: Hull }
  | { kind: 'fly'; to: number }
  | { kind: 'undo' | 'reset' | 'leave' | 'dock' }
  | { kind: 'ledger'; choice: 'wipe' | 'deal' }
  | { kind: 'refit'; choice: 'tank' | 'bacta' }
  | { kind: 'decide'; choice: 'fleet' | 'open' };
export function unavailable(s: Life) {
  if (!s.alive || s.prison) return 'Unavailable while off duty';
  if (s.age < 6) return 'Remote piloting opens at age 6';
  if (
    s.pendingEventId ||
    s.pendingTransitionId ||
    s.pendingCareerMilestoneId ||
    s.pendingPromotionOffer ||
    s.electionState?.pendingResolution ||
    s.worldStory?.pendingArrival
  )
    return 'Resolve the pending decision first';
}
function record(s: Life, title: string, body: string) {
  return {
    ...s,
    chronicle: prependChronicle({
        id: makeUniqueChronicleId('rescue', s.currentYear, s.chronicle, s.age),
        age: s.age,
        year: s.currentYear,
        type: 'life' as const,
        title,
        body,
      }, s.chronicle),
  };
}
export function rescue(s: Life, order: Order): Life {
  if (unavailable(s)) return s;
  const r = s.lastLight ?? blank(),
    a = r.active;
  if (order.kind === 'launch') {
    const { index, hull } = order;
    if (a || !unlocked(r, index) || !available(r, hull)) return s;
    const cost = paidFor(r, index) || s.sandboxRules?.unlimitedActions ? 0 : 1;
    if (cost > s.actionsRemaining) return s;
    return {
      ...s,
      actionsRemaining: s.actionsRemaining - cost,
      lastLight: {
        ...r,
        paid: index === 12 ? r.paid : r.paid | (1 << Math.floor(index / 4)),
        active: { index, hull, path: [] },
      },
    };
  }
  if (order.kind === 'ledger') {
    if (a || r.ledger || !r.book[3] || !['deal', 'wipe'].includes(order.choice)) return s;
    const deal = order.choice === 'deal',
      credits = s.credits + (deal ? 600 : 0);
    const next = {
      ...s,
      credits,
      peakCredits: Math.max(credits, s.peakCredits),
      lastLight: { ...r, ledger: order.choice },
      forceAlignment: s.forceSensitive
        ? Math.max(-100, Math.min(100, s.forceAlignment + (deal ? -6 : 6)))
        : s.forceAlignment,
      galactic_heat: Math.min(100, Math.max(0, s.galactic_heat + (deal ? 12 : -6))),
      stats: deal ? s.stats : { ...s.stats, morale: Math.min(100, s.stats.morale + 6) },
    };
    return record(
      next,
      'Last Light · The Kessel ledger',
      deal
        ? 'I sold the docking codes to a Hutt broker. A bounty notice went up before the credits cleared.'
        : 'I erased the prisoner manifest. The next ship out of Kessel carried thirty people with new names.',
    );
  }
  if (order.kind === 'refit') {
    if (a || r.refit || !r.book[7] || !['tank', 'bacta'].includes(order.choice)) return s;
    return record(
      { ...s, lastLight: { ...r, refit: order.choice } },
      'Last Light · Mon Cala shipyards',
      order.choice === 'tank'
        ? 'The shipwrights fitted reserve cells to every rescue craft.'
        : 'We turned the cargo hold into a mobile bacta ward.',
    );
  }
  if (order.kind === 'decide') {
    if (a || r.ending || !r.book[11] || !['fleet', 'open'].includes(order.choice)) return s;
    const fleet = order.choice === 'fleet',
      rep = { ...s.factionRep },
      id = s.factionId;
    if (fleet) rep[id] = Math.min(100, (rep[id] ?? 0) + 10);
    const next = {
      ...s,
      lastLight: { ...r, ending: order.choice },
      factionRep: rep,
      stats: fleet ? s.stats : { ...s.stats, morale: Math.min(100, s.stats.morale + 12) },
    };
    const echo =
      r.ledger === 'wipe'
        ? ' The first volunteers are survivors of Kessel.'
        : r.ledger === 'deal'
          ? ' The Hutts already have a copy of the codes.'
          : '';
    return record(
      next,
      'Last Light · ' + (fleet ? 'Under escort' : 'An open frequency'),
      (fleet
        ? 'I placed the passage under faction protection. The convoy flies under escort now.'
        : 'I gave the coordinates to every pilot on the HoloNet. The first answer came from ' +
          s.homeworld +
          '.') + echo,
    );
  }
  if (!a) return s;
  const { index, hull, path } = a,
    mission = missions[index],
    board = flightBoard(r, index);
  if (order.kind === 'leave') return { ...s, lastLight: { ...r, active: undefined } };
  if (order.kind === 'fly' || order.kind === 'undo' || order.kind === 'reset') {
    const next =
      order.kind === 'fly' ? [...path, order.to] : order.kind === 'undo' ? path.slice(0, -1) : [];
    if (!replay(board, hull, next)) return s;
    return { ...s, lastLight: { ...r, active: { ...a, path: next } } };
  }
  if (order.kind !== 'dock') return s;
  const p = replay(board, hull, path)?.at(-1);
  if (!p || !p.mask || p.pos !== mission.board.exit) return s;
  const old = r.book[index],
    fresh = p.mask & ~old,
    book = r.book.slice(),
    records = r.records.slice();
  book[index] |= p.mask;
  if (p.mask === 7) records[index] = Math.min(records[index] || Infinity, path.length);
  const next = { ...s, lastLight: { ...r, active: undefined, book, records } };
  if (!fresh) return next;
  const fullFirstTime = book[index] === 7 && old !== 7;
  const gainedIntellect = fullFirstTime && s.stats.intellect < 100 ? 1 : 0;
  if (r.refit === 'bacta' || gainedIntellect > 0) {
    next.stats = {
      ...s.stats,
      morale:
        r.refit === 'bacta' ? Math.min(100, s.stats.morale + count(fresh)) : s.stats.morale,
      intellect: Math.min(100, s.stats.intellect + gainedIntellect),
    };
  }
  next.credits += count(fresh) * 40;
  next.peakCredits = Math.max(next.peakCredits, next.credits);
  const who = mission.people
    .filter((_, i) => fresh & (1 << i))
    .map((name) => name.split(' · ')[0])
    .join(', ');
  return record(
    next,
    'Last Light · ' + mission.world,
    'I brought home ' +
      who +
      '. +' +
      count(fresh) * 40 +
      ' cr' +
      (gainedIntellect ? ' · +1 intellect' : '') +
      '. ' +
      (book[index] === 7 ? mission.after : 'There are still voices on the channel.'),
  );
}
