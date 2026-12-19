import { logArrival } from './travelLog';
import frontierContentJson from '../data/frontier_content.json';
import { makeUniqueChronicleId } from './chronicleIds';
import {
  canTakeFreeRoutine,
  markFreeRoutineUsed,
  spendActionPoint,
} from './actionPoints';
import { recordWorldArrivalOnTravel } from './worldStoryEngine';
import type {
  ActiveModularShipBonuses,
  ActivePersonalArcRecord,
  ActiveSmugglingContract,
  AuctionBidderDef,
  CabinAmenityDef,
  CabinAmenityId,
  CharacterState,
  ChronicleEntry,
  EconomyHistoryPoint,
  FleetFormationDef,
  FleetFormationId,
  FrontierCatalogData,
  FrontierChoiceEffects,
  FrontierState,
  GameCatalog,
  HyperlaneRouteDef,
  HyperlaneRouteId,
  HyperspaceEncounterChoiceDef,
  HyperspaceEncounterDef,
  PersonalArcCastSlot,
  PersonalArcChoiceDef,
  PersonalArcTemplateDef,
  PlanetData,
  ShadowRelicDef,
  ShipModularLoadout,
  ShipModuleCategory,
  ShipReactorFocus,
  ShipShieldModuleDef,
  ShipWeaponModuleDef,
} from './types';
import { ensureDailyLifeState, getActiveRoommate, getHobbyMasteryRank } from './dailyLife';
import { computePlanetMarketDemand } from './localMarketDemand';
import {
  AGE_GATES,
  checkPersonalArcAccess,
  checkShadowAuctionAccess,
  checkSmugglingContractAccess,
  checkSoloTravelAccess,
  checkStarshipHomeAccess,
} from './ageAndRoleGates';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';

const DEFAULT_FRONTIER_STATE: FrontierState = {
  flagshipName: 'Starlight Runner',
  cabinAmenityId: null,
  selectedRouteId: 'safe_core',
  selectedFormationId: 'solo_outrider',
  reactorFocus: 'balanced',
  ownedShipModules: [],
  modularLoadoutsByShipId: {},
  lastCrewBanterYear: null,
  lastBanterLine: null,
  pendingTransit: null,
  activeContracts: [],
  completedContractsCount: 0,
  ownedRelicIds: [],
  lastAuctionYear: null,
  activePersonalArcs: [],
  completedPersonalArcIds: [],
  sabaccWins: 0,
  swoopWins: 0,
  economyHistory: [],
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeChronicle(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeUniqueChronicleId(prefix, state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
}

function applyFactionRepDelta(
  factionRep: Record<string, number>,
  factionId: string,
  delta: number
): Record<string, number> {
  if (!delta) return factionRep;
  return {
    ...factionRep,
    [factionId]: clamp((factionRep[factionId] ?? 0) + delta, -100, 100),
  };
}

function getFrontierData(catalog?: GameCatalog): FrontierCatalogData | null {
  return catalog?.frontier ?? (frontierContentJson as FrontierCatalogData);
}

function resolveCurrentPlanet(state: CharacterState, catalog?: GameCatalog): PlanetData | null {
  if (!catalog?.planets?.length) return null;
  return (
    catalog.planets.find((p) => p.id === state.currentPlanetId) ??
    catalog.planets.find((p) => p.name.toLowerCase() === state.homeworld.toLowerCase()) ??
    catalog.planets[0] ??
    null
  );
}

export function ensureFrontierState(state: CharacterState): FrontierState {
  const existing = state.frontier;
  if (!existing) {
    return {
      ...DEFAULT_FRONTIER_STATE,
      activeContracts: [],
      ownedRelicIds: [],
      activePersonalArcs: [],
      completedPersonalArcIds: [],
      economyHistory: [
        {
          year: state.currentYear,
          age: state.age,
          credits: state.credits,
          netAnnual: 0,
        },
      ],
    };
  }
  const normalizedLoadouts: Record<string, ShipModularLoadout> = {};
  if (existing.modularLoadoutsByShipId && typeof existing.modularLoadoutsByShipId === 'object') {
    for (const [sid, raw] of Object.entries(existing.modularLoadoutsByShipId)) {
      if (!raw || typeof raw !== 'object') continue;
      const w = Array.isArray(raw.weaponSlots) ? raw.weaponSlots : [null, null];
      const s = Array.isArray(raw.shieldSlots) ? raw.shieldSlots : [null, null];
      normalizedLoadouts[sid] = {
        weaponSlots: [w[0] ?? null, w[1] ?? null],
        shieldSlots: [s[0] ?? null, s[1] ?? null],
      };
    }
  }
  return {
    flagshipName: existing.flagshipName?.trim() || DEFAULT_FRONTIER_STATE.flagshipName,
    cabinAmenityId: existing.cabinAmenityId ?? null,
    selectedRouteId: existing.selectedRouteId ?? 'safe_core',
    selectedFormationId: existing.selectedFormationId ?? 'solo_outrider',
    reactorFocus:
      existing.reactorFocus === 'weapons' ||
      existing.reactorFocus === 'shields' ||
      existing.reactorFocus === 'engines'
        ? existing.reactorFocus
        : 'balanced',
    ownedShipModules: Array.isArray(existing.ownedShipModules) ? existing.ownedShipModules : [],
    modularLoadoutsByShipId: normalizedLoadouts,
    lastCrewBanterYear: existing.lastCrewBanterYear ?? null,
    lastBanterLine: existing.lastBanterLine ?? null,
    pendingTransit: existing.pendingTransit ?? null,
    activeContracts: Array.isArray(existing.activeContracts) ? existing.activeContracts : [],
    completedContractsCount: existing.completedContractsCount ?? 0,
    ownedRelicIds: Array.isArray(existing.ownedRelicIds) ? existing.ownedRelicIds : [],
    lastAuctionYear: existing.lastAuctionYear ?? null,
    activePersonalArcs: Array.isArray(existing.activePersonalArcs)
      ? existing.activePersonalArcs
      : [],
    completedPersonalArcIds: Array.isArray(existing.completedPersonalArcIds)
      ? existing.completedPersonalArcIds
      : [],
    sabaccWins: existing.sabaccWins ?? 0,
    swoopWins: existing.swoopWins ?? 0,
    economyHistory:
      Array.isArray(existing.economyHistory) && existing.economyHistory.length > 0
        ? existing.economyHistory
        : [
            {
              year: state.currentYear,
              age: state.age,
              credits: state.credits,
              netAnnual: 0,
            },
          ],
  };
}

export function getCabinAmenities(catalog?: GameCatalog): CabinAmenityDef[] {
  return getFrontierData(catalog)?.cabinAmenities ?? [];
}

export function getHyperlaneRoutes(catalog?: GameCatalog): HyperlaneRouteDef[] {
  return getFrontierData(catalog)?.routeProfiles ?? [];
}

export function getFleetFormations(catalog?: GameCatalog): FleetFormationDef[] {
  return getFrontierData(catalog)?.fleetFormations ?? [];
}

export function computeFleetComplementCount(state: CharacterState): number {
  const ownedShips = (state.ownedStarshipIds ?? []).length;
  const fc = state.fleetCommand;
  const commissionedUnits = fc
    ? 1 + Math.max(0, fc.wingmenCount ?? 0) + (fc.escortShips?.length ?? 0)
    : 0;
  return ownedShips + commissionedUnits;
}

export function isFleetFormationUnlocked(
  state: CharacterState,
  formation: FleetFormationDef
): { unlocked: boolean; reason?: string } {
  const fleetUnits = computeFleetComplementCount(state);
  if (fleetUnits < formation.minFleetUnits) {
    return {
      unlocked: false,
      reason: `Requires ${formation.minFleetUnits}+ fleet vessels/wingmen (currently ${fleetUnits}).`,
    };
  }
  if (
    formation.requiresCapitalFlagship &&
    state.fleetCommand?.category !== 'capital_flagship' &&
    fleetUnits < formation.minFleetUnits + 1
  ) {
    return {
      unlocked: false,
      reason: `Requires a Capital Flagship or ${formation.minFleetUnits + 1}+ vessels.`,
    };
  }
  return { unlocked: true };
}

export function getActiveFleetFormation(
  state: CharacterState,
  catalog?: GameCatalog
): FleetFormationDef | null {
  const formations = getFleetFormations(catalog);
  if (formations.length === 0) return null;
  const fleetUnits = computeFleetComplementCount(state);
  if (fleetUnits <= 0) return null;
  const frontier = ensureFrontierState(state);
  const chosen = formations.find((f) => f.id === frontier.selectedFormationId);
  if (chosen && isFleetFormationUnlocked(state, chosen).unlocked) {
    return chosen;
  }
  return formations.find((f) => isFleetFormationUnlocked(state, f).unlocked) ?? formations[0];
}

export interface ActiveFleetFormationBonuses {
  formation: FleetFormationDef | null;
  fleetUnits: number;
  fleetCombatPowerBonus: number;
  readinessDrainMultiplier: number;
  fleetRewardMultiplier: number;
  fuelFareMultiplier: number;
  encounterChanceDelta: number;
  smugglingPayoutBonusPct: number;
  smugglingEvadeBonus: number;
  transitCombatBonus: number;
  transitDiplomacyBonus: number;
  transitManeuverBonus: number;
  heatDeltaOnRun: number;
}

export function getActiveFleetFormationBonuses(
  state: CharacterState,
  catalog?: GameCatalog
): ActiveFleetFormationBonuses {
  const fleetUnits = computeFleetComplementCount(state);
  const formation = getActiveFleetFormation(state, catalog);
  if (!formation) {
    return {
      formation: null,
      fleetUnits,
      fleetCombatPowerBonus: 0,
      readinessDrainMultiplier: 1,
      fleetRewardMultiplier: 1,
      fuelFareMultiplier: 1,
      encounterChanceDelta: 0,
      smugglingPayoutBonusPct: 0,
      smugglingEvadeBonus: 0,
      transitCombatBonus: 0,
      transitDiplomacyBonus: 0,
      transitManeuverBonus: 0,
      heatDeltaOnRun: 0,
    };
  }
  return {
    formation,
    fleetUnits,
    fleetCombatPowerBonus: formation.fleetCombatPowerBonus,
    readinessDrainMultiplier: formation.readinessDrainMultiplier,
    fleetRewardMultiplier: formation.fleetRewardMultiplier,
    fuelFareMultiplier: formation.fuelFareMultiplier,
    encounterChanceDelta: formation.encounterChanceDelta,
    smugglingPayoutBonusPct: formation.smugglingPayoutBonusPct,
    smugglingEvadeBonus: formation.smugglingEvadeBonus,
    transitCombatBonus: formation.transitCombatBonus,
    transitDiplomacyBonus: formation.transitDiplomacyBonus,
    transitManeuverBonus: formation.transitManeuverBonus,
    heatDeltaOnRun: formation.heatDeltaOnRun,
  };
}

export function getShadowRelics(catalog?: GameCatalog): ShadowRelicDef[] {
  return getFrontierData(catalog)?.shadowRelics ?? [];
}

export function getAuctionBidders(catalog?: GameCatalog): AuctionBidderDef[] {
  return getFrontierData(catalog)?.auctionBidders ?? [];
}

export function getPersonalArcTemplates(catalog?: GameCatalog): PersonalArcTemplateDef[] {
  return getFrontierData(catalog)?.personalArcTemplates ?? [];
}

export function getActiveCabinAmenity(
  state: CharacterState,
  catalog?: GameCatalog
): CabinAmenityDef | null {
  const frontier = ensureFrontierState(state);
  if (!frontier.cabinAmenityId) return null;
  return getCabinAmenities(catalog).find((a) => a.id === frontier.cabinAmenityId) ?? null;
}

export function getMaxActiveContracts(state: CharacterState, catalog?: GameCatalog): number {
  const amenity = getActiveCabinAmenity(state, catalog);
  return 2 + (amenity?.cargoBonus ?? 0);
}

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
        : [
            makeChronicle(state, 'ship_module', 'life', `Ship Armory: ${mod.name}`, body),
            ...state.chronicle,
          ].slice(0, 120),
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
      chronicle: [
        makeChronicle(state, 'ship_cabin', 'life', `Ship Quarters: ${amenity.name}`, body),
        ...state.chronicle,
      ].slice(0, 120),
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
      chronicle: [
        makeChronicle(
          state,
          'crew_lounge',
          'life',
          `Aboard ${frontier.flagshipName}`,
          `${banter} (+${moraleGain} Morale)`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    },
    success: true,
    message: `${banter} (+${moraleGain} Morale)`,
  };
}

// ============================================================================
// 2. SMUGGLING & FREIGHT CONTRACTS (PRICED BY LOCAL MARKET DEMAND)
// ============================================================================

export function getAvailableSmugglingContracts(
  state: CharacterState,
  catalog: GameCatalog
): ActiveSmugglingContract[] {
  const data = getFrontierData(catalog);
  const origin = resolveCurrentPlanet(state, catalog);
  if (!data || !origin || catalog.planets.length < 2) return [];

  const candidates = catalog.planets.filter((p) => p.id !== origin.id);
  const seed = hashSeed(`${state.id}:${origin.id}:${state.currentYear}:contracts`);
  const contracts: ActiveSmugglingContract[] = [];
  const usedDestIds = new Set<string>();

  for (let i = 0; i < Math.min(4, data.smugglingTemplates.length); i += 1) {
    const tpl = data.smugglingTemplates[(seed + i * 3) % data.smugglingTemplates.length];
    let dest = candidates[(seed + i * 11 + 5) % candidates.length];
    if (usedDestIds.has(dest.id)) {
      dest = candidates[(seed + i * 17 + 9) % candidates.length];
    }
    usedDestIds.add(dest.id);

    const demand = computePlanetMarketDemand(dest, state, catalog);
    const marketMult = demand.venueMultipliers[tpl.venueSynergy] ?? demand.overallMultiplier;
    const regionMultiplier =
      dest.region === origin.region ? 1.0 : dest.region === 'Unknown Regions' ? 1.38 : 1.18;
    const payout = Math.round(tpl.basePayout * marketMult * regionMultiplier);

    contracts.push({
      id: `ct_${origin.id}_${dest.id}_${tpl.id}_${state.currentYear}`,
      templateId: tpl.id,
      cargoName: tpl.cargoName,
      isContraband: tpl.isContraband,
      venueSynergy: tpl.venueSynergy,
      originPlanetId: origin.id,
      originPlanetName: origin.name,
      destinationPlanetId: dest.id,
      destinationPlanetName: dest.name,
      payoutCredits: payout,
      marketMultiplier: Number(marketMult.toFixed(2)),
      heatOnComplete: tpl.heatOnComplete,
      acceptedYear: state.currentYear,
      expiresYear: state.currentYear + 4,
    });
  }

  return contracts;
}

export function acceptSmugglingContract(
  state: CharacterState,
  contract: ActiveSmugglingContract,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot sign freight manifests while detained.' };
  }
  const contractGate = checkSmugglingContractAccess(state, contract.isContraband);
  if (!contractGate.allowed) {
    return { state, success: false, message: contractGate.reason! };
  }
  if (contract.isContraband && (state.ownedStarshipIds ?? []).length === 0) {
    return {
      state,
      success: false,
      message: 'Contraband smuggling runs require owning a personal starship.',
    };
  }
  const frontier = ensureFrontierState(state);
  const maxSlots = getMaxActiveContracts(state, catalog);
  if (frontier.activeContracts.length >= maxSlots) {
    return {
      state,
      success: false,
      message: `Cargo manifest full (${maxSlots}/${maxSlots} active contracts). Deliver or abandon one first.`,
    };
  }
  if (frontier.activeContracts.some((c) => c.id === contract.id)) {
    return { state, success: false, message: 'Manifest already loaded into your hold.' };
  }

  const msg = `Loaded ${contract.cargoName} bound for ${contract.destinationPlanetName} (${contract.payoutCredits.toLocaleString()} cr payout).`;
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        activeContracts: [...frontier.activeContracts, contract],
      },
      chronicle: [
        makeChronicle(
          state,
          'contract_sign',
          contract.isContraband ? 'warning' : 'life',
          `${contract.isContraband ? 'Smuggling Run' : 'Freight Manifest'}: ${contract.destinationPlanetName}`,
          msg
        ),
        ...state.chronicle,
      ].slice(0, 120),
    },
    success: true,
    message: msg,
  };
}

export function abandonSmugglingContract(
  state: CharacterState,
  contractId: string
): { state: CharacterState; success: boolean; message: string } {
  const frontier = ensureFrontierState(state);
  const found = frontier.activeContracts.find((c) => c.id === contractId);
  if (!found) {
    return { state, success: false, message: 'Contract not found.' };
  }
  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        activeContracts: frontier.activeContracts.filter((c) => c.id !== contractId),
      },
    },
    success: true,
    message: `Jettisoned contract for ${found.cargoName} (${found.destinationPlanetName}).`,
  };
}

export function settleArrivingSmugglingContracts(
  state: CharacterState,
  destinationPlanetId: string,
  routeId: HyperlaneRouteId,
  catalog?: GameCatalog
): { state: CharacterState; deliveredCount: number; totalEarned: number; summaryNote: string } {
  const frontier = ensureFrontierState(state);
  const matching = frontier.activeContracts.filter(
    (c) => c.destinationPlanetId === destinationPlanetId
  );
  if (matching.length === 0) {
    return { state, deliveredCount: 0, totalEarned: 0, summaryNote: '' };
  }

  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const ownedVenues = state.ownedVenues ?? [];
  const hasSmugglingBaffles = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
  );

  let totalEarned = 0;
  let totalHeat = 0;
  const notes: string[] = [];

  for (const c of matching) {
    let mult = 1;
    if (c.isContraband && route) {
      mult += route.smugglingBonusPct / 100;
    }
    if (c.isContraband && amenity?.id === 'smuggler_hold') {
      mult += 0.12;
    }
    if (c.isContraband && hasSmugglingBaffles) {
      mult += 0.1;
    }
    if (formationBonuses.smugglingPayoutBonusPct > 0) {
      mult += formationBonuses.smugglingPayoutBonusPct / 100;
    }
    const venueMatch = ownedVenues.some(
      (v) =>
        (v.planet === c.destinationPlanetName || v.planet === destinationPlanetId) &&
        v.typeId === c.venueSynergy
    );
    if (venueMatch) {
      mult += 0.2;
    }
    const earned = Math.round(c.payoutCredits * mult);
    totalEarned += earned;
    let contractHeat =
      c.isContraband && hasSmugglingBaffles
        ? Math.max(0, c.heatOnComplete - 2)
        : c.heatOnComplete;
    if (formationBonuses.heatDeltaOnRun !== 0) {
      contractHeat = Math.max(0, contractHeat + formationBonuses.heatDeltaOnRun);
    }
    totalHeat += contractHeat;
    notes.push(
      `${c.cargoName} (+${earned.toLocaleString()} cr${venueMatch ? ' · Venue Synergy' : ''})`
    );
  }

  const remaining = frontier.activeContracts.filter(
    (c) => c.destinationPlanetId !== destinationPlanetId
  );
  const summaryNote = `Delivered ${notes.join('; ')}.`;

  return {
    state: {
      ...state,
      credits: state.credits + totalEarned,
      peakCredits: Math.max(state.peakCredits, state.credits + totalEarned),
      galactic_heat: clamp(state.galactic_heat + totalHeat, 0, 100),
      frontier: {
        ...frontier,
        activeContracts: remaining,
        completedContractsCount: frontier.completedContractsCount + matching.length,
      },
      chronicle: [
        makeChronicle(
          state,
          'contract_deliver',
          'milestone',
          `Cargo Delivered on ${matching[0].destinationPlanetName}`,
          summaryNote
        ),
        ...state.chronicle,
      ].slice(0, 120),
    },
    deliveredCount: matching.length,
    totalEarned,
    summaryNote,
  };
}

// ============================================================================
// 3. INTERACTIVE HYPERSPACE VOYAGES & ENCOUNTERS
// ============================================================================

export function computeRouteAdjustedFare(
  baseFare: number,
  state: CharacterState,
  routeId: HyperlaneRouteId,
  catalog?: GameCatalog
): number {
  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const routeMult = route?.fareMultiplier ?? 1;
  const tinkerDiscount = amenity?.id === 'tinker_bench' ? 0.85 : 1;
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );
  const coilsDiscount = hasCoaxiumCoils ? 0.85 : 1;
  const engineFocusDiscount =
    (state.ownedStarshipIds ?? []).length > 0 && ensureFrontierState(state).reactorFocus === 'engines'
      ? 0.9
      : 1;
  return Math.max(
    0,
    Math.round(
      baseFare *
        routeMult *
        tinkerDiscount *
        coilsDiscount *
        engineFocusDiscount *
        formationBonuses.fuelFareMultiplier
    )
  );
}

export interface ResolvedHyperspaceEncounterView {
  encounterId: string;
  title: string;
  category: HyperspaceEncounterDef['category'];
  destinationPlanetId: string;
  destinationPlanetName: string;
  routeName: string;
  prompt: string;
  hasContraband: boolean;
  choices: Array<
    HyperspaceEncounterChoiceDef & {
      checkChancePct: number | null;
      canAfford: boolean;
    }
  >;
}

export function initiateHyperspaceVoyage(
  state: CharacterState,
  destinationPlanetId: string,
  baseFare: number,
  routeId: HyperlaneRouteId,
  catalog: GameCatalog,
  rng: () => number = Math.random
): {
  state: CharacterState;
  success: boolean;
  triggeredEncounter: boolean;
  message: string;
} {
  if (!state.alive || state.prison) {
    return { state, success: false, triggeredEncounter: false, message: 'Cannot enter hyperspace right now.' };
  }
  const travelGate = checkSoloTravelAccess(state.age);
  if (!travelGate.allowed) {
    return { state, success: false, triggeredEncounter: false, message: travelGate.reason! };
  }
  const dest = catalog.planets.find((p) => p.id === destinationPlanetId);
  if (!dest) {
    return { state, success: false, triggeredEncounter: false, message: 'Destination world not found.' };
  }
  if (state.currentPlanetId === dest.id) {
    return { state, success: false, triggeredEncounter: false, message: `Already stationed on ${dest.name}.` };
  }

  const fare = computeRouteAdjustedFare(baseFare, state, routeId, catalog);
  if (state.credits < fare) {
    return {
      state,
      success: false,
      triggeredEncounter: false,
      message: `Need ${fare.toLocaleString()} credits for ${dest.name} passage.`,
    };
  }

  const travelCheck = canTakeFreeRoutine(state, 'travel');
  if (!travelCheck.allowed) {
    return {
      state,
      success: false,
      triggeredEncounter: false,
      message: travelCheck.message ?? 'Need 1 AP for an additional voyage this year.',
    };
  }
  const travelApCost = travelCheck.costAp;
  const postApState =
    travelApCost > 0
      ? spendActionPoint(state, 'hyperspace_voyage', travelApCost).state
      : markFreeRoutineUsed(state, 'travel');
  const travelTag = travelApCost === 0 ? 'Free Annual Voyage · 0 AP' : 'Extra Voyage · 1 AP';

  const frontier = ensureFrontierState(state);
  const route = getHyperlaneRoutes(catalog).find((r) => r.id === routeId);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const modularBonuses = getActiveModularShipBonuses(state, catalog);
  const hasContraband = frontier.activeContracts.some((c) => c.isContraband);
  const hasSmugglingBaffles = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
  );
  const data = getFrontierData(catalog);
  const eligibleEncounters = (data?.hyperspaceEncounters ?? []).filter((enc) =>
    enc.routes.includes(routeId)
  );

  const chance = clamp(
    Math.round(
      ((route?.encounterChance ?? 0.3) +
        formationBonuses.encounterChanceDelta +
        modularBonuses.encounterChanceDelta +
        (hasContraband ? (hasSmugglingBaffles ? 0.05 : 0.15) : 0)) *
        100
    ),
    5,
    95
  ) / 100;

  if (eligibleEncounters.length > 0 && rng() < chance) {
    const picked = eligibleEncounters[Math.floor(rng() * eligibleEncounters.length) % eligibleEncounters.length];
    return {
      state: {
        ...postApState,
        credits: state.credits - fare,
        frontier: {
          ...frontier,
          selectedRouteId: routeId,
          pendingTransit: {
            destinationPlanetId: dest.id,
            destinationPlanetName: dest.name,
            routeId,
            encounterId: picked.id,
            fareCredits: fare,
            hasContraband,
          },
        },
      },
      success: true,
      triggeredEncounter: true,
      message: `Hyperspace alert en route to ${dest.name}: ${picked.title}! (${travelTag})`,
    };
  }

  // Smooth jump -> arrive immediately & settle any contracts
  const worldArrival = recordWorldArrivalOnTravel(state, dest.id, catalog);
  let nextState: CharacterState = {
    ...postApState,
    currentPlanetId: dest.id,
    expansionState: logArrival(postApState, dest.id, catalog),
    credits: state.credits - fare,
    galactic_heat: clamp(
      state.galactic_heat +
        (route?.heatDeltaOnRun ?? 0) +
        formationBonuses.heatDeltaOnRun +
        modularBonuses.heatDeltaOnRun,
      0,
      100
    ),
    stats: { ...state.stats, morale: clamp(state.stats.morale + 3, 0, 100) },
    worldStory: worldArrival.worldStory,
    frontier: {
      ...frontier,
      selectedRouteId: routeId,
      pendingTransit: null,
    },
    chronicle: [
      makeChronicle(
        state,
        'travel_route',
        'life',
        `Hyperspace Arrival: ${dest.name}`,
        `Flew ${frontier.flagshipName} along the ${route?.name ?? 'hyperlanes'} to ${dest.name} (-${fare.toLocaleString()} cr · ${travelTag}). ${worldArrival.returnProse}`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  const settled = settleArrivingSmugglingContracts(nextState, dest.id, routeId, catalog);
  nextState = settled.state;
  const msg =
    settled.deliveredCount > 0
      ? `Arrived on ${dest.name} (-${fare.toLocaleString()} cr · ${travelTag}). ${settled.summaryNote}`
      : `Smooth jump to ${dest.name} via ${route?.name ?? 'hyperlanes'} (-${fare.toLocaleString()} cr · ${travelTag}).`;

  return {
    state: nextState,
    success: true,
    triggeredEncounter: false,
    message: msg,
  };
}

export function getActiveHyperspaceEncounterView(
  state: CharacterState,
  catalog?: GameCatalog
): ResolvedHyperspaceEncounterView | null {
  const frontier = ensureFrontierState(state);
  const pending = frontier.pendingTransit;
  if (!pending) return null;
  const data = getFrontierData(catalog);
  const enc = data?.hyperspaceEncounters.find((e) => e.id === pending.encounterId);
  if (!enc) return null;

  const route = data?.routeProfiles.find((r) => r.id === pending.routeId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const formationBonuses = getActiveFleetFormationBonuses(state, catalog);
  const hasAstrolabe = frontier.ownedRelicIds.includes('relic_rakata_astrolabe');
  const crewList = state.shipCrew ?? [];
  const crewName = crewList[0]?.name ?? getActiveRoommate(state)?.name ?? 'your co-pilot';
  const crewBonus = Math.min(12, crewList.length * 4);
  const checkBonuses = getLoadoutCheckBonuses(state);
  const hasSmugglingBaffles = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
  );
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );
  const hasQuadTurrets = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('quad_turrets')
  );
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );

  const interp = (txt: string) =>
    txt
      .replace(/\{ship\}/g, frontier.flagshipName)
      .replace(/\{planet\}/g, pending.destinationPlanetName)
      .replace(/\{crew\}/g, crewName);

  return {
    encounterId: enc.id,
    title: interp(enc.title),
    category: enc.category,
    destinationPlanetId: pending.destinationPlanetId,
    destinationPlanetName: pending.destinationPlanetName,
    routeName: route?.name ?? pending.routeId,
    prompt: interp(enc.prompt),
    hasContraband: pending.hasContraband,
    choices: enc.choices.map((choice) => {
      let checkChancePct: number | null = null;
      if (choice.statCheck) {
        const statKey = choice.statCheck.stat;
        const statVal =
          (state.stats[statKey] ?? 30) +
          checkBonuses.all +
          (statKey === 'combat'
            ? checkBonuses.combat
            : statKey === 'intellect'
              ? checkBonuses.intellect
              : statKey === 'charisma'
                ? checkBonuses.charisma
                : 0);
        const modularBonuses = getActiveModularShipBonuses(state, catalog);
        let bonus = crewBonus;
        if (choice.usesSmugglerHold) {
          bonus +=
            (amenity?.smugglingEvadeBonus ?? 0) +
            (hasSmugglingBaffles ? 12 : 0) +
            formationBonuses.smugglingEvadeBonus +
            modularBonuses.smugglingEvadeBonus;
        }
        if (choice.usesDiplomacy) {
          bonus += (amenity?.transitDiplomacyBonus ?? 0) + formationBonuses.transitDiplomacyBonus;
        }
        if (statKey === 'intellect' && hasAstrolabe) bonus += 10;
        if (statKey === 'intellect' && amenity?.id === 'tinker_bench') bonus += 10;
        if (statKey === 'intellect' && hasCoaxiumCoils) bonus += 10;
        if (statKey === 'intellect') bonus += formationBonuses.transitManeuverBonus;
        if (statKey === 'combat' && hasDeflectorPlating) bonus += 8;
        if (statKey === 'combat' && hasQuadTurrets) bonus += 10;
        if (statKey === 'combat') bonus += formationBonuses.transitCombatBonus + modularBonuses.encounterCombatBonus;
        checkChancePct = clamp(54 + (statVal - choice.statCheck.threshold) * 2 + bonus, 20, 96);
      }
      return {
        ...choice,
        label: interp(choice.label),
        successText: interp(choice.successText),
        failText: interp(choice.failText),
        checkChancePct,
        canAfford: !choice.costCredits || state.credits >= choice.costCredits,
      };
    }),
  };
}

function applyFrontierEffects(
  state: CharacterState,
  effects: FrontierChoiceEffects,
  npcId?: string
): { state: CharacterState; deltaTags: string[] } {
  const deltaTags: string[] = [];
  let credits = state.credits;
  let factionRep = state.factionRep;
  let heat = state.galactic_heat;
  let relationships = state.relationships;
  const amenity = getActiveCabinAmenity(state);
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );

  if (effects.credits) {
    credits = Math.max(0, credits + effects.credits);
    deltaTags.push(`${effects.credits > 0 ? '+' : ''}${effects.credits} cr`);
  }
  const statMods: Record<string, number> = {};
  if (effects.health) {
    let adjustedHealth = effects.health;
    if (adjustedHealth < 0 && amenity?.id === 'bacta_bunk') {
      adjustedHealth = Math.ceil(adjustedHealth * 0.5);
    }
    if (adjustedHealth < 0 && hasDeflectorPlating) {
      adjustedHealth = Math.ceil(adjustedHealth * 0.6);
    }
    statMods.health = adjustedHealth;
    deltaTags.push(`${adjustedHealth > 0 ? '+' : ''}${adjustedHealth} Health`);
  }
  if (effects.morale) {
    statMods.morale = effects.morale;
    deltaTags.push(`${effects.morale > 0 ? '+' : ''}${effects.morale} Morale`);
  }
  if (effects.intellect) {
    statMods.intellect = effects.intellect;
    deltaTags.push(`${effects.intellect > 0 ? '+' : ''}${effects.intellect} Intellect`);
  }
  if (effects.combat) {
    statMods.combat = effects.combat;
    deltaTags.push(`${effects.combat > 0 ? '+' : ''}${effects.combat} Combat`);
  }
  if (effects.charisma) {
    statMods.charisma = effects.charisma;
    deltaTags.push(`${effects.charisma > 0 ? '+' : ''}${effects.charisma} Charisma`);
  }
  if (effects.reputation) {
    factionRep = applyFactionRepDelta(factionRep, state.factionId, effects.reputation);
    deltaTags.push(`${effects.reputation > 0 ? '+' : ''}${effects.reputation} Rep`);
  }
  if (effects.heat) {
    heat = clamp(heat + effects.heat, 0, 100);
    deltaTags.push(`${effects.heat > 0 ? '+' : ''}${effects.heat} Heat`);
  }
  if (effects.npcAffinity && npcId) {
    relationships = relationships.map((r) =>
      r.id === npcId ? { ...r, affinity: clamp(r.affinity + effects.npcAffinity!, 0, 100) } : r
    );
    deltaTags.push(`+${effects.npcAffinity} Bond`);
  }

  const scaled = applyScaledStatMods(state, statMods);

  return {
    state: {
      ...state,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      factionRep,
      galactic_heat: heat,
      stats: {
        ...scaled.stats,
        health: Math.max(1, scaled.stats.health),
      },
      statProgress: scaled.statProgress,
      relationships,
    },
    deltaTags,
  };
}

export function resolveHyperspaceEncounter(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; passed: boolean; message: string } {
  const view = getActiveHyperspaceEncounterView(state, catalog);
  const frontier = ensureFrontierState(state);
  const pending = frontier.pendingTransit;
  if (!view || !pending) {
    return { state, success: false, passed: false, message: 'No active hyperspace encounter.' };
  }
  const choice = view.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, passed: false, message: 'Choice not found.' };
  }
  if (choice.costCredits && state.credits < choice.costCredits) {
    return {
      state,
      success: false,
      passed: false,
      message: `Need ${choice.costCredits} credits for this choice.`,
    };
  }

  let workingState: CharacterState = choice.costCredits
    ? { ...state, credits: state.credits - choice.costCredits }
    : state;

  const passed =
    choice.checkChancePct === null ? true : rng() * 100 < choice.checkChancePct;
  const effects = passed ? choice.successEffects : choice.failEffects;
  const applied = applyFrontierEffects(workingState, effects);
  workingState = applied.state;

  const narrative = passed ? choice.successText : choice.failText;
  const deltaStr = applied.deltaTags.length > 0 ? ` (${applied.deltaTags.join(' · ')})` : '';
  const encounterSummary = `${narrative}${deltaStr}`;

  const worldArrival = recordWorldArrivalOnTravel(workingState, pending.destinationPlanetId, catalog);
  workingState = {
    ...workingState,
    currentPlanetId: pending.destinationPlanetId,
    expansionState: logArrival(workingState, pending.destinationPlanetId, catalog),
    worldStory: worldArrival.worldStory,
    frontier: {
      ...ensureFrontierState(workingState),
      pendingTransit: null,
    },
    chronicle: [
      makeChronicle(
        workingState,
        'hyperspace_enc',
        passed ? 'life' : 'career',
        `In Transit to ${pending.destinationPlanetName}: ${view.title}`,
        `${encounterSummary} ${worldArrival.returnProse}`
      ),
      ...workingState.chronicle,
    ].slice(0, 120),
  };

  const settled = settleArrivingSmugglingContracts(
    workingState,
    pending.destinationPlanetId,
    pending.routeId,
    catalog
  );
  workingState = settled.state;

  const fullMessage =
    settled.deliveredCount > 0
      ? `${encounterSummary} ${settled.summaryNote}`
      : encounterSummary;

  return {
    state: workingState,
    success: true,
    passed,
    message: fullMessage,
  };
}

// ============================================================================
// 4. SHADOW RELIC AUCTION HOUSE
// ============================================================================

export function getSeasonalAuctionLot(
  state: CharacterState,
  catalog?: GameCatalog
): {
  relic: ShadowRelicDef;
  bidders: [AuctionBidderDef, AuctionBidderDef];
  alreadyParticipatedThisYear: boolean;
} | null {
  const relics = getShadowRelics(catalog);
  const bidders = getAuctionBidders(catalog);
  if (relics.length === 0 || bidders.length < 2) return null;

  const frontier = ensureFrontierState(state);
  const unowned = relics.filter((r) => !frontier.ownedRelicIds.includes(r.id));
  if (unowned.length === 0) return null;

  const seed = hashSeed(`${state.id}:${state.currentYear}:shadow_auction`);
  const relic = unowned[seed % unowned.length];
  const b1 = bidders[seed % bidders.length];
  const b2 = bidders[(seed + 1 + (seed % (bidders.length - 1))) % bidders.length];

  return {
    relic,
    bidders: [b1, b2],
    alreadyParticipatedThisYear: frontier.lastAuctionYear === state.currentYear,
  };
}

export function commitShadowAuctionOutcome(
  state: CharacterState,
  relicId: string,
  finalBid: number,
  won: boolean,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const auctionGate = checkShadowAuctionAccess(state.age);
  if (!auctionGate.allowed) {
    return { state, success: false, message: auctionGate.reason! };
  }
  const frontier = ensureFrontierState(state);
  const relic = getShadowRelics(catalog).find((r) => r.id === relicId);
  if (!relic) {
    return { state, success: false, message: 'Relic lot not found.' };
  }

  if (!won) {
    const msg = `Stepped back from the Shadow Auction for ${relic.name} at ${finalBid.toLocaleString()} cr.`;
    return {
      state: {
        ...state,
        frontier: {
          ...frontier,
          lastAuctionYear: state.currentYear,
        },
        chronicle: [
          makeChronicle(state, 'auction_pass', 'life', `Shadow Auction: ${relic.name}`, msg),
          ...state.chronicle,
        ].slice(0, 120),
      },
      success: true,
      message: msg,
    };
  }

  if (state.credits < finalBid) {
    return { state, success: false, message: `Need ${finalBid.toLocaleString()} credits to settle your winning bid.` };
  }

  const nextStats = { ...state.stats };
  if (relic.statBonus.combat) nextStats.combat = clamp(nextStats.combat + relic.statBonus.combat, 0, 100);
  if (relic.statBonus.intellect) nextStats.intellect = clamp(nextStats.intellect + relic.statBonus.intellect, 0, 100);
  if (relic.statBonus.charisma) nextStats.charisma = clamp(nextStats.charisma + relic.statBonus.charisma, 0, 100);
  if (relic.statBonus.morale) nextStats.morale = clamp(nextStats.morale + relic.statBonus.morale, 0, 100);

  let nextForceLevel = state.forceLevel;
  if (relic.id === 'relic_ilum_kyber_shard' && state.forceSensitive) {
    nextForceLevel = clamp(nextForceLevel + 6, 0, 100);
  }

  const body = `Won ${relic.name} at the Shadow Relic Auction for ${finalBid.toLocaleString()} cr! (${relic.bonusSummary})`;
  return {
    state: {
      ...state,
      credits: state.credits - finalBid,
      stats: nextStats,
      forceLevel: nextForceLevel,
      factionRep: applyFactionRepDelta(state.factionRep, state.factionId, 4),
      frontier: {
        ...frontier,
        ownedRelicIds: Array.from(new Set([...frontier.ownedRelicIds, relic.id])),
        lastAuctionYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'auction_win', 'milestone', `Relic Acquired: ${relic.name}`, body),
        ...state.chronicle,
      ].slice(0, 120),
    },
    success: true,
    message: body,
  };
}

// ============================================================================
// 5. MULTI-YEAR PERSONAL & FAMILY STORY ARCS (REAL-CAST NPCs)
// ============================================================================

function findCastNpcForSlot(
  state: CharacterState,
  slot: PersonalArcCastSlot
): { id: string; name: string } | null {
  if (slot === 'roommate') {
    const rm = getActiveRoommate(state);
    return rm ? { id: rm.id, name: rm.name } : null;
  }
  if (slot === 'parent') {
    const parent = state.relationships.find(
      (r) => (r.role === 'Parent' || r.role === 'Guardian') && r.alive !== false
    );
    return parent ? { id: parent.id, name: parent.name } : null;
  }
  if (slot === 'partner') {
    const partner = state.relationships.find(
      (r) => (r.role === 'Spouse' || r.role === 'Partner' || r.married) && r.alive !== false
    );
    return partner ? { id: partner.id, name: partner.name } : null;
  }
  if (slot === 'rival') {
    const rival = (state.rivals ?? []).find((rv) => rv.status === 'active');
    return rival ? { id: rival.id, name: rival.name } : null;
  }
  if (slot === 'crew') {
    const crew = (state.shipCrew ?? [])[0];
    return crew ? { id: crew.id, name: crew.name } : null;
  }
  return null;
}

export interface EligiblePersonalArcCandidate {
  template: PersonalArcTemplateDef;
  castNpcId: string;
  castNpcName: string;
  displayTitle: string;
  displaySubtitle: string;
}

export function getEligiblePersonalArcs(
  state: CharacterState,
  catalog?: GameCatalog
): EligiblePersonalArcCandidate[] {
  const templates = getPersonalArcTemplates(catalog);
  const frontier = ensureFrontierState(state);
  const planetName = resolveCurrentPlanet(state, catalog)?.name ?? state.homeworld;
  const activeIds = new Set(frontier.activePersonalArcs.map((a) => a.arcId));
  const completedIds = new Set(frontier.completedPersonalArcIds);

  const results: EligiblePersonalArcCandidate[] = [];
  for (const tpl of templates) {
    if (activeIds.has(tpl.id) || completedIds.has(tpl.id)) continue;
    if (!checkPersonalArcAccess(tpl, state.age).allowed) continue;
    const cast = findCastNpcForSlot(state, tpl.castSlot);
    if (!cast) continue;
    results.push({
      template: tpl,
      castNpcId: cast.id,
      castNpcName: cast.name,
      displayTitle: tpl.title.replace(/\{npc\}/g, cast.name).replace(/\{planet\}/g, planetName),
      displaySubtitle: tpl.subtitle
        .replace(/\{npc\}/g, cast.name)
        .replace(/\{planet\}/g, planetName),
    });
  }
  return results;
}

export function startPersonalStoryArc(
  state: CharacterState,
  arcId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot start a personal story right now.' };
  }
  const frontier = ensureFrontierState(state);
  if (frontier.activePersonalArcs.length >= 2) {
    return { state, success: false, message: 'Finish one of your 2 active personal stories first.' };
  }
  const candidate = getEligiblePersonalArcs(state, catalog).find(
    (c) => c.template.id === arcId
  );
  if (!candidate) {
    return { state, success: false, message: 'Story arc requirements are not currently met.' };
  }
  const planetName = resolveCurrentPlanet(state, catalog)?.name ?? state.homeworld;
  const record: ActivePersonalArcRecord = {
    arcId: candidate.template.id,
    castSlot: candidate.template.castSlot,
    castNpcId: candidate.castNpcId,
    castNpcName: candidate.castNpcName,
    planetName,
    currentChapter: 1,
    startedYear: state.currentYear,
    lastPlayedYear: null,
  };

  return {
    state: {
      ...state,
      frontier: {
        ...frontier,
        activePersonalArcs: [...frontier.activePersonalArcs, record],
      },
      chronicle: [
        makeChronicle(
          state,
          'personal_arc_start',
          'life',
          `Story Begun: ${candidate.displayTitle}`,
          candidate.displaySubtitle
        ),
        ...state.chronicle,
      ].slice(0, 120),
    },
    success: true,
    message: `Started "${candidate.displayTitle}" (Chapter 1 ready).`,
  };
}

export interface ResolvedPersonalArcChapterView {
  arcId: string;
  displayTitle: string;
  castNpcName: string;
  chapterNumber: number;
  totalChapters: number;
  chapterTitle: string;
  prompt: string;
  playedThisYear: boolean;
  choices: Array<
    PersonalArcChoiceDef & {
      checkChancePct: number | null;
      canAfford: boolean;
    }
  >;
}

export function getActivePersonalArcView(
  state: CharacterState,
  arcId: string,
  catalog?: GameCatalog
): ResolvedPersonalArcChapterView | null {
  const frontier = ensureFrontierState(state);
  const active = frontier.activePersonalArcs.find((a) => a.arcId === arcId);
  if (!active) return null;
  const tpl = getPersonalArcTemplates(catalog).find((t) => t.id === arcId);
  if (!tpl) return null;
  const chapter = tpl.chapters.find((c) => c.chapterNumber === active.currentChapter);
  if (!chapter) return null;

  const interp = (txt: string) =>
    txt.replace(/\{npc\}/g, active.castNpcName).replace(/\{planet\}/g, active.planetName);

  const checkBonuses = getLoadoutCheckBonuses(state);
  return {
    arcId: active.arcId,
    displayTitle: interp(tpl.title),
    castNpcName: active.castNpcName,
    chapterNumber: active.currentChapter,
    totalChapters: tpl.chapters.length,
    chapterTitle: interp(chapter.title),
    prompt: interp(chapter.prompt),
    playedThisYear: active.lastPlayedYear === state.currentYear,
    choices: chapter.choices.map((c) => {
      let checkChancePct: number | null = null;
      if (c.statCheck) {
        const statKey = c.statCheck.stat;
        const effStat =
          (state.stats[statKey] ?? 30) +
          checkBonuses.all +
          (statKey === 'combat'
            ? checkBonuses.combat
            : statKey === 'intellect'
              ? checkBonuses.intellect
              : statKey === 'charisma'
                ? checkBonuses.charisma
                : 0);
        checkChancePct = clamp(55 + (effStat - c.statCheck.threshold) * 2.2, 20, 96);
      }
      return {
        ...c,
        label: interp(c.label),
        successText: interp(c.successText),
        failText: interp(c.failText),
        checkChancePct,
        canAfford: !c.costCredits || state.credits >= c.costCredits,
      };
    }),
  };
}

export function resolvePersonalArcChapter(
  state: CharacterState,
  arcId: string,
  choiceId: string,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; completed: boolean; message: string } {
  const view = getActivePersonalArcView(state, arcId, catalog);
  const frontier = ensureFrontierState(state);
  const active = frontier.activePersonalArcs.find((a) => a.arcId === arcId);
  if (!view || !active) {
    return { state, success: false, completed: false, message: 'Active story arc not found.' };
  }
  if (view.playedThisYear) {
    return {
      state,
      success: false,
      completed: false,
      message: 'Wait until next year to advance the next chapter of this story.',
    };
  }
  const choice = view.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, completed: false, message: 'Choice not found.' };
  }
  if (choice.costCredits && state.credits < choice.costCredits) {
    return {
      state,
      success: false,
      completed: false,
      message: `Need ${choice.costCredits.toLocaleString()} cr for this choice.`,
    };
  }

  let working = choice.costCredits
    ? { ...state, credits: state.credits - choice.costCredits }
    : state;

  const passed =
    choice.checkChancePct === null ? true : rng() * 100 < choice.checkChancePct;
  const effects = passed ? choice.successEffects : choice.failEffects;
  const applied = applyFrontierEffects(working, effects, active.castNpcId);
  working = applied.state;

  const narrative = passed ? choice.successText : choice.failText;
  const summary =
    applied.deltaTags.length > 0 ? `${narrative} (${applied.deltaTags.join(' · ')})` : narrative;

  const isFinal = active.currentChapter >= view.totalChapters;
  const nextActiveArcs = isFinal
    ? frontier.activePersonalArcs.filter((a) => a.arcId !== arcId)
    : frontier.activePersonalArcs.map((a) =>
        a.arcId === arcId
          ? { ...a, currentChapter: a.currentChapter + 1, lastPlayedYear: state.currentYear }
          : a
      );
  const nextCompletedIds = isFinal
    ? Array.from(new Set([...frontier.completedPersonalArcIds, arcId]))
    : frontier.completedPersonalArcIds;

  return {
    state: {
      ...working,
      frontier: {
        ...ensureFrontierState(working),
        activePersonalArcs: nextActiveArcs,
        completedPersonalArcIds: nextCompletedIds,
      },
      chronicle: [
        makeChronicle(
          working,
          'personal_arc_ch',
          isFinal ? 'milestone' : 'life',
          `${view.displayTitle} — ${view.chapterTitle}`,
          summary
        ),
        ...working.chronicle,
      ].slice(0, 120),
    },
    success: true,
    completed: isFinal,
    message: summary,
  };
}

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
    state: enforceAttributeHardCaps({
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
      chronicle: [
        makeChronicle(state, 'sabacc_table', 'life', `Corellian Spike Table on ${planetName}`, body),
        ...state.chronicle,
      ].slice(0, 120),
    }),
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
    state: enforceAttributeHardCaps({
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
      chronicle: [
        makeChronicle(state, 'swoop_sprint', 'life', `Swoop Canyon Sprint: ${planetName}`, body),
        ...state.chronicle,
      ].slice(0, 120),
    }),
    success: true,
    message: body,
  };
}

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

export interface LegacyPosterSummary {
  characterName: string;
  speciesName: string;
  eraName: string;
  factionName: string;
  age: number;
  alive: boolean;
  flagshipName: string;
  cabinAmenityName: string | null;
  topCareerTitle: string;
  peakCredits: number;
  currentCredits: number;
  relicNames: string[];
  relicLegacyPoints: number;
  weddingsCount: number;
  childrenCount: number;
  completedPersonalArcs: number;
  completedContracts: number;
  sabaccWins: number;
  swoopWins: number;
  topHobbySummary: string;
  economyHistory: EconomyHistoryPoint[];
  legacyRankTitle: string;
}

export function getLegacyPosterSummary(
  state: CharacterState,
  catalog: GameCatalog
): LegacyPosterSummary {
  const frontier = ensureFrontierState(state);
  const daily = ensureDailyLifeState(state);
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const allRelics = getShadowRelics(catalog);
  const ownedRelics = allRelics.filter((r) => frontier.ownedRelicIds.includes(r.id));
  const relicLegacyPoints = ownedRelics.reduce((sum, r) => sum + r.legacyPoints, 0);

  const highestJob = [...(state.careerHistory ?? [])].sort(
    (a, b) => (b.rankTier ?? 1) - (a.rankTier ?? 1)
  )[0];
  const activeJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const topCareerTitle = highestJob?.title ?? activeJob?.title ?? 'Free Citizen of the Galaxy';

  const hobbyEntries = Object.entries(daily.hobbyMastery) as Array<[keyof typeof daily.hobbyMastery, number]>;
  hobbyEntries.sort((a, b) => b[1] - a[1]);
  const topHobby = hobbyEntries[0];
  const topHobbyDef = catalog.dailyLife?.hobbies.find((h) => h.id === topHobby?.[0]);
  const topHobbySummary =
    topHobby && topHobby[1] > 0 && topHobbyDef
      ? `${topHobbyDef.name} · ${getHobbyMasteryRank(topHobby[1]).title} (${topHobby[1]}/100)`
      : 'Explorer of Local Cantinas';

  const childrenCount = state.relationships.filter((r) => r.isChild).length;
  const weddingsCount = daily.weddingHistory.length;

  const scoreIndex =
    Math.min(40, Math.floor(state.peakCredits / 2500)) +
    relicLegacyPoints +
    frontier.completedPersonalArcIds.length * 14 +
    frontier.completedContractsCount * 4 +
    (frontier.sabaccWins + frontier.swoopWins) * 3 +
    weddingsCount * 10 +
    (state.highestRankTier ?? 1) * 6;

  const legacyRankTitle =
    scoreIndex >= 130
      ? 'Mythic Holocron Legend'
      : scoreIndex >= 85
        ? 'Galactic Trailblazer'
        : scoreIndex >= 45
          ? 'Renowned Sector Pioneer'
          : 'Rising Frontier Citizen';

  return {
    characterName: state.name,
    speciesName: state.speciesName,
    eraName: era?.name ?? state.eraId,
    factionName: faction?.shortName ?? state.factionId,
    age: state.age,
    alive: state.alive,
    flagshipName:
      (state.ownedStarshipIds ?? []).length > 0 ? frontier.flagshipName : 'Commercial Starliner Passenger',
    cabinAmenityName: amenity?.name ?? null,
    topCareerTitle,
    peakCredits: state.peakCredits,
    currentCredits: state.credits,
    relicNames: ownedRelics.map((r) => r.name),
    relicLegacyPoints,
    weddingsCount,
    childrenCount,
    completedPersonalArcs: frontier.completedPersonalArcIds.length,
    completedContracts: frontier.completedContractsCount,
    sabaccWins: frontier.sabaccWins,
    swoopWins: frontier.swoopWins,
    topHobbySummary,
    economyHistory: frontier.economyHistory,
    legacyRankTitle,
  };
}
