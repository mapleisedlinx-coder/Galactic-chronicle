import { isScenarioCurrentJob } from '../sovereignScenario/model';
import { catalogForCharacter } from '../governance/registry';
import { dischargeService } from '../serviceObligations';
import { businessExitMessage, quoteBusinessExit, settleBusinessCareerExit } from '../businessExit';
import { prependChronicle } from '../chronicle/entries';
import { readMilestoneArchive } from '../chronicle/milestoneArchive';
import { allowance } from '../frontlines';
import { ensureElectionState } from '../elections';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  RetireActionResult,
  RetirementEligibilityResult,
  RetirementState,
} from '../types';
import {
  MIN_RETIREMENT_AGE,
  MIN_RETIREMENT_SERVICE_YEARS,
  clamp,
  closeCurrentCareerEntry,
  makeLogId,
} from '../enginePrimitives';
import { getJobById, getTotalCareerYearsServed } from '../catalogIndex';
import { evaluateLifeRibbons } from '../legacyAndCharity';

function previousRetirementAward(state: CharacterState): CharacterState['retirementAward'] {
  const prior = state.retirementAward;
  if (prior?.owner === state.id && Number.isSafeInteger(prior.year) && prior.year <= state.currentYear &&
      (prior.amount === null || Number.isSafeInteger(prior.amount) && prior.amount >= 0)) return prior;
  if (state.retirement && Number.isSafeInteger(state.retirement.retiredYear) &&
      state.retirement.retiredYear <= state.currentYear) {
    return { owner: state.id, year: state.retirement.retiredYear, amount: null };
  }
  const record = [...state.chronicle,
    ...(readMilestoneArchive(state.milestoneArchive, state.id, state.currentYear, state.age)?.entries ?? [])]
    .find(e => e.type === 'career' && e.id.startsWith('retire_') && e.year <= state.currentYear &&
      e.title.startsWith('Retired from Active Service:'));
  return record ? { owner: state.id, year: record.year, amount: null } : undefined;
}

export function checkRetirementEligibility(
  state: CharacterState,
  catalog: GameCatalog
): RetirementEligibilityResult {
  catalog = catalogForCharacter(catalog,state);
  const reasons: string[] = [];
  const currentJob = isScenarioCurrentJob(state)?undefined:getJobById(catalog, state.currentJobId);
  const totalYearsServed = getTotalCareerYearsServed(state);

  // Determine reference role & salary (prefer active job; otherwise highest-tier/latest career record)
  let referenceJobTitle: string | null = currentJob?.title ?? null;
  let referenceSalary = currentJob?.salary ?? 0;

  if (!currentJob && state.careerHistory.some(h=>h.source!=='sovereign-scenario')) {
    const bestHistoryEntry = state.careerHistory.filter(h=>h.source!=='sovereign-scenario').reduce((best, entry) =>
      entry.rankTier >= best.rankTier ? entry : best
    );
    referenceJobTitle = bestHistoryEntry.title;
    const matchedJob = getJobById(catalog, bestHistoryEntry.jobId);
    referenceSalary = matchedJob?.salary ?? Math.max(2400, bestHistoryEntry.rankTier * 2600);
  }

  const pensionRate = Math.min(0.75, 0.25 + totalYearsServed * 0.02);
  const estimatedAnnualPension =
    (referenceSalary > 0 ? Math.max(600, Math.round(referenceSalary * pensionRate)) : 0) + allowance(state);
  const estimatedBonus = previousRetirementAward(state) ? 0 : Math.round(estimatedAnnualPension * 0.5);

  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Cannot retire while incarcerated');
  if (state.retirement) reasons.push('Already retired');
  if (isScenarioCurrentJob(state)) reasons.push('Leave the scenario office before ordinary retirement.');
  if (!currentJob && !state.careerHistory.some(h=>h.source!=='sovereign-scenario')) {
    reasons.push('Must hold a career role before retiring');
  }
  if (
    state.age < MIN_RETIREMENT_AGE &&
    totalYearsServed < MIN_RETIREMENT_SERVICE_YEARS
  ) {
    reasons.push(
      `Requires Age ${MIN_RETIREMENT_AGE}+ or ${MIN_RETIREMENT_SERVICE_YEARS}+ yrs total service (Age ${state.age}, ${totalYearsServed} yr${totalYearsServed === 1 ? '' : 's'})`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    totalYearsServed,
    estimatedAnnualPension,
    estimatedBonus,
    formerJobTitle: referenceJobTitle,
  };
}

export function retireFromCareer(
  state: CharacterState,
  catalog: GameCatalog
): RetireActionResult {
  catalog = catalogForCharacter(catalog,state);
  const check = checkRetirementEligibility(state, catalog);
  if (!check.eligible) {
    return {
      state,
      success: false,
      message: check.reasons[0] ?? 'Not eligible to retire.',
      annualPension: 0,
      retirementBonus: 0,
    };
  }

  const currentJob = isScenarioCurrentJob(state)?undefined:getJobById(catalog, state.currentJobId);
  const bestHistoryEntry =
    state.careerHistory.some(h=>h.source!=='sovereign-scenario')
      ? state.careerHistory.filter(h=>h.source!=='sovereign-scenario').reduce((best, entry) =>
          entry.rankTier >= best.rankTier ? entry : best
        )
      : null;

  const sale = quoteBusinessExit(state,catalog,'retirement');
  const formerJobTitle = currentJob?.title ?? bestHistoryEntry?.title ?? 'Galactic Veteran';
  const formerFactionId = currentJob?.faction ?? bestHistoryEntry?.factionId ?? state.factionId;
  const formerRankTier = Math.max(
    currentJob?.rankTier ?? 1,
    bestHistoryEntry?.rankTier ?? 1,
    state.highestRankTier ?? 1
  );

  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  const annualPension = check.estimatedAnnualPension;
  const retirementBonus = check.estimatedBonus;
  const previousAward = previousRetirementAward(state);
  const nextCredits = state.credits + retirementBonus;

  const retirement: RetirementState = {
    retiredYear: state.currentYear,
    retiredAge: state.age,
    formerJobTitle,
    formerFactionId,
    formerRankTier,
    totalYearsServed: check.totalYearsServed,
    annualPension,
  };

  const entry: ChronicleEntry = {
    id: makeLogId('retire', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Retired from Active Service: ${formerJobTitle}`,
    body: `After ${check.totalYearsServed} year${check.totalYearsServed === 1 ? '' : 's'} of service, you retired with honors, ${previousAward ? 'resuming pension without a repeat commendation' : `receiving a ${retirementBonus.toLocaleString()} cr commendation bonus`}, with an annual pension of ${annualPension.toLocaleString()} cr/yr.`,
  };

  const prevHeldOffice = state.electionState?.heldOffice ?? null;
  const nextElectionState = prevHeldOffice
    ? {
        ...ensureElectionState(state),
        heldOffice: null,
      }
    : state.electionState;

  const retiredState: CharacterState = settleBusinessCareerExit(state,{
    ...state,
    currentJobId: null,
    yearsInCurrentJob: 0,
    promotionMerit: 0,
    highestRankTier: Math.max(state.highestRankTier ?? 1, formerRankTier),
    retirement,
    retirementAward: previousAward ?? { owner: state.id, year: state.currentYear, amount: retirementBonus },
    politicalPromotionBoost: 0,
    pendingPromotionOffer: null,
    electionState: nextElectionState,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (previousAward ? 0 : 12), 0, 100),
    },
    careerHistory: updatedHistory,
    chronicle: prependChronicle(entry, state.chronicle),
  },catalog,'retirement');
  retiredState.unlockedRibbonIds = evaluateLifeRibbons(retiredState, catalog).unlockedRibbonIds;

  return {
    success: true,
    annualPension,
    retirementBonus,
    message: `Retired as ${formerJobTitle}! ${previousAward ? 'Commendation already awarded; ' : `+${retirementBonus.toLocaleString()} cr bonus & `}${annualPension.toLocaleString()} cr/yr pension.${sale ? " " + businessExitMessage(sale) : ""}`,
    state: dischargeService(retiredState),
  };
}

export function endRetirement(state: CharacterState): CharacterState {
  if (!state.retirement) return state;
  const prevTitle = state.retirement.formerJobTitle;
  const entry: ChronicleEntry = {
    id: makeLogId('unretire', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: 'Returned to Active Duty',
    body: `Stepped out of retirement (${prevTitle}) to rejoin the galactic workforce. Your annual pension is suspended while seeking new assignments.`,
  };
  return {
    ...state,
    retirement: null,
    retirementAward: previousRetirementAward(state),
    chronicle: prependChronicle(entry, state.chronicle),
  };
}
