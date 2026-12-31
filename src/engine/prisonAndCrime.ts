import {childHazardAt,queueGuardianRescue} from './childMortality';
import { settleBusinessCareerExit } from './businessExit';
import { prependChronicle } from './chronicle/entries';
import { checkCreditLaunderingAccess } from './ageAndRoleGates';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { crystallizeAncestralEchoOnDeath } from './ancestralEchoes';
import {
  checkCrimeEligibility,
  evaluateStatCheck,
  getForcePowerPassiveBonusTotal,
  getJobById,
  getMilestonePassiveBonusTotal,
} from './catalogIndex';
import { clamp, closeCurrentCareerEntry, formatGalacticYear, makeLogId, type RngFn } from './enginePrimitives';
import { invokeSeal } from './galaxyPulse';
import { evaluateLifeRibbons } from './legacyAndCharity';
import { applyScaledStatMods } from './statGrowth';
import type { CharacterState, ChronicleEntry, GameCatalog, PrisonState } from './types';

/**
 * Sentences a character to the current era's lore-accurate galactic detention facility.
 */
export function incarcerateCharacter(
  state: CharacterState,
  years: number,
  reason: string,
  catalog: GameCatalog
): CharacterState {
  const facility = catalog.prisonsByEra[state.eraId] ?? {
    facilityName: 'Sector Maximum Security Detention',
    rulingFactionId: state.factionId,
    securityLevel: 75,
    flavorText: 'Ray-shielded detention cells deep in the sector core.',
  };

  const sentence = Math.max(1, Math.round(years));
  const prison: PrisonState = {
    facilityName: facility.facilityName,
    rulingFactionId: facility.rulingFactionId,
    yearsRemaining: sentence,
    totalSentence: sentence,
    securityLevel: facility.securityLevel,
    crimeReason: reason,
    escapeAttempts: 0,
  };

  let currentJobId = state.currentJobId;
  let yearsInCurrentJob = state.yearsInCurrentJob;
  let careerHistory = state.careerHistory;
  const activeJob = getJobById(catalog, currentJobId);
  if (
    activeJob &&
    !['hutt_cartel', 'crimson_dawn', 'pyke_syndicate'].includes(activeJob.faction)
  ) {
    careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
    currentJobId = null;
    yearsInCurrentJob = 0;
  }

  const entry: ChronicleEntry = {
    id: makeLogId('jail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: `Incarcerated — ${facility.facilityName}`,
    body: `Arrested for ${reason}. Sentenced to ${sentence} year${sentence === 1 ? '' : 's'} in ${facility.facilityName}. ${facility.flavorText}`,
  };

  return settleBusinessCareerExit(state,{
    ...state,
    prison,
    criminalRecord: state.criminalRecord + 1,
    currentJobId,
    yearsInCurrentJob,
    careerHistory,
    stats: { ...state.stats, morale: clamp(state.stats.morale - 14, 0, 100) },
    chronicle: prependChronicle(entry, state.chronicle),
  },catalog,'forced exit');
}

/**
 * Executes an underworld crime sidegig (optionally boosted by winning its heist minigame).
 */
export function commitCrimeSidegig(
  state: CharacterState,
  crimeId: string,
  catalog: GameCatalog,
  minigameBonus = 0,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const crime = catalog.crimes.find((c) => c.id === crimeId);
  if (!crime) return { state, success: false, message: 'Sidegig not found.' };

  const eligibility = checkCrimeEligibility(state, crime);
  if (!eligibility.eligible) {
    return { state, success: false, message: eligibility.reasons[0] ?? 'Crime unavailable.' };
  }

  const statVal = evaluateStatCheck(
    state,
    { stat: crime.stat, threshold: crime.threshold },
    catalog
  ).current;
  const effectiveScore = statVal + minigameBonus;
  const successProb =
    clamp(52 + (effectiveScore - crime.threshold) * 1.6, 18, 95) / 100;

  const apSpend = spendActionPoint(state, `crime:${crime.id}`, 1);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'No annual actions remaining.' };
  }
  const baseState: CharacterState = apSpend.state;
  const crimeMult = apSpend.multiplier;
  const repeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && crimeMult < 1
      ? ` (${Math.round(crimeMult * 100)}% gain)`
      : '';

  if (rng() < successProb) {
    const rawPayout =
      crime.payoutMin +
      Math.floor(rng() * Math.max(1, crime.payoutMax - crime.payoutMin));
    const payout = scaleRewardByMultiplier(rawPayout, crimeMult);
    const nextCredits = baseState.credits + payout;
    const nextRep = { ...baseState.factionRep };
    nextRep.hutt_cartel = clamp(
      (nextRep.hutt_cartel ?? 0) + scaleRewardByMultiplier(6, crimeMult),
      -100,
      100
    );
    nextRep.crimson_dawn = clamp(
      (nextRep.crimson_dawn ?? 0) + scaleRewardByMultiplier(5, crimeMult),
      -100,
      100
    );

    const entry: ChronicleEntry = {
      id: makeLogId('crime', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'event',
      title: `Score Pulled: ${crime.name}`,
      body: `You executed the job cleanly and vanished into the starport traffic with ${payout.toLocaleString()} untraceable credits!${repeatNote}`,
    };

    const scaledCrimeStats = applyScaledStatMods(baseState, {
      [crime.stat]: scaleRewardByMultiplier(3, crimeMult),
      morale: scaleRewardByMultiplier(5, crimeMult),
    });
    const wonState: CharacterState = {
      ...baseState,
      credits: nextCredits,
      peakCredits: Math.max(baseState.peakCredits, nextCredits),
      criminalRecord: baseState.criminalRecord + 1,
      crimeNotoriety: clamp((baseState.crimeNotoriety ?? 0) + (crime.notorietyGain ?? 7), 0, 100),
      galactic_heat: clamp((baseState.galactic_heat ?? 0) + 14, 0, 100),
      factionRep: nextRep,
      stats: scaledCrimeStats.stats,
      statProgress: scaledCrimeStats.statProgress,
      chronicle: prependChronicle(entry, baseState.chronicle),
    };
    wonState.unlockedRibbonIds = evaluateLifeRibbons(wonState, catalog).unlockedRibbonIds;

    return {
      success: true,
      message: `${crime.name} succeeded! +${payout.toLocaleString()} credits (+14 Galactic Heat).${repeatNote}`,
      state: wonState,
    };
  }

  // Crime failed -> check premature death, then arrest, else narrow escape
  if (rng() < crime.deathChanceOnFail) {
    if(childHazardAt(state.age))return {success:false,message:'A serious youth emergency requires care.',state:queueGuardianRescue({...baseState,stats:{...baseState.stats,health:1}},{kind:'youth-risk',sourceId:crime.id,label:'Serious danger during '+crime.name,hazardAge:state.age},catalog)};
    const cause = `Killed by sector security during a botched ${crime.name} (${formatGalacticYear(state.currentYear)}).`;
    const entry: ChronicleEntry = {
      id: makeLogId('death', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'death',
      title: 'Killed in Botched Heist',
      body: cause,
    };
    return {
      success: false,
      message: cause,
      state: crystallizeAncestralEchoOnDeath(
        {
          ...baseState,
          alive: false,
          causeOfDeath: cause,
          stats: { ...baseState.stats, health: 0 },
          chronicle: prependChronicle(entry, baseState.chronicle),
        },
        catalog
      ),
    };
  }

  const forceEvasion =
    getForcePowerPassiveBonusTotal(state, catalog, 'evasion') +
    getMilestonePassiveBonusTotal(state, 'evasion');
  const adjustedArrestChance = Math.max(0.05, crime.arrestChanceOnFail - forceEvasion / 100);
  if (rng() < adjustedArrestChance) {
    const defended = invokeSeal(baseState, crime.name);
    if (defended) return { success: false, message: defended.chronicle[0].body, state: defended };
    const jailed = incarcerateCharacter(
      baseState,
      crime.sentenceYears,
      crime.name,
      catalog
    );
    jailed.unlockedRibbonIds = evaluateLifeRibbons(jailed, catalog).unlockedRibbonIds;
    return {
      success: false,
      message: `Busted during ${crime.name}! Sentenced to ${crime.sentenceYears} yr(s) in ${jailed.prison?.facilityName}.`,
      state: jailed,
    };
  }

  const dmg = 8 + Math.floor(rng() * 10);
  const nextHealth = clamp(baseState.stats.health - dmg, 1, 100);
  const entry: ChronicleEntry = {
    id: makeLogId('crime_esc', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: `Close Call: ${crime.name}`,
    body: `Security alarms tripped mid-job. You abandoned the loot and escaped down a maintenance shaft (-${dmg} Health).`,
  };
  return {
    success: false,
    message: `Alarms tripped during ${crime.name}—you fled empty-handed (-${dmg} Health).`,
    state: {
      ...baseState,
      stats: {
        ...baseState.stats,
        health: nextHealth,
        morale: clamp(baseState.stats.morale - 6, 0, 100),
      },
      chronicle: prependChronicle(entry, baseState.chronicle),
    },
  };
}

/**
 * Allows incarcerated characters to work prison shifts for a reduced sentence & grit.
 */
export function servePrisonLabor(
  state: CharacterState,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || !state.prison) {
    return { state, success: false, message: 'Character is not incarcerated.' };
  }
  const apSpend = spendActionPoint(state, 'prison:labor', 1);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'No annual actions remaining.' };
  }
  const baseState = apSpend.state;
  const mult = apSpend.multiplier;

  const remaining = baseState.prison!.yearsRemaining - 1;
  const released = remaining <= 0;
  const facilityName = baseState.prison!.facilityName;
  const rulingRep = { ...baseState.factionRep };
  rulingRep[baseState.prison!.rulingFactionId] = clamp(
    (rulingRep[baseState.prison!.rulingFactionId] ?? 0) + scaleRewardByMultiplier(4, mult),
    -100,
    100
  );

  const laborVitals = applyScaledStatMods(
    baseState,
    {
      combat: scaleRewardByMultiplier(2, mult),
      intellect: scaleRewardByMultiplier(2, mult),
      health: -3,
      morale: released ? scaleRewardByMultiplier(16, mult) : -2,
    },
    0,
    { minHealth: 1 }
  );
  const laborGainParts: string[] = [];
  if (laborVitals.applied.combat > 0) laborGainParts.push(`+${laborVitals.applied.combat} Combat`);
  if (laborVitals.applied.intellect > 0) laborGainParts.push(`+${laborVitals.applied.intellect} Intellect`);
  const laborStatStr = laborGainParts.length > 0 ? ` (${laborGainParts.join(', ')})` : '';
  const repeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && mult < 1
      ? ` (${Math.round(mult * 100)}% gain)`
      : '';

  const entry: ChronicleEntry = {
    id: makeLogId('labor', baseState.currentYear, baseState.age, baseState.chronicle.length + 1),
    year: baseState.currentYear,
    age: baseState.age,
    type: released ? 'milestone' : 'life',
    title: released ? `Paroled from ${facilityName}` : `Prison Shift — ${facilityName}`,
    body: released
      ? `Good behavior and heavy assembly shifts earned early parole from ${facilityName}. You step back onto a free starport deck.${repeatNote}`
      : `Endured grueling detention shifts inside ${facilityName}, earning good-behavior credit (-1 year remaining${laborStatStr}).${repeatNote}`,
  };

  void catalog;
  return {
    success: true,
    message: released
      ? `Earned early release from ${facilityName}!${repeatNote}`
      : `Good-behavior credit applied (-1 year remaining).${repeatNote}`,
    state: {
      ...baseState,
      prison: released ? null : { ...baseState.prison!, yearsRemaining: remaining },
      factionRep: rulingRep,
      stats: laborVitals.stats,
      statProgress: laborVitals.statProgress,
      chronicle: prependChronicle(entry, baseState.chronicle),
    },
  };
}

/**
 * Attempts a lore-accurate jailbreak via Bribe, Slicer Grid Override (minigame-backed), or Cellblock Riot.
 */
export function attemptPrisonEscape(
  state: CharacterState,
  method: 'bribe' | 'slice' | 'riot',
  catalog: GameCatalog,
  minigameWon = false,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || !state.prison) {
    return { state, success: false, message: 'Character is not incarcerated.' };
  }
  const prison = state.prison;
  const bribeCost = 1500;
  if (method === 'bribe' && state.credits < bribeCost) {
    return {
      state,
      success: false,
      message: `Need ${bribeCost.toLocaleString()} credits to bribe the detention warden.`,
    };
  }

  const apSpend = spendActionPoint(state, `prison:escape_${method}`, 1);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message ?? 'No annual actions remaining.' };
  }
  const baseState: CharacterState = {
    ...apSpend.state,
    credits: method === 'bribe' ? apSpend.state.credits - bribeCost : apSpend.state.credits,
  };

  let escapeChance = 0.35;
  if (method === 'bribe') {
    const effCharisma = evaluateStatCheck(state, { stat: 'charisma', threshold: 0 }, catalog).current;
    escapeChance = clamp(50 + (effCharisma - 45) * 0.9, 25, 88) / 100;
  } else if (method === 'slice') {
    const effIntellect = evaluateStatCheck(state, { stat: 'intellect', threshold: 0 }, catalog).current;
    escapeChance = minigameWon
      ? 0.92
      : clamp(40 + (effIntellect - prison.securityLevel * 0.65) * 1.1, 20, 82) / 100;
  } else if (method === 'riot') {
    const effCombat = evaluateStatCheck(state, { stat: 'combat', threshold: 0 }, catalog).current;
    escapeChance = clamp(38 + (effCombat - prison.securityLevel * 0.6) * 1.1, 18, 80) / 100;
  }

  if (rng() < escapeChance) {
    const nextRep = { ...baseState.factionRep };
    nextRep[prison.rulingFactionId] = clamp(
      (nextRep[prison.rulingFactionId] ?? 0) - 20,
      -100,
      100
    );
    const label =
      method === 'bribe'
        ? `Bribed a corrupt guard officer to scrub your detention log and smuggle you out of ${prison.facilityName} inside a laundry freighter.`
        : method === 'slice'
          ? `Sliced the ray-shield security grid of ${prison.facilityName}, dropped the cellblock power, and hijacked an orbital shuttle to freedom!`
          : `Sparked a roaring cellblock uprising inside ${prison.facilityName}—shouting "One Way Out!" as inmates overwhelmed the guards and seized the launch bay!`;

    const entry: ChronicleEntry = {
      id: makeLogId('escape', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Escaped ${prison.facilityName}!`,
      body: label,
    };

    const escVitals = applyScaledStatMods(baseState, {
      morale: 18,
      combat: method === 'riot' ? 5 : 1,
      intellect: method === 'slice' ? 5 : 1,
    });

    void catalog;
    return {
      success: true,
      message: `Jailbreak succeeded! Escaped ${prison.facilityName}.`,
      state: {
        ...baseState,
        prison: null,
        factionRep: nextRep,
        stats: escVitals.stats,
        statProgress: escVitals.statProgress,
        chronicle: prependChronicle(entry, baseState.chronicle),
      },
    };
  }

  // Failed escape -> fatal risk on riot, otherwise solitary + sentence extension
  const fatalChance = method === 'riot' ? 0.22 : method === 'slice' ? 0.04 : 0.01;
  if (rng() < fatalChance) {
    if(childHazardAt(state.age))return {success:false,message:'A serious youth emergency requires care.',state:queueGuardianRescue({...baseState,stats:{...baseState.stats,health:1}},{kind:'youth-risk',sourceId:'detention-emergency',label:'Serious danger while detained',hazardAge:state.age},catalog)};
    const cause = `Gunned down by detention wardens during a failed escape from ${prison.facilityName} (${formatGalacticYear(state.currentYear)}).`;
    const entry: ChronicleEntry = {
      id: makeLogId('death', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'death',
      title: 'Killed in Prison Breakout',
      body: cause,
    };
    return {
      success: false,
      message: cause,
      state: crystallizeAncestralEchoOnDeath(
        {
          ...baseState,
          alive: false,
          causeOfDeath: cause,
          stats: { ...baseState.stats, health: 0 },
          chronicle: prependChronicle(entry, baseState.chronicle),
        },
        catalog
      ),
    };
  }

  const dmg = method === 'riot' ? 20 : 10;
  const extended: PrisonState = {
    ...prison,
    yearsRemaining: prison.yearsRemaining + 1,
    totalSentence: prison.totalSentence + 1,
    escapeAttempts: prison.escapeAttempts + 1,
  };
  const entry: ChronicleEntry = {
    id: makeLogId('esc_fail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: 'Escape Attempt Foiled',
    body: `Guards locked down ${prison.facilityName} before you reached the airlock. Solitary confinement added +1 year to your sentence (-${dmg} Health).`,
  };
  return {
    success: false,
    message: `Escape foiled! +1 year added to sentence (-${dmg} Health).`,
    state: {
      ...baseState,
      prison: extended,
      stats: {
        ...baseState.stats,
        health: clamp(baseState.stats.health - dmg, 5, 100),
        morale: clamp(baseState.stats.morale - 10, 0, 100),
      },
      chronicle: prependChronicle(entry, baseState.chronicle),
    },
  };
}

export function getCrimeRankLabel(notoriety: number): string {
  if (notoriety >= 90) return 'Galactic Kingpin';
  if (notoriety >= 70) return 'Syndicate Boss';
  if (notoriety >= 50) return 'Underworld Captain';
  if (notoriety >= 30) return 'Notorious Fixer';
  if (notoriety >= 15) return 'Rim Smuggler';
  if (notoriety >= 5) return 'Street Hustler';
  return 'Clean Citizen';
}

export function launderCredits(
  state: CharacterState,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable right now.' };
  }
  const launderGate = checkCreditLaunderingAccess(state.age);
  if (!launderGate.allowed) {
    return { state, success: false, message: launderGate.reason! };
  }
  const cost = 2500;
  if (state.credits < cost) {
    return { state, success: false, message: 'Requires 2,500 cr to launder & scrub records.' };
  }
  const success = rng() < 0.78;
  const heatDrop = success ? 35 : 10;
  const entry: ChronicleEntry = {
    id: makeLogId('launder', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'event',
    title: success ? 'Syndicate Ledger Scrubbed' : 'Partial Record Scrub',
    body: success
      ? 'A Canto Bight shell broker washed your trail and dropped your Galactic Heat by 35.'
      : 'Imperial auditors caught part of the transfer—heat reduced by only 10.',
  };
  return {
    success,
    message: success ? 'Heat reduced by -35!' : 'Partial scrub: Heat reduced by -10.',
    state: {
      ...state,
      credits: state.credits - cost,
      galactic_heat: clamp((state.galactic_heat ?? 0) - heatDrop, 0, 100),
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function bribePrisonGuard(
  state: CharacterState,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || !state.prison) return { state, success: false, message: 'Not incarcerated.' };
  const cost = 3500;
  if (state.credits < cost) return { state, success: false, message: 'Bribe requires 3,500 credits.' };
  const apSpend = spendActionPoint(state, 'prison:bribe_guard', 1);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message ?? 'No actions remaining.' };
  const baseState = apSpend.state;
  const prison = baseState.prison!;
  const chance = clamp(0.45 + baseState.stats.charisma / 220 - prison.securityLevel / 250, 0.15, 0.75);
  const ok = rng() < chance;
  if (ok) {
    const newRem = Math.max(0, prison.yearsRemaining - 2);
    const freed = newRem === 0;
    return {
      success: true,
      message: freed ? 'Bribed the cellblock warden—you walked out free!' : 'Guard shaved 2 years off your sentence!',
      state: {
        ...baseState,
        credits: baseState.credits - cost,
        prison: freed ? null : { ...prison, yearsRemaining: newRem },
      },
    };
  }
  return {
    success: false,
    message: 'Guard pocketed your credits and added +1 year for bribery!',
    state: {
      ...baseState,
      credits: baseState.credits - cost,
      prison: { ...prison, yearsRemaining: prison.yearsRemaining + 1 },
    },
  };
}

export function hirePrisonLawyer(
  state: CharacterState,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || !state.prison) return { state, success: false, message: 'Not incarcerated.' };
  const cost = 6000;
  if (state.credits < cost) return { state, success: false, message: 'Holo-Attorney requires 6,000 credits.' };
  const apSpend = spendActionPoint(state, 'prison:lawyer', 1);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message ?? 'No actions remaining.' };
  const baseState = apSpend.state;
  const ok = rng() < clamp(0.42 + baseState.stats.intellect / 250, 0.25, 0.78);
  if (ok) {
    return {
      success: true,
      message: 'Your Core Worlds Holo-Attorney overturned your conviction—you are FREE!',
      state: {
        ...baseState,
        credits: baseState.credits - cost,
        prison: null,
        galactic_heat: clamp((baseState.galactic_heat ?? 0) - 20, 0, 100),
      },
    };
  }
  return {
    success: false,
    message: 'Appeal denied by the sector tribunal.',
    state: {
      ...baseState,
      credits: baseState.credits - cost,
    },
  };
}

export function prisonYardWorkout(state: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  if (!state.alive || !state.prison) return { state, success: false, message: 'Not incarcerated.' };
  const apSpend = spendActionPoint(state, 'prison:yard_workout', 1);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message ?? 'No actions remaining.' };
  const baseState = apSpend.state;
  const mult = apSpend.multiplier;
  const repeatNote =
    (apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && mult < 1
      ? ` (${Math.round(mult * 100)}% gain)`
      : '';
  const v = applyScaledStatMods(baseState, {
    combat: scaleRewardByMultiplier(5, mult),
    health: scaleRewardByMultiplier(4, mult),
    morale: scaleRewardByMultiplier(3, mult),
  });
  return {
    success: true,
    message: `Trained hard in the detention yard (+${v.applied.combat} Combat, +${v.applied.health} Health, +${v.applied.morale} Morale).${repeatNote}`,
    state: {
      ...baseState,
      stats: v.stats,
      statProgress: v.statProgress,
    },
  };
}

export function joinPrisonGang(
  state: CharacterState,
  gangName: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || !state.prison) return { state, success: false, message: 'Not incarcerated.' };
  const apSpend = spendActionPoint(state, 'prison:join_gang', 1);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message ?? 'No actions remaining.' };
  const baseState = apSpend.state;
  const mult = apSpend.multiplier;
  const v = applyScaledStatMods(baseState, {
    combat: scaleRewardByMultiplier(6, mult),
    morale: scaleRewardByMultiplier(5, mult),
  });
  return {
    success: true,
    message: `Joined ${gangName}! (+${v.applied.combat} Combat, +8 Crime Notoriety, +${v.applied.morale} Morale).`,
    state: {
      ...baseState,
      prisonGang: gangName,
      crimeNotoriety: clamp((baseState.crimeNotoriety ?? 0) + 8, 0, 100),
      stats: v.stats,
      statProgress: v.statProgress,
    },
  };
}

export function startPrisonRiot(
  state: CharacterState,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || !state.prison) return { state, success: false, message: 'Not incarcerated.' };
  const apSpend = spendActionPoint(state, 'prison:riot', 1);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message ?? 'No actions remaining.' };
  const baseState = apSpend.state;
  const prison = baseState.prison!;
  const gangBonus = baseState.prisonGang ? 0.14 : 0;
  const chance = clamp(0.24 + baseState.stats.combat / 220 + gangBonus, 0.15, 0.7);
  if (rng() < chance) {
    const entry: ChronicleEntry = {
      id: makeLogId('riot_win', baseState.currentYear, baseState.age, baseState.chronicle.length + 1),
      year: baseState.currentYear,
      age: baseState.age,
      type: 'milestone',
      title: 'Prison Riot Breakout!',
      body: `One Way Out! You led a roaring cellblock uprising at ${prison.facilityName} and escaped in a stolen shuttle!`,
    };
    return {
      success: true,
      message: 'ONE WAY OUT! The riot overwhelmed the guards—you escaped!',
      state: {
        ...baseState,
        prison: null,
        crimeNotoriety: clamp((baseState.crimeNotoriety ?? 0) + 18, 0, 100),
        galactic_heat: clamp((baseState.galactic_heat ?? 0) + 25, 0, 100),
        stats: { ...baseState.stats, morale: clamp(baseState.stats.morale + 20, 0, 100) },
        chronicle: prependChronicle(entry, baseState.chronicle),
      },
    };
  }
  return {
    success: false,
    message: 'Security droids crushed the riot! -15 Health, +2 years added.',
    state: {
      ...baseState,
      prison: { ...prison, yearsRemaining: prison.yearsRemaining + 2 },
      stats: { ...baseState.stats, health: clamp(baseState.stats.health - 15, 5, 100), morale: clamp(baseState.stats.morale - 10, 0, 100) },
    },
  };
}
