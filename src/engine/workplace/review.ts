import {workSchedulePayFactor} from '../careerWork';
import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { getJobById } from '../catalogIndex';
import { makeUniqueChronicleId } from '../chronicleIds';
import { clampInteger } from '../limits';
import { checkPromotionEligibility, promoteCharacter } from '../simulation/promotions';
import { applyScaledStatMods } from '../statGrowth';
import type { CharacterState, GameCatalog, JobData } from '../types';
import type { PromotionReviewApproach } from './catalog';
import { ensureWorkplaceState } from './state';
import { getWorkplaceRoster } from './team';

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
  const effectiveSalary = Math.round(currentJob.salary * (1 + wp.salaryBonusPct / 100) * workSchedulePayFactor(state,currentJob.id,catalog));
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
  rng: RngFn = Math.random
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
      chronicle: prependChronicle(entry, next.chronicle),
    },
  };
}
