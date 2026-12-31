import { clampInteger as clamp } from '../limits';
import { resolvePlanetFactionController } from '../galacticCrises';
import type { CharacterState, EraData, GalacticTimelineState, GameCatalog } from '../types';

export function createInitialGalacticTimelineState(
  eraId: string,
  catalog: GameCatalog
): GalacticTimelineState {
  const era = catalog.eras.find((e) => e.id === eraId) ?? catalog.eras[0];
  const activeFactions = era?.activeFactions ?? [];
  const factionPowerBalance: Record<string, number> = {};

  for (const fid of activeFactions) {
    let planetCount = 0;
    for (const p of catalog.planets) {
      if (p.controlling_faction_by_era[eraId] === fid) {
        planetCount += 1;
      }
    }
    factionPowerBalance[fid] = clamp(32 + planetCount * 8, 20, 82);
  }

  return {
    timelineMode: 'canonical',
    divergenceCount: 0,
    galacticStability: 70,
    activeAlternateEra: null,
    planetControlOverrides: {},
    factionPowerBalance,
    activeGalacticDecrees: [],
    proceduralLoreLog: [],
  };
}

export function ensureGalacticTimelineState(
  state: CharacterState,
  catalog: GameCatalog
): GalacticTimelineState {
  if (state.galacticState) {
    return state.galacticState;
  }
  return createInitialGalacticTimelineState(state.eraId, catalog);
}

/**
 * Returns the controlling faction ID of a planet, respecting high-tier player annexations
 * and alternate timeline overrides before falling back to canonical era ownership.
 */
export function getEffectivePlanetController(
  state: CharacterState,
  planetId: string,
  catalog: GameCatalog
): string {
  const planet = catalog.planets.find((p) => p.id === planetId);
  const overrides=state.sandboxRules?.history==='fixed'?undefined:state.galacticState?.planetControlOverrides;
  if (!planet) return overrides?.[planetId] ?? state.factionId;
  return resolvePlanetFactionController(planet,state.eraId,overrides,state.sandboxRules?.history==='fixed'?undefined:state.galacticState?.activeAlternateEra?.rulingFactionId);
}

/**
 * Returns the effective EraData for UI display and simulation, overlaying any active
 * Procedurally Generated Alternate Era when the player has diverged from predetermined eras.
 */
export function getEffectiveEraData(
  state: CharacterState,
  catalog: GameCatalog
): EraData | undefined {
  const baseEra = catalog.eras.find((e) => e.id === state.eraId) ?? catalog.eras[0];
  if (!baseEra) return undefined;
  const alt = state.galacticState?.activeAlternateEra;
  if (!alt || state.galacticState?.timelineMode !== 'divergent') {
    return baseEra;
  }
  return {
    ...baseEra,
    name: alt.name,
    shortName: alt.shortName,
    summary: alt.summary,
    endYear: Math.max(baseEra.endYear + 120, state.currentYear + 80),
    nextEraId: null, // Predetermined canon era transitions are suspended in divergent timelines
    costOfLivingBase: Math.max(
      200,
      Math.round(baseEra.costOfLivingBase * alt.livingCostModifier)
    ),
    galacticMilestones: [
      ...alt.proceduralMilestones,
      ...baseEra.galacticMilestones,
    ],
  };
}
