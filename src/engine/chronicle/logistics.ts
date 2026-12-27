import { clampRange as clamp } from '../limits';
import { AGE_GATES, checkFleetCommandAccess } from '../ageAndRoleGates';
import type { CharacterState } from '../types';
import { computeFleetAggregateModifiers } from '../fleetExpansion';
import { makeChronicleEntry, ensureChronicleSystems } from './records';
import type { FleetLogisticsReport } from './records';

/**
 * Starsector-inspired Operational Logistics, Combat Readiness, and Peacetime Mothballing.
 */
export function getFleetLogisticsReport(character: CharacterState): FleetLogisticsReport {
  const sys = ensureChronicleSystems(character);
  const fleet = character.fleetCommand;
  const activeWarships =
    (fleet?.hullId ? 1 : 0) + (fleet?.escortShips?.length ?? 0);
  const activeSquadrons = fleet?.wingmenCount ?? 0;

  const inFamilyTrust = character.age < AGE_GATES.FLEET_COMMAND;
  const fleetAgg = fleet ? computeFleetAggregateModifiers(character) : null;
  const baseAnnualUpkeep = inFamilyTrust
    ? 0
    : fleetAgg
      ? fleetAgg.netAnnualFleetUpkeep
      : activeWarships * 2800 + activeSquadrons * 650;

  const mothballed = sys.fleetLogistics.mothballed && activeWarships + activeSquadrons > 0;
  const effectiveAnnualUpkeep = inFamilyTrust
    ? 0
    : mothballed
      ? Math.round(baseAnnualUpkeep * 0.15)
      : baseAnnualUpkeep;

  const combatReadiness = clamp(
    fleet ? Math.min(sys.fleetLogistics.combatReadiness, fleet.readiness ?? 100) : sys.fleetLogistics.combatReadiness,
    0,
    100
  );
  const mobilizationCost = Math.max(1200, Math.round(baseAnnualUpkeep * 0.45));
  const missingCr = Math.max(0, 100 - combatReadiness);
  const refitToFullCost = Math.round(missingCr * (45 + activeWarships * 30));

  const readinessLabel: FleetLogisticsReport['readinessLabel'] = mothballed
    ? 'Mothballed'
    : combatReadiness >= 75
      ? 'Combat Ready'
      : combatReadiness >= 40
        ? 'Degraded'
        : 'Low Readiness';

  return {
    combatReadiness,
    mothballed,
    activeWarships,
    activeSquadrons,
    baseAnnualUpkeep,
    effectiveAnnualUpkeep,
    mobilizationCost,
    refitToFullCost,
    readinessLabel,
  };
}

export function toggleFleetMothball(character: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const fleetGate = checkFleetCommandAccess(character.age);
  if (!fleetGate.allowed) {
    return {
      state: character,
      success: false,
      message: fleetGate.reason ?? `Requires Age ${AGE_GATES.FLEET_COMMAND}+ to manage fleet drydock.`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const report = getFleetLogisticsReport(character);
  if (report.activeWarships + report.activeSquadrons === 0) {
    return {
      state: character,
      success: false,
      message: 'Commission a flagship or squadron first before using Orbital Drydock.',
    };
  }

  if (!report.mothballed) {
    const saved = report.baseAnnualUpkeep - Math.round(report.baseAnnualUpkeep * 0.15);
    return {
      state: {
        ...character,
        chronicleSystems: {
          ...sys,
          fleetLogistics: {
            ...sys.fleetLogistics,
            mothballed: true,
          },
        },
        chronicle: [
          makeChronicleEntry(
            character,
            'mothball',
            'career',
            'Fleet Mothballed in Orbital Drydock',
            `Slashed fleet upkeep by 85% (saving ${saved.toLocaleString()} cr/yr) while flying your nimble personal vessel.`
          ),
          ...character.chronicle,
        ].slice(0, 220),
      },
      success: true,
      message: `Capital fleet mothballed in orbital drydock (-85% annual upkeep, saving ${saved.toLocaleString()} cr/yr).`,
    };
  }

  if (character.credits < report.mobilizationCost) {
    return {
      state: character,
      success: false,
      message: `Mobilization requires ${report.mobilizationCost.toLocaleString()} cr to re-crew and fuel capital hulls.`,
    };
  }

  return {
    state: {
      ...character,
      credits: character.credits - report.mobilizationCost,
      fleetCommand: character.fleetCommand
        ? { ...character.fleetCommand, readiness: 100 }
        : character.fleetCommand,
      chronicleSystems: {
        ...sys,
        fleetLogistics: {
          ...sys.fleetLogistics,
          mothballed: false,
          combatReadiness: 100,
          lastMobilizedYear: character.currentYear,
        },
      },
      chronicle: [
        makeChronicleEntry(
          character,
          'mobilize',
          'career',
          'Fleet Mobilized From Drydock',
          `Paid ${report.mobilizationCost.toLocaleString()} cr mobilization refit — Combat Readiness restored to 100%.`
        ),
        ...character.chronicle,
      ].slice(0, 220),
    },
    success: true,
    message: `Fleet mobilized for ${report.mobilizationCost.toLocaleString()} cr. Combat Readiness restored to 100%.`,
  };
}

export function restoreFleetCombatReadiness(character: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const fleetGate = checkFleetCommandAccess(character.age);
  if (!fleetGate.allowed) {
    return {
      state: character,
      success: false,
      message: fleetGate.reason ?? `Requires Age ${AGE_GATES.FLEET_COMMAND}+ for fleet drydock refits.`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const report = getFleetLogisticsReport(character);
  if (report.combatReadiness >= 100) {
    return { state: character, success: false, message: 'Fleet Combat Readiness is already at 100%.' };
  }
  if (character.credits < report.refitToFullCost) {
    return {
      state: character,
      success: false,
      message: `Full refit requires ${report.refitToFullCost.toLocaleString()} cr.`,
    };
  }

  return {
    state: {
      ...character,
      credits: character.credits - report.refitToFullCost,
      fleetCommand: character.fleetCommand
        ? { ...character.fleetCommand, readiness: 100 }
        : character.fleetCommand,
      chronicleSystems: {
        ...sys,
        fleetLogistics: {
          ...sys.fleetLogistics,
          combatReadiness: 100,
        },
      },
    },
    success: true,
    message: `Fleet refitted for ${report.refitToFullCost.toLocaleString()} cr. Combat Readiness is 100%.`,
  };
}
