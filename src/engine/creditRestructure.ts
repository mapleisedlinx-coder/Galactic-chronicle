import {clampInteger as clamp} from './limits';
import {creditDebt,creditMoney,creditTotal,creditRoute,creditRecoveryPolicy,recordCreditTransaction,MAX_CREDIT_CASH,overdraftReview,createOverdraftPlan,recordOverdraftFiling} from './creditBook';
import {getLifeDifficulty} from './difficulty';
import {lifeDecisionBusy} from './lifeAvailability';
import {usablePropertyRecords,deedSaleProceeds,propertyResidencePlanet} from './propertyIntegrity';
import {quoteBusinessTransfer} from './businessEmpire';
import {getMarketPrice} from './simulation/markets';
import type {CharacterState,GameCatalog,ActiveLoanRecord,OverdraftPlan} from './types';
import {MIN_EPITHET_AGE,appendChronicle,ensureDeepLifeState} from './personal/profile';
import {syncDeepLifeMilestones} from './personal/achievements';

/** Credit review is above the corporate and personal-leaf engines. Keep it
 * out of the internal deep-life aggregator to avoid an engine import cycle. */
export interface CreditRestructurePlan {
 loanId:string;title:string;openingPrincipal:number;paid:number;forgiven:number;remaining:number;annualRate:number;annualRatePct:number;graceUntil:number;
}
export interface BankruptcyQuote {
 allowed:boolean;reason:string|null;owner:string;route:string;year:number;serial:number;signature:string;totalDebt:number;
 eligiblePrincipal:number;remainingPrincipal:number;cashContribution:number;forgiven:number;closingCredits:number;protectedReserve:number;liquidAssets:number;plans:CreditRestructurePlan[];totalLiability:number;overdraft:number;eligibleOverdraft:number;overdraftDischarged:number;remainingOverdraft:number;overdraftPlan?:OverdraftPlan;
}
/** Actual liquid assets count only for ability-to-pay review; this does not
 * sell, seize, pledge, or access public/company operating funds. */
function liquidationReview(s:CharacterState,catalog?:GameCatalog){
 const deeds=usablePropertyRecords(s).filter(p=>p.ownership==='owned'&&!(p.id===s.realEstate?.primaryPropertyId&&p.planetId===propertyResidencePlanet(s)&&p.mode==='residence'));
 const property=deeds.reduce((sum,p)=>sum+deedSaleProceeds(p),0);
 const holdings=Object.entries(s.portfolio??{}).filter(([,h])=>h.shares>0);
 if(!catalog&&(holdings.length||s.businessEmpire))return {available:false,total:creditMoney(property),identity:[deeds,holdings]};
 let shares=0,returnedCapital=0;
 for(const [id,h] of holdings){
   const sec=catalog?.life.galacticMarket?.find(x=>x.id===id);if(!sec||!Number.isSafeInteger(h.shares)||h.shares<=0)return {available:false,total:creditMoney(property),identity:[deeds,holdings]};
   const p=getMarketPrice(s,sec);if(!Number.isFinite(p)||p<=0||p*h.shares>MAX_CREDIT_CASH)return {available:false,total:creditMoney(property),identity:[deeds,holdings]};
   shares+=p*h.shares;
 }
 if(catalog&&s.businessEmpire){const q=quoteBusinessTransfer(s,catalog,'return-capital',1);if(q.eligible||q.reason==='Requires one annual action.')returnedCapital=q.maxAmount;}
 return {available:true,total:creditMoney(property+shares+returnedCapital),identity:[deeds.map(p=>[p.id,p.mode,p.condition,p.purchaseValue]),holdings.map(([id,h])=>[id,h.shares,s.marketPrices?.[id]]),returnedCapital]};
}
export function getBankruptcyQuote(state:CharacterState,catalog?:GameCatalog):BankruptcyQuote {
 const dl=ensureDeepLifeState(state),d=creditDebt(state),mode=getLifeDifficulty(state),policy=creditRecoveryPolicy(mode);
 const totalDebt=creditTotal(d.activeLoans),liquid=liquidationReview(state,catalog),overdraft=Math.max(0,-state.credits),totalLiability=creditMoney(totalDebt+overdraft);
 const reviewed=overdraftReview(state,d),eligibleOverdraft=reviewed.eligible;
 let overdraftPlan=createOverdraftPlan(state,d,mode);
 const eligible=d.activeLoans.filter(l=>!l.isSyndicate&&!l.restructure&&l.yearsElapsed>=3&&state.currentYear-l.takenYear>=3).sort((a,b)=>a.takenYear-b.takenYear||a.loanId.localeCompare(b.loanId));
 const eligiblePrincipal=creditTotal(eligible);
 const last=d.creditBook?.lastRestructureYear??dl.lastBankruptcyYear;
 let cashContribution=creditMoney(Math.min(eligiblePrincipal,Math.max(0,state.credits-policy.reserve)));
 let reason=!Number.isFinite(state.credits)||Math.abs(state.credits)>MAX_CREDIT_CASH?'Invalid household balance.':(lifeDecisionBusy(state)||state.pendingProceduralEvent)?'Resolve the current mandatory decision before restructuring.'
  :!state.alive?'A deceased household cannot file a new restructuring.':state.age<MIN_EPITHET_AGE?'Galactic Bankruptcy restructuring requires Age 18+.'
  :d.quarantinedLoans?.length?'Unverified credit records require review, not discharge.'
  :totalLiability<=0?'No recorded loan principal or signed overdraft to restructure.'
  :d.creditBook?.lastBorrowYear===state.currentYear||d.activeLoans.some(l=>l.takenYear===state.currentYear)?'Newly borrowed funds cannot be restructured in the same year.'
  :last!==null&&last!==undefined&&state.currentYear-last<5?'Must wait five years between restructuring filings.'
  :eligiblePrincipal<=0&&!overdraftPlan?(overdraft>0?'A cash shortfall needs three consecutive adult annual receipts with negative opening and closing before review.':'No seasoned, eligible regulated debt. Unpaid new notes, cartel obligations and existing recovery plans remain due.')
  :!liquid.available?'Review actual liquid assets using the current catalog before requesting relief.'
  :state.credits+liquid.total>=totalDebt?'You have sufficient liquid funds or saleable assets. Review ordinary repayment; no asset is seized.'
  :eligiblePrincipal>0&&cashContribution>=eligiblePrincipal&&!overdraftPlan?'Existing cash can repay the eligible notes; restructuring is unnecessary.'
  :null;
 if(reason){cashContribution=0;overdraftPlan=undefined;}
 let budget=cashContribution;
 let plans:CreditRestructurePlan[]=reason?[]:eligible.map(l=>{
   const paid=creditMoney(Math.min(l.principalRemaining,budget));budget=creditMoney(budget-paid);
   const forgiven=creditMoney((l.principalRemaining-paid)*policy.forgive),remaining=creditMoney(l.principalRemaining-paid-forgiven),annualRate=Math.min(l.annualInterestRate,policy.apr);
   return {loanId:l.loanId,title:l.title,openingPrincipal:l.principalRemaining,paid,forgiven,remaining,annualRate,annualRatePct:Math.round(annualRate*100),graceUntil:state.currentYear+2};
 });
 let forgiven=creditMoney(plans.reduce((n,p)=>n+p.forgiven,0));
 if(!reason&&forgiven<=0&&!overdraftPlan){reason='No meaningful discharge remains; review ordinary repayment.';cashContribution=0;plans=[];forgiven=0;}
 return {allowed:reason===null,reason,owner:state.id,route:creditRoute(state),year:state.currentYear,serial:d.creditBook!.revision,
 signature:JSON.stringify([state.credits,mode,d.activeLoans,d.overdraft,liquid.identity,d.creditBook?.lastBorrowYear,last,lifeDecisionBusy(state),!!state.pendingProceduralEvent]),
 totalDebt,eligiblePrincipal,remainingPrincipal:creditMoney(totalDebt-cashContribution-forgiven),cashContribution,forgiven,closingCredits:creditMoney(state.credits-cashContribution+(overdraftPlan?.discharged??0)),protectedReserve:policy.reserve,liquidAssets:liquid.total,plans,totalLiability,overdraft,eligibleOverdraft,overdraftDischarged:overdraftPlan?.discharged??0,remainingOverdraft:creditMoney(overdraft-(overdraftPlan?.discharged??0)),...(overdraftPlan?{overdraftPlan}:{})};
}
export function fileGalacticBankruptcy(state:CharacterState,expected?:BankruptcyQuote,catalog?:GameCatalog):{state:CharacterState;ok:boolean;message:string}{
 const q=getBankruptcyQuote(state,catalog);
 if(!q.allowed||expected&&JSON.stringify(expected)!==JSON.stringify(q))return {state,ok:false,message:q.reason??'Restructuring terms changed. Review the current quote.'};
 const d=creditDebt(state),dl=ensureDeepLifeState(state),mode=getLifeDifficulty(state);
 const after:ActiveLoanRecord[]=d.activeLoans.flatMap(l=>{
   const p=q.plans.find(x=>x.loanId===l.loanId);if(!p)return [l];if(p.remaining<=0)return [];
   return [{...l,principalRemaining:p.remaining,totalPaid:creditMoney(l.totalPaid+p.paid),forgivenPrincipal:p.forgiven,annualInterestRate:p.annualRate,
      restructure:{year:state.currentYear,mode,before:p.openingPrincipal,paid:p.paid,forgiven:p.forgiven,remaining:p.remaining,annualRate:p.annualRate,graceUntil:p.graceUntil}}];
 });
 const noteMessage=q.plans.length?`Notes restructuring finalized: paid ${q.cashContribution.toLocaleString()} cr, formally discharged ${q.forgiven.toLocaleString()} cr; ${q.remainingPrincipal.toLocaleString()} cr principal remains, cash ${q.closingCredits.toLocaleString()} cr. Existing eligible notes receive two years' collection grace and capped APR; other notes remain unchanged.`:'';
 const overdraftMessage=q.overdraftPlan?` Verified overdraft hardship: ${q.overdraftDischarged.toLocaleString()} cr of seasoned signed liability discharged, ${q.remainingOverdraft.toLocaleString()} cr remains owed. No cash payout. Covered balance has two years of interest grace then capped interest of at most 25% of actual recurring disposable earnings, with a five-year commercial credit restriction. New uncovered debt retains ordinary terms.`:'';
 const message=(noteMessage+overdraftMessage).trim();
 const posted=recordCreditTransaction(state,d,after,{kind:'restructure',year:state.currentYear,cashIn:0,cashOut:q.cashContribution,issued:0,paid:q.cashContribution,forgiven:q.forgiven,loanIds:q.plans.map(p=>p.loanId),...(q.overdraftDischarged?{overdraftDischarged:q.overdraftDischarged}:{})});
 let updated:CharacterState={...state,credits:q.closingCredits,stats:{...state.stats,charisma:clamp(state.stats.charisma-4,0,100),morale:clamp(state.stats.morale+5,0,100)},
 debtState:q.overdraftPlan?recordOverdraftFiling(state,posted,q.overdraftPlan):posted,
 deepLife:{...dl,bankruptciesFiled:dl.bankruptciesFiled+1,lastBankruptcyYear:state.currentYear,stress:clamp(dl.stress-15,0,100)},chronicle:appendChronicle(state,'finance',message)};
 updated=syncDeepLifeMilestones(updated);
 return {state:updated,ok:true,message};
}
