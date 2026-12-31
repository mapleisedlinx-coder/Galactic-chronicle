import { useState } from 'react';
import { getLocalChapterInvitation, getLocalChapterRecords, resolveLocalChapterInvitation } from '../engine/engine';
import { actionCostLabel } from '../engine/actionCostLabel';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { registeredResidenceId } from '../engine/settlements/model';
import { getJobById } from '../engine/catalogIndex';
import { employerWagePlanetId } from '../engine/planetIdentity';
import { landscape } from '../engine/reimagined';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

// One optional local invitation. Both destinations use the same engine ticket;
// browsing, history and imagery never create a visit, contact or reward.
export function LocalChapterCard({state,catalog,commit,scope,showArt=false}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn;scope:string;showArt?:boolean}) {
  const [feedback,setFeedback]=useState('');
  if(!state.alive||state.prison||state.sandboxRules?.challenge!=null)return null;
  const planet=catalog.planets.find(p=>p.id===state.currentPlanetId);
  if(!planet)return null;
  const offer=getLocalChapterInvitation(state,catalog);
  const records=getLocalChapterRecords(state);
  const name=(id:string)=>catalog.planets.find(p=>p.id===id)?.name??id;
  const home=registeredResidenceId(state);
  const currentJob=getJobById(catalog,state.currentJobId,state);
  const appointment=state.careerNetwork?.owner===state.id?state.careerNetwork.active:undefined;
  const workStation=currentJob&&appointment?employerWagePlanetId(state,catalog,currentJob):undefined;
  const arrivals=(state.expansionState?.travelHistory??[]).filter(v=>v.planetId&&catalog.planets.some(p=>p.id===v.planetId)&&v.year<=state.currentYear&&v.age<=state.age&&['ship','commercial','convoy','blockade'].includes(v.mode)&&v.fromPlanetId!==v.planetId).slice(-8).reverse();
  const status={accepted:'Participation recorded · awaiting closure',declined:'Declined',completed:'Completed',expired:'Closed without further participation'};
  return <section data-testid={scope+'-local-chapter'} className="rounded-xl border border-[#344359] bg-[#101B29] p-3 space-y-3 min-w-0" aria-label="Living places and local chapters">
    <header className="flex flex-wrap gap-2 items-center min-w-0">
      {showArt&&<img src={landscape(planet)} alt={'Illustration of '+planet.name} className="w-24 aspect-[3/2] rounded-lg object-cover shrink-0" loading="lazy"/>}
      <div className="min-w-0 flex-1"><h3 className="font-semibold text-[#F8FAFC] text-sm break-words">Small joys · {planet.name}</h3><p className="text-xs text-[#A9B9CB] break-words">{home===planet.id?'Registered residence':home?'Away from registered residence on '+name(home):'Current station · no registered address recorded'}{currentJob&&workStation?' · '+currentJob.title+' · work station '+name(workStation):''}</p></div>
    </header>
    {offer?<article data-testid={scope+'-local-invitation'} data-invitation-id={offer.id} data-planet={offer.planetId} className="rounded-lg bg-[#0C1723] border border-[#46576B] p-3 space-y-2">
      <h4 className="font-semibold text-sm break-words text-[#F8FAFC]">{offer.title}</h4><p className="text-xs text-[#CBD5E1] break-words">{offer.text}</p>
      {offer.contactName&&<p className="text-xs text-[#9FBCCF]">With {offer.contactName}</p>}
      <p className="text-xs text-[#A9B9CB]">Optional this year. Accept, choose another offered approach or decline. No automatic commitment.</p>
      <div className="grid gap-2">{offer.choices.map(choice=><button key={choice.id} type="button" data-testid={scope+'-local-choice-'+choice.id} data-cost={choice.cost} data-ap={choice.apCost} disabled={!!choice.lock}
        className="min-h-[44px] rounded-lg p-2 border border-[#466078] bg-[#182739] text-left disabled:opacity-50 break-words" onClick={()=>{const result=resolveLocalChapterInvitation(state,catalog,offer.id,choice.id);setFeedback(result.message);if(result.success)commit(result.state,result.message,'confirm');}}>
        <strong className="block text-xs text-[#F1F5F9]">{choice.label}</strong><span className="block text-xs text-[#CBD5E1]">{choice.lock??choice.detail}</span><small className="block text-[#A9B9CB]">{actionCostLabel(state,choice.apCost,choice.cost)}</small>
      </button>)}</div>
    </article>:<p className="text-xs text-[#A9B9CB]" data-testid={scope+'-local-quiet'}>No new local invitation here right now. A quiet year is fine.</p>}
    {feedback&&<p role="status" className="text-xs text-[#9FBCCF]">{feedback}</p>}
    <details data-testid={scope+'-local-history'} className="rounded-lg border border-white/10 p-2 space-y-2">
      <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-xs">Recorded local chapters · {records.length}</summary>
      {records.length===0&&<p className="text-xs text-[#A9B9CB]">No local chapter decisions recorded yet.</p>}
      {records.slice(0,12).map(r=><article key={r.id} data-testid={scope+'-local-record'} data-status={r.status} data-record-id={r.id} data-planet={r.planetId} className="border-t border-white/10 pt-2 text-xs space-y-1 break-words">
        <b>{r.title}</b><p className="text-[#A9B9CB]">{name(r.planetId)} · {formatGalacticYear(r.year)}{r.contactName?' · '+r.contactName:''}</p><p>{status[r.status]}{r.closureYear!=null?' · '+formatGalacticYear(r.closureYear):''}</p><p className="text-[#CBD5E1]">{r.outcome??r.text}</p>
      </article>)}
    </details>
    <details data-testid={scope+'-visit-history'} className="rounded-lg border border-white/10 p-2 space-y-2">
      <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-xs">Recorded arrivals · {arrivals.length?'recent '+arrivals.length:'none'}</summary>
      {arrivals.length===0&&<p className="text-xs text-[#A9B9CB]">No completed travel arrivals recorded yet.</p>}
      {arrivals.map((v,i)=><article key={v.year+'/'+v.planetId+'/'+i} data-testid={scope+'-arrival-record'} data-planet={v.planetId} className="text-xs border-t border-white/10 pt-1 break-words"><b>{name(v.planetId)}</b> · {formatGalacticYear(v.year)}{v.fromPlanetId?' · from '+name(v.fromPlanetId):''}</article>)}
      <p className="text-xs text-[#A9B9CB]">Travel arrivals are not permanent relocation or proof that a community project reopened.</p>
    </details>
  </section>;
}
