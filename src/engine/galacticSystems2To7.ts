import { HZ, position, tracks, tune, type Run } from './redline';
import { flightBlocked } from './afterlight';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { recordLeague } from './livingWorld';
import { getDestinyBonuses } from './destinies';
import { makeUniqueChronicleId } from './chronicleIds';
import type {
  ArchaeologyState,
  BountyContractRecord,
  BountyDeliveryMode,
  BountyGuildRank,
  BountyGuildState,
  CelebrityFameState,
  CelebritySponsorshipId,
  CelebrityVentureId,
  CharacterState,
  ChronicleEntry,
  EspionageIdentityState,
  EspionageOpId,
  ExcavatedRelicRecord,
  FleetCategory,
  FleetCommandState,
  FleetOperationId,
  GameCatalog,
  RacerUpgradePart,
  RacerVehicleClass,
  RacingCareerState,
  SecretHandlerId,
  UnknownSectorId,
} from './types';
import {
  AGE_GATES,
  checkFleetCommandAccess,
  checkRacingCircuitAccess,
} from './ageAndRoleGates';
import { getCrewPassiveBonuses } from './expandedSystems';
import { getActiveFleetFormationBonuses, getActiveModularShipBonuses } from './frontier';
import {
  checkFactionRequisitionEligibility,
  computeFleetAggregateModifiers,
  generateOfficerRecruitPool,
  getEffectiveMaxWingmen,
  getFleetCatalogData,
  getFleetHullById,
  getFleetHullCatalogForEra,
  getFleetPatrolDirectives,
  getFleetQuickSorties,
  grantFleetOfficersXp,
} from './fleetExpansion';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { applyScaledStatMods } from './statGrowth';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function makeChronicle(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeUniqueChronicleId(prefix, state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
}

export interface SystemActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

// ============================================================================
// #2 PODRACING & SWOOP CIRCUIT CHAMPIONSHIP
// ============================================================================

export interface RacerChassisDef {
  id: string;
  name: string;
  vehicleClass: RacerVehicleClass;
  cost: number;
  baseSpeed: number;
  flavor: string;
}

export const RACER_CHASSIS_CATALOG: RacerChassisDef[] = [
  {
    id: 'mobquet_flare_s',
    name: 'Mobquet Flare-S Swoop Bike',
    vehicleClass: 'swoop',
    cost: 4500,
    baseSpeed: 54,
    flavor: 'Agile lower-city swoop built for tight canyon slaloms and Taris swoop strips.',
  },
  {
    id: 'aratech_74z_racer',
    name: 'Aratech 74-Z Stripped Speeder',
    vehicleClass: 'swoop',
    cost: 8200,
    baseSpeed: 64,
    flavor: 'Overclocked repulsor chassis stripped of armor plating for blistering straight-line acceleration.',
  },
  {
    id: 'radon_ulzer_620c',
    name: 'Radon-Ulzer 620C Twin Podracer',
    vehicleClass: 'podracer',
    cost: 12500,
    baseSpeed: 72,
    flavor: 'Classic Tatooine workshop podracer balancing power-coupling stability with roaring turbine thrust.',
  },
  {
    id: 'plug_f_mammoth',
    name: 'Collor Pondrat Plug-F Mammoth',
    vehicleClass: 'podracer',
    cost: 22000,
    baseSpeed: 82,
    flavor: 'Heavyweight Outer Rim juggernaut favored by Dug champions on Malastare.',
  },
  {
    id: 'corellian_interceptor_pod',
    name: 'Corellian X-99 Grand Prix Podracer',
    vehicleClass: 'podracer',
    cost: 34000,
    baseSpeed: 90,
    flavor: 'Precision-machined Corellian racing turbines engineered for championship circuits.',
  },
];

export interface RacingCircuitDef {
  id: string;
  name: string;
  planet: string;
  entryFee: number;
  difficulty: number;
  firstPrize: number;
  podiumPrize: number;
  trophyName: string;
  flavor: string;
}

export const RACING_CIRCUITS_CATALOG: RacingCircuitDef[] = [
  {
    id: 'taris_swoop_strip',
    name: 'Taris Lower-City Swoop Track',
    planet: 'Taris',
    entryFee: 600,
    difficulty: 56,
    firstPrize: 4200,
    podiumPrize: 1800,
    trophyName: 'Taris Swoop Sector Cup',
    flavor: 'High-speed urban acceleration dash through neon-lit undercity pylons.',
  },
  {
    id: 'boonta_eve_classic',
    name: 'Boonta Eve Classic',
    planet: 'Tatooine',
    entryFee: 1800,
    difficulty: 72,
    firstPrize: 12500,
    podiumPrize: 5200,
    trophyName: 'Boonta Eve Grand Trophy',
    flavor: 'Three brutal laps through Beggar’s Canyon, Arch Canyon, and Tusken Raider ridgelines.',
  },
  {
    id: 'malastare_dug_derby',
    name: 'Malastare Dug Derby',
    planet: 'Malastare',
    entryFee: 3200,
    difficulty: 84,
    firstPrize: 22000,
    podiumPrize: 9000,
    trophyName: 'Malastare Rim Crown',
    flavor: 'Methane-choked canyon chutes and ruthless bump-drafting against Dug veterans.',
  },
  {
    id: 'corellian_five_gp',
    name: 'Corellian Five Championship',
    planet: 'Corellia',
    entryFee: 5000,
    difficulty: 94,
    firstPrize: 38000,
    podiumPrize: 15000,
    trophyName: 'Corellian Five Galactic Laurels',
    flavor: 'The premier Core-World speed showcase broadcast across the HoloNet.',
  },
];

export function ensureRacingState(state: CharacterState): RacingCareerState {
  if (state.racingState) return state.racingState;
  return {
    ownedRacer: null,
    racesEntered: 0,
    wins: 0,
    podiums: 0,
    championshipTrophies: [],
  };
}

export function computeRacerRating(state: CharacterState): number {
  const racing = ensureRacingState(state);
  if (!racing.ownedRacer) return 0;
  const r = racing.ownedRacer;
  const mechanical =
    r.baseSpeed +
    (r.engineLevel - 1) * 7 +
    (r.coolingLevel - 1) * 4 +
    (r.steeringLevel - 1) * 5;
  const bonuses = getLoadoutCheckBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat;
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
  const pilotSkill =
    Math.round(effCombat * 0.14) +
    Math.round(effIntellect * 0.08) +
    (state.forceSensitive ? Math.round(effForce * 0.16) : 0);
  return Math.min(135, mechanical + pilotSkill);
}

export function purchaseRacerChassis(
  state: CharacterState,
  chassisId: string,
  customName?: string
): SystemActionResult {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  const raceGate = checkRacingCircuitAccess(state.age);
  if (!raceGate.allowed) {
    return { state, success: false, message: raceGate.reason ?? 'Circuit racing licenses require Age 16+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot acquire racing vehicles while incarcerated.' };
  }
  const def = RACER_CHASSIS_CATALOG.find((c) => c.id === chassisId);
  if (!def) {
    return { state, success: false, message: 'Unknown racer chassis.' };
  }
  if (state.credits < def.cost) {
    return {
      state,
      success: false,
      message: `Requires ${def.cost.toLocaleString()} credits.`,
    };
  }
  const racing = ensureRacingState(state);
  const name = (customName ?? '').trim() || def.name;
  const nextRacing: RacingCareerState = {
    ...racing,
    ownedRacer: {
      chassisId: def.id,
      name,
      vehicleClass: def.vehicleClass,
      baseSpeed: def.baseSpeed,
      engineLevel: 1,
      coolingLevel: 1,
      steeringLevel: 1,
    },
  };
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - def.cost,
    racingState: nextRacing,
    chronicle: [
      makeChronicle(
        state,
        'race_buy',
        'milestone',
        `Acquired ${name}`,
        `Commissioned a ${def.name} (${def.vehicleClass === 'podracer' ? 'Podracer' : 'Swoop Bike'}) for ${def.cost.toLocaleString()} credits.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `Acquired ${name} for ${def.cost.toLocaleString()} cr.`,
  };
}

export function upgradeRacerPart(
  state: CharacterState,
  part: RacerUpgradePart
): SystemActionResult {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot upgrade racing vehicles while incarcerated.' };
  }
  const raceGate = checkRacingCircuitAccess(state.age);
  if (!raceGate.allowed) {
    return {
      state,
      success: false,
      message: raceGate.reason ?? 'Racer tuning requires Age 16+.',
    };
  }
  const racing = ensureRacingState(state);
  if (!racing.ownedRacer) {
    return { state, success: false, message: 'Purchase a Podracer or Swoop Bike first.' };
  }
  const key =
    part === 'engine'
      ? 'engineLevel'
      : part === 'cooling'
        ? 'coolingLevel'
        : 'steeringLevel';
  const curLevel = racing.ownedRacer[key];
  if (curLevel >= 4) {
    return { state, success: false, message: 'This component is already at Mk IV maximum.' };
  }
  const cost = curLevel * 3200;
  if (state.credits < cost) {
    return { state, success: false, message: `Upgrade requires ${cost.toLocaleString()} credits.` };
  }
  const partLabel =
    part === 'engine'
      ? 'Turbine Thrusters'
      : part === 'cooling'
        ? 'Cryo-Cooling Coils'
        : 'Repulsor Steering Vanes';
  const nextRacing: RacingCareerState = {
    ...racing,
    ownedRacer: {
      ...racing.ownedRacer,
      [key]: curLevel + 1,
    },
  };
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    racingState: nextRacing,
    chronicle: [
      makeChronicle(
        state,
        'race_upg',
        'life',
        `Racer Upgraded: ${partLabel} Mk ${curLevel + 1}`,
        `Installed ${partLabel} Mk ${curLevel + 1} on ${racing.ownedRacer.name} for ${cost.toLocaleString()} credits.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `${partLabel} upgraded to Mk ${curLevel + 1} (-${cost.toLocaleString()} cr).`,
  };
}

function prepareCircuit(state: CharacterState, circuitId: string, sideWager: number) {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  const raceGate = checkRacingCircuitAccess(state.age);
  if (!raceGate.allowed) {
    return {
      state,
      success: false,
      message: raceGate.reason ?? 'Must be Age 16+ to enter sanctioned circuits.',
    };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot race while in detention.' };
  }
  const apPrecheck = spendActionPoint(state, `racing:${circuitId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  const racing = ensureRacingState(state);
  if (!racing.ownedRacer) {
    return { state, success: false, message: 'Acquire a Podracer or Swoop Bike before entering.' };
  }
  if (racing.lastRaceYear === state.currentYear) {
    return { state, success: false, message: 'You already raced in the circuit season this year.' };
  }
  const circuit = RACING_CIRCUITS_CATALOG.find((c) => c.id === circuitId);
  if (!circuit) {
    return { state, success: false, message: 'Unknown circuit.' };
  }
  const cleanWager = Math.max(
    0,
    Math.min(10000, Number.isFinite(sideWager) ? Math.floor(sideWager) : 0),
  );
  const totalUpfront = circuit.entryFee + cleanWager;
  if (state.credits < totalUpfront) {
    return {
      state,
      success: false,
      message: `Need ${totalUpfront.toLocaleString()} cr (entry + wager).`,
    };
  }

  return { state: apPrecheck.state, circuit, cleanWager, totalUpfront };
}

export function enterCircuitRace(
  state: CharacterState,
  circuitId: string,
  sideWager = 0,
  rng: () => number = Math.random,
): SystemActionResult {
  const entry = prepareCircuit(state, circuitId, sideWager);
  if (!entry.circuit) return { state, success: false, message: entry.message! };
  const { circuit, cleanWager, totalUpfront } = entry;
  const racing = ensureRacingState(state);
  const rating = computeRacerRating(state);
  const coolingSafety = (racing.ownedRacer!.coolingLevel - 1) * 0.025;
  const roll = rating + (rng() * 34 - 14);
  const wonFirst = roll >= circuit.difficulty + 8;
  const podium = !wonFirst && roll >= circuit.difficulty - 5;
  const engineBlowout = !wonFirst && !podium && rng() < Math.max(0.06, 0.24 - coolingSafety);

  return settleCircuit(
    entry.state,
    circuit,
    totalUpfront,
    cleanWager,
    wonFirst,
    podium,
    engineBlowout,
  );
}

export function paidCircuit(state: CharacterState) {
  const racing = state.racingState;
  return racing?.lastRaceYear === state.currentYear
    ? tracks.find((t) => t.id === racing.liveCircuit)
    : undefined;
}

// Debit on entry. A restart or a reload in the same year reuses that entry.
// Both simulation and live racing consume the same yearly slot.
export function registerRedline(state: CharacterState, id: string): SystemActionResult {
  if (flightBlocked(state) || !checkRacingCircuitAccess(state.age).allowed)
    return {
      state,
      success: false,
      message: 'A free pilot aged 16+ with no pending decisions is required.',
    };
  if (paidCircuit(state)?.id === id && state.racingState?.ownedRacer)
    return { state, success: true, message: 'Rejoining the starting grid.' };
  const entry = prepareCircuit(state, id, 0);
  if (!entry.circuit) return { state, success: false, message: entry.message! };
  const racing = ensureRacingState(state);
  return {
    state: {
      ...entry.state,
      credits: state.credits - entry.totalUpfront,
      racingState: {
        ...racing,
        lastRaceYear: state.currentYear,
        liveCircuit: id,
        racesEntered: racing.racesEntered + 1,
      },
    },
    success: true,
    message: 'Entry paid. Finish this year to score points.',
  };
}

export function finishRedline(
  state: CharacterState,
  id: string,
  year: number,
  run: Run,
): SystemActionResult {
  const track = paidCircuit(state);
  const circuit = RACING_CIRCUITS_CATALOG.find((c) => c.id === id);
  const racer = state.racingState?.ownedRacer;
  if (
    year !== state.currentYear ||
    !track ||
    !racer ||
    !circuit ||
    track.id !== id ||
    flightBlocked(state) ||
    !checkRacingCircuitAccess(state.age).allowed ||
    !Number.isSafeInteger(run.tick) ||
    run.tick < (HZ * track.length) / (1.39 * tune(racer).top) ||
    run.distance !== track.length ||
    run.passed !== track.gates.length
  )
    return { state, success: false, message: 'No matching finish for this season.' };
  const place = position(track, run);
  return settleCircuit(
    state,
    circuit,
    0,
    0,
    place === 1,
    place === 2 || place === 3,
    false,
    run.tick / HZ,
  );
}

function settleCircuit(
  state: CharacterState,
  circuit: RacingCircuitDef,
  upfront: number,
  cleanWager: number,
  wonFirst: boolean,
  podium: boolean,
  engineBlowout: boolean,
  seconds?: number,
): SystemActionResult {
  const racing = ensureRacingState(state);
  if (!racing.ownedRacer) return { state, success: false, message: 'No racer in the garage.' };
  let creditsDelta = -upfront;
  let moraleDelta = 0;
  let healthDelta = 0;
  let fameBoost = 0;
  const trophies = [...racing.championshipTrophies];
  let headline = '';
  let body = '';

  if (wonFirst) {
    const wagerReturn = cleanWager * 3;
    creditsDelta += circuit.firstPrize + wagerReturn;
    moraleDelta = 10;
    fameBoost = 6;
    if (!trophies.includes(circuit.trophyName)) {
      trophies.push(circuit.trophyName);
    }
    headline = `1st Place — ${circuit.name}!`;
    body = `Piloting ${racing.ownedRacer.name}, you blazed across the ${circuit.planet} finish line in 1st place! Earned ${circuit.firstPrize.toLocaleString()} cr purse${
      cleanWager > 0 ? ` plus ${wagerReturn.toLocaleString()} cr wager payout` : ''
    }.`;
  } else if (podium) {
    const wagerReturn = Math.round(cleanWager * 1.5);
    creditsDelta += circuit.podiumPrize + wagerReturn;
    moraleDelta = 5;
    fameBoost = 2;
    headline = `Podium Finish — ${circuit.name}`;
    body = `Finished on the podium at ${circuit.name} in ${racing.ownedRacer.name}. Collected ${circuit.podiumPrize.toLocaleString()} cr${
      cleanWager > 0 ? ` and ${wagerReturn.toLocaleString()} cr side-bet return` : ''
    }.`;
  } else if (engineBlowout) {
    healthDelta = -10;
    moraleDelta = -6;
    headline = `Turbine Blowout — ${circuit.name}`;
    body = `Your cooling intakes redlined on lap two of ${circuit.name}. You ejected clear with minor bruises (-10 Health) and lost your entry fee${
      cleanWager > 0 ? ` and ${cleanWager.toLocaleString()} cr wager` : ''
    }.`;
  } else {
    moraleDelta = -2;
    headline = `Mid-Pack Finish — ${circuit.name}`;
    body = `Fierce competition kept ${racing.ownedRacer.name} out of the podium at ${circuit.name}. Upgrade thrusters or steering before next season.`;
  }

  const previousBest = racing.bestTimes?.[circuit.id];
  const celeb = ensureCelebrityState(state);
  const nextCeleb = {
    ...celeb,
    fame: clamp(celeb.fame + fameBoost, 0, 100),
    holoNetFollowers: celeb.holoNetFollowers + fameBoost * 4500,
  };

  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const scaled = applyScaledStatMods(state, {
    health: healthDelta,
    morale: moraleDelta,
    combat: wonFirst ? 2 : 1,
  });
  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...scaled.stats,
      health: Math.max(1, scaled.stats.health),
    },
    statProgress: scaled.statProgress,
    racingState: {
      ...racing,
      racesEntered: racing.racesEntered + (seconds == null ? 1 : 0),
      wins: racing.wins + (wonFirst ? 1 : 0),
      podiums: racing.podiums + (wonFirst || podium ? 1 : 0),
      championshipTrophies: trophies,
      lastRaceYear: state.currentYear,
      liveCircuit: undefined,
      bestTimes:
        seconds == null
          ? racing.bestTimes
          : {
              ...racing.bestTimes,
              [circuit.id]:
                previousBest && previousBest > 0 ? Math.min(seconds, previousBest) : seconds,
            },
    },
    celebrity: nextCeleb,
    chronicle: [
      makeChronicle(
        state,
        'race_run',
        wonFirst ? 'milestone' : engineBlowout ? 'warning' : 'life',
        headline,
        seconds == null ? body : body + ' · Redline ' + seconds.toFixed(2) + ' s',
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  const result = recordLeague(nextState, wonFirst, podium);
  return {
    state: { ...result, peakCredits: Math.max(result.peakCredits, result.credits) },
    success: true,
    message: headline,
  };
}

// ============================================================================
// #3 STARFIGHTER SQUADRON & CAPITAL FLAGSHIP COMMAND
// ============================================================================

export interface FleetHullDef {
  id: string;
  name: string;
  category: FleetCategory;
  cost: number;
  annualUpkeep: number;
  maxWingmen: number;
  basePower: number;
  eraIds: string[]; // empty = available in all eras
  flavor: string;
}

export const FLEET_HULLS_CATALOG: FleetHullDef[] = getFleetCatalogData().hulls.map((h) => ({
  id: h.id,
  name: h.name,
  category: h.category,
  cost: h.cost,
  annualUpkeep: h.annualUpkeep,
  maxWingmen: h.maxWingmen,
  basePower: h.basePower,
  eraIds: h.eraIds,
  flavor: h.flavor,
}));

export function getAvailableFleetHullsForEra(eraId: string): FleetHullDef[] {
  return getFleetHullCatalogForEra(eraId).map((h) => ({
    id: h.id,
    name: h.name,
    category: h.category,
    cost: h.cost,
    annualUpkeep: h.annualUpkeep,
    maxWingmen: h.maxWingmen,
    basePower: h.basePower,
    eraIds: h.eraIds,
    flavor: h.flavor,
  }));
}

export function computeFleetCombatPower(state: CharacterState): number {
  const fc = state.fleetCommand;
  if (!fc) return 0;
  const def = getFleetHullById(fc.hullId);
  const base = def?.basePower ?? 65;
  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect + crew.allChecks + crew.intellectChecks;
  let shipRefitBonus = 0;
  for (const sid of state.ownedStarshipIds ?? []) {
    const upgs = state.shipUpgradesByShipId?.[sid] ?? [];
    if (upgs.includes('deflector_plating')) shipRefitBonus += 4;
    if (upgs.includes('quad_turrets')) shipRefitBonus += 4;
  }
  const formationBonuses = getActiveFleetFormationBonuses(state);
  const modularBonuses = getActiveModularShipBonuses(state);
  const agg = computeFleetAggregateModifiers(state);
  return Math.round(
    base +
      fc.wingmenCount * 4 +
      (fc.upgradeLevel - 1) * 14 +
      effCombat * 0.25 +
      effIntellect * 0.15 +
      Math.min(12, shipRefitBonus) +
      formationBonuses.fleetCombatPowerBonus +
      modularBonuses.fleetPowerBonus +
      Math.round(modularBonuses.shieldCapacityBonus * 0.2) +
      agg.escortPowerTotal +
      agg.officerPowerTotal +
      agg.loadoutPowerTotal
  );
}

export function commissionFleetCommand(
  state: CharacterState,
  hullId: string,
  customCallsign?: string,
  method: 'purchased' | 'requisitioned' = 'purchased'
): SystemActionResult {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet commissions require Age 18+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot commission vessels while incarcerated.' };
  }
  const def = getFleetHullById(hullId);
  if (!def) {
    return { state, success: false, message: 'Unknown fleet vessel hull.' };
  }
  let cost = def.cost;
  let repCost = 0;
  if (method === 'requisitioned') {
    const req = checkFactionRequisitionEligibility(state, def);
    if (!req.eligible) {
      return { state, success: false, message: req.reason ?? 'Not eligible for faction requisition.' };
    }
    cost = req.cost;
    repCost = 8;
  }
  if (state.credits < cost) {
    return { state, success: false, message: `Requires ${cost.toLocaleString()} credits.` };
  }
  const callsign =
    (customCallsign ?? '').trim() ||
    (def.category === 'capital_flagship' ? 'Flagship Vigilant' : 'Vanguard Squadron');

  const nextFleet: FleetCommandState = {
    hullId: def.id,
    hullName: def.name,
    callsign,
    category: def.category,
    wingmenCount: 2,
    maxWingmen: def.maxWingmen,
    upgradeLevel: 1,
    readiness: 100,
    annualUpkeep: def.annualUpkeep,
    missionsCompleted: 0,
    eraCommissioned: state.eraId,
    escortShips: [],
    officers: [],
    loadouts: { weapons: null, defenses: null, flightDeck: null, ownedIds: [] },
    patrol: {
      directiveId: 'standby_reserve',
      sectorName: state.homeworld || 'Local Sector',
    },
    activeBattle: null,
    battleStats: { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 },
  };

  const nextRep =
    repCost > 0
      ? {
          ...state.factionRep,
          [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - repCost, -100, 100),
        }
      : state.factionRep;

  const verb = method === 'requisitioned' ? 'Requisitioned' : 'Commissioned';
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    factionRep: nextRep,
    fleetCommand: nextFleet,
    chronicle: [
      makeChronicle(
        state,
        'fleet_comm',
        'milestone',
        `${verb} ${callsign}`,
        `Took command of ${callsign} (${def.name}) for ${cost.toLocaleString()} credits${repCost > 0 ? ` via faction requisition` : ''}.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: `${verb} ${callsign} (${def.name}).`,
  };
}

export function recruitSquadronWingman(state: CharacterState): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit wingmen while incarcerated.' };
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet command requires Age 18+.' };
  }
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a squadron or flagship first.' };
  const effectiveMax = getEffectiveMaxWingmen(fc);
  if (fc.wingmenCount >= effectiveMax) {
    return { state, success: false, message: 'Roster is at full complement.' };
  }
  const cost = 2400;
  if (state.credits < cost) {
    return { state, success: false, message: `Recruitment costs ${cost.toLocaleString()} cr.` };
  }
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    fleetCommand: {
      ...fc,
      wingmenCount: fc.wingmenCount + 1,
      readiness: clamp(fc.readiness + 5, 0, 100),
    },
  };
  return {
    state: nextState,
    success: true,
    message: `Recruited veteran pilot/officer to ${fc.callsign} (${fc.wingmenCount + 1}/${effectiveMax}).`,
  };
}

export function upgradeFleetHull(state: CharacterState): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot refit vessels while incarcerated.' };
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet drydock refits require Age 18+.' };
  }
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a squadron or flagship first.' };
  if (fc.upgradeLevel >= 3) {
    return { state, success: false, message: 'Hull armor and deflector shields are at Mk III max.' };
  }
  const cost = fc.upgradeLevel === 1 ? 12000 : 26000;
  if (state.credits < cost) {
    return { state, success: false, message: `Refit requires ${cost.toLocaleString()} credits.` };
  }
  const nextLvl = (fc.upgradeLevel + 1) as 2 | 3;
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    fleetCommand: {
      ...fc,
      upgradeLevel: nextLvl,
      readiness: 100,
    },
    chronicle: [
      makeChronicle(
        state,
        'fleet_refit',
        'milestone',
        `${fc.callsign} Refitted to Mk ${nextLvl}`,
        `Upgraded ${fc.callsign} (${fc.hullName}) with military-grade shields and targeting computers.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `${fc.callsign} upgraded to Mk ${nextLvl} (-${cost.toLocaleString()} cr).`,
  };
}

export function executeFleetOperation(
  state: CharacterState,
  opId: FleetOperationId,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a squadron or flagship first.' };
  if (state.prison) return { state, success: false, message: 'Cannot command fleet operations from prison.' };
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet operations require Age 18+.' };
  }
  if (state.chronicleSystems?.fleetLogistics?.mothballed) {
    return {
      state,
      success: false,
      message: 'Your fleet is mothballed in Orbital Drydock. Mobilize it before launching operations.',
    };
  }
  const apPrecheck = spendActionPoint(state, `fleet:op:${opId}`);
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  if (fc.lastMissionYear === state.currentYear) {
    return { state, success: false, message: 'Your fleet already executed a sector operation this year.' };
  }
  if (fc.readiness < 35) {
    return { state, success: false, message: 'Fleet readiness too low (<35%). Wait for annual repairs.' };
  }

  const power = computeFleetCombatPower(state);
  const sorties = getFleetQuickSorties();
  const op = sorties.find((s) => s.id === opId) ?? sorties[0];
  const formationBonuses = getActiveFleetFormationBonuses(state);
  const agg = computeFleetAggregateModifiers(state);
  const won = power + Math.round(agg.tacticalEdgeBonus * 0.4) + rng() * 35 >= op.difficulty;
  const baseReward = Math.round(op.reward * formationBonuses.fleetRewardMultiplier);
  const creditsGain = won ? baseReward : Math.round(baseReward * 0.25);
  const nextCredits = state.credits + creditsGain;
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + (won ? op.rep : -3), -100, 100),
  };

  const formationTag = formationBonuses.formation ? ` (${formationBonuses.formation.name})` : '';
  const { officers: nextOfficers, promotions } = grantFleetOfficersXp(
    fc.officers,
    won ? op.xpReward : Math.round(op.xpReward * 0.45)
  );
  const promoNote = promotions.length > 0 ? ` ${promotions.join('; ')}.` : '';
  const headline = won
    ? `Fleet Victory: ${op.title}`
    : `Contested Action: ${op.title}`;
  const body = won
    ? `${fc.callsign} (Power ${power}) executed ${op.title}${formationTag} cleanly (+${creditsGain.toLocaleString()} cr stipend, +${op.rep} faction standing).${promoNote}`
    : `${fc.callsign} (Power ${power}) met heavy resistance during ${op.title}${formationTag} and withdrew for repairs (+${creditsGain.toLocaleString()} cr salvage).${promoNote}`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    combat: won ? 2 : 1,
    morale: won ? 5 : -4,
  });

  const rawReadinessDrain = won ? op.readinessCost : op.readinessCost + 14;
  const readinessDrain = Math.max(
    4,
    Math.round(rawReadinessDrain * formationBonuses.readinessDrainMultiplier * agg.readinessDrainMultiplier)
  );
  const prevStats = fc.battleStats ?? { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 };

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    fleetCommand: {
      ...fc,
      readiness: clamp(fc.readiness - readinessDrain, 10, 100),
      missionsCompleted: fc.missionsCompleted + (won ? 1 : 0),
      lastMissionYear: state.currentYear,
      officers: nextOfficers,
      battleStats: {
        sortiesWon: prevStats.sortiesWon + (won ? 1 : 0),
        majorBattlesWon: prevStats.majorBattlesWon,
        shipsCaptured: prevStats.shipsCaptured,
      },
    },
    chronicle: [
      makeChronicle(state, 'fleet_op', won ? 'milestone' : 'warning', headline, body),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: headline };
}

// ============================================================================
// #4 BOUNTY HUNTERS' GUILD & CARBONITE QUARRY BOARD
// ============================================================================

const QUARRY_NAMES = [
  'Vexor Rann',
  'Kaelen Dro',
  'Sora Valen',
  'Dengar Krell',
  'Thrax Ordo',
  'Mira Solis',
  'Zoltan Greed',
  'Nyx Vane',
  'Tarkos Fenn',
  'Rylos Jek',
];
const QUARRY_SPECIES = ['Rodian', 'Trandoshan', 'Twi’lek', 'Weequay', 'Devaronian', 'Human', 'Duros', 'Nikto'];
const QUARRY_ROLES = [
  'Spice Cartel Quartermaster',
  'Rogue Sector Paymaster',
  'Black-Market Slicer',
  'Pirate Corvette Captain',
  'Syndicate Enforcer',
  'Defected Weapons Broker',
];
const QUARRY_PLANETS = ['Tatooine', 'Nar Shaddaa', 'Corellia', 'Ord Mantell', 'Ryloth', 'Nevarro', 'Lothal'];

export function getEraAccurateBountyPool(eraId?: string): {
  roles: string[];
  planets: string[];
  issuers: [string, string, string];
} {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return {
      roles: [
        'Rogue Flesh Raider Warlord',
        'Rakatan Hound-Master Defector',
        'Bogan Alchemy Relic Thief',
        'Shikaakwa Clan Embezzler',
        'Skahtul Poacher Chieftain',
        'Despot Army Mercenary Captain',
      ],
      planets: ['Tython', 'Shikaakwa', 'Kaleth', 'Kesh', 'Nox', 'Krev Coeur'],
      issuers: ['Tythonian Temple Bailiff', 'Je’daii Ranger Enclave', 'Shikaakwa Coalition Magistrate'],
    };
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return {
      roles: [
        'Czerka Corp Arms Embezzler',
        'Exchange Spice Broker',
        'Rogue Mandalorian Neo-Crusader',
        'Sith Intelligence Defector',
        'GenoHaradan Contract Target',
        'Black-Market Rakatan Slicer',
      ],
      planets: ['Taris', 'Nar Shaddaa', 'Onderon', 'Corellia', 'Dantooine', 'Tatooine', 'Manaan'],
      issuers: ['Old Republic Sector Bailiff', 'Bounty Brokers Association', 'Hutt & Exchange Magistrate'],
    };
  }
  if (era === 'high_republic' || era === 'fall_of_jedi' || era === 'late_republic') {
    return {
      roles: [
        'Nihil Tempest Runner Lieutenant',
        'Trade Federation Blockade Paymaster',
        'Bacta Cartel Hijacker',
        'Outer Rim Pirate Corvette Captain',
        'Black Sun Vigo Enforcer',
        'Defected Baktoid Weapons Broker',
      ],
      planets: ['Corellia', 'Ord Mantell', 'Nar Shaddaa', 'Eiram', 'Tatooine', 'Ryloth', 'Naboo'],
      issuers: ['Republic Judiciary Bailiff', 'Bounty Hunters’ Guild', 'Hutt & Sector Magistrate'],
    };
  }
  if (era === 'clone_wars') {
    return {
      roles: [
        'Separatist Munitions Paymaster',
        'Death Watch Saboteur',
        'Zygerrian Slaver Captain',
        'Black Sun Vigo Enforcer',
        'Techno Union Slicer Defector',
        'Crimson Nova Pirate Captain',
      ],
      planets: ['Tatooine', 'Nar Shaddaa', 'Ord Mantell', 'Ryloth', 'Christophsis', 'Mandalore', 'Corellia'],
      issuers: ['Republic Sector Provost', 'Bounty Hunters’ Guild', 'Hutt & Grand Army Contract Board'],
    };
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'rise_of_the_first_order' || era === 'new_jedi_order') {
    return {
      roles: [
        'Imperial Warlord Treasury Courier',
        'First Order Collaborator Baron',
        'Red Key Syndicate Enforcer',
        'Guavian Death Gang Quartermaster',
        'Remnant Moff Fugitive',
        'Black-Market Coaxium Slicer',
      ],
      planets: ['Nevarro', 'Tatooine', 'Nar Shaddaa', 'Corellia', 'Cantonica', 'Kijimi', 'Ord Mantell'],
      issuers: ['New Republic Marshal Bailiff', 'Bounty Hunters’ Guild', 'Hutt & Outer Rim Magistrate'],
    };
  }
  // Default: Reign of the Empire / Galactic Civil War / Age of Rebellion
  return {
    roles: [
      'Spice Cartel Quartermaster',
      'Rogue Imperial Moff Paymaster',
      'Black-Market HoloNet Slicer',
      'Pirate Corvette Captain',
      'Crimson Dawn Syndicate Enforcer',
      'Defected Kuat Weapons Broker',
    ],
    planets: QUARRY_PLANETS,
    issuers: ['Outer Rim Imperial Bailiff', 'Bounty Hunters’ Guild', 'Hutt & Sector Magistrate'],
  };
}

export function resolveBountyGuildRank(standing: number): BountyGuildRank {
  if (standing >= 120) return 'Mythosaur Legend';
  if (standing >= 75) return 'Guild Master';
  if (standing >= 40) return 'Licensed Hunter';
  if (standing >= 15) return 'Tracker';
  return 'Initiate';
}

export function generateBountyBoard(
  year: number,
  rng: () => number = Math.random,
  eraId?: string
): BountyContractRecord[] {
  const pool = getEraAccurateBountyPool(eraId);
  const tiers = [
    { diff: 46, warm: 5500, cold: 6800, issuer: pool.issuers[0] },
    { diff: 68, warm: 11500, cold: 14500, issuer: pool.issuers[1] },
    { diff: 86, warm: 22000, cold: 27500, issuer: pool.issuers[2] },
  ];
  return tiers.map((t, idx) => {
    const targetName = QUARRY_NAMES[Math.floor(rng() * QUARRY_NAMES.length)] ?? QUARRY_NAMES[idx];
    const targetSpecies = QUARRY_SPECIES[Math.floor(rng() * QUARRY_SPECIES.length)] ?? 'Rodian';
    const targetRole = pool.roles[Math.floor(rng() * pool.roles.length)] ?? QUARRY_ROLES[0];
    const planetName = pool.planets[Math.floor(rng() * pool.planets.length)] ?? 'Tatooine';
    return {
      id: `bty_${year}_${idx}_${Math.floor(rng() * 9999)}`,
      targetName,
      targetSpecies,
      targetRole,
      planetName,
      difficulty: t.diff,
      warmPayout: t.warm,
      coldPayout: t.cold,
      trackingStage: 0,
      issuerLabel: t.issuer,
    };
  });
}

export function ensureBountyGuildState(
  state: CharacterState,
  rng: () => number = Math.random
): BountyGuildState {
  if (state.bountyGuild) return state.bountyGuild;
  return {
    isMember: false,
    guildStanding: 0,
    guildRank: 'Initiate',
    completedWarm: 0,
    completedCold: 0,
    activeContract: null,
    availableBoard: generateBountyBoard(state.currentYear, rng, state.eraId),
    lastBoardRefreshYear: state.currentYear,
  };
}

export function joinBountyGuild(
  state: CharacterState,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot join the Guild while incarcerated.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Guild puck licenses require Age 16+.' };
  }
  const bg = ensureBountyGuildState(state, rng);
  if (bg.isMember) {
    return { state, success: false, message: 'Already a sworn member of the Bounty Hunters’ Guild.' };
  }
  const fee = 1500;
  if (state.credits < fee) {
    return { state, success: false, message: `Guild puck registration costs ${fee.toLocaleString()} cr.` };
  }
  const nextBg: BountyGuildState = {
    ...bg,
    isMember: true,
    availableBoard:
      bg.availableBoard.length > 0
        ? bg.availableBoard
        : generateBountyBoard(state.currentYear, rng, state.eraId),
    lastBoardRefreshYear: state.currentYear,
  };
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - fee,
    bountyGuild: nextBg,
    chronicle: [
      makeChronicle(
        state,
        'bounty_join',
        'milestone',
        'Sworn to the Bounty Hunters’ Guild',
        'Registered your Guild chain-code and received a holo-puck reader for active sector quarries.'
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return { state: nextState, success: true, message: 'Joined the Bounty Hunters’ Guild.' };
}

export function acceptBountyContract(
  state: CharacterState,
  contractId: string
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot accept bounty contracts from prison.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Guild puck licenses require Age 16+.' };
  }
  const bg = ensureBountyGuildState(state);
  if (!bg.isMember) {
    return { state, success: false, message: 'Join the Bounty Hunters’ Guild first.' };
  }
  if (bg.activeContract) {
    return { state, success: false, message: 'Resolve your current active quarry first.' };
  }
  const target = bg.availableBoard.find((c) => c.id === contractId);
  if (!target) {
    return { state, success: false, message: 'Bounty puck no longer available.' };
  }
  const nextState: CharacterState = {
    ...state,
    bountyGuild: {
      ...bg,
      activeContract: { ...target, trackingStage: 0 },
      availableBoard: bg.availableBoard.filter((c) => c.id !== contractId),
    },
  };
  return {
    state: nextState,
    success: true,
    message: `Accepted quarry puck: ${target.targetName} on ${target.planetName}.`,
  };
}

export function trackBountyQuarry(
  state: CharacterState,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot track bounties from prison.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Bounty hunting requires Age 16+.' };
  }
  const apPrecheck = spendActionPoint(state, 'bounty:track');
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  const bg = ensureBountyGuildState(state);
  const active = bg.activeContract;
  if (!active) {
    return { state, success: false, message: 'Accept a bounty contract from the board first.' };
  }
  if (active.trackingStage >= 2) {
    return { state, success: false, message: 'Quarry is already cornered! Choose Warm or Cold delivery.' };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect + crew.allChecks + crew.intellectChecks;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;

  const skill = effCombat * 0.55 + effIntellect * 0.45 + (state.forceSensitive ? effForce * 0.25 : 0);
  const successRoll = skill + rng() * 40 >= active.difficulty * 0.72;
  const nextStage = successRoll ? active.trackingStage + 1 : active.trackingStage;
  const stageText =
    nextStage === 1
      ? `Picked up ${active.targetName}’s transponder ping near ${active.planetName} spaceport (Stage 1/2).`
      : nextStage === 2
        ? `Cornered ${active.targetName} inside a cantina safehouse on ${active.planetName}! Ready for Warm or Cold extraction (Stage 2/2).`
        : `${active.targetName} slipped your sensor sweep on ${active.planetName}; regroup and track again.`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    combat: 1,
    health: successRoll ? 0 : -5,
  });

  const nextState: CharacterState = {
    ...apPrecheck.state,
    stats: {
      ...scaled.stats,
      health: Math.max(1, scaled.stats.health),
    },
    statProgress: scaled.statProgress,
    bountyGuild: {
      ...bg,
      activeContract: { ...active, trackingStage: nextStage },
    },
    chronicle: [
      makeChronicle(state, 'bounty_track', 'life', `Quarry Tracking: ${active.targetName}`, stageText),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: stageText };
}

export function resolveBountyContract(
  state: CharacterState,
  mode: BountyDeliveryMode,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot turn in bounties from prison.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Bounty hunting requires Age 16+.' };
  }
  const apPrecheck = spendActionPoint(state, `bounty:resolve:${mode}`);
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  const bg = ensureBountyGuildState(state);
  const active = bg.activeContract;
  if (!active || active.trackingStage < 2) {
    return { state, success: false, message: 'Corner your quarry (Stage 2/2) before closing the contract.' };
  }

  const isWarm = mode === 'warm_carbonite';
  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
  const combatPower =
    effCombat +
    (state.forceSensitive ? effForce * 0.35 : 0) +
    (isWarm ? -4 : 6); // Bringing in alive is slightly harder
  const succeeded = combatPower + rng() * 38 >= active.difficulty;

  if (!succeeded) {
    const nextState: CharacterState = {
      ...apPrecheck.state,
      stats: {
        ...apPrecheck.state.stats,
        health: clamp(apPrecheck.state.stats.health - 12, 1, 100),
        morale: clamp(apPrecheck.state.stats.morale - 5, 0, 100),
      },
      bountyGuild: {
        ...bg,
        activeContract: { ...active, trackingStage: 1 },
      },
      chronicle: [
        makeChronicle(
          state,
          'bounty_slip',
          'warning',
          `Quarry Escaped Ambush: ${active.targetName}`,
          `${active.targetName} detonated a thermal charge and fled across ${active.planetName} (-12 Health). Track back to Stage 2.`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return { state: nextState, success: false, message: `${active.targetName} escaped! Track them down again.` };
  }

  const basePayout = isWarm ? active.warmPayout : active.coldPayout;
  const bountyBonusPct = getDestinyBonuses(state).bountyPayoutPct;
  const payout =
    bountyBonusPct > 0 ? Math.round(basePayout * (1 + bountyBonusPct / 100)) : basePayout;
  const standingGain = isWarm ? 18 : 8;
  const heatGain = isWarm ? 3 : 14;
  const nextStanding = bg.guildStanding + standingGain;
  const nextRank = resolveBountyGuildRank(nextStanding);
  const nextCredits = state.credits + payout;

  const title = isWarm
    ? `Carbonite Delivery (Warm): ${active.targetName}`
    : `Bounty Terminated (Cold): ${active.targetName}`;
  const bonusTag = bountyBonusPct > 0 ? ` (includes +${bountyBonusPct}% Guild Legend bonus)` : '';
  const body = isWarm
    ? `Froze ${active.targetName} in carbonite and delivered them to ${active.issuerLabel}. Earned ${payout.toLocaleString()} cr${bonusTag} and +${standingGain} Guild Standing (${nextRank}).`
    : `Neutralized ${active.targetName} cold for ${active.issuerLabel}. Collected ${payout.toLocaleString()} cr${bonusTag} (+${heatGain} Galactic Heat).`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    combat: 2,
    morale: 5,
  });

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: clamp(state.galactic_heat + heatGain, 0, 100),
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    bountyGuild: {
      ...bg,
      guildStanding: nextStanding,
      guildRank: nextRank,
      completedWarm: bg.completedWarm + (isWarm ? 1 : 0),
      completedCold: bg.completedCold + (isWarm ? 0 : 1),
      activeContract: null,
      availableBoard:
        bg.availableBoard.length > 0
          ? bg.availableBoard
          : generateBountyBoard(state.currentYear, rng, state.eraId),
    },
    chronicle: [
      makeChronicle(state, 'bounty_done', 'milestone', title, body),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: title };
}

// ============================================================================
// #5 SECRET IDENTITY, DOUBLE-AGENT ESPIONAGE & FULCRUM NETWORK
// ============================================================================

export interface SecretHandlerDef {
  id: SecretHandlerId;
  name: string;
  tagline: string;
  defaultCodename: string;
}

export const SECRET_HANDLER_CATALOG: SecretHandlerDef[] = [
  {
    id: 'rebel_fulcrum',
    name: 'Rebel Fulcrum Network',
    tagline: 'Encrypted Rebel intelligence cells feeding fleet movements & liberation ops.',
    defaultCodename: 'Fulcrum-Nine',
  },
  {
    id: 'isb_sleeper_cell',
    name: 'Imperial Security Bureau Sleeper',
    tagline: 'Deep-cover counter-insurgency asset filing blind-drop sector dossiers.',
    defaultCodename: 'Black-Cipher',
  },
  {
    id: 'cis_shadow_intel',
    name: 'Separatist Shadow Directorate',
    tagline: 'Corporate-funded espionage network sabotaging rival shipyards & Republic lanes.',
    defaultCodename: 'Ghost-Relay',
  },
  {
    id: 'hutt_informant_ring',
    name: 'Hutt Kajidic Informant Ring',
    tagline: 'Underworld brokers paying steep credits for customs codes and blackmail.',
    defaultCodename: 'Nal-Whisper',
  },
  {
    id: 'jedi_shadow_watch',
    name: 'Jedi Shadow Watch',
    tagline: 'Covert Force-aligned sentinels dismantling dark-side artifacts and tyrannies.',
    defaultCodename: 'Ashla-Veil',
  },
];

export function getEraAccurateSecretHandlers(eraId?: string): SecretHandlerDef[] {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Tythonian Freedom Watch',
        tagline: 'Covert resistance cells opposing the Despot Army across the Settled Worlds.',
        defaultCodename: 'Tho-Yor-Nine',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Rakatan Infinite Empire Hounds',
        tagline: 'Deep-cover Force-hound informants mapping Tythonian defenses from the shadows.',
        defaultCodename: 'Byss-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Shikaakwa Syndicate Directorate',
        tagline: 'Clan-funded espionage ring sabotaging rival strongholds and forge caravans.',
        defaultCodename: 'Kesh-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Underworld Artifact Broker Ring',
        tagline: 'Smuggler brokers paying steep credits for temple relics and blackmail.',
        defaultCodename: 'Kaleth-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Je’daii Shadow Sentinels',
        tagline: 'Covert Ashla-Bogan balance keepers hunting forbidden dark-side alchemists.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Republic Strategic Info Service (SIS)',
        tagline: 'Encrypted Republic intelligence cells tracking Sith & Mandalorian fleet vectors.',
        defaultCodename: 'Aurek-Nine',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Sith Imperial Intelligence Sleeper',
        tagline: 'Deep-cover Dromund Kaas cipher agent filing blind-drop sector dossiers.',
        defaultCodename: 'Cipher-Nine',
      },
      {
        id: 'cis_shadow_intel',
        name: 'GenoHaradan & Exchange Directorate',
        tagline: 'Shadowy guild network manipulating planetary governors and Czerka shipyards.',
        defaultCodename: 'Star-Forge-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Nar Shaddaa brokers paying steep credits for customs codes and blackmail.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Jedi Covenant Shadow Watch',
        tagline: 'Covert consular sentinels hunting Sith holocrons and dark-side resurgence.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'high_republic' || era === 'fall_of_jedi' || era === 'late_republic') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Republic Judiciary Intelligence',
        tagline: 'Covert Republic marshals & sector envoys safeguarding Outer Rim beacons.',
        defaultCodename: 'Starlight-Nine',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Sith Grand Plan Cabal Sleeper',
        tagline: 'Deep-cover Banite operative subverting Senate committees from within.',
        defaultCodename: 'Damask-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Nihil & Trade Directorate Shadow Net',
        tagline: 'Raider & corporate espionage network sabotaging hyperspace lanes and tariffs.',
        defaultCodename: 'Gaze-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Underworld brokers paying steep credits for customs codes and blackmail.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Jedi Shadow Watch',
        tagline: 'Covert Force-aligned sentinels dismantling dark-side artifacts and cults.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'clone_wars') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'Republic Clone Intelligence & Fulcrum',
        tagline: 'Encrypted GAR & resistance cells feeding Separatist fleet movements.',
        defaultCodename: 'Fulcrum-Prime',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'Chancellor’s Red-Guard Sleeper Cell',
        tagline: 'Deep-cover Coruscant security asset filing classified Order directives.',
        defaultCodename: 'Black-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Separatist Shadow Directorate',
        tagline: 'Corporate-funded CIS espionage network sabotaging Republic shipyards.',
        defaultCodename: 'Ghost-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Underworld brokers paying steep credits for warfront supply codes.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Jedi Temple Shadow Watch',
        tagline: 'Covert Jedi sentinels investigating dark-side acolytes behind the war.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'rise_of_the_first_order' || era === 'new_jedi_order') {
    return [
      {
        id: 'rebel_fulcrum',
        name: 'New Republic Intelligence & Resistance Net',
        tagline: 'Encrypted reconnaissance cells tracking Imperial Remnant & First Order buildups.',
        defaultCodename: 'Fulcrum-Alpha',
      },
      {
        id: 'isb_sleeper_cell',
        name: 'First Order / Remnant Security Sleeper',
        tagline: 'Deep-cover shadow council asset filing blind-drop sector dossiers.',
        defaultCodename: 'Eclipse-Cipher',
      },
      {
        id: 'cis_shadow_intel',
        name: 'Crimson & Red Key Shadow Directorate',
        tagline: 'Syndicate-funded espionage ring siphoning New Republic demilitarization depots.',
        defaultCodename: 'Ghost-Relay',
      },
      {
        id: 'hutt_informant_ring',
        name: 'Hutt Kajidic Informant Ring',
        tagline: 'Underworld brokers paying steep credits for customs codes and blackmail.',
        defaultCodename: 'Nal-Whisper',
      },
      {
        id: 'jedi_shadow_watch',
        name: 'Praxeum Jedi Shadow Watch',
        tagline: 'Covert New Jedi Order sentinels guarding against Sith and extra-galactic threats.',
        defaultCodename: 'Ashla-Veil',
      },
    ];
  }
  return SECRET_HANDLER_CATALOG;
}

export function establishSecretIdentity(
  state: CharacterState,
  handlerId: SecretHandlerId,
  customCodename?: string
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < 18) {
    return { state, success: false, message: 'Double-agent operations require Age 18+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot establish a covert identity while imprisoned.' };
  }
  const eraHandlers = getEraAccurateSecretHandlers(state.eraId);
  const def = eraHandlers.find((h) => h.id === handlerId) ?? SECRET_HANDLER_CATALOG.find((h) => h.id === handlerId);
  if (!def) {
    return { state, success: false, message: 'Unknown covert handler network.' };
  }
  const codename = (customCodename ?? '').trim() || def.defaultCodename;
  const nextEspionage: EspionageIdentityState = {
    active: true,
    codename,
    handlerId: def.id,
    handlerName: def.name,
    coverIntegrity: 85,
    opsCompleted: 0,
    creditsSiphoned: 0,
    compromised: false,
  };
  const nextState: CharacterState = {
    ...state,
    espionage: nextEspionage,
    chronicle: [
      makeChronicle(
        state,
        'esp_start',
        'milestone',
        `Double Life Activated: "${codename}"`,
        `Established an encrypted dead-drop with ${def.name} under codename "${codename}" (Cover Integrity 85%).`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `Covert identity "${codename}" active with ${def.name}.`,
  };
}

export function executeEspionageOp(
  state: CharacterState,
  opId: EspionageOpId,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot run covert ops while incarcerated.' };
  if (state.age < 18) return { state, success: false, message: 'Covert espionage operations require Age 18+.' };
  const apPrecheck = spendActionPoint(state, `espionage:${opId}`);
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  const esp = state.espionage;
  if (!esp || !esp.active) {
    return { state, success: false, message: 'Establish a Secret Identity first.' };
  }
  if (esp.lastOpYear === state.currentYear && opId !== 'reinforce_cover') {
    return { state, success: false, message: 'Already ran a covert mission this year (you may still Reinforce Cover).' };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect;
  const effCharisma = state.stats.charisma + bonuses.all + bonuses.charisma;
  const shadowRelayLv = state.stronghold?.wingLevels?.shadow_relay ?? 0;

  if (opId === 'reinforce_cover') {
    const cost = 1800;
    if (state.credits < cost) {
      return { state, success: false, message: `Cover scrub requires ${cost.toLocaleString()} credits.` };
    }
    const gain = 26 + Math.floor(effIntellect * 0.12) + shadowRelayLv * 3;
    const nextCover = clamp(esp.coverIntegrity + gain, 0, 100);
    const nextState: CharacterState = {
      ...apPrecheck.state,
      credits: state.credits - cost,
      espionage: {
        ...esp,
        coverIntegrity: nextCover,
      },
      chronicle: [
        makeChronicle(
          state,
          'esp_cover',
          'life',
          `Cover Reinforced (${esp.codename})`,
          `Scrubbed holo-logs and rotated encrypted transponders. Cover Integrity rose to ${nextCover}%.`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return { state: nextState, success: true, message: `Cover Integrity restored to ${nextCover}%.` };
  }

  const opCfg: Record<
    Exclude<EspionageOpId, 'reinforce_cover'>,
    { label: string; coverCost: number; payout: number; intellectBonus: number }
  > = {
    leak_classified_intel: {
      label: 'Leak Sector Fleet Schedules',
      coverCost: 16,
      payout: 7200,
      intellectBonus: 2,
    },
    sabotage_supply_line: {
      label: 'Sabotage Military Supply Depot',
      coverCost: 24,
      payout: 12800,
      intellectBonus: 2,
    },
    siphon_black_budget: {
      label: 'Siphon Off-Ledger Black Budget',
      coverCost: 28,
      payout: 18500,
      intellectBonus: 1,
    },
  };

  const op = opCfg[opId];
  const mitigation = Math.floor(effIntellect * 0.08 + effCharisma * 0.06) + shadowRelayLv * 2;
  const actualCoverDrop = Math.max(6, op.coverCost - mitigation + Math.floor(rng() * 6));
  const nextCover = clamp(esp.coverIntegrity - actualCoverDrop, 0, 100);

  if (nextCover <= 0) {
    // Cover blown!
    const nextState: CharacterState = {
      ...apPrecheck.state,
      galactic_heat: clamp(state.galactic_heat + 35, 0, 100),
      criminalRecord: state.criminalRecord + 1,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - 28, -100, 100),
      },
      stats: {
        ...apPrecheck.state.stats,
        morale: clamp(apPrecheck.state.stats.morale - 14, 0, 100),
      },
      espionage: {
        ...esp,
        active: false,
        coverIntegrity: 0,
        compromised: true,
        lastOpYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(
          state,
          'esp_blown',
          'warning',
          `COVER BLOWN — "${esp.codename}" Exposed!`,
          `Counter-intelligence traced ${op.label} straight to your datapad! You burned your identity and fled scrutiny (+35 Galactic Heat, -28 Faction Rep).`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return {
      state: nextState,
      success: false,
      message: `Cover blown! "${esp.codename}" was exposed (+35 Heat).`,
    };
  }

  const nextCredits = state.credits + op.payout;
  const scaled = applyScaledStatMods(apPrecheck.state, {
    intellect: op.intellectBonus,
    morale: 4,
  });
  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    espionage: {
      ...esp,
      coverIntegrity: nextCover,
      opsCompleted: esp.opsCompleted + 1,
      creditsSiphoned: esp.creditsSiphoned + op.payout,
      lastOpYear: state.currentYear,
    },
    chronicle: [
      makeChronicle(
        state,
        'esp_op',
        'milestone',
        `Covert Op Complete: ${op.label}`,
        `As "${esp.codename}" for ${esp.handlerName}, you executed ${op.label} (+${op.payout.toLocaleString()} cr; Cover Integrity now ${nextCover}%).`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: `${op.label} succeeded (+${op.payout.toLocaleString()} cr · Cover ${nextCover}%).`,
  };
}

export function retireSecretIdentity(state: CharacterState): SystemActionResult {
  const esp = state.espionage;
  if (!esp || !esp.active) {
    return { state, success: false, message: 'No active covert identity.' };
  }
  const nextState: CharacterState = {
    ...state,
    espionage: {
      ...esp,
      active: false,
    },
    chronicle: [
      makeChronicle(
        state,
        'esp_retire',
        'life',
        `Burned Covert Alias "${esp.codename}"`,
        `Quietly shut down your ${esp.handlerName} dead-drop before counter-intelligence closed in.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return { state: nextState, success: true, message: `Retired covert alias "${esp.codename}".` };
}

// ============================================================================
// #6 GALACTIC HOLODRAMA CELEBRITY, SPORTS & HIGH-SOCIETY FAME
// ============================================================================

export interface CelebritySponsorshipDef {
  id: CelebritySponsorshipId;
  brandName: string;
  minFame: number;
  annualPayout: number;
  flavor: string;
}

export const CELEBRITY_SPONSORSHIPS_CATALOG: CelebritySponsorshipDef[] = [
  {
    id: 'corellian_engineering',
    brandName: 'Corellian Engineering Corp',
    minFame: 20,
    annualPayout: 4800,
    flavor: 'Holo-billboard ambassador for Corellian starships and swoop engines.',
  },
  {
    id: 'sorosuub_luxury',
    brandName: 'SoroSuub Luxury Holo-Line',
    minFame: 45,
    annualPayout: 11500,
    flavor: 'Core-World lifestyle endorsements across Naboo, Alderaan, and Coruscant.',
  },
  {
    id: 'coruscant_opera_patron',
    brandName: 'Galaxies Opera House Patronage',
    minFame: 68,
    annualPayout: 21000,
    flavor: 'VIP private-box sponsorship alongside Senators and Corporate Moguls.',
  },
  {
    id: 'holonet_prime_brand',
    brandName: 'Galactic HoloNet Prime Headliner',
    minFame: 85,
    annualPayout: 36000,
    flavor: 'Sector-wide prime-time syndication deal beamed to trillions of households.',
  },
];

export function ensureCelebrityState(state: CharacterState): CelebrityFameState {
  if (state.celebrity) return state.celebrity;
  return {
    fame: 0,
    holoNetFollowers: 0,
    specialty: 'Unannounced Talent',
    activeSponsorshipId: null,
    productionsCompleted: 0,
    sportsVictories: 0,
    galasHosted: 0,
  };
}

export function performCelebrityVenture(
  state: CharacterState,
  ventureId: CelebrityVentureId,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.CELEBRITY_STARDOM) {
    return { state, success: false, message: 'Public HoloNet stardom & pro leagues require Age 16+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot attend public productions while imprisoned.' };
  }
  const apPrecheck = spendActionPoint(state, `celebrity:${ventureId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const celeb = ensureCelebrityState(state);
  if (celeb.lastVentureYear === state.currentYear) {
    return { state, success: false, message: 'Already headlined a public venture this year.' };
  }

  const ventureCfg: Record<
    CelebrityVentureId,
    {
      label: string;
      specialty: string;
      cost: number;
      stat: 'charisma' | 'combat';
      basePayout: number;
      fameGain: number;
      followerGain: number;
      healthCost: number;
    }
  > = {
    holodrama_role: {
      label: 'Star in Core-World Holodrama',
      specialty: 'Holodrama Star',
      cost: 800,
      stat: 'charisma',
      basePayout: 5400,
      fameGain: 12,
      followerGain: 65000,
      healthCost: 0,
    },
    huttball_match: {
      label: 'Compete in Nar Shaddaa Huttball',
      specialty: 'Huttball Pro',
      cost: 500,
      stat: 'combat',
      basePayout: 7200,
      fameGain: 14,
      followerGain: 80000,
      healthCost: 6,
    },
    shockboxing_bout: {
      label: 'Fight in Galactic Shockboxing Ring',
      specialty: 'Shockboxing Champion',
      cost: 500,
      stat: 'combat',
      basePayout: 9500,
      fameGain: 15,
      followerGain: 72000,
      healthCost: 9,
    },
    coruscant_gala: {
      label: 'Host Coruscant Opera Charity Gala',
      specialty: 'High-Society Icon',
      cost: 4500,
      stat: 'charisma',
      basePayout: 2000,
      fameGain: 18,
      followerGain: 110000,
      healthCost: 0,
    },
  };

  const cfg = ventureCfg[ventureId];
  if (state.credits < cfg.cost) {
    return { state, success: false, message: `Requires ${cfg.cost.toLocaleString()} credits upfront.` };
  }

  const statVal = cfg.stat === 'charisma' ? state.stats.charisma : state.stats.combat;
  const hitSuccess = statVal + celeb.fame * 0.25 + rng() * 35 >= 62;
  const payout = hitSuccess
    ? Math.round(cfg.basePayout * (1 + celeb.fame / 120))
    : Math.round(cfg.basePayout * 0.35);
  const fameDelta = hitSuccess ? cfg.fameGain : Math.max(3, Math.round(cfg.fameGain * 0.35));
  const followersDelta = hitSuccess ? cfg.followerGain + celeb.fame * 2500 : Math.round(cfg.followerGain * 0.3);

  const nextCredits = Math.max(0, state.credits - cfg.cost + payout);
  const nextFame = clamp(celeb.fame + fameDelta, 0, 100);
  const nextFollowers = celeb.holoNetFollowers + followersDelta;

  const title = hitSuccess ? `HoloNet Sensation: ${cfg.label}` : `Mixed Reviews: ${cfg.label}`;
  const body = hitSuccess
    ? `Your performance captivated the Core Worlds! Earned ${payout.toLocaleString()} cr, +${fameDelta} Fame (${nextFame}/100), and +${followersDelta.toLocaleString()} HoloNet followers.`
    : `Critics were divided on ${cfg.label}, though your name still trended across HoloNet feeds (+${fameDelta} Fame, +${payout.toLocaleString()} cr).`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    health: -cfg.healthCost,
    morale: hitSuccess ? 8 : 1,
    charisma: cfg.stat === 'charisma' ? 2 : 1,
    combat: cfg.stat === 'combat' ? 2 : 0,
  });

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...scaled.stats,
      health: Math.max(1, scaled.stats.health),
    },
    statProgress: scaled.statProgress,
    celebrity: {
      ...celeb,
      fame: nextFame,
      holoNetFollowers: nextFollowers,
      specialty: cfg.specialty,
      productionsCompleted: celeb.productionsCompleted + (ventureId === 'holodrama_role' ? 1 : 0),
      sportsVictories:
        celeb.sportsVictories +
        ((ventureId === 'huttball_match' || ventureId === 'shockboxing_bout') && hitSuccess ? 1 : 0),
      galasHosted: celeb.galasHosted + (ventureId === 'coruscant_gala' ? 1 : 0),
      lastVentureYear: state.currentYear,
    },
    chronicle: [
      makeChronicle(state, 'celeb_op', hitSuccess ? 'milestone' : 'life', title, body),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: title };
}

export function signCelebritySponsorship(
  state: CharacterState,
  sponsorshipId: CelebritySponsorshipId
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot sign endorsement contracts while imprisoned.' };
  if (state.age < AGE_GATES.CELEBRITY_STARDOM) {
    return { state, success: false, message: 'HoloNet endorsement contracts require Age 16+.' };
  }
  const celeb = ensureCelebrityState(state);
  const def = CELEBRITY_SPONSORSHIPS_CATALOG.find((s) => s.id === sponsorshipId);
  if (!def) return { state, success: false, message: 'Unknown sponsorship.' };
  if (celeb.fame < def.minFame) {
    return { state, success: false, message: `Requires ${def.minFame}+ Fame (current: ${celeb.fame}).` };
  }
  const nextState: CharacterState = {
    ...state,
    celebrity: {
      ...celeb,
      activeSponsorshipId: def.id,
    },
    chronicle: [
      makeChronicle(
        state,
        'celeb_spon',
        'milestone',
        `Signed Endorsement: ${def.brandName}`,
        `Signed an annual HoloNet sponsorship with ${def.brandName} paying +${def.annualPayout.toLocaleString()} credits every year.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `Signed with ${def.brandName} (+${def.annualPayout.toLocaleString()} cr/yr).`,
  };
}

// ============================================================================
// #7 UNKNOWN REGIONS CARTOGRAPHY & ANCIENT ARTIFACT ARCHAEOLOGY
// ============================================================================

export interface UnknownSectorDef {
  id: UnknownSectorId;
  name: string;
  cost: number;
  difficulty: number;
  royaltyBonus: number;
  flavor: string;
}

export const UNKNOWN_REGIONS_SECTORS_CATALOG: UnknownSectorDef[] = [
  {
    id: 'wild_space_spurs',
    name: 'Wild Space Core-Spurs',
    cost: 2800,
    difficulty: 52,
    royaltyBonus: 1800,
    flavor: 'Unmapped hyperlane tendrils beyond the Outer Rim with abandoned Old Republic beacons.',
  },
  {
    id: 'zeffo_tombs',
    name: 'Zeffo Sage Tomb Worlds',
    cost: 5500,
    difficulty: 68,
    royaltyBonus: 2600,
    flavor: 'Wind-carved vaults of an ancient Force-wielding civilization predating the Republic.',
  },
  {
    id: 'csilla_fringe',
    name: 'Csilla Chaos Fringe',
    cost: 8200,
    difficulty: 78,
    royaltyBonus: 3800,
    flavor: 'Shifting hyperspace corridors navigated by Chiss Ozyly-esehembo sky-walkers.',
  },
  {
    id: 'lehon_rakatan',
    name: 'Lehon Rakatan Archipelago',
    cost: 11500,
    difficulty: 86,
    royaltyBonus: 5200,
    flavor: 'Sunken temples of the Infinite Empire guarded by ancient droid sentinels.',
  },
  {
    id: 'exegol_outer_veil',
    name: 'Red Nebula Outer Veil',
    cost: 16000,
    difficulty: 96,
    royaltyBonus: 7200,
    flavor: 'Gravity-well labyrinth hiding pre-Republic wayfinders and celestial star-charts.',
  },
];

export interface AncientRelicDef {
  id: string;
  name: string;
  originCulture: string;
  statKey: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
  statBonus: number;
  museumValue: number;
}

export const ANCIENT_RELICS_CATALOG: AncientRelicDef[] = [
  {
    id: 'rakatan_mind_prism',
    name: 'Rakatan Mind-Prism',
    originCulture: 'Infinite Empire (Rakata)',
    statKey: 'intellect',
    statBonus: 4,
    museumValue: 18000,
  },
  {
    id: 'zeffo_astrium_sphere',
    name: 'Zeffo Astrium Sphere',
    originCulture: 'Zeffo Sages',
    statKey: 'forceLevel',
    statBonus: 5,
    museumValue: 24000,
  },
  {
    id: 'celestial_star_chart',
    name: 'Celestial Core-Spur Star-Chart',
    originCulture: 'The Architects (Celestials)',
    statKey: 'intellect',
    statBonus: 5,
    museumValue: 28000,
  },
  {
    id: 'kwa_infinity_wayfinder',
    name: 'Kwa Infinity Wayfinder',
    originCulture: 'Ancient Kwa',
    statKey: 'combat',
    statBonus: 4,
    museumValue: 22000,
  },
  {
    id: 'tython_jedaii_sundial',
    name: 'Tythonian Je’daii Balance Sundial',
    originCulture: 'Early Je’daii Order',
    statKey: 'charisma',
    statBonus: 4,
    museumValue: 19500,
  },
  {
    id: 'chiss_skywalker_astrolabe',
    name: 'Chiss Ascendancy Astrolabe',
    originCulture: 'Chiss Expansionary Defense',
    statKey: 'intellect',
    statBonus: 4,
    museumValue: 21000,
  },
];

export function ensureArchaeologyState(state: CharacterState): ArchaeologyState {
  if (state.archaeology) return state.archaeology;
  return {
    chartedHyperlanes: 0,
    expeditionsCompleted: 0,
    ownedRelics: [],
    relicsDonated: 0,
  };
}

export function launchUnknownRegionsExpedition(
  state: CharacterState,
  sectorId: UnknownSectorId,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.ARCHAEOLOGY_EXPEDITION) {
    return { state, success: false, message: 'Deep-space Unknown Regions expeditions require Age 16+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot launch expeditions while imprisoned.' };
  }
  const apPrecheck = spendActionPoint(state, `archaeology:${sectorId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  if (state.world?.survey) return {state, success:false, message:'Return from the active survey first.'};
  const arch = ensureArchaeologyState(state);
  if (arch.lastExpeditionYear === state.currentYear) {
    return { state, success: false, message: 'Already completed an Unknown Regions survey this year.' };
  }
  const sector = UNKNOWN_REGIONS_SECTORS_CATALOG.find((s) => s.id === sectorId);
  if (!sector) return { state, success: false, message: 'Unknown sector coordinates.' };
  if (state.credits < sector.cost) {
    return { state, success: false, message: `Expedition fuel & probes require ${sector.cost.toLocaleString()} cr.` };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect + crew.allChecks + crew.intellectChecks;
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );

  const navScore =
    effIntellect * 0.65 +
    effCombat * 0.25 +
    (state.forceSensitive ? effForce * 0.3 : 0) +
    ((state.ownedStarshipIds?.length ?? 0) > 0 ? 12 : 0) +
    (hasCoaxiumCoils ? 12 : 0) +
    (state.fleetCommand ? 10 : 0);

  const succeeded = navScore + rng() * 40 >= sector.difficulty;

  if (!succeeded) {
    const anomalyDamage = hasDeflectorPlating ? -4 : -8;
    const failScaled = applyScaledStatMods(apPrecheck.state, { health: anomalyDamage, intellect: 1 });
    const nextState: CharacterState = {
      ...apPrecheck.state,
      credits: state.credits - sector.cost,
      stats: {
        ...failScaled.stats,
        health: Math.max(1, failScaled.stats.health),
      },
      statProgress: failScaled.statProgress,
      archaeology: {
        ...arch,
        lastExpeditionYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(
          state,
          'arch_fail',
          'warning',
          `Hyperspace Anomaly in ${sector.name}`,
          `Shifting gravity shadows forced an emergency reversion in ${sector.name} (${anomalyDamage} Health, +1 Intellect from nav-logs).`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return {
      state: nextState,
      success: false,
      message: `Gravity shadow forced retreat from ${sector.name} (${anomalyDamage} Health).`,
    };
  }

  // Chart a hyperlane + chance to excavate an unowned physical relic!
  const ownedDefIds = new Set(arch.ownedRelics.map((r) => r.relicDefId));
  const unownedRelics = ANCIENT_RELICS_CATALOG.filter((r) => !ownedDefIds.has(r.id));
  const foundRelicDef =
    unownedRelics.length > 0 && rng() < 0.68
      ? unownedRelics[Math.floor(rng() * unownedRelics.length)]
      : null;

  const nextOwnedRelics: ExcavatedRelicRecord[] = [...arch.ownedRelics];
  const statMods: Record<string, number> = {
    intellect: 2,
    morale: 6,
  };

  if (foundRelicDef) {
    const record: ExcavatedRelicRecord = {
      id: `relic_${foundRelicDef.id}_${state.currentYear}_${Math.floor(rng() * 999)}`,
      relicDefId: foundRelicDef.id,
      name: foundRelicDef.name,
      originCulture: foundRelicDef.originCulture,
      passiveBonusLabel: `+${foundRelicDef.statBonus} ${
        foundRelicDef.statKey === 'forceLevel'
          ? 'Force'
          : foundRelicDef.statKey[0].toUpperCase() + foundRelicDef.statKey.slice(1)
      }`,
      statKey: foundRelicDef.statKey,
      statBonus: foundRelicDef.statBonus,
      museumValue: foundRelicDef.museumValue,
      discoveredYear: state.currentYear,
      discoveredGeneration: state.generation ?? 1,
    };
    nextOwnedRelics.push(record);
    if (foundRelicDef.statKey === 'forceLevel' && state.forceSensitive) {
      statMods.forceLevel = (statMods.forceLevel ?? 0) + foundRelicDef.statBonus;
    } else if (foundRelicDef.statKey !== 'forceLevel') {
      statMods[foundRelicDef.statKey] = (statMods[foundRelicDef.statKey] ?? 0) + foundRelicDef.statBonus;
    }
  }

  const scaled = applyScaledStatMods(apPrecheck.state, statMods);
  const instantChartGrant = scaleRewardByMultiplier(Math.round(sector.royaltyBonus * 1.6), apPrecheck.multiplier);
  const nextCredits = state.credits - sector.cost + instantChartGrant;
  const title = foundRelicDef
    ? `Relic Unearthed: ${foundRelicDef.name}!`
    : `Hyperlane Charted: ${sector.name}`;
  const body = foundRelicDef
    ? `Mapped a safe hyperlane through ${sector.name} (+${instantChartGrant.toLocaleString()} cr cartography grant) and excavated the physical ${foundRelicDef.name} (${foundRelicDef.originCulture})!`
    : `Successfully charted a stable hyperlane beacon in ${sector.name} (+${instantChartGrant.toLocaleString()} cr grant + permanent annual nav royalties).`;

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    forceLevel: scaled.forceLevel,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    archaeology: {
      ...arch,
      chartedHyperlanes: arch.chartedHyperlanes + 1,
      expeditionsCompleted: arch.expeditionsCompleted + 1,
      ownedRelics: nextOwnedRelics,
      lastExpeditionYear: state.currentYear,
    },
    chronicle: [
      makeChronicle(state, 'arch_ok', 'milestone', title, body),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: title };
}

export function disposeExcavatedRelic(
  state: CharacterState,
  relicId: string,
  mode: 'museum_donate' | 'private_sale'
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot access relic vaults while imprisoned.' };
  if (state.age < AGE_GATES.ARCHAEOLOGY_EXPEDITION) {
    return {
      state,
      success: false,
      message: 'Relic curation and auctions require Age 16+. Inherited relics remain in family vault trust until Age 16.',
    };
  }
  const arch = ensureArchaeologyState(state);
  const relic = arch.ownedRelics.find((r) => r.id === relicId);
  if (!relic) return { state, success: false, message: 'Relic not found in your vault.' };

  const remaining = arch.ownedRelics.filter((r) => r.id !== relicId);
  if (mode === 'museum_donate') {
    const celeb = ensureCelebrityState(state);
    const scaled = applyScaledStatMods(state, { morale: 10, charisma: 2 });
    const nextState: CharacterState = {
      ...state,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 14, -100, 100),
      },
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      celebrity: {
        ...celeb,
        fame: clamp(celeb.fame + 8, 0, 100),
        holoNetFollowers: celeb.holoNetFollowers + 35000,
      },
      archaeology: {
        ...arch,
        ownedRelics: remaining,
        relicsDonated: arch.relicsDonated + 1,
      },
      chronicle: [
        makeChronicle(
          state,
          'relic_don',
          'milestone',
          `Donated ${relic.name} to the Galactic Museum`,
          `Your donation of the ${relic.name} (${relic.originCulture}) drew acclaim across the Core Worlds (+14 Faction Rep, +8 Fame).`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return {
      state: nextState,
      success: true,
      message: `Donated ${relic.name} to the Galactic Museum (+14 Rep, +8 Fame).`,
    };
  }

  const nextCredits = state.credits + relic.museumValue;
  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    archaeology: {
      ...arch,
      ownedRelics: remaining,
    },
    chronicle: [
      makeChronicle(
        state,
        'relic_sell',
        'life',
        `Auctioned ${relic.name}`,
        `Sold the ${relic.name} to a Core-World collector for ${relic.museumValue.toLocaleString()} credits.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return {
    state: nextState,
    success: true,
    message: `Sold ${relic.name} for ${relic.museumValue.toLocaleString()} credits.`,
  };
}

// ============================================================================
// ANNUAL ECONOMY, YEARLY TICK & PHYSICAL-ONLY DYNASTY INHERITANCE
// ============================================================================

export function getAnnualSystems2To7Economy(state: CharacterState): {
  sponsorshipIncome: number;
  hyperlaneRoyalties: number;
  fleetUpkeep: number;
  fleetPatrolIncome: number;
} {
  if (state.prison) {
    return { sponsorshipIncome: 0, hyperlaneRoyalties: 0, fleetUpkeep: 0, fleetPatrolIncome: 0 };
  }
  const sponId = state.celebrity?.activeSponsorshipId ?? null;
  const sponDef =
    sponId && state.age >= AGE_GATES.CELEBRITY_STARDOM
      ? CELEBRITY_SPONSORSHIPS_CATALOG.find((s) => s.id === sponId)
      : undefined;
  const sponsorshipIncome = sponDef ? sponDef.annualPayout : 0;
  const hyperlaneRoyalties =
    state.age >= AGE_GATES.ARCHAEOLOGY_EXPEDITION
      ? (state.archaeology?.chartedHyperlanes ?? 0) * 1800
      : 0;
  // Inherited flagships/escorts are held in orbital family trust with 0 upkeep until Age 18+
  const fleetAgg = computeFleetAggregateModifiers(state);
  const isMothballed = Boolean(
    state.fleetCommand && state.chronicleSystems?.fleetLogistics?.mothballed
  );
  const fleetUpkeep =
    state.fleetCommand && state.age >= AGE_GATES.FLEET_COMMAND
      ? isMothballed
        ? Math.round(fleetAgg.netAnnualFleetUpkeep * 0.15)
        : fleetAgg.netAnnualFleetUpkeep
      : 0;
  const fleetPatrolIncome =
    state.fleetCommand && state.age >= AGE_GATES.FLEET_COMMAND && !isMothballed
      ? fleetAgg.annualPatrolIncome
      : 0;
  return { sponsorshipIncome, hyperlaneRoyalties, fleetUpkeep, fleetPatrolIncome };
}

export function tickSystems2To7Year(
  state: CharacterState,
  _catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  if (!state.alive) return state;

  const hangarLv = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  let nextFleet = state.fleetCommand;
  let nextFactionRep = state.factionRep;
  let patrolHeatDelta = 0;
  const isMothballed = Boolean(
    nextFleet && state.chronicleSystems?.fleetLogistics?.mothballed
  );
  if (nextFleet && !state.prison && state.age >= AGE_GATES.FLEET_COMMAND) {
    if (isMothballed) {
      // Fleet is parked in Orbital Drydock: no patrol rep/heat or readiness wear, only refresh officer candidates
      nextFleet = {
        ...nextFleet,
        officerRecruitPool: generateOfficerRecruitPool(state.currentYear, rng),
      };
    } else {
      const patrolId = nextFleet.patrol?.directiveId ?? 'standby_reserve';
      const patrolDef = getFleetPatrolDirectives().find((p) => p.id === patrolId);
      const readinessDelta = 22 + hangarLv * 4 + (patrolDef?.annualReadinessDelta ?? 0);
      const escortRecovery = 18 + hangarLv * 4;
      if (patrolDef && patrolDef.annualRepDelta !== 0 && state.factionId !== 'independent_civilian') {
        nextFactionRep = {
          ...nextFactionRep,
          [state.factionId]: clamp(
            (nextFactionRep[state.factionId] ?? 0) + patrolDef.annualRepDelta,
            -100,
            100
          ),
        };
      }
      if (patrolDef && patrolDef.annualHeatDelta !== 0) {
        patrolHeatDelta = patrolDef.annualHeatDelta;
      }
      nextFleet = {
        ...nextFleet,
        readiness: clamp(nextFleet.readiness + readinessDelta, 15, 100),
        escortShips: (nextFleet.escortShips ?? []).map((e) => ({
          ...e,
          integrity: clamp(e.integrity + escortRecovery, 15, 100),
        })),
        officerRecruitPool: generateOfficerRecruitPool(state.currentYear, rng),
      };
    }
  }

  let nextBounty = state.bountyGuild;
  if (
    nextBounty &&
    state.age >= AGE_GATES.BOUNTY_GUILD &&
    nextBounty.lastBoardRefreshYear !== state.currentYear
  ) {
    nextBounty = {
      ...nextBounty,
      availableBoard: generateBountyBoard(state.currentYear, rng, state.eraId),
      lastBoardRefreshYear: state.currentYear,
    };
  }

  let nextEspionage = state.espionage;
  let nextHeat = state.galactic_heat;
  let nextChronicle = state.chronicle;
  if (nextEspionage && nextEspionage.active && !state.prison && state.age >= 18) {
    const shadowLv = state.stronghold?.wingLevels?.shadow_relay ?? 0;
    const annualDecay = Math.max(2, 6 - shadowLv);
    const decayed = clamp(nextEspionage.coverIntegrity - annualDecay, 0, 100);
    if (decayed <= 0) {
      nextEspionage = {
        ...nextEspionage,
        active: false,
        coverIntegrity: 0,
        compromised: true,
      };
      nextHeat = clamp(nextHeat + 25, 0, 100);
      nextChronicle = [
        makeChronicle(
          state,
          'esp_decay_blown',
          'warning',
          `Cover Compromised: "${nextEspionage.codename}"`,
          `Neglected security protocols let auditors uncover your covert identity! You burned your dead-drop before arrest (+25 Galactic Heat).`
        ),
        ...nextChronicle,
      ].slice(0, 120);
    } else {
      nextEspionage = {
        ...nextEspionage,
        coverIntegrity: decayed,
      };
    }
  }

  let nextCelebrity = state.celebrity;
  if (
    nextCelebrity &&
    state.age >= AGE_GATES.CELEBRITY_STARDOM &&
    nextCelebrity.fame > 15 &&
    (nextCelebrity.lastVentureYear === undefined ||
      Math.abs(state.currentYear - nextCelebrity.lastVentureYear) > 1)
  ) {
    nextCelebrity = {
      ...nextCelebrity,
      fame: clamp(nextCelebrity.fame - 2, 0, 100),
    };
  }

  return {
    ...state,
    galactic_heat: clamp(nextHeat + patrolHeatDelta, 0, 100),
    factionRep: nextFactionRep,
    fleetCommand: nextFleet,
    bountyGuild: nextBounty,
    espionage: nextEspionage,
    celebrity: nextCelebrity,
    chronicle: nextChronicle,
  };
}

/**
 * STRICT PHYSICAL-ONLY DYNASTY INHERITANCE (per user preference):
 * - Transfers ONLY physical vehicles, commissioned flagship + physical escort hulls & installed hardware, and physical excavated relics.
 * - Resets non-physical status: racing trophies/wins, wingmen/missions, living officers, patrol orders, battle logs, Bounty Guild rank/contracts,
 *   Espionage covert identity, Celebrity Fame/sponsorships, and charted hyperlane royalties.
 */
export function buildInheritedSystems2To7ForChild(parentState: CharacterState): {
  racingState?: RacingCareerState;
  fleetCommand?: FleetCommandState;
  archaeology?: ArchaeologyState;
  bountyGuild?: undefined;
  espionage?: undefined;
  celebrity?: undefined;
} {
  const inheritedRacing: RacingCareerState | undefined = parentState.racingState?.ownedRacer
    ? {
        ownedRacer: {
          ...parentState.racingState.ownedRacer,
          inheritedFromGeneration:
            parentState.racingState.ownedRacer.inheritedFromGeneration ?? parentState.generation,
        },
        racesEntered: 0,
        wins: 0,
        podiums: 0,
        championshipTrophies: [],
      }
    : undefined;

  const inheritedFleet: FleetCommandState | undefined = parentState.fleetCommand
    ? {
        ...parentState.fleetCommand,
        wingmenCount: 1,
        readiness: 100,
        missionsCompleted: 0,
        lastMissionYear: undefined,
        lastMajorBattleYear: undefined,
        escortShips: (parentState.fleetCommand.escortShips ?? []).map((e) => ({
          ...e,
          integrity: 100,
        })),
        officers: [],
        officerRecruitPool: undefined,
        lastOfficerRefreshYear: undefined,
        patrol: {
          directiveId: 'standby_reserve',
          sectorName: parentState.homeworld || 'Local Sector',
        },
        activeBattle: null,
        battleStats: { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 },
        inheritedFromGeneration:
          parentState.fleetCommand.inheritedFromGeneration ?? parentState.generation,
      }
    : undefined;

  const inheritedRelics = parentState.archaeology?.ownedRelics ?? [];
  const inheritedArch: ArchaeologyState | undefined =
    inheritedRelics.length > 0
      ? {
          chartedHyperlanes: 0,
          expeditionsCompleted: 0,
          ownedRelics: inheritedRelics.map((r) => ({ ...r })),
          relicsDonated: 0,
        }
      : undefined;

  return {
    racingState: inheritedRacing,
    fleetCommand: inheritedFleet,
    archaeology: inheritedArch,
    bountyGuild: undefined,
    espionage: undefined,
    celebrity: undefined,
  };
}
