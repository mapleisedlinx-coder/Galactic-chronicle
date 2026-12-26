import { spendActionPoint } from './actionPoints';
import { getJobById } from './catalogIndex';
import { makeUniqueChronicleId } from './chronicleIds';
import { clampInteger } from './limits';
import { checkPromotionEligibility, promoteCharacter } from './simulation/promotions';
import { applyScaledStatMods } from './statGrowth';
import type {
  CharacterState,
  GameCatalog,
  JobData,
  RelationshipRecord,
} from './types';

export type WorkplaceArcId =
  | 'credit_theft'
  | 'midnight_audit'
  | 'mentor_wing'
  | 'crew_pact'
  | 'rival_wager'
  | 'whistleblower_ledger';

export type WorkplaceChoiceId = 'bold' | 'collaborate' | 'cautious';
export type WorkplaceReputationStyle = 'Principled' | 'Team Player' | 'Cutthroat' | 'High-Flyer';
export type PromotionReviewApproach = 'record' | 'negotiate' | 'mandate';

export interface ActiveWorkplaceArc {
  id: WorkplaceArcId;
  jobId: string;
  jobTitle: string;
  startedYear: number;
  startedAge: number;
  decidedYear?: number;
  stage: 'decide' | 'consequence';
  choice?: WorkplaceChoiceId;
  counterpartId?: string;
  counterpartName: string;
  counterpartRole: 'Boss' | 'Coworker' | 'Rival';
}

export type WorkReply = 'crew' | 'deal' | 'name';
export interface WorkEnding {
  action: WorkReply;
  age: number;
  year: number;
  ending: string;
  used?: boolean;
}

export interface WorkplaceMemory {
  counterpartId?: string;
  counterpartName?: string;
  reply?: WorkEnding;
  id: WorkplaceArcId;
  title: string;
  year: number;
  age: number;
  jobTitle: string;
  outcome: string;
  reputationTag: WorkplaceReputationStyle;
}

export interface WorkplaceState {
  salaryBonusPct: number;
  lastRaiseYear?: number;
  lastSupportYear?: number;
  lastSalaryBonusPaidYear?: number;
  activeArc?: ActiveWorkplaceArc | null;
  completedArcIds: WorkplaceArcId[];
  memories: WorkplaceMemory[];
  reputationStyle?: WorkplaceReputationStyle;
  reviewsPassed: number;
}

export interface WorkplaceArcChoiceSpec {
  id: WorkplaceChoiceId;
  label: string;
  detail: string;
  immediateSummary: string;
  followUpOutcome: string;
  reputationTag: WorkplaceReputationStyle;
  meritImmediate: number;
  meritFollowUp: number;
  bondDelta: number;
  moraleDelta: number;
  stressDelta: number;
  creditsFollowUp: number;
  salaryPctFollowUp: number;
  heatDelta?: number;
  repDelta?: number;
}

export interface WorkplaceArcDefinition {
  id: WorkplaceArcId;
  title: string;
  preferredRole: 'Boss' | 'Coworker' | 'Rival';
  setup: string;
  followUpLead: string;
  choices: Record<WorkplaceChoiceId, WorkplaceArcChoiceSpec>;
}

const VALID_ARC_IDS: WorkplaceArcId[] = [
  'credit_theft',
  'midnight_audit',
  'mentor_wing',
  'crew_pact',
  'rival_wager',
  'whistleblower_ledger',
];

const VALID_CHOICES: WorkplaceChoiceId[] = ['bold', 'collaborate', 'cautious'];
const VALID_STYLES: WorkplaceReputationStyle[] = ['Principled', 'Team Player', 'Cutthroat', 'High-Flyer'];

export const WORKPLACE_ARCS: Record<WorkplaceArcId, WorkplaceArcDefinition> = {
  credit_theft: {
    id: 'credit_theft',
    title: 'Stolen Operational Brief',
    preferredRole: 'Rival',
    setup: 'Your rival presented your dispatch plan under their own signature during the morning briefing.',
    followUpLead: 'The sector director pulled the raw holo-timestamps from last year’s briefing.',
    choices: {
      bold: {
        id: 'bold',
        label: 'Confront them before the whole floor',
        detail: 'Free · High merit & standing, heats up the rivalry',
        immediateSummary: 'You put the timestamped holo-ledger on the main table in front of everyone.',
        followUpOutcome: 'Leadership backed your account and docked your rival’s quarterly commendation (+12 merit, +4% raise).',
        reputationTag: 'Cutthroat',
        meritImmediate: 8,
        meritFollowUp: 12,
        bondDelta: -10,
        moraleDelta: 5,
        stressDelta: 6,
        creditsFollowUp: 350,
        salaryPctFollowUp: 4,
      },
      collaborate: {
        id: 'collaborate',
        label: 'Invite them to co-sign the next phase',
        detail: 'Free · Turns tension into an alliance + steady merit',
        immediateSummary: 'You calmly added your annotations and offered to split the follow-up implementation.',
        followUpOutcome: 'Your rival respected the composure and vouched for your leadership (+10 merit, +12 bond).',
        reputationTag: 'Team Player',
        meritImmediate: 5,
        meritFollowUp: 10,
        bondDelta: 12,
        moraleDelta: 6,
        stressDelta: -2,
        creditsFollowUp: 250,
        salaryPctFollowUp: 2,
      },
      cautious: {
        id: 'cautious',
        label: 'Send the signed backup quietly to leadership',
        detail: 'Free · Principled paper trail, low drama',
        immediateSummary: 'You archived the signed logs with your supervisor without causing a scene on deck.',
        followUpOutcome: 'Your supervisor quietly corrected the file and flagged you for the next review board (+14 merit).',
        reputationTag: 'Principled',
        meritImmediate: 6,
        meritFollowUp: 14,
        bondDelta: -4,
        moraleDelta: 3,
        stressDelta: 0,
        creditsFollowUp: 200,
        salaryPctFollowUp: 3,
      },
    },
  },
  midnight_audit: {
    id: 'midnight_audit',
    title: 'The Midnight Manifest Audit',
    preferredRole: 'Coworker',
    setup: 'An external inspector flagged a missing shift authorization on your teammate’s station console.',
    followUpLead: 'The sector compliance bureau issued its final ruling on last year’s audit.',
    choices: {
      bold: {
        id: 'bold',
        label: 'Reconcile the ledger overnight yourself',
        detail: 'Free · Big merit & coworker loyalty, +stress',
        immediateSummary: 'You pulled a double shift rebuilding every manifest signature before the morning bell.',
        followUpOutcome: 'The inspector praised the cleanest ledger in the sector and your teammate owes you one (+14 merit, +400 cr).',
        reputationTag: 'High-Flyer',
        meritImmediate: 9,
        meritFollowUp: 14,
        bondDelta: 12,
        moraleDelta: 4,
        stressDelta: 8,
        creditsFollowUp: 400,
        salaryPctFollowUp: 3,
      },
      collaborate: {
        id: 'collaborate',
        label: 'Fix it side-by-side with your teammate',
        detail: 'Free · Deepens bond & team morale',
        immediateSummary: 'You split the log stacks with your teammate and signed a joint corrective memo.',
        followUpOutcome: 'The shift stayed intact and the crew started routing key tips your way (+10 merit, +14 bond).',
        reputationTag: 'Team Player',
        meritImmediate: 6,
        meritFollowUp: 10,
        bondDelta: 14,
        moraleDelta: 8,
        stressDelta: 2,
        creditsFollowUp: 250,
        salaryPctFollowUp: 2,
      },
      cautious: {
        id: 'cautious',
        label: 'Submit an unvarnished compliance report',
        detail: 'Free · Clean standing & zero heat, cools team bond',
        immediateSummary: 'You filed the discrepancy verbatim to protect the department’s accreditation.',
        followUpOutcome: 'Auditors noted your integrity and placed your name on the fast-track promotion roll (+12 merit, +5 rep).',
        reputationTag: 'Principled',
        meritImmediate: 7,
        meritFollowUp: 12,
        bondDelta: -8,
        moraleDelta: 2,
        stressDelta: -2,
        creditsFollowUp: 300,
        salaryPctFollowUp: 3,
        repDelta: 5,
      },
    },
  },
  mentor_wing: {
    id: 'mentor_wing',
    title: 'Under the Supervisor’s Wing',
    preferredRole: 'Boss',
    setup: 'Your supervisor offered you a high-visibility off-roster brief that could jump your standing ahead of schedule.',
    followUpLead: 'The quarterly board reviewed the off-roster initiative you handled last year.',
    choices: {
      bold: {
        id: 'bold',
        label: 'Take full ownership of the stretch brief',
        detail: 'Free · Major raise & merit upside, +stress',
        immediateSummary: 'You took the lead chair and put your own name on every deadline.',
        followUpOutcome: 'The board greenlit your proposal and approved a permanent pay-band bump (+15 merit, +5% raise).',
        reputationTag: 'High-Flyer',
        meritImmediate: 10,
        meritFollowUp: 15,
        bondDelta: 10,
        moraleDelta: 6,
        stressDelta: 9,
        creditsFollowUp: 500,
        salaryPctFollowUp: 5,
      },
      collaborate: {
        id: 'collaborate',
        label: 'Bring a junior coworker into the briefing',
        detail: 'Free · Balanced merit, boosts boss & morale',
        immediateSummary: 'You asked to share the presentation deck so the floor stayed aligned.',
        followUpOutcome: 'Your supervisor noted you already think like a senior lead (+11 merit, +10 bond, +3% raise).',
        reputationTag: 'Team Player',
        meritImmediate: 7,
        meritFollowUp: 11,
        bondDelta: 10,
        moraleDelta: 8,
        stressDelta: 2,
        creditsFollowUp: 300,
        salaryPctFollowUp: 3,
      },
      cautious: {
        id: 'cautious',
        label: 'Keep boundaries and deliver your core quota',
        detail: 'Free · Relieves stress, steady career standing',
        immediateSummary: 'You declined the unpaid crunch and delivered your regular quota ahead of schedule.',
        followUpOutcome: 'Your steady reliability earned respect without burning out (+8 merit, −6 stress).',
        reputationTag: 'Principled',
        meritImmediate: 5,
        meritFollowUp: 8,
        bondDelta: 2,
        moraleDelta: 6,
        stressDelta: -6,
        creditsFollowUp: 200,
        salaryPctFollowUp: 2,
      },
    },
  },
  crew_pact: {
    id: 'crew_pact',
    title: 'Overtime Cut & Shift Solidarity',
    preferredRole: 'Coworker',
    setup: 'Central budgeting proposed trimming shift hazard stipends across your unit.',
    followUpLead: 'Management posted the finalized stipend schedule following last year’s debate.',
    choices: {
      bold: {
        id: 'bold',
        label: 'Draft a signed unit petition to restore pay',
        detail: 'Free · Huge crew loyalty & stipend boost',
        immediateSummary: 'You gathered signatures from every bay and presented a clean cost-benefit counterproposal.',
        followUpOutcome: 'Hazard stipends were restored with back-pay and your coworkers cheer your name (+10 merit, +4% raise).',
        reputationTag: 'Principled',
        meritImmediate: 6,
        meritFollowUp: 10,
        bondDelta: 15,
        moraleDelta: 10,
        stressDelta: 4,
        creditsFollowUp: 450,
        salaryPctFollowUp: 4,
      },
      collaborate: {
        id: 'collaborate',
        label: 'Broker a flexible shift-rotation compromise',
        detail: 'Free · Wins both management and crew respect',
        immediateSummary: 'You redesigned the roster so overtime fell without cutting anyone’s take-home pay.',
        followUpOutcome: 'Both your supervisor and teammates credited your diplomacy (+13 merit, +3% raise).',
        reputationTag: 'Team Player',
        meritImmediate: 8,
        meritFollowUp: 13,
        bondDelta: 10,
        moraleDelta: 7,
        stressDelta: 1,
        creditsFollowUp: 350,
        salaryPctFollowUp: 3,
      },
      cautious: {
        id: 'cautious',
        label: 'Back management’s austerity ledger',
        detail: 'Free · Fast merit & executive bonus, hurts coworker bond',
        immediateSummary: 'You endorsed the budget cuts as necessary discipline for the sector.',
        followUpOutcome: 'Upper brass rewarded your loyalty with a quiet discretionary bonus (+15 merit, +550 cr).',
        reputationTag: 'Cutthroat',
        meritImmediate: 9,
        meritFollowUp: 15,
        bondDelta: -10,
        moraleDelta: -2,
        stressDelta: 2,
        creditsFollowUp: 550,
        salaryPctFollowUp: 4,
      },
    },
  },
  rival_wager: {
    id: 'rival_wager',
    title: 'The Open Senior Billet',
    preferredRole: 'Rival',
    setup: 'A senior posting opened one tier up, and your rival challenged you to a live performance trial.',
    followUpLead: 'The promotion committee tabulated the scores from your head-to-head trial.',
    choices: {
      bold: {
        id: 'bold',
        label: 'Outwork them on the hardest sector assignment',
        detail: 'Free · Top merit & High-Flyer reputation',
        immediateSummary: 'You volunteered for the toughest backlog file and ran it clean to completion.',
        followUpOutcome: 'The committee ranked your file first by a wide margin (+16 merit, +5% raise, +500 cr).',
        reputationTag: 'High-Flyer',
        meritImmediate: 10,
        meritFollowUp: 16,
        bondDelta: 4,
        moraleDelta: 8,
        stressDelta: 7,
        creditsFollowUp: 500,
        salaryPctFollowUp: 5,
      },
      collaborate: {
        id: 'collaborate',
        label: 'Rally floor endorsements for a shared slate',
        detail: 'Free · High morale & broad backing',
        immediateSummary: 'You turned the trial into a cross-team showcase that lifted the whole department.',
        followUpOutcome: 'Colleagues flooded the committee with endorsements for your promotion (+12 merit, +10 bond).',
        reputationTag: 'Team Player',
        meritImmediate: 7,
        meritFollowUp: 12,
        bondDelta: 10,
        moraleDelta: 9,
        stressDelta: 2,
        creditsFollowUp: 350,
        salaryPctFollowUp: 3,
      },
      cautious: {
        id: 'cautious',
        label: 'Expose gaps in your rival’s readiness dossier',
        detail: 'Free · Sharp cutthroat edge (+heat, big merit)',
        immediateSummary: 'You circulated an annotated critique highlighting missed benchmarks on their watch.',
        followUpOutcome: 'Your rival withdrew their bid, leaving the lane clear—though whispers follow you (+16 merit, +4 heat).',
        reputationTag: 'Cutthroat',
        meritImmediate: 9,
        meritFollowUp: 16,
        bondDelta: -14,
        moraleDelta: 2,
        stressDelta: 3,
        creditsFollowUp: 400,
        salaryPctFollowUp: 4,
        heatDelta: 4,
      },
    },
  },
  whistleblower_ledger: {
    id: 'whistleblower_ledger',
    title: 'The Sealed Safety Ledger',
    preferredRole: 'Boss',
    setup: 'Buried in the quarterly archive is a bypassed safety inspection signed off to keep quotas moving.',
    followUpLead: 'The aftermath of last year’s safety ledger reached the sector directorate.',
    choices: {
      bold: {
        id: 'bold',
        label: 'Escalate the safety bypass officially',
        detail: 'Free · High integrity, faction standing & −heat',
        immediateSummary: 'You filed a formal safety hold and insisted the hardware be cleared before launch.',
        followUpOutcome: 'A real accident was averted; leadership commended your nerve (+14 merit, +6 rep, −6 heat).',
        reputationTag: 'Principled',
        meritImmediate: 8,
        meritFollowUp: 14,
        bondDelta: 4,
        moraleDelta: 9,
        stressDelta: 4,
        creditsFollowUp: 400,
        salaryPctFollowUp: 3,
        heatDelta: -6,
        repDelta: 6,
      },
      collaborate: {
        id: 'collaborate',
        label: 'Warn your supervisor privately and fix the fault',
        detail: 'Free · Deep boss trust & steady raise',
        immediateSummary: 'You brought the bypass straight to your supervisor with a weekend repair plan ready.',
        followUpOutcome: 'Your supervisor thanked you privately and fast-tracked your next salary step (+12 merit, +14 bond).',
        reputationTag: 'Team Player',
        meritImmediate: 7,
        meritFollowUp: 12,
        bondDelta: 14,
        moraleDelta: 6,
        stressDelta: 2,
        creditsFollowUp: 350,
        salaryPctFollowUp: 4,
      },
      cautious: {
        id: 'cautious',
        label: 'Seal the file and accept the quiet stipend',
        detail: 'Free · Large cash payout (+850 cr), adds galactic heat',
        immediateSummary: 'You re-archived the ledger without comment and found a discretionary voucher in your account.',
        followUpOutcome: 'The quota bonus paid out handsomely, though auditors still eye your sector (+850 cr, +8 heat).',
        reputationTag: 'Cutthroat',
        meritImmediate: 6,
        meritFollowUp: 8,
        bondDelta: 4,
        moraleDelta: -2,
        stressDelta: 4,
        creditsFollowUp: 850,
        salaryPctFollowUp: 2,
        heatDelta: 8,
      },
    },
  },
};

export function createEmptyWorkplaceState(): WorkplaceState {
  return {
    salaryBonusPct: 0,
    completedArcIds: [],
    memories: [],
    reviewsPassed: 0,
  };
}

export function sanitizeWorkplaceState(raw: unknown): WorkplaceState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Partial<WorkplaceState>;
  const salaryBonusPct =
    typeof src.salaryBonusPct === 'number' && Number.isFinite(src.salaryBonusPct)
      ? clampInteger(src.salaryBonusPct, 0, 30)
      : 0;
  const completedArcIds = Array.isArray(src.completedArcIds)
    ? Array.from(
        new Set(
          src.completedArcIds.filter(
            (id): id is WorkplaceArcId =>
              typeof id === 'string' && VALID_ARC_IDS.includes(id as WorkplaceArcId)
          )
        )
      )
    : [];
  const memories: WorkplaceMemory[] = [];
  const seen = new Set<WorkplaceArcId>();
  for (const m of Array.isArray(src.memories) ? src.memories : []) {
    if (!m || !VALID_ARC_IDS.includes(m.id) || seen.has(m.id)) continue;
    seen.add(m.id);
    const r = m.reply;
    // A broken receipt must never turn back into a fresh payout.
    if (r !== undefined && (!r || !['crew','deal','name'].includes(r.action) ||
        !Number.isSafeInteger(r.age) || !Number.isSafeInteger(r.year) || r.age <= m.age ||
        typeof r.ending !== 'string' || !r.ending)) continue;
    memories.push({
      id: m.id,
      title: typeof m.title === 'string' ? m.title.slice(0,96) : WORKPLACE_ARCS[m.id].title,
      year: Number.isSafeInteger(m.year) ? m.year : 0,
      age: Number.isSafeInteger(m.age) ? m.age : 18,
      jobTitle: typeof m.jobTitle === 'string' ? m.jobTitle.slice(0,96) : 'Role',
      outcome: typeof m.outcome === 'string' ? m.outcome.slice(0,220) : '',
      reputationTag: VALID_STYLES.includes(m.reputationTag) ? m.reputationTag : 'Team Player',
      ...(typeof m.counterpartId === 'string' && m.counterpartId ? {counterpartId:m.counterpartId} : {}),
      ...(typeof m.counterpartName === 'string' && m.counterpartName ? {counterpartName:m.counterpartName.slice(0,96)} : {}),
      ...(r ? {reply:{action:r.action, age:r.age, year:r.year, ending:r.ending.slice(0,440), used:r.used === true}} : {}),
    });
  }

  let activeArc: ActiveWorkplaceArc | null = null;
  if (src.activeArc && typeof src.activeArc === 'object') {
    const a = src.activeArc as Partial<ActiveWorkplaceArc>;
    if (
      typeof a.id === 'string' &&
      VALID_ARC_IDS.includes(a.id as WorkplaceArcId) &&
      typeof a.jobId === 'string' &&
      a.jobId &&
      typeof a.startedYear === 'number' &&
      Number.isSafeInteger(a.startedYear) &&
      typeof a.startedAge === 'number' &&
      Number.isSafeInteger(a.startedAge) &&
      (a.stage === 'decide' || a.stage === 'consequence')
    ) {
      const choice =
        typeof a.choice === 'string' && VALID_CHOICES.includes(a.choice as WorkplaceChoiceId)
          ? (a.choice as WorkplaceChoiceId)
          : undefined;
      if (a.stage === 'decide' || choice) {
        activeArc = {
          id: a.id as WorkplaceArcId,
          jobId: a.jobId,
          jobTitle: typeof a.jobTitle === 'string' && a.jobTitle ? a.jobTitle : 'Current Role',
          startedYear: a.startedYear,
          startedAge: a.startedAge,
          ...(typeof a.decidedYear === 'number' && Number.isSafeInteger(a.decidedYear)
            ? { decidedYear: a.decidedYear }
            : {}),
          stage: a.stage,
          ...(choice ? { choice } : {}),
          ...(typeof a.counterpartId === 'string' && a.counterpartId ? {counterpartId:a.counterpartId} : {}),
          counterpartName:
            typeof a.counterpartName === 'string' && a.counterpartName
              ? a.counterpartName
              : 'Department Lead',
          counterpartRole:
            a.counterpartRole === 'Boss' ||
            a.counterpartRole === 'Coworker' ||
            a.counterpartRole === 'Rival'
              ? a.counterpartRole
              : 'Coworker',
        };
      }
    }
  }

  return {
    salaryBonusPct,
    ...(Number.isSafeInteger(src.lastRaiseYear) ? { lastRaiseYear: src.lastRaiseYear } : {}),
    ...(Number.isSafeInteger(src.lastSupportYear) ? { lastSupportYear: src.lastSupportYear } : {}),
    ...(Number.isSafeInteger(src.lastSalaryBonusPaidYear)
      ? { lastSalaryBonusPaidYear: src.lastSalaryBonusPaidYear }
      : {}),
    ...(activeArc ? { activeArc } : {}),
    completedArcIds,
    memories,
    ...(src.reputationStyle && VALID_STYLES.includes(src.reputationStyle)
      ? { reputationStyle: src.reputationStyle }
      : {}),
    reviewsPassed:
      typeof src.reviewsPassed === 'number' && Number.isFinite(src.reviewsPassed)
        ? clampInteger(src.reviewsPassed, 0, 99)
        : 0,
  };
}

export function ensureWorkplaceState(state: CharacterState): WorkplaceState {
  return sanitizeWorkplaceState(state.workplace) ?? createEmptyWorkplaceState();
}

export interface WorkplaceRoster {
  boss?: RelationshipRecord;
  coworker?: RelationshipRecord;
  rival?: RelationshipRecord;
  teamCount: number;
}

export function getWorkplaceRoster(state: CharacterState): WorkplaceRoster {
  const living = (state.relationships ?? []).filter((r) => r.alive !== false && !r.detained);
  const byAff = (a: RelationshipRecord, b: RelationshipRecord) => b.affinity - a.affinity;
  const boss = living.filter((r) => r.role === 'Boss').sort(byAff)[0];
  const coworker = living.filter((r) => r.role === 'Coworker').sort(byAff)[0];
  const rival = living.filter((r) => r.role === 'Rival').sort(byAff)[0];
  const teamCount = [boss, coworker, rival].filter(Boolean).length;
  return { boss, coworker, rival, teamCount };
}

const TEAM_NAMES = {
  boss: ['Director Tala Korr', 'Captain Vexen Daro', 'Foreman Rinn Halcyon', 'Supervisor Nera Olan'],
  coworker: ['Jaro Pell', 'Sora Ven', 'Kaelen Brec', 'Lira Thorne'],
  rival: ['Daxen Mire', 'Cade Rook', 'Vela Ordo', 'Bram Kryze'],
} as const;

function pickTeamName(
  pool: readonly string[],
  existing: RelationshipRecord[],
  seed: number
): string {
  const taken = new Set(existing.map((r) => r.name.toLowerCase()));
  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(Math.abs(seed) + i) % pool.length];
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return pool[0];
}

export function meetWorkplaceTeam(
  state: CharacterState,
  catalog: GameCatalog
): { success: boolean; state: CharacterState; message: string } {
  if (!state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const job = getJobById(catalog, state.currentJobId);
  if (!job) {
    return { success: false, state, message: 'Take a job first to meet your workplace team.' };
  }
  const roster = getWorkplaceRoster(state);
  if (roster.teamCount >= 3) {
    return { success: false, state, message: 'Your supervisor, teammate, and rival are already on your roster.' };
  }

  const nextRels = [...state.relationships];
  const added: string[] = [];
  const seed = Math.abs(state.currentYear) + state.age + nextRels.length;

  if (!roster.boss) {
    const name = pickTeamName(TEAM_NAMES.boss, nextRels, seed);
    nextRels.push({
      id: `wp_boss_${state.currentYear}_${nextRels.length}`,
      name,
      role: 'Boss',
      species: state.speciesName || 'Human',
      speciesId: state.speciesId || 'human',
      affinity: 56,
      age: Math.max(26, state.age + 9),
      occupation: `${job.title} Lead`,
      alive: true,
    });
    added.push(`${name} (Boss)`);
  }
  if (!roster.coworker) {
    const name = pickTeamName(TEAM_NAMES.coworker, nextRels, seed + 1);
    nextRels.push({
      id: `wp_coworker_${state.currentYear}_${nextRels.length}`,
      name,
      role: 'Coworker',
      species: state.speciesName || 'Human',
      speciesId: state.speciesId || 'human',
      affinity: 62,
      age: Math.max(18, state.age + 1),
      occupation: job.title,
      alive: true,
    });
    added.push(`${name} (Coworker)`);
  }
  if (!roster.rival) {
    const name = pickTeamName(TEAM_NAMES.rival, nextRels, seed + 2);
    nextRels.push({
      id: `wp_rival_${state.currentYear}_${nextRels.length}`,
      name,
      role: 'Rival',
      species: state.speciesName || 'Human',
      speciesId: state.speciesId || 'human',
      affinity: 32,
      age: Math.max(18, state.age + 2),
      occupation: job.title,
      alive: true,
    });
    added.push(`${name} (Rival)`);
  }

  const entry = {
    id: makeUniqueChronicleId('workplace_team', state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'career' as const,
    title: `Joined the Floor · ${job.title}`,
    body: `You got to know your unit on deck: ${added.join(', ')}.`,
  };

  return {
    success: true,
    message: `Met your workplace team: ${added.join(', ')}.`,
    state: {
      ...state,
      relationships: nextRels,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function getNextAvailableWorkplaceArcId(state: CharacterState): WorkplaceArcId | null {
  const wp = ensureWorkplaceState(state);
  if (wp.activeArc) return wp.activeArc.id;
  for (const id of VALID_ARC_IDS) {
    if (!wp.completedArcIds.includes(id)) return id;
  }
  return null;
}

export function startWorkplaceArc(
  state: CharacterState,
  catalog: GameCatalog
): { success: boolean; state: CharacterState; message: string } {
  if (!state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const job = getJobById(catalog, state.currentJobId);
  if (!job) {
    return { success: false, state, message: 'Hold an active role to begin a workplace story.' };
  }
  const wp = ensureWorkplaceState(state);
  if (wp.activeArc) {
    return { success: false, state, message: 'Finish your current workplace story first.' };
  }
  const nextId = getNextAvailableWorkplaceArcId(state);
  if (!nextId) {
    return { success: false, state, message: 'You have resolved every major workplace story this lifetime.' };
  }

  const def = WORKPLACE_ARCS[nextId];
  let working = state;
  let roster = getWorkplaceRoster(working);
  if (roster.teamCount < 3) {
    const met = meetWorkplaceTeam(working, catalog);
    if (met.success) {
      working = met.state;
      roster = getWorkplaceRoster(working);
    }
  }
  const counterpart =
    def.preferredRole === 'Boss'
      ? roster.boss ?? roster.coworker ?? roster.rival
      : def.preferredRole === 'Rival'
        ? roster.rival ?? roster.coworker ?? roster.boss
        : roster.coworker ?? roster.boss ?? roster.rival;

  const arc: ActiveWorkplaceArc = {
    id: nextId,
    jobId: job.id,
    jobTitle: job.title,
    startedYear: working.currentYear,
    startedAge: working.age,
    stage: 'decide',
    counterpartId: counterpart?.id,
    counterpartName: counterpart?.name ?? `Senior ${def.preferredRole}`,
    counterpartRole:
      counterpart?.role === 'Boss' || counterpart?.role === 'Coworker' || counterpart?.role === 'Rival'
        ? counterpart.role
        : def.preferredRole,
  };

  return {
    success: true,
    message: `Workplace story opened: ${def.title}.`,
    state: {
      ...working,
      workplace: {
        ...wp,
        activeArc: arc,
      },
    },
  };
}

// A former rival can become a friend. Never transfer the bond to a replacement
// in the same role. Before 8.1 a pending case only stored a display name.
export function workplaceContact(
  rels: RelationshipRecord[],
  source: { counterpartId?: string; counterpartName?: string }
) {
  const matches = rels.filter(r => source.counterpartId
    ? r.id === source.counterpartId
    : !!source.counterpartName && r.name === source.counterpartName);
  const person = matches.length === 1 ? matches[0] : undefined;
  return person && person.alive !== false && !person.detained ? person : undefined;
}

function adjustCounterpartBond(rels: RelationshipRecord[], arc: ActiveWorkplaceArc, delta: number) {
  const person = workplaceContact(rels,arc);
  return rels.map(r => r === person ? { ...r, affinity:clampInteger(r.affinity + delta,0,100) } : r);
}

export function resolveWorkplaceArcChoice(
  state: CharacterState,
  catalog: GameCatalog,
  choice: WorkplaceChoiceId
): { success: boolean; state: CharacterState; message: string } {
  if (!state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const wp = ensureWorkplaceState(state);
  const arc = wp.activeArc;
  if (!arc || arc.stage !== 'decide') {
    return { success: false, state, message: 'No active workplace decision is waiting.' };
  }
  const def = WORKPLACE_ARCS[arc.id];
  if (!VALID_CHOICES.includes(choice)) return {success:false,state,message:'Unknown workplace choice.'};
  const spec = def.choices[choice];
  const job = getJobById(catalog, state.currentJobId);

  const nextRels = adjustCounterpartBond(
    state.relationships,
    arc,
    Math.round(spec.bondDelta / 2)
  );
  const nextStress = clampInteger((state.deepLife?.stress ?? 10) + spec.stressDelta, 0, 100);
  const vitals = applyScaledStatMods(state, { morale: spec.moraleDelta });
  const nextMerit = clampInteger((state.promotionMerit ?? 0) + spec.meritImmediate, 0, 100);

  const updatedArc: ActiveWorkplaceArc = {
    ...arc,
    decidedYear: state.currentYear,
    stage: 'consequence',
    choice,
  };

  const entry = {
    id: makeUniqueChronicleId('workplace_arc', state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'career' as const,
    title: `${def.title} · ${job?.title ?? arc.jobTitle}`,
    body: `${spec.immediateSummary} (+${spec.meritImmediate} merit). Fallout arrives next year.`,
  };

  return {
    success: true,
    message: `${spec.immediateSummary} Follow-up arrives next year.`,
    state: {
      ...state,
      relationships: nextRels,
      promotionMerit: nextMerit,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      annualStatGains: vitals.annualStatGains,
      ...(state.deepLife ? { deepLife: { ...state.deepLife, stress: nextStress } } : {}),
      workplace: {
        ...wp,
        activeArc: updatedArc,
        reputationStyle: spec.reputationTag,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function isWorkplaceConsequenceReady(state: CharacterState): boolean {
  const wp = ensureWorkplaceState(state);
  const arc = wp.activeArc;
  if (!arc || arc.stage !== 'consequence' || !arc.choice) return false;
  return state.currentYear > (arc.decidedYear ?? arc.startedYear);
}

export function claimWorkplaceConsequence(
  state: CharacterState,
  catalog: GameCatalog
): { success: boolean; state: CharacterState; message: string } {
  if (!state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const wp = ensureWorkplaceState(state);
  const arc = wp.activeArc;
  if (!arc || arc.stage !== 'consequence' || !arc.choice) {
    return { success: false, state, message: 'No workplace follow-up is ready yet.' };
  }
  if (!isWorkplaceConsequenceReady(state)) {
    return { success: false, state, message: 'Advance a year for the workplace fallout to land.' };
  }

  const def = WORKPLACE_ARCS[arc.id];
  const spec = def.choices[arc.choice];
  const job = getJobById(catalog, state.currentJobId);
  const nextCredits = state.credits + spec.creditsFollowUp;
  const nextMerit = clampInteger((state.promotionMerit ?? 0) + spec.meritFollowUp, 0, 100);
  const nextSalaryPct = clampInteger(wp.salaryBonusPct + spec.salaryPctFollowUp, 0, 30);
  const nextRels = adjustCounterpartBond(
    state.relationships,
    arc,
    spec.bondDelta - Math.round(spec.bondDelta / 2)
  );
  const factionKey = job?.faction ?? state.factionId ?? 'independent_civilian';
  const nextRep = spec.repDelta
    ? {
        ...state.factionRep,
        [factionKey]: clampInteger((state.factionRep?.[factionKey] ?? 0) + spec.repDelta, -100, 100),
      }
    : state.factionRep;
  const nextHeat = spec.heatDelta
    ? clampInteger((state.galactic_heat ?? 0) + spec.heatDelta, 0, 100)
    : state.galactic_heat;

  const memory: WorkplaceMemory = {
    id: arc.id,
    counterpartId: arc.counterpartId ?? workplaceContact(state.relationships,arc)?.id,
    counterpartName: arc.counterpartName,
    title: def.title,
    year: state.currentYear,
    age: state.age,
    jobTitle: arc.jobTitle,
    outcome: spec.followUpOutcome,
    reputationTag: spec.reputationTag,
  };

  const entry = {
    id: makeUniqueChronicleId('workplace_done', state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'career' as const,
    title: `Workplace Resolution · ${def.title}`,
    body: `${def.followUpLead} ${spec.followUpOutcome}`,
  };

  return {
    success: true,
    message: spec.followUpOutcome,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      promotionMerit: nextMerit,
      relationships: nextRels,
      factionRep: nextRep,
      galactic_heat: nextHeat,
      workplace: {
        ...wp,
        salaryBonusPct: nextSalaryPct,
        activeArc: null,
        completedArcIds: Array.from(new Set([...wp.completedArcIds, arc.id])),
        memories: [memory, ...wp.memories].slice(0, 12),
        reputationStyle: spec.reputationTag,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// One recommendation can help a real attempt. Blocked attempts and a natural
// 92% chance preserve every letter. The same forecast drives the desk and roll.
export function raiseForecast(s: CharacterState, wp = ensureWorkplaceState(s)) {
  const boss = getWorkplaceRoster(s).boss;
  const score = s.stats.charisma * .45 + (s.promotionMerit ?? 0) * .35 +
    (boss?.affinity ?? 50) * .25 + s.yearsInCurrentJob * 3;
  const base = Math.min(92, Math.max(28, Math.round(score * 100) / 100));
  const references = wp.memories.filter(m => m.reply?.action === 'crew' && !m.reply.used &&
    wp.completedArcIds.includes(m.id));
  const reference = base < 92 && wp.salaryBonusPct < 30 ? references.at(-1) : undefined;
  const chance = Math.min(92, base + (reference ? 15 : 0));
  const step = Math.min(30 - wp.salaryBonusPct, s.stats.charisma >= 65 || (s.promotionMerit ?? 0) >= 75 ? 6 : 4);
  return { base, chance, step, reference, count:references.length, boss };
}

export function performWorkplaceAction(
  state: CharacterState,
  catalog: GameCatalog,
  kind: 'back_team' | 'negotiate_raise',
  rng: () => number = Math.random
): { success: boolean; state: CharacterState; message: string } {
  if (!state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const job = getJobById(catalog, state.currentJobId);
  if (!job) {
    return { success: false, state, message: 'Hold a job first to take workplace actions.' };
  }
  const wp = ensureWorkplaceState(state);

  if (kind === 'back_team') {
    if (wp.lastSupportYear === state.currentYear) {
      return { success: false, state, message: 'You already rallied your workplace team this year.' };
    }
    const ap = spendActionPoint(state, 'workplace:back_team');
    if (!ap.allowed) return { success: false, state, message: ap.message };

    let working = ap.state;
    if (getWorkplaceRoster(working).teamCount === 0) {
      const met = meetWorkplaceTeam(working, catalog);
      if (met.success) working = met.state;
    }
    const nextRels = working.relationships.map((r) =>
      r.alive !== false && (r.role === 'Boss' || r.role === 'Coworker')
        ? { ...r, affinity: clampInteger(r.affinity + 8, 0, 100) }
        : r
    );
    const vitals = applyScaledStatMods(working, { morale: 5 });
    const nextMerit = clampInteger((working.promotionMerit ?? 0) + 10, 0, 100);
    const entry = {
      id: makeUniqueChronicleId('workplace_team', working.currentYear, working.chronicle, working.age),
      year: working.currentYear,
      age: working.age,
      type: 'career' as const,
      title: `Backed the Team · ${job.title}`,
      body: `You covered a tough watch and synced with leadership (+10 merit, +8 team bond, +5 morale).`,
    };
    return {
      success: true,
      message: 'Backed your team: +10 promotion merit, +8 Boss & Coworker bond, +5 morale.',
      state: {
        ...working,
        relationships: nextRels,
        promotionMerit: nextMerit,
        stats: vitals.stats,
        statProgress: vitals.statProgress,
        annualStatGains: vitals.annualStatGains,
        workplace: { ...wp, lastSupportYear: working.currentYear },
        chronicle: [entry, ...working.chronicle].slice(0, 120),
      },
    };
  }

  // negotiate_raise
  if (wp.lastRaiseYear === state.currentYear) {
    return { success: false, state, message: 'You already negotiated pay this year.' };
  }
  if (wp.salaryBonusPct >= 30) {
    return { success: false, state, message: 'Your negotiated salary bonus is already at the +30% cap.' };
  }
  const ap = spendActionPoint(state, 'workplace:raise');
  if (!ap.allowed) return { success: false, state, message: ap.message };

  const working = ap.state;
  const { chance, step, reference, boss } = raiseForecast(working,wp);
  const reviewed = {
    ...wp,
    lastRaiseYear: working.currentYear,
    memories: wp.memories.map(m => m === reference && m.reply
      ? {...m,reply:{...m.reply,used:true}} : m),
  };
  const letter = reference ? ' Reference used · ' + reference.title + '.' : '';
  if (rng() < chance / 100) {
    const nextPct = clampInteger(wp.salaryBonusPct + step, 0, 30);
    const signingLump = Math.max(150, Math.round(job.salary * (step / 100)));
    const nextCredits = working.credits + signingLump;
    const vitals = applyScaledStatMods(working, { morale: 6 });
    const entry = {
      id: makeUniqueChronicleId('workplace_raise', working.currentYear, working.chronicle, working.age),
      year: working.currentYear,
      age: working.age,
      type: 'career' as const,
      title: `Raise Approved · +${step}% Pay Band`,
      body: `Your pay review succeeded on ${job.title}: permanent +${step}% salary bonus (now +${nextPct}%) plus +${signingLump.toLocaleString()} cr retroactive adjustment.` + letter,
    };
    return {
      success: true,
      message: `Raise approved! +${step}% salary bonus (total +${nextPct}%) and +${signingLump.toLocaleString()} cr.` + letter,
      state: {
        ...working,
        credits: nextCredits,
        peakCredits: Math.max(working.peakCredits, nextCredits),
        stats: vitals.stats,
        statProgress: vitals.statProgress,
        annualStatGains: vitals.annualStatGains,
        workplace: { ...reviewed, salaryBonusPct: nextPct },
        chronicle: [entry, ...working.chronicle].slice(0, 120),
      },
    };
  }

  const nextRels = working.relationships.map((r) =>
    r === boss
      ? { ...r, affinity: clampInteger(r.affinity - 4, 0, 100) }
      : r
  );
  const nextMerit = clampInteger((working.promotionMerit ?? 0) + 4, 0, 100);
  const deferred = 'Pay review deferred. +4 merit.' + (boss ? ' −4 bond with ' + boss.name + '.' : '') + letter;
  const nextStress = clampInteger((working.deepLife?.stress ?? 10) + 4, 0, 100);
  const entry = {
    id: makeUniqueChronicleId('workplace_raise', working.currentYear, working.chronicle, working.age),
    year: working.currentYear,
    age: working.age,
    type: 'career' as const,
    title: `Pay Review Deferred · ${job.title}`,
    body: deferred,
  };
  return {
    success: true,
    message: deferred,
    state: {
      ...working,
      relationships: nextRels,
      promotionMerit: nextMerit,
      ...(working.deepLife ? { deepLife: { ...working.deepLife, stress: nextStress } } : {}),
      workplace: reviewed,
      chronicle: [entry, ...working.chronicle].slice(0, 120),
    },
  };
}

export interface PromotionChecklistItem {
  id: string;
  label: string;
  met: boolean;
  detail: string;
}

export interface PromotionReviewSummary {
  currentJob: JobData | null;
  nextJob: JobData | null;
  eligible: boolean;
  reasons: string[];
  checks: PromotionChecklistItem[];
  salaryBonusPct: number;
  effectiveSalary: number;
  projectedNextSalary: number;
  bossBacking: number;
  teamBacking: number;
}

export function getPromotionReviewSummary(
  state: CharacterState,
  catalog: GameCatalog
): PromotionReviewSummary {
  const currentJob = getJobById(catalog, state.currentJobId) ?? null;
  const wp = ensureWorkplaceState(state);
  const roster = getWorkplaceRoster(state);
  const bossBacking = roster.boss?.affinity ?? 50;
  const teamBacking = roster.coworker?.affinity ?? 50;

  if (!currentJob) {
    return {
      currentJob: null,
      nextJob: null,
      eligible: false,
      reasons: ['Hold an active role to unlock promotion reviews.'],
      checks: [],
      salaryBonusPct: wp.salaryBonusPct,
      effectiveSalary: 0,
      projectedNextSalary: 0,
      bossBacking,
      teamBacking,
    };
  }

  const promo = checkPromotionEligibility(state, catalog);
  const nextJob = promo.nextJob ?? promo.options[0]?.targetJob ?? null;
  const effectiveSalary = Math.round(currentJob.salary * (1 + wp.salaryBonusPct / 100));
  const projectedNextSalary = nextJob
    ? Math.round(nextJob.salary * (1 + wp.salaryBonusPct / 100))
    : effectiveSalary;

  const checks: PromotionChecklistItem[] = [];
  if (nextJob) {
    const reqYears = Math.max(1, currentJob.promotionPath?.yearsRequired ?? 1);
    checks.push({
      id: 'tenure',
      label: 'Time in Role',
      met: state.yearsInCurrentJob >= reqYears,
      detail: `${state.yearsInCurrentJob}/${reqYears} yr`,
    });
    const reqMerit = nextJob.rankTier >= 10 ? 75 : nextJob.rankTier >= 5 ? 60 : 40;
    const merit = state.promotionMerit ?? 0;
    checks.push({
      id: 'merit',
      label: 'Promotion Merit',
      met: merit >= reqMerit || promo.eligible,
      detail: `${merit}/${reqMerit}`,
    });
    const minStats = nextJob.requirements?.minStats ?? {};
    if (minStats.intellect) {
      checks.push({
        id: 'intellect',
        label: 'Intellect',
        met: state.stats.intellect >= minStats.intellect,
        detail: `${state.stats.intellect}/${minStats.intellect}`,
      });
    }
    if (minStats.combat) {
      checks.push({
        id: 'combat',
        label: 'Combat',
        met: state.stats.combat >= minStats.combat,
        detail: `${state.stats.combat}/${minStats.combat}`,
      });
    }
    if (minStats.charisma) {
      checks.push({
        id: 'charisma',
        label: 'Charisma',
        met: state.stats.charisma >= minStats.charisma,
        detail: `${state.stats.charisma}/${minStats.charisma}`,
      });
    }
    const minForce = nextJob.requirements?.force?.minForceLevel ?? currentJob.promotionPath?.minForceLevel;
    if (minForce) {
      checks.push({
        id: 'force',
        label: 'Force',
        met: state.forceLevel >= minForce,
        detail: `${state.forceLevel}/${minForce}`,
      });
    }
    if (promo.reasons.length > 0 && checks.every((c) => c.met) && !promo.eligible) {
      checks.push({
        id: 'gate',
        label: 'Eligibility Gate',
        met: false,
        detail: promo.reasons[0],
      });
    }
  }

  return {
    currentJob,
    nextJob,
    eligible: promo.eligible,
    reasons: promo.reasons,
    checks,
    salaryBonusPct: wp.salaryBonusPct,
    effectiveSalary,
    projectedNextSalary,
    bossBacking,
    teamBacking,
  };
}

export function conductPromotionReview(
  state: CharacterState,
  catalog: GameCatalog,
  approach: PromotionReviewApproach,
  targetJobId?: string,
  dilemmaChoiceId?: string,
  rng: () => number = Math.random
): { success: boolean; state: CharacterState; message: string } {
  const promoted = promoteCharacter(state, catalog, targetJobId, dilemmaChoiceId);
  if (!promoted.success) return promoted;

  let next = promoted.state;
  const wp = ensureWorkplaceState(next);
  const newJob = getJobById(catalog, next.currentJobId);
  const roster = getWorkplaceRoster(next);
  const bossBond = roster.boss?.affinity ?? 50;
  const teamBond = roster.coworker?.affinity ?? 50;

  let reviewNote = '';
  let nextSalaryPct = wp.salaryBonusPct;

  if (approach === 'record') {
    const vitals = applyScaledStatMods(next, { morale: 6 });
    next = {
      ...next,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      annualStatGains: vitals.annualStatGains,
      relationships: next.relationships.map((r) =>
        r.alive !== false && r.role === 'Boss'
          ? { ...r, affinity: clampInteger(r.affinity + 6, 0, 100) }
          : r
      ),
    };
    reviewNote = 'Clean review on your record (+6 morale, +6 Boss bond).';
  } else if (approach === 'negotiate') {
    const chance = Math.min(0.92, Math.max(0.32, (next.stats.charisma * 0.55 + bossBond * 0.45) / 100));
    if (rng() < chance) {
      nextSalaryPct = clampInteger(wp.salaryBonusPct + 6, 0, 30);
      const extraBonus = Math.max(200, Math.round((newJob?.salary ?? 2000) * 0.12));
      const credits = next.credits + extraBonus;
      next = {
        ...next,
        credits,
        peakCredits: Math.max(next.peakCredits, credits),
      };
      reviewNote = `Senior pay negotiation succeeded (+6% salary bonus, +${extraBonus.toLocaleString()} cr signing uplift).`;
    } else {
      next = {
        ...next,
        relationships: next.relationships.map((r) =>
          r.alive !== false && r.role === 'Boss'
            ? { ...r, affinity: clampInteger(r.affinity - 4, 0, 100) }
            : r
        ),
      };
      reviewNote = 'Promoted at standard pay band (hard pay ask cooled Boss bond by −4).';
    }
  } else {
    const leadStat = Math.max(next.stats.intellect, next.stats.combat);
    const chance = Math.min(0.92, Math.max(0.35, (leadStat * 0.55 + teamBond * 0.45) / 100));
    const nextStress = clampInteger((next.deepLife?.stress ?? 10) + 6, 0, 100);
    if (rng() < chance) {
      const fKey = newJob?.faction ?? next.factionId ?? 'independent_civilian';
      next = {
        ...next,
        promotionMerit: clampInteger((next.promotionMerit ?? 0) + 15, 0, 100),
        factionRep: {
          ...next.factionRep,
          [fKey]: clampInteger((next.factionRep?.[fKey] ?? 0) + 4, -100, 100),
        },
        ...(next.deepLife ? { deepLife: { ...next.deepLife, stress: nextStress } } : {}),
      };
      reviewNote = 'Bold mandate approved (+15 starting merit in new rank, +4 faction standing).';
    } else {
      next = {
        ...next,
        promotionMerit: clampInteger((next.promotionMerit ?? 0) + 5, 0, 100),
        ...(next.deepLife ? { deepLife: { ...next.deepLife, stress: nextStress } } : {}),
      };
      reviewNote = 'Mandate scaled back, but promotion confirmed (+5 starting merit).';
    }
  }

  const entry = {
    id: makeUniqueChronicleId('workplace_review', next.currentYear, next.chronicle, next.age),
    year: next.currentYear,
    age: next.age,
    type: 'career' as const,
    title: `Promotion Review · ${newJob?.title ?? 'Elevated Rank'}`,
    body: reviewNote,
  };

  return {
    success: true,
    message: `${promoted.message} ${reviewNote}`,
    state: {
      ...next,
      workplace: {
        ...wp,
        salaryBonusPct: nextSalaryPct,
        reviewsPassed: wp.reviewsPassed + 1,
      },
      chronicle: [entry, ...next.chronicle].slice(0, 120),
    },
  };
}

export function tickWorkplaceYear(state: CharacterState, catalog: GameCatalog): CharacterState {
  if (!state.alive || state.prison) return state;
  const wp = sanitizeWorkplaceState(state.workplace);
  if (!wp) return state;

  let next = state;
  let nextWp = wp;
  const job = getJobById(catalog, state.currentJobId);

  // Pay negotiated salary bonus once per year while employed
  if (job && wp.salaryBonusPct > 0 && wp.lastSalaryBonusPaidYear !== state.currentYear) {
    const bonusCredits = Math.round(job.salary * (wp.salaryBonusPct / 100));
    if (bonusCredits > 0) {
      const credits = next.credits + bonusCredits;
      next = {
        ...next,
        credits,
        peakCredits: Math.max(next.peakCredits, credits),
      };
      nextWp = { ...nextWp, lastSalaryBonusPaidYear: state.currentYear };
    }
  }

  // Announce ready workplace arc follow-up once per year
  if (
    nextWp.activeArc &&
    nextWp.activeArc.stage === 'consequence' &&
    next.currentYear > (nextWp.activeArc.decidedYear ?? nextWp.activeArc.startedYear) &&
    !next.chronicle.some((e) => e.id.startsWith('workplace_due_') && e.year === next.currentYear)
  ) {
    const def = WORKPLACE_ARCS[nextWp.activeArc.id];
    const entry = {
      id: makeUniqueChronicleId('workplace_due', next.currentYear, next.chronicle, next.age),
      year: next.currentYear,
      age: next.age,
      type: 'career' as const,
      title: `Workplace Follow-Up · ${def.title}`,
      body: `${def.followUpLead} Read the outcome on My Life or at the Workplace Desk.`,
    };
    next = {
      ...next,
      chronicle: [entry, ...next.chronicle].slice(0, 120),
    };
  }

  return nextWp === wp && next === state ? state : { ...next, workplace: nextWp };
}
