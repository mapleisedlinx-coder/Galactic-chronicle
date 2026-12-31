import { prependChronicle } from '../chronicle/entries';
import { tuitionQuote, remember } from '../sharedLife';
import type { ActiveEducationState, CharacterState, ChronicleEntry, EducationProgram, GameCatalog, RelationshipRecord } from '../types';
import { makeLogId } from '../enginePrimitives';
import { ensureAnnualApLedger, hasActionPoints, spendActionPoint } from '../actionPoints';
import { lifeDecisionBusy } from '../lifeAvailability';
import { getLifeDifficulty } from '../difficulty';

type Outcome = { state: CharacterState; success: boolean; message: string };
const programs = (catalog: GameCatalog) => catalog.life.educationPrograms ?? [];
const isInteger = (n: unknown): n is number => Number.isSafeInteger(n);

export function validCompletedEducationIds(raw: unknown, catalog: GameCatalog): string[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(programs(catalog).map(p => p.id));
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && known.has(id)))];
}

/** Canonical program identity/counters are mandatory, even for old pre-receipt saves. */
export function readActiveEducation(
  raw: unknown, state: Pick<CharacterState, 'id' | 'currentYear' | 'age' | 'completedEducationIds'>, catalog: GameCatalog,
): ActiveEducationState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<ActiveEducationState>;
  const program = programs(catalog).find(p => p.id === r.programId);
  if (!program || validCompletedEducationIds(state.completedEducationIds, catalog).includes(program.id)
      || r.programName !== program.name || r.totalYears !== program.years
      || !isInteger(r.yearsRemaining) || r.yearsRemaining < 1 || r.yearsRemaining > program.years
      || state.age < program.minAge || (r.paused !== undefined && typeof r.paused !== 'boolean')) return null;
  const out: ActiveEducationState = {
    programId: program.id, programName: program.name, yearsRemaining: r.yearsRemaining, totalYears: program.years,
  };
  if (r.receipt !== undefined) {
    const q = r.receipt;
    if (!q || typeof q !== 'object' || q.owner !== state.id ||
      !isInteger(q.enrolledYear) || q.enrolledYear > state.currentYear ||
      !isInteger(q.enrolledAge) || q.enrolledAge < program.minAge || q.enrolledAge > state.age ||
      // Year and age advance together even across era transitions; paid progress
      // cannot precede enrollment. Paused/detained years may be any subset.
      state.currentYear - q.enrolledYear !== state.age - q.enrolledAge ||
      program.years - r.yearsRemaining > state.age - q.enrolledAge ||
      program.years - r.yearsRemaining > state.currentYear - q.enrolledYear ||
      q.originalTuition !== program.cost ||
      !isInteger(q.tuitionPaid) || q.tuitionPaid < 0 ||
      !isInteger(q.sponsorDiscount) || (q.sponsorDiscount !== 0 && q.sponsorDiscount !== Math.min(500, program.cost)) ||
      (q.sponsorDiscount > 0 ? typeof q.sponsorId !== 'string' || !q.sponsorId : q.sponsorId !== undefined) ||
      !isInteger(q.scholarship) || (q.scholarship !== 0 && q.scholarship !== Math.min(300, program.cost-q.sponsorDiscount)) ||
      q.tuitionPaid + q.sponsorDiscount + q.scholarship !== q.originalTuition ||
      typeof q.planetId !== 'string' || !q.planetId ||
      // The base save reader intentionally has no hydrated planets. Recheck
      // the historical enrollment world before any subsequent study benefit.
      (catalog.planets.length > 0 && !catalog.planets.some(p => p.id === q.planetId))) return null;
    out.receipt = { ...q };
  }
  if (r.studiedYear !== undefined) {
    if (!isInteger(r.studiedYear) || r.studiedYear > state.currentYear ||
        (out.receipt && r.studiedYear < out.receipt.enrolledYear)) return null;
    out.studiedYear = r.studiedYear;
  }
  if (r.paused !== undefined) out.paused = r.paused;
  return out;
}

export function getEducationSalaryMultiplier(state: CharacterState, catalog: GameCatalog): number {
  const done = validCompletedEducationIds(state.completedEducationIds, catalog);
  const pct = programs(catalog).filter(p => done.includes(p.id)).reduce((sum, p) => sum + p.salaryBonusPct, 0);
  return 1 + Math.min(1.2, pct / 100);
}

export interface EducationEnrollmentQuote {
  program?: EducationProgram;
  cost: number;
  scholarship: number;
  sponsor?: RelationshipRecord;
  apCost: number;
  eligible: boolean;
  reason?: string;
}

function educationDecisionBlock(state: CharacterState): string | undefined {
  if (!state.alive) return 'This life has ended.';
  if (state.prison) return 'Study actions unavailable while detained.';
  if (lifeDecisionBusy(state)) return 'Resolve the pending decision before taking a new study action.';
}

function programBlock(state: CharacterState, program: EducationProgram, catalog: GameCatalog): string | undefined {
  if (state.age < program.minAge) return `Requires age ${program.minAge}+.`;
  if (program.requiresForceSensitive && !state.forceSensitive) return 'Requires Force sensitivity.';
  if (!state.currentPlanetId || (catalog.planets.length > 0 && !catalog.planets.some(p => p.id === state.currentPlanetId))) return 'An actual current world is needed for studies.';
}

export function quoteEducationEnrollment(state: CharacterState, programId: string, catalog: GameCatalog): EducationEnrollmentQuote {
  const program = programs(catalog).find(p => p.id === programId);
  const tuition = program ? tuitionQuote(state, program.cost) : { cost: 0, scholarship: 0, sponsor: undefined };
  const apCost = 1;
  const reason = educationDecisionBlock(state) ??
    (!program ? 'Education program not found.' :
      state.activeEducation ? 'Already enrolled. Finish or resume your current program.' :
      validCompletedEducationIds(state.completedEducationIds, catalog).includes(program.id) ? 'Degree already earned.' :
      programBlock(state, program, catalog) ??
      (tuition.cost > 0 && state.credits < tuition.cost ? `Tuition requires ${tuition.cost.toLocaleString()} cr.` :
      !hasActionPoints(state, apCost) ? 'Requires 1 AP to enroll.' : undefined));
  return { program, ...tuition, apCost, eligible: reason === undefined, reason };
}

export interface EducationStatus {
  program?: EducationProgram;
  paused: boolean;
  yearsCompleted: number;
  yearsRemaining: number;
  totalYears: number;
  tuitionPaid?: number;
  studyRequired: boolean;
  studiedThisYear: boolean;
  nextBlock?: string;
  studyBlock?: string;
  pauseBlock?: string;
  resumeBlock?: string;
}

export function getEducationStatus(state: CharacterState, catalog: GameCatalog): EducationStatus | null {
  const active = readActiveEducation(state.activeEducation, state, catalog);
  if (!active) return null;
  const program = programs(catalog).find(p => p.id === active.programId)!;
  const paused = !!active.paused;
  const studyRequired = ['hard','survival'].includes(getLifeDifficulty(state));
  const usage=ensureAnnualApLedger(state).actionUsage;
  const studiedThisYear = active.studiedYear === state.currentYear && ((usage['education:study:'+active.programId]??0)>0 ||
    (usage['education:enroll:'+active.programId]??0)>0);
  const decision = educationDecisionBlock(state);
  const qualification = programBlock(state, program, catalog);
  const blocked = decision ?? qualification;
  const nextBlock = blocked ?? (paused ? 'Program paused; completed years retained.'
    : studyRequired && !studiedThisYear ? (state.sandboxRules?.unlimitedActions ? 'Complete this year’s study action to progress (AP waived).' : 'Complete this year’s 1 AP study action to progress.') : undefined);
  return { program, paused, yearsCompleted: active.totalYears - active.yearsRemaining,
    yearsRemaining: active.yearsRemaining, totalYears: active.totalYears,
    tuitionPaid: active.receipt?.tuitionPaid, studyRequired, studiedThisYear, nextBlock,
    studyBlock: blocked ?? (paused ? 'Resume the program before studying.' :
      !studyRequired ? 'Study progresses automatically in this difficulty.' :
      studiedThisYear ? 'Study completed for this year.' :
      !hasActionPoints(state, 1) ? 'Requires 1 AP to study.' : undefined),
    pauseBlock: decision ?? (paused ? 'Already paused.' : undefined),
    resumeBlock: blocked ?? (!paused ? 'Already studying.' : undefined),
  };
}

function record(state: CharacterState, id: string, title: string, body: string): CharacterState {
  const entry: ChronicleEntry = { id: makeLogId(id, state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear, age: state.age, type: 'career', title, body };
  return { ...state, chronicle: prependChronicle(entry, state.chronicle) };
}

export function enrollEducation(state: CharacterState, programId: string, catalog: GameCatalog): Outcome {
  const { program, cost, sponsor, scholarship, apCost, eligible, reason } = quoteEducationEnrollment(state, programId, catalog);
  if (!eligible || !program) return { state, success: false, message: reason ?? 'Education program not found.' };
  const spent = spendActionPoint(state, 'education:enroll:' + program.id, apCost);
  if (!spent.allowed) return { state, success: false, message: spent.message };
  const sponsorDiscount = program.cost - cost - scholarship;
  const activeEducation: ActiveEducationState = {
    programId: program.id, programName: program.name, yearsRemaining: program.years, totalYears: program.years,
    paused: false, studiedYear: state.currentYear,
    receipt: { owner: state.id, enrolledYear: state.currentYear, enrolledAge: state.age,
      originalTuition: program.cost, tuitionPaid: cost, sponsorDiscount,
      ...(sponsorDiscount > 0 ? {sponsorId:sponsor!.id} : {}), scholarship, planetId: state.currentPlanetId },
  };
  const next: CharacterState = {
    ...spent.state, credits: state.credits - cost, activeEducation,
    lifePath: scholarship ? {...state.lifePath,benefitUsed:true} : state.lifePath,
    relationships: sponsor ? state.relationships.map(r => r.id !== sponsor.id ? r :
      remember(state, { ...r, sharedLife: { ...sponsor.sharedLife!, tuition: false } },
        'Their recommendation helped you enter ' + program.name + '.')) : state.relationships,
  };
  return { success: true, message: `Enrolled in ${program.name} (${program.years} years).`, state: record(next,
    'edu_enroll', `Enrolled: ${program.name}`,
    `Paid ${cost.toLocaleString()} credits in full for ${program.years} years of study (${spent.spentCost===0?'AP waived':'1 AP'}). No further tuition due.` +
      (sponsorDiscount ? ` ${sponsor!.name} secured a ${sponsorDiscount} cr bursary.` : '') +
      (scholarship ? ` School scholarship: ${scholarship} cr.` : '')) };
}

export function setEducationPaused(state: CharacterState, paused: boolean, catalog: GameCatalog): Outcome {
  const status = getEducationStatus(state, catalog);
  const active = readActiveEducation(state.activeEducation, state, catalog);
  const reason = !active || !status ? 'No valid active study program.' : paused ? status.pauseBlock : status.resumeBlock;
  if (typeof paused !== 'boolean' || !active || reason) return { state, success: false, message: reason ?? 'Invalid study status.' };
  return { success: true, message: paused ? 'Study paused. Completed years retained.' : 'Study resumed. No additional tuition.',
    state: record({ ...state, activeEducation: { ...active, paused } }, 'edu_status',
      paused ? 'Studies paused' : 'Studies resumed', `${active.programName}: ${active.totalYears-active.yearsRemaining} of ${active.totalYears} years completed. No additional fee.`) };
}

export function studyEducationYear(state: CharacterState, catalog: GameCatalog): Outcome {
  const status = getEducationStatus(state, catalog);
  const active = readActiveEducation(state.activeEducation, state, catalog);
  if (!status || !active || status.studyBlock) return { state, success: false, message: status?.studyBlock ?? 'No valid active study program.' };
  const ap = spendActionPoint(state, 'education:study:' + active.programId, 1);
  if (!ap.allowed) return { state, success: false, message: ap.message };
  return { state: { ...ap.state, activeEducation: { ...active, studiedYear: state.currentYear } },
    message: 'Study completed for this year. Progress settles when the year advances.', success: true };
}

/** Use the same canonical record and eligibility for yearly settlement and preview. */
export function educationYearProgress(state: CharacterState, catalog: GameCatalog, detained: boolean) {
  const active = readActiveEducation(state.activeEducation, state, catalog);
  const status = getEducationStatus(state, catalog);
  if (!active || !status) return { active: null, graduated: undefined };
  if (detained || status.nextBlock) return { active, graduated: undefined };
  return active.yearsRemaining === 1 ? { active: null, graduated: status.program } :
    { active: { ...active, yearsRemaining: active.yearsRemaining - 1 }, graduated: undefined };
}
