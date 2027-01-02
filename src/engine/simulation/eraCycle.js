import { prependChronicle } from '../chronicle/entries';
import rawEventsData from '../../data/events.json';
import { clampRange as clampValue } from '../limits';

export const AGE_UP_ERA_EVENTS = Array.isArray(rawEventsData) ? rawEventsData : [];

function makeCycleLogId(prefix, year, age, seq) {
  return `${prefix}_${year}_${age}_${seq}`;
}

/**
 * Normalizes any event record from events.json (or a custom events list) into an
 * era- and faction-scoped event definition supporting credits, promotion eligibility,
 * risk level shifts, temporary stats, and temporary job salary modifiers.
 */
export function normalizeEraCycleEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const eras = Array.isArray(raw.eras)
    ? raw.eras
    : typeof raw.era === 'string'
      ? [raw.era]
      : [];
  const factions = Array.isArray(raw.factions)
    ? raw.factions.map(String)
    : typeof raw.faction === 'string'
      ? [raw.faction]
      : ['all'];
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
  const creditsDelta =
    typeof raw.creditsDelta === 'number' && Number.isFinite(raw.creditsDelta)
      ? Math.round(raw.creditsDelta)
      : 0;
  const promotionMeritDelta =
    typeof raw.promotionMeritDelta === 'number' && Number.isFinite(raw.promotionMeritDelta)
      ? Math.round(raw.promotionMeritDelta)
      : 0;
  const promotionFastTrack = Boolean(raw.promotionFastTrack);
  const riskLevelDelta =
    typeof raw.riskLevelDelta === 'number' && Number.isFinite(raw.riskLevelDelta)
      ? clampValue(Math.round(raw.riskLevelDelta), -2, 3)
      : 0;

  return {
    id: String(raw.id || 'cycle_event'),
    title: String(raw.title || 'Galactic Era Cycle Shift'),
    description: String(raw.description || raw.prompt || 'Sector conditions shifted across the galaxy.'),
    eras,
    factions,
    durationYears,
    creditsDelta,
    promotionMeritDelta,
    promotionFastTrack,
    riskLevelDelta,
    tempStatModifiers,
    tempSalaryDeltaPct,
  };
}

/**
 * Returns era-scoped events partitioned into faction-specific matches vs era-wide dispatches.
 * @param {string | null | undefined} eraId
 * @param {string | null | undefined} [factionId]
 * @param {any[]} [eventsList]
 */
export function getEraCycleEventsForEraAndFaction(eraId, factionId = null, eventsList = AGE_UP_ERA_EVENTS) {
  const pool = Array.isArray(eventsList) && eventsList.length > 0 ? eventsList : AGE_UP_ERA_EVENTS;
  const normalized = pool.map(normalizeEraCycleEvent).filter(Boolean);

  let eraPool = normalized;
  if (eraId) {
    const exactEra = normalized.filter(
      (ev) => Array.isArray(ev.eras) && ev.eras.includes(eraId)
    );
    if (exactEra.length > 0) {
      eraPool = exactEra;
    } else {
      const universalEra = normalized.filter(
        (ev) => !Array.isArray(ev.eras) || ev.eras.length === 0
      );
      eraPool = universalEra.length > 0 ? universalEra : normalized;
    }
  }

  if (!factionId) {
    return {
      factionMatches: [],
      universalMatches: eraPool,
      combined: eraPool,
    };
  }

  const factionMatches = eraPool.filter(
    (ev) => Array.isArray(ev.factions) && ev.factions.includes(factionId)
  );
  const universalMatches = eraPool.filter(
    (ev) =>
      !Array.isArray(ev.factions) ||
      ev.factions.length === 0 ||
      ev.factions.includes('all')
  );

  const seen = new Set();
  const combined = [];
  for (const ev of [...factionMatches, ...universalMatches]) {
    if (!seen.has(ev.id)) {
      seen.add(ev.id);
      combined.push(ev);
    }
  }

  return {
    factionMatches,
    universalMatches,
    combined: combined.length > 0 ? combined : eraPool,
  };
}

/**
 * Returns all events from events.json (or a supplied events list) eligible for the active era
 * and optional faction.
 * @param {string | null | undefined} eraId
 * @param {any[]} [eventsList]
 * @param {string | null | undefined} [factionId]
 */
export function getEraCycleEventsForEra(eraId, eventsList = AGE_UP_ERA_EVENTS, factionId = null) {
  return getEraCycleEventsForEraAndFaction(eraId, factionId, eventsList).combined;
}

/**
 * Randomly selects an era- and faction-appropriate event from events.json.
 * Strongly favors faction-specific events when available while still mixing era-wide events.
 * @param {string | null | undefined} eraId
 * @param {(() => number) | undefined} [rng]
 * @param {any[]} [eventsList]
 * @param {string | null | undefined} [excludeEventId]
 * @param {string | null | undefined} [factionId]
 */
export function selectRandomEraCycleEvent(
  eraId,
  rng = Math.random,
  eventsList = AGE_UP_ERA_EVENTS,
  excludeEventId = null,
  factionId = null
) {
  const { factionMatches, universalMatches, combined } = getEraCycleEventsForEraAndFaction(
    eraId,
    factionId,
    eventsList
  );
  if (combined.length === 0) return null;

  const rollFn = typeof rng === 'function' ? rng : Math.random;

  let candidatePool = combined;
  if (factionId && factionMatches.length > 0) {
    const nonFactionUniversals = universalMatches.filter(
      (ev) => !factionMatches.some((fm) => fm.id === ev.id)
    );
    if (nonFactionUniversals.length > 0) {
      // 70% weight toward faction-tailored events, 30% era-wide galactic dispatches
      const bucketRoll = clampValue(rollFn(), 0, 0.999999);
      candidatePool = bucketRoll < 0.7 ? factionMatches : nonFactionUniversals;
    } else {
      candidatePool = factionMatches;
    }
  }

  const filtered =
    excludeEventId && candidatePool.length > 1
      ? candidatePool.filter((ev) => ev.id !== excludeEventId)
      : candidatePool;
  const finalPool = filtered.length > 0 ? filtered : candidatePool;
  const roll = clampValue(rollFn(), 0, 0.999999);
  const index = Math.floor(roll * finalPool.length);
  return finalPool[index] || finalPool[0];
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
 * Returns the active event's career risk level shift (-2 to +3) while active.
 */
export function getActiveEventRiskLevelDelta(state) {
  const active = state?.activeTempEvent;
  if (!active || active.yearsRemaining <= 0 || typeof active.riskLevelDelta !== 'number') {
    return 0;
  }
  return clampValue(Math.round(active.riskLevelDelta), -2, 3);
}

/**
 * Returns true when the active era/faction event grants temporary promotion fast-track eligibility.
 */
export function isEventPromotionFastTrackActive(state) {
  const active = state?.activeTempEvent;
  return Boolean(active && active.yearsRemaining > 0 && active.promotionFastTrack);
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
 * Formats a human-readable summary of event impacts across credits, promotion eligibility,
 * risk level, temporary stats, and job salary modifiers.
 * @param {{ health?: number; morale?: number; intellect?: number; combat?: number; charisma?: number; forceLevel?: number } | Record<string, number | undefined> | null | undefined} appliedDeltas
 * @param {number} salaryDeltaPct
 * @param {number} [durationYears]
 * @param {{ creditsDelta?: number; promotionMeritDelta?: number; promotionFastTrack?: boolean; riskLevelDelta?: number } | null | undefined} [extras]
 */
export function formatTempEraEventEffectSummary(
  appliedDeltas,
  salaryDeltaPct,
  durationYears = 1,
  extras = null
) {
  const parts = [];

  if (extras && typeof extras.creditsDelta === 'number' && extras.creditsDelta !== 0) {
    const sign = extras.creditsDelta > 0 ? '+' : '';
    parts.push(`${sign}${extras.creditsDelta.toLocaleString()} cr`);
  }

  if (extras && typeof extras.promotionMeritDelta === 'number' && extras.promotionMeritDelta !== 0) {
    const sign = extras.promotionMeritDelta > 0 ? '+' : '';
    parts.push(`${sign}${extras.promotionMeritDelta} Promotion Merit`);
  }

  if (extras && extras.promotionFastTrack) {
    parts.push('Promotion Fast-Track');
  }

  if (extras && typeof extras.riskLevelDelta === 'number' && extras.riskLevelDelta !== 0) {
    const sign = extras.riskLevelDelta > 0 ? '+' : '';
    parts.push(`${sign}${extras.riskLevelDelta} Risk`);
  }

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
  return parts.length > 0 ? `${parts.join(' · ')} (${durLabel})` : `Active (${durLabel})`;
}

/**
 * End-of-age-up event handler:
 * Randomly selects an era- and faction-matched event from events.json at the end of every
 * age-up cycle, applying immediate credits, promotion eligibility boosts (merit & fast-track),
 * risk level / heat shifts, and temporary stat or job salary modifiers.
 */
export function handleAgeUpEraEvent(state, options = {}) {
  if (!state || !state.alive) return state;

  const opts = typeof options === 'function' ? { rng: options } : options || {};
  const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
  const customEvents = Array.isArray(opts.events)
    ? opts.events
    : Array.isArray(opts.eventsList)
      ? opts.eventsList
      : null;
  const eventsList =
    customEvents && customEvents.length > 0
      ? customEvents
      : AGE_UP_ERA_EVENTS;
  const activeEraId = opts.eraId || state.eraId;
  const activeFactionId = opts.factionId !== undefined ? opts.factionId : state.factionId;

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
    state.activeTempEvent?.eventId ?? null,
    activeFactionId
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

  // Apply credits impact (protect children under age 14 from negative levies)
  const rawCreditsDelta = typeof picked.creditsDelta === 'number' ? picked.creditsDelta : 0;
  const appliedCreditsDelta =
    workingState.age < 14 && rawCreditsDelta < 0
      ? 0
      : workingState.age < 14 && rawCreditsDelta > 0
        ? Math.round(rawCreditsDelta * 0.25)
        : rawCreditsDelta;
  const nextCredits = (workingState.credits ?? 0) + appliedCreditsDelta;
  const nextPeakCredits = Math.max(workingState.peakCredits ?? nextCredits, nextCredits);

  // Apply promotion merit delta & fast-track flag
  const rawMeritDelta =
    typeof picked.promotionMeritDelta === 'number' ? picked.promotionMeritDelta : 0;
  const prevMerit = workingState.promotionMerit ?? 0;
  // The annual dispatcher knows whether this source was a lawful attended appointment.
  // Preserve actual money, general life effects and setbacks even when positive work credit is unavailable.
  const occupationalAvailable = opts.allowOccupationalRewards !== false;
  const meritDelta = occupationalAvailable ? rawMeritDelta : Math.min(0, rawMeritDelta);
  const nextMerit = clampValue(prevMerit + meritDelta, 0, 100);
  const appliedMeritDelta = nextMerit - prevMerit;
  const promotionFastTrack = occupationalAvailable && Boolean(picked.promotionFastTrack);

  // Apply risk level shift (adjusts job hazard multiplier and galactic heat)
  const riskLevelDelta = typeof picked.riskLevelDelta === 'number' ? picked.riskLevelDelta : 0;
  const prevHeat = workingState.galactic_heat ?? 0;
  const nextHeat =
    workingState.age < 14 && riskLevelDelta > 0
      ? prevHeat
      : clampValue(prevHeat + riskLevelDelta * 4, 0, 100);
  const appliedHeatDelta = nextHeat - prevHeat;

  const tempSalaryDeltaPct =
    typeof picked.tempSalaryDeltaPct === 'number' ? picked.tempSalaryDeltaPct : 0;
  const durationYears = Math.max(1, picked.durationYears ?? 1);
  const factionMatched = Boolean(
    activeFactionId &&
      Array.isArray(picked.factions) &&
      picked.factions.includes(activeFactionId)
  );

  const activeTempEvent = {
    eventId: picked.id,
    title: picked.title,
    description: picked.description,
    eraId: activeEraId,
    factionId: factionMatched ? activeFactionId : null,
    factionMatched,
    appliedYear: workingState.currentYear,
    yearsRemaining: durationYears,
    durationYears,
    creditsDelta: appliedCreditsDelta,
    promotionMeritDelta: appliedMeritDelta,
    promotionFastTrack,
    riskLevelDelta,
    heatDelta: appliedHeatDelta,
    appliedStatDeltas,
    tempSalaryDeltaPct,
  };

  const summary = formatTempEraEventEffectSummary(
    appliedStatDeltas,
    tempSalaryDeltaPct,
    durationYears,
    {
      creditsDelta: appliedCreditsDelta,
      promotionMeritDelta: appliedMeritDelta,
      promotionFastTrack,
      riskLevelDelta,
    }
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
    title: factionMatched ? `Faction Dispatch: ${picked.title}` : `Era Shift: ${picked.title}`,
    body: `${picked.description} [${summary}]`,
  };

  return {
    ...workingState,
    credits: nextCredits,
    peakCredits: nextPeakCredits,
    promotionMerit: nextMerit,
    galactic_heat: nextHeat,
    stats: nextStats,
    forceLevel: nextForceLevel,
    activeTempEvent,
    chronicle: prependChronicle(chronicleEntry, workingState.chronicle ?? []),
  };
}
