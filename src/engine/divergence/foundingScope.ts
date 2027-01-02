import type {AlternateEraState,CharacterState} from '../types';
import {namedWorldIdentity} from '../planetIdentityLore';

/** Keep the actual bounded founding record, not legacy guessed territory. A
 * later occupation change may end local exposure without erasing the history. */
export function readFoundingScope(alt:AlternateEraState|null|undefined){
 const r=alt?.foundingScope;
 if(!alt||!r||r.sourceId!==alt.id||r.year!==alt.divergedYear||r.eraId!==alt.baseEraId||r.factionId!==alt.rulingFactionId||
  !Number.isSafeInteger(r.year)||!Number.isSafeInteger(r.endsYear)||r.endsYear-r.year<12||r.endsYear-r.year>27||(r.endsYear-r.year-12)%3!==0||
  !Array.isArray(r.worldIds)||r.worldIds.length>8||r.worldIds.length>3+(r.endsYear-r.year-12)/3||new Set(r.worldIds).size!==r.worldIds.length||r.worldIds.some(id=>typeof id!=='string'||!Object.hasOwn(namedWorldIdentity,id)))return;
 return {sourceId:r.sourceId,year:r.year,endsYear:r.endsYear,eraId:r.eraId,factionId:r.factionId,worldIds:[...r.worldIds]};
}
/** Only the actual current affected site can use this recorded market shock.
 * No global salary/price factor, cash or political authority comes from it. */
export function foundingMarketShock(s:CharacterState,planetId:string){
 const alt=s.galacticState?.activeAlternateEra,r=readFoundingScope(alt);
 if(!alt||!r||s.galacticState?.timelineMode!=='divergent'||s.sandboxRules?.history==='fixed'||s.sandboxRules?.challenge!=null||s.eraId!==r.eraId||s.currentYear<r.year||s.currentYear>=r.endsYear||!r.worldIds.includes(planetId)||s.galacticState.planetControlOverrides?.[planetId]!==r.factionId||!Number.isFinite(alt.salaryMultiplier)||!Number.isFinite(alt.livingCostModifier))return;
 const pay=Math.round((Math.max(.75,Math.min(1.5,alt.salaryMultiplier))-1)*100),cost=Math.round((Math.max(.65,Math.min(1.6,alt.livingCostModifier))-1)*100);
 return {id:'timeline/founding/'+r.sourceId,label:(alt.shortName||alt.name)+' founding market settlement',startedYear:r.year,endsYear:r.endsYear,actorId:r.factionId,pay,cost,business:Math.max(-20,Math.min(20,Math.round(pay*.35-cost*.2))),cargo:Math.max(-12,Math.min(12,Math.round(cost*.4)))};
}
