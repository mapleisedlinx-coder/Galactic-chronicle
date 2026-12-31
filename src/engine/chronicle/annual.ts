import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import type { CharacterState, ChronicleSystemsState, GameCatalog } from '../types';
import { ensureChronicleSystems } from './records';
import { getFleetLogisticsReport } from './logistics';

/**
 * Annual turn hook executed inside ageUpYear:
 * Processes Fleet Logistics upkeep & Combat Readiness drift.
 */
export function tickChronicleSystemsOnAgeUp(
  character: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  const sys = ensureChronicleSystems(character, catalog, rng);
  const fleetReport = getFleetLogisticsReport(character);

  const inFamilyTrust = character.age < AGE_GATES.FLEET_COMMAND;
  const upkeepPaid = inFamilyTrust ? 0 : fleetReport.effectiveAnnualUpkeep;
  const extraUpkeepToDeduct =
    inFamilyTrust || character.fleetCommand ? 0 : Math.min(Math.max(0,character.credits), upkeepPaid);
  const nextCredits = character.credits - extraUpkeepToDeduct;
  const crDelta =
    inFamilyTrust || fleetReport.mothballed
      ? 0
      : fleetReport.activeWarships > 0
        ? -3
        : 0;
  const nextCr = clamp(sys.fleetLogistics.combatReadiness + crDelta, 20, 100);

  return {
    ...character,
    credits: nextCredits,
    chronicleSystems: {
      ...sys,
      fleetLogistics: {
        ...sys.fleetLogistics,
        combatReadiness: nextCr,
        lastUpkeepPaid: character.fleetCommand ? upkeepPaid : extraUpkeepToDeduct,
      },
    },
  };
}

/**
 * Dynasty Succession helper called by continueAsChild:
 * Gives the heir a fresh personal chronicle systems state (no inherited scars/nemeses,
 * and fresh un-mothballed fleet drydock readiness).
 */
export function buildInheritedChronicleSystemsForChild(
  parentState: CharacterState,
  childDraft: Pick<
    CharacterState,
    'eraId' | 'factionId' | 'currentYear' | 'age' | 'stats' | 'forceSensitive' | 'forceAlignment'
  >,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): ChronicleSystemsState {
  const fresh = ensureChronicleSystems(
    {
      ...parentState,
      ...childDraft,
      chronicleSystems: undefined,
    },
    catalog,
    rng
  );
  return {
    ...fresh,
    scarsAndTransformations: [],
    nemesisLedger: [],
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
    fleetLogistics: {
      combatReadiness: 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
  };
}
