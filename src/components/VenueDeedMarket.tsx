import { Building2, Check, Lock, Store } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { VENUE_EMPIRE_CATALOG, acquireVenueBusiness, getVenuePurchaseOffer } from '../engine/companions/venues';
import { getPlanetMarketDemandByIdOrName } from '../engine/localMarketDemand';
import { openBusinessBranch } from '../engine/businessEmpire';
import { actionCostLabel } from '../engine/actionCostLabel';
import { VenueArt } from './InventoryItemArt';

type Props={
  state:CharacterState; catalog:GameCatalog;
  commit:(state:CharacterState,message:string,success:boolean)=>void;
  onCompanyHQ?:()=>void;
};

/** One authoritative deed market shared by Life and Company HQ. */
export function VenueDeedMarket({state,catalog,commit,onCompanyHQ}:Props){
  const offers=VENUE_EMPIRE_CATALOG.map(def=>({def,offer:getVenuePurchaseOffer(state,def.id,catalog)}));
  const head=offers.find(v=>v.offer.companyName)?.offer;
  const branch=offers.find(v=>v.offer.branchRequired)?.offer;
  const local=getPlanetMarketDemandByIdOrName(state.currentPlanetId,state,catalog);
  return <div data-testid="venue-deed-market" className="space-y-3">
    <div className="rounded-xl border border-[#4A3B27] bg-[#15191F] p-3 text-xs text-[#D5E1F0] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold text-[#F4D18C] flex items-center gap-1.5"><Store size={16}/> Deed market · {local?.planetName??offers[0].offer.planetName}</h4>
        <span className="rounded border border-[#68502F] px-2 py-1 font-mono-tabular">{head?`Tier ${head.tier} · ${head.count}/${head.capacity} deeds`:'Company required'}</span>
      </div>
      <p>Age 18+ · One deed of each type per world. Each corporate venue adds operating profit to your Company HQ; new capacity opens as your business career advances.</p>
      {head?<p className="text-[#9FB0C3]">{head.companyName} · Tier 1 cantina → Tier 2 casino → Tier 4 drydock & branches → Tier 6 refinery.</p>:<p className="text-[#9FB0C3]">Found the Tier 1 Solo Shop in Career → Company HQ to register your first commercial venue. Your current career is never changed automatically.</p>}
      {!head&&onCompanyHQ&&state.age>=16&&<button type="button" onClick={onCompanyHQ} data-testid="venues-open-company" className="min-h-[44px] rounded-lg border border-[#AF8445] bg-[#251D10] px-3 text-[#F4D18C] font-semibold"><Building2 className="inline mr-1" size={14}/> Open Company HQ</button>}
      {branch&&<div className="rounded-lg border border-[#42566C] bg-[#102133] p-2.5 space-y-2">
        <p>Your company has no branch on {branch.planetName}. A local branch is required before purchasing deeds here. Company reserve funds these costs.</p>
        <button type="button" data-testid="venue-open-local-branch" disabled={!branch.canOpenBranch} onClick={()=>{
          const result=openBusinessBranch(state,catalog,branch.planetId);commit(result.state,result.message,result.success);
        }} className="w-full min-h-[44px] rounded-lg bg-[#24455D] text-[#D9F3FF] font-semibold disabled:opacity-45">
          {branch.tier<4?'Planetary branches unlock at Business Tier 4':`Open ${branch.planetName} branch · ${actionCostLabel(state,0,branch.branchCost)}`}
        </button>
      </div>}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
      {offers.map(({def,offer})=>{
        const discounted=offer.cost<def.purchaseCost;
        const mult=local?.venueMultipliers[def.id]??1;
        // Quote base venue receipts in the actual local market; ownership effects appear on the deed card.
        const projected=Math.round(def.baseAnnualProfit*mult*(discounted?1.25:1));
        return <article key={def.id} data-testid={'venue-deed-'+def.id} className={'rounded-xl border p-3 space-y-2 flex flex-col justify-between '+(offer.owned?'border-[#426354] bg-[#10251F]':'border-[#293B4D] bg-[#0D151F]')}>
          <div className="space-y-1">
            <div className="flex items-start gap-3">
              <VenueArt typeId={def.id} name={def.name} className="w-24 aspect-[3/2] shrink-0 rounded-lg border border-white/10 object-cover"/>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-start justify-between gap-1">
                  <h5 className="text-sm font-semibold text-white break-words">{def.name}</h5>
                  <span className="text-[11px] text-[#F4D18C] shrink-0">T{def.minCompanyTier}+</span>
                </div>
                <p className="text-xs text-[#9FB0C3] leading-snug">{def.description}</p>
              </div>
            </div>
            <p className="font-mono-tabular text-xs text-[#82CBAA]">Projected site net receipts +{projected.toLocaleString()} cr/yr · local ×{mult.toFixed(2)}</p>
            {offer.owned?<p className="text-xs font-bold text-[#A8E9BF]" data-testid={'venue-owned-'+def.id}><Check size={14} className="inline"/> Owned on {offer.planetName} · {offer.owned.companyOwned?'Company deed':'Personal deed'}</p>:
            !offer.allowed?<p className="text-xs text-[#E0B47A]" data-testid={'venue-lock-'+def.id}><Lock size={12} className="inline mr-1"/>{offer.reason}</p>:<p className="text-xs text-[#D3DDE8]">Ready to register · {actionCostLabel(state,0,offer.cost)} from company reserve{discounted?' · 15% proprietor discount':''}</p>}
          </div>
          <button type="button" data-testid={'buy-venue-'+def.id} disabled={!offer.allowed} onClick={()=>{
            const result=acquireVenueBusiness(state,def.id,catalog);commit(result.state,result.summary,result.state!==state);
          }} className="min-h-[44px] rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:cursor-not-allowed disabled:bg-[#1B2731] disabled:text-[#A5B3C4]">
            {offer.owned?'Already owned':offer.allowed?`Acquire · ${actionCostLabel(state,0,offer.cost)} (company reserve)`:`Locked · ${offer.cost.toLocaleString()} cr`}
          </button>
        </article>;
      })}
    </div>
  </div>;
}
