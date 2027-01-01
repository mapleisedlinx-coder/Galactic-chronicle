import {useEffect,useState} from 'react';
import {Scale} from 'lucide-react';
import {useGameState} from '../context/GameStateContext';
import {getBankruptcyQuote,fileGalacticBankruptcy} from '../engine/creditRestructure';
import type {CharacterState,GameCatalog} from '../engine/types';

type Quote=ReturnType<typeof getBankruptcyQuote>;
const cr=(amount:number)=>amount.toLocaleString()+' cr';

/** Same personal credit contract from both the existing Health and Assets surfaces. */
export function CreditRestructuringPanel({state,catalog,commit}:{state:CharacterState;catalog?:GameCatalog;commit:(s:CharacterState,message:string)=>void}){
 const {latestStateRef}=useGameState();
 const quote=getBankruptcyQuote(state,catalog);
 const [review,setReview]=useState<Quote|null>(null);
 const [feedback,setFeedback]=useState('');
 const route=state.timeline?.id??state.id;
 useEffect(()=>{setReview(null);setFeedback('');},[state.id,route,state.currentYear]);
 const stale=!!review&&JSON.stringify(review)!==JSON.stringify(quote);
 const confirm=()=>{
   if(!review)return;
   const current=latestStateRef.current;
   if(!current){setReview(null);setFeedback('The life changed. Review updated terms.');return;}
   const result=fileGalacticBankruptcy(current,review,catalog);
   setReview(null);setFeedback(result.message);
   if(result.ok)commit(result.state,result.message);
 };
 return <section className="rounded-lg border border-white/[0.12] bg-[#0B0F14] p-3 space-y-2 min-w-0" data-testid="credit-restructuring-panel" aria-label="Personal credit restructuring">
  <h3 className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5"><Scale className="w-4 h-4 text-[#F4D18C]" aria-hidden="true"/> Personal credit restructuring (18+)</h3>
  <p className="text-xs text-[#CBD5E1]">Restructuring addresses eligible documented notes, not a negative cash balance, and does not sell your assets automatically.</p>
  <p className="text-xs text-[#94A3B8]">Total principal {cr(quote.totalDebt)} · Eligible {cr(quote.eligiblePrincipal)} · Existing household cash {cr(state.credits)}</p>
  {quote.allowed?<p className="text-xs text-[#CBD5E1]">Pay {cr(quote.cashContribution)} · Discharge {cr(quote.forgiven)} · Remaining principal {cr(quote.remainingPrincipal)} · Closing cash {cr(quote.closingCredits)}.</p>:<p className="text-xs text-[#F4D18C]">{quote.reason}</p>}
  {quote.allowed&&<p className="text-xs text-[#94A3B8]">Protected reserve {cr(quote.protectedReserve)} · Other liquid assets reported {cr(quote.liquidAssets)} · 0 AP · −4 Charisma · +5 Morale · 5-year filing cooldown.</p>}
  {!review&&<button type="button" data-testid="credit-restructuring-review" disabled={!quote.allowed} className="min-h-[44px] w-full rounded-md border border-[#DC4C4C]/45 bg-[#231215] text-xs font-bold px-3 text-[#FCA5A5] disabled:opacity-40" onClick={()=>{setFeedback('');setReview(quote);}}>Review restructuring</button>}
  {review&&<div data-testid="credit-restructuring-confirmation" className="rounded-lg border border-[#D9B978]/50 p-3 space-y-2">
   <p className="text-xs font-semibold text-white">Review your exact note-by-note plan</p>
   <p className="text-xs text-[#CBD5E1]">Cash payment {cr(review.cashContribution)} · Formal discharge {cr(review.forgiven)} · Principal retained {cr(review.remainingPrincipal)} · Household cash after {cr(review.closingCredits)}</p>
   {review.plans.map(note=><div className="rounded border border-[#334155] p-2 text-[11px] text-[#CBD5E1] break-words" key={note.loanId}><b>{note.title}</b> · New rate {note.annualRatePct}% APR<p className="break-all">Note: {note.loanId}</p><p>Opening {cr(note.openingPrincipal)} · Paid {cr(note.paid)} · Discharged {cr(note.forgiven)} · Remains {cr(note.remaining)} · Two years of collection grace</p></div>)}
   {stale&&<p role="status" className="text-xs text-[#FCA5A5]">Terms have changed. Cancel and review the new quote.</p>}
   <div className="flex flex-wrap gap-2"><button type="button" className="min-h-[44px] flex-1 rounded border border-[#334155] p-2 text-xs" data-testid="credit-restructuring-cancel" onClick={()=>setReview(null)}>Cancel</button><button type="button" className="min-h-[44px] flex-1 rounded border border-[#DC4C4C] p-2 text-xs font-bold text-[#FCA5A5] disabled:opacity-40" data-testid="credit-restructuring-confirm" disabled={stale||!quote.allowed} onClick={confirm}>File restructuring</button></div>
  </div>}
  {feedback&&<p role="status" data-testid="credit-restructuring-feedback" className="text-xs text-[#CBD5E1]">{feedback}</p>}
 </section>;
}
