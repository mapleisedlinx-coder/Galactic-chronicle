import type {CharacterState as Life,PendingWorldArrival,PendingHyperspaceTransit,HyperlaneRouteId} from './types';
export const mobilityRoute=(s:Life)=>s.timeline?.id??s.id;
export type ArrivalEpisode={version:1;owner:string;route:string;era:string;year:number;origin:string|null;destination:string;visit:number;controller:string;priorController?:string;reason:'first_visit'|'regime_change'};
export type LegacyTransitEpisode={version:1;owner:string;route:string;era:string;year:number;origin:string;destination:string;visit:number;hyperlane:HyperlaneRouteId;encounter:string;fare:number;ap:number};
export type TransitEpisode=Omit<LegacyTransitEpisode,'version'>&{version:2;attempt:number};
export type PassageReceipt={version:1;owner:string;route:string;era:string;year:number;origin:string;destination:string;visit:number;hyperlane:HyperlaneRouteId|'ordinary';attempt:number;fare:number;ap:number;status:'landed'|'cancelled';creditsDelta:number};
export type VoyageAttemptLedger={version:1;owner:string;route:string;era:string;year:number;count:number};
const MAX_VOYAGE_ATTEMPTS=1_000_000;
export type MobilityChoiceTicket={episode:string;choiceId:string;terms:string};
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=(x:unknown,n=800):x is string=>typeof x==='string'&&x.length>0&&x.length<=n;
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x);
const route=(x:unknown):x is HyperlaneRouteId=>x==='safe_core'||x==='rim_shortcut'||x==='shadow_run';
const identity=(s:Life)=>({owner:s.id,route:mobilityRoute(s),era:s.eraId,year:s.currentYear});
export const mobilityKey=(e:ArrivalEpisode|TransitEpisode)=>JSON.stringify('hyperlane' in e?[e.version,e.owner,e.route,e.era,e.year,e.origin,e.destination,e.visit,e.hyperlane,e.encounter,e.fare,e.ap,e.attempt]:[e.version,e.owner,e.route,e.era,e.year,e.origin,e.destination,e.visit,e.controller,e.priorController??null,e.reason]);
export const sameMobilityTicket=(a:unknown,b:MobilityChoiceTicket)=>obj(a)&&a.episode===b.episode&&a.choiceId===b.choiceId&&a.terms===b.terms;
export function mintArrivalEpisode(s:Life,destination:string,visit:number,controller:string,reason:ArrivalEpisode['reason'],priorController?:string):ArrivalEpisode{
 return {version:1,...identity(s),origin:s.currentPlanetId,destination,visit,controller,reason,...(priorController?{priorController}:{})};
}
export function voyageAttemptLedger(s:Life):VoyageAttemptLedger|undefined{
 const raw=s.frontier?.voyageAttempts;
 return obj(raw)&&exactIdentity(raw,s)&&int(raw.count)&&raw.count>=1&&raw.count<=MAX_VOYAGE_ATTEMPTS?{version:1,...identity(s),count:raw.count}:undefined;
}
export function nextVoyageAttempt(s:Life):number|null{
 const count=voyageAttemptLedger(s)?.count??0;
 return count<MAX_VOYAGE_ATTEMPTS?count+1:null;
}
export function recordVoyageAttempt(s:Life,count:number):VoyageAttemptLedger{
 return {version:1,...identity(s),count};
}
export function mintTransitEpisode(s:Life,destination:string,hyperlane:HyperlaneRouteId,encounter:string,fare:number,ap:number,attempt:number):TransitEpisode{
 return {version:2,...identity(s),origin:s.currentPlanetId,destination,visit:(s.worldStory?.worldRecords?.[destination]?.visits??0)+1,hyperlane,encounter,fare,ap,attempt};
}
/** Actual paid attempt, not a destination stamp on a cancelled journey. */
export function passageReceipt(s:Life,destination:string,visit:number,hyperlane:PassageReceipt['hyperlane'],attempt:number,fare:number,ap:number,status:PassageReceipt['status']):PassageReceipt {
 return {version:1,...identity(s),origin:s.currentPlanetId,destination,visit,hyperlane,attempt,fare,ap,status,creditsDelta:-fare};
}
export function hasLandedThisYear(s:Life,planetId:string):boolean {
 return !!s.expansionState?.travelHistory?.some(r=>r.planetId===planetId&&r.year===s.currentYear&&r.eraId===s.eraId&&['ship','commercial'].includes(r.mode)&&typeof r.fromPlanetId==='string'&&r.fromPlanetId!==planetId);
}
function receiptShape(raw:unknown,s:Life):PassageReceipt|undefined {
 if(!obj(raw)||raw.version!==1||raw.owner!==s.id||raw.route!==mobilityRoute(s)||!text(raw.era,100)||!int(raw.year)||raw.year>s.currentYear||raw.year<s.currentYear-s.age||
  !text(raw.origin,100)||!text(raw.destination,100)||raw.origin===raw.destination||!int(raw.visit)||raw.visit<1||!int(raw.attempt)||raw.attempt<1||raw.attempt>MAX_VOYAGE_ATTEMPTS||
  (!route(raw.hyperlane)&&raw.hyperlane!=='ordinary')||!int(raw.fare)||raw.fare<0||!int(raw.ap)||raw.ap<0||raw.ap>1||raw.creditsDelta!==-raw.fare||!['landed','cancelled'].includes(String(raw.status)))return;
 return {version:1,owner:s.id,route:mobilityRoute(s),era:raw.era,year:raw.year,origin:raw.origin,destination:raw.destination,visit:raw.visit,hyperlane:raw.hyperlane as PassageReceipt['hyperlane'],attempt:raw.attempt,fare:raw.fare,ap:raw.ap,status:raw.status as PassageReceipt['status'],creditsDelta:raw.creditsDelta as number};
}
export function readRecentVoyageReceipt(s:Life):PassageReceipt|undefined {
 const raw=s.frontier?.lastVoyageReceipt;
 const checked=receiptShape(raw,s);
 if(!checked)return;
 if(checked.status==='landed'){
  const leg=s.expansionState?.travelHistory?.at(-1);
  if(!leg||leg.planetId!==checked.destination||leg.fromPlanetId!==checked.origin||leg.year!==checked.year||leg.eraId!==checked.era||!['ship','commercial'].includes(leg.mode)||JSON.stringify(receiptShape(leg.passage,s))!==JSON.stringify(checked))return;
 }else if(checked.year===s.currentYear&&checked.era===s.eraId){
  if(s.currentPlanetId!==checked.origin||(voyageAttemptLedger(s)?.count??0)<checked.attempt)return;
 }
 return checked;
}
function exactIdentity(x:Record<string,unknown>,s:Life,version=1){return x.version===version&&x.owner===s.id&&x.route===mobilityRoute(s)&&x.era===s.eraId&&x.year===s.currentYear;}
export const sameArrivalController=(a:string,b:string)=>a===b||['independent','independent_civilian','unaligned','neutral'].includes(a)&&['independent','independent_civilian','unaligned','neutral'].includes(b);
export function arrivalEpisode(s:Life,p:PendingWorldArrival):ArrivalEpisode|undefined{
 if(!obj(p)||p.recoveryOnly||p.planetId!==s.currentPlanetId)return;
 const record=s.worldStory?.worldRecords?.[s.currentPlanetId];
 if(!record||record.planetId!==s.currentPlanetId||!int(record.visits)||record.visits<1||record.lastVisitYear!==s.currentYear||!text(record.lastSeenControllerId))return;
 const leg=s.expansionState?.travelHistory?.at(-1);
 if(!leg||leg.planetId!==s.currentPlanetId||leg.year!==s.currentYear||leg.eraId!==s.eraId||!['ship','commercial'].includes(leg.mode)||!text(leg.fromPlanetId)||leg.fromPlanetId===s.currentPlanetId||!sameArrivalController(leg.controllerId,record.lastSeenControllerId))return;
 if(leg.passage!==undefined){
  const paid=receiptShape(leg.passage,s);
  if(!paid||paid.status!=='landed'||paid.origin!==leg.fromPlanetId||paid.destination!==leg.planetId||paid.year!==leg.year||paid.era!==leg.eraId||paid.visit!==record.visits)return;
 }
 const raw=p.episode;
 if(raw!==undefined){
  if(!obj(raw)||!exactIdentity(raw,s)||raw.destination!==s.currentPlanetId||raw.visit!==record.visits||raw.controller!==record.lastSeenControllerId||raw.reason!==p.reason||!['first_visit','regime_change'].includes(String(raw.reason))||raw.origin!==leg.fromPlanetId)return;
  if((raw.reason==='first_visit')!==(record.visits===1))return;
  return {version:1,...identity(s),origin:raw.origin as string,destination:s.currentPlanetId,visit:record.visits,controller:record.lastSeenControllerId,reason:raw.reason as ArrivalEpisode['reason'],...(text(raw.priorController,100)?{priorController:raw.priorController}:{})};
 }
 // Legacy 10.10: only an independently recorded actual current-year landed leg and
 // matching world record permit canonical arrival choices; no invented journey.
 if((p.reason==='first_visit')!==(record.visits===1)||!['first_visit','regime_change'].includes(p.reason)||p.controllerId!==record.lastSeenControllerId)return;
 return {version:1,...identity(s),origin:leg.fromPlanetId,destination:s.currentPlanetId,visit:record.visits,controller:record.lastSeenControllerId,reason:p.reason};
}
export function transitEpisode(s:Life,p:PendingHyperspaceTransit):TransitEpisode|undefined{
 if(!obj(p)||p.recoveryOnly||!text(p.destinationPlanetId)||p.destinationPlanetId===s.currentPlanetId||!route(p.routeId)||!text(p.encounterId)||!int(p.fareCredits)||p.fareCredits<0||typeof p.hasContraband!=='boolean')return;
 const visit=(s.worldStory?.worldRecords?.[p.destinationPlanetId]?.visits??0)+1;
 if(p.episode!==undefined){
  const x=p.episode;
  if(!obj(x)||(x.version!==1&&x.version!==2)||!exactIdentity(x,s,x.version)||x.origin!==s.currentPlanetId||x.destination!==p.destinationPlanetId||x.hyperlane!==p.routeId||x.encounter!==p.encounterId||x.fare!==p.fareCredits||!int(x.ap)||x.ap<0||x.ap>1||x.visit!==visit)return;
  const ledger=voyageAttemptLedger(s);
  // The valid 10.11 boarding becomes the first observed attempt of the new
  // schema. Old unrecorded cancelled attempts are unknown, not reconstructed.
  const attempt=x.version===1&&!ledger?1:x.version===2?x.attempt:undefined;
  if(!int(attempt)||attempt<1||(x.version===2&&ledger?.count!==attempt)||(x.version===1&&ledger))return;
  return mintTransitEpisode(s,p.destinationPlanetId,p.routeId,p.encounterId,p.fareCredits,x.ap,attempt);
 }
 // Legacy transit has no independent destination, owner or paid-fare
 // receipt. Do not guess a boarding episode from a mutable pending payload.
 // Offer neutral interruption recovery (fare retained; no destination stamp).
 return undefined;
}
const bounded=(v:unknown,fallback:string,n=180)=>text(v,n)?v:fallback;
export function sanitizePendingMobility(s:Life):Life{
 let next=s;
 if(s.frontier?.lastVoyageReceipt&&!readRecentVoyageReceipt(s))next={...s,frontier:{...s.frontier,lastVoyageReceipt:undefined}};
 const p=s.worldStory?.pendingArrival;
 if(p){
  const episode=arrivalEpisode(s,p);
  const safe:PendingWorldArrival={planetId:bounded(p.planetId,s.currentPlanetId,100),planetName:bounded(p.planetName,'Current world'),region:bounded(p.region,'Local region'),controllerId:bounded(p.controllerId,'independent',100),controllerName:bounded(p.controllerName,'Local authority'),landmark:bounded(p.landmark,'Arrival'),reason:p.reason==='regime_change'?'regime_change':'first_visit',frictionLevel:['allied','neutral','tense','hostile'].includes(p.frictionLevel)?p.frictionLevel:'neutral',curfewLabel:'Check current entry conditions',introProse:'Review your arrival.',checkpointNote:'Review current entry conditions.',choices:[],...(episode?{episode}:{recoveryOnly:true})};
  next={...next,worldStory:{...s.worldStory!,pendingArrival:safe}};
 }
 const t=s.frontier?.pendingTransit;
 if(t){
  const episode=transitEpisode(s,t);
  const safe:PendingHyperspaceTransit={destinationPlanetId:bounded(t.destinationPlanetId,'unknown',100),destinationPlanetName:bounded(t.destinationPlanetName,'Unknown destination'),routeId:route(t.routeId)?t.routeId:'safe_core',encounterId:bounded(t.encounterId,'unknown'),fareCredits:int(t.fareCredits)&&t.fareCredits>=0?t.fareCredits:0,hasContraband:t.hasContraband===true,...(episode?{episode}:{recoveryOnly:true})};
  next={...next,frontier:{...next.frontier!,...(episode?{voyageAttempts:recordVoyageAttempt(s,episode.attempt)}:{}),pendingTransit:safe}};
 }
 return next;
}
export function forkMobility(before:Life,next:Life):Life{
 let out=next;
 const receipt=before.id===next.id?readRecentVoyageReceipt(before):undefined;
 if(receipt&&out.frontier){
  const rebound={...receipt,route:mobilityRoute(next)};
  out={...out,frontier:{...out.frontier,lastVoyageReceipt:rebound}};
  if(receipt.status==='landed'&&out.expansionState?.travelHistory?.length){
   const legs=out.expansionState.travelHistory;
   out={...out,expansionState:{...out.expansionState,travelHistory:[...legs.slice(0,-1),{...legs.at(-1)!,passage:rebound}]}};
  }
 }
 const counter=voyageAttemptLedger(before);
 if(counter&&out.frontier)out={...out,frontier:{...out.frontier,voyageAttempts:recordVoyageAttempt(next,counter.count)}};
 const p=before.worldStory?.pendingArrival;
 if(p&&next.worldStory){const e=arrivalEpisode(before,p);out={...out,worldStory:{...next.worldStory,pendingArrival:{...p,...(e?{episode:{...e,owner:next.id,route:mobilityRoute(next)}}:{recoveryOnly:true})}}};}
 const t=before.frontier?.pendingTransit;
 if(t&&next.frontier){const e=transitEpisode(before,t);out={...out,frontier:{...out.frontier!,...(e?{voyageAttempts:recordVoyageAttempt(next,e.attempt)}:{}),pendingTransit:{...t,...(e?{episode:{...e,owner:next.id,route:mobilityRoute(next)}}:{recoveryOnly:true})}}};}
 return out;
}
