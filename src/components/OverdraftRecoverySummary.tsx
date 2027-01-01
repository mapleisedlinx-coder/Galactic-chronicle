import type {getCreditRecovery} from '../engine/creditSinks';
import {formatGalacticYear} from '../engine/enginePrimitives';

type Recovery=ReturnType<typeof getCreditRecovery>;
const cr=(v:number)=>v.toLocaleString(undefined,{maximumFractionDigits:2})+' cr';

/** Truthful account state; the protected amount is part of signed debt, never
 * a second loan or a redeemable account balance. */
export function OverdraftRecoverySummary({recovery,year,testId='credit-overdraft-status'}:{recovery:Recovery;year:number;testId?:string}){
 const plan=recovery.overdraftPlan;
 if(!recovery.overdraft&&!plan)return null;
 const covered=recovery.overdraftCoveredRemaining;
 return <section data-testid={testId} className="rounded border border-[#49617B] p-2 space-y-1 text-xs text-[#CBD5E1]" aria-label="Signed overdraft recovery">
  <b>Signed household overdraft: {cr(recovery.overdraft)}</b>
  {plan&&covered>0?<>
   <p>Protected portion now {cr(covered)} · Uncovered deficit {cr(Math.max(0,recovery.overdraft-covered))}. No separate loan was created.</p>
   <p>{year<plan.graceUntil?'Covered interest grace applies to the next annual close, through '+formatGalacticYear(plan.graceUntil)+'.':'Next annual close uses capped covered interest.'} After grace: the smallest of {plan.annualRatePct}% of the covered debt each year, {cr(plan.annualInterestCap)}, or {plan.disposableSharePct}% of positive recurring household surplus after costs, taxes and note interest. No covered interest without a positive recurring surplus. New or uncovered deficit retains ordinary terms.</p>
  </>:<>
   {recovery.overdraft>0&&<p>Recorded negative annual opening and closing balances: {recovery.overdraftSeasonedYears}/3 consecutive years. Seasoned portion {cr(recovery.eligibleOverdraft)}. Three actual adult annual settlements and an eligible hardship review are required; a newly negative balance alone is not a discharge.</p>}
   {plan&&<p>{plan.closedYear!==undefined?'Earlier protection closed in '+formatGalacticYear(plan.closedYear)+'.':'No covered debt at the current signed balance; the plan closes on a nonnegative annual opening or closing.'} Recorded noncash discharge {cr(plan.discharged)} in {formatGalacticYear(plan.year)}.</p>}
  </>}
 </section>;
}
