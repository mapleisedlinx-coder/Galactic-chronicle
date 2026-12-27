import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { checkFleetCommandAccess } from '../ageAndRoleGates';
import type { CharacterState, FleetLoadoutState, FleetPatrolDirectiveId } from '../types';
import { FLEET_DATA, normalizeFleetLoadouts } from './catalog';
import type { FleetActionResult } from './catalog';
import { computeFleetAggregateModifiers } from './modifiers';

// ============================================================================
// SHIPYARD DRYDOCK: REPAIRS & MODULAR LOADOUTS
// ============================================================================

export function computeFleetRepairCost(state: CharacterState): {
  totalCost: number;
  missingReadiness: number;
  damagedEscorts: number;
  discountPct: number;
} {
  const fc = state.fleetCommand;
  if (!fc) return { totalCost: 0, missingReadiness: 0, damagedEscorts: 0, discountPct: 0 };
  const mods = computeFleetAggregateModifiers(state);
  const missingReadiness = Math.max(0, 100 - fc.readiness);
  const escorts = fc.escortShips ?? [];
  let escortMissingIntegrity = 0;
  let damagedEscorts = 0;
  for (const e of escorts) {
    const miss = Math.max(0, 100 - e.integrity);
    if (miss > 0) {
      damagedEscorts += 1;
      escortMissingIntegrity += miss;
    }
  }
  const rawCost = missingReadiness * 65 + escortMissingIntegrity * 45;
  const totalCost =
    rawCost === 0 ? 0 : Math.max(400, Math.round(rawCost * (1 - mods.repairDiscountPct / 100)));
  return {
    totalCost,
    missingReadiness,
    damagedEscorts,
    discountPct: mods.repairDiscountPct,
  };
}

export function repairFleetDrydock(state: CharacterState): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot authorize drydock repairs from prison.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'No active fleet command.' };

  const quote = computeFleetRepairCost(state);
  if (quote.totalCost <= 0) {
    return { state, success: false, message: 'Flagship and all escort hulls are already at 100% readiness.' };
  }
  if (state.credits < quote.totalCost) {
    return { state, success: false, message: `Drydock overhaul requires ${quote.totalCost.toLocaleString()} cr.` };
  }

  const repairedEscorts = (fc.escortShips ?? []).map((e) => ({ ...e, integrity: 100 }));
  return {
    state: {
      ...state,
      credits: state.credits - quote.totalCost,
      fleetCommand: {
        ...fc,
        readiness: 100,
        escortShips: repairedEscorts,
      },
    },
    success: true,
    message: `Completed drydock overhaul for ${fc.callsign} and task force (-${quote.totalCost.toLocaleString()} cr).`,
  };
}

export function repairSingleEscortHull(state: CharacterState, escortId: string): FleetActionResult {
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'No active fleet command.' };
  const escorts = fc.escortShips ?? [];
  const target = escorts.find((e) => e.id === escortId);
  if (!target) return { state, success: false, message: 'Escort ship not found.' };
  const missing = Math.max(0, 100 - target.integrity);
  if (missing <= 0) return { state, success: false, message: `${target.name} is already at 100% integrity.` };
  const mods = computeFleetAggregateModifiers(state);
  const cost = Math.max(300, Math.round(missing * 45 * (1 - mods.repairDiscountPct / 100)));
  if (state.credits < cost) {
    return { state, success: false, message: `Hull repair requires ${cost.toLocaleString()} cr.` };
  }
  return {
    state: {
      ...state,
      credits: state.credits - cost,
      fleetCommand: {
        ...fc,
        escortShips: escorts.map((e) => (e.id === escortId ? { ...e, integrity: 100 } : e)),
      },
    },
    success: true,
    message: `Restored ${target.name} to 100% hull integrity (-${cost.toLocaleString()} cr).`,
  };
}

export function installFleetLoadout(state: CharacterState, loadoutId: string): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot refit subsystems while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };

  const def = FLEET_DATA.loadouts.find((l) => l.id === loadoutId);
  if (!def) return { state, success: false, message: 'Unknown modular subsystem.' };

  const loadouts = normalizeFleetLoadouts(fc);
  const alreadyOwned = loadouts.ownedIds.includes(def.id);
  const alreadyEquipped = loadouts[def.slot] === def.id;
  if (alreadyEquipped) {
    return { state, success: false, message: `${def.name} is already equipped.` };
  }

  const cost = alreadyOwned ? 0 : def.cost;
  if (state.credits < cost) {
    return { state, success: false, message: `Installing ${def.name} requires ${cost.toLocaleString()} cr.` };
  }

  const nextLoadouts: FleetLoadoutState = {
    ...loadouts,
    [def.slot]: def.id,
    ownedIds: alreadyOwned ? loadouts.ownedIds : [...loadouts.ownedIds, def.id],
  };

  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    fleetCommand: {
      ...fc,
      loadouts: nextLoadouts,
    },
    chronicle: alreadyOwned
      ? state.chronicle
      : prependChronicle(makeChronicle(
            state,
            'fleet_loadout',
            'milestone',
            `Installed ${def.name}`,
            `Outfitted ${fc.callsign} with ${def.name} (${def.summary}) for ${cost.toLocaleString()} cr.`
          ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: alreadyOwned
      ? `Swapped ${def.slot} subsystem to ${def.name}.`
      : `Installed ${def.name} (-${cost.toLocaleString()} cr).`,
  };
}

// ============================================================================
// PASSIVE SECTOR PATROLS
// ============================================================================

export function setFleetPatrolDirective(
  state: CharacterState,
  directiveId: FleetPatrolDirectiveId,
  sectorName?: string
): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot issue fleet orders from prison.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };
  const def = FLEET_DATA.patrolDirectives.find((p) => p.id === directiveId);
  if (!def) return { state, success: false, message: 'Unknown patrol directive.' };
  const targetSector = (sectorName ?? '').trim() || fc.patrol?.sectorName || state.homeworld || 'Local Sector';

  return {
    state: {
      ...state,
      fleetCommand: {
        ...fc,
        patrol: {
          directiveId,
          sectorName: targetSector,
          lastPatrolYear: fc.patrol?.lastPatrolYear,
        },
      },
    },
    success: true,
    message: `Assigned ${fc.callsign} to ${def.name} (${targetSector}).`,
  };
}
