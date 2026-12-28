import { clampRange as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import { makeMonotonicChronicleId } from '../chronicleIds';
import { GALACTIC_CANON_IMPACT_MIN_TIER, GALACTIC_SECTOR_IMPACT_MIN_TIER } from '../livingHistory';
import type {
  CharacterState,
  DivergenceForkChoice,
  DivergenceThreadId,
  GameCatalog,
  HoloNetNewsItem,
  ReactiveDivergenceRipple,
} from '../types';
import {
  getThreadMeta,
  deriveThreadStage,
  deriveBranchTitle,
  getEffectiveDivergenceRankTier,
  ensureReactiveDivergenceState,
} from './threads';
import { latestCatalyst,threadExistsInEra } from './context';
import { spawnDivergenceSplinter } from './splinters';

export function enactReactiveDivergenceFork(
  state: CharacterState,
  catalog: GameCatalog,
  threadId: DivergenceThreadId,
  forkChoice: DivergenceForkChoice
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: `Cannot enact historical timeline forks while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to enact historical timeline forks (currently Age ${state.age}).`,
    };
  }
  if (
    state.sandboxRules?.history === 'fixed' &&
    (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise')
  ) {
    return {
      state,
      success: false,
      message: 'Historical timeline mode protects canon from fractures. Switch to Living or Divergent history to branch.',
    };
  }

  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  if (rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    return {
      state,
      success: false,
      message: `Personal Scope (Tier ${rankTier}): Requires Sector High Command Rank Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ to stabilize sector threads, or Apex Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to fracture Galactic Canon.`,
    };
  }
  if (
    (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise') &&
    rankTier < GALACTIC_CANON_IMPACT_MIN_TIER
  ) {
    return {
      state,
      success: false,
      message: `Requires Apex Rank Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to permanently fracture Galactic Canon (Current: Tier ${rankTier}; Sector Command can enact Stabilize Canon).`,
    };
  }

  const current = ensureReactiveDivergenceState(state);
  const target = current.threads.find((t) => t.id === threadId && threadExistsInEra(t.id,state.eraId));
  if (!target) {
    return { state, success: false, message: 'Unknown divergence causal thread.' };
  }
  if (target.progress < 65) {
    return {
      state,
      success: false,
      message: `${target.label} needs at least 65% causal pressure before enacting a historical fork (currently ${target.progress}%).`,
    };
  }
  if(target.forkYear===state.currentYear) return {state,success:false,message:"That historical settlement was already made this year."};
  if (target.forkChoice === forkChoice) {
    return {
      state,
      success: false,
      message: `${target.label} is already locked into that historical fork.`,
    };
  }

  const meta = getThreadMeta(threadId);
  const title =
    forkChoice === 'fracture_open'
      ? meta.fractureTitle
      : forkChoice === 'shadow_compromise'
        ? meta.compromiseTitle
        : meta.stabilizeTitle;
  const summary =
    forkChoice === 'fracture_open'
      ? meta.fractureSummary
      : forkChoice === 'shadow_compromise'
        ? meta.compromiseSummary
        : meta.stabilizeSummary;

  const catalyst=latestCatalyst(current.inputLog,threadId);
  const ripple: ReactiveDivergenceRipple = {
    id: `rip_${threadId}_${state.currentYear}_${current.ripples.length + 1}`,
    threadId,
    forkChoice,
    title,
    summary,
    enactedYear: state.currentYear,
    enactedByGeneration: state.generation ?? 1,
    active: true,planetId:catalyst?.planetId??state.currentPlanetId,actorPlanetId:state.currentPlanetId,eraId:state.eraId,actorId:state.id,actorName:state.name,actorFactionId:state.factionId,
    catalystId:catalyst?.id,catalystSummary:catalyst?.summary,
  };

  const counterBacklash =
    forkChoice === 'fracture_open' ? 22 : forkChoice === 'shadow_compromise' ? 12 : -15;

  const nextThreads = current.threads.map((t) => {
    if (t.id === threadId) {
      const nextProg = forkChoice === 'stabilize_canon' ? Math.max(40, t.progress - 15) : 100;
      return {
        ...t,
        progress: nextProg,
        stage: deriveThreadStage(nextProg, forkChoice),
        forkChoice,
        forkYear: state.currentYear,
        keynoteShift: summary,
      };
    }
    if (t.id === meta.counterThreadId) {
      return {
        ...t,
        counterPressure: clamp((t.counterPressure ?? 0) + counterBacklash, 0, 100),
      };
    }
    return t;
  });

  const nextSplinters =
    forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise'
      ? spawnDivergenceSplinter(state, catalog, {
          threadId,
          foundingCause: `${title}: ${summary}`,
          initialStrength: forkChoice === 'fracture_open' ? 68 : 52,
        })
      : (current.splinters ?? []).map(sp=>sp.linkedThreadId===threadId?{...sp,strength:Math.max(10,sp.strength-20),posture:'contested' as const}:sp);

  const divBoost = forkChoice === 'fracture_open' ? 16 : forkChoice === 'shadow_compromise' ? 10 : -8;
  const nextDiv = clamp(current.divergenceIndex + divBoost, 0, 100);
  const nextRipples = [ripple, ...current.ripples.map(r=>r.threadId===threadId?{...r,active:false}:r)].slice(0, 36);
  const nextBranch = deriveBranchTitle(nextThreads, nextDiv, state);

  const era = catalog.eras.find((e) => e.id === state.eraId);
  const planet = catalog.planets.find((p) => p.id === ripple.planetId);
  const breakingNews: HoloNetNewsItem = {
    id: `hn_fork_${threadId}_${state.currentYear}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline: `TIMELINE FORK: ${title} (${state.name})`,
    summary: `${summary} [${era?.name ?? state.eraId}]`,
    bureau: `${planet?.name ?? state.homeworld} Chrono-Dispatch`,
    planetId: ripple.planetId??state.currentPlanetId,
    planetName: planet?.name ?? state.homeworld,
    relatedLoreId: threadId,
  };

  const nextGalacticState =
    state.galacticState && (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise')
      ? {
          ...state.galacticState,
          timelineMode: 'divergent' as const,
          divergenceCount: (state.galacticState.divergenceCount ?? 0) + 1,
        }
      : state.galacticState;

  const existingLoreMaster = state.localLoreMaster ?? {
    transcripts: [],
    chroniclePlateSeeds: [],
    lastConsultedYear: null,
  };

  const nextState: CharacterState = {
    ...state,
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 6, 0, 100),
      charisma: clamp(state.stats.charisma + (forkChoice === 'stabilize_canon' ? 1 : 2), 0, 100),
    },
    divergenceEngine: {
      ...current,
      divergenceIndex: nextDiv,
      timelineBranchTitle: nextBranch,
      threads: nextThreads,
      ripples: nextRipples,
      splinters: nextSplinters,
    },
    localLoreMaster: {
      ...existingLoreMaster,
      chroniclePlateSeeds: [
        `FORK ENACTED: ${title} (${meta.label})`,
        ...existingLoreMaster.chroniclePlateSeeds,
      ].slice(0, 20),
    },
    holoNetNews: [breakingNews, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: [
      {
        id: makeMonotonicChronicleId('div_fork', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Divergence Fork Enacted: ${title}`,
        body: `${summary} (Causal Thread: ${meta.label} · Timeline Index ${nextDiv}%)`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  return {
    state: nextState,
    success: true,
    message: `Enacted "${title}" on ${meta.label}! Timeline Index is now ${nextDiv}%.`,
  };
}
