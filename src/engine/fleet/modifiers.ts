import { clampInteger as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import type { CharacterState, FleetCommandState } from '../types';
import { FLEET_DATA, normalizeFleetLoadouts } from './catalog';
import type { FleetAggregateModifiers } from './catalog';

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
