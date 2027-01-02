import { useMemo, useState } from 'react';
import { ArrowUpRight, ListTree, Lock, Search } from 'lucide-react';
import type { PrimaryTabId } from '../engine/navigation';
import { destinationCanVisit, destinationMatchesAvailability, destinationReadiness, destinationStatusLabel, type QuickJumpDestination as Link } from './DatapadQuickJumpModal';
import { searchEntries } from '../engine/wayfinder';

const preferred: Record<PrimaryTabId,string[]> = {
  self:['jump-year','jump-people-of-the-galaxy','jump-year-plans','jump-adventures','jump-people','jump-bacta','jump-daily','jump-school','jump-homes'],
  path:['jump-role','jump-jobs','jump-board','jump-ranks','jump-service','jump-frontlines','jump-ascendancy'],
  galaxy:['jump-dispatch','jump-codex','jump-atlas','jump-crises','jump-wars','jump-factions','jump-timeline','jump-senate','jump-odyssey'],
  assets:['jump-market','jump-winds','jump-venues','jump-debt','jump-gear','jump-ships','jump-exchange'],
  chronicle:['jump-log','jump-story-maker','jump-story_engine','jump-holo_biography','jump-saga_crawl','jump-hall_of_fame','jump-legacy_poster'],
};
export function MenuDirectory({tab,label,destinations,visit}:{tab:PrimaryTabId;label:string;destinations:Link[];visit:(d:Link)=>void}){
  const [query,setQuery]=useState('');
  const [group,setGroup]=useState('All');
  const [availability,setAvailability]=useState<'all'|'ready'|'review'|'locked'>('all');
  const [limit,setLimit]=useState(10);
  const items=useMemo(()=>destinations.filter(d=>d.tab===tab||(tab==='galaxy'&&d.id==='jump-conditions')),[destinations,tab]);
  const groups=[...new Set(items.map(d=>d.category))].sort();
  const eligible=useMemo(()=>items.filter(d=>(group==='All'||d.category===group)&&destinationMatchesAvailability(d,availability)),[items,group,availability]);
  const results=useMemo(()=>query.trim()?searchEntries(eligible,query):eligible.slice().sort((a,b)=>{
    const ap=preferred[tab].indexOf(a.id),bp=preferred[tab].indexOf(b.id);
    return Number(!destinationCanVisit(a))-Number(!destinationCanVisit(b))||(ap<0?999:ap)-(bp<0?999:bp)||a.label.localeCompare(b.label);
  }),[eligible,query,tab]);
  return <details className="menu-directory rounded-xl border border-[#344359] bg-[#101923]" data-testid="menu-directory" data-wf-section="Menu directory">
    <summary className="min-h-[44px] flex flex-wrap gap-2 items-center justify-between px-3 py-2 cursor-pointer">
      <span className="flex gap-2 items-center font-semibold text-sm"><ListTree size={17} aria-hidden/> Find in {label}</span>
      <small className="text-[#A4B6C7]">{items.filter(d=>destinationReadiness(d).status==='ready').length} ready · {items.filter(d=>destinationReadiness(d).status==='review').length} review</small>
    </summary>
    <div className="p-3 space-y-2 border-t border-[#344359]">
      <label className="flex gap-2 items-center border border-[#344359] rounded-lg px-2">
        <Search size={17} className="shrink-0" aria-hidden/><input type="search" aria-label={'Find in '+label} data-testid="menu-directory-search" placeholder={'Search '+label+'…'}
          className="min-h-[44px] w-full bg-transparent text-sm outline-none" value={query} onChange={e=>{setQuery(e.target.value);setLimit(10);}}/>
      </label>
      <div className="fold-directory-filters flex flex-wrap gap-2">
        <select aria-label="Feature category" data-testid="menu-directory-category" value={group} onChange={e=>{setGroup(e.target.value);setLimit(10);}} className="min-h-[44px] rounded bg-[#1B2A3A] text-xs px-2">
          <option>All</option>{groups.map(g=><option key={g}>{g}</option>)}
        </select>
        <select aria-label="Feature availability" data-testid="menu-directory-availability" value={availability} onChange={e=>{setAvailability(e.target.value as typeof availability);setLimit(10);}} className="min-h-[44px] rounded bg-[#1B2A3A] text-xs px-2">
          <option value="all">All features</option><option value="ready">Ready now</option><option value="review">Review</option><option value="locked">Unavailable features</option>
        </select>
      </div>
      <p className="text-xs text-[#A4B6C7]" role="status">{results.length} matching {results.length===1?'feature':'features'}</p>
      <div className="fold-directory-results">
      {results.slice(0,limit).map(d=><button key={d.id} data-testid={'menu-feature-'+d.id} type="button" data-readiness={destinationReadiness(d).status} disabled={!destinationCanVisit(d)}
        className="w-full min-h-[48px] px-2 py-2 flex gap-2 items-center text-left rounded-lg border border-[#344359] bg-[#111E2D] disabled:opacity-65"
        onClick={()=>{if(destinationCanVisit(d))visit(d);}}>
        <span className="min-w-0 flex-1"><strong className="block text-sm">{d.label}</strong><small className="block text-[#A4B6C7]">{destinationStatusLabel(d)}{(destinationReadiness(d).reason??d.hint)?' · '+(destinationReadiness(d).reason??d.hint):''}</small></span>
        {!destinationCanVisit(d)?<Lock size={16}/>:<ArrowUpRight size={16}/>}
      </button>)}
      </div>
      {results.length>limit&&<button type="button" className="min-h-[44px] rounded border border-[#344359] px-3 text-xs" onClick={()=>setLimit(limit+15)}>Show {Math.min(15,results.length-limit)} more</button>}
      {results.length===0&&<p className="text-xs">No matches. Try another word or change the category.</p>}
    </div>
  </details>;
}
