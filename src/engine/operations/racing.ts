import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { HZ, position, tracks, tune } from '../redline';
import type { Run } from '../redline';
import { flightBlocked } from '../afterlight';
import { spendActionPoint } from '../actionPoints';
import { recordLeague } from '../livingWorld';
import type { CharacterState, RacerUpgradePart, RacerVehicleClass, RacingCareerState } from '../types';
import { checkRacingCircuitAccess } from '../ageAndRoleGates';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle } from './results';
import type { SystemActionResult } from './results';
import { ensureCelebrityState } from './celebrity';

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
    chronicle: prependChronicle(makeChronicle(
        state,
        'race_buy',
        'milestone',
        `Acquired ${name}`,
        `Commissioned a ${def.name} (${def.vehicleClass === 'podracer' ? 'Podracer' : 'Swoop Bike'}) for ${def.cost.toLocaleString()} credits.`
      ), state.chronicle),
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
    chronicle: prependChronicle(makeChronicle(
        state,
        'race_upg',
        'life',
        `Racer Upgraded: ${partLabel} Mk ${curLevel + 1}`,
        `Installed ${partLabel} Mk ${curLevel + 1} on ${racing.ownedRacer.name} for ${cost.toLocaleString()} credits.`
      ), state.chronicle),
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
  rng: RngFn = Math.random,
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
    chronicle: prependChronicle(makeChronicle(
        state,
        'race_run',
        wonFirst ? 'milestone' : engineBlowout ? 'warning' : 'life',
        headline,
        seconds == null ? body : body + ' · Redline ' + seconds.toFixed(2) + ' s',
      ), state.chronicle),
  };

  const result = recordLeague(nextState, wonFirst, podium);
  return {
    state: { ...result, peakCredits: Math.max(result.peakCredits, result.credits) },
    success: true,
    message: headline,
  };
}
