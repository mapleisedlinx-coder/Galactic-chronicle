import { careerAttendance, activeEmployer } from '../careerNetwork';
import { ADULT_AGE } from '../enginePrimitives';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { beginThread } from '../turningPoints/record';
import { prependChronicle } from '../chronicle/entries';
import { getJobById } from '../catalogIndex';
import { makeUniqueChronicleId } from '../chronicleIds';
import { clampInteger } from '../limits';
import { applyScaledStatMods } from '../statGrowth';
import type { CharacterState, GameCatalog, RelationshipRecord } from '../types';
import { VALID_ARC_IDS, VALID_CHOICES, WORKPLACE_ARCS } from './catalog';
import type { WorkplaceArcId, WorkplaceChoiceId, ActiveWorkplaceArc, WorkplaceMemory } from './catalog';
import { ensureWorkplaceState } from './state';
import { getWorkplaceRoster, meetWorkplaceTeam } from './team';

export function getNextAvailableWorkplaceArcId(state: CharacterState): WorkplaceArcId | null {
  if (state.age < ADULT_AGE) return null;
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
  if (state.age < ADULT_AGE || !state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const lock=careerAttendance(state,catalog).dutyLock;if(lock)return {success:false,state,message:lock};
  const job = getJobById(catalog, state.currentJobId);
  if (!job || !isJobAgeEligible(state.age, job)) {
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
    employerId: activeEmployer(working,catalog)?.id,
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
  if (state.age < ADULT_AGE || !state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const wp = ensureWorkplaceState(state);
  const arc = wp.activeArc;
  if (!arc || arc.stage !== 'decide') {
    return { success: false, state, message: 'No active workplace decision is waiting.' };
  }
  const attendance=careerAttendance(state,catalog);
  if(attendance.dutyLock&&(arc.employerId?arc.employerId===attendance.station?.employer.id:arc.jobId===state.currentJobId))return {success:false,state,message:attendance.dutyLock};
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
  const onAssignment=job&&isJobAgeEligible(state.age,job)&&(arc.employerId?activeEmployer(state,catalog)?.id===arc.employerId:job.id===arc.jobId);
  const nextMerit = clampInteger((state.promotionMerit ?? 0) + (onAssignment?spec.meritImmediate:0), 0, 100);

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
    body: `${spec.immediateSummary} ${onAssignment?'(+'+spec.meritImmediate+' merit).':'(Former workplace; no active-role merit).'} Fallout arrives next year.`,
  };

  return {
    success: true,
    message: `${spec.immediateSummary} Follow-up arrives next year.`,
    state: {
      ...beginThread(state, 'career', arc.jobTitle + ' · ' + spec.label + ' (' + spec.reputationTag + ')', {
        ref: arc.counterpartId, subject: arc.counterpartName, variant: spec.reputationTag === 'Cutthroat',
      }),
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
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function isWorkplaceConsequenceReady(state: CharacterState): boolean {
  if (state.age < ADULT_AGE) return false;
  const wp = ensureWorkplaceState(state);
  const arc = wp.activeArc;
  if (!arc || arc.stage !== 'consequence' || !arc.choice) return false;
  return state.currentYear > (arc.decidedYear ?? arc.startedYear);
}

export function claimWorkplaceConsequence(
  state: CharacterState,
  catalog: GameCatalog
): { success: boolean; state: CharacterState; message: string } {
  if (state.age < ADULT_AGE || !state.alive || state.prison) {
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
  const onAssignment=job&&isJobAgeEligible(state.age,job)&&(arc.employerId?activeEmployer(state,catalog)?.id===arc.employerId:job.id===arc.jobId);
  const outcome=onAssignment?spec.followUpOutcome:('Former employer resolved '+def.title+'. '+(spec.creditsFollowUp>=0?'+':'')+spec.creditsFollowUp+' cr settlement; no merit or raise carries into your current role.');
  const nextCredits = state.credits + spec.creditsFollowUp;
  const nextMerit = clampInteger((state.promotionMerit ?? 0) + (onAssignment?spec.meritFollowUp:0), 0, 100);
  const nextSalaryPct = clampInteger(wp.salaryBonusPct + (onAssignment?spec.salaryPctFollowUp:0), 0, 30);
  const nextRels = adjustCounterpartBond(
    state.relationships,
    arc,
    spec.bondDelta - Math.round(spec.bondDelta / 2)
  );
  const factionKey = getJobById(catalog,arc.jobId)?.faction ?? state.factionId ?? 'independent_civilian';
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
    outcome,
    reputationTag: spec.reputationTag,
  };

  const entry = {
    id: makeUniqueChronicleId('workplace_done', state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'career' as const,
    title: `Workplace Resolution · ${def.title}`,
    body: `${def.followUpLead} ${outcome}`,
  };

  return {
    success: true,
    message: outcome,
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
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
