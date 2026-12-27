import { prependChronicle } from '../chronicle/entries';
import type { CharacterState, ChronicleEntry, EligibilityResult, GameCatalog, StarshipData } from '../types';
import { AGE_GATES } from '../ageAndRoleGates';
import { clamp, makeLogId } from '../enginePrimitives';
import { getFactionById, getStarshipById } from '../catalogIndex';

export function checkStarshipEligibility(
  state: CharacterState,
  ship: StarshipData,
  catalog: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if ((state.ownedStarshipIds ?? []).includes(ship.id)) reasons.push('Already in hangar');
  if (!ship.eras.includes(state.eraId)) reasons.push('Unavailable in current galactic era');
  if (state.age < AGE_GATES.STARSHIP_COMMAND) {
    reasons.push(`Requires Age ${AGE_GATES.STARSHIP_COMMAND}+ to register starships`);
  }
  if (ship.faction_restriction && state.factionId !== ship.faction_restriction) {
    const reqFac = getFactionById(catalog, ship.faction_restriction);
    reasons.push(`Restricted to ${reqFac?.shortName ?? ship.faction_restriction}`);
  }
  if (state.credits < ship.price) {
    reasons.push(`Need ${ship.price.toLocaleString()} credits`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function purchaseStarship(
  state: CharacterState,
  shipId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const ship = getStarshipById(catalog, shipId);
  if (!ship) return { state, success: false, message: 'Starship not found in shipyard registry.' };
  const check = checkStarshipEligibility(state, ship, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot purchase starship.' };
  }

  const entry: ChronicleEntry = {
    id: makeLogId('ship', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Commissioned ${ship.name}`,
    body: `Acquired a ${ship.class} (${ship.hyperdrive_rating !== null ? `Class ${ship.hyperdrive_rating} Hyperdrive` : 'Sublight/Repulsor'}, Combat ${ship.combat_rating}/100) for ${ship.price.toLocaleString()} credits.`,
  };

  return {
    success: true,
    message: `Added ${ship.name} to your personal hangar!`,
    state: {
      ...state,
      credits: state.credits - ship.price,
      ownedStarshipIds: [...(state.ownedStarshipIds ?? []), ship.id],
      stats: { ...state.stats, morale: clamp(state.stats.morale + 8, 0, 100) },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
