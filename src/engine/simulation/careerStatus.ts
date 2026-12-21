import type {
  CharacterState,
  GameCatalog,
  PromotionGapAnalysis,
  PromotionGapEntry,
  UnderworldSyndicateSummary,
} from '../types';
import { buildUnderworldSyndicateSummary } from '../underworldSmuggling';
import { clamp } from '../enginePrimitives';
import {
  evaluateStatCheck,
  getCurrentPlanet,
  getFactionById,
  getJobById,
  getJobsForEra,
} from '../catalogIndex';
import { checkJobEligibility, getRequiredPlanetsForJob } from './employment';
import { checkPromotionEligibility, getPromotionOptions } from './promotions';

export function getCareerStandingLabel(merit: number, yearsInJob: number): {
  label: string;
  colorClass: string;
} {
  const score = merit + yearsInJob * 4;
  if (score >= 100) return { label: 'Corps Exemplar', colorClass: 'text-[#4EBA87]' };
  if (score >= 70) return { label: 'Distinguished', colorClass: 'text-[#7DD3FC]' };
  if (score >= 40) return { label: 'Commended', colorClass: 'text-[#E0A43E]' };
  if (score >= 15) return { label: 'Reliable', colorClass: 'text-[#CBD5E1]' };
  return { label: 'Probationary', colorClass: 'text-[#94A3B8]' };
}

export function getUnderworldSyndicateSummary(
  state: CharacterState,
  catalog: GameCatalog
): UnderworldSyndicateSummary {
  return buildUnderworldSyndicateSummary(state, catalog, {
    getJobById,
    getJobsForEra,
    getFactionById,
    getPromotionOptions,
    checkJobEligibility,
  });
}

/**
 * Analyzes exact gaps between the character's current stats/merit/rep/tenure/planet
 * and the selected promotion branch, providing 1-tap prep shortcuts for mobile UI.
 */
export function getPromotionGapAnalysis(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): PromotionGapAnalysis | null {
  const check = checkPromotionEligibility(state, catalog, targetJobId);
  const opt =
    (targetJobId ? check.options.find((o) => o.targetJob.id === targetJobId) : undefined) ??
    check.options.find((o) => o.eligible) ??
    check.options[0];
  if (!opt) return null;

  const gaps: PromotionGapEntry[] = [];
  const currentJob = getJobById(catalog, state.currentJobId);
  const effYrs = opt.effectiveYearsRequired ?? currentJob?.promotionPath.yearsRequired ?? 2;
  const yrsServed = opt.yearsServed ?? state.yearsInCurrentJob;
  if (yrsServed < effYrs) {
    const missing = effYrs - yrsServed;
    gaps.push({
      kind: 'tenure',
      label: `Tenure (${yrsServed}/${effYrs} yrs)`,
      currentText: `${yrsServed} yrs`,
      requiredText: `${effYrs} yrs`,
      missingAmount: missing,
      shortcut: 'age_up',
      shortcutLabel: `Advance +${missing} yr${missing === 1 ? '' : 's'} (or earn 40 Merit)`,
    });
  }

  const reqMerit = opt.requiredMerit ?? 0;
  const curMerit = clamp(state.promotionMerit ?? 0, 0, 100);
  if (reqMerit > 0 && curMerit < reqMerit) {
    const missing = reqMerit - curMerit;
    gaps.push({
      kind: 'merit',
      label: `Duty Merit (${curMerit}/${reqMerit})`,
      currentText: `${curMerit}`,
      requiredText: `${reqMerit}`,
      missingAmount: missing,
      shortcut: 'duty_op',
      shortcutLabel: 'Run Field Op (+14–36 Merit)',
    });
  }

  const reqRep = opt.reqRep ?? 0;
  const curRep = opt.currentRep ?? 0;
  if (reqRep > 0 && curRep < reqRep) {
    const missing = reqRep - curRep;
    gaps.push({
      kind: 'rep',
      label: `Faction Standing (${curRep}/${reqRep})`,
      currentText: `${curRep}`,
      requiredText: `${reqRep}`,
      missingAmount: missing,
      shortcut: 'duty_op',
      shortcutLabel: 'Run Duty Op (+3–12 Rep)',
    });
  }

  const requiredPlanets = getRequiredPlanetsForJob(opt.targetJob, catalog);
  if (
    requiredPlanets.length > 0 &&
    !requiredPlanets.some((p) => p.id === state.currentPlanetId)
  ) {
    const dest = requiredPlanets[0];
    gaps.push({
      kind: 'planet',
      label: `Posting World (${dest.name})`,
      currentText: getCurrentPlanet(state, catalog)?.name ?? state.homeworld,
      requiredText: dest.name,
      missingAmount: 1,
      shortcut: 'travel_planet',
      shortcutLabel: `Travel to ${dest.name}`,
      planetId: dest.id,
      planetName: dest.name,
    });
  }

  // Parse stat/force/age blockers cleanly from evaluation reasons
  for (const reason of opt.reasons) {
    const statMatch = reason.match(/^Requires (Intellect|Combat|Charisma) (\d+)\+/i);
    if (statMatch) {
      const statKey = statMatch[1].toLowerCase() as 'intellect' | 'combat' | 'charisma';
      const reqVal = Number(statMatch[2]);
      const charismaBoost = statKey === 'charisma' ? Math.floor((state.politicalPromotionBoost ?? 0) / 5) : 0;
      const curVal =
        evaluateStatCheck(state, { stat: statKey, threshold: reqVal }, catalog).current +
        charismaBoost;
      gaps.push({
        kind: 'stat',
        label: `${statMatch[1]} (${curVal}/${reqVal}+)`,
        currentText: `${curVal}`,
        requiredText: `${reqVal}+`,
        missingAmount: Math.max(1, reqVal - curVal),
        shortcut: 'train_stat',
        shortcutLabel: `Boost ${statMatch[1]} via Duty Ops`,
      });
    } else if (/^Requires Force Attunement (\d+)\+/i.test(reason)) {
      const reqForce = Number(reason.match(/(\d+)\+/)?.[1] ?? 10);
      const curForce = evaluateStatCheck(
        state,
        { stat: 'forceLevel', threshold: reqForce },
        catalog
      ).current;
      gaps.push({
        kind: 'force',
        label: `Force Attunement (${curForce}/${reqForce}+)`,
        currentText: `${curForce}`,
        requiredText: `${reqForce}+`,
        missingAmount: Math.max(1, reqForce - curForce),
        shortcut: 'force_train',
        shortcutLabel: 'Train Force Power in Life',
      });
    } else if (/^Requires Age (\d+)\+/i.test(reason)) {
      const reqAge = Number(reason.match(/(\d+)\+/)?.[1] ?? 18);
      gaps.push({
        kind: 'age',
        label: `Minimum Age (${state.age}/${reqAge}+)`,
        currentText: `${state.age}`,
        requiredText: `${reqAge}+`,
        missingAmount: Math.max(1, reqAge - state.age),
        shortcut: 'age_up',
        shortcutLabel: `Age Up +${Math.max(1, reqAge - state.age)} yr`,
      });
    }
  }

  return {
    targetJobId: opt.targetJob.id,
    targetJobTitle: opt.targetJob.title,
    ready: opt.eligible,
    gaps,
    summaryText: opt.eligible
      ? `All requirements met — ready to promote to ${opt.targetJob.title}.`
      : gaps.length > 0
        ? `${gaps.length} gate${gaps.length === 1 ? '' : 's'} remaining: ${gaps.map((g) => g.label).join(' · ')}`
        : opt.reasons.join(' · '),
  };
}
