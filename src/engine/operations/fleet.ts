import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import type { CharacterState, FleetCategory, FleetCommandState, FleetOperationId } from '../types';
import { checkFleetCommandAccess } from '../ageAndRoleGates';
import { getCrewPassiveBonuses } from '../expandedSystems';
import { getActiveFleetFormationBonuses } from '../frontier/state';
import { getActiveModularShipBonuses } from '../frontier/shipLoadout';
import {
  checkFactionRequisitionEligibility,
  computeFleetAggregateModifiers,
  getEffectiveMaxWingmen,
  getFleetCatalogData,
  getFleetHullById,
  getFleetHullCatalogForEra,
  getFleetQuickSorties,
  grantFleetOfficersXp,
} from '../fleetExpansion';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle } from './results';
import type { SystemActionResult } from './results';

// ============================================================================
// #3 STARFIGHTER SQUADRON & CAPITAL FLAGSHIP COMMAND
// ============================================================================
export interface FleetHullDef {
  id: string;
  name: string;
  category: FleetCategory;
  cost: number;
  annualUpkeep: number;
  maxWingmen: number;
  basePower: number;
  eraIds: string[]; // empty = available in all eras
  flavor: string;
}

export const FLEET_HULLS_CATALOG: FleetHullDef[] = getFleetCatalogData().hulls.map((h) => ({
  id: h.id,
  name: h.name,
  category: h.category,
  cost: h.cost,
  annualUpkeep: h.annualUpkeep,
  maxWingmen: h.maxWingmen,
  basePower: h.basePower,
  eraIds: h.eraIds,
  flavor: h.flavor,
}));

export function getAvailableFleetHullsForEra(eraId: string): FleetHullDef[] {
  return getFleetHullCatalogForEra(eraId).map((h) => ({
    id: h.id,
    name: h.name,
    category: h.category,
    cost: h.cost,
    annualUpkeep: h.annualUpkeep,
    maxWingmen: h.maxWingmen,
    basePower: h.basePower,
    eraIds: h.eraIds,
    flavor: h.flavor,
  }));
}

export function computeFleetCombatPower(state: CharacterState): number {
  const fc = state.fleetCommand;
  if (!fc) return 0;
  const def = getFleetHullById(fc.hullId);
  const base = def?.basePower ?? 65;
  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect + crew.allChecks + crew.intellectChecks;
  let shipRefitBonus = 0;
  for (const sid of state.ownedStarshipIds ?? []) {
    const upgs = state.shipUpgradesByShipId?.[sid] ?? [];
    if (upgs.includes('deflector_plating')) shipRefitBonus += 4;
    if (upgs.includes('quad_turrets')) shipRefitBonus += 4;
  }
  const formationBonuses = getActiveFleetFormationBonuses(state);
  const modularBonuses = getActiveModularShipBonuses(state);
  const agg = computeFleetAggregateModifiers(state);
  return Math.round(
    base +
      fc.wingmenCount * 4 +
      (fc.upgradeLevel - 1) * 14 +
      effCombat * 0.25 +
      effIntellect * 0.15 +
      Math.min(12, shipRefitBonus) +
      formationBonuses.fleetCombatPowerBonus +
      modularBonuses.fleetPowerBonus +
      Math.round(modularBonuses.shieldCapacityBonus * 0.2) +
      agg.escortPowerTotal +
      agg.officerPowerTotal +
      agg.loadoutPowerTotal
  );
}

export function commissionFleetCommand(
  state: CharacterState,
  hullId: string,
  customCallsign?: string,
  method: 'purchased' | 'requisitioned' = 'purchased'
): SystemActionResult {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet commissions require Age 18+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot commission vessels while incarcerated.' };
  }
  const def = getFleetHullById(hullId);
  if (!def) {
    return { state, success: false, message: 'Unknown fleet vessel hull.' };
  }
  let cost = def.cost;
  let repCost = 0;
  if (method === 'requisitioned') {
    const req = checkFactionRequisitionEligibility(state, def);
    if (!req.eligible) {
      return { state, success: false, message: req.reason ?? 'Not eligible for faction requisition.' };
    }
    cost = req.cost;
    repCost = 8;
  }
  if (state.credits < cost) {
    return { state, success: false, message: `Requires ${cost.toLocaleString()} credits.` };
  }
  const callsign =
    (customCallsign ?? '').trim() ||
    (def.category === 'capital_flagship' ? 'Flagship Vigilant' : 'Vanguard Squadron');

  const nextFleet: FleetCommandState = {
    hullId: def.id,
    hullName: def.name,
    callsign,
    category: def.category,
    wingmenCount: 2,
    maxWingmen: def.maxWingmen,
    upgradeLevel: 1,
    readiness: 100,
    annualUpkeep: def.annualUpkeep,
    missionsCompleted: 0,
    eraCommissioned: state.eraId,
    escortShips: [],
    officers: [],
    loadouts: { weapons: null, defenses: null, flightDeck: null, ownedIds: [] },
    patrol: {
      directiveId: 'standby_reserve',
      sectorName: state.homeworld || 'Local Sector',
    },
    activeBattle: null,
    battleStats: { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 },
  };

  const nextRep =
    repCost > 0
      ? {
          ...state.factionRep,
          [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - repCost, -100, 100),
        }
      : state.factionRep;

  const verb = method === 'requisitioned' ? 'Requisitioned' : 'Commissioned';
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    factionRep: nextRep,
    fleetCommand: nextFleet,
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_comm',
        'milestone',
        `${verb} ${callsign}`,
        `Took command of ${callsign} (${def.name}) for ${cost.toLocaleString()} credits${repCost > 0 ? ` via faction requisition` : ''}.`
      ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: `${verb} ${callsign} (${def.name}).`,
  };
}

export function recruitSquadronWingman(state: CharacterState): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit wingmen while incarcerated.' };
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet command requires Age 18+.' };
  }
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a squadron or flagship first.' };
  const effectiveMax = getEffectiveMaxWingmen(fc);
  if (fc.wingmenCount >= effectiveMax) {
    return { state, success: false, message: 'Roster is at full complement.' };
  }
  const cost = 2400;
  if (state.credits < cost) {
    return { state, success: false, message: `Recruitment costs ${cost.toLocaleString()} cr.` };
  }
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    fleetCommand: {
      ...fc,
      wingmenCount: fc.wingmenCount + 1,
      readiness: clamp(fc.readiness + 5, 0, 100),
    },
  };
  return {
    state: nextState,
    success: true,
    message: `Recruited veteran pilot/officer to ${fc.callsign} (${fc.wingmenCount + 1}/${effectiveMax}).`,
  };
}

export function upgradeFleetHull(state: CharacterState): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot refit vessels while incarcerated.' };
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet drydock refits require Age 18+.' };
  }
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a squadron or flagship first.' };
  if (fc.upgradeLevel >= 3) {
    return { state, success: false, message: 'Hull armor and deflector shields are at Mk III max.' };
  }
  const cost = fc.upgradeLevel === 1 ? 12000 : 26000;
  if (state.credits < cost) {
    return { state, success: false, message: `Refit requires ${cost.toLocaleString()} credits.` };
  }
  const nextLvl = (fc.upgradeLevel + 1) as 2 | 3;
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - cost,
    fleetCommand: {
      ...fc,
      upgradeLevel: nextLvl,
      readiness: 100,
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_refit',
        'milestone',
        `${fc.callsign} Refitted to Mk ${nextLvl}`,
        `Upgraded ${fc.callsign} (${fc.hullName}) with military-grade shields and targeting computers.`
      ), state.chronicle),
  };
  return {
    state: nextState,
    success: true,
    message: `${fc.callsign} upgraded to Mk ${nextLvl} (-${cost.toLocaleString()} cr).`,
  };
}

export function executeFleetOperation(
  state: CharacterState,
  opId: FleetOperationId,
  rng: RngFn = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a squadron or flagship first.' };
  if (state.prison) return { state, success: false, message: 'Cannot command fleet operations from prison.' };
  const fleetGate = checkFleetCommandAccess(state.age);
  if (!fleetGate.allowed) {
    return { state, success: false, message: fleetGate.reason ?? 'Fleet operations require Age 18+.' };
  }
  if (state.chronicleSystems?.fleetLogistics?.mothballed) {
    return {
      state,
      success: false,
      message: 'Your fleet is mothballed in Orbital Drydock. Mobilize it before launching operations.',
    };
  }
  const apPrecheck = spendActionPoint(state, `fleet:op:${opId}`);
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  if (fc.lastMissionYear === state.currentYear) {
    return { state, success: false, message: 'Your fleet already executed a sector operation this year.' };
  }
  if (fc.readiness < 35) {
    return { state, success: false, message: 'Fleet readiness too low (<35%). Wait for annual repairs.' };
  }

  const power = computeFleetCombatPower(state);
  const sorties = getFleetQuickSorties();
  const op = sorties.find((s) => s.id === opId) ?? sorties[0];
  const formationBonuses = getActiveFleetFormationBonuses(state);
  const agg = computeFleetAggregateModifiers(state);
  const won = power + Math.round(agg.tacticalEdgeBonus * 0.4) + rng() * 35 >= op.difficulty;
  const baseReward = Math.round(op.reward * formationBonuses.fleetRewardMultiplier);
  const creditsGain = won ? baseReward : Math.round(baseReward * 0.25);
  const nextCredits = state.credits + creditsGain;
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + (won ? op.rep : -3), -100, 100),
  };

  const formationTag = formationBonuses.formation ? ` (${formationBonuses.formation.name})` : '';
  const { officers: nextOfficers, promotions } = grantFleetOfficersXp(
    fc.officers,
    won ? op.xpReward : Math.round(op.xpReward * 0.45)
  );
  const promoNote = promotions.length > 0 ? ` ${promotions.join('; ')}.` : '';
  const headline = won
    ? `Fleet Victory: ${op.title}`
    : `Contested Action: ${op.title}`;
  const body = won
    ? `${fc.callsign} (Power ${power}) executed ${op.title}${formationTag} cleanly (+${creditsGain.toLocaleString()} cr stipend, +${op.rep} faction standing).${promoNote}`
    : `${fc.callsign} (Power ${power}) met heavy resistance during ${op.title}${formationTag} and withdrew for repairs (+${creditsGain.toLocaleString()} cr salvage).${promoNote}`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    combat: won ? 2 : 1,
    morale: won ? 5 : -4,
  });

  const rawReadinessDrain = won ? op.readinessCost : op.readinessCost + 14;
  const readinessDrain = Math.max(
    4,
    Math.round(rawReadinessDrain * formationBonuses.readinessDrainMultiplier * agg.readinessDrainMultiplier)
  );
  const prevStats = fc.battleStats ?? { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 };

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    fleetCommand: {
      ...fc,
      readiness: clamp(fc.readiness - readinessDrain, 10, 100),
      missionsCompleted: fc.missionsCompleted + (won ? 1 : 0),
      lastMissionYear: state.currentYear,
      officers: nextOfficers,
      battleStats: {
        sortiesWon: prevStats.sortiesWon + (won ? 1 : 0),
        majorBattlesWon: prevStats.majorBattlesWon,
        shipsCaptured: prevStats.shipsCaptured,
      },
    },
    chronicle: prependChronicle(makeChronicle(state, 'fleet_op', won ? 'milestone' : 'warning', headline, body), state.chronicle),
  };

  return { state: nextState, success: true, message: headline };
}
