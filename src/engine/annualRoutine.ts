import {replayActionRng} from './replay/model';
import {hasPendingMobility} from './lifeAvailability';
import { runUsualRoutine, getUsualRoutine } from './daily/routines';
import { affairsAlert } from './shadows';
import { legendAlert } from './legends';
import { alertFarshore } from './farshore';
import { boardAlert } from './companies';
import { due } from './letters';
import { ADULT_AGE } from './enginePrimitives';
import type { RngFn } from './enginePrimitives';
import { MEDBAY_PATCH_COST, treatWoundsMedbay } from './simulation/medicalCare';
import { ageUpYear } from './simulation/advanceYear';
import { checkPromotionEligibility } from './simulation/promotions';
import { executeJobOperation, getAvailableJobOperations } from './simulation/jobOperations';
import { hasPendingRoutineDecision, trainOnce, trainingFeesThisYear } from './training';
import { evaluateCareerGoalProgress } from './careerGoalPlanner';
import { performFamilyCheckIn } from './tacticalFeedback';
import { canTakeFreeRoutine } from './actionPoints';
import { ensureRealEstateState, hostHouseholdActivity } from './realEstateHousehold';
import { SHIP_ERRANDS, ensureShipInteriorState, launchShipErrand } from './shipInteriorEngine';
import { ensureUnderworldCantinaState, operateSyndicateRacket } from './underworldRackets';
import { ensureMentorshipState, trainWithMaster } from './sandbox/mentorship';
import { ensureYouthJourneyState, resolveYouthDrillOutcome, getYearlyYouthDrill } from './youthEngine';
import type {
  AutopilotYear,
  AnnualRoutineConfig,
  AnnualRoutinePresetId,
  CharacterState,
  FastForwardResult,
  GameCatalog,
} from './types';

export { resolveTrainingTargetStat } from './training';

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

export interface AnnualRoutineExecutionResult {
  state: CharacterState;
  stepsExecuted: string[];
  summary: string;
}

export function executeAnnualRoutine(
  state: CharacterState,
  catalog: GameCatalog,
  configOverride?: Partial<AnnualRoutineConfig>,
  rng: RngFn = replayActionRng(state,"annual-routine")
): AnnualRoutineExecutionResult {
  if (!state.alive || state.prison || hasPendingRoutineDecision(state)) {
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
  // This new optional habit never selects an interest, invitation, purchase or consequential choice.
  const usual = getUsualRoutine(cur,catalog);
  if(usual.status==='ready'){
    const routine=runUsualRoutine(cur,catalog);
    if(routine.success){cur=routine.state;stepsExecuted.push('Usual routine: '+usual.label+' (0 cr)');}
  }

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
        stepsExecuted.push(workRes.passed ? chosenOp.title : `${chosenOp.title} (setback)`);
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

  // 7. Auto-Family Holo-Check-In (free once-per-year routine; never burns main AP or Overtime)
  if (
    config.autoFamilyCheckIn &&
    canTakeFreeRoutine(cur, 'check_in').allowed &&
    cur.relationships.some((r) => r.alive !== false)
  ) {
    const famRes = performFamilyCheckIn(cur);
    if (famRes.success) {
      cur = famRes.state;
      stepsExecuted.push('Family Check-In (Free)');
    }
  }

  // 8. Spend remaining annual actions on targeted training (never triggers Overtime automatically)
  const trainLimit = Math.max(4, Math.min(7, cur.maxActionsPerYear));
  for (let i = 0; i < trainLimit && cur.actionsRemaining > 0 && config.autoTrainFocus !== 'none'; i++) {
    const attempt = trainOnce(cur, catalog, config.autoTrainFocus, rng, config.autoTrainBudget);
    if (!attempt.step) break;
    cur = attempt.state;
    stepsExecuted.push(attempt.step);
    if (attempt.setback && config.stopOnLowHealth !== false && cur.stats.health <= 38) break;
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
  /** Exclude routine log entries when identifying the final year's new events. */
  beforeLastAdvance: CharacterState;
}

function describeYear(
  before: CharacterState,
  routine: AnnualRoutineExecutionResult,
  after: CharacterState
): AutopilotYear {
  return {
    year: after.currentYear,
    age: after.age,
    steps: routine.stepsExecuted,
    actionsSpent: before.actionsRemaining - routine.state.actionsRemaining,
    trainingFees: trainingFeesThisYear(routine.state) - trainingFeesThisYear(before),
    creditDelta: after.credits - before.credits,
    statDeltas: {
      health: after.stats.health - before.stats.health,
      morale: after.stats.morale - before.stats.morale,
      intellect: after.stats.intellect - before.stats.intellect,
      combat: after.stats.combat - before.stats.combat,
      charisma: after.stats.charisma - before.stats.charisma,
      forceLevel: after.forceLevel - before.forceLevel,
    },
  };
}

function getPauseReason(
  before: CharacterState,
  after: CharacterState,
  config: AnnualRoutineConfig,
  catalog: GameCatalog
): string | undefined {
  if (!after.alive) return `${after.name} passed away (${after.causeOfDeath ?? 'final chapter'}).`;
  if (after.world?.finalScore != null && before.world?.finalScore == null) return 'Ten-year challenge complete.';
  if (after.pendingTurningPoint) return `Major turning point: ${after.pendingTurningPoint.title}.`;
  if (after.pendingTransitionId) return 'A new galactic era awaits your decision.';
  if (after.pendingCareerMilestoneId) return 'A career milestone is ready to claim.';
  // A branching encounter always needs player input, even in older saves with stopOnEvent off.
  if (after.pendingEventId) return 'An encounter awaits your choice.';
  if (after.electionState?.pendingResolution) {
    return `${after.electionState.pendingResolution.decisionDayLabel} results are in.`;
  }
  if (after.worldStory?.pendingArrival) {
    return `Choose your next move on arrival at ${after.worldStory.pendingArrival.planetName}.`;
  }
  if (after.worldStory?.lastRegimeAlertYear === after.currentYear) {
    return 'Your current world changed hands.';
  }
  if (!before.prison && after.prison) return `Detained at ${after.prison.facilityName}.`;
  if (before.age < 15 && after.age >= 15 && !after.youthJourney?.riteCompletedId) {
    return 'Your rite of passage is available.';
  }
  if (before.age < ADULT_AGE && after.age >= ADULT_AGE) {
    return 'You reached adulthood. Careers, real estate and starships are now available.';
  }
  if (config.stopOnLowHealth !== false) {
    if (!before.activeInjury && after.activeInjury) return `New injury · ${after.activeInjury.name}.`;
    if (after.stats.health <= 38) return `Low health · ${after.stats.health}/100 HP.`;
  }
  const rivalCount = (s: CharacterState) => (s.rivals ?? []).filter((r) => r.status === 'active').length;
  if (config.stopOnRival !== false && rivalCount(after) > rivalCount(before)) {
    return 'A new rival has appeared.';
  }
  if (
    after.pinnedCareerGoal &&
    evaluateCareerGoalProgress(after, catalog)?.canApplyNow &&
    !evaluateCareerGoalProgress(before, catalog)?.canApplyNow
  ) {
    return `You can now apply for ${after.pinnedCareerGoal.title}.`;
  }
  const eligible = (s: CharacterState) => s.currentJobId && checkPromotionEligibility(s, catalog).eligible;
  if (config.stopOnPromotion !== false && (after.pendingPromotionOffer || (eligible(after) && !eligible(before)))) {
    return 'You qualify for a promotion.';
  }
}

/** Advance one to ten years, keeping a bounded report for just the most recent run. */
export function runSmartYears(
  state: CharacterState,
  years: number,
  catalog: GameCatalog,
  rng?: RngFn
): SmartSimResult {
  const targetYears = Math.max(1, Math.min(10, Math.round(years)));
  const config = getEffectiveRoutineConfig(state);
  const reports: AutopilotYear[] = [];
  let cur = state;
  let beforeLastAdvance = state;
  let pauseReason: string | undefined;

  while (reports.length < targetYears) {
    if(hasPendingMobility(cur)){pauseReason="Resolve the current passage or arrival before advancing.";break;}
    const decision = affairsAlert(cur) ?? boardAlert(cur) ?? alertFarshore(cur) ?? legendAlert(cur);
    if (decision) { pauseReason = decision; break; }
    const waiting = due(cur);
    if (waiting) {
      pauseReason = `You promised to meet ${waiting.name}. Open Letters in Story.`;
      break;
    }
    if (!cur.alive || hasPendingRoutineDecision(cur)) {
      pauseReason = cur.alive ? 'Resolve the pending decision first.' : 'This life has ended.';
      break;
    }
    const before = cur;
    const routine = executeAnnualRoutine(before, catalog, config, rng);
    beforeLastAdvance = routine.state;
    cur = ageUpYear(beforeLastAdvance, catalog, rng);
    reports.push(describeYear(before, routine, cur));
    const promise = due(cur);
    pauseReason = promise ? `You promised to meet ${promise.name}. Open Letters in Story.` : affairsAlert(cur) ?? boardAlert(cur) ?? alertFarshore(cur) ?? legendAlert(cur) ?? getPauseReason(before, cur, config, catalog);
    if (pauseReason) break;
  }

  const yearsAdvanced = reports.length;
  const totalStepsExecuted = reports.reduce((sum, report) => sum + report.steps.length, 0);
  return {
    state: yearsAdvanced
      ? { ...cur, lastAutopilotRun: { characterId: cur.id, years: reports, pauseReason } }
      : cur,
    yearsAdvanced,
    totalStepsExecuted,
    beforeLastAdvance,
    lastRoutineSteps: reports.at(-1)?.steps ?? [],
    stoppedEarly: yearsAdvanced < targetYears,
    stopReason: pauseReason
      ? `Age ${cur.age} · ${pauseReason}`
      : `Advanced ${yearsAdvanced} year${yearsAdvanced === 1 ? '' : 's'} · ${totalStepsExecuted} automated action${totalStepsExecuted === 1 ? '' : 's'}.`,
  };
}
