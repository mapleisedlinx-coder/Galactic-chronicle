import { formatGalacticYear } from '../engine/enginePrimitives';
import type { EconomicExposure } from '../engine/types';

const displayName=(id:string)=>id.replaceAll('_',' ').replace(/\b\w/g,x=>x.toUpperCase());
const signed=(n:number)=>`${n>0?'+':''}${n.toLocaleString(undefined,{maximumFractionDigits:2})}%`;
const channelLabels={wage:'Wage factor',cost:'Living-cost factor',business:'Business market factor'} as const;
/** Display the exact source/site factors used by a canonical receipt. These
 * percentages are not separate transactions or estimated counterfactual losses. */
export function RegionalExposureList({sites,kind,pid}:{sites?:readonly EconomicExposure[];kind:'forecast'|'settled';pid:string}){
 if(!sites?.length)return null;
 return <details data-testid={pid+'-regional-exposures'} className="rounded border border-white/10 bg-[#101F2B] p-2 min-w-0 text-xs">
   <summary className="min-h-[44px] cursor-pointer flex items-center text-[#93D5FF] font-semibold">{kind==='forecast'?'Regional factors in this forecast':'Regional factors used in this settlement'}</summary>
   <p className="text-[#CBD5E1] leading-relaxed">The factors below are applied within the quoted amount above, not additional cash charges. Site weight describes how much of the modeled exposure belongs to that location.</p>
   <ul className="divide-y divide-white/10 mt-1">
    {sites.map((v,i)=><li key={v.sourceId+'/'+v.planetId+'/'+v.channel+'/'+i} data-testid={pid+'-regional-exposure'} data-source-id={v.sourceId} data-planet-id={v.planetId} data-channel={v.channel} data-percent={v.percent} data-weight={v.weight} className="py-1.5 break-words">
      <strong className="block text-white">{v.label} · {displayName(v.planetId)}</strong>
      <span className="block text-[#CBD5E1]">{channelLabels[v.channel]} {signed(v.percent)} · {Math.round(v.weight*1000)/10}% site weight</span>
      <span className="block text-[#9FB8CA]">Opening conditions · {formatGalacticYear(v.openingYear)} · {displayName(v.eraId)}</span>
    </li>)}
   </ul>
 </details>;
}
