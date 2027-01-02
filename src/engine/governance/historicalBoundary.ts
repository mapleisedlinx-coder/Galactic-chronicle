import type {CharacterState,EraTransition,GameCatalog,JobData} from '../types';

/** A named historical transition belongs only to its own source era and year.
 * An injected/repeated prompt cannot replay an already settled historical event. */
export function historicalBoundaryAt(state:CharacterState,transition:EraTransition,year=state.currentYear):boolean{
 return state.alive&&state.galacticState?.timelineMode!=='divergent'&&
   transition.from_era===state.eraId&&transition.trigger_year===year&&
   !state.triggeredTransitions.includes(transition.id);
}
export function historicalTransitionReadiness(state:CharacterState,transition:EraTransition,catalog:GameCatalog,targetEraJobs?:JobData[]){
 const boundary=state.pendingTransitionId===transition.id&&historicalBoundaryAt(state,transition);
 if(!boundary)return {eligible:false,reason:'This historical transition is not a current, unresolved event for this life.'};
 if(!catalog.eras.some(e=>e.id===transition.to_era))return {eligible:false,reason:'The destination era is unavailable.'};
 const loaded=(targetEraJobs??catalog.jobs).some(j=>j.era.includes(transition.to_era));
 if(!loaded)return {eligible:false,reason:'Load the destination era catalog before choosing.'};
 return {eligible:true,reason:null};
}
