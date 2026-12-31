import { difficultyRepeatFactor, isDemandingDifficulty } from './difficulty';
import { prependChronicle } from './chronicle/entries';
import { clampRange as clamp } from './limits';
import type { AnnualApLedger, CharacterState, GameCatalog } from './types';
import { makeUniqueChronicleId } from './chronicleIds';

/** Life-stage & rank yearly AP bounds (base 3–7; True Supremacy Tier 15–17 adds +1 = 8, Tier 18–20 adds +2 = 9). */
export const MIN_YEARLY_AP = 3;
export const MAX_YEARLY_AP = 9;

/** Maximum explicit overtime crunch AP allowed per year. */
export const MAX_OVERTIME_AP_PER_YEAR = 2;

/** Maximum bonus AP granted per year across all non-overtime sources (letters, favors, events). */
export const MAX_BONUS_AP_PER_YEAR = 2;

/** Minimum vitals strictly required to take overtime (health must be > 20, morale must be > 10). */
export const OVERTIME_MIN_HEALTH = 20;
export const OVERTIME_MIN_MORALE = 10;

export interface OvertimeStepSpec {
  step: 1 | 2;
  healthCost: number;
  moraleCost: number;
  outputMultiplier: number;
}

export const OVERTIME_STEPS: readonly [OvertimeStepSpec, OvertimeStepSpec] = [
  { step: 1, healthCost: 12, moraleCost: 10, outputMultiplier: 1.0 },
  { step: 2, healthCost: 20, moraleCost: 18, outputMultiplier: 0.75 },
] as const;

/**
 * Repeat-use diminishing returns curve for actions performed multiple times in the same year.
 * Index 0 = 1st use (100%), 1 = 2nd use (65%), 2 = 3rd use (35%), 3+ = 4th+ use (15% floor).
 */
export const DIMINISHING_RETURNS_CURVE: readonly number[] = [1.0, 0.65, 0.35, 0.15] as const;

export type FreeRoutineKind = 'check_in' | 'meal' | 'travel';

export interface ActionRepeatPreview {
  priorUses: number;
  nextUseNumber: number;
  multiplier: number;
  pct: number;
  overtimePenalty: boolean;
  label: string | null;
}

export interface SpendActionResult {
  allowed: boolean;
  state: CharacterState;
  multiplier: number;
  priorUses: number;
  nextUseNumber: number;
  overtimePenaltyApplied: boolean;
  spentCost: number;
  message: string;
}

export interface FreeRoutineCheck {
  allowed: boolean;
  alreadyUsed: boolean;
  costAp: number;
  message?: string;
}

export interface BonusApStatus {
  used: number;
  cap: number;
  remaining: number;
  capped: boolean;
}

export interface GrantBonusApResult {
  granted: number;
  blocked: number;
  state: CharacterState;
  message: string;
}

export interface OvertimeStatus {
  used: number;
  max: number;
  remaining: number;
  canTake: boolean;
  nextStep: 1 | 2 | null;
  healthCost: number;
  moraleCost: number;
  outputMultiplier: number;
  overtimePenaltyActive: boolean;
  blockReason: string | null;
}

export interface TakeOvertimeResult {
  success: boolean;
  state: CharacterState;
  step: 1 | 2 | null;
  healthCost: number;
  moraleCost: number;
  outputMultiplier: number;
  message: string;
}

export interface AnnualApSummary {
  ap: number;
  capacity: number;
  unlimited: boolean;
  freeCheckInRemaining: number;
  freeMealRemaining: number;
  freeTravelRemaining: number;
  bonusUsed: number;
  bonusCap: number;
  overtimeUsed: number;
  overtimeMax: number;
  overtimePenaltyActive: boolean;
  overtime: OvertimeStatus;
}

export function createEmptyAnnualApLedger(): AnnualApLedger {
  return {
    freeCheckInUsed: false,
    freeMealUsed: false,
    freeTravelUsed: false,
    overtimeUsed: 0,
    overtimeActiveAction: false,
    bonusApGranted: 0,
    actionUsage: {},
  };
}

/**
 * Safely returns a normalized annual AP ledger for any state, including legacy saves
 * created before `annualApLedger` existed. Keeps `freeMealUsed` synced with `dailyLife.lastMealYear`.
 */
export function ensureAnnualApLedger(state: CharacterState): AnnualApLedger {
  const raw = state.annualApLedger;
  const mealClaimedViaDaily = state.dailyLife?.lastMealYear === state.currentYear;
  const normalizedUsage: Record<string, number> = {};
  if (raw?.actionUsage && typeof raw.actionUsage === 'object' && !Array.isArray(raw.actionUsage)) {
    for (const [key, val] of Object.entries(raw.actionUsage)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        normalizedUsage[key] = Math.floor(val);
      }
    }
  }
  return {
    freeCheckInUsed: Boolean(raw?.freeCheckInUsed),
    freeMealUsed: Boolean(raw?.freeMealUsed) || mealClaimedViaDaily,
    freeTravelUsed: Boolean(raw?.freeTravelUsed),
    overtimeUsed: clamp(
      typeof raw?.overtimeUsed === 'number' && Number.isFinite(raw.overtimeUsed)
        ? Math.floor(raw.overtimeUsed)
        : 0,
      0,
      MAX_OVERTIME_AP_PER_YEAR
    ),
    overtimeActiveAction: Boolean(raw?.overtimeActiveAction),
    bonusApGranted: clamp(
      typeof raw?.bonusApGranted === 'number' && Number.isFinite(raw.bonusApGranted)
        ? Math.floor(raw.bonusApGranted)
        : 0,
      0,
      MAX_BONUS_AP_PER_YEAR
    ),
    actionUsage: normalizedUsage,
  };
}

/**
 * Sanitizes and clamps `maxActionsPerYear`, `actionsRemaining`, and `annualApLedger`
 * during save import and load migration so tampered or corrupted saves cannot inject
 * NaN, negative, or artificially inflated AP values outside Sandbox Mode.
 */
export function sanitizeApStateForLoad(
  state: CharacterState,
  catalog?: GameCatalog
): Pick<CharacterState, 'maxActionsPerYear' | 'actionsRemaining' | 'annualApLedger'> {
  const ledger = ensureAnnualApLedger(state);
  const safeMax = calculateYearlyApCapacity(state, catalog);
  // Use derived capacity strictly as ceiling so edited saves cannot inflate maxActionsPerYear or AP headroom.
  const hardApCeiling = safeMax + MAX_BONUS_AP_PER_YEAR + MAX_OVERTIME_AP_PER_YEAR;
  const rawRemaining = state.actionsRemaining;
  const actionsRemaining =
    typeof rawRemaining === 'number' && Number.isFinite(rawRemaining)
      ? clamp(Math.floor(rawRemaining), 0, hardApCeiling)
      : safeMax;
  return {
    maxActionsPerYear: safeMax,
    actionsRemaining,
    annualApLedger: ledger,
  };
}

function resolveEffectiveRankTier(
  state: Pick<CharacterState, 'highestRankTier' | 'currentJobId'|'sovereignScenario'>,
  catalog?: GameCatalog
): number {
  let jobTier = 0;
  if (state.currentJobId && (state.sovereignScenario?.endedYear!==undefined||state.sovereignScenario?.jobId!==state.currentJobId) && catalog?.jobs?.length) {
    const job = catalog.jobs.find((j) => j.id === state.currentJobId);
    if (job && typeof job.rankTier === 'number' && Number.isFinite(job.rankTier)) {
      jobTier = job.rankTier;
    }
  }
  const highest =
    typeof state.highestRankTier === 'number' && Number.isFinite(state.highestRankTier)
      ? state.highestRankTier
      : 1;
  return Math.max(1, highest, jobTier);
}

/**
 * Calculates yearly AP capacity strictly clamped to [3, 9]:
 * - Age 0–11 (Childhood): 3 AP
 * - Age 12–17 (Youth / Apprentice): 4 AP
 * - Age 18+, Tier 1–2 (or unranked): 4 AP
 * - Age 18+, Tier 3–4 (Established): 5 AP
 * - Age 18+, Tier 5–7 (Senior / Influential): 6 AP
 * - Age 18+, Tier 8–14 (High Command / Threshold): 7 AP
 * - Age 18+, Tier 15–17 (True Supremacy): 8 AP (+1 Sovereign AP)
 * - Age 18+, Tier 18–20 (Cosmic Apex): 9 AP (+2 Sovereign AP)
 */
export function calculateYearlyApCapacity(
  state: Pick<CharacterState, 'age' | 'highestRankTier' | 'currentJobId'|'sovereignScenario'>,
  catalog?: GameCatalog
): number {
  const age = Number.isFinite(state.age) ? state.age : 0;
  if (age < 12) return 3;
  if (age < 18) return 4;
  const tier = resolveEffectiveRankTier(state, catalog);
  let capacity = 4;
  if (tier >= 18) capacity = 9;
  else if (tier >= 15) capacity = 8;
  else if (tier >= 8) capacity = 7;
  else if (tier >= 5) capacity = 6;
  else if (tier >= 3) capacity = 5;
  return clamp(capacity, MIN_YEARLY_AP, MAX_YEARLY_AP);
}

/**
 * Keeps `maxActionsPerYear` synchronized with the character's life stage and rank tier.
 * When `refillOnIncrease` is true (e.g., on promotion), grants the newly unlocked AP delta immediately.
 */
export function syncYearlyApCapacity(
  state: CharacterState,
  catalog?: GameCatalog,
  options: { refillOnIncrease?: boolean } = {}
): CharacterState {
  const nextMax = calculateYearlyApCapacity(state, catalog);
  const prevMax =
    typeof state.maxActionsPerYear === 'number' && Number.isFinite(state.maxActionsPerYear)
      ? state.maxActionsPerYear
      : nextMax;
  const delta = nextMax - prevMax;
  const ledger = ensureAnnualApLedger(state);

  if (nextMax === prevMax && state.annualApLedger) {
    return state;
  }

  let nextRemaining = state.actionsRemaining;
  if (options.refillOnIncrease && delta > 0 && state.alive) {
    nextRemaining = Math.max(0, state.actionsRemaining + delta);
  }
  return {
    ...state,
    maxActionsPerYear: nextMax,
    actionsRemaining: nextRemaining,
    annualApLedger: ledger,
  };
}

/**
 * Returns the diminishing-returns multiplier for an action performed `priorUses` times already
 * this year, optionally compounded with the Overtime #2 burnout penalty (×0.75).
 */
export function getDiminishingReturnsMultiplier(
  priorUses: number,
  overtimePenaltyActive = false
): number {
  const idx = clamp(Math.floor(priorUses), 0, DIMINISHING_RETURNS_CURVE.length - 1);
  const base = DIMINISHING_RETURNS_CURVE[idx];
  const combined = overtimePenaltyActive ? base * 0.75 : base;
  return Math.max(0.1, Math.round(combined * 100) / 100);
}

function repeatFactor(state:CharacterState,priorUses:number,overtime:boolean):number {
  if(!isDemandingDifficulty(state))return getDiminishingReturnsMultiplier(priorUses,overtime);
  return Math.max(.05,Math.round(difficultyRepeatFactor(state,priorUses)*(overtime?.75:1)*100)/100);
}

/**
 * Scales positive stat/merit/rep/affinity rewards by the active multiplier.
 * Zero or negative costs/penalties are never softened (prevents risk-free farming).
 */
export function scaleRewardByMultiplier(baseValue: number, multiplier: number): number {
  if (!Number.isFinite(baseValue) || baseValue <= 0) return baseValue;
  if (!Number.isFinite(multiplier) || multiplier >= 1) return baseValue;
  if (multiplier <= 0) return 0;
  return Math.max(1, Math.round(baseValue * multiplier));
}

export function getActionRepeatPreview(
  state: CharacterState,
  actionKey: string
): ActionRepeatPreview {
  if (state.sandboxRules?.unlimitedActions) {
    return {
      priorUses: 0,
      nextUseNumber: 1,
      multiplier: 1,
      pct: 100,
      overtimePenalty: false,
      label: null,
    };
  }
  const ledger = ensureAnnualApLedger(state);
  const priorUses = ledger.actionUsage[actionKey] ?? 0;
  const nextUseNumber = priorUses + 1;
  const overtimePenalty = Boolean(ledger.overtimeActiveAction);
  const multiplier = repeatFactor(state,priorUses,overtimePenalty);
  const pct = Math.round(multiplier * 100);
  const parts: string[] = [];
  if (priorUses > 0) {
    parts.push(`Repeat ${nextUseNumber}/yr`);
  }
  if (overtimePenalty) {
    parts.push('Overtime #2');
  }
  const label = parts.length > 0 ? `${parts.join(' · ')} · ${pct}% gain` : null;
  return { priorUses, nextUseNumber, multiplier, pct, overtimePenalty, label };
}

/**
 * Centralized AP spend helper: validates availability, decrements AP (unless Sandbox unlimited),
 * increments per-year repeat count for diminishing returns, and clears the one-shot Overtime #2
 * strain flag once consumed.
 */
export function spendActionPoint(
  state: CharacterState,
  actionKey: string,
  cost = 1
): SpendActionResult {
  if (!Number.isSafeInteger(cost)||cost<0) return {
    allowed:false,state,multiplier:0,priorUses:0,nextUseNumber:0,overtimePenaltyApplied:false,spentCost:0,
    message:'Invalid action-point cost.',
  };
  const safeCost = cost;
  if(state.guardianRescue)return {allowed:false,state,multiplier:0,priorUses:0,nextUseNumber:0,overtimePenaltyApplied:false,spentCost:0,message:'Resolve the childhood emergency first.'};
  if (!state.alive) {
    return {
      allowed: false,
      state,
      multiplier: 0,
      priorUses: 0,
      nextUseNumber: 0,
      overtimePenaltyApplied: false,
      spentCost: 0,
      message: 'Character is deceased.',
    };
  }
  const unlimited = Boolean(state.sandboxRules?.unlimitedActions);
  if (!unlimited && safeCost > 0 && state.actionsRemaining < safeCost) {
    return {
      allowed: false,
      state,
      multiplier: 0,
      priorUses: ensureAnnualApLedger(state).actionUsage[actionKey] ?? 0,
      nextUseNumber: (ensureAnnualApLedger(state).actionUsage[actionKey] ?? 0) + 1,
      overtimePenaltyApplied: false,
      spentCost: 0,
      message: 'No annual actions remaining.',
    };
  }

  const ledger = ensureAnnualApLedger(state);
  if (unlimited) {
    return {
      allowed: true,
      state: {
        ...state,
        annualApLedger: {
          ...ledger,
          actionUsage: {
            ...ledger.actionUsage,
            [actionKey]: (ledger.actionUsage[actionKey] ?? 0) + 1,
          },
          overtimeActiveAction: false,
        },
      },
      multiplier: 1,
      priorUses: 0,
      nextUseNumber: 1,
      overtimePenaltyApplied: false,
      spentCost: 0,
      message: '',
    };
  }

  const priorUses = ledger.actionUsage[actionKey] ?? 0;
  const overtimePenaltyApplied = safeCost > 0 && Boolean(ledger.overtimeActiveAction);
  const multiplier = repeatFactor(state,priorUses,overtimePenaltyApplied);
  const nextLedger: AnnualApLedger = {
    ...ledger,
    overtimeActiveAction: safeCost > 0 ? false : ledger.overtimeActiveAction,
    actionUsage: {
      ...ledger.actionUsage,
      [actionKey]: priorUses + 1,
    },
  };

  return {
    allowed: true,
    state: {
      ...state,
      actionsRemaining: Math.max(0, state.actionsRemaining - safeCost),
      annualApLedger: nextLedger,
    },
    multiplier,
    priorUses,
    nextUseNumber: priorUses + 1,
    overtimePenaltyApplied,
    spentCost: safeCost,
    message: '',
  };
}

/** True when the character can afford a standard 1-AP action (always true in Sandbox unlimited mode). */
export function hasActionPoints(
  state: Pick<CharacterState, 'actionsRemaining' | 'sandboxRules'>,
  cost = 1
): boolean {
  if (state.sandboxRules?.unlimitedActions) return true;
  return state.actionsRemaining >= Math.max(0, Math.floor(cost));
}

/** True when the character cannot take standard AP actions (always false in Sandbox unlimited mode). */
export function isOutOfActions(
  state: Pick<CharacterState, 'actionsRemaining' | 'sandboxRules'>
): boolean {
  return !hasActionPoints(state, 1);
}

/**
 * Checks whether the once-per-year 0 AP allowance (`check_in`, `meal`, `travel`) is available.
 * - `check_in` and `meal`: 1/yr at 0 AP, strictly capped after use. Meals still cost credits.
 * - `travel`: 1st jump/yr is 0 AP; extra jumps require 1 AP (or Sandbox unlimited).
 */
export function canTakeFreeRoutine(
  state: CharacterState,
  routine: FreeRoutineKind
): FreeRoutineCheck {
  if (!state.alive) {
    return { allowed: false, alreadyUsed: false, costAp: 0, message: 'Character is deceased.' };
  }
  const unlimited = Boolean(state.sandboxRules?.unlimitedActions);
  const ledger = ensureAnnualApLedger(state);

  if (routine === 'check_in') {
    if (!unlimited && ledger.freeCheckInUsed) {
      return {
        allowed: false,
        alreadyUsed: true,
        costAp: 0,
        message: 'Quick check-in already used this year (resets on Age Up).',
      };
    }
    return { allowed: true, alreadyUsed: false, costAp: 0 };
  }

  if (routine === 'meal') {
    if (!unlimited && ledger.freeMealUsed) {
      return {
        allowed: false,
        alreadyUsed: true,
        costAp: 0,
        message: 'You already enjoyed your signature local meal this year.',
      };
    }
    return { allowed: true, alreadyUsed: false, costAp: 0 };
  }

  // routine === 'travel'
  if (!ledger.freeTravelUsed) {
    return { allowed: true, alreadyUsed: false, costAp: 0 };
  }
  if (unlimited) {
    return { allowed: true, alreadyUsed: true, costAp: 0 };
  }
  if (state.actionsRemaining < 1) {
    return {
      allowed: false,
      alreadyUsed: true,
      costAp: 1,
      message: 'Annual 0 AP voyage already used. Need 1 AP plus fare for an additional jump this year.',
    };
  }
  return { allowed: true, alreadyUsed: true, costAp: 1 };
}

export function markFreeRoutineUsed(
  state: CharacterState,
  routine: FreeRoutineKind
): CharacterState {
  const ledger = ensureAnnualApLedger(state);
  return {
    ...state,
    annualApLedger: {
      ...ledger,
      freeCheckInUsed: routine === 'check_in' ? true : ledger.freeCheckInUsed,
      freeMealUsed: routine === 'meal' ? true : ledger.freeMealUsed,
      freeTravelUsed: routine === 'travel' ? true : ledger.freeTravelUsed,
    },
  };
}

export function getBonusApStatus(state: CharacterState): BonusApStatus {
  const ledger = ensureAnnualApLedger(state);
  const used = ledger.bonusApGranted;
  const remaining = Math.max(0, MAX_BONUS_AP_PER_YEAR - used);
  return {
    used,
    cap: MAX_BONUS_AP_PER_YEAR,
    remaining,
    capped: remaining <= 0,
  };
}

/**
 * Grants bonus AP from favors, letters, or events while enforcing the hard cap of 2/year
 * across all non-overtime sources combined (bypassed in Sandbox unlimited mode).
 */
export function grantBonusActionPoints(
  state: CharacterState,
  amount: number,
  sourceLabel = 'Bonus favor'
): GrantBonusApResult {
  const requested = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  if (!state.alive || requested <= 0) {
    return {
      granted: 0,
      blocked: requested,
      state,
      message: 'No bonus AP granted.',
    };
  }
  if (state.sandboxRules?.unlimitedActions) {
    return {
      granted: 0,
      blocked: 0,
      state,
      message: 'Unlimited actions active.',
    };
  }

  const ledger = ensureAnnualApLedger(state);
  const room = Math.max(0, MAX_BONUS_AP_PER_YEAR - ledger.bonusApGranted);
  if (room <= 0) {
    return {
      granted: 0,
      blocked: requested,
      state: { ...state, annualApLedger: ledger },
      message: `Bonus AP cap reached (${MAX_BONUS_AP_PER_YEAR}/${MAX_BONUS_AP_PER_YEAR} this year).`,
    };
  }

  const granted = Math.min(requested, room);
  const blocked = requested - granted;
  const nextLedger: AnnualApLedger = {
    ...ledger,
    bonusApGranted: ledger.bonusApGranted + granted,
  };
  const nextState: CharacterState = {
    ...state,
    actionsRemaining: state.actionsRemaining + granted,
    annualApLedger: nextLedger,
  };
  return {
    granted,
    blocked,
    state: nextState,
    message:
      blocked > 0
        ? `${sourceLabel}: +${granted} AP (${MAX_BONUS_AP_PER_YEAR}/${MAX_BONUS_AP_PER_YEAR} yearly bonus cap reached).`
        : `${sourceLabel}: +${granted} AP (${nextLedger.bonusApGranted}/${MAX_BONUS_AP_PER_YEAR} bonus this year).`,
  };
}

export function getOvertimeStatus(state: CharacterState): OvertimeStatus {
  const ledger = ensureAnnualApLedger(state);
  const used = ledger.overtimeUsed;
  const remaining = Math.max(0, MAX_OVERTIME_AP_PER_YEAR - used);
  const nextSpec = remaining > 0 ? OVERTIME_STEPS[used] ?? null : null;

  let blockReason: string | null = null;
  if (!state.alive) {
    blockReason = 'Character is deceased.';
  } else if (state.sandboxRules?.unlimitedActions) {
    blockReason = 'Unlimited actions active.';
  } else if (state.prison) {
    blockReason = 'Overtime unavailable while incarcerated.';
  } else if (remaining <= 0 || !nextSpec) {
    blockReason = `Overtime limit reached (${MAX_OVERTIME_AP_PER_YEAR}/${MAX_OVERTIME_AP_PER_YEAR} this year).`;
  } else if (state.actionsRemaining > 0) {
    blockReason = 'Use your remaining AP before taking overtime.';
  } else if (state.stats.health <= OVERTIME_MIN_HEALTH) {
    blockReason = `Health too low for overtime (need > ${OVERTIME_MIN_HEALTH}%).`;
  } else if (state.stats.morale <= OVERTIME_MIN_MORALE) {
    blockReason = `Morale too low for overtime (need > ${OVERTIME_MIN_MORALE}%).`;
  }

  return {
    used,
    max: MAX_OVERTIME_AP_PER_YEAR,
    remaining,
    canTake: blockReason === null && nextSpec !== null,
    nextStep: nextSpec?.step ?? null,
    healthCost: nextSpec?.healthCost ?? 0,
    moraleCost: nextSpec?.moraleCost ?? 0,
    outputMultiplier: nextSpec?.outputMultiplier ?? 1,
    overtimePenaltyActive: Boolean(ledger.overtimeActiveAction),
    blockReason,
  };
}

/**
 * Explicitly grants +1 overtime AP when main AP is exhausted, deducting escalating
 * Health and Morale costs and flagging Overtime #2 for a -25% efficiency penalty.
 */
export function takeOvertimeActionPoint(state: CharacterState): TakeOvertimeResult {
  const status = getOvertimeStatus(state);
  if (!status.canTake || !status.nextStep) {
    return {
      success: false,
      state,
      step: null,
      healthCost: 0,
      moraleCost: 0,
      outputMultiplier: 1,
      message: status.blockReason ?? 'Overtime unavailable.',
    };
  }

  const ledger = ensureAnnualApLedger(state);
  const nextHealth = clamp(state.stats.health - status.healthCost, 1, 100);
  const nextMorale = clamp(state.stats.morale - status.moraleCost, 0, 100);
  const step = status.nextStep;
  const penaltyNote = step === 2 ? ' · Next action at 75% gain' : '';

  const entry = {
    id: makeUniqueChronicleId('chron_overtime', state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'life' as const,
    title: `Overtime Crunch #${step}`,
    body: `Pushed past yearly limits for +1 AP (-${status.healthCost} Health, -${status.moraleCost} Morale${penaltyNote}).`,
  };

  return {
    success: true,
    step,
    healthCost: status.healthCost,
    moraleCost: status.moraleCost,
    outputMultiplier: status.outputMultiplier,
    message: `Overtime #${step}: +1 AP · -${status.healthCost} HP · -${status.moraleCost} Morale${penaltyNote}`,
    state: {
      ...state,
      actionsRemaining: state.actionsRemaining + 1,
      stats: {
        ...state.stats,
        health: nextHealth,
        morale: nextMorale,
      },
      annualApLedger: {
        ...ledger,
        overtimeUsed: step,
        overtimeActiveAction: step === 2 ? true : ledger.overtimeActiveAction,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function getAnnualApSummary(
  state: CharacterState,
  catalog?: GameCatalog
): AnnualApSummary {
  const ledger = ensureAnnualApLedger(state);
  const capacity = Math.max(
    MIN_YEARLY_AP,
    Math.min(
      MAX_YEARLY_AP,
      Number.isFinite(state.maxActionsPerYear) && state.maxActionsPerYear > 0
        ? state.maxActionsPerYear
        : calculateYearlyApCapacity(state, catalog)
    )
  );
  const overtime = getOvertimeStatus(state);
  return {
    ap: state.actionsRemaining,
    capacity,
    unlimited: Boolean(state.sandboxRules?.unlimitedActions),
    freeCheckInRemaining: ledger.freeCheckInUsed ? 0 : 1,
    freeMealRemaining: ledger.freeMealUsed ? 0 : 1,
    freeTravelRemaining: ledger.freeTravelUsed ? 0 : 1,
    bonusUsed: ledger.bonusApGranted,
    bonusCap: MAX_BONUS_AP_PER_YEAR,
    overtimeUsed: overtime.used,
    overtimeMax: overtime.max,
    overtimePenaltyActive: overtime.overtimePenaltyActive,
    overtime,
  };
}

export interface RepeatedActionPreview {
  key: string;
  label: string;
  uses: number;
  nextMultiplierPct: number;
}

const ACTION_PREFIX_LABELS: Array<[string, string]> = [
  ['life:', 'Life'],
  ['rel:', 'Social'],
  ['crime:', 'Crime'],
  ['force:', 'Force'],
  ['senate:', 'Senate'],
  ['politics:', 'Politics'],
  ['prison:', 'Detention'],
];

export function formatActionUsageLabel(actionKey: string): string {
  const cleaned = actionKey.trim();
  if (!cleaned) return 'Action';
  for (const [prefix, group] of ACTION_PREFIX_LABELS) {
    if (cleaned.startsWith(prefix)) {
      const rest = cleaned
        .slice(prefix.length)
        .replace(/[_-]+/g, ' ')
        .trim();
      if (!rest) return group;
      const title = rest.replace(/\b\w/g, (c) => c.toUpperCase());
      return `${group}: ${title}`;
    }
  }
  return cleaned
    .replace(/[:_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getRepeatedActionPreviews(
  state: CharacterState,
  limit = 4
): RepeatedActionPreview[] {
  const ledger = ensureAnnualApLedger(state);
  return Object.entries(ledger.actionUsage)
    .filter(([key, uses]) => !key.startsWith('conversation:') && !key.startsWith('everyday:') && typeof uses === 'number' && uses >= 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.max(1, limit))
    .map(([key, uses]) => ({
      key,
      label: formatActionUsageLabel(key),
      uses,
      nextMultiplierPct: getActionRepeatPreview(state,key).pct,
    }));
}

