import {useEffect,useId,useRef,useState} from 'react';
import {Scale} from 'lucide-react';
import {useGameState} from '../context/GameStateContext';
import {getBankruptcyQuote,fileGalacticBankruptcy} from '../engine/creditRestructure';
import {formatGalacticYear} from '../engine/enginePrimitives';
import type {CharacterState,GameCatalog} from '../engine/types';

type Quote=ReturnType<typeof getBankruptcyQuote>;
const cr=(amount:number)=>amount.toLocaleString(undefined,{maximumFractionDigits:2})+' cr';

/** Same personal credit contract from both the existing Health and Assets surfaces. */
export function CreditRestructuringPanel({state,catalog,commit}:{state:CharacterState;catalog?:GameCatalog;commit:(s:CharacterState,message:string)=>void}){
 const {latestStateRef}=useGameState();
 const quote=getBankruptcyQuote(state,catalog);
 const [review,setReview]=useState<Quote|null>(null);
 const [feedback,setFeedback]=useState('');
 const sectionRef=useRef<HTMLElement>(null);
 const reviewButtonRef=useRef<HTMLButtonElement>(null);
 const reviewHeadingRef=useRef<HTMLParagraphElement>(null);
 const headingId=useId();
 const returnFocus=useRef(false);
 useEffect(()=>{
   if(review)reviewHeadingRef.current?.focus({preventScroll:true});
   else if(returnFocus.current){
     returnFocus.current=false;
     const button=reviewButtonRef.current;
     (button&&!button.disabled?button:sectionRef.current)?.focus({preventScroll:true});
   }
 },[review]);
 const dismissReview=()=>{returnFocus.current=true;setReview(null);};
 const route=state.timeline?.id??state.id;
 useEffect(()=>{setReview(null);setFeedback('');},[state.id,route,state.currentYear]);
 const stale=!!review&&JSON.stringify(review)!==JSON.stringify(quote);
 const confirm=()=>{
   if(!review)return;
   const current=latestStateRef.current;
   if(!current){dismissReview();setFeedback('The life changed. Review updated terms.');return;}
   const result=fileGalacticBankruptcy(current,review,catalog);
   dismissReview();setFeedback(result.message);
   if(result.ok)commit(result.state,result.message);
 };
 return <section ref={sectionRef} tabIndex={-1} className="rounded-lg border border-white/[0.12] bg-[#0B0F14] p-3 space-y-2 min-w-0" data-testid="credit-restructuring-panel" aria-label="Personal credit restructuring">
  <h3 className="text-xs font-bold text-[#ECEFF4] inline-flex items-center gap-1.5"><Scale className="w-4 h-4 text-[#F4D18C]" aria-hidden="true"/> Personal bankruptcy &amp; credit restructuring (18+)</h3>
  <p className="text-xs text-[#CBD5E1]">Restructuring can partly discharge eligible documented notes and a verified seasoned household overdraft. A newly negative balance by itself is not eligible. A discharge reduces debt; it is not a cash payout and never sells assets automatically.</p>
  <p data-testid="credit-restructuring-liability" className="text-xs text-[#94A3B8]">Total liability {cr(quote.totalLiability)} · Note principal {cr(quote.totalDebt)} · Signed overdraft {cr(quote.overdraft)} · Household balance {cr(state.credits)}</p>
  <p className="text-xs text-[#94A3B8]">Note principal meeting age/source requirements {cr(quote.eligiblePrincipal)} · Seasoned overdraft portion {cr(quote.eligibleOverdraft)}</p>
  {quote.allowed?<p className="text-xs text-[#CBD5E1]">Pay toward notes {cr(quote.cashContribution)} · Note discharge {cr(quote.forgiven)} · Remaining note principal {cr(quote.remainingPrincipal)} · Overdraft discharge (noncash) {cr(quote.overdraftDischarged)} · Remaining overdraft {cr(quote.remainingOverdraft)} · Closing household balance {cr(quote.closingCredits)}.</p>:<p className="text-xs text-[#F4D18C]">{quote.reason}</p>}
  {quote.allowed&&<p className="text-xs text-[#94A3B8]">Protected collection reserve up to {cr(quote.protectedReserve)} from available cash (not a payout) · Other liquid assets reviewed {cr(quote.liquidAssets)} · 0 AP · Up to −4 Charisma, +5 Morale and −15 stress (within stat bounds) · 5-year filing cooldown and Coronet commercial credit restriction. Same-year borrowing blocks filing.</p>}
  {!review&&<button ref={reviewButtonRef} type="button" data-testid="credit-restructuring-review" disabled={!quote.allowed} className="min-h-[44px] w-full rounded-md border border-[#DC4C4C]/45 bg-[#231215] text-xs font-bold px-3 text-[#FCA5A5] disabled:opacity-40" onClick={()=>{setFeedback('');setReview(quote);}}>Review restructuring</button>}
  {review&&<div data-testid="credit-restructuring-confirmation" role="group" aria-labelledby={headingId} className="rounded-lg border border-[#D9B978]/50 p-3 space-y-2">
   <p id={headingId} ref={reviewHeadingRef} tabIndex={-1} className="text-xs font-semibold text-white">Review your exact household restructuring terms</p>
   <div className="text-xs text-[#CBD5E1] space-y-1" data-testid="credit-restructure-reviewed-balances"><p>Documented liability {cr(review.totalLiability)} before filing · Household balance before {cr(review.closingCredits+review.cashContribution-review.overdraftDischarged)}</p><p>Cash paid to eligible notes {cr(review.cashContribution)} · Note principal discharged {cr(review.forgiven)} · Remaining note principal {cr(review.remainingPrincipal)}</p><p>Signed overdraft discharged, noncash {cr(review.overdraftDischarged)} · Remaining overdraft {cr(review.remainingOverdraft)} · Closing household balance {cr(review.closingCredits)}</p><p>No cash is issued by this filing. No collateral or separate institutional balance is transferred.</p></div>
   {review.plans.map(note=><div className="rounded border border-[#334155] p-2 text-[11px] text-[#CBD5E1] break-words" key={note.loanId}><b>{note.title}</b> · New rate {note.annualRatePct}% APR<p className="break-all">Note: {note.loanId}</p><p>Opening {cr(note.openingPrincipal)} · Paid {cr(note.paid)} · Discharged {cr(note.forgiven)} · Remains {cr(note.remaining)} · Collection grace through {formatGalacticYear(note.graceUntil)}</p></div>)}
   {review.overdraftPlan&&<div data-testid="credit-overdraft-plan-review" className="rounded border border-[#D9B978]/60 p-2 text-xs text-[#CBD5E1] space-y-2"><b>Verified signed overdraft recovery · {review.overdraftPlan.mode} difficulty</b><p>Seasoned amount {cr(review.overdraftPlan.seasoned)} · Noncash discharge {cr(review.overdraftPlan.discharged)} · Remaining debt {cr(review.overdraftPlan.remainingOverdraft)} · Protected portion {cr(review.overdraftPlan.protectedOverdraft)}. Uncovered portion {cr(Math.max(0,review.overdraftPlan.remainingOverdraft-review.overdraftPlan.protectedOverdraft))} retains ordinary terms.</p><p>Two annual closes of covered interest grace, through {formatGalacticYear(review.overdraftPlan.graceUntil)}. Afterward covered interest is limited to the smallest of {review.overdraftPlan.annualRatePct}% of the covered amount per year, {cr(review.overdraftPlan.annualInterestCap)} per year, or {review.overdraftPlan.disposableSharePct}% of positive recurring disposable income after household costs, taxes and note interest. Zero covered interest if there is no positive recurring surplus; this does not stop new uncovered debt.</p><details className="rounded border border-[#334155] p-2"><summary className="min-h-[44px] cursor-pointer">Three actual annual deficit records</summary>{review.overdraftPlan.proof.map(r=><p key={r.year}>{formatGalacticYear(r.year)} · Age {r.age} · Opening {cr(r.opening)} → closing {cr(r.closing)}</p>)}</details></div>}
   {stale&&<p role="status" className="text-xs text-[#FCA5A5]">Terms have changed. Cancel and review the new quote.</p>}
   <div className="flex flex-wrap gap-2"><button type="button" className="min-h-[44px] flex-1 rounded border border-[#334155] p-2 text-xs" data-testid="credit-restructuring-cancel" onClick={dismissReview}>Cancel</button><button type="button" className="min-h-[44px] flex-1 rounded border border-[#DC4C4C] p-2 text-xs font-bold text-[#FCA5A5] disabled:opacity-40" data-testid="credit-restructuring-confirm" disabled={stale||!quote.allowed} onClick={confirm}>File restructuring</button></div>
  </div>}
  {feedback&&<p role="status" data-testid="credit-restructuring-feedback" className="text-xs text-[#CBD5E1]">{feedback}</p>}
 </section>;
}
