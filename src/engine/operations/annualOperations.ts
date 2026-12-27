import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type {
  ArchaeologyState,
  CharacterState,
  FleetCommandState,
  GameCatalog,
  RacingCareerState,
} from '../types';
import { AGE_GATES } from '../ageAndRoleGates';
import {
  computeFleetAggregateModifiers,
  generateOfficerRecruitPool,
  getFleetPatrolDirectives,
} from '../fleetExpansion';
import { makeChronicle } from './results';
import { generateBountyBoard } from './bountyGuild';
import { CELEBRITY_SPONSORSHIPS_CATALOG } from './celebrity';

// ============================================================================
// ANNUAL ECONOMY, YEARLY TICK & PHYSICAL-ONLY DYNASTY INHERITANCE
// ============================================================================
export function getAnnualSystems2To7Economy(state: CharacterState): {
  sponsorshipIncome: number;
  hyperlaneRoyalties: number;
  fleetUpkeep: number;
  fleetPatrolIncome: number;
} {
  if (state.prison) {
    return { sponsorshipIncome: 0, hyperlaneRoyalties: 0, fleetUpkeep: 0, fleetPatrolIncome: 0 };
  }
  const sponId = state.celebrity?.activeSponsorshipId ?? null;
  const sponDef =
    sponId && state.age >= AGE_GATES.CELEBRITY_STARDOM
      ? CELEBRITY_SPONSORSHIPS_CATALOG.find((s) => s.id === sponId)
      : undefined;
  const sponsorshipIncome = sponDef ? sponDef.annualPayout : 0;
  const hyperlaneRoyalties =
    state.age >= AGE_GATES.ARCHAEOLOGY_EXPEDITION
      ? (state.archaeology?.chartedHyperlanes ?? 0) * 1800
      : 0;
  // Inherited flagships/escorts are held in orbital family trust with 0 upkeep until Age 18+
  const fleetAgg = computeFleetAggregateModifiers(state);
  const isMothballed = Boolean(
    state.fleetCommand && state.chronicleSystems?.fleetLogistics?.mothballed
  );
  const fleetUpkeep =
    state.fleetCommand && state.age >= AGE_GATES.FLEET_COMMAND
      ? isMothballed
        ? Math.round(fleetAgg.netAnnualFleetUpkeep * 0.15)
        : fleetAgg.netAnnualFleetUpkeep
      : 0;
  const fleetPatrolIncome =
    state.fleetCommand && state.age >= AGE_GATES.FLEET_COMMAND && !isMothballed
      ? fleetAgg.annualPatrolIncome
      : 0;
  return { sponsorshipIncome, hyperlaneRoyalties, fleetUpkeep, fleetPatrolIncome };
}

export function tickSystems2To7Year(
  state: CharacterState,
  _catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (!state.alive) return state;

  const hangarLv = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  let nextFleet = state.fleetCommand;
  let nextFactionRep = state.factionRep;
  let patrolHeatDelta = 0;
  const isMothballed = Boolean(
    nextFleet && state.chronicleSystems?.fleetLogistics?.mothballed
  );
  if (nextFleet && !state.prison && state.age >= AGE_GATES.FLEET_COMMAND) {
    if (isMothballed) {
      // Fleet is parked in Orbital Drydock: no patrol rep/heat or readiness wear, only refresh officer candidates
      nextFleet = {
        ...nextFleet,
        officerRecruitPool: generateOfficerRecruitPool(state.currentYear, rng),
      };
    } else {
      const patrolId = nextFleet.patrol?.directiveId ?? 'standby_reserve';
      const patrolDef = getFleetPatrolDirectives().find((p) => p.id === patrolId);
      const readinessDelta = 22 + hangarLv * 4 + (patrolDef?.annualReadinessDelta ?? 0);
      const escortRecovery = 18 + hangarLv * 4;
      if (patrolDef && patrolDef.annualRepDelta !== 0 && state.factionId !== 'independent_civilian') {
        nextFactionRep = {
          ...nextFactionRep,
          [state.factionId]: clamp(
            (nextFactionRep[state.factionId] ?? 0) + patrolDef.annualRepDelta,
            -100,
            100
          ),
        };
      }
      if (patrolDef && patrolDef.annualHeatDelta !== 0) {
        patrolHeatDelta = patrolDef.annualHeatDelta;
      }
      nextFleet = {
        ...nextFleet,
        readiness: clamp(nextFleet.readiness + readinessDelta, 15, 100),
        escortShips: (nextFleet.escortShips ?? []).map((e) => ({
          ...e,
          integrity: clamp(e.integrity + escortRecovery, 15, 100),
        })),
        officerRecruitPool: generateOfficerRecruitPool(state.currentYear, rng),
      };
    }
  }

  let nextBounty = state.bountyGuild;
  if (
    nextBounty &&
    state.age >= AGE_GATES.BOUNTY_GUILD &&
    nextBounty.lastBoardRefreshYear !== state.currentYear
  ) {
    nextBounty = {
      ...nextBounty,
      availableBoard: generateBountyBoard(state.currentYear, rng, state.eraId),
      lastBoardRefreshYear: state.currentYear,
    };
  }

  let nextEspionage = state.espionage;
  let nextHeat = state.galactic_heat;
  let nextChronicle = state.chronicle;
  if (nextEspionage && nextEspionage.active && !state.prison && state.age >= 18) {
    const shadowLv = state.stronghold?.wingLevels?.shadow_relay ?? 0;
    const annualDecay = Math.max(2, 6 - shadowLv);
    const decayed = clamp(nextEspionage.coverIntegrity - annualDecay, 0, 100);
    if (decayed <= 0) {
      nextEspionage = {
        ...nextEspionage,
        active: false,
        coverIntegrity: 0,
        compromised: true,
      };
      nextHeat = clamp(nextHeat + 25, 0, 100);
      nextChronicle = prependChronicle(
        makeChronicle(
          state,
          'esp_decay_blown',
          'warning',
          `Cover Compromised: "${nextEspionage.codename}"`,
          `Neglected security protocols let auditors uncover your covert identity! You burned your dead-drop before arrest (+25 Galactic Heat).`
        ),
        nextChronicle,
      );
    } else {
      nextEspionage = {
        ...nextEspionage,
        coverIntegrity: decayed,
      };
    }
  }

  let nextCelebrity = state.celebrity;
  if (
    nextCelebrity &&
    state.age >= AGE_GATES.CELEBRITY_STARDOM &&
    nextCelebrity.fame > 15 &&
    (nextCelebrity.lastVentureYear === undefined ||
      Math.abs(state.currentYear - nextCelebrity.lastVentureYear) > 1)
  ) {
    nextCelebrity = {
      ...nextCelebrity,
      fame: clamp(nextCelebrity.fame - 2, 0, 100),
    };
  }

  return {
    ...state,
    galactic_heat: clamp(nextHeat + patrolHeatDelta, 0, 100),
    factionRep: nextFactionRep,
    fleetCommand: nextFleet,
    bountyGuild: nextBounty,
    espionage: nextEspionage,
    celebrity: nextCelebrity,
    chronicle: nextChronicle,
  };
}

/**
 * STRICT PHYSICAL-ONLY DYNASTY INHERITANCE (per user preference):
 * - Transfers ONLY physical vehicles, commissioned flagship + physical escort hulls & installed hardware, and physical excavated relics.
 * - Resets non-physical status: racing trophies/wins, wingmen/missions, living officers, patrol orders, battle logs, Bounty Guild rank/contracts,
 *   Espionage covert identity, Celebrity Fame/sponsorships, and charted hyperlane royalties.
 */
export function buildInheritedSystems2To7ForChild(parentState: CharacterState): {
  racingState?: RacingCareerState;
  fleetCommand?: FleetCommandState;
  archaeology?: ArchaeologyState;
  bountyGuild?: undefined;
  espionage?: undefined;
  celebrity?: undefined;
} {
  const inheritedRacing: RacingCareerState | undefined = parentState.racingState?.ownedRacer
    ? {
        ownedRacer: {
          ...parentState.racingState.ownedRacer,
          inheritedFromGeneration:
            parentState.racingState.ownedRacer.inheritedFromGeneration ?? parentState.generation,
        },
        racesEntered: 0,
        wins: 0,
        podiums: 0,
        championshipTrophies: [],
      }
    : undefined;

  const inheritedFleet: FleetCommandState | undefined = parentState.fleetCommand
    ? {
        ...parentState.fleetCommand,
        wingmenCount: 1,
        readiness: 100,
        missionsCompleted: 0,
        lastMissionYear: undefined,
        lastMajorBattleYear: undefined,
        escortShips: (parentState.fleetCommand.escortShips ?? []).map((e) => ({
          ...e,
          integrity: 100,
        })),
        officers: [],
        officerRecruitPool: undefined,
        lastOfficerRefreshYear: undefined,
        patrol: {
          directiveId: 'standby_reserve',
          sectorName: parentState.homeworld || 'Local Sector',
        },
        activeBattle: null,
        battleStats: { sortiesWon: 0, majorBattlesWon: 0, shipsCaptured: 0 },
        inheritedFromGeneration:
          parentState.fleetCommand.inheritedFromGeneration ?? parentState.generation,
      }
    : undefined;

  const inheritedRelics = parentState.archaeology?.ownedRelics ?? [];
  const inheritedArch: ArchaeologyState | undefined =
    inheritedRelics.length > 0
      ? {
          chartedHyperlanes: 0,
          expeditionsCompleted: 0,
          ownedRelics: inheritedRelics.map((r) => ({ ...r })),
          relicsDonated: 0,
        }
      : undefined;

  return {
    racingState: inheritedRacing,
    fleetCommand: inheritedFleet,
    archaeology: inheritedArch,
    bountyGuild: undefined,
    espionage: undefined,
    celebrity: undefined,
  };
}
