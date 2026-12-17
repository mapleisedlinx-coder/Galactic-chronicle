import type { CharacterState } from './types';
import { addNews, bound, forkWorld, hash, seeded } from './livingWorld';
import { makeUniqueChronicleId } from './chronicleIds';

export type FlightMode = 'pilot' | 'guide' | 'crew';
export type FlightChoice = 0 | 1;
export type Paint = 'Pearl' | 'Solar' | 'Aurora' | 'Eclipse';
export const paints: Paint[] = ['Pearl', 'Solar', 'Aurora', 'Eclipse'];

export interface FlightLog {
  flights: number;
  rescues: number;
  year: number;
  choices: FlightChoice[];
  best: number;
  gold: number;
  streak: number;
  callsign: string;
  paint: Paint;
  ending?: string;
  last: string;
  lastScore: number;
}
export interface Transmission {
  title: string;
  location: string;
  message: string;
  discovery: string;
  options: [string, string];
  perks: [string, string];
  replies: [string, string];
}
export interface Beacon {
  at: number;
  lane: number;
  hazard: number | null;
  pod: number | null;
  bonus: boolean;
}
export interface Course {
  id: string;
  index: number;
  palette: number;
  speaker: string;
  story: Transmission;
  rows: Beacon[];
  duration: number;
  shields: number;
  reach: number;
  required: number;
  practice: boolean;
  bonus: number;
}
export interface Flight {
  time: number;
  x: number;
  target: number;
  shields: number;
  chain: number;
  longest: number;
  caught: number;
  rescued: number;
  pickup: number;
  score: number;
  passed: number;
  done: boolean;
  pulse: number;
  hit: number;
}
export const lanes = [0.17, 0.5, 0.83];
export const laneOf = (x: number) => (x < 1 / 3 ? 0 : x > 2 / 3 ? 2 : 1);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const emptyLog = (): FlightLog => ({
  flights: 0,
  rescues: 0,
  year: -Infinity,
  choices: [],
  best: 0,
  gold: 0,
  streak: 0,
  callsign: '',
  paint: 'Pearl',
  last: '',
  lastScore: 0,
});
export function flightBlocked(s: CharacterState) {
  return (
    !s.alive ||
    !!(
      s.prison ||
      s.pendingEventId ||
      s.pendingTransitionId ||
      s.pendingCareerMilestoneId ||
      s.pendingPromotionOffer ||
      s.electionState?.pendingResolution ||
      s.worldStory?.pendingArrival
    )
  );
}

function transmission(
  index: number,
  log: FlightLog,
  home: string,
  playerName: string,
  seed: number,
): Transmission {
  const [publicRoute, clinic, names] = log.choices.map((v) => v === 0);
  const lost = publicRoute ? 'a hundred amateur receivers' : 'a port surveyor';
  const opening = [
    {
      title: 'A voice in the ice',
      location: 'Vesper • Outer rings',
      message: `“I heard a child on an empty frequency. She asked if the lights on ${home} are still on. The ferry she named vanished nineteen years ago.”`,
      discovery:
        'The recording ends with a little girl singing her address. Twelve families are still asleep aboard the ferry Afterlight. Only the nursery radio has power.',
      options: ['Broadcast the song', 'Sell an exclusive search permit'],
      perks: ['Volunteers reinforce your shields', 'Marked signals earn extra points'],
      replies: [
        'All night, strangers repeat the song. Someone out there starts singing back.',
        'The broker pays for silence. By morning a single survey ship has left the docks.',
      ],
    },
    {
      title: 'One battery left',
      location: 'Morrow • Blue hour',
      message: `“We found their trail through ${lost}. Their battery can run the sleepers’ heaters or light a path to the ship. I can’t give them both.”`,
      discovery:
        'A service drone reaches the ferry. The children are wrapped in their parents’ coats. One battery fits either socket.',
      options: ['Restart the heaters', 'Power the landing lights'],
      perks: ['A clinic joins you · wider signal range', 'Landing lights boost gold signals'],
      replies: [
        'The nursery windows thaw. A small hand draws a sun on the glass.',
        'A runway appears in the dark. The port pays for the safe crossing.',
      ],
    },
    {
      title: 'The thirteenth name',
      location: 'Cinder • Dust belt',
      message: `“${clinic ? 'The clinic heard a second heartbeat' : 'One light keeps blinking out of sequence'}. There’s someone in the maintenance pod. Nobody listed them on the manifest.”`,
      discovery:
        'The missing passenger is the engineer. She stayed awake for nineteen years to keep the ferry alive. She asks for one thing. Let her daughter know she stayed.',
      options: ['Find her daughter', 'Give the port her flight recorder'],
      perks: ['A reunion and an escort shield', 'A permanent public record'],
      replies: [
        'Her daughter answers with the second half of the song. She has a little girl of her own now.',
        'The port plays nineteen years of midnight maintenance logs. A dockworker quietly takes down the notice calling her a deserter.',
      ],
    },
    {
      title: 'Bring them home',
      location: home + ' • Final approach',
      message: `“${names ? 'Her daughter is waiting on the roof' : 'Every dockworker is standing outside'}. The ferry can see us. Guide them through the last stretch, ${playerName}.”`,
      discovery: `All twelve families are safe. ${names ? 'Three generations share the same coat on the platform.' : 'The engineer steps off to the sound of the entire dock singing.'} The crew hand you the keys to Afterlight.`,
      options: ['Open a free rescue line', 'Run a passenger service'],
      perks: ['A family legacy · stronger future shields', 'Higher pay on future contracts'],
      replies: [
        'The first new passenger has no luggage and no money. You leave the door open.',
        'You sell the first ticket for one credit. The printed destination is simply “Home”.',
      ],
    },
  ] satisfies Transmission[];
  if (index < 4) return opening[index];
  const calls = [
    [
      'The garden adrift',
      'Juniper • Sunrise',
      'An orchard tug is leaking air. Its seedlings are the last of a submerged island.',
      'The greenhouse lands with a single pear still on the tree.',
      'Plant a public orchard',
      'Deliver to the seed bank',
    ],
    [
      'Lights for the night shift',
      'Umbra • Shadow line',
      'A town on the dark side of a moon has lost its mirrors. Its first sunrise in weeks depends on this flight.',
      'Light spills across the rooftops. A street musician starts playing.',
      'Stay for the festival',
      'Take the mirror contract',
    ],
    [
      'An ocean in transit',
      'Tidemark • Low orbit',
      'A research team is carrying the last sample of a singing ocean. Their coolant is running out.',
      'The first note makes the deck vibrate beneath your feet.',
      'Share the recording',
      'License the discovery',
    ],
    [
      'The long way round',
      'Haven • Far side',
      'A family is stranded on the wrong side of a dust front. Their youngest has never seen the stars.',
      'A face in the window follows your wake all the way to port.',
      'Offer a return trip',
      'Collect the fare',
    ],
  ];
  const [title, location, message, discovery, a, b] = calls[(seed + index) % calls.length];
  return {
    title,
    location,
    message: `“${message}”`,
    discovery,
    options: [a, b],
    perks: ['Local goodwill and morale', 'Extra credits'],
    replies: [
      'The neighborhood puts your name on its flight board.',
      'The harbor office clears payment before you land.',
    ],
  };
}

export function getCourse(s: CharacterState, replay?: number): Course {
  const log = s.afterlight ?? emptyLog();
  const practice = replay != null || log.year === s.currentYear || flightBlocked(s);
  const index =
    replay == null
      ? log.year === s.currentYear
        ? Math.max(0, log.flights - 1)
        : log.flights
      : clamp(Math.floor(replay), 0, Math.max(0, log.flights - 1));
  const seed = s.world?.seed ?? hash(s.id);
  const circle = s.world?.people.filter((p) => p.alive);
  const speaker = circle?.find((p) => p.name === log.callsign)?.name ?? circle?.[0]?.name ?? 'Rin Vale';
  const story = transmission(index, log, s.homeworld, s.name.split(' ')[0], seed);
  const key = `${seed}:afterlight:${index}`;
  const rng = seeded(hash(key));
  const count = [16, 19, 22, 24][Math.min(3, index)];
  const gap = [1.08, 0.96, 0.87, 0.82][Math.min(index, 3)];
  // Cap each lane below the goal so sitting still can never complete a flight.
  const required = Math.ceil(count * (index === 0 ? 0.45 : 0.55));
  const visits = [0, 0, 0];
  let lane = 1;
  const rows: Beacon[] = [];
  for (let i = 0; i < count; i++) {
    const previous = lane;
    if (i > 0) {
      const change = rng();
      lane = change < 0.21 ? lane : lane === 1 ? (rng() < 0.5 ? 0 : 2) : 1;
    }
    if (visits[lane] >= required - 1) lane = visits.indexOf(Math.min(...visits));
    visits[lane]++;
    const other = [0, 1, 2].filter((x) => x !== lane);
    const hazard =
      i >= 2 && rng() < 0.48 + Math.min(index, 3) * 0.075
        ? previous !== lane && rng() < 0.6
          ? previous
          : other[Math.floor(rng() * 2)]
        : null;
    const pod = i % 6 === 3 ? other.find((x) => x !== hazard)! : null;
    rows.push({ at: 2 + i * gap, lane, hazard, pod, bonus: (i + 1) % 5 === 0 });
  }
  const [a, b, c, d] = log.choices;
  const shields =
    3 + Number(index > 0 && a === 0) + Number(index > 2 && c === 0) + Number(index > 3 && d === 0);
  return {
    id: `${s.id}:${s.currentYear}:${index}`,
    index,
    practice,
    palette: index % 4,
    speaker,
    story,
    rows,
    shields,
    reach: index > 1 && b === 0 ? 0.175 : 0.145,
    bonus: (index > 0 && a === 1 ? 30 : 0) + (index > 1 && b === 1 ? 50 : 0),
    duration: rows[count - 1].at + 0.55,
    required,
  };
}
export function newFlight(course: Course): Flight {
  return {
    time: 0,
    x: 0.5,
    target: 0.5,
    shields: course.shields,
    chain: 0,
    longest: 0,
    caught: 0,
    rescued: 0,
    pickup: -5,
    score: 0,
    passed: 0,
    done: false,
    pulse: -5,
    hit: -5,
  };
}
/** Travel in course time. Resolve crossings at their exact time, even on slow frames. */
export function advanceFlight(c: Course, f: Flight, elapsed: number, mode: FlightMode) {
  if (f.done || elapsed <= 0 || !Number.isFinite(elapsed)) return;
  const end = Math.min(c.duration, f.time + elapsed * (mode === 'guide' ? 0.68 : 1));
  function steer(until: number) {
    const row = c.rows[f.passed];
    if (mode === 'crew' && row) f.target = lanes[row.lane];
    const t = until - f.time;
    f.x += (f.target - f.x) * (1 - Math.exp(-12 * t));
    f.time = until;
  }
  while (f.passed < c.rows.length && c.rows[f.passed].at <= end) {
    const row = c.rows[f.passed];
    steer(row.at);
    f.passed++;
    if (Math.abs(f.x - lanes[row.lane]) <= c.reach) {
      f.caught++;
      f.chain++;
      f.pulse = f.time;
      f.longest = Math.max(f.longest, f.chain);
      f.score += 100 + Math.min(5, f.chain - 1) * 15 + (row.bonus ? 100 + c.bonus : 0);
      if (f.chain % 5 === 0) f.shields = Math.min(c.shields, f.shields + 1);
    } else {
      f.chain = 0;
      if (row.pod !== null && Math.abs(f.x - lanes[row.pod]) < 0.14) {
        f.rescued++;
        f.pickup = f.time;
        f.score += 275;
        f.shields = Math.min(c.shields, f.shields + 1);
      } else if (row.hazard !== null && Math.abs(f.x - lanes[row.hazard]) < 0.125) {
        f.shields--;
        f.hit = f.time;
        if (f.shields === 0) {
          f.done = true;
          return;
        }
      }
    }
  }
  steer(end);
  f.done = end >= c.duration;
}
export function result(c: Course, f: Flight, mode: FlightMode) {
  const success = f.done && f.shields > 0 && f.caught >= c.required && f.passed === c.rows.length;
  const gold =
    mode !== 'crew' &&
    success &&
    f.caught + f.rescued >= Math.ceil(0.9 * c.rows.length) &&
    f.shields === c.shields;
  const silver = mode !== 'crew' && success && f.caught + f.rescued >= Math.ceil(0.72 * c.rows.length);
  return {
    success,
    gold,
    grade: !success
      ? 'Signal lost'
      : mode === 'crew'
        ? 'Crew rescue'
        : gold
          ? 'Gold'
          : silver
            ? 'Silver'
            : 'Bronze',
    points: mode === 'crew' ? 0 : f.score,
  };
}
export function flightReward(
  s: CharacterState,
  c: Course,
  f: Flight,
  mode: FlightMode,
  choice: FlightChoice,
) {
  const r = result(c, f, mode);
  if (!r.success || c.practice) return 0;
  const pay =
    100 +
    Math.floor(r.points / 10) +
    (choice ? 350 : 0) +
    (c.index === 3 ? 550 : 0) +
    (s.afterlight?.choices[3] === 1 ? 100 : 0);
  return s.age < 6 ? 0 : s.age < 17 ? Math.round(pay / 4) : pay;
}
export function unlockedPaint(log?: FlightLog): Paint[] {
  return paints.filter(
    (_, i) =>
      i === 0 ||
      (i === 1 && !!log?.gold) ||
      (i === 2 && !!log?.ending) ||
      (i === 3 && (log?.gold ?? 0) >= 3),
  );
}

export function bankFlight(
  s: CharacterState,
  c: Course,
  f: Flight,
  mode: FlightMode,
  choice: FlightChoice,
  paint: Paint,
) {
  const current = getCourse(s);
  const r = result(c, f, mode);
  if (
    !r.success ||
    c.practice ||
    current.practice ||
    c.id !== current.id ||
    !unlockedPaint(s.afterlight).includes(paint)
  )
    return s;
  const old = s.afterlight ?? emptyLog();
  const choices = c.index < 4 ? [...old.choices, choice] : old.choices;
  const community = choices.filter((x) => x === 0).length;
  const ending =
    c.index === 3
      ? choice === 0
        ? community >= 3
          ? 'The open sky'
          : 'A second chance'
        : community >= 2
          ? 'A line between worlds'
          : 'The night express'
      : old.ending;
  const endingText: Record<string, string> = {
    'The open sky': 'By morning, the volunteer crews have painted the nursery sun on a dozen hulls.',
    'A second chance': 'You sell the exclusive routes to fund a berth for anyone who needs one.',
    'A line between worlds': 'Every paying passenger sponsors a family looking for a way home.',
    'The night express':
      'Years later, children still sing the address from that first call when the cabin lights dim.',
  };
  const gain = flightReward(s, c, f, mode, choice);
  const log: FlightLog = {
    flights: c.index + 1,
    rescues: old.rescues + f.rescued,
    year: s.currentYear,
    choices,
    gold: old.gold + Number(r.gold),
    best: Math.max(old.best, r.points),
    streak: Math.max(old.streak, mode === 'crew' ? 0 : f.longest),
    callsign: c.speaker,
    paint,
    ...(ending ? { ending } : {}),
    last:
      c.story.replies[choice] +
      (c.index === 3 && ending ? ' ' + endingText[ending] : '') +
      (f.rescued
        ? ` ${f.rescued === 1 ? 'One stranded pilot is' : f.rescued + ' stranded pilots are'} back home because you left the signal path.`
        : ''),
    lastScore: r.points,
  };
  const credits = s.credits + gain;
  const title = `Afterlight · ${c.story.title}`;
  const body = `${c.story.options[choice]}. ${log.last} ${r.grade}${gain ? ' · +' + gain + ' cr' : ''}${c.index === 3 ? ' · ' + ending : ''}`;
  const chronicle = [
    {
      id: makeUniqueChronicleId('afterlight', s.currentYear, s.chronicle, s.age),
      type: 'life' as const,
      year: s.currentYear,
      age: s.age,
      title,
      body,
    },
    ...s.chronicle,
  ].slice(0, 120);
  const next: CharacterState = {
    ...s,
    chronicle,
    afterlight: log,
    credits,
    peakCredits: Math.max(s.peakCredits, credits),
    stats: { ...s.stats, morale: bound(s.stats.morale + (choice ? 2 : 6)) },
  };
  if (s.world) {
    const w = forkWorld(s);
    if (log.rescues >= 5 && old.rescues < 5) w.badges.push('Guardian of the Drift');
    const pilot = w.people.find((p) => p.name === c.speaker && p.alive);
    if (pilot) {
      pilot.bond = bound(pilot.bond + (choice ? 2 : 8));
      pilot.grudge = bound(pilot.grudge - (choice ? 1 : 7));
      next.relationships = s.relationships.map((p) =>
        p.id === pilot.id ? { ...p, affinity: pilot.bond } : p,
      );
    }
    const trait = choice ? 1 : 0;
    w.traits[trait] = Math.min(10, w.traits[trait] + 1);
    if (!choice) w.votes = bound(w.votes + 3);
    if (c.index === 3) {
      if (!w.finds.includes('Afterlight · Nursery radio')) w.finds.push('Afterlight · Nursery radio');
      w.badges.push(ending!);
    }
    addNews(w, s.currentYear, `${title} · ${log.last}`);
    next.world = w;
  }
  return next;
}
