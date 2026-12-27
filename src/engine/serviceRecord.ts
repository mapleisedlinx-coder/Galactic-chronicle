import { prependChronicle } from './chronicle/entries';
import { isOutOfActions, scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { benefit } from './lastLight';
import { getDestinyBonuses } from './destinies';
import { earned, markObjective } from './legendStories';
import { makeUniqueChronicleId } from './chronicleIds';
import { classifyMilitaryCareer, ensureMilitaryCombatState } from './military/rules';
import { ensureMilitarySquadmates } from './military/squad';
import type { CharacterState, JobData } from './types';

export type Lead = 0 | 1 | 2;
export const leads = [0, 1, 2] as const;
export const staff = [
  {
    name: 'Nia Sol',
    role: 'Personnel',
    ribbon: 'Hearth',
    ending: 'Your team starts a relief fund. The first donation comes from a recruit you helped.',
  },
  {
    name: 'Tev Orin',
    role: 'Logistics',
    ribbon: 'Wayfinder',
    ending:
      'The quartermasters adopt your schedule across the sector. Tev insists on listing every clerk by name.',
  },
  {
    name: 'Ivo Renn',
    role: 'Liaison',
    ribbon: 'Concord',
    ending: 'Civilian delegates ask your unit to stay. Ivo frames the invitation in the mess.',
  },
] as const;
export interface ServiceRecord {
  postings: number;
  year: number;
  trust: [number, number, number];
  votes: Lead[];
  ribbons: [number, number, number];
  last: string;
  lastBranch: string;
}
// Drop only the unsupported record if an imported backup contains malformed tour data.
export function restoreServiceRecord(value?: ServiceRecord): ServiceRecord | undefined {
  if (!value) return;
  const counts = (v: unknown): v is number[] =>
    Array.isArray(v) && v.length === 3 && v.every((n) => Number.isSafeInteger(n) && n >= 0);
  if (
    Number.isSafeInteger(value.postings) &&
    value.postings >= 0 &&
    Number.isSafeInteger(value.year) &&
    counts(value.trust) &&
    value.trust.every((n) => n <= 3) &&
    counts(value.ribbons) &&
    Array.isArray(value.votes) &&
    value.votes.length === value.postings % 3 &&
    value.votes.every((v) => leads.includes(v)) &&
    typeof value.last === 'string' &&
    ['army', 'navy', 'combined'].includes(value.lastBranch)
  )
    return value;
}
type Brief = [string, string, string, string, string, [string, string, string]];
interface Tour {
  name: string;
  brief: Brief[];
}
const tours: Tour[] = [
  {
    name: 'The last crossing',
    brief: [
      [
        'A troubled homecoming',
        'Your transport has one empty cabin. A separated family, a port relief team and a civilian observer all need it.',
        'Reunite the family',
        'Bring the relief team',
        'Invite the observer',
        [
          'A boy saves you the window seat on the way back.',
          'By midnight the relief team has cleared the arrivals hall.',
          'The observer publishes the first unedited account of the crossing.',
        ],
      ],
      [
        'The waiting room',
        'A storm closes the port. Hundreds of travelers are sleeping on the tile.',
        'Open crew quarters',
        'Arrange extra ferries',
        'Set up a family hotline',
        [
          'The crew sleeps in shifts. A family leaves you a folded paper boat.',
          'Tev finds two captains who grew up on this route. Both agree to a final run.',
          'A grandmother hears her grandson’s voice for the first time in weeks.',
        ],
      ],
      [
        'The final passenger',
        'The last child off the ferry has no papers. Three people recognize her.',
        'Stay until dawn with her',
        'Recover the passenger log',
        'Reach the island council',
        [
          'At sunrise she points to her father in the crowd.',
          'A faded ticket stub leads Tev to her aunt.',
          'The council recognizes her school pin and locates her parents.',
        ],
      ],
    ],
  },
  {
    name: 'The quiet watch',
    brief: [
      [
        'A week without mail',
        'Messages from home have stopped reaching your unit. Nobody wants to admit how much it hurts.',
        'Organize a story night',
        'Trace the mail backlog',
        'Ask a local station for airtime',
        [
          'Nia tells a story about her first day. Even the night shift stays to listen.',
          'Tev finds an entire crate of birthday letters under a customs seal.',
          'The station gives each family thirty seconds. A newborn takes up the first slot.',
        ],
      ],
      [
        'The unsent letter',
        'A cadet has been hiding a rejection from the academy. Their family thinks they got in.',
        'Take them on as a mentee',
        'Find an apprenticeship',
        'Help them call home',
        [
          'You find the cadet at your door before breakfast with a list of questions.',
          'The port offers them a paid berth. Tev signs as their reference.',
          'Their father asks when they can come home for dinner.',
        ],
      ],
      [
        'An empty seat',
        'Your unit gets one extra seat on the holiday shuttle.',
        'Reward the longest wait',
        'Run a fair draw',
        'Send a local volunteer',
        [
          'A clerk sees the ocean again after seven years away.',
          'The winner pulls a second name and gives up their seat.',
          'The volunteer returns with a whole choir for the next holiday.',
        ],
      ],
    ],
  },
  {
    name: 'A city in winter',
    brief: [
      [
        'The first frost',
        'Snow is piling up inside an unfinished settlement. The mayor asks where to send volunteers first.',
        'Staff the shelter',
        'Organize a supply exchange',
        'Open a town meeting',
        [
          'Nia gives up her bunk and spends the night reading to the youngest arrivals.',
          'A crate of blankets changes hands for six hours of carpentry.',
          'The residents mark every vacant room on a hand-drawn map.',
        ],
      ],
      [
        'A borrowed hall',
        'The only warm hall doubles as a school and a clinic. Both need the space tomorrow.',
        'Host lessons in the mess',
        'Arrange a split schedule',
        'Invite families to decide',
        [
          'By lunch, the children know every cook by name.',
          'Tev finds time for both groups and a half hour for choir practice.',
          'The parents offer to host small classes at home.',
        ],
      ],
      [
        'Lights in the valley',
        'Power returns just before the town festival. The residents ask you to name the new square.',
        'Honor the volunteers',
        'Remember the builders',
        'Hold a town vote',
        [
          'The sign ends up too small for all the names.',
          'The first mason lays the final stone.',
          'The winning name is simply Warm Place. Nobody asks for a recount.',
        ],
      ],
    ],
  },
];
const echoes = [
  'Your crew volunteers to work an extra shift after you put people first.',
  'Tev’s careful records save you a day of paperwork.',
  'Residents remember you gave them a voice. They bring help.',
];
const fresh = (): ServiceRecord => ({
  postings: 0,
  year: -Infinity,
  trust: [0, 0, 0],
  votes: [],
  ribbons: [0, 0, 0],
  last: '',
  lastBranch: '',
});
// The same three billets appear in combat and between deployments.
// While an officer is unavailable their desk is covered by a relief officer.
export function dutyRoster(s: CharacterState) {
  const squad = ensureMilitarySquadmates(s);
  return leads.map(i => squad[i].status === 'ready' ? squad[i].name : 'Relief officer');
}
function dutyText(line: string, roster: string[]) {
  return line.replace(/\b(Nia|Tev|Ivo)\b/g, (name) => {
    const person = roster[staff.findIndex(v => v.name.startsWith(name + ' '))];
    return person === 'Relief officer' ? 'The relief officer' : person.split(' ')[0];
  });
}

export function serviceBrief(s: CharacterState, job: JobData | null | undefined) {
  const branch = classifyMilitaryCareer(job);
  if (!job || !branch || job.id !== s.currentJobId) return null;
  const log = s.serviceRecord ?? fresh();
  const n = Math.floor(log.postings / 3),
    step = log.postings % 3;
  const tour = tours[n % tours.length];
  const [title, body, a, b, c, replies] = tour.brief[step];
  const options = [a, b, c];
  const mc = ensureMilitaryCombatState(s.militaryCombat);
  const used = log.year === s.currentYear;
  const blocked = used
    ? 'Assignment logged. Return next year.'
    : !s.alive || s.prison || s.retirement
      ? 'Unavailable while off duty.'
      : s.pendingEventId ||
          s.pendingPromotionOffer ||
          s.pendingTransitionId ||
          s.pendingCareerMilestoneId ||
          s.electionState?.pendingResolution ||
          s.worldStory?.pendingArrival
        ? 'Resolve the pending decision first.'
        : isOutOfActions(s)
          ? 'You need one action.'
          : '';
  const location = {
    navy: ['Orbital ferry', 'Outer patrol', 'Ice moon station'],
    army: ['Valley depot', 'Frontier post', 'North settlement'],
    combined: ['Joint transport', 'Sector command', 'Polar district'],
  }[branch][n % tours.length];
  const bonus = mc.deploymentsUsedThisYear > 0 ? 2 : 0;
  const choices = leads.map((i) => {
    const trusted = log.trust[i] >= 2;
    const merit = Math.max(
      0,
      Math.min(
        100 - (s.promotionMerit ?? 0),
        (i === 2 ? 8 : 4) +
          bonus +
          Number(benefit(s, 2)) +
          getDestinyBonuses(s).serviceMeritBonus +
          (earned(s, 'rescue') ? 2 : 0) +
          (trusted ? 2 : 0) +
          Number(log.ribbons[i] > 0),
      ),
    );
    const morale = Math.max(0, Math.min(100 - s.stats.morale, i === 0 ? 8 : 2));
    const credits = i === 1 ? Math.min(1200, 150 + job.rankTier * 50) : 0;
    return { i, label: options[i], merit, morale, credits, trusted };
  });
  const previous = log.votes.at(-1);
  const roster = dutyRoster(s);
  return {
    location,
    branch,
    log,
    step,
    n,
    tour: tour.name,
    title,
    body,
    replies: replies.map(line => dutyText(line, roster)),
    roster,
    choices,
    used,
    blocked,
    bonus,
    echo: previous == null ? '' : dutyText(echoes[previous], roster),
  };
}

export function serve(s: CharacterState, job: JobData | null | undefined, i: Lead) {
  const brief = serviceBrief(s, job);
  if (!brief || brief.blocked || !leads.includes(i)) return s;
  const { log, choices, branch, step } = brief;
  const { label, credits, merit, morale } = choices[i];
  const votes = [...log.votes, i];
  const trust: ServiceRecord['trust'] = [...log.trust];
  trust[i] = Math.min(3, trust[i] + 1);
  const ribbons: ServiceRecord['ribbons'] = [...log.ribbons];
  // Majority wins. If three leads share a tour, the final decision breaks the tie.
  const winner = leads.find((j) => votes.filter((v) => v === j).length >= 2) ?? i;
  const complete = step === 2;
  if (complete) ribbons[winner]++;
  const award = complete ? staff[winner] : null;

  const last = `${brief.roster[i]} · ${label}. ${brief.replies[i]} +${merit} merit · +${morale} morale${credits ? ' · +' + credits + ' cr' : ''}${award ? ' · ' + award.ribbon + ' ribbon. ' + dutyText(award.ending, brief.roster) : ''}`;
  const serviceRecord: ServiceRecord = {
    postings: log.postings + 1,
    year: s.currentYear,
    trust,
    votes: complete ? [] : votes,
    ribbons,
    last,
    lastBranch: branch,
  };
  const entry = {
    id: makeUniqueChronicleId('service', s.currentYear, s.chronicle, s.age),
    type: 'career' as const,
    age: s.age,
    year: s.currentYear,
    title: `${brief.tour} · ${brief.title}`,
    body: last,
  };
  const ap = spendActionPoint(s, `service_record:${branch}`);
  if (!ap.allowed) return s;
  const scaledCredits = scaleRewardByMultiplier(credits, ap.multiplier);
  const scaledMerit = scaleRewardByMultiplier(merit, ap.multiplier);
  const scaledMorale = scaleRewardByMultiplier(morale, ap.multiplier);
  return {
    ...markObjective(ap.state,'rescue'),
    serviceRecord,
    stats: { ...ap.state.stats, morale: ap.state.stats.morale + scaledMorale },
    promotionMerit: (s.promotionMerit ?? 0) + scaledMerit,
    credits: s.credits + scaledCredits,
    peakCredits: Math.max(s.peakCredits, s.credits + scaledCredits),
    chronicle: prependChronicle(entry, s.chronicle),
  };
}
