import { clampRange as clamp } from '../limits';
import type { CharacterState, GameCatalog, PlanetWorldRecord, WorldStoryState } from '../types';
import {
  makeChronicleId,
  appendChronicle,
  getStandingTierForScore,
  resolvePlanetFromCatalog,
  resolveFactionDisplayName,
  resolveWorldProfile,
  assessWorldRegime,
} from './profile';
import { createInitialPlanetRecord, ensureWorldStoryState } from './standing';

export function tickAnnualWorldStory(
  state: CharacterState,
  catalog?: GameCatalog
): {
  state: CharacterState;
  regimeShifted: boolean;
  regimeShiftSummary: string | null;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const planetId = state.currentPlanetId;
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const regime = assessWorldRegime(state, planetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const existing =
    ws.worldRecords[planetId] ??
    createInitialPlanetRecord(planetId, planet?.name ?? planetId, regime.controllerId, state.currentYear);

  const prevControllerId = existing.lastSeenControllerId;
  const regimeShifted = Boolean(prevControllerId) && prevControllerId !== regime.controllerId;
  const tierBefore = getStandingTierForScore(existing.standing);

  let standingDrift = 0;
  let extraHeat = 0;
  if (regime.frictionLevel === 'hostile' && !tierBefore.checkpointProtection) {
    standingDrift = -2;
    extraHeat = 2;
  } else if ((regime.frictionLevel === 'allied' || regime.frictionLevel === 'neutral') && (state.galactic_heat ?? 0) < 50) {
    standingDrift = 2;
  }

  const nextStanding = clamp(existing.standing + standingDrift, -100, 100);
  const tierAfter = getStandingTierForScore(nextStanding);
  const moraleDelta = tierAfter.annualMoraleDelta;

  const updatedRecord: PlanetWorldRecord = {
    ...existing,
    planetName: planet?.name ?? existing.planetName,
    yearsLived: existing.yearsLived + 1,
    standing: nextStanding,
    lastSeenControllerId: regime.controllerId,
    lastVisitYear: state.currentYear,
  };

  let nextChronicle = state.chronicle;
  let regimeShiftSummary: string | null = null;
  if (regimeShifted) {
    const prevName = resolveFactionDisplayName(prevControllerId, catalog);
    const landmark = profile.landmarks[0] ?? `${updatedRecord.planetName} Plaza`;
    regimeShiftSummary = `${regime.controllerName} has displaced ${prevName} on ${updatedRecord.planetName}, raising new banners over ${landmark} (${regime.curfewLabel}).`;
    nextChronicle = appendChronicle(
      nextChronicle,
      {
        year: state.currentYear,
        age: state.age,
        type: 'faction',
        title: `Regime Shift on ${updatedRecord.planetName}`,
        body: regimeShiftSummary,
      },
      makeChronicleId('world_regime_shift', state)
    );
  }

  return {
    state: {
      ...state,
      galactic_heat: clamp((state.galactic_heat ?? 0) + extraHeat, 0, 100),
      stats: {
        ...state.stats,
        morale: clamp((state.stats.morale ?? 50) + moraleDelta, 0, 100),
      },
      worldStory: {
        ...ws,
        worldRecords: {
          ...ws.worldRecords,
          [planetId]: updatedRecord,
        },
        lastRegimeAlertYear: regimeShifted ? state.currentYear : ws.lastRegimeAlertYear,
      },
      chronicle: nextChronicle,
    },
    regimeShifted,
    regimeShiftSummary,
  };
}

export function inheritWorldStoryForHeir(
  parentState: CharacterState,
  childState: CharacterState,
  catalog?: GameCatalog
): WorldStoryState {
  const parentWs = ensureWorldStoryState(parentState, catalog);
  const childWs = ensureWorldStoryState(childState, catalog);
  const nextRecords: Record<string, PlanetWorldRecord> = { ...childWs.worldRecords };

  for (const [planetId, pRec] of Object.entries(parentWs.worldRecords)) {
    const qualifies = pRec.yearsLived >= 3 || pRec.standing >= 40;
    if (!qualifies) continue;
    const inheritedStanding = clamp(Math.round(pRec.standing * 0.45), -25, 55);
    if (planetId === childWs.homeworldPlanetId) {
      const existing = nextRecords[planetId];
      nextRecords[planetId] = {
        ...existing,
        standing: clamp(Math.max(existing.standing, inheritedStanding + 10), -100, 100),
        notableMemories: [
          ...existing.notableMemories,
          `Family name remembered from ${parentState.name}'s years on ${pRec.planetName}`,
        ],
      };
    } else if (inheritedStanding >= 10) {
      nextRecords[planetId] = {
        planetId,
        planetName: pRec.planetName,
        standing: inheritedStanding,
        yearsLived: 0,
        visits: 0,
        lastSeenControllerId: pRec.lastSeenControllerId,
        storyChapter: 1,
        storyCompleted: false,
        notableMemories: [`Inherited family goodwill from ${parentState.name}`],
        firstVisitYear: childState.currentYear,
        lastVisitYear: childState.currentYear,
      };
    }
  }

  return {
    ...childWs,
    worldRecords: nextRecords,
    pendingArrival: null,
    lastStoryStepYear: null,
    lastRegimeAlertYear: null,
  };
}
