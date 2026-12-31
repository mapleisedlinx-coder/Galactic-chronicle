import { getQuickTravelSummary, getTravelCost,regionalPassengerRestriction } from './travel';
import { quoteHyperspaceVoyage, createVoyageQuoter } from '../frontier/hyperspace';
import { ensureFrontierState } from '../frontier/state';
import type { CharacterState, GameCatalog, QuickTravelSummary } from '../types';

/** The ordinary Travel button always uses the selected route, not its undiscounted base fare. */
export function quoteCurrentVoyage(state:CharacterState,planetId:string,catalog:GameCatalog,baseFare?:number) {
  const route=ensureFrontierState(state).selectedRouteId;
  return {...quoteHyperspaceVoyage(state,planetId,baseFare??getTravelCost(state,planetId,catalog),route,catalog),regionalRestriction:regionalPassengerRestriction(state,planetId)};
}

/** Keep the underlying chart and conventional transport quote available to simulations;
 * interactive maps show the actual selected-route price and current AP availability. */
export function getVoyageMapSummary(state:CharacterState,catalog:GameCatalog):QuickTravelSummary {
  const raw=getQuickTravelSummary(state,catalog);
  const quoteFor=createVoyageQuoter(state,ensureFrontierState(state).selectedRouteId,catalog);
  return {...raw,entries:raw.entries.map(entry=>{
    if(entry.isHomeBase)return {...entry,actionCost:0};
    const quote=quoteFor(entry.planet.id,entry.fare);
    const restriction=regionalPassengerRestriction(state,entry.planet.id);
    const status=entry.reachableByFleet?(state.credits<quote.fare?'insufficient_credits':raw.hasHyperdrive?'ship_direct':'commercial'):entry.status;
    return {...entry,status,canJumpNow:quote.allowed,fare:quote.fare,actionCost:quote.apCost,
      lockReason:quote.reason,travelModeLabel:entry.reachableByFleet?`${raw.hasHyperdrive?'Personal ship':'Commercial passage'} · ${quote.fare} cr · ${quote.apCost} AP${restriction?' · '+restriction.label+' (included surcharge)':''}`:entry.travelModeLabel};
  })};
}
