import { prependChronicle } from '../chronicle/entries';
import type {
  ActiveModularShipBonuses,
  CharacterState,
  GameCatalog,
  ShipModularLoadout,
  ShipModuleCategory,
  ShipReactorFocus,
  ShipShieldModuleDef,
  ShipWeaponModuleDef,
} from '../types';
import { checkStarshipHomeAccess } from '../ageAndRoleGates';
import { ensureFrontierState, getFrontierData, makeChronicle } from './state';

export function getShipWeaponModules(catalog?: GameCatalog): ShipWeaponModuleDef[] {
  return getFrontierData(catalog)?.shipWeaponModules ?? [];
}

export function getShipShieldModules(catalog?: GameCatalog): ShipShieldModuleDef[] {
  return getFrontierData(catalog)?.shipShieldModules ?? [];
}

function resolveModularTargetShipId(
  state: CharacterState,
  requestedShipId?: string | null
): string | null {
  const ownedIds = state.ownedStarshipIds ?? [];
  if (ownedIds.length === 0) return null;
  if (requestedShipId && ownedIds.includes(requestedShipId)) return requestedShipId;
  const frontier = ensureFrontierState(state);
  const loadouts = frontier.modularLoadoutsByShipId ?? {};
  let bestId = ownedIds[0];
  let bestCount = -1;
  for (const sid of ownedIds) {
    const lo = loadouts[sid];
    const count = lo
      ? lo.weaponSlots.filter(Boolean).length + lo.shieldSlots.filter(Boolean).length
      : 0;
    if (count > bestCount) {
      bestCount = count;
      bestId = sid;
    }
  }
  return bestId;
}

export function getShipModularLoadout(
  state: CharacterState,
  shipId?: string | null
): { shipId: string | null } & ShipModularLoadout {
  const targetId = resolveModularTargetShipId(state, shipId);
  const frontier = ensureFrontierState(state);
  const existing = targetId ? frontier.modularLoadoutsByShipId?.[targetId] : undefined;
  return {
    shipId: targetId,
    weaponSlots: existing ? [existing.weaponSlots[0] ?? null, existing.weaponSlots[1] ?? null] : [null, null],
    shieldSlots: existing ? [existing.shieldSlots[0] ?? null, existing.shieldSlots[1] ?? null] : [null, null],
  };
}

export function getActiveModularShipBonuses(
  state: CharacterState,
  catalog?: GameCatalog,
  shipId?: string | null
): ActiveModularShipBonuses {
  const loadout = getShipModularLoadout(state, shipId);
  const weaponCatalog = getShipWeaponModules(catalog);
  const shieldCatalog = getShipShieldModules(catalog);
  const weaponModules = loadout.weaponSlots
    .map((id) => (id ? weaponCatalog.find((w) => w.id === id) ?? null : null))
    .filter((w): w is ShipWeaponModuleDef => Boolean(w));
  const shieldModules = loadout.shieldSlots
    .map((id) => (id ? shieldCatalog.find((s) => s.id === id) ?? null : null))
    .filter((s): s is ShipShieldModuleDef => Boolean(s));

  const totals: ActiveModularShipBonuses = {
    shipId: loadout.shipId,
    weaponModules,
    shieldModules,
    firepowerBonus: 0,
    spaceCombatBonus: 0,
    encounterCombatBonus: 0,
    ionDisableBonusPct: 0,
    hardpointBreachPct: 0,
    fleetPowerBonus: 0,
    shieldCapacityBonus: 0,
    mitigationPct: 0,
    shieldRegenBonusPct: 0,
    hullIntegrityBonus: 0,
    smugglingEvadeBonus: 0,
    encounterChanceDelta: 0,
    heatDeltaOnRun: 0,
    annualHealthDelta: 0,
  };

  for (const w of weaponModules) {
    totals.firepowerBonus += w.firepowerBonus;
    totals.spaceCombatBonus += w.spaceCombatBonus;
    totals.encounterCombatBonus += w.encounterCombatBonus;
    totals.ionDisableBonusPct += w.ionDisableBonusPct;
    totals.hardpointBreachPct += w.hardpointBreachPct;
    totals.fleetPowerBonus += w.fleetPowerBonus;
  }

  for (const s of shieldModules) {
    totals.shieldCapacityBonus += s.shieldCapacityBonus;
    totals.mitigationPct += s.mitigationPct;
    totals.shieldRegenBonusPct += s.shieldRegenBonusPct;
    totals.hullIntegrityBonus += s.hullIntegrityBonus;
    totals.smugglingEvadeBonus += s.smugglingEvadeBonus;
    totals.encounterChanceDelta += s.encounterChanceDelta;
    totals.heatDeltaOnRun += s.heatDeltaOnRun;
    totals.annualHealthDelta += s.annualHealthDelta;
  }

  const frontier = ensureFrontierState(state);
  if ((state.ownedStarshipIds ?? []).length > 0) {
    if (frontier.reactorFocus === 'weapons') {
      totals.firepowerBonus += 4;
      totals.spaceCombatBonus += 3;
      totals.encounterCombatBonus += 5;
    } else if (frontier.reactorFocus === 'shields') {
      totals.shieldCapacityBonus += 10;
      totals.mitigationPct += 3;
      totals.shieldRegenBonusPct += 8;
    } else if (frontier.reactorFocus === 'engines') {
      totals.encounterChanceDelta -= 0.05;
    }
  }

  return totals;
}

export function installShipModularUpgrade(
  state: CharacterState,
  shipId: string,
  category: ShipModuleCategory,
  moduleId: string,
  slotIndex: 0 | 1,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot reconfigure ship hardpoints right now.' };
  }
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  if (!(state.ownedStarshipIds ?? []).includes(shipId)) {
    return {
      state,
      success: false,
      message: 'Purchase a personal starship in the Shipyard before installing modular upgrades.',
    };
  }
  if (slotIndex !== 0 && slotIndex !== 1) {
    return { state, success: false, message: 'Invalid modular bay slot.' };
  }

  const mod =
    category === 'weapon'
      ? getShipWeaponModules(catalog).find((w) => w.id === moduleId)
      : getShipShieldModules(catalog).find((s) => s.id === moduleId);
  if (!mod) {
    return { state, success: false, message: 'Modular starship component not found.' };
  }

  const frontier = ensureFrontierState(state);
  const ownedModules = new Set(frontier.ownedShipModules ?? []);
  const alreadyOwned = ownedModules.has(moduleId);

  if (!alreadyOwned && state.credits < mod.price) {
    return {
      state,
      success: false,
      message: `Need ${mod.price.toLocaleString()} cr to acquire ${mod.name}.`,
    };
  }

  const shipLoadout = frontier.modularLoadoutsByShipId?.[shipId] ?? {
    weaponSlots: [null, null],
    shieldSlots: [null, null],
  };
  const currentSlots: [string | null, string | null] =
    category === 'weapon'
      ? [shipLoadout.weaponSlots[0] ?? null, shipLoadout.weaponSlots[1] ?? null]
      : [shipLoadout.shieldSlots[0] ?? null, shipLoadout.shieldSlots[1] ?? null];

  if (currentSlots[slotIndex] === moduleId) {
    return {
      state,
      success: true,
      message: `${mod.name} is already mounted in ${category === 'weapon' ? 'Weapon' : 'Shield'} Bay ${slotIndex + 1}.`,
    };
  }

  const otherIndex: 0 | 1 = slotIndex === 0 ? 1 : 0;
  const displaced = currentSlots[slotIndex];
  const nextSlots: [string | null, string | null] = [...currentSlots] as [string | null, string | null];
  if (nextSlots[otherIndex] === moduleId) {
    // Move / swap within the two bays cleanly
    nextSlots[otherIndex] = displaced;
  }
  nextSlots[slotIndex] = moduleId;

  const updatedShipLoadout: ShipModularLoadout =
    category === 'weapon'
      ? { weaponSlots: nextSlots, shieldSlots: [shipLoadout.shieldSlots[0] ?? null, shipLoadout.shieldSlots[1] ?? null] }
      : { weaponSlots: [shipLoadout.weaponSlots[0] ?? null, shipLoadout.weaponSlots[1] ?? null], shieldSlots: nextSlots };

  ownedModules.add(moduleId);
  const nextCredits = alreadyOwned ? state.credits : state.credits - mod.price;
  const shipObj = catalog?.starships.find((s) => s.id === shipId);
  const shipLabel = shipObj?.name ?? frontier.flagshipName;
  const bayLabel = `${category === 'weapon' ? 'Weapon' : 'Shield'} Bay ${slotIndex + 1}`;
  const actionVerb = alreadyOwned ? 'Mounted' : 'Purchased & mounted';
  const body = `${actionVerb} ${mod.name} into ${bayLabel} of ${shipLabel} (${mod.effectSummary})${alreadyOwned ? '.' : ` for ${mod.price.toLocaleString()} cr.`}`;

  return {
    state: {
      ...state,
      credits: nextCredits,
      frontier: {
        ...frontier,
        ownedShipModules: Array.from(ownedModules),
        modularLoadoutsByShipId: {
          ...(frontier.modularLoadoutsByShipId ?? {}),
          [shipId]: updatedShipLoadout,
        },
      },
      chronicle: alreadyOwned
        ? state.chronicle
        : prependChronicle(makeChronicle(state, 'ship_module', 'life', `Ship Armory: ${mod.name}`, body), state.chronicle),
    },
    success: true,
    message: body,
  };
}

export function unequipShipModularUpgrade(
  state: CharacterState,
  shipId: string,
  category: ShipModuleCategory,
  slotIndex: 0 | 1,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot reconfigure ship hardpoints right now.' };
  }
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  if (!(state.ownedStarshipIds ?? []).includes(shipId)) {
    return { state, success: false, message: 'You do not own this starship.' };
  }
  const frontier = ensureFrontierState(state);
  const shipLoadout = frontier.modularLoadoutsByShipId?.[shipId];
  if (!shipLoadout) {
    return { state, success: false, message: 'No modules currently mounted in this bay.' };
  }
  const currentSlots: [string | null, string | null] =
    category === 'weapon'
      ? [shipLoadout.weaponSlots[0] ?? null, shipLoadout.weaponSlots[1] ?? null]
      : [shipLoadout.shieldSlots[0] ?? null, shipLoadout.shieldSlots[1] ?? null];
  const mountedId = currentSlots[slotIndex];
  if (!mountedId) {
    return { state, success: false, message: 'Selected bay is already empty.' };
  }

  const nextSlots: [string | null, string | null] = [...currentSlots] as [string | null, string | null];
  nextSlots[slotIndex] = null;

  const updatedShipLoadout: ShipModularLoadout =
    category === 'weapon'
      ? { weaponSlots: nextSlots, shieldSlots: [shipLoadout.shieldSlots[0] ?? null, shipLoadout.shieldSlots[1] ?? null] }
      : { weaponSlots: [shipLoadout.weaponSlots[0] ?? null, shipLoadout.weaponSlots[1] ?? null], shieldSlots: nextSlots };

  const modName =
    (category === 'weapon'
      ? getShipWeaponModules(catalog).find((w) => w.id === mountedId)?.name
      : getShipShieldModules(catalog).find((s) => s.id === mountedId)?.name) ?? mountedId;

  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        modularLoadoutsByShipId: {
          ...(frontier.modularLoadoutsByShipId ?? {}),
          [shipId]: updatedShipLoadout,
        },
      },
    },
    success: true,
    message: `Unmounted ${modName} from ${category === 'weapon' ? 'Weapon' : 'Shield'} Bay ${slotIndex + 1} (stored in your ship armory).`,
  };
}

export function setShipReactorFocus(
  state: CharacterState,
  focus: ShipReactorFocus
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot adjust reactor bus allocation right now.' };
  }
  const gate = checkStarshipHomeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason! };
  }
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return {
      state,
      success: false,
      message: 'Purchase a personal starship before tuning reactor bus allocation.',
    };
  }
  const frontier = ensureFrontierState(state);
  const labelMap: Record<ShipReactorFocus, string> = {
    balanced: 'Balanced Reactor Split (even distribution across all ship buses)',
    weapons: 'Weapons Overcharge (+4 Firepower · +3 Space Combat · +5% Encounter Strike)',
    shields: 'Deflector Grid Focus (+10 Shield Cap · +3% Mitigation · +8% Shield Regen)',
    engines: 'Sublight & Hyper Overdrive (-10% Jump Fuel Fare · -5% Patrol Risk)',
  };
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        reactorFocus: focus,
      },
    },
    success: true,
    message: `Power converter set to ${labelMap[focus]}.`,
  };
}
