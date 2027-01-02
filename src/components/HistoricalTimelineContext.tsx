import type {CharacterState,GameCatalog} from '../engine/types';
import {readFoundingScope,foundingMarketShock} from '../engine/divergence/foundingScope';
import {formatGalacticYear} from '../engine/enginePrimitives';
const pct=(n:number)=>(n>0?'+':'')+n+'%';
export function HistoricalTimelineContext({state:s,catalog:c,showHistorical=false}:{state:CharacterState;catalog:GameCatalog;showHistorical?:boolean}){
 const alt=s.galacticState?.activeAlternateEra,alternate=!!alt&&s.galacticState?.timelineMode==='divergent'&&s.sandboxRules?.history!=='fixed';
 if(!alternate&&!showHistorical)return null;
 const scope=alternate?readFoundingScope(alt):undefined;
 const place=(id:string)=>c.planets.find(p=>p.id===id)?.name??id,active=scope?.worldIds.flatMap(id=>{const shock=foundingMarketShock(s,id);return shock?[{id,shock}]:[];})??[];
 return <section data-testid="historical-timeline-context" data-mode={alternate?'alternate':'historical'} className="rounded-lg border border-[#47647E] p-3 text-xs text-[#CBD5E1] space-y-2 min-w-0 break-words">
  <h3 className="font-semibold text-white">{alternate?'Alternate history · '+alt!.name:s.sandboxRules?.history==='fixed'?'Historical mode · established transitions protected':'Historical era framework · dynamic events'}</h3>
  <p>{alternate?'This is an alternate game worldline, not official history. Original recorded founding scope is separate from current local market conditions.':'Personal choices remain possible. The game records actual localized changes; reading history does not grant a title, political authority or money.'}</p>
  {alternate&&(scope?<div data-testid="historical-founding-scope" data-source={scope.sourceId} className="space-y-1"><p>Recorded founding: {formatGalacticYear(scope.year)} · original scope {scope.worldIds.length} world(s): {scope.worldIds.map(place).join(', ')||'None'}.</p><p>Market mandate ends {formatGalacticYear(scope.endsYear)}. Currently active at {active.length} recorded site(s); no worldwide salary change or household dividend.</p>{active.length>0&&<details><summary className="min-h-[44px] cursor-pointer flex items-center">Current local market terms</summary>{active.map(({id,shock})=><p key={id} data-testid="historical-founding-site" data-source={shock.id} data-planet={id}>{place(id)} · wages {pct(shock.pay)}, living cost {pct(shock.cost)}, business {pct(shock.business)}, cargo {pct(shock.cargo)}. Current rate, not a settled cash receipt.</p>)}</details>}</div>:<p>Older alternate record has no verified founding scope. No localized market mandate is asserted from it.</p>)}
 </section>;
}
