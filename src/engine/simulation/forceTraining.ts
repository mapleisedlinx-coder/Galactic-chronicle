import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { isOutOfActions, scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import type {
  CharacterState,
  ChronicleEntry,
  EligibilityResult,
  ForcePowerData,
  GameCatalog,
} from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { computeActiveSenateLawEffects } from '../institutions/senate';
import { ensureForcePathState, isForcePurgeOrHostileContext } from '../institutions/forcePath';
import { clamp, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { getCurrentPlanet, getForcePowerById } from '../catalogIndex';

export function checkForcePowerEligibility(
  state: CharacterState,
  power: ForcePowerData
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId || state.pendingEventId) reasons.push('Resolve active alert first');
  if (!state.forceSensitive) reasons.push('Requires Force Sensitivity');
  if (state.age < AGE_GATES.SCHOOL_STUDY) reasons.push(`Requires Age ${AGE_GATES.SCHOOL_STUDY}+ for Force power training.`);
  if ((state.learnedForcePowerIds ?? []).includes(power.id)) reasons.push('Already mastered');
  if (state.forceLevel < power.min_force_stat) {
    reasons.push(`Requires Force Attunement ${power.min_force_stat}+`);
  }
  if (isOutOfActions(state)) reasons.push('No annual actions remaining');
  return { eligible: reasons.length === 0, reasons };
}

export function trainForcePower(
  state: CharacterState,
  powerId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const power = getForcePowerById(catalog, powerId);
  if (!power) return { state, success: false, message: 'Force power not found.' };
  const check = checkForcePowerEligibility(state, power);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot train this power.' };
  }

  const apSpend = spendActionPoint(state, 'force:train_power', 1);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'Need 1 AP to train a Force power.' };
  }
  const baseState = apSpend.state;
  const repeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && apSpend.multiplier < 1
      ? ` · ${Math.round(apSpend.multiplier * 100)}% gain`
      : '';

  const currentPlanet = getCurrentPlanet(baseState, catalog);
  const senateLawFx = computeActiveSenateLawEffects(baseState, catalog);
  const baseRisk = currentPlanet?.force_nexus
    ? Math.max(2, Math.round(power.training_risk * 0.5))
    : power.training_risk;
  const effectiveRisk = clamp(baseRisk + senateLawFx.forceTrainingRiskDelta, 2, 75);
  const failed = rng() * 100 < effectiveRisk;

  if (failed) {
    const backlash = 6 + Math.floor(rng() * 10);
    const failVitals = applyScaledStatMods(
      baseState,
      {
        forceLevel: scaleRewardByMultiplier(2, apSpend.multiplier),
        health: -backlash,
        morale: -4,
      },
      power.alignment_shift,
      { minHealth: 5 }
    );
    const entry: ChronicleEntry = {
      id: makeLogId('fp_fail', baseState.currentYear, baseState.age, baseState.chronicle.length + 1),
      year: baseState.currentYear,
      age: baseState.age,
      type: 'warning',
      title: `Force Training Backlash — ${power.name}`,
      body: `The currents of the Force surged unpredictably during ${power.name} training (-${backlash} Health). You survived wiser and more attuned.${repeatNote}`,
    };
    return {
      success: false,
      message: `${power.name} training surged back (-${backlash} Health). Try again next cycle.${repeatNote}`,
      state: {
        ...baseState,
        forceLevel: failVitals.forceLevel,
        forceAlignment: failVitals.forceAlignment,
        stats: failVitals.stats,
        statProgress: failVitals.statProgress,
        chronicle: prependChronicle(entry, baseState.chronicle),
      },
    };
  }

  const okVitals = applyScaledStatMods(
    baseState,
    {
      forceLevel: scaleRewardByMultiplier(4, apSpend.multiplier),
      morale: scaleRewardByMultiplier(7, apSpend.multiplier),
    },
    power.alignment_shift
  );
  const entry: ChronicleEntry = {
    id: makeLogId('fp_ok', baseState.currentYear, baseState.age, baseState.chronicle.length + 1),
    year: baseState.currentYear,
    age: baseState.age,
    type: 'milestone',
    title: `Force Power Mastered: ${power.name}`,
    body: `Unlocked ${power.name} (Tier ${power.tier} ${power.alignment.toUpperCase()}). Passive bonus active: ${power.passive_bonus.summary}.${repeatNote}`,
  };

  const prevFp = ensureForcePathState(baseState);
  const purgeCtx = isForcePurgeOrHostileContext(baseState);
  const scrutinyDelta = purgeCtx.hostile
    ? prevFp.concealedSignature
      ? 5
      : 16
    : 0;
  const nextFp = {
    ...prevFp,
    inquisitorScrutiny: clamp(prevFp.inquisitorScrutiny + scrutinyDelta, 0, 100),
  };

  return {
    success: true,
    message: `Mastered ${power.name}! (${power.passive_bonus.summary})${repeatNote}`,
    state: {
      ...baseState,
      forceLevel: okVitals.forceLevel,
      forceAlignment: okVitals.forceAlignment,
      learnedForcePowerIds: [...(baseState.learnedForcePowerIds ?? []), power.id],
      forcePathState: nextFp,
      stats: okVitals.stats,
      statProgress: okVitals.statProgress,
      chronicle: prependChronicle(entry, baseState.chronicle),
    },
  };
}
