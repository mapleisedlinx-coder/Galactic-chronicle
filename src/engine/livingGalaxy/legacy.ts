import type { CharacterState, GameCatalog } from '../types';
import type {
  InheritedClassifiedRecord,
  LivingGalaxy5State,
  LivingGalaxyDashboardBrief,
  LivingGalaxyEconomyEffect,
  RngFn,
} from './records';
import { activeWorldCondition, detectRoleLens, getPlanetName, getRoleLensLabel } from './world';
import { createStageBeat, canAccessLivingStage } from './encounters';
import { buildFuneralAccounts, ensureLivingGalaxy5 } from './initialState';

/**
 * Computes real economic effects of Living Galaxy 5.0 planetary conditions on the player's current world.
 * Applies to military, merchants, AND civilians equally so living on a blockaded world changes real costs & wages.
 */
export function getLivingGalaxy5EconomyEffect(state: CharacterState): LivingGalaxyEconomyEffect {
  const lg = state.livingGalaxy5;
  if (!lg) {
    return {
      livingCostMultiplier: 1,
      salaryMultiplier: 1,
      travelRisk: 0,
      activeCondition: null,
    };
  }
  const cond =
    activeWorldCondition(state, state.currentPlanetId) ??
    (state.birthPlanetId === state.currentPlanetId
      ? activeWorldCondition(state, lg.contestedPlanetId)
      : undefined) ??
    null;

  if (!cond) {
    return {
      livingCostMultiplier: 1,
      salaryMultiplier: 1,
      travelRisk: 0,
      activeCondition: null,
    };
  }

  return {
    livingCostMultiplier: cond.priceMultiplier,
    salaryMultiplier: cond.salaryMultiplier,
    travelRisk: cond.travelRisk,
    activeCondition: cond,
  };
}

/**
 * Builds the heir's Living Galaxy 5.0 state during succession.
 * Preserves parent's classified orders, traceable history & living-witness funeral accounts,
 * while giving the heir their own fresh childhood friend, own relationships, and own decisions.
 */
export function inheritLivingGalaxy5ForHeir(
  parentState: CharacterState,
  heirState: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): LivingGalaxy5State {
  const parentLg = ensureLivingGalaxy5(parentState, catalog, rng);
  const funeralAccounts =
    parentLg.funeralAccounts.length > 0
      ? parentLg.funeralAccounts
      : buildFuneralAccounts(parentLg, parentState.name);

  const blockade = parentLg.decisions.find((d) => d.stage === 'blockade_crisis');
  const inheritedLegacy: InheritedClassifiedRecord | null = blockade
    ? {
        parentName: parentState.name,
        parentEraId: parentState.eraId,
        decisionYear: blockade.year,
        planetName: blockade.planetName,
        choiceLabel: blockade.choiceLabel,
        outcome: blockade.outcome,
        classifiedSummary:
          parentLg.classifiedOrderSummary ??
          `${parentState.name} chose "${blockade.choiceLabel}" during the ${blockade.planetName} blockade.`,
        sealedStatus:
          parentLg.classifiedStatus === 'none' ? 'sealed' : parentLg.classifiedStatus,
        funeralAccounts,
      }
    : parentLg.inheritedLegacy;

  // Fresh world & fresh cast for the heir's own generation, keeping world history continuity
  const freshHeirLg = ensureLivingGalaxy5(
    { ...heirState, livingGalaxy5: undefined },
    catalog,
    rng
  );

  // Clear auto-seeded youth beat if heir has an immediate inherited dossier reckoning
  const heirLg: LivingGalaxy5State = {
    ...freshHeirLg,
    inheritedLegacy,
    funeralAccounts,
    worldHistory: [...parentLg.worldHistory.slice(0, 8), ...freshHeirLg.worldHistory].slice(0, 16),
  };

  if (inheritedLegacy && heirState.age >= 16) {
    const reckoningBeat = createStageBeat('heir_reckoning', heirState, heirLg, catalog);
    if (reckoningBeat) {
      heirLg.activeBeat = reckoningBeat;
      heirLg.firedBeatIds = Array.from(new Set([...heirLg.firedBeatIds, 'heir_reckoning']));
    }
  }

  return heirLg;
}

/**
 * Returns a clean, dashboard-ready snapshot of Living Galaxy 5.0 for TodayPriorityDeck,
 * LifeOverview, and LivingGalaxy5Card.
 */
export function getLivingGalaxy5DashboardBrief(
  state: CharacterState,
  catalog: GameCatalog
): LivingGalaxyDashboardBrief {
  const lg = ensureLivingGalaxy5(state, catalog);
  const currentPlanetName = getPlanetName(catalog, state.currentPlanetId, state.homeworld);
  const snapshot = state.livingGalaxy5 ? state : { ...state, livingGalaxy5: lg };
  const currentCondition = activeWorldCondition(snapshot, state.currentPlanetId) ?? null;
  const contestedCondition = activeWorldCondition(snapshot, lg.contestedPlanetId) ?? null;
  const roleLens = detectRoleLens(state, catalog);
  const activeBeat = lg.activeBeat && canAccessLivingStage(state,lg.activeBeat.stage) ? lg.activeBeat : null;

  let nextMilestoneHint = 'Advance the year to see how autonomous people and borders shift.';
  if (activeBeat) {
    nextMilestoneHint = `Decision waiting now: ${activeBeat.title}.`;
  } else if (!lg.firedBeatIds.includes('youth_bond') && state.age < 16) {
    nextMilestoneHint = `At age 16, your childhood friend on ${lg.contestedPlanetName} faces a career crossroads.`;
  } else if (!lg.firedBeatIds.includes('blockade_crisis')) {
    nextMilestoneHint = `Border friction around ${lg.contestedPlanetName} is building toward a crisis in your early 20s.`;
  } else if (!lg.firedBeatIds.includes('tribunal_aftermath')) {
    nextMilestoneHint = 'Your blockade decision will come due for review next year.';
  } else if (!lg.firedBeatIds.includes('witness_return')) {
    nextMilestoneHint = 'People who witnessed the blockade are climbing in politics and will return in your 30s.';
  } else if (!lg.firedBeatIds.includes('rebellion_ask')) {
    nextMilestoneHint = 'Unrest is simmering across the sector; old allies may ask for your help in your 40s.';
  } else if (!lg.firedBeatIds.includes('classified_orders')) {
    nextMilestoneHint = 'In your 50s, the next generation may uncover your classified blockade orders.';
  } else {
    nextMilestoneHint = 'Your blockade record and surviving witnesses are ready to pass on to your playable heir.';
  }

  return {
    currentPlanetName,
    currentCondition,
    contestedCondition,
    roleLens,
    roleLensLabel: getRoleLensLabel(roleLens),
    activeBeat: state.sandboxRules?.history === 'fixed' && activeBeat?.stage === 'rebellion_ask'
      ? { ...activeBeat, choices: activeBeat.choices.map(v => v.id !== 'back_rebellion' ? v : {
          ...v, summary: 'Fund the local relief effort. Historical borders will hold.',
          riskPreview: { ...v.riskPreview, civilians: 'Shelter displaced families', rank: '+16 heat · Borders held' },
        }) }
      : activeBeat,
    closestPeople: lg.npcs,
    recentDecisions: lg.decisions,
    worldHistory: lg.worldHistory,
    inheritedLegacy: lg.inheritedLegacy,
    funeralAccounts: lg.funeralAccounts,
    lastFeedback: lg.lastFeedback,
    nextMilestoneHint,
  };
}
