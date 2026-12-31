import type {CharacterState, GameCatalog} from '../engine/types';
import {readStorySaga} from '../engine/lifeSaga';
import {formatGalacticYear} from '../engine/enginePrimitives';
import {HOME_FURNISHINGS,ensureRealEstateState} from '../engine/realEstateHousehold';
import {InventoryItemArt} from './InventoryItemArt';
import {readInterestMementos} from '../engine/daily/hobbies';

/** An optional view of real current possessions, not a new inventory or bonuses. */
export function HomeShowcase({state,catalog}:{state:CharacterState;catalog:GameCatalog}) {
  const re=ensureRealEstateState(state);
  const home=re.properties.find(p=>p.id===re.primaryPropertyId);
  const owned=new Set(state.ownedAssetIds);
  const display=catalog.life.assets.filter(a=>owned.has(a.id)&&a.type==='collectible');
  const furniture=HOME_FURNISHINGS.filter(f=>home?.installedFurnishings.includes(f.id));
  const inherited=readStorySaga(state.storySaga,state.id,state.currentYear)?.inheritance??[];
  const interestMementos=readInterestMementos(state);
  const archive=state.milestoneArchive?.owner===state.id?state.milestoneArchive.entries:[];
  const history=[...new Map([...state.chronicle,...archive].map(entry=>[entry.id,entry])).values()]
    .filter(e=>/^(?:Relocated:|Ended Lease:|Sold |Purchased |Leased |Primary Residence:)/.test(e.title)&&
      (/^Relocated:/.test(e.title)||/re_(?:buy|sell|primary|lease)/.test(e.id)))
    .sort((a,b)=>b.year-a.year).slice(0,8);
  return <details className="rounded-lg border border-[#344359] bg-[#0D141F] p-3 space-y-3" data-testid="home-showcase">
    <summary className="cursor-pointer min-h-[44px] flex items-center font-semibold text-sm text-[#F8FAFC]">Home showcase & recorded memories</summary>
    <p className="text-xs text-[#A9B9CB]">A personal view of what you actually own. No placement bonuses or extra assets are created.</p>
    <div data-testid="home-current-possessions" className="space-y-2">
      <h4 className="text-xs font-semibold">Current belongings · {display.length} collectibles</h4>
      {display.length===0&&<p className="text-xs text-[#A9B9CB]">No collectible display pieces owned.</p>}
      {display.map(item=><div key={item.id} data-testid={'home-owned-'+item.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 items-center rounded-md border border-white/10 p-2">
        <InventoryItemArt item={item}/><span className="break-words text-xs font-semibold text-[#E2E8F0]">{item.name}</span>
      </div>)}
      {furniture.length>0&&<div className="text-xs"><b>Installed in this residence</b><ul className="list-disc pl-4">{furniture.map(f=><li key={f.id}>{f.name}</li>)}</ul></div>}
    </div>
    {inherited.length>0&&<section data-testid="home-inherited-memories" className="space-y-2 border-t border-white/10 pt-2">
      <h4 className="text-xs font-semibold">Inherited recorded memories</h4>
      <p className="text-xs text-[#A9B9CB]">These are family records, not physical items or financial entitlements.</p>
      {inherited.map(m=><article key={m.id} data-testid={'home-memory-'+m.id} className="rounded-md border border-white/10 p-2 space-y-1 text-xs"><b>{m.title}</b><p>{m.parent}{m.originYear!=null?' · '+formatGalacticYear(m.originYear):''}</p><p className="text-[#CBD5E1]">{m.fact}</p></article>)}
    </section>}
    {interestMementos.length>0&&<section data-testid="home-interest-mementos" className="space-y-2 border-t border-white/10 pt-2">
      <h4 className="text-xs font-semibold">Recorded interests &amp; shared memories</h4>
      <p className="text-xs text-[#A9B9CB]">These records reflect completed practice or sharing, not extra physical inventory or financial value.</p>
      {interestMementos.slice(0,8).map(m=><article key={m.evidenceId} data-testid="home-interest-memory" data-evidence={m.evidenceId} className="rounded-md border border-white/10 p-2 text-xs space-y-1 break-words">
        <b>{m.title}</b><p className="text-[#CBD5E1]">{m.planetName} · {formatGalacticYear(m.year)}{m.contactName?' · '+m.contactName:''}</p>
      </article>)}
    </section>}
    {history.length>0&&<section data-testid="home-recorded-history" className="space-y-2 border-t border-white/10 pt-2">
      <h4 className="text-xs font-semibold">Recorded moves and property history</h4>
      <p className="text-xs text-[#A9B9CB]">Historical records are not current ownership.</p>
      {history.map(h=><article key={h.id} className="text-xs border-b border-white/10 pb-2"><b>{h.title}</b> · {formatGalacticYear(h.year)}<p className="text-[#CBD5E1]">{h.body}</p></article>)}
    </section>}
  </details>;
}
