import type {CharacterState,GameCatalog,DiplomaticPosture,RatifiedTreatyRecord} from '../types';
import type {LocalDiplomaticReceipt} from '../model/sovereignty';
import summitData from '../../data/diplomatic_summits.json';
import {hasSovereignPublicExpenseReceipt} from '../sovereignScenario/treasuryModel';
import {resolvePlanetFactionController} from '../planetController';

export function activeCounterpart(s:CharacterState,c:GameCatalog,target:string):boolean{
 return target!==s.factionId && !s.world?.collapsed.includes(target)
  && !!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(target)
  && c.factions.some(f=>f.id===target&&(!f.eras?.length||f.eras.includes(s.eraId)));
}

const cost={trade_pact:1800,ceasefire:2500,coalition:5500,declare_war:3500} as const;
const posture={trade_pact:'trade_pact',ceasefire:'ceasefire',coalition:'allied',declare_war:'war'} as const;
export const directDiplomaticCost=(id:keyof typeof cost)=>cost[id];
export const directDiplomaticSource=(id:keyof typeof cost,target:string)=>`diplomacy:${id}:${target}`;
export const localDiplomaticPosture=(id:keyof typeof posture)=>posture[id];

/** Actual active consent from the existing ratification path, not guessed
 * from a personal reputation score or the old raw political posture map. */
export function ratifiedConsent(s:CharacterState,c:GameCatalog,target:string,needed:'trade_pact'|'allied'|'ceasefire',expectedId?:string):RatifiedTreatyRecord|undefined {
 if(!activeCounterpart(s,c,target))return;
 return s.diplomaticSummitState?.activeTreaties.find(t=>{
  if(!t||expectedId&&t.id!==expectedId||t.inherited||t.targetFactionId!==target||!Number.isSafeInteger(t.signedYear)||t.signedYear>s.currentYear||t.expiresYear!==null&&(!Number.isSafeInteger(t.expiresYear)||t.expiresYear<=s.currentYear)||!['ratified','historic_accord'].includes(t.grade))return false;
  const blueprint=summitData.treaties.find(b=>b.id===t.treatyId),publicSource=t.publicSource;
  const publicSeat=publicSource?c.planets.find(p=>p.id===publicSource.siteId):undefined;
  const venueValid=publicSource?!!publicSeat&&publicSource.owner===s.id&&publicSource.route===(s.timeline?.id??s.id)&&publicSource.eraId===s.eraId&&publicSource.polity===s.factionId&&publicSource.year===t.signedYear&&publicSource.sourceId===`summit:${t.treatyId}:${target}`&&t.venueName===`${publicSeat.name} governing chamber`&&hasSovereignPublicExpenseReceipt(s,publicSource.sourceId,publicSource.year,publicSource.siteId):summitData.venues.some(v=>v.name===t.venueName&&v.eraIds.includes(s.eraId));
  if(!blueprint||blueprint.postureUpgrade!==t.postureGranted||blueprint.title!==t.title||!venueValid)return false;
  if(!s.diplomaticSummitState?.history.some(h=>t.id===`treaty_${h.id}`&&h.year===t.signedYear&&h.targetFactionId===target&&h.treatyTitle===t.title&&h.grade===t.grade&&Number.isFinite(h.finalConsensus)&&Number.isFinite(h.targetConsensus)&&h.finalConsensus>=h.targetConsensus))return false;
  return t.postureGranted===needed||t.postureGranted==='allied';
 });
}
export function validLocalDiplomaticReceipt(s:CharacterState,r:LocalDiplomaticReceipt,c?:GameCatalog):boolean{
 if(!r||s.world?.collapsed.includes(r.targetFactionId)||r.owner!==s.id||r.route!==(s.timeline?.id??s.id)||r.eraId!==s.eraId||r.polity!==s.factionId||r.targetFactionId===r.polity||!r.siteId||!Number.isSafeInteger(r.year)||r.year>s.currentYear||r.expiresYear!==r.year+3||r.expiresYear<=s.currentYear||!Object.hasOwn(cost,r.actionId)||r.publicDebit!==cost[r.actionId]||r.posture!==posture[r.actionId])return false;
 if(!hasSovereignPublicExpenseReceipt(s,directDiplomaticSource(r.actionId,r.targetFactionId),r.year,r.siteId))return false;
 if(c){const world=c.planets.find(p=>p.id===r.siteId),overrides=s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.planetControlOverrides;if(!world||(!Object.hasOwn(world.controlling_faction_by_era??{},s.eraId)&&!Object.hasOwn(overrides??{},world.id))||resolvePlanetFactionController(world,s.eraId,overrides)!==r.polity||!activeCounterpart(s,c,r.targetFactionId))return false;}
 if(r.actionId==='trade_pact'||r.actionId==='coalition'){
  if(!c)return false;
  const active=ratifiedConsent(s,c,r.targetFactionId,r.actionId==='coalition'?'allied':'trade_pact',r.consentTreatyId);
  if(!active||active.id!==r.consentTreatyId)return false;
 }
 return true;
}
/** Current exact signed local implementation at an actual site. A later
 * incompatible policy supersedes the older one and expiry is never global. */
export function localDiplomaticPacts(s:CharacterState,siteId:string,c?:GameCatalog):Record<string,DiplomaticPosture>{
 if(!siteId)return {};
 const out:Record<string,DiplomaticPosture>={};
 const rows=Array.isArray(s.galacticState?.localDiplomaticReceipts)?s.galacticState.localDiplomaticReceipts:[];
 for(const r of rows.slice(0,48))if(r?.siteId===siteId&&!Object.hasOwn(out,r.targetFactionId)&&validLocalDiplomaticReceipt(s,r,c))out[r.targetFactionId]=r.posture;
 // Previously ratified summits still document a real venue and dated pact;
 // unsigned or unscoped old political posture alone confers no market bonus.
 if(c){
  const site=c.planets.find(p=>p.id===siteId);
  for(const t of s.diplomaticSummitState?.activeTreaties??[]){
   if(!site||t.publicSource||Object.hasOwn(out,t.targetFactionId)||!['trade_pact','allied','ceasefire'].includes(t.postureGranted))continue;
   const venue=summitData.venues.find(v=>v.name===t.venueName&&v.eraIds.includes(s.eraId)&&v.planetName===site.name);
   if(venue&&ratifiedConsent(s,c,t.targetFactionId,t.postureGranted as 'trade_pact'|'allied'|'ceasefire',t.id)?.id===t.id)out[t.targetFactionId]=t.postureGranted;
  }
 }
 return out;
}

/** Actual bilateral political consent for a specific era/year; raw old global
 * posture labels and local unilateral policy do not alter unrelated wars. */
export function ratifiedPoliticalPosture(s:CharacterState,c:GameCatalog,target:string,year=s.currentYear):DiplomaticPosture|undefined{
 for(const p of ['allied','trade_pact','ceasefire'] as const){
  for(const t of s.diplomaticSummitState?.activeTreaties??[]){if(t.postureGranted!==p||t.expiresYear!==null&&t.expiresYear<=year)continue;const treaty=ratifiedConsent(s,c,target,p,t.id);if(treaty)return treaty.postureGranted;}
 }
 return undefined;
}

/** Only move a same-life, paid record from the parent route. Catalog, consent
 * and local control are checked again when the new route reads the record. */
export function forkDiplomacy(before:CharacterState,after:CharacterState){
 if(before.id!==after.id||before.currentYear!==after.currentYear)return;
 const parent=before.timeline?.id??before.id,route=after.timeline?.id??after.id;
 const paid=(owner:string,from:string,era:string,source:string,year:number,site:string)=>
  owner===before.id&&from===parent&&era===before.eraId&&hasSovereignPublicExpenseReceipt(before,source,year,site);
 const ds=after.diplomaticSummitState;
 if(Array.isArray(ds?.activeTreaties))ds.activeTreaties=ds.activeTreaties.map(t=>{
  const p=t?.publicSource;
  if(!p||p.year!==t.signedYear||p.sourceId!==`summit:${t.treatyId}:${t.targetFactionId}`||
     !paid(p.owner,p.route,p.eraId,p.sourceId,p.year,p.siteId))return t;
  return {...t,publicSource:{...p,route}};
 });
 const g=after.galacticState;
 if(Array.isArray(g?.localDiplomaticReceipts))g.localDiplomaticReceipts=g.localDiplomaticReceipts.map(r=>
  r&&paid(r.owner,r.route,r.eraId,directDiplomaticSource(r.actionId,r.targetFactionId),r.year,r.siteId)
   ?{...r,route}:r);
}
