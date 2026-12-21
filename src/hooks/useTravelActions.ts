import { useCallback } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  ensureFrontierState,
  getEffectiveEraData,
  getQuickTravelSummary,
  initiateHyperspaceVoyage,
  purchaseAsset,
  purchaseStarship,
  trainForcePower,
  travelToPlanet,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import {
  buildPlanetTravelTransition,
  buildStarshipCommissionTransition,
} from '../engine/cinematicTransitions';
import { recordRecentPlanet } from '../engine/navigation';
import type { useTabRouting } from './useTabRouting';

export function useTravelActions(navigation: ReturnType<typeof useTabRouting>) {
  const { state, catalog, setActiveCinematicTransition, showFeedback, commitState } = useGameState();
  const { setNavPrefs } = navigation;

  const handlePurchaseAsset = useCallback(
    (assetId: string) => {
      if (!state) return;
      const res = purchaseAsset(state, assetId, catalog);
      playDatapadTone(res.success ? 'credits' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleTravelPlanet = useCallback(
    (planetId: string) => {
      if (!state) return;
      const summary = getQuickTravelSummary(state, catalog);
      const entry = summary.entries.find((e) => e.planet.id === planetId);
      if (
        !entry ||
        entry.isHomeBase ||
        !entry.reachableByFleet ||
        !state.alive ||
        Boolean(state.prison) ||
        Boolean(state.pendingEventId) ||
        Boolean(state.pendingTransitionId) ||
        Boolean(state.pendingCareerMilestoneId)
      ) {
        const fallback = travelToPlanet(state, planetId, catalog);
        if (fallback.success) {
          if (fallback.state.currentPlanetId !== state.currentPlanetId) {
            setActiveCinematicTransition(
              buildPlanetTravelTransition({
                prevState: state,
                nextState: fallback.state,
                destinationPlanetId: fallback.state.currentPlanetId,
                farePaid: Math.max(0, state.credits - fallback.state.credits),
                catalog,
                eraData: getEffectiveEraData(fallback.state, catalog),
              })
            );
          } else {
            playDatapadTone('hyperspace');
          }
          commitState(fallback.state);
          setNavPrefs((prev) => recordRecentPlanet(prev, planetId));
        } else {
          playDatapadTone('alert');
        }
        showFeedback(fallback.message);
        return;
      }

      const routeId = ensureFrontierState(state).selectedRouteId;
      const voyage = initiateHyperspaceVoyage(state, planetId, entry.fare, routeId, catalog);
      if (voyage.success) {
        if (voyage.triggeredEncounter) {
          playDatapadTone('alert');
        } else if (voyage.state.currentPlanetId !== state.currentPlanetId) {
          setActiveCinematicTransition(
            buildPlanetTravelTransition({
              prevState: state,
              nextState: voyage.state,
              destinationPlanetId: voyage.state.currentPlanetId,
              farePaid: Math.max(0, state.credits - voyage.state.credits),
              catalog,
              eraData: getEffectiveEraData(voyage.state, catalog),
            })
          );
        } else {
          playDatapadTone('hyperspace');
        }
        commitState(voyage.state);
        setNavPrefs((prev) => recordRecentPlanet(prev, planetId));
      } else {
        playDatapadTone('alert');
      }
      showFeedback(voyage.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handlePurchaseStarship = useCallback(
    (shipId: string) => {
      if (!state) return;
      const res = purchaseStarship(state, shipId, catalog);
      if (res.success) {
        const boughtShip = catalog.starships.find((s) => s.id === shipId);
        if (boughtShip) {
          setActiveCinematicTransition(
            buildStarshipCommissionTransition({
              state: res.state,
              ship: boughtShip,
              catalog,
            })
          );
        } else {
          playDatapadTone('credits');
        }
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleTrainForcePower = useCallback(
    (powerId: string) => {
      if (!state) return;
      const res = trainForcePower(state, powerId, catalog);
      playDatapadTone(res.success ? 'force' : 'hazard');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  return {
    handlePurchaseAsset,
    handleTravelPlanet,
    handlePurchaseStarship,
    handleTrainForcePower,
  };
}
