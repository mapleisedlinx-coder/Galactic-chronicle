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
  const nextMerit = clampValue(prevMerit + rawMeritDelta, 0, 100);
  const appliedMeritDelta = nextMerit - prevMerit;
  const promotionFastTrack = Boolean(picked.promotionFastTrack);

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
    chronicle: [chronicleEntry, ...(workingState.chronicle ?? [])].slice(0, 120),
  };
}

/**
 * Core Age-Up Promotion Check System:
 * Evaluates whether the player currently meets the stat, tenure, standing, and merit
 * requirements for any next rank along their current promotion path.
 */
export function evaluateAgeUpPromotionCheck(state, catalog) {
  if (!state || !state.alive || state.prison || !state.currentJobId || !catalog) {
    return {
      qualified: false,
      currentJob: null,
      eligibleOptions: [],
      allOptions: [],
      offer: null,
    };
  }

  const currentJob = coreEngine.getJobById(catalog, state.currentJobId);
  if (!currentJob) {
    return {
      qualified: false,
      currentJob: null,
      eligibleOptions: [],
      allOptions: [],
      offer: null,
    };
  }

  const allOptions = coreEngine.getPromotionOptions(state, catalog);
  const eligibleOptions = allOptions.filter((opt) => opt.eligible);
  const qualified = eligibleOptions.length > 0;

  const offer = qualified
    ? {
        fromJobId: currentJob.id,
        fromTitle: currentJob.title,
        fromTier: currentJob.rankTier,
        year: state.currentYear,
        eligibleJobIds: eligibleOptions.map((opt) => opt.targetJob.id),
        fastTrackedByEvent: isEventPromotionFastTrackActive(state),
      }
    : null;

  return {
    qualified,
    currentJob,
    eligibleOptions,
    allOptions,
    offer,
  };
}

/**
 * Runs the Age-Up Promotion Check against a CharacterState and attaches
 * `pendingPromotionOffer` when the player qualifies for the next rank tier.
 */
export function applyAgeUpPromotionCheck(state, catalog) {
  const check = evaluateAgeUpPromotionCheck(state, catalog);
  return {
    ...state,
    pendingPromotionOffer: check.offer,
  };
}

// ---------------------------------------------------------------------------
// Narrative Engine Extensions (Offline Star Wars Saga Prose Generators)
// ---------------------------------------------------------------------------

const FACTION_SAGA_EPIGRAPHS = {
  jedi_order:
    '"Luminous beings are we, not this crude matter; the Force binds every era into one living current."',
  sith_empire:
    '"Peace is a lie; through passion, strength, and conquest, the chains of mortality are shattered."',
  galactic_empire:
    '"Order is forged not by consensus, but by iron fleets, unbroken discipline, and sovereign will."',
  first_order:
    '"From the ashes of the fallen Empire, a sharper doctrine rises to claim the galaxy anew."',
  rebel_alliance:
    '"Rebellions are built on hope—and sustained by ordinary souls who refuse to kneel."',
  resistance:
    '"One spark across the Outer Rim is enough to ignite the fire that brings tyranny down."',
  galactic_republic:
    '"For a thousand generations, the Republic stood as a beacon of law, diplomacy, and shared destiny."',
  new_republic:
    '"To rebuild a shattered galaxy takes steadier courage than tearing an empire apart."',
  cis_separatists:
    '"When the Core grows deaf to the Rim, steel legions and sovereign commerce answer in its place."',
  mandalorians:
    '"Beskar remembers every blow; honor is proved not in titles, but in the crucible of the Way."',
  chiss_ascendancy:
    '"In the Chaos of the Unknown Regions, foresight is the only weapon that never runs dry."',
  hutt_cartel:
    '"Empires rise and burn, yet the Kajidics endure—for every ruler eventually bargains with Nal Hutta."',
  crimson_dawn:
    '"Power wielded from the shadows outlives every throne built in plain sight."',
  pyke_syndicate:
    '"Control the spice lanes of Kessel, and even great navies move at the syndicate’s pleasure."',
  black_sun:
    '"A syndicate’s true citadel is not stone or durasteel, but debt owed in every port."',
  bounty_hunters_guild:
    '"A contract is a vow etched in carbonite and credits—no starlane is too far to collect."',
  corporate_sector_authority:
    '"Governments debate ideals; ledgers, shipyards, and hyperlane charters decide who rules the stars."',
  eternal_alliance:
    '"Neither Light nor Dark alone holds the galaxy—only the sovereign who masters the balance between them."',
  independent_civilian:
    '"Between the banners of empires and orders, free spacers carve the true spine of the galaxy."',
};

const TIER_ROMAN_MAP = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
  11: 'XI',
  12: 'XII',
  13: 'XIII',
  14: 'XIV',
  15: 'XV',
  16: 'XVI',
  17: 'XVII',
  18: 'XVIII',
  19: 'XIX',
  20: 'XX',
};

/**
 * Returns an era- and faction-authentic Star Wars saga epigraph for biographies and chronicles.
 * @param {string | null | undefined} factionId
 * @param {number} [forceAlignment]
 * @returns {string}
 */
export function getFactionSagaEpigraph(factionId, forceAlignment = 0) {
  if (factionId && FACTION_SAGA_EPIGRAPHS[factionId]) {
    return FACTION_SAGA_EPIGRAPHS[factionId];
  }
  if (forceAlignment >= 45) return FACTION_SAGA_EPIGRAPHS.jedi_order;
  if (forceAlignment <= -45) return FACTION_SAGA_EPIGRAPHS.sith_empire;
  return FACTION_SAGA_EPIGRAPHS.independent_civilian;
}

/**
 * Composes third-person Star Wars saga prose for an era or faction dispatch event from events.json.
 * @param {any} event
 * @param {any} state
 * @param {{ factionName?: string; eraName?: string }} [options]
 * @returns {string}
 */
export function composeEraDispatchNarrative(event, state, options = {}) {
  if (!event || !state) return '';
  const name = state.name || 'The protagonist';
  const factionLabel = options.factionName || state.factionId || 'the sector';
  const eraLabel = options.eraName || state.eraId || 'the galaxy';
  const title = String(event.title || 'Galactic Shift').trim();
  const baseDesc = String(event.description || '').trim();

  const clauses = [];
  if (event.factionMatched) {
    clauses.push(
      `Encrypted dispatches from ${factionLabel} reached ${name} during ${eraLabel} under the heading "${title}."`
    );
  } else {
    clauses.push(
      `Across the hyperlanes of ${eraLabel}, the upheaval known as "${title}" reshaped ${name}'s fortunes.`
    );
  }

  if (baseDesc) {
    clauses.push(baseDesc.endsWith('.') ? baseDesc : `${baseDesc}.`);
  }

  const consequences = [];
  const creditsDelta = typeof event.creditsDelta === 'number' ? event.creditsDelta : 0;
  if (creditsDelta > 0) {
    consequences.push(`a windfall of ${creditsDelta.toLocaleString()} credits`);
  } else if (creditsDelta < 0) {
    consequences.push(`a steep levy of ${Math.abs(creditsDelta).toLocaleString()} credits`);
  }
  if (event.promotionFastTrack) {
    consequences.push('an expedited fast-track before the promotion board');
  } else if (typeof event.promotionMeritDelta === 'number' && event.promotionMeritDelta > 0) {
    consequences.push(`a formal commendation (+${event.promotionMeritDelta} promotion merit)`);
  }
  if (typeof event.riskLevelDelta === 'number' && event.riskLevelDelta >= 2) {
    consequences.push('sharply elevated operational danger across contested space');
  } else if (typeof event.riskLevelDelta === 'number' && event.riskLevelDelta <= -1) {
    consequences.push('calmer patrols and reduced hazard along active duty routes');
  }

  if (consequences.length > 0) {
    clauses.push(`In its wake, the dispatch brought ${consequences.join(', ')}.`);
  }

  return clauses.join(' ');
}

/**
 * Composes third-person Star Wars saga prose celebrating a career promotion,
 * scaling tone from early enlistment through Tier 12 Leadership and Tier 16–20 Cosmic Supremacy.
 * @param {any} fromJob
 * @param {any} toJob
 * @param {any} state
 * @param {{ factionName?: string }} [options]
 * @returns {string}
 */
export function composePromotionNarrative(fromJob, toJob, state, options = {}) {
  if (!toJob || !state) return '';
  const name = state.name || 'The officer';
  const factionName = options.factionName || toJob.faction || state.factionId || 'the realm';
  const tier = toJob.rankTier || 1;
  const roman = TIER_ROMAN_MAP[tier] || `${tier}`;
  const prevClause = fromJob?.title ? `rising from ${fromJob.title}` : 'stepping into formal office';
  const salaryStr = typeof toJob.salary === 'number' ? `${toJob.salary.toLocaleString()} credits annually` : '';

  if (tier >= 20) {
    return `${name} ascended to the absolute zenith of galactic power—Tier ${roman} (${toJob.title}) of the ${factionName}, ${prevClause}. No higher chair existed across Known or Unknown Space; trade leagues, starfleets, and rival courts alike bent before a sovereign mandate backed by ${salaryStr || 'imperial treasuries'}.`;
  }
  if (tier >= 18) {
    return `Under the seal of Echelon VII Dynastic Regency, ${name} claimed Tier ${roman} authority as ${toJob.title} of the ${factionName}, ${prevClause}. With a full Inner Circle and constitutional succession powers unlocked, ${name}'s house entered the ranks of eternal galactic dynasties.`;
  }
  if (tier >= 16) {
    return `Entering Echelon VI Supremacy, ${name} was invested at Tier ${roman} as ${toJob.title} of the ${factionName}, ${prevClause}. Entire tributary sectors and orbital dreadnought bastions now answered ${name}'s personal cipher${salaryStr ? `, supported by a sovereign stipend of ${salaryStr}` : ''}.`;
  }
  if (tier >= 12) {
    return `Crossing into Supreme Office at Tier ${roman}, ${name} assumed the mantle of ${toJob.title} within the ${factionName}, ${prevClause}. High-echelon doctrines and sector-shaping directives now lay within ${name}'s direct grasp.`;
  }
  if (tier >= 6) {
    return `Demonstrating seasoned command authority, ${name} earned elevation to Tier ${roman} as ${toJob.title} in the ${factionName}, ${prevClause}, earning a seat among senior leadership capable of steering the faction through galactic crises.`;
  }
  return `Through steady service and proven capability, ${name} advanced to Tier ${roman} as ${toJob.title} of the ${factionName}, ${prevClause}${salaryStr ? ` with a new stipend of ${salaryStr}` : ''}.`;
}

/**
 * Composes a multi-sentence Star Wars saga narrative chronicling the character's
 * Leadership Council, Doctrine Chamber, Policy Charters, Dynastic Succession Laws,
 * and Tier 16–20 Supremacy reign.
 * @param {any} state
 * @param {any} [catalog]
 * @returns {string}
 */
export function composeApexAscensionSummary(state, catalog = null) {
  if (!state) return '';
  const name = state.name || 'The sovereign';
  const currentJob = catalog ? coreEngine.getJobById(catalog, state.currentJobId) : null;
  const rankTier = Math.max(state.highestRankTier ?? 1, currentJob?.rankTier ?? 1);
  const roman = TIER_ROMAN_MAP[rankTier] || `${rankTier}`;
  const factionObj = catalog ? coreEngine.getFactionById(catalog, state.factionId) : null;
  const factionName = factionObj?.name || state.factionId || 'the galaxy';

  const cmdState = state.commandState ?? state.commandHierarchy;
  const subordinates = cmdState?.subordinates ?? [];
  const activePolicies = cmdState?.activePolicyIds ?? [];
  const activeDecrees =
    state.galacticState?.activeGalacticDecrees ?? state.galacticState?.activeDecrees ?? [];
  const dynastyLawId =
    state.dynasticSuccessionLaw ?? state.galacticState?.activeSuccessionLawId ?? null;
  const mythicUses = [
    ...(state.mythicActionsUsedThisYear ?? []),
    ...(state.galacticState?.mythicActionsUsed ?? []),
  ];
  const controlledOverrides = Object.values(state.galacticState?.planetControlOverrides ?? {}).filter(
    (fid) => fid === state.factionId
  ).length;
  const uwNet = state.underworldNetwork;
  const uwControlled = uwNet?.routesControlledCount ?? 0;
  const uwMonopolies = uwNet?.monopolyCount ?? 0;
  const uwDividends = uwNet?.totalDividendsEarned ?? 0;

  if (
    rankTier < 12 &&
    subordinates.length === 0 &&
    activeDecrees.length === 0 &&
    activePolicies.length === 0 &&
    !dynastyLawId &&
    mythicUses.length === 0 &&
    uwControlled === 0 &&
    uwDividends === 0
  ) {
    return '';
  }

  const sentences = [];
  if (rankTier >= 16) {
    const echelonText =
      rankTier >= 18
        ? 'Echelon VII Eternal Hegemony'
        : 'Echelon VI Superweapon & Sector Hegemony';
    sentences.push(
      `At the summit of ${echelonText} (Tier ${roman}), ${name} reigned as ${currentJob?.title ?? `a Tier ${roman} Sovereign`} of the ${factionName}, projecting authority across the Core and Outer Rim alike.`
    );
  } else if (rankTier >= 12) {
    sentences.push(
      `Holding Tier ${roman} Supreme Office within the ${factionName}, ${name} governed from the upper chambers of Leadership and statecraft.`
    );
  }

  if (subordinates.length > 0) {
    const officers = subordinates
      .slice(0, 4)
      .map((s) => `${s.name} (${s.title})`)
      .join(', ');
    sentences.push(
      `Command was executed through an Inner Circle of ${subordinates.length} commissioned subordinate${subordinates.length === 1 ? '' : 's'}, including ${officers}.`
    );
  }

  if (activeDecrees.length > 0 || activePolicies.length > 0) {
    const doctrineNames = activeDecrees
      .slice(0, 3)
      .map((d) => d.title || d.id)
      .join(', ');
    const parts = [];
    if (activeDecrees.length > 0) {
      parts.push(
        `${activeDecrees.length} Constitutional Doctrine${activeDecrees.length === 1 ? '' : 's'}${doctrineNames ? ` (${doctrineNames})` : ''}`
      );
    }
    if (activePolicies.length > 0) {
      parts.push(
        `${activePolicies.length} standing Command Policy Charter${activePolicies.length === 1 ? '' : 's'}`
      );
    }
    sentences.push(`From the Doctrine Chamber, ${name} enforced ${parts.join(' alongside ')}.`);
  }

  if (uwControlled > 0 || uwMonopolies > 0 || uwDividends > 0) {
    const uwNotes = [];
    if (uwControlled > 0) {
      uwNotes.push(
        `commanded ${uwControlled} major smuggling corridor${uwControlled === 1 ? '' : 's'}${uwMonopolies > 0 ? ` (${uwMonopolies} under uncontested Shadow Monopoly)` : ''}`
      );
    }
    if (uwDividends > 0) {
      uwNotes.push(`collected ${uwDividends.toLocaleString()} credits in illicit hyperlane tariffs`);
    }
    sentences.push(`Across the galactic underworld, ${name} ${uwNotes.join(' and ')}.`);
  }

  if (dynastyLawId || mythicUses.length > 0 || controlledOverrides > 0) {
    const apexNotes = [];
    if (dynastyLawId) {
      apexNotes.push(
        `ratified the ${String(dynastyLawId).replace(/_/g, ' ')} succession charter for future heirs`
      );
    }
    if (mythicUses.length > 0) {
      apexNotes.push(
        `invoked ${mythicUses.length} Mythic Sovereign Prerogative${mythicUses.length === 1 ? '' : 's'}`
      );
    }
    if (controlledOverrides > 0) {
      apexNotes.push(
        `brought ${controlledOverrides} contested world${controlledOverrides === 1 ? '' : 's'} directly under ${factionName} rule`
      );
    }
    sentences.push(`In the Supremacy War Room, ${name} ${apexNotes.join(', ')}.`);
  }

  return sentences.join(' ');
}

/**
 * Generates a standalone offline Star Wars narrative synopsis for any character state.
 * Designed as a clean, zero-dependency Narrative Engine entry point in engine.js.
 * @param {any} state
 * @param {any} [catalog]
 * @returns {{ epigraph: string; headline: string; body: string; apexSummary: string }}
 */
export function composeCharacterChronicleSynopsis(state, catalog = null) {
  if (!state) {
    return { epigraph: '', headline: '', body: '', apexSummary: '' };
  }
  const epigraph = getFactionSagaEpigraph(state.factionId, state.forceAlignment ?? 0);
  const eraObj = catalog ? coreEngine.getEraById(catalog, state.eraId) : null;
  const factionObj = catalog ? coreEngine.getFactionById(catalog, state.factionId) : null;
  const jobObj = catalog ? coreEngine.getJobById(catalog, state.currentJobId) : null;
  const eraName = eraObj?.name || state.eraId || 'the Galaxy';
  const factionName = factionObj?.name || state.factionId || 'Independent Stars';
  const tier = Math.max(state.highestRankTier ?? 1, jobObj?.rankTier ?? 1);
  const roman = TIER_ROMAN_MAP[tier] || `${tier}`;

  const headline = `${state.name} — ${jobObj?.title ?? 'Galactic Citizen'} (Tier ${roman} · ${eraName})`;
  const paragraphs = [
    `Born to the skies of ${state.homeworld || 'the Core'}, ${state.name} (${state.speciesName || state.speciesId}, age ${state.age}) forged a path under the banner of the ${factionName} during ${eraName}.`,
  ];

  if (state.activeTempEvent) {
    paragraphs.push(
      composeEraDispatchNarrative(state.activeTempEvent, state, { factionName, eraName })
    );
  }

  const apexSummary = composeApexAscensionSummary(state, catalog);
  if (apexSummary) {
    paragraphs.push(apexSummary);
  }

  return {
    epigraph,
    headline,
    body: paragraphs.join('\n\n'),
    apexSummary,
  };
}

export * from './engine/engine';
