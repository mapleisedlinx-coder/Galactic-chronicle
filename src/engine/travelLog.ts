import type { CharacterState, GalacticExpansionState, GameCatalog, TravelLogRecord } from './types';
import { getBestHyperdriveShip } from './catalogIndex';
import { getEffectivePlanetController } from './governance/timeline';

export function ensureGalacticExpansionState(
  state: CharacterState,
  _catalog?: GameCatalog,
): GalacticExpansionState {
  const existing = state.expansionState;
  const surname = state.dynastyName || state.name.trim().split(/\s+/).slice(-1)[0] || 'Skywalker';
  const visitedSet = new Set<string>(existing?.visitedPlanetIds ?? []);
  if (state.currentPlanetId) visitedSet.add(state.currentPlanetId);
  if (state.birthPlanetId) visitedSet.add(state.birthPlanetId);

  const isPolitical=(id:string)=>!['independent_civilian','independent','neutral','unaligned'].includes(id);
  const servedSet = new Set<string>((existing?.factionsServed ?? []).filter(isPolitical));
  if (state.factionId&&isPolitical(state.factionId)) servedSet.add(state.factionId);

  const initialTravelHistory: TravelLogRecord[] =
    existing?.travelHistory && existing.travelHistory.length > 0
      ? existing.travelHistory
      : (() => {
          const seed: TravelLogRecord[] = [];
          // Opening a life at a station is not evidence it was born there.
          const birthId = state.birthPlanetId;
          if (birthId) {
            seed.push({
              planetId: birthId,
              fromPlanetId: null,
              year: state.currentYear - state.age,
              age: 0,
              eraId: state.eraId,
              mode: 'birth',
              controllerId: state.factionId,
            });
          }
          if (state.currentPlanetId && state.currentPlanetId !== birthId) {
            seed.push({
              planetId: state.currentPlanetId,
              fromPlanetId: birthId ?? null,
              year: state.currentYear,
              age: state.age,
              eraId: state.eraId,
              mode: 'stationed',
              controllerId: state.factionId,
            });
          }
          return seed;
        })();

  return {
    crew: existing?.crew ?? [],
    strongholdSafeHouseActive: existing?.strongholdSafeHouseActive ?? false,
    sabaccHandsWon: existing?.sabaccHandsWon ?? 0,
    sabaccHandsPlayed: existing?.sabaccHandsPlayed ?? 0,
    sabaccNetCredits: existing?.sabaccNetCredits ?? 0,
    activeRumors: existing?.activeRumors ?? [],
    forgedArsenal: existing?.forgedArsenal ?? [],
    duelStats: existing?.duelStats ?? {
      duelsFought: 0,
      duelsWon: 0,
      duelsLost: 0,
      masteredFormIds: [],
      criticalClashes: 0,
    },
    bountyStats: existing?.bountyStats ?? {
      huntsCompleted: 0,
      capturedAliveCount: 0,
      eliminatedCount: 0,
      rivalHuntersDefeated: 0,
      totalBountyCredits: 0,
    },
    convoyHistory: existing?.convoyHistory ?? [],
    proxyEspionage: existing?.proxyEspionage ?? {
      covertIntel: 20,
      plantedMoles: [],
      coupsExecuted: 0,
      bribedEnclaves: [],
    },
    dynastyVault: existing?.dynastyVault ?? {
      dynastyName: surname,
      generationNumber: state.generation ?? 1,
      vaultedItemIds: [],
      vaultedFlagshipId: state.ownedStarshipIds?.[0] ?? null,
      ancestors: [],
    },
    visitedPlanetIds: Array.from(visitedSet),
    travelHistory: initialTravelHistory,
    factionsServed: Array.from(servedSet),
    factionsBetrayed: (existing?.factionsBetrayed ?? []).filter(isPolitical),
  };
}

// Called at landfall, after any encounter, never when paying for a ticket.
export function logArrival(
  state: CharacterState,
  planetId: string,
  catalog: GameCatalog,
  passage?: import('./mobilityTickets').PassageReceipt,
): GalacticExpansionState {
  const exp = ensureGalacticExpansionState(state);
  const leg: TravelLogRecord = {
    planetId,
    fromPlanetId: state.currentPlanetId || null,
    year: state.currentYear,
    age: state.age,
    eraId: state.eraId,
    mode: getBestHyperdriveShip(state, catalog) ? 'ship' : 'commercial',
    controllerId: getEffectivePlanetController(state, planetId, catalog),
    ...(passage?{passage}:{}),
  };
  return {
    ...exp,
    visitedPlanetIds: [...new Set([...exp.visitedPlanetIds, planetId])],
    travelHistory: [...(exp.travelHistory ?? []), leg].slice(-160),
  };
}
