import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import { isOutOfActions, scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { enforceAttributeHardCaps } from '../statGrowth';
import type { CharacterState, GameCatalog, HobbyId, HobbyTrackDef } from '../types';
import { checkHobbyAccess } from '../ageAndRoleGates';
import { makeChronicle } from '../chronicle/entries';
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
  if (state.credits < track.cost) {
    return { state, success: false, message: `Need ${track.cost} cr for ${track.name}.` };
  }

  const daily = ensureDailyLifeState(state);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const prevXp = daily.hobbyMastery[hobbyId] ?? 0;
  const prevRank = getHobbyMasteryRank(prevXp);

  const statVal = state.stats[track.primaryStat] ?? 30;
  const winOdds = clamp(42 + statVal * 0.45 + prevXp * 0.3, 25, 92);
  const won = track.winCredits > 0 ? rng() * 100 < winOdds : true;

  const payout =
    track.winCredits > 0 && won
      ? Math.round(track.winCredits * (1 + prevXp * 0.008))
      : 0;

  let headline = '';
  let detail = '';
  if (hobbyId === 'swoop_racing') {
    headline = `Swoop Heat on ${almanac.planetName}`;
    detail = won
      ? `You nailed the canyon chicane under ${almanac.weather.toLowerCase()} and took the checkered flag (+${payout - track.cost} net cr, +2 Combat, +${track.baseMorale + 2} Morale).`
      : `Your repulsor stabilizer drifted wide on lap three, costing ${track.cost} cr entry—but you learned the circuit (+1 Combat, +${track.baseMorale} Morale).`;
  } else if (hobbyId === 'sabacc_nights') {
    headline = `Sabacc Night at ${almanac.cantinaName}`;
    detail = won
      ? `You held an Idiot's Array through the final shift at ${almanac.cantinaName} and dragged a crisp pot (+${payout - track.cost} net cr, +2 Charisma, +${track.baseMorale + 2} Morale).`
      : `A veteran spacer out-bluffed your Corellian Spike hand (-${track.cost} cr buy-in, +1 Charisma, +${track.baseMorale} Morale).`;
  } else if (hobbyId === 'holodramas') {
    headline = `Holo-Drama & Music Night`;
    detail = `Caught the latest arc of "${almanac.trendingHoloDrama}" and swapped theories with fans at ${almanac.cantinaName} (-${track.cost} cr, +${track.baseMorale + 2} Morale, +2 Charisma).`;
  } else {
    headline = `Garage Tinkering & Salvage`;
    detail = won
      ? `Restored a burnt-out astromech motivator and sold spare couplings on ${almanac.planetName} (+${payout - track.cost} net cr, +2 Intellect, +${track.baseMorale + 2} Morale).`
      : `Spent a satisfying evening soldering speeder relays and organizing tools (-${track.cost} cr parts, +1 Intellect, +${track.baseMorale} Morale).`;
  }

  const apSpend = spendActionPoint(state, `hobby:${hobbyId}`);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }
  const scaledPayout = scaleRewardByMultiplier(payout, apSpend.multiplier);
  const adjustedCredits = Math.max(0, state.credits - track.cost + scaledPayout);
  const scaledXpGain = Math.max(1, scaleRewardByMultiplier(track.xpPerSession, apSpend.multiplier));
  const adjustedXp = clamp(prevXp + scaledXpGain, 0, 100);
  const adjustedRank = getHobbyMasteryRank(adjustedXp);
  const adjustedStats = { ...apSpend.state.stats };
  const moraleGain = scaleRewardByMultiplier(track.baseMorale + (won ? 2 : 0), apSpend.multiplier);
  const primaryGain = Math.max(1, scaleRewardByMultiplier(won ? 2 : 1, apSpend.multiplier));
  adjustedStats.morale = clamp(adjustedStats.morale + moraleGain, 0, 100);
  adjustedStats[track.primaryStat] = clamp(adjustedStats[track.primaryStat] + primaryGain, 0, 100);

  if (adjustedRank.tier > prevRank.tier) {
    detail += ` Reached ${adjustedRank.title} mastery in ${track.name}!`;
  }
  if ((apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && apSpend.multiplier < 1) {
    const tag = apSpend.priorUses > 0 ? `Repeat ${apSpend.nextUseNumber}/yr` : 'Overtime #2';
    detail += ` (${tag} · ${Math.round(apSpend.multiplier * 100)}% gain)`;
  }

  return {
    state: enforceAttributeHardCaps({
      ...apSpend.state,
      credits: adjustedCredits,
      stats: adjustedStats,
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
    }),
    success: true,
    message: detail,
  };
}
