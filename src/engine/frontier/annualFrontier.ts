import { clampInteger as clamp } from '../limits';
import type { CharacterState, EconomyHistoryPoint, GameCatalog } from '../types';
import { ensureFrontierState, getActiveCabinAmenity } from './state';
import { getActiveModularShipBonuses } from './shipLoadout';

// ============================================================================
// 7. ANNUAL FRONTIER TICK & HOLOCRON LEGACY SUMMARY POSTER
// ============================================================================
export function tickFrontierYear(
  nextState: CharacterState,
  netAnnualCredits: number,
  catalog?: GameCatalog
): CharacterState {
  const frontier = ensureFrontierState(nextState);
  const amenity = getActiveCabinAmenity(nextState, catalog);
  const ownsShip = (nextState.ownedStarshipIds ?? []).length > 0;

  const modularBonuses = getActiveModularShipBonuses(nextState, catalog);
  const nextStats = { ...nextState.stats };
  if (ownsShip && nextState.alive && !nextState.prison) {
    if (amenity) {
      if (amenity.annualMoraleDelta) {
        nextStats.morale = clamp(nextStats.morale + amenity.annualMoraleDelta, 0, 100);
      }
      if (amenity.annualHealthDelta) {
        nextStats.health = clamp(nextStats.health + amenity.annualHealthDelta, 1, 100);
      }
      if (amenity.id === 'tinker_bench') {
        nextStats.intellect = clamp(nextStats.intellect + 2, 0, 100);
      }
    }
    if (modularBonuses.annualHealthDelta > 0) {
      nextStats.health = clamp(nextStats.health + modularBonuses.annualHealthDelta, 1, 100);
    }
  }

  // Expire past-due contracts cleanly
  const activeContracts = frontier.activeContracts.filter(
    (c) => nextState.currentYear <= c.expiresYear
  );

  // Append economy snapshot (keep up to 80 years)
  const historyPoint: EconomyHistoryPoint = {
    year: nextState.currentYear,
    age: nextState.age,
    credits: nextState.credits,
    netAnnual: Math.round(netAnnualCredits),
  };
  const nextHistory = [...frontier.economyHistory, historyPoint].slice(-80);

  return {
    ...nextState,
    stats: nextStats,
    frontier: {
      ...frontier,
      activeContracts,
      economyHistory: nextHistory,
    },
  };
}
