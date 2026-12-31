import type {CharacterState, EconomicExposure, GameCatalog} from './types';
import {planetEconomy} from './regions';

/** Describe the actual factor used at a site, without inventing a cash delta. */
export function siteExposure(s:CharacterState,c:GameCatalog,planetId:string,channel:EconomicExposure['channel'],percent:number,weight=1,override?:{id:string;label:string}):EconomicExposure[] {
  const p=c.planets.find(v=>v.id===planetId);
  if(!p||!Number.isFinite(percent)||!percent||!Number.isFinite(weight)||weight<=0||weight>1)return [];
  const q=planetEconomy(s,c,planetId);
  return [{planetId,sourceId:override?.id??q.incident??'region/'+p.region,label:override?.label??q.label??p.region+' market',eraId:s.eraId,openingYear:s.currentYear,channel,percent,weight}];
}
