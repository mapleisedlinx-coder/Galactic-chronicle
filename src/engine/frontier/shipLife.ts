import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import type {
  CabinAmenityId,
  CharacterState,
  FleetFormationId,
  GameCatalog,
  HyperlaneRouteId,
} from '../types';
import { getActiveRoommate } from '../dailyLife';
import { checkStarshipHomeAccess } from '../ageAndRoleGates';
import {
  computeFleetComplementCount,
  ensureFrontierState,
  getActiveCabinAmenity,
  getCabinAmenities,
  getFleetFormations,
  getFrontierData,
  getHyperlaneRoutes,
  hashSeed,
  isFleetFormationUnlocked,
  makeChronicle,
  resolveCurrentPlanet,
} from './state';

// ============================================================================
// 1. STARSHIP LIVING QUARTERS & CREW BANTER
// ============================================================================
export function renameFlagship(
  state: CharacterState,
  rawName: string
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  const cleaned = rawName.trim().slice(0, 36);
  if (cleaned.length < 2) {
    return { state, success: false, message: 'Enter a vessel name of at least 2 characters.' };
  }
  const frontier = ensureFrontierState(state);
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        flagshipName: cleaned,
      },
    },
    success: true,
    message: `Flagship transponder updated to "${cleaned}".`,
  };
}

export function installCabinAmenity(
  state: CharacterState,
  amenityId: CabinAmenityId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot outfit ship quarters right now.' };
  }
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return {
      state,
      success: false,
      message: 'Purchase a personal starship in the Shipyard before outfitting ship quarters.',
    };
  }
  const amenity = getCabinAmenities(catalog).find((a) => a.id === amenityId);
  if (!amenity) {
    return { state, success: false, message: 'Cabin upgrade not found.' };
  }
  const frontier = ensureFrontierState(state);
  if (frontier.cabinAmenityId === amenityId) {
    return { state, success: false, message: `${amenity.name} is already installed aboard ${frontier.flagshipName}.` };
  }
  if (state.credits < amenity.cost) {
    return { state, success: false, message: `Need ${amenity.cost.toLocaleString()} cr to install ${amenity.name}.` };
  }

  const body = `Outfitted ${frontier.flagshipName} with ${amenity.name} (${amenity.effectSummary}) for ${amenity.cost.toLocaleString()} cr.`;
  return {
    state: {
      ...state,
      credits: state.credits - amenity.cost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 5, 0, 100),
      },
      frontier: {
        ...frontier,
        cabinAmenityId: amenityId,
      },
      chronicle: prependChronicle(makeChronicle(state, 'ship_cabin', 'life', `Ship Quarters: ${amenity.name}`, body), state.chronicle),
    },
    success: true,
    message: body,
  };
}

export function selectHyperlaneRoute(
  state: CharacterState,
  routeId: HyperlaneRouteId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  if (!route) {
    return { state, success: false, message: 'Route profile not found.' };
  }
  const frontier = ensureFrontierState(state);
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        selectedRouteId: routeId,
      },
    },
    success: true,
    message: `Astrogation route set to ${route.name}.`,
  };
}

export function selectFleetFormation(
  state: CharacterState,
  formationId: FleetFormationId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot issue fleet formation orders right now.' };
  }
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  if (computeFleetComplementCount(state) <= 0) {
    return {
      state,
      success: false,
      message: 'Purchase a personal starship or commission a squadron before setting a fleet formation.',
    };
  }
  const formation = getFleetFormations(catalog).find((f) => f.id === formationId);
  if (!formation) {
    return { state, success: false, message: 'Fleet formation doctrine not found.' };
  }
  const unlock = isFleetFormationUnlocked(state, formation);
  if (!unlock.unlocked) {
    return { state, success: false, message: unlock.reason ?? 'Formation locked.' };
  }
  const frontier = ensureFrontierState(state);
  if (frontier.selectedFormationId === formationId) {
    return {
      state,
      success: true,
      message: `${formation.name} is already active (${formation.effectSummary}).`,
    };
  }
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        selectedFormationId: formationId,
      },
    },
    success: true,
    message: `Fleet formation set to ${formation.name} (${formation.effectSummary}).`,
  };
}

export function getCrewBanterDispatch(state: CharacterState, catalog?: GameCatalog): string {
  const frontier = ensureFrontierState(state);
  if (frontier.lastBanterLine && frontier.lastCrewBanterYear === state.currentYear) {
    return frontier.lastBanterLine;
  }
  const templates = getFrontierData(catalog)?.crewBanterTemplates ?? [];
  const planet = resolveCurrentPlanet(state, catalog);
  const planetName = planet?.name ?? state.homeworld;
  const crewList = state.shipCrew ?? [];
  const roommate = getActiveRoommate(state);
  const crewName =
    crewList.length > 0
      ? crewList[hashSeed(`${state.id}:${state.currentYear}`) % crewList.length].name
      : roommate?.name ?? 'your co-pilot droid';

  if (templates.length === 0) {
    return `Aboard ${frontier.flagshipName}, ${crewName} double-checks landing telemetry above ${planetName}.`;
  }
  const seed = hashSeed(`${state.id}:${planetName}:${state.currentYear}:${state.age}:banter`);
  const template = templates[seed % templates.length];
  return template
    .replace(/\{ship\}/g, frontier.flagshipName)
    .replace(/\{crew\}/g, crewName)
    .replace(/\{roommate\}/g, roommate?.name ?? crewName)
    .replace(/\{planet\}/g, planetName);
}

export function hostCrewLoungeEvening(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return { state, success: false, message: 'Own a starship first to host an onboard crew evening.' };
  }
  const frontier = ensureFrontierState(state);
  if (frontier.lastCrewBanterYear === state.currentYear) {
    return { state, success: false, message: 'You already hosted an onboard lounge night this year.' };
  }
  const amenity = getActiveCabinAmenity(state, catalog);
  const moraleGain = amenity?.id === 'dejarik_lounge' ? 9 : 5;
  const banter = getCrewBanterDispatch(state, catalog);
  const roommate = getActiveRoommate(state);
  const nextRelationships = roommate
    ? state.relationships.map((r) =>
        r.id === roommate.id
          ? { ...r, affinity: clamp(r.affinity + (amenity?.id === 'dejarik_lounge' ? 8 : 5), 0, 100) }
          : r
      )
    : state.relationships;

  return {
    state: {
      ...state,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleGain, 0, 100),
      },
      relationships: nextRelationships,
      frontier: {
        ...frontier,
        lastCrewBanterYear: state.currentYear,
        lastBanterLine: banter,
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'crew_lounge',
          'life',
          `Aboard ${frontier.flagshipName}`,
          `${banter} (+${moraleGain} Morale)`
        ), state.chronicle),
    },
    success: true,
    message: `${banter} (+${moraleGain} Morale)`,
  };
}
