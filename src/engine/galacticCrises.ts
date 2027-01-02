import {ratifiedPoliticalPosture} from './governance/diplomaticScope';
import {resolvePlanetFactionController} from './planetController';
export {resolvePlanetFactionController} from './planetController';
import { recentChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import crisesJson from '../data/galactic_crises.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { applyAttributeModPatch } from './statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  FactionData,
  GalacticCrisisOutcomeSummary,
  GalacticCrisisRecord,
  GalacticCrisisStanceId,
  GalacticTimelineState,
  GameCatalog,
  PlanetData,
} from './types';

export interface GalacticCrisisTemplateDef {
  id: string;
  title: string;
  category: 'annexation' | 'blockade' | 'insurrection' | 'resource_war';
  durationYears: number;
  worldsToReshape: number;
  stabilityDeltaPerYear: number;
  initialEscalation: number;
  summary: string;
  escalationHeadline: string;
  ceasefireHeadline: string;
}

export interface GalacticCrisisStanceDef {
  id: GalacticCrisisStanceId;
  label: string;
  shortTag: string;
  creditCost: number;
  actionCost: number;
  escalationDelta: number;
  repDeltaChallenger: number;
  repDeltaDefender: number;
  meritReward: number;
  primaryStat: 'combat' | 'charisma' | 'intellect';
}

interface CrisesCatalogJson {
  templates: GalacticCrisisTemplateDef[];
  stances: GalacticCrisisStanceDef[];
}

const CRISES_CATALOG = crisesJson as CrisesCatalogJson;
export const GALACTIC_CRISIS_TEMPLATES: GalacticCrisisTemplateDef[] = CRISES_CATALOG.templates;
export const GALACTIC_CRISIS_STANCES: GalacticCrisisStanceDef[] = CRISES_CATALOG.stances;

const ADULT_CRISIS_AGE = 16;
export const CRISIS_QUIET_PERIOD_YEARS = 6;

function formatYearLabel(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

function getEraFactions(catalog: GameCatalog, eraId: string): FactionData[] {
  return (catalog.factions ?? []).filter(
    (f) => (!f.eras || f.eras.length === 0 || f.eras.includes(eraId)) && f.id !== 'independent_civilian'
  );
}


export function ensureGalacticCrisesState(
  galacticState: GalacticTimelineState | undefined
): {
  activeCrises: GalacticCrisisRecord[];
  crisisHistory: GalacticCrisisOutcomeSummary[];
  lastCrisisYear: number | null;
} {
  return {
    activeCrises: Array.isArray(galacticState?.activeCrises)
      ? galacticState!.activeCrises.map((c) => ({
          ...c,
          worldsAtStake: Array.isArray(c.worldsAtStake) ? [...c.worldsAtStake] : [],
        }))
      : [],
    crisisHistory: Array.isArray(galacticState?.crisisHistory)
      ? [...galacticState!.crisisHistory]
      : [],
    lastCrisisYear: galacticState?.lastCrisisYear ?? null,
  };
}

export function getRelevantActiveCrises(state: CharacterState): GalacticCrisisRecord[] {
  const crises = state.galacticState?.activeCrises ?? [];
  return crises.filter(
    (c) => c.eraId===state.eraId&&c.startedYear<=state.currentYear&&c.yearsElapsed<c.totalYears&&state.currentYear<c.startedYear+c.totalYears&&(
      c.challengerFactionId === state.factionId ||
      c.defenderFactionId === state.factionId ||
      c.worldsAtStake.some((w) => w.planetId === state.currentPlanetId))
  );
}

function buildDefaultGalacticState(
  state: CharacterState,
  catalog: GameCatalog
): GalacticTimelineState {
  if (state.galacticState) {
    return {
      ...state.galacticState,
      planetControlOverrides: { ...(state.galacticState.planetControlOverrides ?? {}) },
      factionPowerBalance: { ...(state.galacticState.factionPowerBalance ?? {}) },
      activeGalacticDecrees: [...(state.galacticState.activeGalacticDecrees ?? [])],
      proceduralLoreLog: [...(state.galacticState.proceduralLoreLog ?? [])],
      activeCrises: Array.isArray(state.galacticState.activeCrises)
        ? [...state.galacticState.activeCrises]
        : [],
      crisisHistory: Array.isArray(state.galacticState.crisisHistory)
        ? [...state.galacticState.crisisHistory]
        : [],
      lastCrisisYear: state.galacticState.lastCrisisYear ?? null,
    };
  }
  const balance: Record<string, number> = {};
  for (const fac of getEraFactions(catalog, state.eraId)) {
    balance[fac.id] = 50;
  }
  return {
    timelineMode: 'canonical',
    divergenceCount: 0,
    galacticStability: 68,
    activeAlternateEra: null,
    planetControlOverrides: {},
    factionPowerBalance: balance,
    activeGalacticDecrees: [],
    proceduralLoreLog: [],
    activeCrises: [],
    crisisHistory: [],
    lastCrisisYear: null,
  };
}

function spawnGalacticCrisis(
  state: CharacterState,
  gState: GalacticTimelineState,
  catalog: GameCatalog,
  nextYear: number,
  rng: RngFn
): GalacticCrisisRecord | null {
  const planets = catalog.planets ?? [];
  if (planets.length < 3 || GALACTIC_CRISIS_TEMPLATES.length === 0) return null;

  const activeFactions = getEraFactions(catalog, state.eraId);
  if (activeFactions.length < 2) return null;

  // Group controlled planets by controlling faction in this era (respecting prior border shifts!)
  const overrides = gState.planetControlOverrides ?? {};
  const worldsByFaction = new Map<string, PlanetData[]>();
  const activeFactionIds = new Set(activeFactions.map((f) => f.id));

  for (const p of planets) {
    const ctrl = resolvePlanetFactionController(p, state.eraId, overrides);
    if (!activeFactionIds.has(ctrl)) continue;
    const list = worldsByFaction.get(ctrl) ?? [];
    list.push(p);
    worldsByFaction.set(ctrl, list);
  }

  const defendersWithWorlds = activeFactions.filter(
    (f) => (worldsByFaction.get(f.id)?.length ?? 0) >= 1
  );
  if (defendersWithWorlds.length === 0) return null;

  // Avoid duplicate worlds or exact duplicate pair already in activeCrises
  const busyWorldIds = new Set(
    (gState.activeCrises ?? []).flatMap((c) => c.worldsAtStake.map((w) => w.planetId))
  );
  const busyPairs = new Set(
    (gState.activeCrises ?? []).map(
      (c) => `${c.challengerFactionId}->${c.defenderFactionId}`
    )
  );

  // Pick a template
  const tpl =
    GALACTIC_CRISIS_TEMPLATES[
      Math.floor(rng() * GALACTIC_CRISIS_TEMPLATES.length) % GALACTIC_CRISIS_TEMPLATES.length
    ];

  // Pick defender preferring those with >1 free world and preferably adjacent/relevant to player or major powers
  const eligibleDefenders = defendersWithWorlds.filter((d) =>
    (worldsByFaction.get(d.id) ?? []).some((p) => !busyWorldIds.has(p.id))
  );
  if (eligibleDefenders.length === 0) return null;

  const defender =
    eligibleDefenders[Math.floor(rng() * eligibleDefenders.length) % eligibleDefenders.length];

  const territorialChallengers = defendersWithWorlds.filter(
    (f) => f.id !== defender.id && !busyPairs.has(`${f.id}->${defender.id}`)
  );
  const nonOrderFallback = activeFactions.filter(
    (f) =>
      f.id !== defender.id &&
      !busyPairs.has(`${f.id}->${defender.id}`) &&
      f.id !== 'jedi_order' &&
      f.id !== 'new_jedi_order'
  );
  const candidateChallengers =
    territorialChallengers.length > 0 ? territorialChallengers : nonOrderFallback;
  if (candidateChallengers.length === 0) return null;

  // Prefer challenger that is not a formal coalition ally if diplomaticPacts exist
  const pacts = gState.diplomaticPacts ?? {};
  const hostileOrRival = candidateChallengers.filter(
    (c) => pacts[c.id] !== 'allied' && pacts[c.id] !== 'ceasefire'
  );
  const challengerPool = hostileOrRival.length > 0 ? hostileOrRival : candidateChallengers;
  const challenger =
    challengerPool[Math.floor(rng() * challengerPool.length) % challengerPool.length];

  // Pick up to tpl.worldsToReshape frontier worlds held by defender (prefer non-capital / frontier / Outer or Mid Rim, or hyperlane linked)
  const defenderWorlds = (worldsByFaction.get(defender.id) ?? []).filter(
    (p) => !busyWorldIds.has(p.id)
  );
  const sortedWorlds = [...defenderWorlds].sort((a, b) => {
    const aScore = (a.region === 'Core Worlds' ? 2 : 0) + (a.id === 'coruscant' || a.id === 'dromund_kaas' ? 3 : 0);
    const bScore = (b.region === 'Core Worlds' ? 2 : 0) + (b.id === 'coruscant' || b.id === 'dromund_kaas' ? 3 : 0);
    if (aScore !== bScore) return aScore - bScore;
    return rng() - 0.5;
  });

  // Never allow the entire defender empire's last capital if there's only 1 world and multiple eras need it, unless forced
  const chosenWorlds = sortedWorlds
    .slice(0, Math.min(tpl.worldsToReshape, Math.max(1, sortedWorlds.length)))
    .map((p) => ({ planetId: p.id, planetName: p.name }));

  if (chosenWorlds.length === 0) return null;

  return {
    id: `crisis_${state.eraId}_${nextYear}_${tpl.id}_${Math.floor(rng() * 9000 + 1000)}`,
    templateId: tpl.id,
    title: `${tpl.title}: ${chosenWorlds.map((w) => w.planetName).join(' & ')}`,
    summary: tpl.summary,
    category: tpl.category,
    eraId: state.eraId,
    startedYear: nextYear,
    yearsElapsed: 0,
    totalYears: tpl.durationYears,
    challengerFactionId: challenger.id,
    defenderFactionId: defender.id,
    worldsAtStake: chosenWorlds,
    escalation: clamp(tpl.initialEscalation + Math.round((rng() - 0.5) * 10), 32, 68),
    playerStanceTakenThisYear: null,
    playerInterventionCount: 0,
  };
}

function finalizeCrisisOutcome(
  crisis: GalacticCrisisRecord,
  gState: GalacticTimelineState,
  catalog: GameCatalog,
  resolvedYear: number,
  resolvedAge: number,
  forcedOutcome?: 'ceasefire' | 'annexed' | 'repelled'
): {
  nextOverrides: Record<string, string>;
  nextBalance: Record<string, number>;
  summaryRecord: GalacticCrisisOutcomeSummary;
  logEntry: ChronicleEntry;
} {
  const nextOverrides = { ...(gState.planetControlOverrides ?? {}) };
  const nextBalance = { ...(gState.factionPowerBalance ?? {}) };

  const challengerFac = catalog.factions.find((f) => f.id === crisis.challengerFactionId);
  const defenderFac = catalog.factions.find((f) => f.id === crisis.defenderFactionId);
  const challengerName = challengerFac?.shortName ?? challengerFac?.name ?? crisis.challengerFactionId;
  const defenderName = defenderFac?.shortName ?? defenderFac?.name ?? crisis.defenderFactionId;

  const tpl = GALACTIC_CRISIS_TEMPLATES.find((t) => t.id === crisis.templateId);

  let outcomeType: GalacticCrisisOutcomeSummary['outcomeType'];
  if (forcedOutcome) {
    outcomeType = forcedOutcome;
  } else if (crisis.escalation >= 58) {
    outcomeType = 'annexed';
  } else if (crisis.escalation <= 42) {
    outcomeType = 'repelled';
  } else if (crisis.worldsAtStake.length >= 2 && crisis.escalation >= 50) {
    outcomeType = 'partitioned';
  } else {
    outcomeType = 'ceasefire';
  }

  const flippedWorlds: GalacticCrisisOutcomeSummary['flippedWorlds'] = [];

  if (outcomeType === 'annexed') {
    for (const w of crisis.worldsAtStake) {
      nextOverrides[w.planetId] = crisis.challengerFactionId;
      flippedWorlds.push({
        planetId: w.planetId,
        planetName: w.planetName,
        fromFactionId: crisis.defenderFactionId,
        toFactionId: crisis.challengerFactionId,
      });
    }
    nextBalance[crisis.challengerFactionId] = clamp(
      (nextBalance[crisis.challengerFactionId] ?? 50) + 8,
      5,
      95
    );
    nextBalance[crisis.defenderFactionId] = clamp(
      (nextBalance[crisis.defenderFactionId] ?? 50) - 7,
      5,
      95
    );
  } else if (outcomeType === 'partitioned' && crisis.worldsAtStake.length > 0) {
    const contested = crisis.worldsAtStake[0];
    nextOverrides[contested.planetId] = crisis.challengerFactionId;
    flippedWorlds.push({
      planetId: contested.planetId,
      planetName: contested.planetName,
      fromFactionId: crisis.defenderFactionId,
      toFactionId: crisis.challengerFactionId,
    });
    nextBalance[crisis.challengerFactionId] = clamp(
      (nextBalance[crisis.challengerFactionId] ?? 50) + 4,
      5,
      95
    );
    nextBalance[crisis.defenderFactionId] = clamp(
      (nextBalance[crisis.defenderFactionId] ?? 50) - 3,
      5,
      95
    );
  } else if (outcomeType === 'repelled') {
    // Strong defender rout can also claim a challenger border world if escalation crashed <= 22
    if (crisis.escalation <= 22) {
      const challengerPlanet = (catalog.planets ?? []).find(
        (p) =>
          p.id !== 'coruscant' &&
          resolvePlanetFactionController(p, crisis.eraId, nextOverrides) ===
            crisis.challengerFactionId
      );
      if (challengerPlanet) {
        nextOverrides[challengerPlanet.id] = crisis.defenderFactionId;
        flippedWorlds.push({
          planetId: challengerPlanet.id,
          planetName: challengerPlanet.name,
          fromFactionId: crisis.challengerFactionId,
          toFactionId: crisis.defenderFactionId,
        });
      }
    }
    nextBalance[crisis.defenderFactionId] = clamp(
      (nextBalance[crisis.defenderFactionId] ?? 50) + 7,
      5,
      95
    );
    nextBalance[crisis.challengerFactionId] = clamp(
      (nextBalance[crisis.challengerFactionId] ?? 50) - 6,
      5,
      95
    );
  } else {
    // Ceasefire leaves current borders intact and calms the theater
    nextBalance[crisis.defenderFactionId] = clamp(
      (nextBalance[crisis.defenderFactionId] ?? 50) + 2,
      5,
      95
    );
  }

  const flippedList =
    flippedWorlds.length > 0
      ? flippedWorlds.map((fw) => `${fw.planetName} -> ${catalog.factions.find((f) => f.id === fw.toFactionId)?.shortName ?? fw.toFactionId}`).join(', ')
      : '';

  const headline =
    outcomeType === 'annexed'
      ? `${tpl?.escalationHeadline ?? 'Galactic Borders Reshaped'}: ${challengerName} annexes ${crisis.worldsAtStake.map((w) => w.planetName).join(', ')}`
      : outcomeType === 'partitioned'
        ? `Sector Partition: ${challengerName} captures ${flippedWorlds[0]?.planetName ?? 'border world'} while ${defenderName} holds the line`
        : outcomeType === 'repelled'
          ? flippedWorlds.length > 0
            ? `Counter-Offensive Rout: ${defenderName} repels ${challengerName} and seizes ${flippedWorlds[0].planetName}`
            : `${defenderName} Repels ${challengerName} Across ${crisis.worldsAtStake.map((w) => w.planetName).join(', ')}`
          : `${tpl?.ceasefireHeadline ?? 'Armistice Signed'}: ${challengerName} & ${defenderName} freeze borders`;

  const body =
    flippedWorlds.length > 0
      ? `After a multi-year crisis (${formatYearLabel(crisis.startedYear)}–${formatYearLabel(resolvedYear)}), galactic borders have shifted: ${flippedList}. Check the Holomap to view new faction lines.`
      : `After a multi-year confrontation (${formatYearLabel(crisis.startedYear)}–${formatYearLabel(resolvedYear)}), ${defenderName} preserved territorial control across ${crisis.worldsAtStake.map((w) => w.planetName).join(', ')}.`;

  const winnerFactionId =
    outcomeType === 'annexed' || outcomeType === 'partitioned'
      ? crisis.challengerFactionId
      : crisis.defenderFactionId;
  const loserFactionId =
    winnerFactionId === crisis.challengerFactionId
      ? crisis.defenderFactionId
      : crisis.challengerFactionId;

  const summaryRecord: GalacticCrisisOutcomeSummary = {
    id: crisis.id,
    title: crisis.title,
    eraId: crisis.eraId,
    startedYear: crisis.startedYear,
    resolvedYear,
    winnerFactionId,
    loserFactionId,
    outcomeType,
    flippedWorlds,
    summary: body,
  };

  const logEntry: ChronicleEntry = {
    id: makeUniqueChronicleId(`crisis_res_${crisis.templateId}`, resolvedYear, [], resolvedAge),
    year: resolvedYear,
    age: resolvedAge,
    type: flippedWorlds.length > 0 ? 'milestone' : 'faction',
    title: headline,
    body,
  };

  return {
    nextOverrides,
    nextBalance,
    summaryRecord,
    logEntry,
  };
}

export function stepAnnualGalacticCrises(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear: number,
  nextAge: number,
  rng: RngFn = Math.random
): {
  galacticState: GalacticTimelineState;
  logEntries: ChronicleEntry[];
  reshapedCount: number;
} {
  let gState = buildDefaultGalacticState(state, catalog);
  const { activeCrises, crisisHistory, lastCrisisYear } = ensureGalacticCrisesState(gState);
  const logEntries: ChronicleEntry[] = [];
  let reshapedCount = 0;

  // Historical mode preserves borders, not stale crises forever. Already
  // active episodes can end lawfully without rewriting territorial outcomes.
  const fixed=state.sandboxRules?.history==='fixed';

  let nextOverrides = { ...(gState.planetControlOverrides ?? {}) };
  let nextBalance = { ...(gState.factionPowerBalance ?? {}) };
  let nextStability = gState.galacticStability ?? 68;
  const remainingCrises: GalacticCrisisRecord[] = [];
  const nextHistory: GalacticCrisisOutcomeSummary[] = [...crisisHistory];

  for (const crisis of activeCrises) {
    // Discard stale crises if era shifted out cleanly
    if (crisis.eraId !== state.eraId||crisis.startedYear>nextYear) {
      continue;
    }

    const tpl = GALACTIC_CRISIS_TEMPLATES.find((t) => t.id === crisis.templateId);
    const chPower = nextBalance[crisis.challengerFactionId] ?? 50;
    const defPower = nextBalance[crisis.defenderFactionId] ?? 50;
    const powerSkew = clamp(Math.round((chPower - defPower) / 6), -6, 6);
    const counterpart=crisis.challengerFactionId===state.factionId?crisis.defenderFactionId:crisis.defenderFactionId===state.factionId?crisis.challengerFactionId:undefined;
    const pact=counterpart?ratifiedPoliticalPosture(state,catalog,counterpart,nextYear):undefined;
    const pactSkew=pact==='ceasefire'||pact==='allied'?-2:0;
    const drift = Math.round((rng() - 0.48) * 14) + powerSkew + pactSkew;

    const updated: GalacticCrisisRecord = {
      ...crisis,
      yearsElapsed: Math.max(crisis.yearsElapsed + 1,nextYear-crisis.startedYear),
      escalation: clamp(crisis.escalation + drift, 2, 98),
      playerStanceTakenThisYear: null,
    };

    nextStability = clamp(nextStability + (tpl?.stabilityDeltaPerYear ?? -2), 10, 100);

    const readyToResolve =
      updated.yearsElapsed >= updated.totalYears ||
      updated.escalation >= 92 ||
      updated.escalation <= 8;

    if (readyToResolve) {
      const outcome = finalizeCrisisOutcome(
        updated,
        {
          ...gState,
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextBalance,
        },
        catalog,
        nextYear,
        nextAge,
        fixed?'ceasefire':undefined
      );
      nextOverrides = outcome.nextOverrides;
      nextBalance = outcome.nextBalance;
      nextHistory.unshift(outcome.summaryRecord);
      logEntries.push(outcome.logEntry);
      reshapedCount += outcome.summaryRecord.flippedWorlds.length;
    } else {
      remainingCrises.push(updated);
    }
  }

  let updatedLastCrisisYear = lastCrisisYear;

  // Trigger a new multi-year crisis immediately on the very first check, then enforce a quiet-period cooldown
  const isInitialCrisis = updatedLastCrisisYear === null && nextHistory.length === 0;
  const lastResolvedYear = nextHistory[0]?.resolvedYear ?? null;
  const yearsSinceStart =
    updatedLastCrisisYear !== null ? Math.abs(nextYear - updatedLastCrisisYear) : 99;
  const yearsSinceResolved =
    lastResolvedYear !== null ? Math.abs(nextYear - lastResolvedYear) : yearsSinceStart;
  const yearsSinceQuiet = Math.min(yearsSinceStart, yearsSinceResolved);
  const shouldAttemptSpawn =
    !fixed&&state.sandboxRules?.instability!==0&&(isInitialCrisis ||
    (remainingCrises.length === 0 && yearsSinceQuiet >= CRISIS_QUIET_PERIOD_YEARS && rng() < 0.42) ||
    (remainingCrises.length === 1 && yearsSinceStart >= 9 && rng() < 0.18));

  if (shouldAttemptSpawn) {
    const spawned = spawnGalacticCrisis(
      state,
      {
        ...gState,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextBalance,
        activeCrises: remainingCrises,
      },
      catalog,
      nextYear,
      rng
    );
    if (spawned) {
      remainingCrises.push(spawned);
      updatedLastCrisisYear = nextYear;
      const chFac = catalog.factions.find((f) => f.id === spawned.challengerFactionId);
      const defFac = catalog.factions.find((f) => f.id === spawned.defenderFactionId);
      logEntries.push({
        id: makeUniqueChronicleId(`crisis_start_${spawned.templateId}`, nextYear, [], nextAge),
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `Galactic Crisis Erupts: ${spawned.title}`,
        body: `${chFac?.shortName ?? spawned.challengerFactionId} presses a ${spawned.totalYears}-year offensive against ${defFac?.shortName ?? spawned.defenderFactionId} for ${spawned.worldsAtStake.map((w) => w.planetName).join(', ')}. Intervene in Galaxy -> Wars to shape the border outcome!`,
      });
    }
  }

  gState = {
    ...gState,
    galacticStability: nextStability,
    planetControlOverrides: nextOverrides,
    factionPowerBalance: nextBalance,
    activeCrises: remainingCrises.slice(0, 2),
    crisisHistory: nextHistory.slice(0, 24),
    lastCrisisYear: updatedLastCrisisYear,
  };

  return {
    galacticState: gState,
    logEntries,
    reshapedCount,
  };
}

export function interveneInGalacticCrisis(
  state: CharacterState,
  crisisId: string,
  stanceId: GalacticCrisisStanceId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot intervene in galactic crises.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Break free from detention before directing galactic operations.' };
  }
  const unlimited = Boolean(state.sandboxRules?.unlimitedActions);
  if (!unlimited && state.age < ADULT_CRISIS_AGE) {
    return {
      state,
      success: false,
      message: `Crisis intervention unlocks at Age ${ADULT_CRISIS_AGE}.`,
    };
  }
  if (!unlimited && state.actionsRemaining <= 0) {
    return {
      state,
      success: false,
      message: 'No Actions remaining this year. Advance the year to coordinate a new crisis move.',
    };
  }

  const stance = GALACTIC_CRISIS_STANCES.find((s) => s.id === stanceId);
  if (!stance) {
    return { state, success: false, message: 'Unknown crisis intervention stance.' };
  }

  const gState = buildDefaultGalacticState(state, catalog);
  const crises = [...(gState.activeCrises ?? [])];
  const idx = crises.findIndex((c) => c.id === crisisId&&c.eraId===state.eraId&&c.startedYear<=state.currentYear&&c.yearsElapsed<c.totalYears&&state.currentYear<c.startedYear+c.totalYears);
  if (idx === -1) {
    return { state, success: false, message: 'That galactic crisis has already concluded.' };
  }
  const crisis = crises[idx];
  if (crisis.playerStanceTakenThisYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'You already executed a decisive operation in this crisis this year.',
    };
  }

  const effectiveCreditCost = stance.creditCost;
  if (effectiveCreditCost > 0 && state.credits < effectiveCreditCost) {
    return {
      state,
      success: false,
      message: `Need ${effectiveCreditCost.toLocaleString()} cr to fund ${stance.label}.`,
    };
  }

  const primaryStatVal = state.stats[stance.primaryStat] ?? 50;
  const fleetBonus = (state.ownedStarshipIds?.length ?? 0) > 0 ? 3 : 0;
  const rankBonus = Math.min(8, Math.floor((state.highestRankTier ?? 1) / 2));
  const checkPower = Math.round((primaryStatVal - 40) / 10) + fleetBonus + rankBonus;

  let nextCredits = state.credits - effectiveCreditCost;
  let nextHeat = state.galactic_heat ?? 0;
  const nextRep = { ...(state.factionRep ?? {}) };
  let nextEscalation = crisis.escalation;
  let statDelta: Partial<CharacterState['stats']> = {};
  let forceCeasefire = false;
  let actionFlavor = '';

  if (stance.id === 'reinforce_defender') {
    const shift = Math.max(12, Math.abs(stance.escalationDelta) + Math.max(0, checkPower) + Math.floor(rng() * 6));
    nextEscalation = clamp(crisis.escalation - shift, 0, 100);
    statDelta = { combat: 1, morale: 2 };
    actionFlavor = `Reinforced defending garrisons, cutting crisis escalation by -${shift}%!`;
  } else if (stance.id === 'back_challenger') {
    const shift = Math.max(12, Math.abs(stance.escalationDelta) + Math.max(0, checkPower) + Math.floor(rng() * 6));
    nextEscalation = clamp(crisis.escalation + shift, 0, 100);
    statDelta = { combat: 1, morale: 2 };
    actionFlavor = `Spearheaded vanguard strikes, surging annexation momentum by +${shift}%!`;
  } else if (stance.id === 'broker_ceasefire') {
    const pull = Math.max(14, 16 + Math.max(0, checkPower) + Math.floor(rng() * 6));
    const diff = 50 - crisis.escalation;
    const step = Math.abs(diff) <= pull ? diff : Math.sign(diff) * pull;
    nextEscalation = clamp(crisis.escalation + step, 0, 100);
    statDelta = { charisma: 2, morale: 3 };
    if (Math.abs(nextEscalation - 50) <= 6 && (primaryStatVal >= 60 || crisis.yearsElapsed >= 1 || rng() < 0.55)) {
      forceCeasefire = true;
      actionFlavor = 'Summit envoys signed a binding armistice treaty stabilizing the sector!';
    } else {
      actionFlavor = `Diplomatic backchannels drew escalation closer to truce equilibrium (${nextEscalation}%).`;
    }
  } else {
    // exploit_profiteering
    const payout = 1200 + Math.max(0, checkPower) * 140 + Math.floor(rng() * 600);
    nextCredits += payout;
    nextHeat = clamp(nextHeat + 5, 0, 100);
    nextEscalation = clamp(crisis.escalation + stance.escalationDelta, 0, 100);
    statDelta = { intellect: 1 };
    actionFlavor = `Ran restricted war cargo across contested hyperlanes (+${payout.toLocaleString()} cr, +5 Heat).`;
  }

  nextRep[crisis.challengerFactionId] = clamp(
    (nextRep[crisis.challengerFactionId] ?? 0) + stance.repDeltaChallenger,
    -100,
    100
  );
  nextRep[crisis.defenderFactionId] = clamp(
    (nextRep[crisis.defenderFactionId] ?? 0) + stance.repDeltaDefender,
    -100,
    100
  );

  const apSpend = spendActionPoint(state, `crisis:${stance.id}`, stance.actionCost);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }
  const statPatch = applyAttributeModPatch(apSpend.state, statDelta);
  const nextMerit = clamp((state.promotionMerit ?? 0) + stance.meritReward, 0, 100);

  const updatedCrisis: GalacticCrisisRecord = {
    ...crisis,
    escalation: nextEscalation,
    playerStanceTakenThisYear: state.currentYear,
    playerInterventionCount: crisis.playerInterventionCount + 1,
  };

  let nextOverrides = { ...(gState.planetControlOverrides ?? {}) };
  let nextBalance = { ...(gState.factionPowerBalance ?? {}) };
  const nextHistory = [...(gState.crisisHistory ?? [])];
  const nextChronicle = [...(state.chronicle ?? [])];

  const immediateResolution =
    forceCeasefire || nextEscalation >= 92 || nextEscalation <= 8;

  if (immediateResolution) {
    const forcedType = forceCeasefire
      ? 'ceasefire'
      : nextEscalation >= 92
        ? 'annexed'
        : 'repelled';
    const resolved = finalizeCrisisOutcome(
      updatedCrisis,
      gState,
      catalog,
      state.currentYear,
      state.age,
      forcedType
    );
    nextOverrides = resolved.nextOverrides;
    nextBalance = resolved.nextBalance;
    nextHistory.unshift(resolved.summaryRecord);
    crises.splice(idx, 1);
    nextChronicle.unshift(resolved.logEntry);
  } else {
    crises[idx] = updatedCrisis;
    nextChronicle.unshift({
      id: makeUniqueChronicleId(`crisis_op_${stance.id}`, state.currentYear, nextChronicle, state.age),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Crisis Op: ${stance.label} (${updatedCrisis.title})`,
      body: actionFlavor,
    });
  }

  const nextState: CharacterState = {
    ...apSpend.state,
    ...statPatch,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextRep,
    promotionMerit: nextMerit,
    chronicle: recentChronicle(nextChronicle),
    galacticState: {
      ...gState,
      planetControlOverrides: nextOverrides,
      factionPowerBalance: nextBalance,
      activeCrises: crises,
      crisisHistory: nextHistory.slice(0, 24),
    },
  };

  return {
    state: nextState,
    success: true,
    message: immediateResolution ? `${actionFlavor} Border crisis concluded!` : actionFlavor,
  };
}
