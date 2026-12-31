import type {CharacterState,GameCatalog,CivicAuthorityTransition} from '../types';
import {civicController,civicSeatLock,heldOfficeJurisdictionLock} from './jurisdiction';
import {ensureElectionState} from './rules';
import {makeMonotonicChronicleId} from '../chronicleIds';
import {prependChronicle} from '../chronicle/entries';

/** An actual completed canonical transition can end a prior lawful mandate.
 * Do not advance the term, re-tally votes, touch personal assets, or erase the
 * historical election result which may still await acknowledgement. */
export function reconcileElectionEraTransition(before:CharacterState,next:CharacterState,catalog:GameCatalog):CharacterState{
 const route=(s:CharacterState)=>s.timeline?.id??s.id;
 if(before.id!==next.id||route(before)!==route(next)||before.currentYear!==next.currentYear||!before.pendingTransitionId||next.pendingTransitionId||before.eraId===next.eraId)return next;
 const es=ensureElectionState(next),held=es.heldOffice,active=es.activeCampaign;
 const ownerLoss=held&&heldOfficeJurisdictionLock(next,catalog,held);
 const campaignLoss=active&&(!next.alive?'The character died during the historical transition.':civicSeatLock(next,catalog,active));
 if(!ownerLoss&&!campaignLoss)return next;
 const receipts:CivicAuthorityTransition[]=[];
 if(held&&ownerLoss)receipts.push({owner:next.id,route:route(next),year:next.currentYear,eraId:next.eraId,planetId:held.planetId,factionId:held.factionId,
   controllerId:civicController(next,catalog,held.planetId)??'unknown',sourceId:held.sourceCampaignId??'legacy-seat/'+held.tierId+'/'+held.electedYear,kind:'office-ended',reason:ownerLoss});
 if(active&&campaignLoss)receipts.push({owner:next.id,route:route(next),year:next.currentYear,eraId:next.eraId,planetId:active.planetId,factionId:active.factionId,
   controllerId:civicController(next,catalog,active.planetId)??'unknown',sourceId:active.id,kind:'campaign-ended',reason:campaignLoss});
 const officeStillJob=!!(ownerLoss&&held&&next.currentJobId&&(next.currentJobId===held.linkedJobId||next.currentJobId.startsWith('elected_')&&next.currentJobId===before.currentJobId));
 const chronicle=receipts.map((r,i)=>({id:makeMonotonicChronicleId('elec_transition',next.currentYear,next.age,next.chronicle.length+i+1),age:next.age,year:next.currentYear,type:'warning' as const,
   title:(r.kind==='office-ended'?'Mandate concluded · ':'Campaign concluded · ')+(r.kind==='office-ended'?held!.officeTitle:active!.officeTitle),
   body:r.reason+' The historical election record remains. This transition does not levy an additional personal fee.'}));
 return {...next,...(officeStillJob?{currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,politicalPromotionBoost:0,
   careerHistory:next.careerHistory.map(e=>e.jobId===next.currentJobId&&e.endYear===null?{...e,endYear:next.currentYear,yearsServed:Math.max(0,next.currentYear-e.startYear)}:e)}:{}),
   electionState:{...es,heldOffice:ownerLoss?null:held,activeCampaign:campaignLoss?null:active,authorityTransitions:[...receipts,...(es.authorityTransitions??[])].slice(0,40)},
   chronicle:prependChronicle(chronicle,next.chronicle)};
}
