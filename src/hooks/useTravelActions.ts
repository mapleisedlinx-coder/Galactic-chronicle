import type {VoyageTicket} from '../engine/frontier/hyperspace';
import { useCallback } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  ensureFrontierState,
  getEffectiveEraData,
  getTravelCost,
  boardQuotedVoyage,
  quoteHyperspaceVoyage,
  purchaseAsset,
  purchaseStarship,
  trainForcePower,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import {
  buildPlanetTravelTransition,
  buildStarshipCommissionTransition,
} from '../engine/cinematicTransitions';
import { recordRecentPlanet } from '../engine/navigation';
import type { useTabRouting } from './useTabRouting';

export function useTravelActions(navigation: ReturnType<typeof useTabRouting>) {
  const { state, catalog, setActiveCinematicTransition, showFeedback, commitState,latestStateRef } = useGameState();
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
    (planetId: string,expectedTicket?:VoyageTicket) => {
      if (!state) return;
      if(latestStateRef.current!==state){showFeedback('The travel conditions changed. Review the current passage before boarding.');return;}
      const routeId = ensureFrontierState(state).selectedRouteId;
      const quote=quoteHyperspaceVoyage(state,planetId,getTravelCost(state,planetId,catalog),routeId,catalog);
      if(!quote.allowed||!quote.ticket){showFeedback(quote.reason??'Passage unavailable.');return;}
      if(expectedTicket&&expectedTicket.destination!==planetId){showFeedback('The destination changed. Review the current passage.');return;}
      const voyage = boardQuotedVoyage(state,expectedTicket??quote.ticket,catalog);
      if (voyage.success) {
        if (voyage.triggeredEncounter) {
          playDatapadTone('alert');
        } else if (voyage.state.currentPlanetId !== state.currentPlanetId) {
          setActiveCinematicTransition(
            buildPlanetTravelTransition({
              prevState: state,
              nextState: voyage.state,
              destinationPlanetId: voyage.state.currentPlanetId,
              farePaid: quote.fare,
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
