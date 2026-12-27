import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { checkFleetCommandAccess } from '../ageAndRoleGates';
import type { CharacterState, FleetEscortShip } from '../types';
import { FLEET_DATA, getFleetHullById } from './catalog';
import type { FleetHullCatalogEntry, FleetActionResult } from './catalog';

export function checkFactionRequisitionEligibility(
  state: CharacterState,
  hull: FleetHullCatalogEntry
): { eligible: boolean; cost: number; reason?: string } {
  const factionRep = state.factionRep?.[state.factionId] ?? 0;
  const hasHighTier =
    state.factionId !== 'independent_civilian' &&
    factionRep >= hull.requisitionRepMin;
  if (state.factionId === 'independent_civilian') {
    return {
      eligible: false,
      cost: hull.requisitionCost,
      reason: 'Join a major galactic faction to submit naval requisitions.',
    };
  }
  if (!hasHighTier) {
    return {
      eligible: false,
      cost: hull.requisitionCost,
      reason: `Requires ${hull.requisitionRepMin}+ standing with your faction (currently ${factionRep}).`,
    };
  }
  const repDiscountBonus = factionRep >= 80 ? 0.75 : 1.0;
  return {
    eligible: true,
    cost: Math.round(hull.requisitionCost * repDiscountBonus),
  };
}

export function acquireTaskForceShip(
  state: CharacterState,
  hullId: string,
  method: 'purchased' | 'requisitioned',
  customName?: string
): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot expand fleet while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };

  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission your primary flagship or squadron first.' };

  const escorts = fc.escortShips ?? [];
  if (escorts.length >= FLEET_DATA.maxEscorts) {
    return {
      state,
      success: false,
      message: `Task Force at maximum capacity (${FLEET_DATA.maxEscorts} escort vessels). Decommission a vessel first.`,
    };
  }

  const hull = getFleetHullById(hullId);
  if (!hull) return { state, success: false, message: 'Unknown vessel hull.' };

  let cost = hull.cost;
  let repCost = 0;
  if (method === 'requisitioned') {
    const req = checkFactionRequisitionEligibility(state, hull);
    if (!req.eligible) {
      return { state, success: false, message: req.reason ?? 'Ineligible for faction requisition.' };
    }
    cost = req.cost;
    repCost = 6;
  }

  if (state.credits < cost) {
    return { state, success: false, message: `Requires ${cost.toLocaleString()} credits.` };
  }

  const shipNumber = escorts.length + 1;
  const shipName =
    (customName ?? '').trim() ||
    `${hull.name.split(' ')[0]} Unit ${shipNumber}`;

  const newEscort: FleetEscortShip = {
    id: `esc_${hull.id}_${Date.now().toString(36)}_${shipNumber}`,
    hullId: hull.id,
    name: shipName,
    hullName: hull.name,
    shipClass: hull.shipClass,
    category: hull.category,
    power: hull.escortPower,
    integrity: 100,
    annualUpkeep: Math.round(hull.annualUpkeep * 0.75),
    acquiredVia: method,
    eraAcquired: state.eraId,
  };

  const nextFactionRep =
    repCost > 0
      ? {
          ...state.factionRep,
          [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - repCost, -100, 100),
        }
      : state.factionRep;

  const verb = method === 'requisitioned' ? 'Requisitioned' : 'Purchased';
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    factionRep: nextFactionRep,
    fleetCommand: {
      ...fc,
      escortShips: [...escorts, newEscort],
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_escort',
        'milestone',
        `${verb} ${shipName}`,
        `Assigned ${shipName} (${hull.name}) to ${fc.callsign}'s task force for ${cost.toLocaleString()} cr${repCost > 0 ? ` and ${repCost} faction standing` : ''}.`
      ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: `${verb} ${shipName} (${hull.name}) into your task force.`,
  };
}

export function promoteEscortToFlagship(state: CharacterState, escortId: string): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot reorganize fleet from prison.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'No active fleet command.' };
  const escorts = fc.escortShips ?? [];
  const target = escorts.find((e) => e.id === escortId);
  if (!target) return { state, success: false, message: 'Escort vessel not found.' };
  const targetHull = getFleetHullById(target.hullId);
  if (!targetHull || !targetHull.canBeFlagship) {
    return { state, success: false, message: `${target.hullName} cannot serve as an armada flagship.` };
  }

  const prevFlagshipHull = getFleetHullById(fc.hullId);
  const demotedEscort: FleetEscortShip = {
    id: `esc_prev_${fc.hullId}_${Date.now().toString(36)}`,
    hullId: fc.hullId,
    name: fc.callsign,
    hullName: fc.hullName,
    shipClass: prevFlagshipHull?.shipClass ?? fc.category,
    category: fc.category,
    power: prevFlagshipHull?.escortPower ?? 22,
    integrity: clamp(fc.readiness, 25, 100),
    annualUpkeep: Math.round(fc.annualUpkeep * 0.75),
    acquiredVia: 'purchased',
    eraAcquired: fc.eraCommissioned,
  };

  const nextEscorts = escorts.filter((e) => e.id !== escortId).concat(demotedEscort);
  const nextState: CharacterState = {
    ...state,
    fleetCommand: {
      ...fc,
      hullId: targetHull.id,
      hullName: targetHull.name,
      callsign: target.name,
      category: targetHull.category,
      maxWingmen: targetHull.maxWingmen,
      wingmenCount: Math.min(fc.wingmenCount, targetHull.maxWingmen),
      annualUpkeep: targetHull.annualUpkeep,
      escortShips: nextEscorts,
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_flag_swap',
        'milestone',
        `Flagship Transferred to ${target.name}`,
        `Transferred command pennant from ${fc.callsign} to ${target.name} (${targetHull.name}).`
      ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: `${target.name} is now your active Flagship.`,
  };
}

export function scrapTaskForceEscort(state: CharacterState, escortId: string): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot decommission hulls from prison.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'No active fleet command.' };
  const escorts = fc.escortShips ?? [];
  const target = escorts.find((e) => e.id === escortId);
  if (!target) return { state, success: false, message: 'Escort vessel not found.' };

  const hullDef = getFleetHullById(target.hullId);
  const salvageValue = Math.round(((hullDef?.cost ?? 20000) * 0.42) * (0.5 + 0.5 * (target.integrity / 100)));

  const nextState: CharacterState = {
    ...state,
    credits: state.credits + salvageValue,
    fleetCommand: {
      ...fc,
      escortShips: escorts.filter((e) => e.id !== escortId),
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_scrap',
        'milestone',
        `Decommissioned ${target.name}`,
        `Decommissioned ${target.name} (${target.hullName}) at orbital breakers for +${salvageValue.toLocaleString()} cr.`
      ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: `Decommissioned ${target.name} (+${salvageValue.toLocaleString()} cr salvage).`,
  };
}

export function renameFleetCallsign(state: CharacterState, nextName: string): FleetActionResult {
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };
  const trimmed = nextName.trim().slice(0, 28);
  if (trimmed.length < 2) {
    return { state, success: false, message: 'Enter a callsign of at least 2 characters.' };
  }
  return {
    state: {
      ...state,
      fleetCommand: {
        ...fc,
        callsign: trimmed,
      },
    },
    success: true,
    message: `Flagship callsign updated to ${trimmed}.`,
  };
}
