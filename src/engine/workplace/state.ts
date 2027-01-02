import { clampInteger } from '../limits';
import type { CharacterState } from '../types';
import { VALID_ARC_IDS, VALID_CHOICES, VALID_STYLES, WORKPLACE_ARCS } from './catalog';
import type {
  WorkplaceArcId,
  WorkplaceChoiceId,
  ActiveWorkplaceArc,
  WorkplaceMemory,
  WorkplaceState,
  WorkplaceAppointmentSource,
} from './catalog';

function readAppointmentSource(raw:unknown):WorkplaceAppointmentSource|undefined {
 if(!raw||typeof raw!=='object')return;const r=raw as WorkplaceAppointmentSource;
 if(![r.owner,r.route,r.jobId,r.employerId,r.planetId].every(v=>typeof v==='string'&&v.length>0&&v.length<=512)||
    !Number.isSafeInteger(r.grade)||r.grade<1||r.grade>20||!Number.isSafeInteger(r.historyIndex)||r.historyIndex<0||!Number.isSafeInteger(r.startedYear))return;
 return {owner:r.owner,route:r.route,jobId:r.jobId,grade:r.grade,historyIndex:r.historyIndex,startedYear:r.startedYear,employerId:r.employerId,planetId:r.planetId};
}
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
    const appointment=readAppointmentSource(m.appointment);
    memories.push({
      id: m.id,
      ...(appointment?{appointment}:{}),...(m.sourceInvalid||m.appointment!==undefined&&!appointment?{sourceInvalid:true as const}:{}),
      ...(typeof m.counterpartKey==='string'&&m.counterpartKey.length<=220?{counterpartKey:m.counterpartKey}:{}),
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
        const appointment=readAppointmentSource(a.appointment);
        const source=appointment&&appointment.jobId===a.jobId&&appointment.employerId===a.employerId?appointment:undefined;
        activeArc = {
          id: a.id as WorkplaceArcId,
          ...(source?{appointment:source}:{}),...(a.sourceInvalid||a.appointment!==undefined&&!source?{sourceInvalid:true as const}:{}),
          ...(typeof a.counterpartKey==='string'&&a.counterpartKey.length<=220?{counterpartKey:a.counterpartKey}:{}),
          jobId: a.jobId,
          jobTitle: typeof a.jobTitle === 'string' && a.jobTitle ? a.jobTitle : 'Current Role',
          employerId: typeof a.employerId==='string'?a.employerId:undefined,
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

  const review=src.lastPromotionReview;
  const bounded=(v:unknown)=>typeof v==='string'&&v.length>0&&v.length<=512;
  const validReview=review&&[review.owner,review.route,review.jobId,review.employerId,review.newJobId,review.newEmployerId].every(bounded)&&[review.year,review.grade,review.historyIndex,review.startedYear,review.newGrade,review.ap,review.extraCredits,review.salaryBonusDelta].every(Number.isSafeInteger)&&review.grade>=1&&review.newGrade>=review.grade&&review.newGrade<=20&&review.historyIndex>=0&&review.startedYear<=review.year&&['record','negotiate','mandate'].includes(review.approach)&&['recorded','approved','declined'].includes(review.outcome)&&review.ap>=0&&review.ap<=1&&review.extraCredits>=0&&review.salaryBonusDelta>=0&&review.salaryBonusDelta<=6&&(!review.actorId&&!review.actorKey||bounded(review.actorId)&&bounded(review.actorKey));
  return {
    salaryBonusPct,
    ...(validReview?{lastPromotionReview:{...review}}:{}),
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
