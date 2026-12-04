import rawEventsData from './data/events.json';
import * as coreEngine from './engine/engine';

export const AGE_UP_ERA_EVENTS = Array.isArray(rawEventsData) ? rawEventsData : [];

function clampValue(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function makeCycleLogId(prefix, year, age, seq) {
  return `${prefix}_${year}_${age}_${seq}`;
}

/**
 * Normalizes any event record from events.json (or a custom events list) into an
 * era-scoped temporary event definition with stat and/or job salary modifiers.
 */
export function normalizeEraCycleEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const eras = Array.isArray(raw.eras)
    ? raw.eras
    : typeof raw.era === 'string'
      ? [raw.era]
      : [];
  const durationYears =
    typeof raw.durationYears === 'number' && raw.durationYears >= 1
      ? Math.round(raw.durationYears)
      : 1;
  const tempStatModifiers =
    raw.tempStatModifiers && typeof raw.tempStatModifiers === 'object'
      ? { ...raw.tempStatModifiers }
      : {};
  const tempSalaryDeltaPct =
    typeof raw.tempSalaryDeltaPct === 'number'
      ? raw.tempSalaryDeltaPct
      : typeof raw.salaryModifierPct === 'number'
        ? raw.salaryModifierPct
        : 0;

  return {
    id: String(raw.id || 'cycle_event'),
    title: String(raw.title || 'Galactic Era Cycle Shift'),
    description: String(raw.description || raw.prompt || 'Sector conditions shifted across the galaxy.'),
    eras,
    durationYears,
    tempStatModifiers,
    tempSalaryDeltaPct,
  };
}

/**
 * Returns all events from events.json (or a supplied events list) eligible for the active era.
 */
export function getEraCycleEventsForEra(eraId, eventsList = AGE_UP_ERA_EVENTS) {
  const pool = Array.isArray(eventsList) && eventsList.length > 0 ? eventsList : AGE_UP_ERA_EVENTS;
  const normalized = pool.map(normalizeEraCycleEvent).filter(Boolean);
  if (!eraId) return normalized;

  const exactMatches = normalized.filter(
    (ev) => Array.isArray(ev.eras) && ev.eras.includes(eraId)
  );
  if (exactMatches.length > 0) {
    return exactMatches;
  }
  const universalMatches = normalized.filter(
    (ev) => !Array.isArray(ev.eras) || ev.eras.length === 0
  );
  return universalMatches.length > 0 ? universalMatches : normalized;
}

/**
 * Randomly selects an era-appropriate temporary event from events.json for the active era.
 */
export function selectRandomEraCycleEvent(eraId, rng = Math.random, eventsList = AGE_UP_ERA_EVENTS, excludeEventId = null) {
  const eligible = getEraCycleEventsForEra(eraId, eventsList);
  if (eligible.length === 0) return null;

  const filtered =
    excludeEventId && eligible.length > 1
      ? eligible.filter((ev) => ev.id !== excludeEventId)
      : eligible;
  const pool = filtered.length > 0 ? filtered : eligible;
  const roll = clampValue(typeof rng === 'function' ? rng() : Math.random(), 0, 0.999999);
  const index = Math.floor(roll * pool.length);
  return pool[index] || pool[0];
}

/**
 * Computes the effective temporary job salary multiplier (e.g., 1.18 for +18%, 0.86 for -14%)
 * from the character's active temporary era event.
 */
export function getActiveTempSalaryMultiplier(state) {
  const active = state?.activeTempEvent;
  if (!active || typeof active.tempSalaryDeltaPct !== 'number' || active.yearsRemaining <= 0) {
    return 1;
  }
  return clampValue(1 + active.tempSalaryDeltaPct / 100, 0.25, 2.5);
}

/**
 * Computes a job's effective annual salary after applying the active era's temporary salary modifier.
 */
export function getEffectiveJobSalaryWithTempEvent(baseSalaryOrState, stateOrBaseSalary) {
  const baseSalary =
    typeof baseSalaryOrState === 'number'
      ? baseSalaryOrState
      : typeof stateOrBaseSalary === 'number'
        ? stateOrBaseSalary
        : 0;
  const state =
    typeof baseSalaryOrState === 'object' && baseSalaryOrState !== null
      ? baseSalaryOrState
      : stateOrBaseSalary;
  if (typeof baseSalary !== 'number' || baseSalary <= 0) return 0;
  return Math.max(0, Math.round(baseSalary * getActiveTempSalaryMultiplier(state)));
}

/**
 * Reverts any currently applied temporary stat deltas on a CharacterState.
 */
export function revertActiveTempEventStats(state) {
  const active = state?.activeTempEvent;
  if (!active || !active.appliedStatDeltas) {
    return {
      stats: { ...state.stats },
      forceLevel: state.forceLevel,
    };
  }
  const deltas = active.appliedStatDeltas;
  const nextStats = {
    health: clampValue((state.stats?.health ?? 80) - (deltas.health ?? 0), 1, 100),
    morale: clampValue((state.stats?.morale ?? 75) - (deltas.morale ?? 0), 0, 100),
    intellect: clampValue((state.stats?.intellect ?? 30) - (deltas.intellect ?? 0), 1, 100),
    combat: clampValue((state.stats?.combat ?? 30) - (deltas.combat ?? 0), 1, 100),
    charisma: clampValue((state.stats?.charisma ?? 30) - (deltas.charisma ?? 0), 1, 100),
  };
  const nextForceLevel = state.forceSensitive
    ? clampValue((state.forceLevel ?? 0) - (deltas.forceLevel ?? 0), 0, 100)
    : state.forceLevel ?? 0;

  return {
    stats: nextStats,
    forceLevel: nextForceLevel,
  };
}

/**
 * Steps or expires any existing active temporary era event at the start of an age-up cycle.
 * When `yearsRemaining` reaches 0 (or the character transitions to a different era),
 * the temporary stat modifiers are reverted cleanly before new cycle effects are applied.
 */
export function stepActiveTempEraEventAtCycleStart(state, nextEraId = state?.eraId) {
  const active = state?.activeTempEvent;
  if (!active) {
    return { state, expiredEvent: null };
  }

  const remaining = (active.yearsRemaining ?? 1) - 1;
  const eraChanged = Boolean(nextEraId && active.eraId && nextEraId !== active.eraId);

  if (remaining <= 0 || eraChanged) {
    const reverted = revertActiveTempEventStats(state);
    return {
      state: {
        ...state,
        stats: reverted.stats,
        forceLevel: reverted.forceLevel,
        activeTempEvent: null,
      },
      expiredEvent: active,
    };
  }

  return {
    state: {
      ...state,
      activeTempEvent: {
        ...active,
        yearsRemaining: remaining,
      },
    },
    expiredEvent: null,
  };
}

/**
 * Formats a human-readable summary of temporary stat and job salary modifications.
 */
export function formatTempEraEventEffectSummary(appliedDeltas, salaryDeltaPct, durationYears = 1) {
  const parts = [];
  const statLabels = [
    ['health', 'Health'],
    ['morale', 'Morale'],
    ['intellect', 'Intellect'],
    ['combat', 'Combat'],
    ['charisma', 'Charisma'],
    ['forceLevel', 'Force'],
  ];

  for (const [key, label] of statLabels) {
    const val = appliedDeltas?.[key] ?? 0;
    if (val !== 0) {
      parts.push(`${val > 0 ? '+' : ''}${val} ${label}`);
    }
  }

  if (typeof salaryDeltaPct === 'number' && salaryDeltaPct !== 0) {
    parts.push(`${salaryDeltaPct > 0 ? '+' : ''}${salaryDeltaPct}% Job Salary`);
  }

  const dur = typeof durationYears === 'number' && durationYears >= 1 ? durationYears : 1;
  const durLabel = `${dur} yr${dur === 1 ? '' : 's'}`;
  return parts.length > 0 ? `${parts.join(', ')} (${durLabel} temp)` : `Active (${durLabel} temp)`;
}

/**
 * End-of-age-up event handler:
 * Randomly selects an era-matched event from events.json at the end of every age-up cycle
 * and temporarily modifies player stats or current job salary based on the active era.
 * If a previous temporary event is still active when a new one is rolled, its temporary
 * stat deltas are cleanly reverted first so temporary modifiers never permanently stack.
 */
export function handleAgeUpEraEvent(state, options = {}) {
  if (!state || !state.alive) return state;

  const opts = typeof options === 'function' ? { rng: options } : options || {};
  const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
  const eventsList =
    Array.isArray(opts.events) && opts.events.length > 0
      ? opts.events
      : AGE_UP_ERA_EVENTS;
  const activeEraId = opts.eraId || state.eraId;

  // Cleanly revert any existing active temporary stat deltas before applying the new cycle event
  let workingState = state;
  if (workingState.activeTempEvent) {
    const reverted = revertActiveTempEventStats(workingState);
    workingState = {
      ...workingState,
      stats: reverted.stats,
      forceLevel: reverted.forceLevel,
      activeTempEvent: null,
    };
  }

  const picked = selectRandomEraCycleEvent(
    activeEraId,
    rng,
    eventsList,
    state.activeTempEvent?.eventId ?? null
  );
  if (!picked) return workingState;

  const rawMods = picked.tempStatModifiers ?? {};
  const prevStats = workingState.stats;
  const nextStats = {
    health: clampValue(prevStats.health + (rawMods.health ?? 0), 1, 100),
    morale: clampValue(prevStats.morale + (rawMods.morale ?? 0), 0, 100),
    intellect: clampValue(prevStats.intellect + (rawMods.intellect ?? 0), 1, 100),
    combat: clampValue(prevStats.combat + (rawMods.combat ?? 0), 1, 100),
    charisma: clampValue(prevStats.charisma + (rawMods.charisma ?? 0), 1, 100),
  };

  const prevForceLevel = workingState.forceLevel ?? 0;
  const nextForceLevel = workingState.forceSensitive
    ? clampValue(prevForceLevel + (rawMods.forceLevel ?? 0), 0, 100)
    : prevForceLevel;

  // Record exact applied deltas so they revert accurately when the temporary effect expires
  const appliedStatDeltas = {
    health: nextStats.health - prevStats.health,
    morale: nextStats.morale - prevStats.morale,
    intellect: nextStats.intellect - prevStats.intellect,
    combat: nextStats.combat - prevStats.combat,
    charisma: nextStats.charisma - prevStats.charisma,
    forceLevel: nextForceLevel - prevForceLevel,
  };

  const tempSalaryDeltaPct =
    typeof picked.tempSalaryDeltaPct === 'number' ? picked.tempSalaryDeltaPct : 0;
  const durationYears = Math.max(1, picked.durationYears ?? 1);

  const activeTempEvent = {
    eventId: picked.id,
    title: picked.title,
    description: picked.description,
    eraId: activeEraId,
    appliedYear: workingState.currentYear,
    yearsRemaining: durationYears,
    durationYears,
    appliedStatDeltas,
    tempSalaryDeltaPct,
  };

  const summary = formatTempEraEventEffectSummary(
    appliedStatDeltas,
    tempSalaryDeltaPct,
    durationYears
  );

  const chronicleEntry = {
    id: makeCycleLogId(
      'era_cycle_ev',
      workingState.currentYear,
      workingState.age,
      (workingState.chronicle?.length ?? 0) + 1
    ),
    year: workingState.currentYear,
    age: workingState.age,
    type: 'event',
    title: `Era Shift: ${picked.title}`,
    body: `${picked.description} [${summary}]`,
  };

  return {
    ...workingState,
    stats: nextStats,
    forceLevel: nextForceLevel,
    activeTempEvent,
    chronicle: [chronicleEntry, ...(workingState.chronicle ?? [])].slice(0, 120),
  };
}

export * from './engine/engine';
