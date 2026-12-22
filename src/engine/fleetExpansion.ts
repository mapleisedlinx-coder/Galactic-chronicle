import { clampInteger as clamp } from './limits';
import fleetCommandJson from '../data/fleet_command.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { AGE_GATES, checkFleetCommandAccess } from './ageAndRoleGates';
import { getActiveFleetFormationBonuses } from './frontier/state';
import { applyScaledStatMods } from './statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  FleetActiveBattleState,
  FleetBattleManeuverId,
  FleetBattleTheaterId,
  FleetCategory,
  FleetCommandState,
  FleetEscortShip,
  FleetLoadoutSlot,
  FleetLoadoutState,
  FleetOfficerRecord,
  FleetOfficerRole,
  FleetOperationId,
  FleetPatrolDirectiveId,
  FleetPrizeOffer,
  FleetShipClass,
  GameCatalog,
} from './types';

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

const FLEET_DATA = fleetCommandJson as FleetCommandCatalogData;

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

export function getEffectiveMaxWingmen(fc: FleetCommandState): number {
  const loadouts = normalizeFleetLoadouts(fc);
  const flightDeck = FLEET_DATA.loadouts.find((l) => l.id === loadouts.flightDeck);
  return fc.maxWingmen + (flightDeck?.extraWingmenCap ?? 0);
}

export function computeFleetAggregateModifiers(state: CharacterState): FleetAggregateModifiers {
  const fc = state.fleetCommand;
  if (!fc) {
    return {
      escortPowerTotal: 0,
      officerPowerTotal: 0,
      loadoutPowerTotal: 0,
      tacticalEdgeBonus: 0,
      readinessDrainMultiplier: 1,
      repairDiscountPct: 0,
      captureChanceBonus: 0,
      patrolIncomeMultiplier: 1,
      upkeepDiscountPct: 0,
      extraWingmenCap: 0,
      totalEscortUpkeep: 0,
      totalOfficerSalaries: 0,
      netAnnualFleetUpkeep: 0,
      annualPatrolIncome: 0,
    };
  }

  const escorts = fc.escortShips ?? [];
  const officers = fc.officers ?? [];
  const loadouts = normalizeFleetLoadouts(fc);

  let escortPowerTotal = 0;
  let totalEscortUpkeep = 0;
  for (const ship of escorts) {
    const integrityFactor = 0.4 + 0.6 * (clamp(ship.integrity, 0, 100) / 100);
    escortPowerTotal += Math.round(ship.power * integrityFactor);
    totalEscortUpkeep += ship.annualUpkeep;
  }

  let officerPowerTotal = 0;
  let tacticalEdgeBonus = 0;
  let readinessRetentionPct = 0;
  let repairDiscountPct = 0;
  let captureChanceBonus = 0;
  let patrolIncomePct = 0;
  let upkeepDiscountPct = 0;
  let totalOfficerSalaries = 0;

  for (const off of officers) {
    const rankMultiplier = 1 + (off.rank - 1) * 0.25;
    officerPowerTotal += Math.round(off.combatPowerBonus * rankMultiplier);
    tacticalEdgeBonus += Math.round(off.tacticalEdgeBonus * rankMultiplier);
    readinessRetentionPct += off.readinessRetentionPct;
    repairDiscountPct += off.repairDiscountPct;
    captureChanceBonus += Math.round(off.captureChanceBonus * rankMultiplier);
    patrolIncomePct += off.patrolIncomePct;
    upkeepDiscountPct += off.upkeepDiscountPct;
    totalOfficerSalaries += off.annualSalary;
  }

  let loadoutPowerTotal = 0;
  let loadoutDrainMult = 1;
  let loadoutPatrolMult = 1;
  let extraWingmenCap = 0;
  const equippedIds = [loadouts.weapons, loadouts.defenses, loadouts.flightDeck].filter(
    (id): id is string => Boolean(id)
  );
  for (const lid of equippedIds) {
    const def = FLEET_DATA.loadouts.find((l) => l.id === lid);
    if (!def) continue;
    loadoutPowerTotal += def.combatPowerBonus;
    loadoutDrainMult *= def.readinessDrainMultiplier;
    captureChanceBonus += def.captureChanceBonus;
    tacticalEdgeBonus += def.tacticalEdgeBonus;
    loadoutPatrolMult *= def.patrolIncomeMultiplier;
    extraWingmenCap += def.extraWingmenCap;
  }

  const hangarLv = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  const commissionDiscount = state.commission === 'engineering' ? 12 : state.commission === 'logistics' ? 10 : 0;
  repairDiscountPct = Math.min(55, repairDiscountPct + hangarLv * 6 + commissionDiscount);
  upkeepDiscountPct = Math.min(40, upkeepDiscountPct + hangarLv * 4);

  const officerRetentionMult = Math.max(0.65, 1 - Math.min(35, readinessRetentionPct) / 100);
  const readinessDrainMultiplier = Math.max(0.5, loadoutDrainMult * officerRetentionMult);

  const grossUpkeep = fc.annualUpkeep + totalEscortUpkeep + totalOfficerSalaries;
  const netAnnualFleetUpkeep =
    state.age < AGE_GATES.FLEET_COMMAND
      ? 0
      : Math.max(0, Math.round(grossUpkeep * (1 - upkeepDiscountPct / 100)));

  const patrolId = fc.patrol?.directiveId ?? 'standby_reserve';
  const patrolDef = FLEET_DATA.patrolDirectives.find((p) => p.id === patrolId);
  const patrolIncomeMultiplier = loadoutPatrolMult * (1 + patrolIncomePct / 100);
  const rawPatrolIncome =
    patrolDef && state.age >= AGE_GATES.FLEET_COMMAND && !state.prison
      ? patrolDef.baseAnnualIncome + escorts.length * patrolDef.perEscortIncome
      : 0;
  const annualPatrolIncome = Math.round(rawPatrolIncome * patrolIncomeMultiplier);

  return {
    escortPowerTotal,
    officerPowerTotal,
    loadoutPowerTotal,
    tacticalEdgeBonus,
    readinessDrainMultiplier,
    repairDiscountPct,
    captureChanceBonus,
    patrolIncomeMultiplier,
    upkeepDiscountPct,
    extraWingmenCap,
    totalEscortUpkeep,
    totalOfficerSalaries,
    netAnnualFleetUpkeep,
    annualPatrolIncome,
  };
}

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
    chronicle: [
      makeChronicle(
        state,
        'fleet_escort',
        'milestone',
        `${verb} ${shipName}`,
        `Assigned ${shipName} (${hull.name}) to ${fc.callsign}'s task force for ${cost.toLocaleString()} cr${repCost > 0 ? ` and ${repCost} faction standing` : ''}.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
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
    chronicle: [
      makeChronicle(
        state,
        'fleet_flag_swap',
        'milestone',
        `Flagship Transferred to ${target.name}`,
        `Transferred command pennant from ${fc.callsign} to ${target.name} (${targetHull.name}).`
      ),
      ...state.chronicle,
    ].slice(0, 120),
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
    chronicle: [
      makeChronicle(
        state,
        'fleet_scrap',
        'milestone',
        `Decommissioned ${target.name}`,
        `Decommissioned ${target.name} (${target.hullName}) at orbital breakers for +${salvageValue.toLocaleString()} cr.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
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

// ============================================================================
// NAMED FLEET OFFICERS & SQUADRON ACES
// ============================================================================

export function generateOfficerRecruitPool(
  year: number,
  rng: () => number = Math.random
): FleetOfficerRecord[] {
  const roles: FleetOfficerRole[] = [
    'tactician',
    'wing_commander',
    'chief_engineer',
    'boarding_captain',
  ];
  return roles.map((role, idx) => {
    const matching = FLEET_DATA.officerTemplates.filter((t) => t.role === role);
    const tpl = matching[Math.floor(rng() * matching.length)] ?? FLEET_DATA.officerTemplates[0];
    const first = tpl.firstNames[Math.floor(rng() * tpl.firstNames.length)] ?? 'Kael';
    const last = tpl.lastNames[Math.floor(rng() * tpl.lastNames.length)] ?? 'Vane';
    return {
      id: `off_${role}_${year}_${idx}_${Math.floor(rng() * 10000)}`,
      templateId: tpl.id,
      name: `${first} ${last}`,
      species: tpl.species,
      role: tpl.role,
      roleLabel: tpl.roleLabel,
      traitName: tpl.traitName,
      rank: 1,
      xp: 0,
      battlesFought: 0,
      hireCost: tpl.hireCost,
      annualSalary: tpl.annualSalary,
      combatPowerBonus: tpl.combatPowerBonus,
      tacticalEdgeBonus: tpl.tacticalEdgeBonus,
      readinessRetentionPct: tpl.readinessRetentionPct,
      repairDiscountPct: tpl.repairDiscountPct,
      captureChanceBonus: tpl.captureChanceBonus,
      patrolIncomePct: tpl.patrolIncomePct,
      upkeepDiscountPct: tpl.upkeepDiscountPct,
    };
  });
}

export function getAvailableOfficerCandidates(state: CharacterState): FleetOfficerRecord[] {
  const fc = state.fleetCommand;
  if (!fc) return [];
  if (fc.officerRecruitPool && fc.officerRecruitPool.length > 0) {
    return fc.officerRecruitPool;
  }
  // Deterministic fallback seed based on year + character id so render is pure
  let seed = Math.abs(state.currentYear * 31 + state.age * 17) || 7;
  const deterministicRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  return generateOfficerRecruitPool(state.currentYear, deterministicRng);
}

export function refreshOfficerRecruitPool(
  state: CharacterState,
  rng: () => number = Math.random
): FleetActionResult {
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit officers while incarcerated.' };
  if (fc.lastOfficerRefreshYear === state.currentYear) {
    return { state, success: false, message: 'Officer academy roster already refreshed this year.' };
  }
  const cost = 800;
  if (state.credits < cost) {
    return { state, success: false, message: `Academy dossier search costs ${cost.toLocaleString()} cr.` };
  }
  const pool = generateOfficerRecruitPool(state.currentYear, rng);
  return {
    state: {
      ...state,
      credits: state.credits - cost,
      fleetCommand: {
        ...fc,
        officerRecruitPool: pool,
        lastOfficerRefreshYear: state.currentYear,
      },
    },
    success: true,
    message: 'Refreshed Fleet Officer candidate dossiers (-800 cr).',
  };
}

export function recruitFleetOfficer(state: CharacterState, candidateId: string): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit officers while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };

  const pool = getAvailableOfficerCandidates(state);
  const candidate = pool.find((c) => c.id === candidateId);
  if (!candidate) return { state, success: false, message: 'Officer candidate is no longer available.' };

  const officers = fc.officers ?? [];
  const existingSameRole = officers.find((o) => o.role === candidate.role);
  if (existingSameRole) {
    return {
      state,
      success: false,
      message: `Your ${candidate.roleLabel} billet is already held by ${existingSameRole.name}. Dismiss them first to reassign.`,
    };
  }
  if (officers.length >= FLEET_DATA.maxOfficers) {
    return { state, success: false, message: `Command staff is full (${FLEET_DATA.maxOfficers} billets).` };
  }
  if (state.credits < candidate.hireCost) {
    return { state, success: false, message: `Signing bonus requires ${candidate.hireCost.toLocaleString()} cr.` };
  }

  const nextPool = pool.filter((c) => c.id !== candidateId);
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - candidate.hireCost,
    fleetCommand: {
      ...fc,
      officers: [...officers, candidate],
      officerRecruitPool: nextPool,
    },
    chronicle: [
      makeChronicle(
        state,
        'fleet_officer',
        'milestone',
        `Appointed ${candidate.name} (${candidate.roleLabel})`,
        `Recruited ${candidate.name}, a ${candidate.species} ${candidate.traitName}, to ${fc.callsign}'s bridge staff.`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: `Appointed ${candidate.name} as ${candidate.roleLabel}.`,
  };
}

export function dismissFleetOfficer(state: CharacterState, officerId: string): FleetActionResult {
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'No active fleet command.' };
  const officers = fc.officers ?? [];
  const target = officers.find((o) => o.id === officerId);
  if (!target) return { state, success: false, message: 'Officer not found.' };
  return {
    state: {
      ...state,
      fleetCommand: {
        ...fc,
        officers: officers.filter((o) => o.id !== officerId),
      },
    },
    success: true,
    message: `Relieved ${target.name} from ${target.roleLabel} duty.`,
  };
}

export function grantFleetOfficersXp(
  officers: FleetOfficerRecord[] | undefined,
  xpGain: number
): { officers: FleetOfficerRecord[]; promotions: string[] } {
  if (!officers || officers.length === 0) return { officers: [], promotions: [] };
  const promotions: string[] = [];
  const updated = officers.map((o) => {
    const nextXp = o.xp + xpGain;
    let nextRank = o.rank;
    if (nextXp >= 180 && nextRank < 4) nextRank = 4;
    else if (nextXp >= 100 && nextRank < 3) nextRank = 3;
    else if (nextXp >= 45 && nextRank < 2) nextRank = 2;
    if (nextRank > o.rank) {
      promotions.push(`${o.name} promoted to ${OFFICER_RANK_LABELS[nextRank]}`);
    }
    return {
      ...o,
      xp: nextXp,
      rank: nextRank,
      battlesFought: o.battlesFought + 1,
    };
  });
  return { officers: updated, promotions };
}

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
      : [
          makeChronicle(
            state,
            'fleet_loadout',
            'milestone',
            `Installed ${def.name}`,
            `Outfitted ${fc.callsign} with ${def.name} (${def.summary}) for ${cost.toLocaleString()} cr.`
          ),
          ...state.chronicle,
        ].slice(0, 120),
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

// ============================================================================
// INTERACTIVE 3-PHASE TACTICAL NAVAL BATTLES & PLANETARY SIEGES
// ============================================================================

export interface TacticalPhaseOptionDef {
  id: FleetBattleManeuverId;
  label: string;
  tag: string;
  detail: string;
}

export function getTacticalPhaseOptions(
  phase: 1 | 2 | 3,
  activeFormationName?: string
): TacticalPhaseOptionDef[] {
  if (phase === 1) {
    return [
      {
        id: 'hyper_ambush',
        label: 'Micro-Jump Ambush',
        tag: 'High Edge · High Risk',
        detail: 'Drop out of hyperspace inside enemy firing arcs to seize early initiative.',
      },
      {
        id: 'long_range_salvo',
        label: 'Long-Range Turbolaser Screen',
        tag: 'Balanced · Low Hull Wear',
        detail: 'Open at maximum range to wear down enemy deflectors before closing.',
      },
      {
        id: 'fighter_screen',
        label: 'Forward Squadron Screen',
        tag: 'Wingmen & Ace Bonus',
        detail: 'Launch fighters ahead of the line to strip enemy point-defense and shields.',
      },
    ];
  }
  if (phase === 2) {
    return [
      {
        id: 'formation_doctrine',
        label: `Execute ${activeFormationName ?? 'Formation'} Doctrine`,
        tag: 'Formation Synergy',
        detail: 'Commit your active fleet doctrine for decisive tactical coordination.',
      },
      {
        id: 'focus_flagship',
        label: 'Concentrate Fire on Flagship',
        tag: 'Heavy Enemy Damage',
        detail: 'Direct all batteries onto the hostile command vessel to shatter morale.',
      },
      {
        id: 'ion_boarding_run',
        label: 'Ion Disable & Boarding Pods',
        tag: 'Capture Prize Path',
        detail: 'Target reactors with ion fire and launch breach pods to claim an enemy ship intact.',
      },
    ];
  }
  return [
    {
      id: 'full_broadside',
      label: 'Full Broadside Decisive Push',
      tag: 'Maximum Victory Odds',
      detail: 'Close to point-blank range and crush the remaining hostile battle line.',
    },
    {
      id: 'prize_capture_push',
      label: 'Lock Tractors & Claim Prize',
      tag: 'Bonus Capture Chance',
      detail: 'Overwhelm the disabled enemy bridge to seize a ship for your Task Force.',
    },
    {
      id: 'tactical_withdrawal',
      label: 'Disciplined Hyperspace Withdrawal',
      tag: 'Preserve Hulls & Salvage',
      detail: 'Break contact cleanly, saving fleet integrity and keeping partial salvage.',
    },
  ];
}

export function startTacticalNavalBattle(
  state: CharacterState,
  theaterId: FleetBattleTheaterId,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot command battles while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };
  if (state.chronicleSystems?.fleetLogistics?.mothballed) {
    return {
      state,
      success: false,
      message: 'Your fleet is mothballed in Orbital Drydock. Mobilize it before launching a naval battle.',
    };
  }
  if (fc.activeBattle && fc.activeBattle.phase < 4) {
    return { state, success: false, message: 'Resolve your ongoing tactical battle before launching another.' };
  }
  const apPrecheck = spendActionPoint(state, `fleet:battle:${theaterId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  if (fc.lastMajorBattleYear === state.currentYear) {
    return { state, success: false, message: 'Your armada has already fought a major naval battle this year.' };
  }
  if (fc.readiness < 40) {
    return { state, success: false, message: 'Fleet readiness must be at least 40% to launch a major battle. Visit Drydock.' };
  }

  const theater = FLEET_DATA.tacticalTheaters.find((t) => t.id === theaterId);
  if (!theater) return { state, success: false, message: 'Unknown naval theater.' };

  const eraHulls = getFleetHullCatalogForEra(state.eraId).filter((h) => h.capturable);
  const preferredHulls =
    theaterId === 'contested_sector_siege' || theaterId === 'orbital_shipyard_raid'
      ? eraHulls.filter((h) => h.category === 'capital_flagship')
      : eraHulls;
  const pool = preferredHulls.length > 0 ? preferredHulls : eraHulls;
  const enemyHull = pool[Math.floor(rng() * pool.length)] ?? FLEET_DATA.hulls[0];

  const enemyCallsign =
    theater.enemyCallsigns[Math.floor(rng() * theater.enemyCallsigns.length)] ?? 'Hostile Flagship';
  const enemyCommander =
    theater.enemyCommanders[Math.floor(rng() * theater.enemyCommanders.length)] ?? 'Enemy Commodore';

  const currentPlanet =
    catalog?.planets?.find((p) => p.id === state.currentPlanetId)?.name ??
    state.homeworld ??
    'Contested Sector';

  const activeBattle: FleetActiveBattleState = {
    id: `bat_${theaterId}_${state.currentYear}_${Math.floor(rng() * 10000)}`,
    theaterId,
    theaterTitle: theater.title,
    sectorName: currentPlanet,
    enemyCallsign,
    enemyCommander,
    enemyHullId: enemyHull.id,
    enemyHullName: enemyHull.name,
    phase: 1,
    fleetIntegrity: clamp(fc.readiness, 45, 100),
    enemyStrength: 100,
    tacticalEdge: 0,
    boardingProgress: 0,
    log: [],
  };

  return {
    state: {
      ...apPrecheck.state,
      fleetCommand: {
        ...fc,
        activeBattle,
        lastMajorBattleYear: state.currentYear,
      },
    },
    success: true,
    message: `Engaged ${enemyCommander} aboard the ${enemyCallsign} over ${currentPlanet}!`,
  };
}

export function resolveTacticalBattlePhase(
  state: CharacterState,
  maneuverId: FleetBattleManeuverId,
  fleetPower: number,
  rng: () => number = Math.random
): FleetActionResult {
  const fc = state.fleetCommand;
  const battle = fc?.activeBattle;
  if (!fc || !battle || battle.phase >= 4) {
    return { state, success: false, message: 'No active tactical battle phase to resolve.' };
  }

  const theater = FLEET_DATA.tacticalTheaters.find((t) => t.id === battle.theaterId);
  if (!theater) return { state, success: false, message: 'Theater configuration missing.' };

  const mods = computeFleetAggregateModifiers(state);
  const formationBonuses = getActiveFleetFormationBonuses(state);
  const powerDelta = fleetPower - theater.difficulty;
  const roll = Math.round((rng() - 0.38) * 24) + Math.round(powerDelta * 0.35) + Math.round(mods.tacticalEdgeBonus * 0.45);

  let edgeDelta = 0;
  let integrityDelta = 0;
  let enemyDelta = 0;
  let boardingDelta = 0;
  let maneuverLabel = '';
  let summary = '';

  const wearScale = Math.max(0.55, mods.readinessDrainMultiplier * formationBonuses.readinessDrainMultiplier);

  if (battle.phase === 1) {
    if (maneuverId === 'hyper_ambush') {
      maneuverLabel = 'Micro-Jump Ambush';
      const strong = roll >= 4;
      edgeDelta = strong ? 18 : -4;
      enemyDelta = strong ? -30 : -16;
      integrityDelta = -Math.round((strong ? 10 : 18) * wearScale);
      summary = strong
        ? `${fc.callsign} snapped out of hyperspace on ${battle.enemyCallsign}'s flank, catching their gunners flat-footed.`
        : `${battle.enemyCommander} predicted the jump vector and met your vanguard with flak fire.`;
    } else if (maneuverId === 'fighter_screen') {
      maneuverLabel = 'Forward Squadron Screen';
      const wingBonus = fc.wingmenCount * 2;
      const strong = roll + wingBonus >= 6;
      edgeDelta = strong ? 14 : 4;
      enemyDelta = strong ? -28 : -18;
      integrityDelta = -Math.round((strong ? 8 : 13) * wearScale);
      boardingDelta = 15;
      summary = strong
        ? `Your squadrons tore through hostile interceptors and stripped shield projectors across ${battle.enemyCallsign}.`
        : `Dogfights raged across the sector screen while both capital lines traded initial broadsides.`;
    } else {
      maneuverLabel = 'Long-Range Turbolaser Screen';
      edgeDelta = roll >= 0 ? 10 : 2;
      enemyDelta = roll >= 0 ? -24 : -16;
      integrityDelta = -Math.round(7 * wearScale);
      summary = `Your gunners held formation at maximum range, trading disciplined turbolaser salvos with ${battle.enemyCallsign}.`;
    }
  } else if (battle.phase === 2) {
    if (maneuverId === 'formation_doctrine') {
      const formName = formationBonuses.formation?.name ?? 'Tactical Formation';
      maneuverLabel = `${formName} Doctrine`;
      const strong = roll + formationBonuses.fleetCombatPowerBonus >= 8;
      edgeDelta = strong ? 18 : 6;
      enemyDelta = strong ? -34 : -22;
      integrityDelta = -Math.round((strong ? 8 : 14) * wearScale);
      summary = strong
        ? `Executing ${formName} shattered ${battle.enemyCommander}'s picket screen and exposed their command deck.`
        : `${formName} kept the task force cohesive through sustained enemy return fire.`;
    } else if (maneuverId === 'ion_boarding_run') {
      maneuverLabel = 'Ion Disable & Boarding Pods';
      const ionScore = roll + Math.round(mods.captureChanceBonus * 0.5);
      const strong = ionScore >= 4;
      edgeDelta = strong ? 10 : 0;
      enemyDelta = strong ? -24 : -14;
      integrityDelta = -Math.round((strong ? 12 : 17) * wearScale);
      boardingDelta = strong ? 55 : 28;
      summary = strong
        ? `Ion volleys cascaded across ${battle.enemyCallsign}'s reactor relays as boarding pods latched onto its docking ring!`
        : `Heavy point-defense slowed the breach pods, though ion strikes disrupted enemy shields.`;
    } else {
      maneuverLabel = 'Concentrate Fire on Flagship';
      const strong = roll >= 2;
      edgeDelta = strong ? 14 : 2;
      enemyDelta = strong ? -38 : -24;
      integrityDelta = -Math.round((strong ? 11 : 16) * wearScale);
      summary = strong
        ? `Synchronized salvos punched through ${battle.enemyCallsign}'s dorsal deflectors, igniting secondary explosions.`
        : `Heavy turbolaser fire battered the enemy flagship as both task forces closed range.`;
    }
  } else {
    // Phase 3 resolution
    if (maneuverId === 'tactical_withdrawal') {
      maneuverLabel = 'Disciplined Hyperspace Withdrawal';
      const salvage = Math.round(theater.salvageValue * 0.45);
      const nextReadiness = clamp(fc.readiness - Math.round(theater.readinessCost * 0.55 * wearScale), 15, 100);
      const finishedBattle: FleetActiveBattleState = {
        ...battle,
        phase: 4,
        outcome: 'retreat',
        creditsEarned: salvage,
        repEarned: 2,
        prizeOffer: null,
        prizeResolved: true,
        log: [
          ...battle.log,
          {
            phase: 3,
            maneuverLabel,
            summary: `${fc.callsign} executed a textbook micro-jump withdrawal, preserving the task force (+${salvage.toLocaleString()} cr salvage).`,
            edgeDelta: 0,
            integrityDelta: 0,
            enemyDelta: 0,
          },
        ],
      };
      return {
        state: {
          ...state,
          credits: state.credits + salvage,
          fleetCommand: {
            ...fc,
            readiness: nextReadiness,
            activeBattle: finishedBattle,
          },
          chronicle: [
            makeChronicle(
              state,
              'fleet_battle_retreat',
              'milestone',
              `Tactical Withdrawal: ${theater.title}`,
              `${fc.callsign} disengaged cleanly from ${battle.enemyCallsign} over ${battle.sectorName} with +${salvage.toLocaleString()} cr in battlefield salvage.`
            ),
            ...state.chronicle,
          ].slice(0, 120),
        },
        success: true,
        message: `Withdrew cleanly from ${theater.title} (+${salvage.toLocaleString()} cr salvage).`,
      };
    }

    if (maneuverId === 'prize_capture_push') {
      maneuverLabel = 'Lock Tractors & Claim Prize';
      const pushScore = roll + battle.tacticalEdge + Math.round(mods.captureChanceBonus * 0.45);
      enemyDelta = pushScore >= 0 ? -32 : -18;
      integrityDelta = -Math.round((pushScore >= 0 ? 11 : 18) * wearScale);
      boardingDelta = 40;
      summary =
        pushScore >= 0
          ? `Tractor beams locked onto ${battle.enemyCallsign} as boarding teams stormed the bridge!`
          : `Enemy point-defense contested the tractor lock during a brutal close-quarters clash.`;
    } else {
      maneuverLabel = 'Full Broadside Decisive Push';
      const pushScore = roll + battle.tacticalEdge;
      enemyDelta = pushScore >= -2 ? -42 : -24;
      integrityDelta = -Math.round((pushScore >= -2 ? 10 : 19) * wearScale);
      summary =
        pushScore >= -2
          ? `${fc.callsign} led the decisive broadside, breaking ${battle.enemyCommander}'s formation across ${battle.sectorName}!`
          : `The enemy battle line dug in hard against your final push, inflicting heavy shield wear.`;
    }
  }

  const nextIntegrity = clamp(battle.fleetIntegrity + integrityDelta, 10, 100);
  const nextEnemy = clamp(battle.enemyStrength + enemyDelta, 0, 100);
  const nextEdge = clamp(battle.tacticalEdge + edgeDelta, -50, 50);
  const nextBoarding = clamp(battle.boardingProgress + boardingDelta, 0, 100);

  const nextLog = [
    ...battle.log,
    {
      phase: battle.phase as 1 | 2 | 3,
      maneuverLabel,
      summary,
      edgeDelta,
      integrityDelta,
      enemyDelta,
    },
  ];

  // If still Phase 1 or 2 and enemy not yet completely broken, advance to next phase
  if (battle.phase < 3 && nextEnemy > 0) {
    return {
      state: {
        ...state,
        fleetCommand: {
          ...fc,
          activeBattle: {
            ...battle,
            phase: (battle.phase + 1) as 2 | 3,
            fleetIntegrity: nextIntegrity,
            enemyStrength: nextEnemy,
            tacticalEdge: nextEdge,
            boardingProgress: nextBoarding,
            log: nextLog,
          },
        },
      },
      success: true,
      message: `Phase ${battle.phase} resolved: ${maneuverLabel}.`,
    };
  }

  // Resolve Final Battle Outcome!
  const victory = nextEnemy <= 22 || (nextIntegrity > nextEnemy && nextEdge >= 0);
  const rewardMult = formationBonuses.fleetRewardMultiplier;
  const creditsEarned = victory
    ? Math.round(theater.creditReward * rewardMult)
    : Math.round(theater.salvageValue * 0.35);
  const repEarned = victory ? theater.repReward : -4;

  const enemyHull = getFleetHullById(battle.enemyHullId) ?? FLEET_DATA.hulls[0];
  const captureChance = clamp(
    (nextBoarding >= 45 ? 58 : 24) + mods.captureChanceBonus + (maneuverId === 'prize_capture_push' ? 22 : 0),
    10,
    95
  );
  const capturedOpportunity = victory && enemyHull.capturable && rng() * 100 <= captureChance;
  const prizeOffer: FleetPrizeOffer | null = capturedOpportunity
    ? {
        hullId: enemyHull.id,
        hullName: enemyHull.name,
        shipClass: enemyHull.shipClass,
        category: enemyHull.category,
        power: enemyHull.escortPower,
        annualUpkeep: Math.round(enemyHull.annualUpkeep * 0.75),
        salvageCredits: Math.round(theater.salvageValue * 1.15),
        enemyCallsign: battle.enemyCallsign,
      }
    : null;

  const readinessDrop = Math.max(
    8,
    Math.round((victory ? theater.readinessCost : theater.readinessCost + 14) * wearScale)
  );
  const nextReadiness = clamp(fc.readiness - readinessDrop, 10, 100);

  // Damage escorts proportionally to battle intensity
  const escortDamage = victory ? Math.round(12 * wearScale) : Math.round(24 * wearScale);
  const nextEscorts = (fc.escortShips ?? []).map((e) => ({
    ...e,
    integrity: clamp(e.integrity - escortDamage, 15, 100),
  }));

  const xpAward = victory ? 48 : 20;
  const { officers: nextOfficers, promotions } = grantFleetOfficersXp(fc.officers, xpAward);
  const prevStats = fc.battleStats ?? { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 };

  const scaled = applyScaledStatMods(state, {
    combat: victory ? 3 : 1,
    morale: victory ? 8 : -6,
  });

  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repEarned, -100, 100),
  };

  const finishedBattle: FleetActiveBattleState = {
    ...battle,
    phase: 4,
    fleetIntegrity: nextIntegrity,
    enemyStrength: victory ? 0 : nextEnemy,
    tacticalEdge: nextEdge,
    boardingProgress: nextBoarding,
    outcome: victory ? 'victory' : 'defeat',
    creditsEarned,
    repEarned,
    prizeOffer,
    prizeResolved: !prizeOffer,
    log: nextLog,
  };

  const promoNote = promotions.length > 0 ? ` ${promotions.join('; ')}.` : '';
  const prizeNote = prizeOffer
    ? ` Enemy hull "${prizeOffer.enemyCallsign}" (${prizeOffer.hullName}) disabled and ready for capture!`
    : '';

  const nextState: CharacterState = {
    ...state,
    credits: state.credits + creditsEarned,
    peakCredits: Math.max(state.peakCredits, state.credits + creditsEarned),
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    fleetCommand: {
      ...fc,
      readiness: nextReadiness,
      missionsCompleted: fc.missionsCompleted + 1,
      escortShips: nextEscorts,
      officers: nextOfficers,
      activeBattle: finishedBattle,
      battleStats: {
        sortiesWon: prevStats.sortiesWon,
        majorBattlesWon: prevStats.majorBattlesWon + (victory ? 1 : 0),
        shipsCaptured: prevStats.shipsCaptured,
      },
    },
    chronicle: [
      makeChronicle(
        state,
        'fleet_major_battle',
        victory ? 'milestone' : 'warning',
        victory ? `Naval Victory: ${theater.title}` : `Hard-Fought Defeat: ${theater.title}`,
        victory
          ? `${fc.callsign} defeated ${battle.enemyCommander} (${battle.enemyCallsign}) over ${battle.sectorName} (+${creditsEarned.toLocaleString()} cr, +${repEarned} standing).${prizeNote}${promoNote}`
          : `${fc.callsign} was forced back by ${battle.enemyCommander} over ${battle.sectorName} (+${creditsEarned.toLocaleString()} cr salvage).${promoNote}`
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: victory
      ? `Victory at ${theater.title}! +${creditsEarned.toLocaleString()} cr${prizeOffer ? ' · Prize ship ready!' : ''}`
      : `Defeated at ${theater.title}. Regroup at Drydock.`,
  };
}

export function resolveBattlePrizeDecision(
  state: CharacterState,
  decision: 'capture' | 'scrap'
): FleetActionResult {
  const fc = state.fleetCommand;
  const battle = fc?.activeBattle;
  const prize = battle?.prizeOffer;
  if (!fc || !battle || !prize || battle.prizeResolved) {
    return { state, success: false, message: 'No pending prize ship to resolve.' };
  }

  const escorts = fc.escortShips ?? [];
  if (decision === 'capture') {
    if (escorts.length >= FLEET_DATA.maxEscorts) {
      return {
        state,
        success: false,
        message: `Task Force is full (${FLEET_DATA.maxEscorts}/${FLEET_DATA.maxEscorts} escorts). Scrap the prize for salvage or decommission an existing escort first.`,
      };
    }
    const capturedShip: FleetEscortShip = {
      id: `esc_cap_${prize.hullId}_${Date.now().toString(36)}`,
      hullId: prize.hullId,
      name: `${prize.enemyCallsign} (Prize)`,
      hullName: prize.hullName,
      shipClass: prize.shipClass,
      category: prize.category,
      power: prize.power,
      integrity: 65,
      annualUpkeep: prize.annualUpkeep,
      acquiredVia: 'captured',
      eraAcquired: state.eraId,
    };
    const prevStats = fc.battleStats ?? { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 };
    return {
      state: {
        ...state,
        fleetCommand: {
          ...fc,
          escortShips: [...escorts, capturedShip],
          activeBattle: {
            ...battle,
            prizeResolved: true,
          },
          battleStats: {
            ...prevStats,
            shipsCaptured: prevStats.shipsCaptured + 1,
          },
        },
        chronicle: [
          makeChronicle(
            state,
            'fleet_prize_capture',
            'milestone',
            `Captured Prize Vessel: ${prize.enemyCallsign}`,
            `Prize crew secured the disabled ${prize.hullName} ("${prize.enemyCallsign}") and inducted it into ${fc.callsign}'s Task Force!`
          ),
          ...state.chronicle,
        ].slice(0, 120),
      },
      success: true,
      message: `Captured ${prize.hullName} into your Task Force!`,
    };
  }

  return {
    state: {
      ...state,
      credits: state.credits + prize.salvageCredits,
      fleetCommand: {
        ...fc,
        activeBattle: {
          ...battle,
          prizeResolved: true,
        },
      },
      chronicle: [
        makeChronicle(
          state,
          'fleet_prize_scrap',
          'milestone',
          `Salvaged Disabled Hulk: ${prize.enemyCallsign}`,
          `Stripped the disabled ${prize.hullName} for naval salvage (+${prize.salvageCredits.toLocaleString()} cr).`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    },
    success: true,
    message: `Scrapped ${prize.hullName} for +${prize.salvageCredits.toLocaleString()} cr salvage.`,
  };
}

export function clearResolvedBattle(state: CharacterState): FleetActionResult {
  const fc = state.fleetCommand;
  if (!fc || !fc.activeBattle) return { state, success: true, message: 'Battle report cleared.' };
  return {
    state: {
      ...state,
      fleetCommand: {
        ...fc,
        activeBattle: null,
      },
    },
    success: true,
    message: 'Battle report archived.',
  };
}

export const readinessGroups = ['Ready','Repairing','Unavailable'] as const;
export type HullStatus = typeof readinessGroups[number];
export interface HullRow {
  id:string;
  name:string;
  detail:string;
  status:HullStatus;
}

// This is a maintenance roster. Repairing is the drydock queue, not a new repair timer.
export function hullRoster(s:CharacterState):HullRow[] {
  const fc=s.fleetCommand;
  if(!fc) return [];
  const hold=!s.alive || s.prison ? 'Command suspended' : s.age<18 ? 'Family trust' :
    s.chronicleSystems?.fleetLogistics?.mothballed ? 'Mothballed' :
    fc.activeBattle && fc.activeBattle.phase<=3 ? 'Deployed' : '';
  function row(id:string,name:string,hull:string,value:number,role:string):HullRow {
    const reason=(!getFleetHullById(hull) || !Number.isFinite(value)) ? 'Missing hull data' : hold;
    const status:HullStatus=reason?'Unavailable':value<60?'Repairing':'Ready';
    const detail=role+' · '+(reason || Math.round(value)+'%'+(status==='Repairing'?' · Needs drydock':''));
    return {id,name:name||'Unidentified vessel',detail,status};
  }
  return [
    row('flagship',fc.callsign||fc.hullName,fc.hullId,fc.readiness,'Flagship'),
    ...(fc.escortShips??[]).filter(Boolean).map(v=>row(v.id,v.name||v.hullName,v.hullId,v.integrity,'Escort')),
  ];
}

export function summarizeHullReadiness(roster: HullRow[]) {
  let ready = 0;
  let repairing = 0;
  let unavailable = 0;
  for (const row of roster) {
    if (row.status === 'Ready') ready += 1;
    else if (row.status === 'Repairing') repairing += 1;
    else unavailable += 1;
  }
  return { ready, repairing, unavailable, total: ready + repairing + unavailable };
}
