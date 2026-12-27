import type { CharacterState, GameCatalog, WorldRegimeAssessment } from '../types';
import {
  getStandingTierForScore,
  resolvePlanetFromCatalog,
  resolveWorldProfile,
  assessWorldRegime,
} from './profile';
import { ensureWorldStoryState, getHomeworldRootTrait } from './standing';

export interface WorldFootprintEntry {
  planetId: string;
  planetName: string;
  region: string;
  isHomeworld: boolean;
  isCurrent: boolean;
  standing: number;
  tierLabel: string;
  yearsLived: number;
  visits: number;
  storyCompleted: boolean;
  storyStepsDone: number;
  controllerName: string;
  frictionLevel: WorldRegimeAssessment['frictionLevel'];
  frictionLabel: string;
  notableMemories: string[];
}

export function getWorldFootprintsSummary(
  state: CharacterState,
  catalog?: GameCatalog
): WorldFootprintEntry[] {
  const ws = ensureWorldStoryState(state, catalog);
  return Object.values(ws.worldRecords)
    .filter((rec) => rec.visits > 0 || rec.yearsLived > 0 || rec.standing !== 0 || rec.planetId === ws.homeworldPlanetId)
    .map((rec) => {
      const planet = resolvePlanetFromCatalog(rec.planetId, catalog);
      const regime = assessWorldRegime(state, rec.planetId, catalog);
      const tier = getStandingTierForScore(rec.standing);
      const storyStepsDone = rec.storyCompleted ? 3 : Math.max(0, (rec.storyChapter || 1) - 1);
      return {
        planetId: rec.planetId,
        planetName: planet?.name ?? rec.planetName,
        region: planet?.region ?? 'Outer Rim',
        isHomeworld: rec.planetId === ws.homeworldPlanetId,
        isCurrent: rec.planetId === state.currentPlanetId,
        standing: rec.standing,
        tierLabel: tier.label,
        yearsLived: rec.yearsLived,
        visits: rec.visits,
        storyCompleted: rec.storyCompleted,
        storyStepsDone,
        controllerName: regime.controllerName,
        frictionLevel: regime.frictionLevel,
        frictionLabel: regime.frictionLabel,
        notableMemories: rec.notableMemories,
      };
    })
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (a.isHomeworld !== b.isHomeworld) return a.isHomeworld ? -1 : 1;
      if (b.yearsLived !== a.yearsLived) return b.yearsLived - a.yearsLived;
      return b.standing - a.standing;
    });
}

export interface PlanetTravelPreview {
  planetId: string;
  controllerName: string;
  frictionLevel: WorldRegimeAssessment['frictionLevel'];
  frictionLabel: string;
  curfewLabel: string;
  fareModifierPct: number;
  standing: number;
  tierLabel: string;
  visited: boolean;
  storyCompleted: boolean;
  storyBadgeLabel: string;
  isHomeworld: boolean;
  willTriggerArrival: boolean;
}

export function getPlanetTravelPreview(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): PlanetTravelPreview {
  const ws = ensureWorldStoryState(state, catalog);
  const regime = assessWorldRegime(state, planetId, catalog);
  const rec = ws.worldRecords[planetId];
  const visited = Boolean(rec && rec.visits > 0);
  const standing = rec?.standing ?? 0;
  const tier = getStandingTierForScore(standing);
  const storyCompleted = Boolean(rec?.storyCompleted);
  const regimeChangedSinceVisit =
    visited && Boolean(rec?.lastSeenControllerId) && rec.lastSeenControllerId !== regime.controllerId;

  const storyBadgeLabel = storyCompleted
    ? 'Storyline Complete'
    : visited
    ? `Story Ch. ${rec.storyChapter || 1}/3`
    : 'Unexplored Storyline';

  return {
    planetId,
    controllerName: regime.controllerName,
    frictionLevel: regime.frictionLevel,
    frictionLabel: regime.frictionLabel,
    curfewLabel: regime.curfewLabel,
    fareModifierPct: regime.travelFareModifierPct,
    standing,
    tierLabel: tier.label,
    visited,
    storyCompleted,
    storyBadgeLabel,
    isHomeworld: ws.homeworldPlanetId === planetId,
    willTriggerArrival: !visited || regimeChangedSinceVisit,
  };
}

export function formatWorldLandmarkProse(
  state: CharacterState,
  catalog?: GameCatalog,
  beatKind: 'birth' | 'living' | 'travel' | 'novel' = 'living'
): string {
  const planet = resolvePlanetFromCatalog(state.currentPlanetId, catalog);
  const regime = assessWorldRegime(state, state.currentPlanetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const landmark = profile.landmarks[0] ?? `${planet?.name ?? state.homeworld} Plaza`;
  const home = getHomeworldRootTrait(state, catalog);

  if (beatKind === 'birth') {
    return `Born beside ${landmark} amid ${profile.sensoryFlavor}, carrying the lifelong mark of ${home.trait.name}.`;
  }
  if (beatKind === 'travel') {
    return `Beneath ${regime.controllerName} skies over ${landmark}, ${profile.sensoryFlavor} wraps around the landing ramp.`;
  }
  if (beatKind === 'novel') {
    const offWorldEcho =
      !home.isCurrentlyHome
        ? ` Far from ${home.homeworldName}, the quiet instinct of ${home.trait.name} still steadied every stride.`
        : '';
    return `Around ${landmark}, ${profile.sensoryFlavor} framed the season under ${regime.controllerName} rule.${offWorldEcho}`;
  }
  return `Around ${landmark}, ${profile.sensoryFlavor} shaped daily life under ${regime.curfewLabel.toLowerCase()}.`;
}
