import { getQuickTravelSummary, getTravelCost,regionalPassengerRestriction } from './travel';
import { quoteHyperspaceVoyage, createVoyageQuoter } from '../frontier/hyperspace';
import { ensureFrontierState } from '../frontier/state';
import {readRecentVoyageReceipt} from '../mobilityTickets';
import {registeredResidenceId} from '../settlements/model';
import type { CharacterState, GameCatalog, QuickTravelSummary } from '../types';

/** The ordinary Travel button always uses the selected route, not its undiscounted base fare. */
export function quoteCurrentVoyage(state:CharacterState,planetId:string,catalog:GameCatalog,baseFare?:number) {
  const route=ensureFrontierState(state).selectedRouteId;
  const quote=quoteHyperspaceVoyage(state,planetId,baseFare??getTravelCost(state,planetId,catalog),route,catalog);
  const origin=catalog.planets.find(p=>p.id===state.currentPlanetId),destination=catalog.planets.find(p=>p.id===planetId);
  const registered=registeredResidenceId(state),recorded=state.settlements?.owner===state.id&&state.settlements.year<=state.currentYear?state.settlements.residence.planet:undefined;
  const residence=catalog.planets.find(p=>p.id===(registered??recorded));
  return {...quote,regionalRestriction:regionalPassengerRestriction(state,planetId),journey:{originId:state.currentPlanetId,originName:origin?.name??'Unknown departure world',destinationId:planetId,destinationName:destination?.name??'Unknown destination',residenceId:residence?.id,residenceName:residence?.name,registeredResidence:!!registered&&!!residence,visitOnly:true as const,returningToResidence:!!residence&&residence.id===planetId,attempt:quote.ticket?.attempt,routeId:route}};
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

/** The actual last paid passage, not an estimate or a destination stamp after cancellation. */
export function getRecentVoyageReceipt(state:CharacterState,catalog:GameCatalog){
 const r=readRecentVoyageReceipt(state);if(!r)return;
 const a=catalog.planets.find(p=>p.id===r.origin),b=catalog.planets.find(p=>p.id===r.destination);if(!a||!b)return;
 return {...r,originName:a.name,destinationName:b.name};
}
