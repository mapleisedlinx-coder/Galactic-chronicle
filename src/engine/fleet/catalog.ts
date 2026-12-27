import fleetCommandJson from '../../data/fleet_command.json';
import type {
  CharacterState,
  FleetBattleTheaterId,
  FleetCategory,
  FleetCommandState,
  FleetLoadoutSlot,
  FleetLoadoutState,
  FleetOfficerRole,
  FleetOperationId,
  FleetPatrolDirectiveId,
  FleetShipClass,
} from '../types';

export interface FleetHullCatalogEntry {
  id: string;
  name: string;
  category: FleetCategory;
  shipClass: FleetShipClass;
  canBeFlagship: boolean;
  cost: number;
  requisitionCost: number;
  requisitionRepMin: number;
  annualUpkeep: number;
  maxWingmen: number;
  basePower: number;
  escortPower: number;
  eraIds: string[];
  capturable: boolean;
  roleTag: string;
  flavor: string;
}

export interface FleetLoadoutCatalogEntry {
  id: string;
  slot: FleetLoadoutSlot;
  name: string;
  cost: number;
  combatPowerBonus: number;
  readinessDrainMultiplier: number;
  captureChanceBonus: number;
  tacticalEdgeBonus: number;
  patrolIncomeMultiplier: number;
  extraWingmenCap: number;
  summary: string;
}

export interface FleetOfficerTemplateEntry {
  id: string;
  role: FleetOfficerRole;
  roleLabel: string;
  traitName: string;
  species: string;
  firstNames: string[];
  lastNames: string[];
  hireCost: number;
  annualSalary: number;
  combatPowerBonus: number;
  tacticalEdgeBonus: number;
  readinessRetentionPct: number;
  repairDiscountPct: number;
  captureChanceBonus: number;
  patrolIncomePct: number;
  upkeepDiscountPct: number;
}

export interface FleetPatrolDirectiveEntry {
  id: FleetPatrolDirectiveId;
  name: string;
  summary: string;
  baseAnnualIncome: number;
  perEscortIncome: number;
  annualRepDelta: number;
  annualHeatDelta: number;
  annualReadinessDelta: number;
}

export interface FleetQuickSortieEntry {
  id: FleetOperationId;
  title: string;
  detail: string;
  difficulty: number;
  reward: number;
  rep: number;
  readinessCost: number;
  xpReward: number;
}

export interface FleetTacticalTheaterEntry {
  id: FleetBattleTheaterId;
  title: string;
  subtitle: string;
  difficulty: number;
  enemyBaseStrength: number;
  creditReward: number;
  repReward: number;
  salvageValue: number;
  readinessCost: number;
  enemyCallsigns: string[];
  enemyCommanders: string[];
}

export interface FleetCommandCatalogData {
  maxEscorts: number;
  maxOfficers: number;
  hulls: FleetHullCatalogEntry[];
  loadouts: FleetLoadoutCatalogEntry[];
  officerTemplates: FleetOfficerTemplateEntry[];
  patrolDirectives: FleetPatrolDirectiveEntry[];
  quickSorties: FleetQuickSortieEntry[];
  tacticalTheaters: FleetTacticalTheaterEntry[];
}

export interface FleetActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export interface FleetAggregateModifiers {
  escortPowerTotal: number;
  officerPowerTotal: number;
  loadoutPowerTotal: number;
  tacticalEdgeBonus: number;
  readinessDrainMultiplier: number;
  repairDiscountPct: number;
  captureChanceBonus: number;
  patrolIncomeMultiplier: number;
  upkeepDiscountPct: number;
  extraWingmenCap: number;
  totalEscortUpkeep: number;
  totalOfficerSalaries: number;
  netAnnualFleetUpkeep: number;
  annualPatrolIncome: number;
}

export const OFFICER_RANK_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Ensign',
  2: 'Lieutenant',
  3: 'Commander',
  4: 'Commodore',
};

export const FLEET_DATA = fleetCommandJson as FleetCommandCatalogData;

export function getFleetCatalogData(): FleetCommandCatalogData {
  return FLEET_DATA;
}

export function getFleetHullCatalogForEra(eraId: string): FleetHullCatalogEntry[] {
  const matched = FLEET_DATA.hulls.filter(
    (h) => h.eraIds.length === 0 || h.eraIds.includes(eraId)
  );
  return matched.length > 0 ? matched : FLEET_DATA.hulls.slice(0, 6);
}

export function getFleetHullById(hullId: string): FleetHullCatalogEntry | undefined {
  return FLEET_DATA.hulls.find((h) => h.id === hullId);
}

export function getFleetLoadouts(): FleetLoadoutCatalogEntry[] {
  return FLEET_DATA.loadouts;
}

export function getFleetPatrolDirectives(): FleetPatrolDirectiveEntry[] {
  return FLEET_DATA.patrolDirectives;
}

export function getFleetQuickSorties(): FleetQuickSortieEntry[] {
  return FLEET_DATA.quickSorties;
}

export function getFleetTacticalTheaters(): FleetTacticalTheaterEntry[] {
  return FLEET_DATA.tacticalTheaters;
}

export function normalizeFleetLoadouts(fc: FleetCommandState): FleetLoadoutState {
  const existing = fc.loadouts;
  if (!existing) {
    return { weapons: null, defenses: null, flightDeck: null, ownedIds: [] };
  }
  return {
    weapons: existing.weapons ?? null,
    defenses: existing.defenses ?? null,
    flightDeck: existing.flightDeck ?? null,
    ownedIds: Array.isArray(existing.ownedIds) ? existing.ownedIds : [],
  };
}
