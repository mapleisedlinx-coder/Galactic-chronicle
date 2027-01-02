import { prependChronicle } from '../chronicle/entries';
import { makeUniqueChronicleId } from '../chronicleIds';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { lifeDecisionBusy } from '../lifeAvailability';
import type {CharacterState,ChronicleEntry,DiplomaticPosture,FactionDiplomacyActionId,FactionDiplomacyOption,GalacticDirectiveResult,GameCatalog} from '../types';
import type {LocalDiplomaticReceipt} from '../model/sovereignty';
import type {RngFn} from './rules';
import {governingAppointment} from './historicalAuthority';
import {ensureGalacticTimelineState} from './timeline';
import {directDiplomaticCost,directDiplomaticSource,localDiplomaticPacts,localDiplomaticPosture,ratifiedConsent,validLocalDiplomaticReceipt} from './diplomaticScope';
import {quoteSovereignPublicExpense,spendSovereignPublicExpense} from '../sovereignScenario/treasury';
import {applyRegimeStabilityBoost} from '../sovereign/agenda';

const actions:FactionDiplomacyActionId[]=['trade_pact','ceasefire','coalition','declare_war'];
const labels={trade_pact:'Implement ratified trade corridor',ceasefire:'Order local defensive stand-down',coalition:'Implement ratified coalition',declare_war:'Declare local hostile policy'} as const;
const stability={trade_pact:2,ceasefire:3,coalition:3,declare_war:-4} as const;
function details(id:FactionDiplomacyActionId,site:string,target:string){
 const prefix=`At ${site}, ${target}: `;
 return prefix+({trade_pact:'implement an actual signed trade agreement. Only this port receives local market effects; no private dividend.',ceasefire:'stand down your own local forces. This is unilateral policy, not a claim that the other faction agreed.',coalition:'implement the actual signed alliance locally. No control of a rival world changes.',declare_war:'enact your own local hostile policy; no rival world is captured and no private income is created.'}[id]);
}
/** Direct political controls implement documented consent or one's own local
 * unilateral policy. Actual term, site, public reserve, AP and quote all agree. */
export function getFactionDiplomacyOptions(state:CharacterState,targetFactionId:string,catalog:GameCatalog):FactionDiplomacyOption[]{
 const target=catalog.factions.find(f=>f.id===targetFactionId);
 if(!target||targetFactionId===state.factionId)return [];
 const a=governingAppointment(state,catalog),site=a?.siteId;
 const posture:DiplomaticPosture=site?localDiplomaticPacts(state,site,catalog)[targetFactionId]??'neutral':'neutral';
 const rawRows=Array.isArray(state.galacticState?.localDiplomaticReceipts)?state.galacticState.localDiplomaticReceipts:[];
 const already=rawRows.some(r=>r?.year===state.currentYear&&r.targetFactionId===targetFactionId&&validLocalDiplomaticReceipt(state,r,catalog));
 return actions.map(id=>{
  const source=directDiplomaticSource(id,targetFactionId),q=quoteSovereignPublicExpense(state,catalog,source);
  const consent=id==='trade_pact'||id==='coalition'?ratifiedConsent(state,catalog,targetFactionId,id==='coalition'?'allied':'trade_pact'):undefined;
  const requested=localDiplomaticPosture(id);
  const localAlready=rawRows.some(r=>r?.siteId===site&&r.targetFactionId===targetFactionId&&r.posture===requested&&validLocalDiplomaticReceipt(state,r,catalog));
  const lock=!a||a.tier<10?'Requires a current verified Tier X+ governing appointment.':lifeDecisionBusy(state)?'Resolve the current life decision first.':!catalog.eras.find(e=>e.id===state.eraId)?.activeFactions.includes(targetFactionId)||state.world?.collapsed.includes(targetFactionId)?'That faction is not active in this era.':!hasActionPoints(state)?'No annual actions remaining.':already?'A policy toward this faction is already settled this year.':(id==='trade_pact'||id==='coalition')&&!consent?'No current ratified agreement. Negotiate an actual summit first.':localAlready?'This local implementation is already active.':(id==='trade_pact'||id==='coalition')&&posture==='war'?'Stand down your local hostile policy first.':!q?.eligible?q?.reason??'No verified public account.':null;
  const signature=JSON.stringify([state.id,state.timeline?.id??state.id,state.eraId,state.currentYear,a?.job.id,a?.station.startedYear,site,targetFactionId,id,posture,consent?.id,q?.signature]);
  return {id,targetFactionId,targetFactionName:target.name,currentPosture:posture,title:labels[id],description:details(id,catalog.planets.find(p=>p.id===site)?.name??'your verified governing seat',target.shortName),costCredits:directDiplomaticCost(id),minTier:10,unlocked:!lock,lockReason:lock,annualTradeIncomeDelta:0,hegemonyDelta:0,siteId:site,signature,actionCost:state.sandboxRules?.unlimitedActions?0:1,expiresYear:state.currentYear+3};
 });
}
export function executeFactionDiplomacy(state:CharacterState,targetFactionId:string,actionId:FactionDiplomacyActionId,catalog:GameCatalog,_rng:RngFn=Math.random,signature?:string):GalacticDirectiveResult{
 const option=getFactionDiplomacyOptions(state,targetFactionId,catalog).find(o=>o.id===actionId);
 const blocked=(message:string):GalacticDirectiveResult=>({state,success:false,outcome:'blocked',message});
 if(!option?.unlocked||!option.siteId)return blocked(option?.lockReason??'Invalid diplomatic target.');
 if(!signature||signature!==option.signature)return blocked('Diplomatic terms changed. Review the current quote.');
 const a=governingAppointment(state,catalog);if(!a)return blocked('No current governing appointment.');
 const source=directDiplomaticSource(actionId,targetFactionId),quote=quoteSovereignPublicExpense(state,catalog,source);
 if(!quote?.eligible)return blocked(quote?.reason??'No verified public account.');
 const paid=spendSovereignPublicExpense(state,catalog,quote);if(!paid.success)return blocked(paid.message);
 const ap=spendActionPoint(paid.state,`diplomacy:${targetFactionId}`);if(!ap.allowed)return blocked(ap.message);
 const consent=actionId==='trade_pact'||actionId==='coalition'?ratifiedConsent(state,catalog,targetFactionId,actionId==='coalition'?'allied':'trade_pact'):undefined;
 const posture=localDiplomaticPosture(actionId),g=ensureGalacticTimelineState(state,catalog);
 const row:LocalDiplomaticReceipt={owner:state.id,route:state.timeline?.id??state.id,eraId:state.eraId,polity:a.polity,siteId:a.siteId,targetFactionId,year:state.currentYear,expiresYear:state.currentYear+3,actionId,posture,publicDebit:option.costCredits,consentTreatyId:consent?.id};
 const rows=[row,...(Array.isArray(g.localDiplomaticReceipts)?g.localDiplomaticReceipts:[]).filter(x=>x&&!(x.siteId===a.siteId&&x.targetFactionId===targetFactionId))].slice(0,48);
 // Political relation summary remains visible, but only the signed local
 // receipt and actual ratified source affect real market quotes.
 const nextPacts={...g.diplomaticPacts,[targetFactionId]:posture};delete nextPacts[state.factionId];
 const msg=`${option.title} · ${catalog.planets.find(p=>p.id===a.siteId)?.name??a.siteId}; ${option.costCredits.toLocaleString()} public credits, three-year local docket, no household transfer or territorial change.`;
 const entry:ChronicleEntry={id:makeUniqueChronicleId(`chron_dip_${actionId}`,state.currentYear,ap.state.chronicle),year:state.currentYear,age:state.age,type:'faction',title:`Diplomacy: ${option.title}`,body:msg};
 return {success:true,outcome:'success',message:msg,state:{...ap.state,galacticState:{...g,diplomaticPacts:nextPacts,localDiplomaticReceipts:rows,diplomaticTradeIncome:0},sovereignAgenda:applyRegimeStabilityBoost(ap.state,catalog,stability[actionId]),chronicle:prependChronicle(entry,ap.state.chronicle)}};
}
