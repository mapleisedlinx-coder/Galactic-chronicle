import { clampInteger as clamp } from '../limits';
import frontierContentJson from '../../data/frontier_content.json';
import { makeUniqueChronicleId } from '../chronicleIds';
import type {
  AuctionBidderDef,
  CabinAmenityDef,
  CharacterState,
  ChronicleEntry,
  FleetFormationDef,
  FrontierCatalogData,
  FrontierState,
  GameCatalog,
  HyperlaneRouteDef,
  PersonalArcTemplateDef,
  PlanetData,
  ShadowRelicDef,
  ShipModularLoadout,
} from '../types';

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

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeChronicle(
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

export function applyFactionRepDelta(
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

export function getFrontierData(catalog?: GameCatalog): FrontierCatalogData | null {
  return catalog?.frontier ?? (frontierContentJson as FrontierCatalogData);
}

export function resolveCurrentPlanet(state: CharacterState, catalog?: GameCatalog): PlanetData | null {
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
