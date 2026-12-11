import {
  MEDBAY_PATCH_COST,
  checkActivityEligibility,
  checkGalacticActivityEligibility,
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
import type {
  ActivityData,
  AnnualRoutineConfig,
  AnnualRoutineTrainFocus,
  CharacterState,
  GameCatalog,
  LifeActivity,
} from './types';

export const DEFAULT_ANNUAL_ROUTINE_CONFIG: AnnualRoutineConfig = {
  autoMedbay: true,
  autoFamilyCheckIn: false,
  autoWorkShift: true,
  autoTrainFocus: 'weakest',
};

export function getEffectiveRoutineConfig(state: CharacterState): AnnualRoutineConfig {
  return {
    ...DEFAULT_ANNUAL_ROUTINE_CONFIG,
    ...(state.annualRoutine ?? {}),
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

  // 3. Auto-Family Holo-Check-In if enabled and living contacts exist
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

  // 4. Spend remaining annual actions on targeted training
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
