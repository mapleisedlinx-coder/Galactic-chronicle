import {
  ADULT_AGE,
  MEDBAY_PATCH_COST,
  ageUpYear,
  checkActivityEligibility,
  checkGalacticActivityEligibility,
  checkPromotionEligibility,
  executeJobOperation,
  getAvailableActivitiesForCharacter,
  getAvailableJobOperations,
  performActivity,
  performLifeActivity,
  trainForcePower,
  treatWoundsMedbay,
  type RngFn,
} from './engine';
import { evaluateCareerGoalProgress } from './careerGoalPlanner';
import { performFamilyCheckIn } from './tacticalFeedback';
import { ensureRealEstateState, hostHouseholdActivity } from './realEstateHousehold';
import { SHIP_ERRANDS, ensureShipInteriorState, launchShipErrand } from './shipInteriorEngine';
import { ensureUnderworldCantinaState, operateSyndicateRacket } from './underworldRackets';
import { ensureMentorshipState, trainWithMaster } from './sandboxFeatures';
import { ensureYouthJourneyState, resolveYouthDrillOutcome, getYearlyYouthDrill } from './youthEngine';
import type {
  ActivityData,
  AnnualRoutineConfig,
  AnnualRoutinePresetId,
  AnnualRoutineTrainFocus,
  CharacterState,
  FastForwardResult,
  GameCatalog,
  LifeActivity,
} from './types';

export interface AutopilotPresetDef {
  id: Exclude<AnnualRoutinePresetId, 'custom'>;
  label: string;
  shortLabel: string;
  summary: string;
  patch: Partial<AnnualRoutineConfig>;
}

export const AUTOPILOT_PRESETS: AutopilotPresetDef[] = [
  {
    id: 'balanced',
    label: 'Balanced Life',
    shortLabel: 'Balanced',
    summary: 'Medbay triage, job shifts, family check-ins, household steward & goal training.',
    patch: {
      presetId: 'balanced',
      autoMedbay: true,
      autoWorkShift: true,
      autoFamilyCheckIn: true,
      autoTrainFocus: 'weakest',
      autoYouthFocus: true,
      autoHouseholdSteward: true,
      autoShipErrand: false,
      autoRacketCollect: false,
      autoMentorCheckIn: true,
      stopOnEvent: true,
      stopOnLowHealth: true,
      stopOnPromotion: true,
      stopOnRival: true,
    },
  },
  {
    id: 'career',
    label: 'Career Climber',
    shortLabel: 'Career',
    summary: 'Prioritizes shifts, mentor check-ins, and career-goal skill training for rapid promotion.',
    patch: {
      presetId: 'career',
      autoMedbay: true,
      autoWorkShift: true,
      autoFamilyCheckIn: false,
      autoTrainFocus: 'weakest',
      autoYouthFocus: true,
      autoHouseholdSteward: true,
      autoShipErrand: false,
      autoRacketCollect: false,
      autoMentorCheckIn: true,
      stopOnEvent: true,
      stopOnLowHealth: true,
      stopOnPromotion: true,
      stopOnRival: true,
    },
  },
  {
    id: 'spacer',
    label: 'Spacer & Errands',
    shortLabel: 'Spacer',
    summary: 'Dispatches safe starship errands, keeps hull & health topped off, and trains between runs.',
    patch: {
      presetId: 'spacer',
      autoMedbay: true,
      autoWorkShift: true,
      autoFamilyCheckIn: false,
      autoTrainFocus: 'intellect',
      autoYouthFocus: true,
      autoHouseholdSteward: false,
      autoShipErrand: true,
      autoRacketCollect: false,
      autoMentorCheckIn: false,
      stopOnEvent: true,
      stopOnLowHealth: true,
      stopOnPromotion: true,
      stopOnRival: true,
    },
  },
  {
    id: 'syndicate',
    label: 'Shadow Syndicate',
    shortLabel: 'Syndicate',
    summary: 'Cools hot rackets or skims safe cuts, runs ship errands, and sharpens combat readiness.',
    patch: {
      presetId: 'syndicate',
      autoMedbay: true,
      autoWorkShift: true,
      autoFamilyCheckIn: false,
      autoTrainFocus: 'combat',
      autoYouthFocus: true,
      autoHouseholdSteward: false,
      autoShipErrand: true,
      autoRacketCollect: true,
      autoMentorCheckIn: false,
      stopOnEvent: true,
      stopOnLowHealth: true,
      stopOnPromotion: true,
      stopOnRival: true,
    },
  },
  {
    id: 'youth_growth',
    label: 'Academy & Youth',
    shortLabel: 'Youth',
    summary: 'Auto-tends childhood focus drills, keeps morale high, and pauses cleanly at coming-of-age.',
    patch: {
      presetId: 'youth_growth',
      autoMedbay: true,
      autoWorkShift: false,
      autoFamilyCheckIn: true,
      autoTrainFocus: 'weakest',
      autoYouthFocus: true,
      autoHouseholdSteward: false,
      autoShipErrand: false,
      autoRacketCollect: false,
      autoMentorCheckIn: true,
      stopOnEvent: true,
      stopOnLowHealth: true,
      stopOnPromotion: true,
      stopOnRival: true,
    },
  },
];

export const DEFAULT_ANNUAL_ROUTINE_CONFIG: AnnualRoutineConfig = {
  presetId: 'balanced',
  autoMedbay: true,
  autoFamilyCheckIn: false,
  autoWorkShift: true,
  autoTrainFocus: 'weakest',
  autoYouthFocus: true,
  autoHouseholdSteward: true,
  autoShipErrand: false,
  autoRacketCollect: false,
  autoMentorCheckIn: false,
  stopOnEvent: true,
  stopOnLowHealth: true,
  stopOnPromotion: true,
  stopOnRival: true,
};

export function getEffectiveRoutineConfig(state: CharacterState): AnnualRoutineConfig {
  return {
    ...DEFAULT_ANNUAL_ROUTINE_CONFIG,
    ...(state.annualRoutine ?? {}),
  };
}

export function applyAutopilotPreset(
  state: CharacterState,
  presetId: Exclude<AnnualRoutinePresetId, 'custom'>
): CharacterState {
  const preset = AUTOPILOT_PRESETS.find((p) => p.id === presetId);
  if (!preset) return state;
  return {
    ...state,
    annualRoutine: {
      ...getEffectiveRoutineConfig(state),
      ...preset.patch,
      presetId,
    },
  };
}

export function updateAnnualRoutineConfig(
  state: CharacterState,
  patch: Partial<AnnualRoutineConfig>
): CharacterState {
  return {
    ...state,
    annualRoutine: {
      ...getEffectiveRoutineConfig(state),
      ...patch,
      presetId: patch.presetId ?? 'custom',
    },
  };
}

export function resolveTrainingTargetStat(
  state: CharacterState,
  catalog: GameCatalog,
  focus: AnnualRoutineTrainFocus
): 'intellect' | 'combat' | 'charisma' | 'force' | null {
  if (focus === 'none') return null;
  if (focus === 'force') {
    return state.forceSensitive ? 'force' : 'intellect';
  }
  if (focus === 'intellect' || focus === 'combat' || focus === 'charisma') {
    return focus;
  }

  // 'weakest' prioritizes any pinned Career Goal stat gap first, else lowest core attribute
  const goalEval = evaluateCareerGoalProgress(state, catalog);
  if (goalEval && !goalEval.isCurrentRole && goalEval.primaryStatGap) {
    if (goalEval.primaryStatGap !== 'force' || state.forceSensitive) {
      return goalEval.primaryStatGap;
    }
  }

  const candidates: Array<{ stat: 'intellect' | 'combat' | 'charisma' | 'force'; val: number }> = [
    { stat: 'intellect', val: state.stats.intellect },
    { stat: 'combat', val: state.stats.combat },
    { stat: 'charisma', val: state.stats.charisma },
  ];
  if (state.forceSensitive && state.age >= 6) {
    candidates.push({ stat: 'force', val: state.forceLevel });
  }
  candidates.sort((a, b) => a.val - b.val);
  return candidates[0]?.stat ?? 'intellect';
}

function findEligibleGalacticActivityForStat(
  state: CharacterState,
  catalog: GameCatalog,
  stat: 'intellect' | 'combat' | 'charisma'
): ActivityData | null {
  const pool = catalog.activities ?? [];
  const matching = pool.filter((act) => {
    const gain = Number(act.stat_effects?.[stat] ?? 0);
    if (gain <= 0) return false;
    return checkGalacticActivityEligibility(state, act, catalog).eligible;
  });

  if (matching.length > 0) {
    matching.sort((a, b) => {
      const aGain = Number(a.stat_effects?.[stat] ?? 0);
      const bGain = Number(b.stat_effects?.[stat] ?? 0);
      if (bGain !== aGain) return bGain - aGain;
      return (a.cost ?? 0) - (b.cost ?? 0);
    });
    return matching[0];
  }
  return null;
}

function findEligibleLifeActivityForStat(
  state: CharacterState,
  catalog: GameCatalog,
  stat: 'intellect' | 'combat' | 'charisma'
): LifeActivity | null {
  const available = getAvailableActivitiesForCharacter(state, catalog).filter(
    (act) => checkActivityEligibility(state, act).eligible
  );
  const matching = available.filter((act) => Number(act.effects?.[stat] ?? 0) > 0);
  if (matching.length > 0) {
    matching.sort((a, b) => {
      const aGain = Number(a.effects?.[stat] ?? 0);
      const bGain = Number(b.effects?.[stat] ?? 0);
      if (bGain !== aGain) return bGain - aGain;
      return (a.cost ?? 0) - (b.cost ?? 0);
    });
    return matching[0];
  }
  return available[0] ?? null;
}

export interface AnnualRoutineExecutionResult {
  state: CharacterState;
  stepsExecuted: string[];
  summary: string;
}

export function executeAnnualRoutine(
  state: CharacterState,
  catalog: GameCatalog,
  configOverride?: Partial<AnnualRoutineConfig>,
  rng: RngFn = Math.random
): AnnualRoutineExecutionResult {
  if (
    !state.alive ||
    state.prison ||
    state.pendingEventId ||
    state.pendingTransitionId ||
    state.pendingCareerMilestoneId
  ) {
    return {
      state,
      stepsExecuted: [],
      summary: 'Annual routine skipped while pending alert or lockdown is active.',
    };
  }

  const config: AnnualRoutineConfig = {
    ...getEffectiveRoutineConfig(state),
    ...(configOverride ?? {}),
  };

  let cur = state;
  const stepsExecuted: string[] = [];

  // 0. Streamlined Youth Auto-Drill (Ages 4–16, zero AP cost)
  if (config.autoYouthFocus && cur.age >= 4 && cur.age <= 16) {
    const journey = ensureYouthJourneyState(cur);
    if (journey.drillPlayedAge !== cur.age) {
      const drill = getYearlyYouthDrill(cur.age);
      const tier = rng() < 0.45 ? 'silver' : 'standard';
      const drillRes = resolveYouthDrillOutcome(cur, drill.id, tier, 'autopilot practice');
      if (drillRes.success) {
        cur = drillRes.state;
        stepsExecuted.push(`Youth Drill (${tier.toUpperCase()})`);
      }
    }
  }

  // 1. Auto-Medbay Triage if injured or low health and affordable
  if (
    config.autoMedbay &&
    cur.actionsRemaining > 0 &&
    cur.credits >= MEDBAY_PATCH_COST &&
    (Boolean(cur.activeInjury) || cur.stats.health < 60)
  ) {
    const medRes = treatWoundsMedbay(cur, catalog);
    if (medRes.success) {
      cur = medRes.state;
      stepsExecuted.push('Medbay Triage');
    }
  }

  // 2. Auto-Work Shift if employed and actions remain
  if (config.autoWorkShift && cur.actionsRemaining > 0 && cur.currentJobId) {
    const ops = getAvailableJobOperations(cur, catalog);
    const chosenOp = ops[0];
    if (chosenOp) {
      const workRes = executeJobOperation(cur, chosenOp.id, catalog, rng);
      if (workRes.success) {
        cur = workRes.state;
        stepsExecuted.push(chosenOp.title);
      }
    }
  }

  // 3. Auto-Mentor Session if apprenticed and actions remain
  if (config.autoMentorCheckIn && cur.actionsRemaining > 0) {
    const mentorship = ensureMentorshipState(cur);
    if (mentorship.activeMaster && mentorship.activeMaster.bond < 92) {
      const mRes = trainWithMaster(cur);
      if (mRes.success) {
        cur = mRes.state;
        stepsExecuted.push(`Master: ${mentorship.activeMaster.name}`);
      }
    }
  }

  // 4. Auto-Safe Ship Errand if starship owned and enabled
  if (
    config.autoShipErrand &&
    cur.actionsRemaining > 0 &&
    (cur.ownedStarshipIds ?? []).length > 0
  ) {
    const interior = ensureShipInteriorState(cur);
    if (interior.lastErrandYear !== cur.currentYear) {
      const safeErrand =
        SHIP_ERRANDS.find((e) => e.safeForAutopilot && cur.credits >= e.costCredits) ?? null;
      if (safeErrand) {
        const errRes = launchShipErrand(cur, safeErrand.id, rng);
        if (errRes.success) {
          cur = errRes.state;
          stepsExecuted.push(`Ship: ${safeErrand.title}`);
        }
      }
    }
  }

  // 5. Auto-Racket Manage (lay low if hot >= 65, else safe skim if low heat)
  if (config.autoRacketCollect && cur.age >= ADULT_AGE) {
    const uc = ensureUnderworldCantinaState(cur);
    const hotRacket = uc.rackets.find(
      (r) =>
        r.lastOpYear !== cur.currentYear &&
        (!r.bustedUntilYear || cur.currentYear >= r.bustedUntilYear) &&
        r.heatLevel >= 65
    );
    if (hotRacket) {
      const coolRes = operateSyndicateRacket(cur, hotRacket.id, 'lay_low', rng);
      if (coolRes.success) {
        cur = coolRes.state;
        stepsExecuted.push(`Cooled ${hotRacket.name}`);
      }
    } else if (cur.actionsRemaining > 0) {
      const readyRacket = uc.rackets.find(
        (r) =>
          r.lastOpYear !== cur.currentYear &&
          (!r.bustedUntilYear || cur.currentYear >= r.bustedUntilYear) &&
          r.heatLevel < 55
      );
      if (readyRacket) {
        const skimRes = operateSyndicateRacket(cur, readyRacket.id, 'skim_profit', rng);
        if (skimRes.success) {
          cur = skimRes.state;
          stepsExecuted.push(`Racket Skim`);
        }
      }
    }
  }

  // 6. Auto-Household Maintenance if primary property condition dips below 72%
  if (config.autoHouseholdSteward && cur.actionsRemaining > 0 && cur.realEstate?.properties.length) {
    const re = ensureRealEstateState(cur);
    const needsUpkeep = re.properties.some((p) => p.condition < 72);
    if (needsUpkeep && re.lastHouseholdActivityYear !== cur.currentYear && cur.credits >= 90) {
      const homeRes = hostHouseholdActivity(cur, 'chore_day');
      if (homeRes.success) {
        cur = homeRes.state;
        stepsExecuted.push('Home Maintenance');
      }
    }
  }

  // 7. Auto-Family Holo-Check-In if enabled and living contacts exist
  if (
    config.autoFamilyCheckIn &&
    cur.actionsRemaining > 0 &&
    cur.relationships.some((r) => r.alive !== false)
  ) {
    const famRes = performFamilyCheckIn(cur);
    if (famRes.success) {
      cur = famRes.state;
      stepsExecuted.push('Family Check-In');
    }
  }

  // 8. Spend remaining annual actions on targeted training
  let safetyGuard = 0;
  while (cur.actionsRemaining > 0 && config.autoTrainFocus !== 'none' && safetyGuard < 4) {
    safetyGuard += 1;
    const targetStat = resolveTrainingTargetStat(cur, catalog, config.autoTrainFocus);
    if (!targetStat) break;

    if (targetStat === 'force' && cur.forceSensitive) {
      const targetPower =
        (catalog.forcePowers ?? []).find((p) => cur.forceLevel >= p.min_force_stat) ??
        catalog.forcePowers?.[0];
      if (targetPower) {
        const forceRes = trainForcePower(cur, targetPower.id, catalog);
        if (forceRes.success) {
          cur = forceRes.state;
          stepsExecuted.push(`Force: ${targetPower.name}`);
          continue;
        }
      }
    }

    const fallbackStat: 'intellect' | 'combat' | 'charisma' =
      targetStat === 'force' ? 'intellect' : targetStat;
    const galacticAct = findEligibleGalacticActivityForStat(cur, catalog, fallbackStat);
    if (galacticAct) {
      const prevActions = cur.actionsRemaining;
      const actRes = performActivity(cur, galacticAct.id, catalog, rng);
      if (actRes.success) {
        cur = {
          ...actRes.state,
          actionsRemaining:
            actRes.state.actionsRemaining === prevActions
              ? Math.max(0, prevActions - 1)
              : actRes.state.actionsRemaining,
        };
        stepsExecuted.push(galacticAct.name);
        continue;
      }
    }

    const lifeAct = findEligibleLifeActivityForStat(cur, catalog, fallbackStat);
    if (!lifeAct) break;
    const lifeRes = performLifeActivity(cur, lifeAct.id, catalog, rng);
    if (!lifeRes.success) break;
    cur = lifeRes.state;
    stepsExecuted.push(lifeAct.name);
  }

  const summary =
    stepsExecuted.length > 0
      ? `Routine executed: ${stepsExecuted.join(' · ')}.`
      : 'No eligible routine actions needed this cycle.';

  return {
    state: cur,
    stepsExecuted,
    summary,
  };
}

export interface SmartSimResult extends FastForwardResult {
  totalStepsExecuted: number;
  lastRoutineSteps: string[];
}

/**
 * Runs up to `years` (1, 3, or 5) executing the configured Autopilot Routine each year
 * before advancing time, pausing immediately on critical alerts, events, promotions,
 * elections, low health, rival spawns, coming-of-age, or era shifts.
 */
export function runSmartYears(
  state: CharacterState,
  years: number,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): SmartSimResult {
  const targetYears = Math.max(1, Math.min(10, Math.round(years)));
  const config = getEffectiveRoutineConfig(state);
  let cur = state;
  let yearsAdvanced = 0;
  let totalStepsExecuted = 0;
  let lastRoutineSteps: string[] = [];

  for (let i = 0; i < targetYears; i += 1) {
    if (
      !cur.alive ||
      cur.pendingTransitionId ||
      cur.pendingEventId ||
      cur.pendingCareerMilestoneId
    ) {
      break;
    }

    if (!cur.prison) {
      const routine = executeAnnualRoutine(cur, catalog, config, rng);
      cur = routine.state;
      totalStepsExecuted += routine.stepsExecuted.length;
      if (routine.stepsExecuted.length > 0) {
        lastRoutineSteps = routine.stepsExecuted;
      }
    }

    const prevAge = cur.age;
    const prevHadInjury = Boolean(cur.activeInjury);
    const prevActiveRivalCount = (cur.rivals ?? []).filter((r) => r.status === 'active').length;
    const prevWasPromoReady =
      Boolean(cur.currentJobId) && checkPromotionEligibility(cur, catalog).eligible;
    const prevWasInPrison = Boolean(cur.prison);

    cur = ageUpYear(cur, catalog, rng);
    yearsAdvanced += 1;

    if (!cur.alive) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Stopped after ${yearsAdvanced} yr: ${cur.name} passed away (${cur.causeOfDeath ?? 'final chapter'}).`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (cur.pendingTransitionId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Galactic Era Turning Point triggered!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (cur.pendingCareerMilestoneId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Career Milestone unlocked!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (config.stopOnEvent !== false && cur.pendingEventId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Branching Encounter awaits your choice.`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (cur.electionState?.pendingResolution) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: ${cur.electionState.pendingResolution.decisionDayLabel} results arrived!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (cur.worldStory?.pendingArrival) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Planetary arrival on ${cur.worldStory.pendingArrival.planetName} awaits your decision.`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (cur.worldStory?.lastRegimeAlertYear === cur.currentYear) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Controlling regime changed on your current world!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (!prevWasInPrison && cur.prison) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Detained at ${cur.prison.facilityName}.`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (prevAge < 15 && cur.age >= 15 && !cur.youthJourney?.riteCompletedId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused at Age ${cur.age}: Coming-of-Age Rite of Passage unlocked!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (prevAge < ADULT_AGE && cur.age >= ADULT_AGE) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused at Age ${ADULT_AGE}: Adulthood reached — careers, real estate & starships unlocked!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    if (config.stopOnLowHealth !== false && ((!prevHadInjury && cur.activeInjury) || cur.stats.health <= 38)) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: cur.activeInjury
          ? `Paused after ${yearsAdvanced} yr: Sustained injury (${cur.activeInjury.name}).`
          : `Paused after ${yearsAdvanced} yr: Low Health warning (${cur.stats.health}/100).`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    const nextActiveRivalCount = (cur.rivals ?? []).filter((r) => r.status === 'active').length;
    if (config.stopOnRival !== false && nextActiveRivalCount > prevActiveRivalCount) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: A new Rival has marked you in the sector!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
    const nowPromoReady =
      Boolean(cur.currentJobId) && checkPromotionEligibility(cur, catalog).eligible;
    if (config.stopOnPromotion !== false && ((!prevWasPromoReady && nowPromoReady) || cur.pendingPromotionOffer)) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Eligible for Career Promotion!`,
        totalStepsExecuted,
        lastRoutineSteps,
      };
    }
  }

  return {
    state: cur,
    yearsAdvanced,
    stoppedEarly: false,
    stopReason: `Smart Routine advanced ${yearsAdvanced} yr${yearsAdvanced === 1 ? '' : 's'} (${totalStepsExecuted} automated action${totalStepsExecuted === 1 ? '' : 's'}).`,
    totalStepsExecuted,
    lastRoutineSteps,
  };
}
