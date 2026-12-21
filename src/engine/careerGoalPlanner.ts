import { ADULT_AGE } from './enginePrimitives';
import { checkJobEligibility } from './simulation/employment';
import { getCharacterCareerTier, getFactionById, getJobById, getPlanetById } from './catalogIndex';
import {
  buildJobRequirementChecklist,
  type RequirementCheckItem,
} from './tacticalFeedback';
import type {
  CharacterState,
  GameCatalog,
  JobData,
  PinnedCareerGoal,
} from './types';

export type CareerGoalActionRoute =
  | 'completed'
  | 'apply'
  | 'promote'
  | 'travel'
  | 'train_intellect'
  | 'train_combat'
  | 'train_charisma'
  | 'train_force'
  | 'faction_op'
  | 'defect'
  | 'wait_age'
  | 'locked';

export interface CareerGoalEvaluation {
  goal: PinnedCareerGoal;
  liveJob: JobData | null;
  isCurrentRole: boolean;
  isSameEra: boolean;
  checklist: RequirementCheckItem[];
  metCount: number;
  totalCount: number;
  progressPct: number;
  canApplyNow: boolean;
  needsPromotionTrack: boolean;
  primaryStatGap: 'intellect' | 'combat' | 'charisma' | 'force' | null;
  statusLabel: string;
  nextActionLabel: string;
  nextActionRoute: CareerGoalActionRoute;
  targetPlanetId?: string;
}

export function buildPinnedCareerGoal(
  job: JobData,
  state: CharacterState
): PinnedCareerGoal {
  const eraId =
    Array.isArray(job.era) && job.era.length > 0
      ? job.era.includes(state.eraId)
        ? state.eraId
        : job.era[0]
      : state.eraId;
  return {
    jobId: job.id,
    title: job.title,
    factionId: job.faction,
    eraId,
    rankTier: job.rankTier,
    salary: job.salary,
    pinnedYear: state.currentYear,
    minAge: job.requirements.minAge ?? job.requirements.min_age ?? ADULT_AGE,
    minFactionRep: job.requirements.minFactionRep ?? job.requirements.reputation ?? -100,
    requiredPlanetIds: Array.isArray(job.requirements.planetIds)
      ? job.requirements.planetIds.filter(Boolean)
      : [],
    minStats: { ...job.requirements.minStats },
    forceRequired: Boolean(job.requirements.force?.requiredSensitive),
    minForceLevel: job.requirements.force?.minForceLevel ?? 0,
    allowedSpecies: Array.isArray(job.requirements.species)
      ? [...job.requirements.species]
      : undefined,
  };
}

export function pinCareerGoal(
  state: CharacterState,
  job: JobData
): CharacterState {
  return {
    ...state,
    pinnedCareerGoal: buildPinnedCareerGoal(job, state),
  };
}

export function clearCareerGoal(state: CharacterState): CharacterState {
  if (!state.pinnedCareerGoal) return state;
  return {
    ...state,
    pinnedCareerGoal: null,
  };
}

function buildFallbackSyntheticJob(goal: PinnedCareerGoal): JobData {
  return {
    id: goal.jobId,
    title: goal.title,
    era: [goal.eraId],
    faction: goal.factionId,
    rankTier: goal.rankTier,
    rankLabel: `Tier ${goal.rankTier}`,
    salary: goal.salary,
    description: '',
    requirements: {
      minAge: goal.minAge ?? ADULT_AGE,
      minFactionRep: goal.minFactionRep ?? -100,
      planetIds: goal.requiredPlanetIds ?? [],
      minStats: goal.minStats ?? {},
      species: goal.allowedSpecies ?? [],
      force: {
        requiredSensitive: Boolean(goal.forceRequired),
        minForceLevel: goal.minForceLevel ?? 0,
      },
    },
    promotionPath: {
      nextJobId: null,
      yearsRequired: 2,
    },
    riskLevel: {
      level: 'low',
      annualInjuryChance: 0,
      annualFatalityChance: 0,
      notes: '',
    },
    annualStatGrowth: {},
  };
}

export function evaluateCareerGoalProgress(
  state: CharacterState,
  catalog: GameCatalog
): CareerGoalEvaluation | null {
  const goal = state.pinnedCareerGoal;
  if (!goal) return null;

  const liveJob = getJobById(catalog, goal.jobId) ?? null;
  const evalJob = liveJob ?? buildFallbackSyntheticJob(goal);
  const isCurrentRole = state.currentJobId === goal.jobId;
  const isSameEra =
    !Array.isArray(evalJob.era) ||
    evalJob.era.length === 0 ||
    evalJob.era.includes(state.eraId);

  const checklist = buildJobRequirementChecklist(state, evalJob, catalog);
  const totalCount = Math.max(1, checklist.length);
  const metCount = checklist.filter((item) => item.met).length;
  const progressPct = isCurrentRole
    ? 100
    : Math.max(0, Math.min(100, Math.round((metCount / totalCount) * 100)));

  const eligibility = checkJobEligibility(state, evalJob, catalog);
  const playerTier = getCharacterCareerTier(state, catalog);
  const isDirectJediPadawan =
    evalJob.faction === 'jedi_order' &&
    evalJob.rankTier === 2 &&
    /padawan|journeyer/i.test(evalJob.title) &&
    state.forceSensitive &&
    state.age >= 12;
  const needsPromotionTrack =
    !isCurrentRole && evalJob.rankTier > playerTier && !isDirectJediPadawan;

  let primaryStatGap: CareerGoalEvaluation['primaryStatGap'] = null;
  for (const item of checklist) {
    if (item.met) continue;
    if (item.id === 'stat_intellect') {
      primaryStatGap = 'intellect';
      break;
    }
    if (item.id === 'stat_combat') {
      primaryStatGap = 'combat';
      break;
    }
    if (item.id === 'stat_charisma') {
      primaryStatGap = 'charisma';
      break;
    }
    if (item.id === 'force_level') {
      primaryStatGap = 'force';
      break;
    }
  }

  if (isCurrentRole) {
    return {
      goal,
      liveJob,
      isCurrentRole: true,
      isSameEra,
      checklist,
      metCount: checklist.length,
      totalCount: checklist.length,
      progressPct: 100,
      canApplyNow: false,
      needsPromotionTrack: false,
      primaryStatGap: null,
      statusLabel: 'Active Role Achieved',
      nextActionLabel: 'Role Active',
      nextActionRoute: 'completed',
    };
  }

  if (!isSameEra) {
    return {
      goal,
      liveJob,
      isCurrentRole: false,
      isSameEra: false,
      checklist,
      metCount,
      totalCount,
      progressPct,
      canApplyNow: false,
      needsPromotionTrack,
      primaryStatGap,
      statusLabel: `Target belongs to another Galactic Era (${goal.eraId})`,
      nextActionLabel: 'Await Era Transition',
      nextActionRoute: 'locked',
    };
  }

  if (eligibility.eligible) {
    return {
      goal,
      liveJob,
      isCurrentRole: false,
      isSameEra: true,
      checklist,
      metCount,
      totalCount,
      progressPct: 100,
      canApplyNow: true,
      needsPromotionTrack: false,
      primaryStatGap: null,
      statusLabel: 'All Requirements Met — Ready to Apply!',
      nextActionLabel: `Apply for ${goal.title}`,
      nextActionRoute: 'apply',
    };
  }

  const unmet = checklist.filter((i) => !i.met);
  const firstUnmet = unmet[0];
  let nextActionLabel = firstUnmet?.gapText ?? 'Build Qualifications';
  let nextActionRoute: CareerGoalActionRoute = 'locked';
  let targetPlanetId: string | undefined;

  if (unmet.some((u) => u.id === 'species' || u.id === 'force_sensitive')) {
    const immutable = unmet.find((u) => u.id === 'species' || u.id === 'force_sensitive')!;
    nextActionLabel = immutable.gapText ?? 'Genetic / Force Restriction';
    nextActionRoute = 'locked';
  } else if (unmet.some((u) => u.id === 'rival')) {
    const fac = getFactionById(catalog, evalJob.faction);
    nextActionLabel = `Defect to ${fac?.shortName ?? evalJob.faction}`;
    nextActionRoute = 'defect';
  } else if (unmet.some((u) => u.id === 'planet')) {
    const reqPlanetId = evalJob.requirements.planetIds?.[0];
    const reqPlanetName = reqPlanetId ? getPlanetById(catalog, reqPlanetId)?.name : undefined;
    targetPlanetId = reqPlanetId;
    nextActionLabel = reqPlanetName ? `Travel to ${reqPlanetName}` : 'Travel to Required World';
    nextActionRoute = 'travel';
  } else if (primaryStatGap) {
    const labelMap: Record<NonNullable<typeof primaryStatGap>, string> = {
      intellect: 'Train Intellect',
      combat: 'Train Combat',
      charisma: 'Train Charisma',
      force: 'Meditate & Train Force',
    };
    const routeMap: Record<NonNullable<typeof primaryStatGap>, CareerGoalActionRoute> = {
      intellect: 'train_intellect',
      combat: 'train_combat',
      charisma: 'train_charisma',
      force: 'train_force',
    };
    nextActionLabel = labelMap[primaryStatGap];
    nextActionRoute = routeMap[primaryStatGap];
  } else if (unmet.some((u) => u.id === 'rep')) {
    const fac = getFactionById(catalog, evalJob.faction);
    nextActionLabel = `Boost ${fac?.shortName ?? 'Faction'} Standing`;
    nextActionRoute = 'faction_op';
  } else if (needsPromotionTrack) {
    nextActionLabel = state.currentJobId
      ? `Advance Rank Tier (T${playerTier} → T${evalJob.rankTier})`
      : 'Start Entry Role & Climb Ranks';
    nextActionRoute = 'promote';
  } else if (unmet.some((u) => u.id === 'age')) {
    nextActionLabel = unmet.find((u) => u.id === 'age')!.gapText ?? 'Age Up';
    nextActionRoute = 'wait_age';
  }

  return {
    goal,
    liveJob,
    isCurrentRole: false,
    isSameEra: true,
    checklist,
    metCount,
    totalCount,
    progressPct,
    canApplyNow: false,
    needsPromotionTrack,
    primaryStatGap,
    statusLabel: `${metCount}/${totalCount} Prerequisites Met`,
    nextActionLabel,
    nextActionRoute,
    targetPlanetId,
  };
}
