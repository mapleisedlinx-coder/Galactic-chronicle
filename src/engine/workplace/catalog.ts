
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

export interface WorkplaceAppointmentSource {
  owner:string;route:string;jobId:string;grade:number;historyIndex:number;startedYear:number;employerId:string;planetId:string;
}
export interface ActiveWorkplaceArc {
  id: WorkplaceArcId;
  jobId: string;
  jobTitle: string;
  employerId?: string;
  appointment?:WorkplaceAppointmentSource;
  sourceInvalid?:true;
  counterpartKey?:string;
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
  appointment?:WorkplaceAppointmentSource;
  sourceInvalid?:true;
  counterpartKey?:string;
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

/** A review records the actual old and new appointment; it is not fresh work proof. */
export interface PromotionReviewReceipt {
 owner:string;route:string;year:number;jobId:string;grade:number;historyIndex:number;startedYear:number;employerId:string;
 newJobId:string;newGrade:number;newEmployerId:string;approach:PromotionReviewApproach;outcome:'recorded'|'approved'|'declined';ap:number;extraCredits:number;salaryBonusDelta:number;actorId?:string;actorKey?:string;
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
  lastPromotionReview?:PromotionReviewReceipt;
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

export const VALID_ARC_IDS: WorkplaceArcId[] = [
  'credit_theft',
  'midnight_audit',
  'mentor_wing',
  'crew_pact',
  'rival_wager',
  'whistleblower_ledger',
];

export const VALID_CHOICES: WorkplaceChoiceId[] = ['bold', 'collaborate', 'cautious'];
export const VALID_STYLES: WorkplaceReputationStyle[] = ['Principled', 'Team Player', 'Cutthroat', 'High-Flyer'];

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
