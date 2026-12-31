import {replayActionRng} from '../replay/model';
import { AGE_GATES } from '../ageAndRoleGates';
import { lifeDecisionBusy } from '../lifeAvailability';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  GameCatalog,
  PlanetWorldRecord,
  WorldStoryChapterDef,
  WorldStoryChoiceDef,
} from '../types';
import {
  makeChronicleId,
  appendChronicle,
  getStandingTierForScore,
  resolvePlanetFromCatalog,
  resolvePlanetControllerId,
  resolveFactionDisplayName,
  resolveWorldProfile,
  assessWorldRegime,
} from './profile';
import {
  createInitialPlanetRecord,
  ensureWorldStoryState,
  getCombinedWorldCostDiscounts,
} from './standing';
import { computeWorldChoiceChance } from './arrivals';

export interface ActiveWorldStoryStatus {
  planetId: string;
  planetName: string;
  storylineTitle: string;
  chapterNumber: 1 | 2 | 3;
  totalChapters: 3;
  completed: boolean;
  lockReason: string | null;
  canAdvanceThisYear: boolean;
  chapter: WorldStoryChapterDef | null;
  notableMemories: string[];
}

export function getActiveWorldStoryChapter(
  state: CharacterState,
  catalog?: GameCatalog
): ActiveWorldStoryStatus {
  const ws = ensureWorldStoryState(state, catalog);
  const planetId = state.currentPlanetId;
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const controllerId = resolvePlanetControllerId(state, planetId, catalog);
  const profile = resolveWorldProfile(planet, resolveFactionDisplayName(controllerId, catalog));
  const record = ws.worldRecords[planetId];
  const ageEligible = state.age >= AGE_GATES.PLANETARY_STORYLINE;
  const completed = ageEligible && Boolean(record?.storyCompleted);
  const lockReason = !ageEligible ? `Local civic storylines unlock at age ${AGE_GATES.PLANETARY_STORYLINE}.` : lifeDecisionBusy(state) ? 'Resolve current decisions or travel before starting a planetary storyline.' : null;
  const chapterNumber = clamp(record?.storyChapter || 1, 1, 3) as 1 | 2 | 3;
  const chapter = completed || !ageEligible
    ? null
    : profile.chapters.find((c) => c.chapter === chapterNumber) ?? profile.chapters[0] ?? null;
  const canAdvanceThisYear = !completed && !lockReason && ws.lastStoryStepYear !== state.currentYear;

  return {
    planetId,
    planetName: planet?.name ?? record?.planetName ?? planetId,
    storylineTitle: ageEligible ? profile.storylineTitle : 'Local civic stories',
    lockReason,
    chapterNumber,
    totalChapters: 3,
    completed,
    canAdvanceThisYear,
    chapter,
    notableMemories: ageEligible ? record?.notableMemories ?? [] : [],
  };
}

export function advanceWorldStoryChapter(
  state: CharacterState,
  choiceId: string,
  catalog?: GameCatalog,
  rng: RngFn = replayActionRng(state,'world-story:'+choiceId)
): { state: CharacterState; success: boolean; completedStoryline: boolean; message: string } {
  const ws = ensureWorldStoryState(state, catalog);
  const status = getActiveWorldStoryChapter(state, catalog);

  if (status.lockReason) return { state, success: false, completedStoryline: false, message: status.lockReason };
  if (status.completed || !status.chapter) {
    return {
      state,
      success: false,
      completedStoryline: true,
      message: `You have already completed ${status.storylineTitle} on ${status.planetName}.`,
    };
  }
  if (!status.canAdvanceThisYear) {
    return {
      state,
      success: false,
      completedStoryline: false,
      message: `You have already advanced a planetary storyline this year—age up to continue on ${status.planetName}.`,
    };
  }

  const choice: WorldStoryChoiceDef | undefined =
    status.chapter.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, completedStoryline: false, message: 'Invalid storyline choice.' };
  }

  const cost = choice.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      completedStoryline: false,
      message: `Need ${cost.toLocaleString()} credits for this storyline choice.`,
    };
  }

  const chance = computeWorldChoiceChance(state, choice.statCheck);
  const passed = !choice.statCheck || rng() * 100 < chance;
  const discounts = getCombinedWorldCostDiscounts(state, status.planetId, catalog);
  const regime = assessWorldRegime(state, status.planetId, catalog);

  const isFinale = status.chapter.chapter === 3;
  const rawStandingDelta = (passed ? choice.standingDelta : Math.max(4, Math.round(choice.standingDelta * 0.45))) + (isFinale ? 8 : 0);
  const standingDelta =
    rawStandingDelta > 0
      ? Math.round(rawStandingDelta * (1 + discounts.standingGainBonusPct / 100))
      : rawStandingDelta;
  const creditsNet = (passed ? choice.creditsDelta : Math.round(choice.creditsDelta * 0.35)) - cost;
  const moraleDelta = passed ? choice.moraleDelta : Math.max(1, Math.round(choice.moraleDelta * 0.4));
  const repDelta = passed ? choice.repDelta : Math.max(1, Math.round(choice.repDelta * 0.4));
  const heatDelta =
    choice.heatDelta > 0
      ? Math.round(choice.heatDelta * regime.heatGainModifier)
      : choice.heatDelta;

  const existingRecord = ws.worldRecords[status.planetId];
  const nextStanding = clamp((existingRecord?.standing ?? 0) + standingDelta, -100, 100);
  const nextMemories = Array.from(
    new Set([...(existingRecord?.notableMemories ?? []), status.chapter.memoryTag])
  );
  const nextChapterNum: 0 | 1 | 2 | 3 = isFinale ? 3 : ((status.chapter.chapter + 1) as 1 | 2 | 3);

  const nextRecord: PlanetWorldRecord = {
    ...(existingRecord ??
      createInitialPlanetRecord(status.planetId, status.planetName, regime.controllerId, state.currentYear)),
    standing: nextStanding,
    storyChapter: nextChapterNum,
    storyCompleted: isFinale,
    notableMemories: nextMemories,
    lastVisitYear: state.currentYear,
  };

  // Personal balances are signed. A local choice may reduce debt only by
  // its actual quoted net; it must never silently forgive the remainder.
  const nextCredits = state.credits + creditsNet;
  const nextMorale = clamp((state.stats.morale ?? 50) + moraleDelta, 0, 100);
  const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
  const repTarget = regime.controllerId !== 'independent' ? regime.controllerId : state.factionId;
  const nextFactionRep = {
    ...state.factionRep,
    [repTarget]: clamp((state.factionRep[repTarget] ?? 0) + repDelta, -100, 100),
  };

  const outcomeNarrative = passed ? choice.outcomeSuccess : choice.outcomeFail;
  const tier = getStandingTierForScore(nextStanding);
  const finaleNote = isFinale
    ? ` Storyline Complete! Your deeds across ${status.planetName} earn enduring renown (${tier.label}).`
    : '';
  const body = `At ${status.chapter.landmark} on ${status.planetName}: ${outcomeNarrative}${finaleNote}`;

  const nextChronicle = appendChronicle(
    state.chronicle,
    {
      year: state.currentYear,
      age: state.age,
      type: isFinale ? 'milestone' : 'event',
      title: `${status.storylineTitle} — Ch. ${status.chapter.chapter}: ${status.chapter.title}`,
      body,
    },
    makeChronicleId(`world_story_c${status.chapter.chapter}`, state)
  );

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextFactionRep,
    stats: {
      ...state.stats,
      morale: nextMorale,
    },
    worldStory: {
      ...ws,
      worldRecords: {
        ...ws.worldRecords,
        [status.planetId]: nextRecord,
      },
      lastStoryStepYear: state.currentYear,
    },
    chronicle: nextChronicle,
  };

  return {
    state: nextState,
    success: true,
    completedStoryline: isFinale,
    message: body,
  };
}
