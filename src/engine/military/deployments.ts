import { AGE_GATES } from '../ageAndRoleGates';
import type {
  CharacterState,
  GameCatalog,
  MilitaryCommandScale,
  MilitaryDeploymentOption,
  MilitaryTheater,
} from '../types';
import {
  COMBAT_CATALOG,
  getAdversaryProfile,
  getCombatCommandScale,
  pickTargetLocation,
  scaleValueForRank,
} from './rules';
import type { RawScenarioDef } from './rules';

/**
 * Returns 3 tailored Space (Navy) or Ground (Army) combat deployments for Active Duty.
 */
export function getAvailableMilitaryDeployments(
  state: CharacterState,
  catalog: GameCatalog,
  theater: MilitaryTheater
): MilitaryDeploymentOption[] {
  if (state.age < AGE_GATES.FRONT_LINE_OP || !state.alive || state.prison) return [];
  const job = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ?? null
    : null;
  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);
  const adversary = getAdversaryProfile(state.factionId);
  const { locationName, targetPlanetId } = pickTargetLocation(state, catalog);

  const rawPool =
    theater === 'space' ? COMBAT_CATALOG.spaceScenarios : COMBAT_CATALOG.groundScenarios;

  // Pick 3 rank-appropriate scenarios: Frontline gets first 3 (if available) or standard/veteran; Officer/High Command gets escalated ladder
  let selected: RawScenarioDef[];
  if (scale === 'high_command') {
    selected = rawPool.slice(-3);
  } else if (scale === 'officer') {
    selected = [rawPool[0], rawPool[2], rawPool[3]].filter(Boolean);
  } else {
    selected = rawPool.slice(0, 3);
  }

  return selected.map((scen) => {
    const scenScale: MilitaryCommandScale =
      scen.difficulty === 'elite'
        ? 'high_command'
        : scen.minScale === 'officer' && scale !== 'frontline'
          ? 'officer'
          : scale;
    const enemyForceName =
      theater === 'space' ? adversary.space[scenScale] : adversary.ground[scenScale];

    return {
      id: scen.id,
      theater,
      difficulty: scen.difficulty,
      minScale: scen.minScale,
      title: scen.title,
      briefing: scen.briefing,
      locationName:
        theater === 'space' ? `Orbit of ${locationName}` : `${locationName} Front`,
      targetPlanetId,
      enemyFactionName: adversary.enemyFactionName,
      enemyForceName,
      maxRounds: scen.maxRounds,
      enemyIntegrity: scen.enemyIntegrity,
      enemyPower: scen.enemyPower,
      rewardCredits: scaleValueForRank(scen.rewardCredits, rankTier),
      rewardMerit: scen.rewardMerit,
      rewardRep: scen.rewardRep,
      warfrontShift: scen.warfrontShift,
      hegemonyShift: scen.hegemonyShift,
    };
  });
}
