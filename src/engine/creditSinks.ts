import {creditDebt,debtShape,newCreditLoan,recordCreditTransaction,creditTotal,creditMoney,creditRoute,creditRecoveryPolicy,MAX_CREDIT_CASH,overdraftReview,overdraftCovered} from './creditBook';
import {getLifeDifficulty} from './difficulty';
import {lifeDecisionBusy} from './lifeAvailability';
import {sanitizeAnnualReceipt} from './annualReceipt';
import {verifiedCareerStation} from './careerStationCore';
import {catalogForCharacter} from './governance/registry';
import {getJobCatalogIndices} from './catalogJobLookup';
import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import creditRisksJson from '../data/credit_risks.json';
import { makeUniqueChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  ActiveLoanRecord,
  CharacterState,
  ChronicleEntry,
  CreditSinkActionDef,
  CreditSinkActionId,
  DebtAndCreditSinkState,
  EventData,
  GameCatalog,
  LoanOfferDef,
  LoanOfferId,
} from './types';

interface CreditRisksDataFile {
  loanOffers: LoanOfferDef[];
  sinkActions: CreditSinkActionDef[];
  universalEvents: EventData[];
}

const CREDIT_RISKS_DATA = creditRisksJson as CreditRisksDataFile;

export const MAX_ACTIVE_LOANS = 3;
export const OVERDRAFT_RATE = 0.15;
export const OVERDRAFT_MIN_FEE = 120;
export const WEALTH_TITHE_THRESHOLD = 150000;
export const WEALTH_TITHE_RATE = 0.015;
export const WEALTH_TITHE_CAP = 250000;

export function ensureDebtState(state: Pick<CharacterState, 'debtState'>): DebtAndCreditSinkState {
 return debtShape(state.debtState);
}

export function getLoanCatalog(): LoanOfferDef[] {
  return CREDIT_RISKS_DATA.loanOffers ?? [];
}

export function getCreditSinkActionsCatalog(): CreditSinkActionDef[] {
  return CREDIT_RISKS_DATA.sinkActions ?? [];
}

export function getUniversalCreditRiskEvents(): EventData[] {
  return CREDIT_RISKS_DATA.universalEvents ?? [];
}

export function getUniversalCreditRiskEventById(eventId: string | null): EventData | undefined {
  if (!eventId) return undefined;
  return getUniversalCreditRiskEvents().find((ev) => ev.id === eventId);
}

export interface AnnualTaxAndInterestResult {
  incomeTax: number;
  wealthTithe: number;
  sectorTax: number;
  overdraftFee: number;
  loanInterest: number;
  debtInterest: number;
}

/**
 * Computes annual Galactic Sector Income Tax, Liquid Wealth Tithe, Overdraft Fee, and Loan Interest.
 * Strictly returns 0 across all fields for minors (age < 18) or incarcerated characters.
 */
export function calculateAnnualTaxAndInterest(
  state: Pick<CharacterState, 'age' | 'credits' | 'debtState'>,
  salary: number,
  isPrison: boolean
): AnnualTaxAndInterestResult {
  if (state.age < 18 || isPrison) {
    return {
      incomeTax: 0,
      wealthTithe: 0,
      sectorTax: 0,
      overdraftFee: 0,
      loanInterest: 0,
      debtInterest: 0,
    };
  }

  let incomeTax = 0;
  if (salary > 8000) {
    const b1 = Math.min(salary, 25000) - 8000;
    const b2 = Math.max(0, Math.min(salary, 65000) - 25000);
    const b3 = Math.max(0, Math.min(salary, 150000) - 65000);
    const b4 = Math.max(0, salary - 150000);
    incomeTax = Math.round(b1 * 0.08 + b2 * 0.14 + b3 * 0.2 + b4 * 0.25);
  }

  const wealthTithe =
    state.credits > WEALTH_TITHE_THRESHOLD
      ? Math.min(
          WEALTH_TITHE_CAP,
          Math.round((state.credits - WEALTH_TITHE_THRESHOLD) * WEALTH_TITHE_RATE)
        )
      : 0;

  const overdraftFee =
    state.credits < 0
      ? Math.max(OVERDRAFT_MIN_FEE, Math.round(Math.abs(state.credits) * OVERDRAFT_RATE))
      : 0;

  const debt = ensureDebtState(state);
  let loanInterest = 0;
  for (const loan of debt.activeLoans) {
    if (loan.principalRemaining > 0) {
      loanInterest += Math.max(1, Math.round(loan.principalRemaining * loan.annualInterestRate));
    }
  }

  return {
    incomeTax,
    wealthTithe,
    sectorTax: incomeTax + wealthTithe,
    overdraftFee,
    loanInterest,
    debtInterest: overdraftFee + loanInterest,
  };
}

export interface AnnualDebtTickResult {
  debtState: DebtAndCreditSinkState;
  creditsDelta: number;
  principalPaid: number;
  healthDelta: number;
  moraleDelta: number;
  heatDelta: number;
  logs: ChronicleEntry[];
}

/** Guaranteed principal collections only from actual disposable cash after
 * recurring household obligations; unpaid principal remains on the same note. */
export function quoteDebtCollections(s:CharacterState,nextYear:number,nextAge:number,isPrison:boolean,availableCredits=s.credits,realizedCartelDebit?:number) {
 const loans=creditDebt(s).activeLoans,mode=getLifeDifficulty(s),reserve=creditRecoveryPolicy(mode).reserve;
 const certainCartel=nextAge>=18&&!isPrison?loans.reduce((sum,l)=>sum+(l.isSyndicate&&l.principalRemaining>0&&l.yearsElapsed+1>=4?Math.max(1200,Math.round(l.principalRemaining*.22)):0),0):0;
 // Preserve disposable household funds after known compulsory collections.
 let available=creditMoney(Math.max(0,availableCredits-reserve-(realizedCartelDebit??certainCartel))),principal=0;
 const payments:Record<string,number>={};
 if(nextAge>=18&&!isPrison){
   for(const l of loans){
     if(l.yearsElapsed+1<3)continue;
     if(l.isSyndicate)continue;
     if(l.restructure&&nextYear<=l.restructure.graceUntil)continue;
     const due=Math.min(l.principalRemaining,l.restructure?Math.max(250,Math.round(l.principalRemaining*.10)):Math.max(800,Math.round(l.principalRemaining*.25)));
     const pay=creditMoney(Math.min(due,available));
     payments[l.loanId]=pay;available=creditMoney(available-pay);principal=creditMoney(principal+pay);
   }
 }
 return {principal,certainCartel,payments,reserve};
}

/**
 * Advances active loans by 1 year and triggers delinquent garnishment, Hutt Cartel enforcer shakedowns,
 * or severe overdraft collection penalties for adult non-incarcerated citizens.
 */
export function processAnnualDebtAndCollectors(
  state: CharacterState,
  nextYear: number,
  nextAge: number,
  isPrison: boolean,
  taxAndInterest: AnnualTaxAndInterestResult,
  rng: RngFn = Math.random
): AnnualDebtTickResult {
  const prevDebt = creditDebt(state);
  const cartelDebits=new Map<string,number>();
  let realizedCartelDebit=0;
  if(nextAge>=18&&!isPrison)for(const loan of prevDebt.activeLoans){
    const elapsed=loan.yearsElapsed+1;
    if(!loan.isSyndicate||loan.principalRemaining<=0||elapsed<3||!(rng()<(elapsed>=4?1:.6)))continue;
    const penalty=Math.max(1200,Math.round(loan.principalRemaining*.22));
    cartelDebits.set(loan.loanId,penalty);realizedCartelDebit+=penalty;
  }
  const collection=quoteDebtCollections(state,nextYear,nextAge,isPrison,state.credits,realizedCartelDebit);
  const logs: ChronicleEntry[] = [];
  let creditsDelta = 0;
  let principalPaid = 0;
  let healthDelta = 0;
  let moraleDelta = 0;
  let heatDelta = 0;

  const nextLoans: ActiveLoanRecord[] = [];
  for (const loan of prevDebt.activeLoans) {
    const agedLoan: ActiveLoanRecord = {
      ...loan,
      yearsElapsed: loan.yearsElapsed + 1,
    };

    if (nextAge >= 18 && !isPrison && agedLoan.yearsElapsed >= 3 && agedLoan.principalRemaining > 0) {
      if (agedLoan.isSyndicate) {
        const penalty=cartelDebits.get(loan.loanId)??0;
        if (penalty>0) {
          creditsDelta -= penalty;
          healthDelta -= 10;
          moraleDelta -= 8;
          heatDelta += 8;
          // Cartel vigorish penalty does NOT reduce principal—it's pure shakedown loss
          logs.push({
            id: makeUniqueChronicleId('chron_debt_cartel', nextYear, [
              ...state.chronicle,
              ...logs,
            ]),
            year: nextYear,
            age: nextAge,
            type: 'warning',
            title: 'Hutt Syndicate Debt Enforcers',
            body: `Late on your ${agedLoan.title} (${agedLoan.yearsElapsed} yrs unpaid). Cartel bruisers roughed you up and seized ${penalty.toLocaleString()} credits in vigorish (-10 Health, -8 Morale, +8 Heat).`,
          });
        }
      } else {
        const garnish = collection.payments[loan.loanId]??0;
        if(agedLoan.restructure&&nextYear<=agedLoan.restructure.graceUntil){nextLoans.push(agedLoan);continue;}
        creditsDelta = creditMoney(creditsDelta-garnish);
        principalPaid = creditMoney(principalPaid+garnish);
        moraleDelta -= garnish>0?5:2;
        agedLoan.principalRemaining = creditMoney(agedLoan.principalRemaining - garnish);
        agedLoan.totalPaid = creditMoney(agedLoan.totalPaid+garnish);
        logs.push({
          id: makeUniqueChronicleId('chron_debt_igbc', nextYear, [
            ...state.chronicle,
            ...logs,
          ]),
          year: nextYear,
          age: nextAge,
          type: 'warning',
          title: `Delinquent Debt Garnishment: ${agedLoan.lenderName}`,
          body: garnish>0?`${agedLoan.lenderName} garnished ${garnish.toLocaleString()} credits toward your overdue ${agedLoan.title} (${agedLoan.principalRemaining.toLocaleString()} cr principal remaining).`:`No disposable cash available for ${agedLoan.title}; ${agedLoan.principalRemaining.toLocaleString()} cr remains due.`,
        });
      }
    }

    if (agedLoan.principalRemaining > 0) {
      nextLoans.push(agedLoan);
    }
  }

  if (nextAge >= 18 && !isPrison && state.credits <= -2500 && rng() < 0.45 && -state.credits-overdraftCovered(state)>=2500) {
    const surcharge = 450;
    creditsDelta -= surcharge;
    moraleDelta -= 6;
    logs.push({
      id: makeUniqueChronicleId('chron_overdraft', nextYear, [...state.chronicle, ...logs]),
      year: nextYear,
      age: nextAge,
      type: 'warning',
      title: 'Severe Banking Clan Overdraft Collection',
      body: `IGBC clearinghouse droids assessed a ${surcharge.toLocaleString()}-credit delinquent overdraft collection surcharge (-6 Morale).`,
    });
  }

  const recorded=prevDebt.activeLoans.length||taxAndInterest.debtInterest!==0||creditsDelta!==0?recordCreditTransaction(state,prevDebt,nextLoans,{kind:'annual',year:nextYear,cashIn:0,cashOut:creditMoney(-creditsDelta),issued:0,paid:principalPaid,forgiven:0,interestDebited:taxAndInterest.debtInterest,loanIds:prevDebt.activeLoans.map(l=>l.loanId)}):prevDebt;
  return {
    debtState: {
      ...recorded,
      activeLoans: nextLoans,
      totalSectorTaxPaid: prevDebt.totalSectorTaxPaid + taxAndInterest.sectorTax,
      totalDebtInterestPaid: prevDebt.totalDebtInterestPaid + taxAndInterest.debtInterest,
      totalCreditsLostToSinks:
        prevDebt.totalCreditsLostToSinks +
        taxAndInterest.sectorTax +
        taxAndInterest.debtInterest +
        Math.abs(creditsDelta),
    },
    creditsDelta,
    principalPaid,
    healthDelta,
    moraleDelta,
    heatDelta,
    logs,
  };
}

export interface LoanOfferStatus {
  offer: LoanOfferDef;
  eligible: boolean;
  reasons: string[];
  alreadyActive: boolean;
}

function creditActionBusy(s:CharacterState){return lifeDecisionBusy(s)||!!s.pendingProceduralEvent;}
/** Only personal signed annual earnings or an actual current catalog appointment
 * can support commercial credit. A title, duplicate history row or foreign
 * employer does not certify two years of employment. */
function commercialCreditEvidence(s:CharacterState,raw?:GameCatalog){
 const b=s.lastBudget,r=b?.year===s.currentYear?sanitizeAnnualReceipt(b.receipt,s.id,s.currentYear,b.actual):undefined;
 const earned=r?.lines.filter(l=>['salary','pension','business-dividend'].includes(l.sourceId)).reduce((n,l)=>n+Math.max(0,l.amount),0)??0;
 const c=raw?catalogForCharacter(raw,s):undefined;
 const job=c&&s.currentJobId?getJobCatalogIndices(c.jobs).jobsById.get(s.currentJobId):undefined;
 const station=c?verifiedCareerStation(s,c,job):undefined;
 const row=station?s.careerHistory[station.historyIndex]:undefined;
 const service=!!row&&row.source!=='sovereign-scenario'&&Number.isSafeInteger(row.yearsServed)&&row.yearsServed>=2&&
   s.yearsInCurrentJob>=2&&row.yearsServed<=s.currentYear-row.startYear&&s.yearsInCurrentJob<=s.currentYear-row.startYear;
 return {earned,service,station:station?{jobId:station.job.id,employerId:station.employer.id,startedYear:station.startedYear,historyIndex:station.historyIndex}:undefined};
}
export function getLoanOffersForCharacter(state: CharacterState,catalog?:GameCatalog): LoanOfferStatus[] {
  const debt = creditDebt(state);
  const currentRep = state.factionRep[state.factionId] ?? 0;
  return getLoanCatalog().map((offer) => {
    const reasons: string[] = [];
    const alreadyActive = debt.activeLoans.some((l) => l.source!=='emergency-war-bond'&&l.offerId === offer.id);
    if (!state.alive) reasons.push('Character is deceased');
    if(!Number.isFinite(state.credits)||Math.abs(state.credits)>MAX_CREDIT_CASH||state.credits+offer.principal>MAX_CREDIT_CASH)reasons.push('Invalid household balance.');
    if (creditActionBusy(state)) reasons.push('Resolve the current mandatory decision before borrowing.');
    if (debt.quarantinedLoans?.length) reasons.push('Unverified credit records require review.');
    if (offer.id==='coronet_merchant_note') {
      const evidence=commercialCreditEvidence(state,catalog);
      if(evidence.earned<5000&&!evidence.service)reasons.push('Requires documented recent private earnings or two actual years in the current career.');
      if(debt.activeLoans.some(l=>l.restructure||l.yearsElapsed>=3))reasons.push('Resolve outstanding recovery or delinquency first.');
    }
    const last=debt.creditBook?.lastRestructureYear??state.deepLife?.lastBankruptcyYear;
    if(offer.id==='coronet_merchant_note'&&last!=null&&state.currentYear-last<5)reasons.push('Commercial credit is restricted during the five-year restructuring review.');
    if (state.prison) reasons.push('Unavailable while incarcerated');
    if (state.age < offer.minAge) reasons.push(`Requires Age ${offer.minAge}+`);
    if (currentRep < offer.minReputation) {
      reasons.push(`Requires ${offer.minReputation}+ Faction Standing`);
    }
    if (alreadyActive) reasons.push('Active balance already open');
    if (!alreadyActive && debt.activeLoans.length >= MAX_ACTIVE_LOANS) {
      reasons.push(`Max ${MAX_ACTIVE_LOANS} active loans reached`);
    }
    return {
      offer,
      eligible: reasons.length === 0,
      reasons,
      alreadyActive,
    };
  });
}

export interface LoanActionQuote {
 kind:'borrow'|'repay';owner:string;route:string;year:number;serial:number;
 offerId?:LoanOfferId;loanId?:string;mode?:'quarter'|'full';amount:number;
 openingCredits:number;closingCredits:number;openingPrincipal:number;closingPrincipal:number;
 eligible:boolean;reason:string|null;signature:string;
}
function quoteIdentity(s:CharacterState,debt:DebtAndCreditSinkState){
 return {owner:s.id,route:creditRoute(s),year:s.currentYear,serial:debt.creditBook!.revision,openingCredits:creditMoney(s.credits),openingPrincipal:creditTotal(debt.activeLoans)};
}
function creditSignature(s:CharacterState,debt:DebtAndCreditSinkState,catalog?:GameCatalog,commercial=false){
 return JSON.stringify([debt.creditBook!.nextIssue,debt.activeLoans.map(l=>[l.loanId,l.principalRemaining,l.totalPaid,l.annualInterestRate,l.yearsElapsed,l.restructure]),s.credits,s.factionId,s.factionRep[s.factionId],s.age,getLifeDifficulty(s),creditActionBusy(s),debt.quarantinedLoans?.length??0,commercial?commercialCreditEvidence(s,catalog):null]);
}
export function quoteTakeLoan(s:CharacterState,offerId:LoanOfferId,catalog?:GameCatalog):LoanActionQuote{
 const d=creditDebt(s),i=quoteIdentity(s,d),offer=getLoanOffersForCharacter(s,catalog).find(o=>o.offer.id===offerId);
 const amount=offer?.offer.principal??0,eligible=!!offer?.eligible;
 return {...i,kind:'borrow',offerId,amount,closingCredits:creditMoney(i.openingCredits+amount),closingPrincipal:creditMoney(i.openingPrincipal+amount),eligible,reason:eligible?null:offer?.reasons[0]??'Loan unavailable.',signature:creditSignature(s,d,catalog,offerId==='coronet_merchant_note')};
}
export function quoteRepayLoan(s:CharacterState,loanId:string,mode:'quarter'|'full'):LoanActionQuote{
 const d=creditDebt(s),i=quoteIdentity(s,d),target=d.activeLoans.find(l=>l.loanId===loanId);
 const validMode=mode==='quarter'||mode==='full';
 const amount=!target||!validMode?0:mode==='full'?target.principalRemaining:Math.min(target.principalRemaining,Math.max(250,Math.ceil(target.principalRemaining*.25)));
 const reason=!Number.isFinite(s.credits)||Math.abs(s.credits)>MAX_CREDIT_CASH?'Invalid household balance.':creditActionBusy(s)?'Resolve the current mandatory decision before servicing loans.':s.age<18?'Loan servicing requires Age 18+.':!target?'Active loan not found.':!validMode?'Unknown repayment option.':s.credits<amount?`Need ${amount.toLocaleString()} credits to make this payment.`:null;
 return {...i,kind:'repay',loanId,mode,amount,closingCredits:creditMoney(i.openingCredits-amount),closingPrincipal:creditMoney(i.openingPrincipal-amount),eligible:!reason,reason,signature:creditSignature(s,d)};
}
function sameQuote(a:LoanActionQuote,b:LoanActionQuote){return Object.keys(a).every(k=>a[k as keyof LoanActionQuote]===b[k as keyof LoanActionQuote]);}
export function takeLoan(state:CharacterState,offerId:LoanOfferId,expected?:LoanActionQuote,catalog?:GameCatalog):{state:CharacterState;success:boolean;message:string}{
 const q=quoteTakeLoan(state,offerId,catalog),debt=creditDebt(state),loan=newCreditLoan(state,'ordinary-note',offerId,debt);
 if(!q.eligible||!loan||expected&&!sameQuote(q,expected))return {state,success:false,message:q.reason??'Loan terms changed. Review the current quote.'};
 const nextCredits=q.closingCredits;
 const msg=`Borrowed ${q.amount.toLocaleString()} credits via ${loan.title} (${Math.round(loan.annualInterestRate*100)}% APR).`;
 const entry:ChronicleEntry={id:makeUniqueChronicleId('chron_loan_take',state.currentYear,state.chronicle),year:state.currentYear,age:state.age,type:loan.isSyndicate?'warning':'life',title:`Credit Note Signed: ${loan.title}`,body:msg+(loan.isSyndicate?' Hutt enforcers collect aggressively if left unpaid past 3 years.':' Annual interest debits the household account on outstanding principal.')};
 return {state:{...state,credits:nextCredits,peakCredits:Math.max(state.peakCredits,nextCredits),debtState:recordCreditTransaction(state,debt,[...debt.activeLoans,loan],{kind:'borrow',year:state.currentYear,cashIn:q.amount,cashOut:0,issued:q.amount,paid:0,forgiven:0,loanIds:[loan.loanId]}),chronicle:prependChronicle(entry,state.chronicle)},success:true,message:msg};
}
export function repayLoan(state:CharacterState,loanId:string,mode:'quarter'|'full',expected?:LoanActionQuote):{state:CharacterState;success:boolean;message:string}{
 const q=quoteRepayLoan(state,loanId,mode),debt=creditDebt(state),target=debt.activeLoans.find(l=>l.loanId===loanId);
 if(!q.eligible||!target||expected&&!sameQuote(q,expected))return {state,success:false,message:q.reason??'Repayment quote changed; review the current terms.'};
 const remaining=creditMoney(target.principalRemaining-q.amount);
 const nextLoans=remaining>0?debt.activeLoans.map(l=>l.loanId===loanId?{...l,principalRemaining:remaining,totalPaid:creditMoney(l.totalPaid+q.amount)}:l):debt.activeLoans.filter(l=>l.loanId!==loanId);
 const msg=remaining===0?`Paid off ${target.title} in full (-${q.amount.toLocaleString()} cr)!`:`Paid ${q.amount.toLocaleString()} cr toward ${target.title} (${remaining.toLocaleString()} cr remaining).`;
 const entry:ChronicleEntry={id:makeUniqueChronicleId('chron_loan_pay',state.currentYear,state.chronicle),year:state.currentYear,age:state.age,type:'life',title:remaining===0?`Debt Cleared: ${target.title}`:`Loan Payment: ${target.title}`,body:msg};
 return {state:{...state,credits:q.closingCredits,debtState:recordCreditTransaction(state,debt,nextLoans,{kind:'repay',year:state.currentYear,cashIn:0,cashOut:q.amount,issued:0,paid:q.amount,forgiven:0,loanIds:[loanId]}),chronicle:prependChronicle(entry,state.chronicle)},success:true,message:msg};
}
export function getCreditRecovery(s:CharacterState){
 const d=creditDebt(s),policy=creditRecoveryPolicy(getLifeDifficulty(s)),o=overdraftReview(s,d);
 return {overdraftSeasonedYears:o.years,eligibleOverdraft:o.eligible,overdraftPlan:o.plan,overdraftCoveredRemaining:o.coveredRemaining,principal:creditTotal(d.activeLoans),overdraft:Math.max(0,-s.credits),protectedReserve:policy.reserve,
   delinquent:d.activeLoans.filter(l=>l.yearsElapsed>=3&&(!l.restructure||s.currentYear>l.restructure.graceUntil)).length,
   restructured:d.activeLoans.filter(l=>!!l.restructure).length,quarantined:d.quarantinedLoans?.length??0,
   lastAction:d.creditBook?.lastAction,lastAnnual:d.creditBook?.lastAnnual,loans:d.activeLoans};
}

export interface CreditSinkActionStatus {
  action: CreditSinkActionDef;
  eligible: boolean;
  reasons: string[];
  usedThisYear: boolean;
  maximumCost:number;
  protectedReserve:number;
}

export function getCreditSinkActionsForCharacter(
  state: CharacterState
): CreditSinkActionStatus[] {
  const debt = creditDebt(state);
  const recovery=getCreditRecovery(state);
  const last=debt.creditBook?.lastRestructureYear??state.deepLife?.lastBankruptcyYear;
  const protectedReserve=state.age>=18&&(recovery.delinquent>0||recovery.restructured>0||recovery.quarantined>0||
    recovery.overdraftCoveredRemaining>0||last!=null&&state.currentYear-last<5)?recovery.protectedReserve:0;
  const stage: 'childhood' | 'adulthood' = state.age < 18 ? 'childhood' : 'adulthood';
  return getCreditSinkActionsCatalog()
    .filter((a) => a.stage === stage)
    .map((action) => {
      const reasons: string[] = [];
      const usedThisYear =
        (debt.lastSinkActionYear ?? {})[action.id] === state.currentYear;
      if (!state.alive) reasons.push('Character is deceased');
      if (state.prison) reasons.push('Unavailable while incarcerated');
      if (state.age < action.minAge) reasons.push(`Requires Age ${action.minAge}+`);
      if (state.age > action.maxAge) reasons.push(`Youth-only (Ages ${action.minAge}–${action.maxAge})`);
      if (creditActionBusy(state)) reasons.push('Resolve the current mandatory decision before optional spending.');
      if (usedThisYear) reasons.push('Done this year');
      const maximumCost=action.cost+(action.riskChance>0?Math.max(0,action.extraLossMax):0);
      if(!Number.isFinite(state.credits)||Math.abs(state.credits)>MAX_CREDIT_CASH)reasons.push('Invalid household balance.');
      else if(state.credits<maximumCost+protectedReserve){
        reasons.push(`Need ${maximumCost.toLocaleString()} cr for the maximum risk${protectedReserve?' and '+protectedReserve.toLocaleString()+' cr protected hardship reserve':''}.`);
      }
      return {
        action,
        eligible: reasons.length === 0,
        reasons,
        usedThisYear,maximumCost,protectedReserve,
      };
    });
}

export function executeCreditSinkAction(
  state: CharacterState,
  actionId: CreditSinkActionId,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; outcome: 'win' | 'loss' | 'spent' | 'blocked'; message: string; creditsDelta: number } {
  const status = getCreditSinkActionsForCharacter(state).find((s) => s.action.id === actionId);
  if (!status) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Spending option unavailable at your current life stage.',
      creditsDelta: 0,
    };
  }
  if (!status.eligible) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: status.reasons[0] ?? 'Unavailable right now.',
      creditsDelta: 0,
    };
  }

  const action = status.action;
  const debt = ensureDebtState(state);
  // Bound provider draws to their documented domain, including test/replay sources.
  const draw=()=>{const n=rng();return Number.isFinite(n)?Math.max(0,Math.min(1-Number.EPSILON,n)):0;};
  const riskTriggered = draw() * 100 < action.riskChance;
  const extraSpan = Math.max(0, action.extraLossMax - action.extraLossMin);
  const extraLoss = riskTriggered
    ? action.extraLossMin + Math.floor(draw() * (extraSpan + 1))
    : 0;

  let payout = 0;
  let outcome: 'win' | 'loss' | 'spent' = riskTriggered ? 'loss' : 'spent';
  if (!riskTriggered && action.winPayoutMin && action.winPayoutMax) {
    const winSpan = Math.max(0, action.winPayoutMax - action.winPayoutMin);
    payout = action.winPayoutMin + Math.floor(draw() * (winSpan + 1));
    outcome = 'win';
  }

  const creditsDelta = payout - action.cost - extraLoss;
  const nextCredits = creditMoney(state.credits + creditsDelta);
  const sinkScaled = applyScaledStatMods(state, {
    morale: riskTriggered
      ? -Math.max(3, Math.ceil((action.moraleDelta ?? 4) / 2))
      : (action.moraleDelta ?? 0),
    intellect: !riskTriggered ? (action.statBonus?.intellect ?? 0) : 0,
    combat: !riskTriggered ? (action.statBonus?.combat ?? 0) : 0,
    charisma: !riskTriggered ? (action.statBonus?.charisma ?? 0) : 0,
  });

  const nextRep = { ...state.factionRep };
  if (!riskTriggered && action.factionRepDelta) {
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + action.factionRepDelta, -100, 100);
  }

  const netLost = creditsDelta < 0 ? Math.abs(creditsDelta) : 0;
  let message = '';
  if (outcome === 'win') {
    message = `${action.title} paid off! Collected ${payout.toLocaleString()} cr (+${creditsDelta.toLocaleString()} cr net profit).`;
  } else if (outcome === 'loss') {
    message = `${action.title} backfired! Spent ${action.cost.toLocaleString()} cr plus ${extraLoss.toLocaleString()} cr in surprise losses (${creditsDelta.toLocaleString()} cr net).`;
  } else {
    message = `${action.title}: Spent ${action.cost.toLocaleString()} cr (+${action.moraleDelta ?? 0} Morale).`;
  }

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_sink_${action.id}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: outcome === 'loss' ? 'warning' : 'life',
    title: action.title,
    body: message,
  };

  return {
    success: true,
    outcome,
    message,
    creditsDelta,
    state: enforceAttributeHardCaps({
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextRep,
      stats: sinkScaled.stats,
      statProgress: sinkScaled.statProgress,
      annualStatGains: sinkScaled.annualStatGains,
      debtState: {
        ...debt,
        totalCreditsLostToSinks: debt.totalCreditsLostToSinks + netLost,
        lastSinkActionYear: {
          ...(debt.lastSinkActionYear ?? {}),
          [action.id]: state.currentYear,
        },
      },
      chronicle: prependChronicle(entry, state.chronicle),
    }),
  };
}
