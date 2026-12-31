import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import { getActionRepeatPreview, isOutOfActions, scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { enforceAttributeHardCaps } from '../statGrowth';
import type { CharacterState, GameCatalog, HobbyId, HobbyTrackDef } from '../types';
import { checkHobbyAccess } from '../ageAndRoleGates';
import { makeChronicle } from '../chronicle/entries';
import { recordInterestPractice } from './interest';
export { readAnnualInterest, setAnnualInterest, readInterestMementos, getInterestContacts, shareAnnualInterest, practiceQuietInterest, getQuietInterestBlock, interestAvailability } from './interest';
import {
  applyFactionRepDelta,
  ensureDailyLifeState,
  getDailyLifeData,
  getPlanetaryLivingAlmanac,
} from './almanac';

export function getHobbyTracks(catalog?: GameCatalog): HobbyTrackDef[] {
  return getDailyLifeData(catalog)?.hobbies ?? [];
}

export function getHobbyMasteryRank(xp: number): {
  title: string;
  tier: number;
  nextThreshold: number | null;
} {
  if (xp >= 80) return { title: 'Local Legend', tier: 4, nextThreshold: null };
  if (xp >= 50) return { title: 'Circuit Veteran', tier: 3, nextThreshold: 80 };
  if (xp >= 22) return { title: 'Regular', tier: 2, nextThreshold: 50 };
  return { title: 'Novice', tier: 1, nextThreshold: 22 };
}

/** One quote for the quick simulation and its settlement; entry fees never shrink on repeats. */
export function getHobbyQuote(state: CharacterState, track: HobbyTrackDef) {
  const xp = clamp(ensureDailyLifeState(state).hobbyMastery[track.id] ?? 0, 0, 100);
  const ap = getActionRepeatPreview(state, `hobby:${track.id}`);
  const gross = Math.round(Math.max(0, track.winCredits) * (1 + xp * 0.008));
  const maxPayout = scaleRewardByMultiplier(gross, ap.multiplier);
  const winOdds = track.winCredits > 0
    ? clamp(42 + (state.stats[track.primaryStat] ?? 30) * 0.45 + xp * 0.3, 25, 92)
    : 100;
  return { cost: track.cost, maxPayout, winNet: maxPayout - track.cost, lossNet: -track.cost, winOdds, multiplier: ap.multiplier };
}

export function practiceHobby(
  state: CharacterState,
  hobbyId: HobbyId,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot pursue hobbies while detained.' };
  }
  if (isOutOfActions(state)) {
    return { state, success: false, message: 'No actions remaining this year.' };
  }
  const track = getHobbyTracks(catalog).find((h) => h.id === hobbyId);
  if (!track) {
    return { state, success: false, message: 'Hobby track not found.' };
  }
  const hobbyGate = checkHobbyAccess(track, state.age);
  if (!hobbyGate.allowed) {
    return {
      state,
      success: false,
      message: `${track.name} ${hobbyGate.reason?.toLowerCase() ?? 'is locked at your current age.'}`,
    };
  }
  if (track.cost > 0 && state.credits < track.cost) {
    return { state, success: false, message: `Need ${track.cost} cr for ${track.name}.` };
  }

  const daily = ensureDailyLifeState(state);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const prevXp = clamp(daily.hobbyMastery[hobbyId] ?? 0, 0, 100);
  const prevRank = getHobbyMasteryRank(prevXp);

  const quote = getHobbyQuote(state, track);
  const won = track.winCredits > 0 ? rng() * 100 < quote.winOdds : true;
  const apSpend = spendActionPoint(state, `hobby:${hobbyId}`);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message };
  const scaledPayout = won ? quote.maxPayout : 0;
  const adjustedCredits = state.credits - track.cost + scaledPayout;
  let headline = '';
  let detail = '';
  if (hobbyId === 'swoop_racing') {
    headline = `Swoop Heat on ${almanac.planetName}`;
    detail = won
      ? `You nailed the canyon chicane under ${almanac.weather.toLowerCase()} and took the checkered flag.`
      : 'Your repulsor stabilizer drifted wide on lap three, but you learned the circuit.';
  } else if (hobbyId === 'sabacc_nights') {
    headline = `Sabacc Night at ${almanac.cantinaName}`;
    detail = won
      ? `You held an Idiot's Array through the final shift at ${almanac.cantinaName} and dragged a crisp pot.`
      : 'A veteran spacer out-bluffed your Corellian Spike hand.';
  } else if (hobbyId === 'holodramas') {
    headline = 'Holo-Drama & Music Night';
    detail = `Caught the latest arc of "${almanac.trendingHoloDrama}" and swapped theories with fans at ${almanac.cantinaName}.`;
  } else {
    headline = 'Garage Tinkering & Salvage';
    detail = won
      ? `Restored a burnt-out astromech motivator and sold spare couplings on ${almanac.planetName}.`
      : 'Spent a satisfying evening soldering speeder relays and organizing tools.';
  }
  const scaledXpGain = Math.max(1, scaleRewardByMultiplier(track.xpPerSession, apSpend.multiplier));
  const adjustedXp = clamp(prevXp + scaledXpGain, 0, 100);
  const adjustedRank = getHobbyMasteryRank(adjustedXp);
  const adjustedStats = { ...apSpend.state.stats };
  const moraleGain = scaleRewardByMultiplier(track.baseMorale + (won ? 2 : 0), apSpend.multiplier);
  const primaryGain = Math.max(1, scaleRewardByMultiplier(won ? 2 : 1, apSpend.multiplier));
  adjustedStats.morale = clamp(adjustedStats.morale + moraleGain, 0, 100);
  adjustedStats[track.primaryStat] = clamp(adjustedStats[track.primaryStat] + primaryGain, 0, 100);

  const cappedStats = enforceAttributeHardCaps({ ...apSpend.state, stats: adjustedStats }).stats;
  const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;
  const primaryLabel = track.primaryStat.charAt(0).toUpperCase() + track.primaryStat.slice(1);
  detail += ` (${signed(adjustedCredits - state.credits)} net cr; ${scaledPayout} payout − ${track.cost} fee; ${signed(cappedStats[track.primaryStat] - state.stats[track.primaryStat])} ${primaryLabel}, ${signed(cappedStats.morale - state.stats.morale)} Morale).`;
  if (adjustedRank.tier > prevRank.tier) {
    detail += ` Reached ${adjustedRank.title} mastery in ${track.name}!`;
  }
  if ((apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && apSpend.multiplier < 1) {
    const tag = apSpend.priorUses > 0 ? `Repeat ${apSpend.nextUseNumber}/yr` : 'Overtime #2';
    detail += ` (${tag} · ${Math.round(apSpend.multiplier * 100)}% gain)`;
  }

  return {
    state: recordInterestPractice(state,enforceAttributeHardCaps({
      ...apSpend.state,
      credits: adjustedCredits,
      stats: cappedStats,
      factionRep: applyFactionRepDelta(
        apSpend.state.factionRep,
        state.factionId,
        adjustedRank.tier > prevRank.tier ? 3 : 1
      ),
      dailyLife: {
        ...daily,
        lastHobbyYear: state.currentYear,
        hobbyMastery: {
          ...daily.hobbyMastery,
          [hobbyId]: adjustedXp,
        },
      },
      chronicle: [
        makeChronicle(state, `hobby_${hobbyId}`, 'life', headline, detail),
        ...state.chronicle,
      ],
    }),hobbyId,catalog),
    success: true,
    message: detail,
  };
}
