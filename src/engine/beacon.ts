import { spendActionPoint } from './actionPoints';
import {
  MAX_MILITARY_DEPLOYMENTS_PER_YEAR,
  classifyMilitaryCareer,
  ensureMilitaryCombatState,
} from './military/rules';
import { ensureMilitarySquadmates } from './military/squad';
import { getAvailableMilitaryDeployments } from './military/deployments';
import { remember } from './homecoming';
import { mailLocked } from './letters';
import { triggerCourtMartialNotice } from './recoveryArcs';
import type {
  CharacterState as Life,
  GameCatalog,
  JobData,
  MilitaryBattleSession,
  MilitaryDeploymentOption,
  MilitaryKiaMemorial,
  MilitaryTheater,
} from './types';

export type Order = 'guard' | 'break' | 'command' | 'seize';
export interface Beacon {
  planet: string;
  place: string;
  stage: number;
  sorties: number;
  rescued: number;
  fuel: number;
  ammo: number;
  last: string;
  trained?: number;
  exam?: number;
  qualified?: boolean;
  finished?: number;
  returned?: boolean;
}
export type BeaconTicket = { order: Order; stage: number; sorties: number; year: number };
const integer = (n: unknown, max = 999999): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= max;
const year = (n: unknown): n is number => Number.isSafeInteger(n);
export function readBeacon(v?: Beacon): Beacon | undefined {
  if (
    !v ||
    !integer(v.stage, 3) ||
    !integer(v.sorties) ||
    v.sorties < v.stage ||
    !integer(v.rescued, v.stage * 12) ||
    !integer(v.fuel, 6) ||
    !integer(v.ammo, 6) ||
    typeof v.planet !== 'string' ||
    typeof v.place !== 'string' ||
    typeof v.last !== 'string' ||
    (v.stage === 3 && !year(v.finished))
  )
    return;
  return {
    planet: v.planet,
    place: v.place.slice(0, 100),
    last: v.last.slice(0, 500),
    stage: v.stage,
    sorties: v.sorties,
    rescued: v.rescued,
    fuel: v.fuel,
    ammo: v.ammo,
    trained: year(v.trained) ? v.trained : undefined,
    exam: year(v.exam) ? v.exam : undefined,
    qualified: v.qualified === true,
    finished: v.stage === 3 ? v.finished : undefined,
    returned: v.returned === true,
  };
}

// Authority comes from the current posting, never an old high-water mark.
export function commandRole(job: JobData) {
  const t = job.rankTier;
  const name = job.title + ' ' + job.rankLabel;
  if (/grand admiral|first admiral|high commander|supreme commander/i.test(name) || t >= 14)
    return ['Grand Admiral', 'Divert the sector reserve', 8, 12, 12] as const;
  if (/admiral/i.test(name) || (t >= 10 && classifyMilitaryCareer(job) === 'navy'))
    return ['Admiral', 'Split the blockade fleet', 9, 6, 11] as const;
  if (/general/i.test(job.title) || t >= 11)
    return ['General', 'Open a second landing zone', 8, 7, 11] as const;
  if (/commander/i.test(job.title) || t >= 8)
    return ['Commander', 'Synchronize both fronts', 6, 7, 10] as const;
  if (/captain/i.test(job.title) || t >= 5)
    return ['Captain', 'Hold a casualty reserve', 2, 10, 10] as const;
  if (/sergeant/i.test(job.title) || t >= 3)
    return ['Sergeant', 'Rotate cover teams', 4, 6, 9] as const;
  if (t >= 2 || /trooper|soldier|pilot/i.test(job.title))
    return ['Trooper', 'Guide the stretcher team', 3, 4, 8] as const;
  return ['Recruit', 'Run the evacuation drill', 1, 3, 8] as const;
}
export const chapters = [
  {
    title: 'A voice in the static',
    space: 'Run the blockade',
    ground: 'Secure the landing field',
    story:
      'Eight navigation beacons have gone dark. A mechanic named Sen is tapping on the ninth with a spanner. Three groups of twelve are still alive.',
  },
  {
    title: 'The empty shuttle',
    space: 'Escort the hospital ship',
    ground: 'Break the depot siege',
    story:
      'A shuttle comes back empty. Someone has removed the seats to fit stretchers. Sen wants to know if the wounded go first.',
  },
  {
    title: 'One last light',
    space: 'Hold the orbital corridor',
    ground: 'Extract the last convoy',
    story:
      'Sen has to stay behind to switch off the beacon by hand. A seat on the last shuttle is going empty unless you can hold the line.',
  },
];
export function openBeacon(s: Life, c: GameCatalog): Life {
  const job = c.jobs.find((j) => j.id === 'cw_rep_naval_captain');
  if (!job || s.eraId !== 'clone_wars') return s;
  const next = {
    ...s,
    factionId: job.faction,
    currentJobId: job.id,
    highestRankTier: job.rankTier,
    actionsRemaining: Math.max(3, s.actionsRemaining),
    credits: Math.max(4000, s.credits),
    stats: { ...s.stats, combat: 76, intellect: 78, health: 95 },
  };
  const planet = c.planets.find((p) => p.id === 'ryloth');
  if (!planet) return s;
  return {
    ...next,
    beacon: initialBeacon(planet.id, planet.name),
    militaryCombat: {
      ...ensureMilitaryCombatState(s.militaryCombat),
      squadmates: ensureMilitarySquadmates(next),
    },
  };
}
function initialBeacon(planet: string, place: string): Beacon {
  return { planet, place, stage: 0, sorties: 0, rescued: 0, fuel: 5, ammo: 5, last: '' };
}

export function beaconBrief(s: Life, c: GameCatalog) {
  const job = c.jobs.find((j) => j.id === s.currentJobId);
  const branch = classifyMilitaryCareer(job);
  if (!branch || !job || s.age < 16 || s.retirement) return;
  const theater: MilitaryTheater =
    branch === 'army' || (branch === 'combined' && s.beacon?.stage === 1) ? 'ground' : 'space';
  const template = getAvailableMilitaryDeployments(s, c, theater)[0];
  if (!template) return;
  const planet = c.planets.find((p) => p.id === (template.targetPlanetId ?? s.currentPlanetId));
  if (!planet && !s.beacon) return;
  const b = s.beacon ?? initialBeacon(planet!.id, planet!.name);
  const [rank, special, atk, def, seats] = commandRole(job);
  const stage = chapters[b.stage];
  const mc = ensureMilitaryCombatState(s.militaryCombat);
  const squad = ensureMilitarySquadmates(s);
  const ready = squad.filter((v) => v.status === 'ready');
  const trust = ready.length
    ? Math.round(ready.reduce((n, p) => n + p.trust, 0) / ready.length)
    : 0;
  const offDuty = mailLocked(s, 16)
    ? 'Resolve the current decision first'
    : s.pendingCourtMartial
      ? 'Answer the court-martial in Assets → Wealth'
      : !s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1
        ? 'No actions left this year'
        : '';
  const hold =
    offDuty ||
    (mc.deploymentsUsedThisYear >= MAX_MILITARY_DEPLOYMENTS_PER_YEAR
      ? 'Both deployments used. Advance a year for supplies.'
      : '');
  function plan(
    id: Order,
    label: string,
    fuel: number,
    ammo: number,
    attack: number,
    defense: number,
    capacity: number,
    lock = '',
  ) {
    const blocked = !stage
      ? 'Campaign complete'
      : hold ||
        lock ||
        (b.fuel < fuel || b.ammo < ammo ? 'Short of supplies. Advance a year.' : '');
    const ticket: BeaconTicket = {
      order: id,
      stage: b.stage,
      sorties: b.sorties,
      year: s.currentYear,
    };
    const title = stage?.[theater] ?? 'Campaign complete';
    const deployment: MilitaryDeploymentOption = {
      ...template,
      id: 'beacon_' + b.stage + '_' + b.sorties + '_' + id,
      beacon: ticket,
      targetPlanetId: b.planet,
      locationName: b.place,
      title,
      briefing: stage?.story + ' ' + label + ' · ' + capacity + ' seats on victory.',
      enemyIntegrity: template.enemyIntegrity + b.stage * 8,
      enemyPower: template.enemyPower + b.stage * 3,
      // Relief operations influence a matching siege but never seize the planet.
      difficulty: b.stage === 2 ? 'elite' : b.stage === 1 ? 'veteran' : 'standard',
    };
    return { id, label, fuel, ammo, attack, defense, capacity, blocked, deployment };
  }
  const plans = [
    plan(
      'guard',
      theater === 'space' ? 'Screen the shuttles' : 'Cover the wounded',
      2,
      1,
      0,
      6,
      12,
    ),
    plan(
      'break',
      theater === 'space' ? 'Punch through the picket' : 'Rush the gate',
      1,
      2,
      9,
      0,
      7,
    ),
    plan(
      'command',
      special,
      1,
      1,
      atk + (b.qualified ? 3 : 0),
      def,
      seats,
      !ready.length
        ? 'No one fit for duty'
        : trust < 40
          ? 'Crew refuses. Train together to rebuild trust.'
          : '',
    ),
    ...(b.stage === 1 ? [plan('seize', 'Seize the civilian shuttle', 0, 0, 12, 8, 0)] : []),
  ];
  return { b, rank, plans, stage, trust, squad, offDuty, theater };
}

export function currentPlan(s: Life, c: GameCatalog, d: MilitaryDeploymentOption) {
  const t = d.beacon,
    brief = beaconBrief(s, c);
  if (
    !t ||
    !brief ||
    t.year !== s.currentYear ||
    brief.b.stage !== t.stage ||
    brief.b.sorties !== t.sorties
  )
    return;
  const plan = brief.plans.find((p) => p.id === t.order);
  return plan &&
    !plan.blocked &&
    d.id === plan.deployment.id &&
    d.targetPlanetId === brief.b.planet &&
    d.theater === brief.theater
    ? plan
    : undefined;
}
export function drill(s: Life, c: GameCatalog, id: string): Life {
  const brief = beaconBrief(s, c);
  if (!brief || brief.offDuty || brief.b.trained === s.currentYear || brief.b.stage === 3) return s;
  const member = brief.squad.find((v) => v.id === id && v.status === 'ready');
  if (!member) return s;
  const ap = spendActionPoint(s, `beacon:drill:${id}`);
  if (!ap.allowed) return s;
  const { b } = brief;
  const next = {
    ...ap.state,
    militaryCombat: {
      ...ensureMilitaryCombatState(s.militaryCombat),
      squadmates: brief.squad.map((v) =>
        v.id === id ? { ...v, trust: Math.min(100, v.trust + 15) } : v,
      ),
    },
    beacon: {
      ...b,
      trained: s.currentYear,
      fuel: Math.min(6, b.fuel + 1),
      ammo: Math.min(6, b.ammo + 1),
      last:
        member.name +
        ' shows you how to recover a drifting supply pod. You finish the shift together.',
    },
  };
  return next;
}
export function takeExam(s: Life, c: GameCatalog, answer: 'signal' | 'burn'): Life {
  const brief = beaconBrief(s, c);
  if (
    !brief ||
    brief.offDuty ||
    brief.b.exam === s.currentYear ||
    brief.b.qualified ||
    brief.b.stage === 3
  )
    return s;
  const ap = spendActionPoint(s, 'beacon:exam');
  if (!ap.allowed) return s;
  const pass = answer === 'signal';
  const last = pass
    ? 'Flight control confirms all twelve transponders. Field qualification earned. Your rank order gains 3 attack.'
    : 'The rescue tug follows the flare into an empty lane. Check the transponder codes next year.';
  return {
    ...ap.state,
    promotionMerit: pass ? Math.min(100, (s.promotionMerit ?? 0) + 5) : s.promotionMerit,
    beacon: { ...brief.b, exam: s.currentYear, qualified: pass, last },
  };
}
export function settleBeacon(
  before: Life,
  after: Life,
  c: GameCatalog,
  session: MilitaryBattleSession,
): Life {
  const brief = beaconBrief(before, c),
    plan = currentPlan(before, c, session.deployment);
  if (!brief || !plan) return after;
  const { b } = brief;
  const win = session.outcome === 'victory',
    stage = b.stage + Number(win);
  const saved = win ? plan.capacity : 0,
    rescued = b.rescued + saved;
  const seized = plan.id === 'seize';
  const wing = after.militaryCombat?.squadmates?.find((v) => v.id === session.wing);
  const witness = wing
    ? wing.name +
      (wing.status === 'kia'
        ? ' never made it back. '
        : wing.status === 'wounded'
          ? ' is in recovery. '
          : ' signs the log. ')
    : '';
  const recap =
    stage === 3
      ? rescued === 36
        ? 'All 36 made it. Sen hands you a spanner still warm from the beacon.'
        : saved === 12
          ? 'Sen steps off the ramp and reads out the missing names.'
          : 'Sen’s spanner keeps tapping long after the shuttle lifts off.'
      : win
        ? chapters[b.stage].title + ' · ' + saved + ' of 12 aboard.'
        : 'The convoy fell back. The same group is still waiting.';
  const last =
    witness + recap + (seized ? ' The crew submitted the flight log to a tribunal.' : '');
  const updated: Beacon = {
    ...b,
    stage,
    rescued,
    sorties: b.sorties + 1,
    fuel: b.fuel - plan.fuel,
    ammo: b.ammo - plan.ammo,
    last,
    finished: stage === 3 ? before.currentYear : undefined,
  };
  let next: Life = { ...after, beacon: updated };
  if (seized) {
    next = triggerCourtMartialNotice(
      next,
      c,
      'Seizure of a marked civilian transport at ' + b.place,
    );
    next = {
      ...next,
      militaryCombat: {
        ...next.militaryCombat!,
        squadmates: ensureMilitarySquadmates(next).map((v) =>
          v.status === 'kia' ? v : { ...v, trust: Math.max(0, v.trust - 20) },
        ),
      },
    };
  }
  if (stage === 3) {
    next = remember(next, 'The Ninth Beacon · ' + b.place, rescued + ' of 36 rescued. ' + last);
    const h = next.homecoming!;
    next = {
      ...next,
      homecoming: { ...h, standing: Math.min(100, h.standing + Math.floor(rescued / 6)) },
    };
  }
  return next;
}
export function advanceBeacon(s: Life): Life {
  const b = s.beacon;
  if (!b) return s;
  if (b.stage < 3)
    return { ...s, beacon: { ...b, fuel: Math.min(6, b.fuel + 2), ammo: Math.min(6, b.ammo + 2) } };
  if (!s.alive || b.returned || b.finished === undefined || s.currentYear < b.finished + 5)
    return s;
  const last =
    b.rescued === 36
      ? 'Sen has rebuilt the ninth beacon as a school radio. Thirty-six voices call your name.'
      : 'A roll of ' +
        b.rescued +
        ' names arrives from ' +
        b.place +
        '. A child has drawn stars in the empty spaces.';
  return remember(
    { ...s, beacon: { ...b, returned: true, last } },
    'Five years after the last flight',
    last,
  );
}

export const memorialId = (m: MilitaryKiaMemorial) =>
  JSON.stringify([m.squadmateId, m.year, m.name, m.battleTitle, m.toursCompleted]);
export function salute(s: Life, key: string): Life {
  const mc = ensureMilitaryCombatState(s.militaryCombat);
  const fallen = mc.kiaMemorials?.find((m) => memorialId(m) === key);
  if (!fallen || fallen.honored || mailLocked(s, 16)) return s;
  const title = 'Last watch · ' + fallen.name;
  const text =
    fallen.locationName +
    ' · ' +
    fallen.toursCompleted +
    ' tours. You leave a place open at dinner. When the watch changes, the whole crew stands.';
  return remember(
    {
      ...s,
      militaryCombat: {
        ...mc,
        kiaMemorials: mc.kiaMemorials!.map((m) =>
          memorialId(m) === key ? { ...m, honored: true } : m,
        ),
      },
    },
    title,
    text,
  );
}
