import type {CharacterState as Life,PendingWorldArrival,PendingHyperspaceTransit,HyperlaneRouteId} from './types';
export const mobilityRoute=(s:Life)=>s.timeline?.id??s.id;
export type ArrivalEpisode={version:1;owner:string;route:string;era:string;year:number;origin:string|null;destination:string;visit:number;controller:string;priorController?:string;reason:'first_visit'|'regime_change'};
export type TransitEpisode={version:1;owner:string;route:string;era:string;year:number;origin:string;destination:string;visit:number;hyperlane:HyperlaneRouteId;encounter:string;fare:number;ap:number};
export type MobilityChoiceTicket={episode:string;choiceId:string;terms:string};
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=(x:unknown,n=800):x is string=>typeof x==='string'&&x.length>0&&x.length<=n;
const int=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x);
const route=(x:unknown):x is HyperlaneRouteId=>x==='safe_core'||x==='rim_shortcut'||x==='shadow_run';
const identity=(s:Life)=>({owner:s.id,route:mobilityRoute(s),era:s.eraId,year:s.currentYear});
export const mobilityKey=(e:ArrivalEpisode|TransitEpisode)=>JSON.stringify('hyperlane' in e?[e.version,e.owner,e.route,e.era,e.year,e.origin,e.destination,e.visit,e.hyperlane,e.encounter,e.fare,e.ap]:[e.version,e.owner,e.route,e.era,e.year,e.origin,e.destination,e.visit,e.controller,e.priorController??null,e.reason]);
export const sameMobilityTicket=(a:unknown,b:MobilityChoiceTicket)=>obj(a)&&a.episode===b.episode&&a.choiceId===b.choiceId&&a.terms===b.terms;
export function mintArrivalEpisode(s:Life,destination:string,visit:number,controller:string,reason:ArrivalEpisode['reason'],priorController?:string):ArrivalEpisode{
 return {version:1,...identity(s),origin:s.currentPlanetId,destination,visit,controller,reason,...(priorController?{priorController}:{})};
}
export function mintTransitEpisode(s:Life,destination:string,hyperlane:HyperlaneRouteId,encounter:string,fare:number,ap:number):TransitEpisode{
 return {version:1,...identity(s),origin:s.currentPlanetId,destination,visit:(s.worldStory?.worldRecords?.[destination]?.visits??0)+1,hyperlane,encounter,fare,ap};
}
function exactIdentity(x:Record<string,unknown>,s:Life){return x.version===1&&x.owner===s.id&&x.route===mobilityRoute(s)&&x.era===s.eraId&&x.year===s.currentYear;}
export function arrivalEpisode(s:Life,p:PendingWorldArrival):ArrivalEpisode|undefined{
 if(!obj(p)||p.recoveryOnly||p.planetId!==s.currentPlanetId)return;
 const record=s.worldStory?.worldRecords?.[s.currentPlanetId];
 if(!record||record.planetId!==s.currentPlanetId||!int(record.visits)||record.visits<1||record.lastVisitYear!==s.currentYear||!text(record.lastSeenControllerId))return;
 const raw=p.episode;
 if(raw!==undefined){
  if(!obj(raw)||!exactIdentity(raw,s)||raw.destination!==s.currentPlanetId||raw.visit!==record.visits||raw.controller!==record.lastSeenControllerId||raw.reason!==p.reason||!['first_visit','regime_change'].includes(String(raw.reason))||(!text(raw.origin)&&raw.origin!==null))return;
  if((raw.reason==='first_visit')!==(record.visits===1))return;
  const leg=s.expansionState?.travelHistory?.at(-1);
  if(leg?.planetId===s.currentPlanetId&&['ship','commercial'].includes(leg.mode)&&(leg.year!==s.currentYear||leg.eraId!==s.eraId||leg.fromPlanetId!==raw.origin||leg.controllerId!==raw.controller))return;
  return {version:1,...identity(s),origin:raw.origin as string|null,destination:s.currentPlanetId,visit:record.visits,controller:record.lastSeenControllerId,reason:raw.reason as ArrivalEpisode['reason'],...(text(raw.priorController,100)?{priorController:raw.priorController}:{})};
 }
 // Legacy 10.10: reconstruct only from a real same-year registered arrival,
 // not stored option payloads. Missing origin remains unknown, never guessed.
 if((p.reason==='first_visit')!==(record.visits===1)||!['first_visit','regime_change'].includes(p.reason)||p.controllerId!==record.lastSeenControllerId)return;
 const leg=s.expansionState?.travelHistory?.at(-1);
 const origin=leg?.planetId===s.currentPlanetId&&leg.year===s.currentYear&&leg.eraId===s.eraId&&['ship','commercial'].includes(leg.mode)&&text(leg.fromPlanetId)?leg.fromPlanetId:null;
 return {version:1,...identity(s),origin,destination:s.currentPlanetId,visit:record.visits,controller:record.lastSeenControllerId,reason:p.reason};
}
export function transitEpisode(s:Life,p:PendingHyperspaceTransit):TransitEpisode|undefined{
 if(!obj(p)||p.recoveryOnly||!text(p.destinationPlanetId)||p.destinationPlanetId===s.currentPlanetId||!route(p.routeId)||!text(p.encounterId)||!int(p.fareCredits)||p.fareCredits<0||typeof p.hasContraband!=='boolean')return;
 const visit=(s.worldStory?.worldRecords?.[p.destinationPlanetId]?.visits??0)+1;
 if(p.episode!==undefined){
  const x=p.episode;
  if(!obj(x)||!exactIdentity(x,s)||x.origin!==s.currentPlanetId||x.destination!==p.destinationPlanetId||x.hyperlane!==p.routeId||x.encounter!==p.encounterId||x.fare!==p.fareCredits||!int(x.ap)||x.ap<0||x.ap>1||x.visit!==visit)return;
  return mintTransitEpisode(s,p.destinationPlanetId,p.routeId,p.encounterId,p.fareCredits,x.ap);
 }
 // Legacy transit has no independent destination, owner or paid-fare
 // receipt. Do not guess a boarding episode from a mutable pending payload.
 // Offer neutral interruption recovery (fare retained; no destination stamp).
 return undefined;
}
const bounded=(v:unknown,fallback:string,n=180)=>text(v,n)?v:fallback;
export function sanitizePendingMobility(s:Life):Life{
 let next=s;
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
  next={...next,frontier:{...s.frontier!,pendingTransit:safe}};
 }
 return next;
}
export function forkMobility(before:Life,next:Life):Life{
 let out=next;
 const p=before.worldStory?.pendingArrival;
 if(p&&next.worldStory){const e=arrivalEpisode(before,p);out={...out,worldStory:{...next.worldStory,pendingArrival:{...p,...(e?{episode:{...e,owner:next.id,route:mobilityRoute(next)}}:{recoveryOnly:true})}}};}
 const t=before.frontier?.pendingTransit;
 if(t&&next.frontier){const e=transitEpisode(before,t);out={...out,frontier:{...next.frontier,pendingTransit:{...t,...(e?{episode:{...e,owner:next.id,route:mobilityRoute(next)}}:{recoveryOnly:true})}}};}
 return out;
}
