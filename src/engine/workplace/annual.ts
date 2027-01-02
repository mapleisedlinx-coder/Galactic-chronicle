import {workSchedulePayFactor} from '../careerWork';
import { actualCareerStation, careerAttendance, syncCareerNetwork } from '../careerNetwork';
import { ADULT_AGE } from '../enginePrimitives';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { getJobById } from '../catalogIndex';
import { makeUniqueChronicleId } from '../chronicleIds';
import type { CharacterState, GameCatalog } from '../types';
import { WORKPLACE_ARCS } from './catalog';
import { sanitizeWorkplaceState } from './state';

export function tickWorkplaceYear(state: CharacterState, catalog: GameCatalog): CharacterState {
  if (state.age < ADULT_AGE || !state.alive || state.prison) return state;
  state=syncCareerNetwork(state,catalog);
  const wp = sanitizeWorkplaceState(state.workplace);
  if (!wp) return state;

  let next = state;
  let nextWp = wp;
  const job = getJobById(catalog, state.currentJobId);

  // Pay negotiated salary bonus once per year while employed
  if (job && actualCareerStation(state,catalog) && !careerAttendance(state,catalog).unpaidAway && isJobAgeEligible(state.age, job) && wp.salaryBonusPct > 0 && wp.lastSalaryBonusPaidYear !== state.currentYear) {
    const bonusCredits = Math.round(job.salary * (wp.salaryBonusPct / 100) * workSchedulePayFactor(state,job.id,catalog));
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
      chronicle: prependChronicle(entry, next.chronicle),
    };
  }

  return nextWp === wp && next === state ? state : { ...next, workplace: nextWp };
}
