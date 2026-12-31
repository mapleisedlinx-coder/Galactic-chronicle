import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import type { CharacterState, GameCatalog } from '../types';
import { ensureDailyLifeState, getHobbyMasteryRank } from '../dailyLife';
import { AGE_GATES } from '../ageAndRoleGates';
import { recordInterestPractice } from '../daily/interest';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../statGrowth';
import { applyFactionRepDelta, ensureFrontierState, makeChronicle, resolveCurrentPlanet } from './state';

// ============================================================================
// 6. PLAYABLE CORELLIAN SPIKE SABACC & SWOOP CANYON SPRINT COMMITTERS
// ============================================================================
export function commitPlayableSabaccResult(
  state: CharacterState,
  wager: number,
  won: boolean,
  pureSabacc: boolean,
  opponentName: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot play Sabacc right now.' };
  }
  if (state.age < AGE_GATES.SABACC_GAMBLING) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SABACC_GAMBLING}+ to gamble at Corellian Spike Sabacc tables.`,
    };
  }
  const daily = ensureDailyLifeState(state);
  const frontier = ensureFrontierState(state);
  const hasShiftDeck = frontier.ownedRelicIds.includes('relic_corellian_shift_deck');

  const safeWager = Math.max(50, Math.min(wager, state.credits));
  const multiplier = pureSabacc ? 2.4 : 1.0;
  const relicMult = hasShiftDeck ? 1.15 : 1.0;
  const winPayout = won ? Math.round(safeWager * multiplier * relicMult) : 0;
  const nextCredits = won ? state.credits + winPayout : Math.max(0, state.credits - safeWager);

  const prevXp = daily.hobbyMastery.sabacc_nights ?? 0;
  const xpGain = won ? (pureSabacc ? 24 : 18) : 10;
  const nextXp = clamp(prevXp + xpGain, 0, 100);
  const prevRank = getHobbyMasteryRank(prevXp);
  const nextRank = getHobbyMasteryRank(nextXp);

  const planetName = resolveCurrentPlanet(state, catalog)?.name ?? state.homeworld;
  const body = won
    ? `Beat ${opponentName} at Corellian Spike Sabacc on ${planetName}${
        pureSabacc ? ' with a Pure Sabacc (0)!' : '!'
      } (+${winPayout.toLocaleString()} cr${hasShiftDeck ? ' · Shift-Deck Bonus' : ''}, +${xpGain} Sabacc XP, +2 Charisma, +7 Morale).`
    : `Lost a tense Corellian Spike Sabacc pot to ${opponentName} on ${planetName} (-${safeWager.toLocaleString()} cr, +${xpGain} Sabacc XP, +1 Charisma).`;

  const apSpend = spendActionPoint(state, 'minigame:sabacc');
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }
  const sabaccScaled = applyScaledStatMods(apSpend.state, {
    charisma: won ? Math.max(1, Math.round(2 * apSpend.multiplier)) : Math.max(1, Math.round(1 * apSpend.multiplier)),
    morale: won ? Math.round(7 * apSpend.multiplier) : Math.round(2 * apSpend.multiplier),
  });
  return {
    state: recordInterestPractice(state,enforceAttributeHardCaps({
      ...apSpend.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      stats: sabaccScaled.stats,
      statProgress: sabaccScaled.statProgress,
      annualStatGains: sabaccScaled.annualStatGains,
      factionRep: applyFactionRepDelta(
        state.factionRep,
        state.factionId,
        nextRank.tier > prevRank.tier ? 3 : 1
      ),
      dailyLife: {
        ...daily,
        lastHobbyYear: state.currentYear,
        hobbyMastery: {
          ...daily.hobbyMastery,
          sabacc_nights: nextXp,
        },
      },
      frontier: {
        ...frontier,
        sabaccWins: frontier.sabaccWins + (won ? 1 : 0),
      },
      chronicle: prependChronicle(makeChronicle(state, 'sabacc_table', 'life', `Corellian Spike Table on ${planetName}`, body), state.chronicle),
    }),'sabacc_nights',catalog),
    success: true,
    message: body,
  };
}

export function commitPlayableSwoopResult(
  state: CharacterState,
  entryFee: number,
  won: boolean,
  sectorsWon: number,
  planetWeather: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot race right now.' };
  }
  if (state.age < AGE_GATES.SWOOP_RACING) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SWOOP_RACING}+ to pilot a swoop bike in canyon sprints.`,
    };
  }
  const daily = ensureDailyLifeState(state);
  const frontier = ensureFrontierState(state);
  const safeFee = Math.max(50, Math.min(entryFee, state.credits));
  const prizePot = won ? Math.round(safeFee * (2.1 + sectorsWon * 0.3)) : 0;
  const nextCredits = Math.max(0, state.credits - safeFee + prizePot);

  const prevXp = daily.hobbyMastery.swoop_racing ?? 0;
  const xpGain = won ? 20 : 12;
  const nextXp = clamp(prevXp + xpGain, 0, 100);
  const planetName = resolveCurrentPlanet(state, catalog)?.name ?? state.homeworld;

  const body = won
    ? `Won the ${planetName} Swoop Canyon Sprint through ${planetWeather.toLowerCase()} (${sectorsWon}/3 sectors mastered, +${(prizePot - safeFee).toLocaleString()} net cr, +2 Combat, +8 Morale, +${xpGain} Swoop XP)!`
    : `Finished off the podium in the ${planetName} Swoop Canyon Sprint through ${planetWeather.toLowerCase()} (${sectorsWon}/3 sectors, -${safeFee.toLocaleString()} cr entry, +1 Combat, +4 Morale, +${xpGain} Swoop XP).`;

  const apSpend = spendActionPoint(state, 'minigame:swoop');
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }
  const swoopScaled = applyScaledStatMods(apSpend.state, {
    combat: won ? Math.max(1, Math.round(2 * apSpend.multiplier)) : Math.max(1, Math.round(1 * apSpend.multiplier)),
    morale: won ? Math.round(8 * apSpend.multiplier) : Math.round(4 * apSpend.multiplier),
  });
  return {
    state: recordInterestPractice(state,enforceAttributeHardCaps({
      ...apSpend.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      stats: swoopScaled.stats,
      statProgress: swoopScaled.statProgress,
      annualStatGains: swoopScaled.annualStatGains,
      dailyLife: {
        ...daily,
        lastHobbyYear: state.currentYear,
        hobbyMastery: {
          ...daily.hobbyMastery,
          swoop_racing: nextXp,
        },
      },
      frontier: {
        ...frontier,
        swoopWins: frontier.swoopWins + (won ? 1 : 0),
      },
      chronicle: prependChronicle(makeChronicle(state, 'swoop_sprint', 'life', `Swoop Canyon Sprint: ${planetName}`, body), state.chronicle),
    }),'swoop_racing',catalog),
    success: true,
    message: body,
  };
}
