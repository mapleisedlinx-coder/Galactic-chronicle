import {careerAttendance} from '../careerNetwork';
import { ADULT_AGE } from '../enginePrimitives';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { spendActionPoint } from '../actionPoints';
import { getJobById } from '../catalogIndex';
import { makeUniqueChronicleId } from '../chronicleIds';
import { clampInteger } from '../limits';
import { applyScaledStatMods } from '../statGrowth';
import type { CharacterState, GameCatalog } from '../types';
import { ensureWorkplaceState } from './state';
import { getWorkplaceRoster, meetWorkplaceTeam } from './team';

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
  rng: RngFn = Math.random
): { success: boolean; state: CharacterState; message: string } {
  if (state.age < ADULT_AGE || !state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const dutyLock=careerAttendance(state,catalog).dutyLock;if(dutyLock)return {success:false,state,message:dutyLock};
  const job = getJobById(catalog, state.currentJobId);
  if (!job || !isJobAgeEligible(state.age, job)) {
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
    const scoped=getWorkplaceRoster(working);
    const ids=new Set([scoped.boss?.id,scoped.coworker?.id]);
    const nextRels = working.relationships.map((r) =>
      r.alive !== false && ids.has(r.id)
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
        chronicle: prependChronicle(entry, working.chronicle),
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
        chronicle: prependChronicle(entry, working.chronicle),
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
      chronicle: prependChronicle(entry, working.chronicle),
    },
  };
}
