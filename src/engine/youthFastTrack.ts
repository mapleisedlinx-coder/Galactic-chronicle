import { lifeDecisionBusy } from './lifeAvailability';
import type { CharacterState, GameCatalog } from './types';
import { formatGalacticYear } from './enginePrimitives';
import type { RngFn } from './enginePrimitives';
import { ageUpYear } from './simulation/advanceYear';
import { schoolFor, schoolOptions } from './fieldNotes';

export interface StartingAgePreset {
  id: 'birth' | 'apprentice' | 'adult';
  age: number;
  label: string;
  tag: string;
  subtitle: string;
}

export const STARTING_AGE_PRESETS: readonly StartingAgePreset[] = [
  {
    id: 'birth',
    age: 0,
    label: 'Birth (Age 0)',
    tag: 'Full Chronicle',
    subtitle: 'Experience early family life, childhood capers, and youth clubs from day one.',
  },
  {
    id: 'apprentice',
    age: 12,
    label: 'Apprentice (Age 12)',
    tag: 'Skip Cradle',
    subtitle: 'Begin at coming-of-age training with career apprenticeships ready immediately.',
  },
  {
    id: 'adult',
    age: 18,
    label: 'Young Adult (Age 18)',
    tag: 'Instant Action',
    subtitle: 'Jump straight into careers, interstellar travel, starships, and galactic politics.',
  },
] as const;

export interface YouthFastTrackResult {
  state: CharacterState;
  yearsAdvanced: number;
  targetAge: number;
  reachedTarget: boolean;
  stoppedReason: string;
  deltas: {
    credits: number;
    intellect: number;
    combat: number;
    charisma: number;
    morale: number;
  };
}

/**
 * Advances a young character smoothly toward Age 12 (Apprenticeships) or Age 16
 * (Coming of Age / Careers), pausing immediately if a major branching encounter,
 * era turning point, detention, or mortality event occurs.
 */
export function fastForwardToYouthMilestone(
  state: CharacterState,
  catalog: GameCatalog,
  targetAge: 12 | 16 = 16,
  rng: RngFn = Math.random
): YouthFastTrackResult {
  if (!state.alive || state.prison || state.age >= targetAge) {
    return {
      state,
      yearsAdvanced: 0,
      targetAge,
      reachedTarget: state.age >= targetAge && !lifeDecisionBusy(state),
      stoppedReason:
        !state.alive
          ? 'Character is no longer living.'
          : state.prison
            ? 'Cannot fast-forward while detained.'
            : lifeDecisionBusy(state) ? 'Finish the current decision first.' : `Already reached Age ${targetAge}.`,
      deltas: { credits: 0, intellect: 0, combat: 0, charisma: 0, morale: 0 },
    };
  }

  const startCredits = state.credits;
  const startInt = state.stats.intellect;
  const startCmb = state.stats.combat;
  const startCha = state.stats.charisma;
  const startMor = state.stats.morale;

  let cur = state;
  let yearsAdvanced = 0;
  let stoppedReason = '';

  const maxSteps = Math.max(0, targetAge - state.age);
  for (let i = 0; i < maxSteps; i += 1) {
    if (
      lifeDecisionBusy(cur)
    ) {
      stoppedReason = cur.pendingTransitionId
        ? `Paused at Age ${cur.age}: Galactic Era Turning Point awaits.`
        : cur.pendingEventId
          ? `Paused at Age ${cur.age}: Defining childhood decision awaits.`
          : `Paused at Age ${cur.age}.`;
      break;
    }

    const previous=cur;
    cur = ageUpYear(cur, catalog, rng);
    const advanced=cur.currentYear-previous.currentYear;
    if(advanced!==1||cur.age!==previous.age+1){cur=previous;stoppedReason=`Paused at Age ${cur.age}: Finish the current decision before advancing.`;break;}
    yearsAdvanced += advanced;

    if (!cur.alive) {
      stoppedReason = `Stopped at Age ${cur.age}: ${cur.name} passed away.`;
      break;
    }
    if (cur.prison) {
      stoppedReason = `Paused at Age ${cur.age}: Detained at ${cur.prison.facilityName}.`;
      break;
    }
    if (cur.pendingTransitionId) {
      stoppedReason = `Paused at Age ${cur.age}: Galactic Era Turning Point triggered!`;
      break;
    }
    if (cur.pendingEventId) {
      stoppedReason = `Paused at Age ${cur.age}: Branching childhood encounter awaits your choice.`;
      break;
    }
    if (cur.pendingCareerMilestoneId) {
      stoppedReason = `Paused at Age ${cur.age}: Defining milestone awaits your choice.`;
      break;
    }
    if (cur.pendingPromotionOffer) {
      stoppedReason = `Paused at Age ${cur.age}: Promotion offer awaits your decision.`;
      break;
    }
    if (cur.electionState?.pendingResolution) {
      stoppedReason = `Paused at Age ${cur.age}: Election results await resolution.`;
      break;
    }
    if(lifeDecisionBusy(cur)){stoppedReason=`Paused at Age ${cur.age}: A meaningful decision or arrival awaits.`;break;}
    if (cur.age >= targetAge) {
      break;
    }
  }

  const reachedTarget =
    cur.age >= targetAge &&
    !lifeDecisionBusy(cur);
  if (!stoppedReason) {
    stoppedReason =
      targetAge === 12
        ? `Advanced ${yearsAdvanced} yr to Age ${cur.age} (${formatGalacticYear(cur.currentYear)}) — Career Apprenticeships unlocked.`
        : `Advanced ${yearsAdvanced} yr to Age ${cur.age} (${formatGalacticYear(cur.currentYear)}) — First-work age reached; age-eligible opportunities open, with adult restrictions unchanged.`;
  }

  return {
    state: cur,
    yearsAdvanced,
    targetAge,
    reachedTarget,
    stoppedReason,
    deltas: {
      credits: cur.credits - startCredits,
      intellect: cur.stats.intellect - startInt,
      combat: cur.stats.combat - startCmb,
      charisma: cur.stats.charisma - startCha,
      morale: cur.stats.morale - startMor,
    },
  };
}

export interface ApprenticeshipOptionPreview {
  id: string;
  title: string;
  mentor: string;
  rival: string;
  sampleCareers: string[];
  isEnclave: boolean;
}

export interface ApprenticeshipShowcase {
  phase: 'too_young' | 'open' | 'enrolled' | 'ready_to_redeem' | 'redeemed';
  activeSchoolTitle?: string;
  activeMentor?: string;
  activeRival?: string;
  sampleMatchingCareers: string[];
  options: ApprenticeshipOptionPreview[];
}

function findMatchingTier12Jobs(
  catalog: GameCatalog,
  eraId: string,
  schoolId: string,
  pattern: string
): string[] {
  const era = catalog.eras.find((e) => e.id === eraId);
  const activeFactions = new Set(era?.activeFactions ?? []);
  const re = new RegExp(pattern, 'i');
  return catalog.jobs
    .filter((job) => {
      if (job.rankTier < 1 || job.rankTier > 2) return false;
      if (activeFactions.size > 0 && job.faction && !activeFactions.has(job.faction)) return false;
      if (schoolId === 'enclave') return job.faction === 'jedi_order';
      return re.test(job.title);
    })
    .slice(0, 3)
    .map((j) => j.title);
}

/**
 * Surfaces era-appropriate Ages 12-15 Apprenticeships with mentor, rival, and
 * concrete Tier 1-2 adult job interview previews.
 */
export function getApprenticeshipShowcase(
  state: CharacterState,
  catalog: GameCatalog
): ApprenticeshipShowcase {
  const enrolled = schoolFor(state);
  if (enrolled) {
    const sampleMatchingCareers = findMatchingTier12Jobs(
      catalog,
      state.eraId,
      enrolled.id,
      enrolled.pattern
    );
    const phase = state.apprenticeship?.used
      ? 'redeemed'
      : state.age >= 16
        ? 'ready_to_redeem'
        : 'enrolled';
    return {
      phase,
      activeSchoolTitle: enrolled.title,
      activeMentor: enrolled.mentor,
      activeRival: enrolled.rival,
      sampleMatchingCareers,
      options: [],
    };
  }

  if (state.age < 12) {
    return {
      phase: 'too_young',
      sampleMatchingCareers: [],
      options: [],
    };
  }

  const opts = schoolOptions(state, catalog).map((school) => ({
    id: school.id,
    title: school.title,
    mentor: school.mentor,
    rival: school.rival,
    sampleCareers: findMatchingTier12Jobs(catalog, state.eraId, school.id, school.pattern),
    isEnclave: school.id === 'enclave',
  }));

  return {
    phase: opts.length > 0 ? 'open' : 'too_young',
    sampleMatchingCareers: [],
    options: opts,
  };
}
