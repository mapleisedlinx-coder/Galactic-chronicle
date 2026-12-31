import {useState} from 'react';
import type {CharacterState,GameCatalog} from '../engine/types';
import {quoteAllegianceChange,type AllegianceTicket} from '../engine/simulation/careerChanges';
import type {AllegianceReviewChoice} from '../engine/allegianceReview';
import {serviceExitText} from '../engine/serviceObligations';

/** Nothing is executed when opening a dossier. Bind the exact identity/terms
 * disclosed at review, then require an explicit choice or harmless cancel. */
export function AllegianceReviewCard({state,catalog,targetId,onChoice}:{state:CharacterState;catalog:GameCatalog;targetId:string;onChoice:(ticket:AllegianceTicket,choice:AllegianceReviewChoice)=>void}){
 const q=quoteAllegianceChange(state,targetId,catalog),[selected,setSelected]=useState<AllegianceTicket>();
 const stable=selected&&JSON.stringify(selected)===JSON.stringify(q.ticket);
 const oldFaction=catalog.factions.find(f=>f.id===state.factionId);
 const old=oldFaction?.name??state.factionId,target=catalog.factions.find(f=>f.id===targetId)?.name??targetId;
 const choose=(choice:AllegianceReviewChoice)=>{if(!selected||!stable)return;onChoice(selected,choice);setSelected(undefined);};
 return <section data-testid={'allegiance-review-'+targetId} className="w-full space-y-2 text-xs text-[#CBD5E1]">
  {!selected?<><button data-testid={'allegiance-open-'+targetId} type="button" disabled={!q.reviewEligible} onClick={()=>setSelected(q.ticket)} className="min-h-[46px] w-full rounded-lg border border-[#E0A43E]/60 bg-[#20190E] px-3 py-2 text-left text-[#F4D18C] font-bold disabled:opacity-45">Review {targetId==='independent_civilian'?'unaligned life':'affiliation with '+target}</button>{!q.reviewEligible&&<p>{q.reasons[0]??'No further affiliation review is available this year.'}</p>}</>:<div data-testid="allegiance-terms" className="rounded-lg border border-[#D79A58]/60 bg-[#101B28] p-3 space-y-2">
   <h4 className="font-bold text-sm text-white break-words">{old} → {target}</h4><p>Your affiliation is voluntary; keeping or reconsidering it does not change your standing, job or residence.</p>
   <dl className="space-y-1"><div><dt className="font-bold text-white">Current posting</dt><dd>{q.jobTitle??'No current appointment'} · {q.closesJob?'Changing closes this actual posting. Existing qualifications/history remain.':'Changing does not automatically award a new job or promotion.'}</dd></div>{q.officeExit&&<div><dt className="font-bold text-[#F4D18C]">Office</dt><dd>Changing ends the held office {q.officeTitle??''}; authority and its associated powers are not transferable.</dd></div>}<div><dt className="font-bold text-white">Standing</dt><dd>{q.oldFactionPenalty?`−${q.oldFactionPenalty} former affiliation standing. `:''}No automatic new-faction reputation.</dd></div>{q.serviceExit&&<div><dt className="font-bold text-[#F4D18C]">Assigned service release</dt><dd>{serviceExitText(q.serviceExit)}{oldFaction&&oldFaction.id!=='independent_civilian'&&oldFaction.defectionRules.desertionRisk>0?` ${Math.round(oldFaction.defectionRules.desertionRisk*100)}% risk of health loss from release stress; no voyage is implied.`:''}</dd></div>}</dl>
   {!q.eligible&&<ul className="text-[#F5A3A3] list-disc pl-4">{q.reasons.map((reason,i)=><li key={i}>{reason}</li>)}</ul>}
   {!stable&&<p role="status" className="text-[#F4D18C]">The terms changed. Review the current quotation before making a choice.</p>}
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{([{id:'remain',label:'Remain affiliated'},{id:'reconsider',label:'Reconsider later'},{id:'change',label:'Confirm affiliation change'},...(q.canReconcile?[{id:'reconcile' as const,label:'Return to former affiliation'}]:[])] as const).map(o=><button key={o.id} data-testid={'allegiance-choice-'+o.id} type="button" disabled={!stable||!q.reviewEligible||((o.id==='change'||o.id==='reconcile')&&!q.eligible)} onClick={()=>choose(o.id)} className="min-h-[46px] rounded-lg border border-white/20 bg-[#0E1925] text-left px-3 py-2 font-semibold text-[#F4D18C] disabled:opacity-45">{o.label}</button>)}<button type="button" data-testid="allegiance-cancel" onClick={()=>setSelected(undefined)} className="min-h-[46px] rounded-lg border border-white/15 p-2 font-semibold text-[#CBD5E1]">Cancel · no decision</button>{!stable&&<button type="button" data-testid="allegiance-refresh" onClick={()=>setSelected(q.ticket)} className="min-h-[46px] rounded-lg border border-white/20 p-2">Refresh terms</button>}</div>
  </div>}
 </section>;
}
