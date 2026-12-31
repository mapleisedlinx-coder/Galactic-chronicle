import { prependChronicle } from '../chronicle/entries';
import { clamp, formatGalacticYear, makeLogId } from '../enginePrimitives';
import type { CharacterState, ChronicleEntry, GameCatalog, HoloNetNewsItem } from '../types';
import type {
  AutonomousNpc,
  LivingGalaxy5State,
  RngFn,
  WorldConditionKind,
  WorldConditionRecord,
} from './records';
import { getFactionName, getPlanetName, makeWorldCondition } from './world';
import { createStageBeat, determineNextDueStage } from './encounters';
import { buildFuneralAccounts, ensureLivingGalaxy5 } from './initialState';

function advanceAutonomousNpc(
  npc: AutonomousNpc,
  nextYear: number,
  lg: LivingGalaxy5State,
  state: CharacterState,
  rng: RngFn
): AutonomousNpc {
  if (!npc.alive) return npc;

  const nextAge = npc.age + 1;
  // Realistic mortality check in old age or active wartime service
  const condition = lg.worldConditions[lg.contestedPlanetId];
  const wartimeHazard =
    condition?.kind === 'blockade' || condition?.kind === 'rebellion' ? 0.015 : 0.003;
  const ageHazard = nextAge >= 72 ? 0.08 : nextAge >= 62 ? 0.025 : 0;
  // Protect key cast before the blockade crisis unless extreme age, so scenario triggers organically;
  // after age 32 or extreme hazard, authentic mortality can occur.
  const canDie = nextAge >= 60 || (state.age >= 28 && lg.resolvedStages.includes('blockade_crisis'));
  if (canDie && rng() < wartimeHazard + ageHazard) {
    const deathCause =
      nextAge >= 65
        ? 'Natural causes'
        : npc.role === 'childhood_friend'
          ? `Fell in a border skirmish near ${lg.contestedPlanetName}`
          : npc.role === 'civilian_witness'
            ? `Lost during an orbital strike on ${lg.contestedPlanetName}'s lower ward`
            : `Killed in sector unrest on ${lg.contestedPlanetName}`;
    return {
      ...npc,
      age: nextAge,
      alive: false,
      deathYear: nextYear,
      deathCause,
      lastAutonomousAction: `Passed away (${deathCause}).`,
      history: [
        {
          year: nextYear,
          age: nextAge,
          summary: `Died: ${deathCause}.`,
        },
        ...npc.history,
      ].slice(0, 12),
    };
  }

  let career = npc.career;
  let rankTier = npc.rankTier;
  let factionId = npc.factionId;
  let factionName = npc.factionName;
  let income = npc.income;
  let loyalty = npc.loyalty;
  let familyStatus = npc.familyStatus;
  let action = '';

  const youthDecision = lg.decisions.find((d) => d.stage === 'youth_bond');

  if (npc.role === 'childhood_friend') {
    if (youthDecision?.choiceId === 'urge_civilian') {
      if (rankTier < 3 && nextAge >= 21) {
        rankTier = 3;
        career = 'Independent Relief Captain';
        income = 3800;
        action = `Turned down military recruitment and captained an independent cargo run out of ${lg.contestedPlanetName}.`;
      } else {
        action = `Expanded civilian freight contracts on ${lg.contestedPlanetName} while saving for a family hull.`;
      }
    } else {
      // Independent path toward rival faction fleet command
      if (factionId !== lg.opposingFactionId && nextAge >= 20) {
        factionId = lg.opposingFactionId;
        factionName = lg.opposingFactionName;
        rankTier = Math.max(rankTier, 2);
        career = `${lg.opposingFactionName} Naval Lieutenant`;
        income = 3400;
        loyalty = clamp(loyalty + 10, -100, 100);
        action = `Accepted a commission with ${lg.opposingFactionName}, leaving ${lg.contestedPlanetName} for fleet postings.`;
      } else if (factionId === lg.opposingFactionId && rankTier < 4 && nextAge >= 23) {
        rankTier = 4;
        career = `${lg.opposingFactionName} Fleet Admiral`;
        income = 6800;
        loyalty = clamp(loyalty + 8, -100, 100);
        action = `Promoted to ${career} and assigned to the ${lg.contestedPlanetName} sector task force.`;
      } else if (nextAge === 29 && !familyStatus.includes('Married')) {
        familyStatus = 'Married a fellow naval navigator; one child';
        action = `Celebrated a quiet wedding between deployments while commanding picket patrols.`;
      } else {
        action =
          factionId === lg.opposingFactionId
            ? `Led orbital readiness exercises for ${factionName} along the sector frontier.`
            : `Completed tactical navigation training while weighing competing faction offers.`;
      }
    }
  } else if (npc.role === 'civilian_witness') {
    if (lg.resolvedStages.includes('blockade_crisis') && rankTier < 4 && nextAge >= 30) {
      rankTier = 4;
      career = 'Planetary Assembly Councilor';
      income = 5200;
      action = `Won a seat on ${lg.contestedPlanetName}'s planetary assembly campaigning on civilian blockade protections.`;
    } else if (condition?.kind === 'blockade' || condition?.kind === 'famine') {
      action = `Coordinated emergency triage and ration queues across ${lg.contestedPlanetName}'s starport district.`;
    } else {
      action = `Published public health audits and pressed port authorities for emergency bacta reserves.`;
    }
  } else if (npc.role === 'commanding_officer') {
    if (rankTier < 5 && nextAge >= 44) {
      rankTier = 5;
      career = 'Sector Defense Marshal';
      income = 7200;
      action = `Elevated to ${career}, tightening customs inspections across the corridor.`;
    } else {
      action = `Reviewed garrison readiness reports and sealed border contingency directives.`;
    }
  } else {
    // local_broker
    if (condition?.kind === 'boom') {
      income = Math.round(npc.income * 1.06);
      action = `Profited from reconstruction freight pouring into ${lg.contestedPlanetName}.`;
    } else if (condition?.kind === 'blockade' || condition?.kind === 'shortage') {
      action = `Quietly archived wartime port manifests while keeping independent couriers flying.`;
    } else {
      action = `Brokered regional grain shipments and kept a weather eye on tariff changes.`;
    }
  }

  const netSavingsDelta = Math.round(income * 0.25);
  const savings = Math.max(0, npc.savings + netSavingsDelta);
  const history =
    action && npc.history[0]?.summary !== action
      ? [{ year: nextYear, age: nextAge, summary: action }, ...npc.history].slice(0, 12)
      : npc.history;

  return {
    ...npc,
    age: nextAge,
    factionId,
    factionName,
    career,
    rankTier,
    income,
    savings,
    loyalty,
    familyStatus,
    lastAutonomousAction: action,
    history,
  };
}

function buildLivingGalaxyNewsItem(
  condition: WorldConditionRecord,
  year: number,
  eraId: string
): HoloNetNewsItem {
  const category =
    condition.kind === 'blockade' || condition.kind === 'rebellion'
      ? 'conflict'
      : condition.kind === 'government_shift'
        ? 'politics'
        : 'economy';
  return {
    id: `lg5_news_${condition.planetId}_${condition.kind}_${year}`,
    year,
    eraId,
    category,
    bureau: `${condition.planetName} Sector Relay`,
    headline: condition.headline,
    summary: `${condition.summary} (${condition.causedBy})`,
    planetId: condition.planetId,
    planetName: condition.planetName,
  };
}

/**
 * Advances the Living Galaxy 5.0 simulation by one year inside ageUpYear().
 * Runs even for civilians so planetary crises impact local prices, wages, and HoloNet news.
 */
export function tickLivingGalaxy5Year(
  prevState: CharacterState,
  nextState: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  const hydrated = ensureLivingGalaxy5(prevState, catalog, rng);
  // Idempotency guard: never double-tick the exact same year
  if (hydrated.lastTickYear === nextState.currentYear && prevState.livingGalaxy5) {
    return { ...nextState, livingGalaxy5: hydrated };
  }

  const nextYear = nextState.currentYear;
  const nextAge = nextState.age;
  let lg: LivingGalaxy5State = {
    ...hydrated,
    lastTickYear: nextYear,
    worldConditions: { ...hydrated.worldConditions },
    npcs: hydrated.npcs.map((n) => ({ ...n, history: [...n.history] })),
    decisions: [...hydrated.decisions],
    firedBeatIds: [...hydrated.firedBeatIds],
    resolvedStages: [...hydrated.resolvedStages],
    worldHistory: [...hydrated.worldHistory],
  };

  // 1. Advance all autonomous NPCs independently
  lg.npcs = lg.npcs.map((npc) => advanceAutonomousNpc(npc, nextYear, lg, nextState, rng));

  // If the character died this year, capture funeral accounts strictly from surviving witnesses
  if (!nextState.alive) {
    lg.funeralAccounts = buildFuneralAccounts(lg, nextState.name);
    lg.activeBeat = null;
    return {
      ...nextState,
      livingGalaxy5: lg,
    };
  }

  // 2. Evolve planetary conditions (borders, governments, rebellions, booms, shortages, famine, migration)
  const contestedId = lg.contestedPlanetId;
  const contestedName = lg.contestedPlanetName;
  const previousCondition=lg.worldConditions[contestedId];
  const existingCondition=previousCondition&&(!previousCondition.eraId||previousCondition.eraId===nextState.eraId)?previousCondition:undefined;
  let newHeadlineCondition: WorldConditionRecord | null = null;
  let nextPlanetControlOverrides = nextState.galacticState?.planetControlOverrides;

  const shouldTriggerBlockade =
    (nextState.sandboxRules?.instability!==0||nextState.sandboxRules?.challenge!=null)&&
    !lg.firedBeatIds.includes('blockade_crisis') &&
    nextAge >= 23 &&
    (lg.resolvedStages.includes('youth_bond') || nextAge >= 24);

  if (shouldTriggerBlockade) {
    const blockade = makeWorldCondition(
      contestedId,
      contestedName,
      'blockade',
      nextYear,
      3,
      lg.opposingFactionId,
      lg.opposingFactionName,
      `${lg.opposingFactionName} deployed orbital picket cruisers around ${contestedName}, cutting commercial lanes.`
    );
    blockade.eraId=nextState.eraId;
    lg.worldConditions[contestedId] = blockade;
    newHeadlineCondition = blockade;
  } else if (!existingCondition || nextYear >= existingCondition.expiresYear) {
    // Most ordinary periods are uneventful. Retain the authored blockade
    // consequences, but do not turn its victims into permanent cycles of crisis.
    const draw = rng();
    const volatility = nextState.sandboxRules?.instability ?? 1;
    const fixed = nextState.sandboxRules?.history === 'fixed';
    let pickedKind: WorldConditionKind = 'stable';
    if (volatility !== 0) {
      if (existingCondition?.kind === 'blockade') {
        if (lg.blockadeChoiceId === 'profit_shortage' || lg.blockadeChoiceId === 'follow_orders')
          pickedKind = draw < 0.25 ? 'famine' : draw < 0.8 ? 'shortage' : 'stable';
        else
          pickedKind = draw < 0.2 ? 'migration' : draw < 0.45 ? 'boom' : 'stable';
      } else if (existingCondition?.kind === 'famine' || existingCondition?.kind === 'shortage') {
        pickedKind = draw < 0.2 ? 'boom' : 'stable';
      } else if (existingCondition?.kind === 'rebellion') {
        pickedKind = !fixed && draw < 0.25 ? 'government_shift' : draw < 0.4 ? 'boom' : 'stable';
      } else {
        const scale = volatility >= 3 ? 1.5 : 1;
        const region = catalog.planets.find(v => v.id === contestedId)?.region;
        const supply = nextState.winds?.regions.find(v => v.name === region)?.supply ?? 50;
        // Actual regional inventory makes shortages more likely; random severe
        // conflict is rare and never rewrites fixed historical administrations.
        const shortage = (supply < 35 ? 0.12 : 0.05) * scale;
        if (draw < shortage) pickedKind = 'shortage';
        else if (draw < shortage + 0.14 * scale) pickedKind = 'boom';
        else if (draw < shortage + 0.19 * scale) pickedKind = 'migration';
        else if (!fixed && draw < shortage + 0.21 * scale) pickedKind = 'rebellion';
      }
    }
    const switchesGovernment = pickedKind === 'government_shift';
    const rulingId = switchesGovernment
      ? existingCondition?.rulingFactionId === nextState.factionId
        ? lg.opposingFactionId
        : nextState.factionId
      : existingCondition?.rulingFactionId ?? nextState.factionId;
    const rulingName = getFactionName(catalog, rulingId);

    const cause =
      existingCondition?.kind === 'blockade'
        ? `Direct aftermath of the ${contestedName} blockade (${formatGalacticYear(existingCondition.startedYear)}).`
        : switchesGovernment
          ? `Regional political realignment shifted administration of ${contestedName} to ${rulingName}.`
          : pickedKind === 'stable'
            ? `Routine sector trade keeps ${contestedName} ports open.`
            : `Shifting galactic trade routes and sector politics reshaped ${contestedName} in ${formatGalacticYear(nextYear)}.`;

    const updatedCondition = makeWorldCondition(
      contestedId,
      contestedName,
      pickedKind,
      nextYear,
      pickedKind === 'stable' ? 4 : pickedKind === 'boom' ? 3 : 2,
      rulingId,
      rulingName,
      cause
    );
    updatedCondition.eraId=nextState.eraId;
    lg.worldConditions[contestedId] = updatedCondition;
    if (existingCondition?.kind !== updatedCondition.kind && (existingCondition || pickedKind !== 'stable')) newHeadlineCondition = updatedCondition;

    if (switchesGovernment && nextState.galacticState) {
      nextPlanetControlOverrides = {
        ...(nextState.galacticState.planetControlOverrides ?? {}),
        [contestedId]: rulingId,
      };
    }
  }

  // Also simulate a mild regional condition on the player's current planet if they moved away
  if (
    nextState.currentPlanetId &&
    nextState.currentPlanetId !== contestedId &&
    (!lg.worldConditions[nextState.currentPlanetId] || (lg.worldConditions[nextState.currentPlanetId].eraId&&lg.worldConditions[nextState.currentPlanetId].eraId!==nextState.eraId)||
      nextYear >= lg.worldConditions[nextState.currentPlanetId].expiresYear)
  ) {
    const curName = getPlanetName(catalog, nextState.currentPlanetId);
    const market = nextState.sandboxRules?.instability ?? 1;
    const region = catalog.planets.find(v => v.id === nextState.currentPlanetId)?.region;
    const supply = nextState.winds?.regions.find(v => v.name === region)?.supply ?? 50;
    const draw = rng();
    const kind: WorldConditionKind = market === 0 ? 'stable'
      : draw < (supply < 35 ? 0.15 : 0.05) ? 'shortage'
      : draw < 0.20 ? 'boom'
      : draw < 0.25 ? 'migration' : 'stable';
    const curCond = makeWorldCondition(
      nextState.currentPlanetId,
      curName,
      kind,
      nextYear,
      3,
      nextState.factionId,
      getFactionName(catalog, nextState.factionId),
      kind === 'stable' ? `Routine sector trade keeps ${curName} ports open.` : `Local sector traffic and regional supply lines shifted around ${curName}.`
    );
    curCond.eraId=nextState.eraId;
    lg.worldConditions[nextState.currentPlanetId] = curCond;
  }

  let updatedNews = nextState.holoNetNews ?? [];
  let updatedChronicle: ChronicleEntry[] = nextState.chronicle;

  if (newHeadlineCondition) {
    lg.worldHistory = [
      {
        year: nextYear,
        planetName: newHeadlineCondition.planetName,
        kind: newHeadlineCondition.kind,
        summary: newHeadlineCondition.summary,
        causedBy: newHeadlineCondition.causedBy,
      },
      ...lg.worldHistory,
    ].slice(0, 16);

    const newsItem = buildLivingGalaxyNewsItem(newHeadlineCondition, nextYear, nextState.eraId);
    if (!updatedNews.some((item) => item.id === newsItem.id)) {
      updatedNews = [newsItem, ...updatedNews].slice(0, 28);
    }

    if (nextState.currentPlanetId === newHeadlineCondition.planetId && newHeadlineCondition.kind !== 'stable') {
      const entryType: ChronicleEntry['type'] =
        newHeadlineCondition.severity === 'high' ? 'warning' : 'event';
      updatedChronicle = prependChronicle(
        {
          id: makeLogId('lg5_world', nextYear, nextAge, updatedChronicle.length + 1),
          year: nextYear,
          age: nextAge,
          type: entryType,
          title: `${newHeadlineCondition.planetName}: ${newHeadlineCondition.label}`,
          body: `${newHeadlineCondition.summary} (${newHeadlineCondition.causedBy})`,
        },
        updatedChronicle,
      );
    }
  }

  // 3. Queue the next due story stage strictly once (fire-once semantics)
  if (!lg.activeBeat || (shouldTriggerBlockade && lg.activeBeat.stage === 'youth_bond')) {
    const nextDueStage = shouldTriggerBlockade
      ? 'blockade_crisis'
      : determineNextDueStage(nextState, lg);
    if (nextDueStage && !lg.firedBeatIds.includes(nextDueStage)) {
      const beat = createStageBeat(nextDueStage, nextState, lg, catalog);
      if (beat) {
        lg.activeBeat = beat;
        lg.firedBeatIds.push(nextDueStage);
      }
    }
  } else {
    // Refresh active beat role lens & living-witness availability if the player aged a year before deciding
    const refreshed = createStageBeat(lg.activeBeat.stage, nextState, lg, catalog);
    if (refreshed) {
      lg.activeBeat = {
        ...refreshed,
        id: lg.activeBeat.id,
        year: lg.activeBeat.year,
      };
    }
  }

  return {
    ...nextState,
    holoNetNews: updatedNews,
    chronicle: updatedChronicle,
    galacticState:
      nextPlanetControlOverrides && nextState.galacticState
        ? {
            ...nextState.galacticState,
            planetControlOverrides: nextPlanetControlOverrides,
          }
        : nextState.galacticState,
    livingGalaxy5: lg,
  };
}
