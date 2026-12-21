import { isOutOfActions, spendActionPoint } from './actionPoints';
import { evaluateCareerGoalProgress } from './careerGoalPlanner';
import { checkActivityEligibility } from './catalogIndex';
import { checkForcePowerEligibility, trainForcePower } from './simulation/forceTraining';
import { checkGalacticActivityEligibility, performActivity } from './simulation/planetActivities';
import { performLifeActivity } from './simulation/lifeActivities';
import type { RngFn } from './enginePrimitives';
import { getEffectiveAttributeCap } from './statGrowth';
import type { AnnualRoutineTrainFocus, CharacterState, GameCatalog } from './types';

type TrainingStat = Exclude<AnnualRoutineTrainFocus, 'weakest' | 'none'>;

export interface TrainingSession {
  stat: TrainingStat;
  kind: 'power' | 'galactic' | 'life';
  id: string;
  name: string;
  cost: number;
  risky: boolean;
}

export function trainingFeesThisYear(state: CharacterState): number {
  return state.trainingFees?.year === state.currentYear ? state.trainingFees.credits : 0;
}

export function hasPendingRoutineDecision(state: CharacterState): boolean {
  return Boolean(
    state.pendingEventId || state.pendingTransitionId || state.pendingCareerMilestoneId ||
    state.electionState?.pendingResolution || state.worldStory?.pendingArrival
  );
}

function trainingTargets(
  state: CharacterState,
  catalog: GameCatalog,
  focus: AnnualRoutineTrainFocus
): TrainingStat[] {
  if (focus === 'none') return [];
  const value = (stat: TrainingStat) => stat === 'force' ? state.forceLevel : state.stats[stat];
  const canGrow = (stat: TrainingStat) =>
    (stat !== 'force' || state.forceSensitive) &&
    value(stat) < getEffectiveAttributeCap(state, stat === 'force' ? 'forceLevel' : stat);

  if (focus !== 'weakest') return canGrow(focus) ? [focus] : [];

  const goal = evaluateCareerGoalProgress(state, catalog);
  const priority = goal?.isSameEra && !goal.isCurrentRole ? goal.primaryStatGap : null;
  const stats: TrainingStat[] = ['intellect', 'combat', 'charisma'];
  if (state.forceSensitive && state.age >= 6) stats.push('force');
  return stats.filter(canGrow).sort((a, b) => {
    if (a === priority) return -1;
    if (b === priority) return 1;
    return value(a) - value(b);
  });
}

export function resolveTrainingTargetStat(
  state: CharacterState,
  catalog: GameCatalog,
  focus: AnnualRoutineTrainFocus
): TrainingStat | null {
  return trainingTargets(state, catalog, focus)[0] ?? null;
}

/** Pure preview. No simulated rolls, AP deductions, or saves. */
export function planTrainingSession(
  state: CharacterState,
  catalog: GameCatalog,
  focus: AnnualRoutineTrainFocus,
  budget = state.annualRoutine?.autoTrainBudget
): TrainingSession | null {
  if (!state.alive || state.prison || hasPendingRoutineDecision(state) || isOutOfActions(state)) {
    return null;
  }
  const remaining = budget == null ? Infinity : Math.max(0, budget - trainingFeesThisYear(state));

  // Smart training tries the next skill if the preferred one has no eligible session.
  // A specific focus never silently switches skills.
  for (const stat of trainingTargets(state, catalog, focus)) {
    if (stat === 'force') {
      const power = catalog.forcePowers?.find((p) => checkForcePowerEligibility(state, p).eligible);
      if (power) {
        return { stat, kind: 'power', id: power.id, name: power.name, cost: 0, risky: true };
      }
    }

    const key = stat === 'force' ? 'forceLevel' : stat;
    const candidates: Array<TrainingSession & { gain: number }> = [];
    for (const act of catalog.activities ?? []) {
      const gain = act.stat_effects?.[key] ?? 0;
      if (gain <= 0 || act.cost > remaining || act.gambling || act.category === 'underworld_heat') continue;
      if (!checkGalacticActivityEligibility(state, act, catalog).eligible) continue;
      candidates.push({
        stat, kind: 'galactic', id: act.id, name: act.name, cost: act.cost, gain,
        risky: act.risk_chance > 0 || (act.stat_effects.health ?? 0) < 0,
      });
    }
    for (const act of catalog.life.activities) {
      const gain = act.effects[key] ?? 0;
      if (gain <= 0 || act.cost > remaining || act.category === 'income') continue;
      if (!checkActivityEligibility(state, act).eligible) continue;
      candidates.push({
        stat, kind: 'life', id: act.id, name: act.name, cost: act.cost, gain,
        risky: (act.effects.health ?? 0) < 0,
      });
    }
    candidates.sort((a, b) => b.gain - a.gain || a.cost - b.cost || Number(a.risky) - Number(b.risky));
    if (candidates.length) return candidates[0];
  }
  return null;
}

export function trainOnce(
  state: CharacterState,
  catalog: GameCatalog,
  focus: AnnualRoutineTrainFocus,
  rng: RngFn = Math.random,
  budget = state.annualRoutine?.autoTrainBudget
) {
  const session = planTrainingSession(state, catalog, focus, budget);
  if (!session) return { state, step: null, setback: false, message: 'No eligible training session.' };

  const { kind, id, name, cost } = session;
  const result = kind === 'power'
    ? trainForcePower(state, id, catalog, rng)
    : kind === 'galactic'
      ? performActivity(state, id, catalog, rng, { deferSave: true })
      : performLifeActivity(state, id, catalog, rng);

  // A backlash is a resolved attempt with real damage and AP cost, unlike a blocked action.
  if (!result.success && result.state === state) {
    return { state, step: null, setback: false, message: result.message };
  }
  const setback = !result.success || ('outcome' in result && result.outcome === 'risk');
  const alreadySpent = result.state.actionsRemaining < state.actionsRemaining;
  const postApState = alreadySpent
    ? result.state
    : spendActionPoint(result.state, `train:${focus}`, 1).state;
  const next: CharacterState = {
    ...postApState,
    trainingFees: { year: state.currentYear, credits: trainingFeesThisYear(state) + cost },
  };
  const { stat } = session;
  const gain = stat === 'force'
    ? next.forceLevel - state.forceLevel
    : next.stats[stat] - state.stats[stat];
  return {
    state: next,
    step: setback ? `${name} (setback)` : name,
    setback,
    message: setback || gain <= 0
      ? result.message
      : `${name} · +${gain} ${stat} · ${cost.toLocaleString()} cr spent`,
  };
}
