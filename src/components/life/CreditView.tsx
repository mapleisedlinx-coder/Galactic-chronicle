import { Coins } from 'lucide-react';
import {lazy,Suspense,useContext,useEffect,useMemo,useState} from 'react';
import {useGameState} from '../../context/GameStateContext';
import {quoteTakeLoan,quoteRepayLoan,getCreditRecovery,type LoanActionQuote} from '../../engine/creditSinks';
import {
  ADULT_AGE,
  ensureDebtState,
  executeCreditSinkAction,
  getCreditSinkActionsForCharacter,
  getLoanOffersForCharacter,
  repayLoan,
  takeLoan,
} from '../../engine/engine';
import {DirectoryContext} from '../wayfinding';
import {quoteHousingTierChange} from '../../engine/simulation/housingQuote';
import {RecoveryOverview} from '../RecoveryOverview';
import {buildPreYearLedger} from '../../engine/preYearLedger';
import {OverdraftRecoverySummary} from '../OverdraftRecoverySummary';
import {CreditRestructuringPanel} from '../CreditRestructuringPanel';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

const PreYearLedgerModal=lazy(()=>import('../PreYearLedgerModal').then(m=>({default:m.PreYearLedgerModal})));

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onCommitExpansionState'
  | 'isSectionVisible'
  | 'runExpansion'
>;

export function CreditView({ panel }: { panel: Props }) {
  const { state, catalog, onCommitExpansionState, isSectionVisible, runExpansion } = panel;
  const {latestStateRef}=useGameState();
  const directory=useContext(DirectoryContext);
  const links=useMemo(()=>new Map(directory.filter(d=>!d.locked).map(d=>[d.id,d.action])),[directory]);
  const ledger=useMemo(()=>buildPreYearLedger(state,catalog),[state,catalog]);
  const [review,setReview]=useState<{quote:LoanActionQuote;title:string;apr:number;syndicate:boolean}|null>(null);
  const [feedback,setFeedback]=useState('');
  const [ledgerOpen,setLedgerOpen]=useState(false);
  const route=state.timeline?.id??state.id;
  useEffect(()=>{setReview(null);setFeedback('');setLedgerOpen(false);},[state.id,route,state.currentYear]);
  const cr=(n:number)=>n.toLocaleString()+' cr';
  const request=(quote:LoanActionQuote,title:string,apr:number,syndicate:boolean)=>{setFeedback('');setReview({quote,title,apr,syndicate});};
  function confirm(){
    if(!review)return;
    const q=review.quote,latest=latestStateRef.current;
    if(!latest){setReview(null);setFeedback('The life changed. Review the credit note again.');return;}
    const next=q.kind==='borrow'?takeLoan(latest,q.offerId!,q,catalog):repayLoan(latest,q.loanId!,q.mode!,q);
    setReview(null);setFeedback(next.message);
    if(next.success)runExpansion(next,review.syndicate?'crime':'credits');
  }
  // The exact owner, route, year, note, credit balance and ledger serial are
  // validated by the same quote at settlement. A stale review cannot spend.
  const reviewCard=(q:LoanActionQuote)=>{
    if(!review||review.quote.kind!==q.kind||review.quote.offerId!==q.offerId||review.quote.loanId!==q.loanId||review.quote.mode!==q.mode)return null;
    const old=review.quote,stale=JSON.stringify(old)!==JSON.stringify(q);
    return <div className="rounded-lg border border-[#D9B978]/50 bg-[#141B24] p-3 space-y-2" data-testid="credit-note-review" role="group" aria-label="Review credit note">
      <strong className="text-xs text-white">{review.title} · {review.apr}% APR</strong>
      <p className="text-xs text-[#CBD5E1] break-words"> {old.kind==='borrow'?'Borrow':'Repay'} {cr(old.amount)} · 0 AP. Household cash {cr(old.openingCredits)} → {cr(old.closingCredits)}. Documented principal {cr(old.openingPrincipal)} → {cr(old.closingPrincipal)}.</p>
      {old.loanId&&<p className="text-[10px] text-[#94A3B8] break-all">Note reference: {old.loanId}</p>}
      {review.syndicate&&<p className="text-xs text-[#FCA5A5]">Syndicate note: this is not ordinary bank credit and collection has distinct risks.</p>}
      {stale&&<p role="status" className="text-xs text-[#FCA5A5]">The quote changed. Cancel and review the current terms before confirming.</p>}
      <div className="flex flex-wrap gap-2"><button className="min-h-[44px] flex-1 rounded border border-[#334155] p-2 text-xs" type="button" data-testid="credit-note-cancel" onClick={()=>setReview(null)}>Cancel</button><button className="min-h-[44px] flex-1 rounded border border-[#D9B978] p-2 text-xs font-bold text-[#F4D18C] disabled:opacity-40" type="button" data-testid="credit-note-confirm" disabled={stale||!q.eligible} onClick={confirm}>Confirm {old.kind==='borrow'?'borrowing':'payment'}</button></div>
    </div>;
  };

  return (
    <>
      {isSectionVisible('exchange') && state.age >= ADULT_AGE && onCommitExpansionState && (() => {
        const debtState = ensureDebtState(state);
        const recovery=getCreditRecovery(state);
        const activeLoans = recovery.loans;
        const hardship=recovery.overdraft>0||recovery.delinquent>0;
        const housing=hardship?quoteHousingTierChange(state,'spacer_berth',catalog):undefined;
        const home=directory.find(d=>d.id==='jump-residence'&&!d.locked),jobs=directory.find(d=>d.id==='jump-jobs'&&!d.locked);
        const loanOffers = getLoanOffersForCharacter(state,catalog);
        const adultSinks = getCreditSinkActionsForCharacter(state);
        return (
          <CollapsibleSection
            id="life-credit-sinks"
            sectionKey="self_igbc_credit_sinks"
            defaultOpen={activeLoans.length > 0||hardship||ledger.projectedClosing<0}
            testId="adult-credit-sinks-panel"
            title="Credit, debt & spending"
            subtitle="Borrow capital from Banking Clan or Hutt syndicates, service existing notes, or risk liquid credits on volatile ventures."
            meta={`Loans: ${activeLoans.length}/3`}
            metaAccentClass="text-[#D98A2B]"
            icon={<Coins className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-[#2A394D]"
            bgClass="bg-[#0B111A]"
          >
            <div className="p-4 sm:p-5 space-y-4">
              {review&&review.quote.kind==='repay'&&!activeLoans.some(l=>l.loanId===review.quote.loanId)&&<div role="status" className="rounded border border-[#DC4C4C] p-2 text-xs">The reviewed note is no longer active. No payment was made.<button className="min-h-[44px] ml-2 underline" type="button" onClick={()=>setReview(null)}>Dismiss stale quote</button></div>}
              {feedback&&<p role="status"  data-testid="credit-note-feedback" className="text-xs text-[#CBD5E1]">{feedback}</p>}
              <div className="rounded-lg border border-[#334155] p-3 text-xs text-[#CBD5E1]" data-testid="credit-current-balance"><b>Household balance: {cr(state.credits)}</b><p>Actual note principal: {cr(recovery.principal)} · Overdraft: {cr(recovery.overdraft)}. Borrowing increases principal; a signed deficit is not a separate loan. Annual interest debits signed cash, not note principal.</p>{state.credits<0&&<p className="mt-1 text-[#F4D18C]">Review earnings, affordable housing and zero-cost options first. Do not take on a new note simply to erase a displayed deficit.</p>}</div>
              <RecoveryOverview state={state} catalog={catalog} ledger={ledger} links={links} scope="credit"/>
              <OverdraftRecoverySummary recovery={recovery} year={state.currentYear}/>
              {hardship&&<div className="rounded-lg border border-[#49617B] p-2 space-y-2 text-xs text-[#CBD5E1]" data-testid="credit-viable-recovery"><b>Recovery options without taking another note</b>{home&&housing?.eligible&&housing.deposit===0&&housing.projectedAnnualHousing<housing.currentAnnualHousing&&<button type="button" data-testid="credit-review-free-home" onClick={home.action} className="min-h-[44px] w-full text-left rounded border border-[#49617B] p-2">Review no-deposit berth · estimated annual housing saving {cr(housing.currentAnnualHousing-housing.projectedAnnualHousing)}{housing.retainsProperty?' · existing deeds retained':''}</button>}{jobs&&!state.currentJobId&&<button type="button" data-testid="credit-review-work" onClick={jobs.action} className="min-h-[44px] w-full text-left rounded border border-[#49617B] p-2">Browse actual job requirements · no application made</button>}<p>Keep basic needs covered. Reviewing options costs nothing; an actual application or housing change uses its own eligibility and terms.</p></div>}
              <button type="button" className="min-h-[44px] w-full text-xs rounded border border-[#49617B] p-2 text-[#CBD5E1]" data-testid="credit-open-ledger" onClick={()=>setLedgerOpen(true)}>Review next year’s budget and emergency borrowing</button>
              {ledgerOpen&&<Suspense fallback={<p role="status">Loading forecast…</p>}><PreYearLedgerModal state={state} catalog={catalog} commit={onCommitExpansionState} onClose={()=>setLedgerOpen(false)}/></Suspense>}
              {recovery.delinquent>0&&<p data-testid="credit-collection-notice" className="rounded border border-[#B47B2B] p-2 text-xs text-[#F4D18C]">{recovery.delinquent} note(s) due for collection. Collection preserves up to {cr(recovery.protectedReserve)} from available cash under the current difficulty policy; it is not a payout. Review individual note terms and repayment/restructuring.</p>}
              {recovery.quarantined>0&&<p data-testid="credit-quarantine-notice" className="rounded border border-[#DC4C4C] p-2 text-xs text-[#FCA5A5]">{recovery.quarantined} disputed record(s) are preserved separately. They are not treated as confirmed principal or automatically discharged. Restore a valid backup to resolve them.</p>}
              {[['Last credit action',recovery.lastAction],['Last annual credit settlement',recovery.lastAnnual]] .map(([label,r])=>typeof r==='object'&&r&&<details key={String(label)} className="rounded border border-[#334155] p-2 text-xs text-[#CBD5E1]" data-testid={r.kind==='annual'?'credit-last-annual':'credit-last-action'}><summary className="min-h-[44px] cursor-pointer font-semibold">{String(label)} · {r.kind}</summary><p>Opening balance {cr(r.openingCredits)} · Cash in {cr(r.cashIn)} · Cash out {cr(r.cashOut)}{r.overdraftDischarged!==undefined&&r.overdraftDischarged>0&&<> · Noncash overdraft discharge {cr(r.overdraftDischarged)}</>} · Closing {cr(r.closingCredits)}</p><p>Opening principal {cr(r.openingPrincipal)} · Issued {cr(r.issued)} · Paid {cr(r.paid)} · Discharged {cr(r.forgiven)} · Remaining {cr(r.closingPrincipal)}</p>{r.interestDebited!==undefined&&<p>Interest debited {cr(r.interestDebited)} in the annual household settlement; already reflected in this collection receipt’s opening balance, separate from its cash outflow.</p>}<p className="break-all">Note(s): {r.loanIds.join(', ')||'None'}</p></details>)}
              {debtState.totalCreditsLostToSinks > 0 && (
                <div className="font-mono-tabular text-[11px] text-[#F07171]">
                  Lifetime Tax &amp; Sinks: -{debtState.totalCreditsLostToSinks.toLocaleString()} cr
                </div>
              )}

              {activeLoans.length > 0 && (
                  <div className="space-y-2" data-testid="active-loans-list">
                    <div className="text-xs font-semibold text-[#FCA5A5]">Active Credit Notes</div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {activeLoans.map((loan) => {
                        const quarter=quoteRepayLoan(state,loan.loanId,'quarter');
                        const full=quoteRepayLoan(state,loan.loanId,'full');
                        return (
                          <div
                            key={loan.loanId}
                            data-testid={`active-loan-${loan.offerId}`} data-note-id={loan.loanId} data-credit-source={loan.source??'ordinary-note'}
                            className={`rounded-xl border p-3 space-y-2 ${
                              loan.isSyndicate
                                ? 'border-[#6E2D35] bg-[#1A1014]'
                                : 'border-[#33445B] bg-[#0F1622]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{loan.title}</div>
                                <div className="text-[11px] text-[#94A3B8]">
                                  {loan.lenderName} · {Math.round(loan.annualInterestRate * 100)}% APR
                                </div>
                              </div>
                              <div className="text-right font-mono-tabular shrink-0">
                                <div className="text-xs font-bold text-[#F07171]">
                                  {loan.principalRemaining.toLocaleString()} cr left
                                </div>
                                <div className="text-[10px] text-[#E0A43E]">
                                  {loan.restructure ? (state.currentYear<=loan.restructure.graceUntil?'Restructured · grace period':'Restructured · collection eligible') : loan.yearsElapsed>=3?'Collection eligible':loan.yearsElapsed+'/3 yrs before collection'}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                data-testid={`repay-quarter-${loan.offerId}`}
                                disabled={!quarter.eligible}
                                onClick={() => request(quarter,loan.title,Math.round(loan.annualInterestRate*100),loan.isSyndicate)}
                                className="min-h-[44px] rounded-lg border border-[#38BDF8]/40 bg-[#0F2233] px-2 text-[11px] font-semibold text-[#93D5FF] disabled:opacity-35"
                              >
                                Pay {quarter.amount.toLocaleString()} cr
                              </button>
                              <button
                                type="button"
                                data-testid={`repay-full-${loan.offerId}`}
                                disabled={!full.eligible}
                                onClick={() => request(full,loan.title,Math.round(loan.annualInterestRate*100),loan.isSyndicate)}
                                className="min-h-[44px] rounded-lg border border-[#4EBA87]/50 bg-[#122B22] px-2 text-[11px] font-semibold text-[#7BE3B5] disabled:opacity-35"
                              >
                                Clear Full ({loan.principalRemaining.toLocaleString()} cr)
                              </button>
                            </div>
                            {!quarter.eligible&&<p className="text-[11px] text-[#94A3B8]">{quarter.reason}</p>}
                            {reviewCard(quarter)}{reviewCard(full)}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <CreditRestructuringPanel state={state} catalog={catalog} commit={(next,message)=>runExpansion({state:next,success:true,message},'credits')}/>
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#CBD5E1]">Borrow Galactic Capital</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {loanOffers.map(({ offer, alreadyActive }) => {const quote=quoteTakeLoan(state,offer.id,catalog),eligible=quote.eligible;return (
                      <div
                        key={offer.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white">{offer.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                              {Math.round(offer.annualInterestRate * 100)}% APR
                            </span>
                          </div>
                          <div className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                            +{offer.principal.toLocaleString()} cr principal
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{offer.description}</p>
                        </div>
                        <button
                          type="button"
                          data-testid={`take-loan-${offer.id}`}
                          disabled={!eligible}
                          onClick={() => request(quote,offer.title,Math.round(offer.annualInterestRate*100),offer.isSyndicate)}
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-bold transition-colors ${
                            eligible
                              ? offer.isSyndicate
                                ? 'bg-[#3A1920] border border-[#8A3642] text-[#FCA5A5] hover:bg-[#4D2029]'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                              : 'bg-[#151D27] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          {alreadyActive
                            ? 'Note Active'
                            : eligible
                              ? `Borrow ${offer.principal.toLocaleString()} cr`
                              : quote.reason ?? 'Unavailable'}
                        </button>
                        {reviewCard(quote)}
                      </div>
                    );})}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#CBD5E1]">High-Stakes Speculation &amp; Splurges</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {adultSinks.map(({ action, eligible, reasons, usedThisYear,maximumCost,protectedReserve }) => (
                      <div
                        key={action.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white">{action.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#F07171] shrink-0">
                              -{action.cost.toLocaleString()} cr
                            </span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{action.description}</p>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {action.riskChance > 0
                              ? `${action.riskChance}% Risk of extra -${action.extraLossMin.toLocaleString()}–${action.extraLossMax.toLocaleString()} cr`
                              : `+${action.moraleDelta ?? 0} Morale · +${action.factionRepDelta ?? 0} Rep`}
                          </div>
                          {maximumCost>action.cost&&<p className="text-[11px] text-[#F4D18C]">Maximum total cost {cr(maximumCost)}.</p>}
                          {protectedReserve>0&&<p className="text-[11px] text-[#CBD5E1]">Protected household reserve {cr(protectedReserve)}.</p>}
                        </div>
                        <button
                          type="button"
                          data-testid={`credit-sink-btn-${action.id}`}
                          disabled={!eligible}
                          onClick={() => {const latest=latestStateRef.current;if(latest)runExpansion(executeCreditSinkAction(latest, action.id), 'credits');}}
                          className="min-h-[44px] w-full rounded-lg border border-[#3B4B61] bg-[#121A24] px-3 text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-40"
                        >
                          {usedThisYear
                            ? 'Done This Year'
                            : eligible
                              ? `Spend ${action.cost.toLocaleString()} cr`
                              : reasons[0] ?? 'Unavailable'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
            </div>
          </CollapsibleSection>
        );
      })()}
    </>
  );
}
