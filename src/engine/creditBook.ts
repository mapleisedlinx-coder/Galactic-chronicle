/** Canonical household-note ownership, real issuance and signed receipts.
 * Pure module: no UI, annual economy, corporate treasury or persistence imports. */
import type {CharacterState,ActiveLoanRecord,DebtAndCreditSinkState,LoanOfferId,LoanOfferDef,CreditBook,CreditReceipt,CreditSource,CreditRestructure} from './types';
import termsJson from '../data/credit_risks.json';
export const WAR_BOND={cash:1500,principal:1800,annualRate:.06} as const;
const offers=termsJson.loanOffers as LoanOfferDef[];
export const creditRoute=(s:Pick<CharacterState,'id'|'timeline'>)=>s.timeline?.id??s.id;
export const MAX_CREDIT_CASH=Math.floor(Number.MAX_SAFE_INTEGER/100);
export const creditMoney=(n:number)=>{const v=Math.round(n*100)/100;return v===0?0:v;};
const money=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=MAX_CREDIT_CASH&&Math.abs(v-creditMoney(v))<.000001;
const amount=(v:unknown):v is number=>money(v)&&v>=0;
const year=(v:unknown):v is number=>Number.isSafeInteger(v)&&Math.abs(v as number)<1000000;
const integer=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>=0;
export const creditTotal=(loans:ActiveLoanRecord[])=>creditMoney(loans.reduce((n,l)=>n+l.principalRemaining,0));
const uri=(v:string)=>encodeURIComponent(v.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD'));
const idFor=(owner:string,route:string,serial:number)=>'note/'+uri(owner)+'/'+uri(route)+'/'+serial;
const policy={casual:{forgive:.60,apr:.06,reserve:750},standard:{forgive:.50,apr:.08,reserve:500},hard:{forgive:.35,apr:.10,reserve:350},survival:{forgive:.25,apr:.12,reserve:200}} as const;
export const creditRecoveryPolicy=(mode:keyof typeof policy)=>policy[mode];
export function termsFor(source:CreditSource,id:LoanOfferId){
 if(source==='emergency-war-bond')return id==='coronet_merchant_note'?{cash:WAR_BOND.cash,principal:WAR_BOND.principal,annualRate:WAR_BOND.annualRate,lender:'Sector Treasury Bond Desk',title:'Emergency Sector War Bond',syndicate:false}:undefined;
 const o=offers.find(x=>x.id===id);return o?{cash:o.principal,principal:o.principal,annualRate:o.annualInterestRate,lender:o.lenderName,title:o.title,syndicate:o.isSyndicate}:undefined;
}
export function debtShape(raw:DebtAndCreditSinkState|undefined):DebtAndCreditSinkState{
 return {activeLoans:Array.isArray(raw?.activeLoans)?raw.activeLoans.filter(l=>l&&l.principalRemaining>0).map(l=>({...l})):[],
 totalSectorTaxPaid:amount(raw?.totalSectorTaxPaid)?raw.totalSectorTaxPaid:0,totalDebtInterestPaid:amount(raw?.totalDebtInterestPaid)?raw.totalDebtInterestPaid:0,
 totalCreditsLostToSinks:amount(raw?.totalCreditsLostToSinks)?raw.totalCreditsLostToSinks:0,lastSinkActionYear:raw?.lastSinkActionYear&&typeof raw.lastSinkActionYear==='object'&&!Array.isArray(raw.lastSinkActionYear)?{...raw.lastSinkActionYear}:{},
 ...(raw?.creditBook!==undefined?{creditBook:raw.creditBook}:{}),...(Array.isArray(raw?.quarantinedLoans)&&raw.quarantinedLoans.length?{quarantinedLoans:[...raw.quarantinedLoans]}:{})};
}
function validReceipt(r:CreditReceipt|undefined,s:CharacterState,b:CreditBook,kind:'annual'|'action'){
 if(r===undefined)return true;
 if(!r||r.owner!==s.id||typeof r.route!=='string'||!r.route||!year(r.year)||r.year>s.currentYear||!integer(r.revision)||r.revision===0||r.revision>b.revision||
 !['borrow','repay','war-bond','restructure','annual'].includes(r.kind)||(kind==='annual')!==(r.kind==='annual')||
 !money(r.openingCredits)||!money(r.closingCredits)||![r.openingPrincipal,r.closingPrincipal,r.issued,r.paid,r.forgiven,r.cashIn,r.cashOut].every(amount)||
 r.interestDebited!==undefined&&!amount(r.interestDebited)||!Array.isArray(r.loanIds)||r.loanIds.length>3||new Set(r.loanIds).size!==r.loanIds.length||r.loanIds.some(x=>typeof x!=='string'||!x||x.length>1024)||
 creditMoney(r.openingCredits+r.cashIn-r.cashOut)!==creditMoney(r.closingCredits)||
 creditMoney(r.openingPrincipal+r.issued-r.paid-r.forgiven)!==creditMoney(r.closingPrincipal))return false;
 if(r.kind==='borrow')return r.loanIds.length===1&&r.issued===r.cashIn&&r.issued>0&&r.paid===0&&r.forgiven===0&&r.cashOut===0;
 if(r.kind==='war-bond')return r.loanIds.length===1&&r.issued===WAR_BOND.principal&&r.cashIn===WAR_BOND.cash&&r.paid===0&&r.forgiven===0&&r.cashOut===0;
 if(r.kind==='repay')return r.loanIds.length===1&&r.paid>0&&r.cashOut===r.paid&&r.issued===0&&r.forgiven===0&&r.cashIn===0;
 if(r.kind==='restructure')return r.loanIds.length>0&&r.issued===0&&r.cashIn===0&&r.cashOut===r.paid&&r.forgiven>0;
 return r.kind==='annual'&&r.issued===0&&r.forgiven===0&&r.cashIn===0&&r.cashOut>=r.paid&&r.interestDebited!==undefined;
}
export function emptyCreditBook(s:CharacterState):CreditBook{return {version:1,owner:s.id,route:creditRoute(s),nextIssue:1,revision:0};}
function validBook(b:CreditBook|undefined,s:CharacterState):b is CreditBook{
 return !!b&&b.version===1&&b.owner===s.id&&b.route===creditRoute(s)&&integer(b.nextIssue)&&b.nextIssue>=1&&b.nextIssue<=1e9&&integer(b.revision)&&b.revision<=1e9&&b.nextIssue<=b.revision+1&&(b.reviewRequired===undefined||b.reviewRequired===true)&&
 (b.revision===0||Math.max(b.lastAction?.revision??0,b.lastAnnual?.revision??0)===b.revision||b.reviewRequired===true&&!!s.debtState?.quarantinedLoans?.length)&&
 [b.lastBorrowYear,b.lastWarBondYear,b.lastRestructureYear].every(v=>v===undefined||year(v)&&v<=s.currentYear)&&validReceipt(b.lastAction,s,b,'action')&&validReceipt(b.lastAnnual,s,b,'annual');
}
function knownRestructure(raw:CreditRestructure|undefined,l:ActiveLoanRecord,t:NonNullable<ReturnType<typeof termsFor>>,s:CharacterState){
 if(raw===undefined)return l.annualInterestRate===t.annualRate&&!(l.forgivenPrincipal??0);
 if(!raw||!Object.hasOwn(policy,raw.mode)||!year(raw.year)||raw.year<l.takenYear+3||raw.year>s.currentYear||raw.graceUntil!==raw.year+2||
 ![raw.before,raw.paid,raw.forgiven,raw.remaining].every(amount)||raw.before>t.principal||raw.before<=0||raw.remaining<=0||
 creditMoney(raw.paid+raw.forgiven+raw.remaining)!==creditMoney(raw.before)||raw.forgiven!==creditMoney((raw.before-raw.paid)*policy[raw.mode].forgive)||
 raw.annualRate!==Math.min(t.annualRate,policy[raw.mode].apr)||l.annualInterestRate!==raw.annualRate||l.forgivenPrincipal!==raw.forgiven||l.principalRemaining>raw.remaining||l.totalPaid<raw.paid)return false;
 return !t.syndicate;
}
function readLoan(l:ActiveLoanRecord,s:CharacterState,b:CreditBook,hasBook:boolean):ActiveLoanRecord|undefined{
 if(!l||typeof l.loanId!=='string'||!l.loanId||l.loanId.length>1024||!amount(l.principalRemaining)||l.principalRemaining<=0||!amount(l.totalPaid)||!year(l.takenYear)||l.takenYear>s.currentYear||!integer(l.yearsElapsed)||l.yearsElapsed>s.currentYear-l.takenYear||l.yearsElapsed>10000)return;
 const source=l.source??(l.loanId.startsWith('warbond_')?'emergency-war-bond':'ordinary-note');
 if(!['ordinary-note','emergency-war-bond'].includes(source))return;
 const t=termsFor(source,l.offerId);if(!t||l.isSyndicate!==t.syndicate||l.originalPrincipal!==undefined&&l.originalPrincipal!==t.principal||!amount(l.forgivenPrincipal??0)||creditMoney(l.principalRemaining+l.totalPaid+(l.forgivenPrincipal??0))!==t.principal||!knownRestructure(l.restructure,l,t,s))return;
 if(l.issuance!==undefined){
   const i=l.issuance;
   if(!hasBook||!i||i.owner!==s.id||typeof i.route!=='string'||!i.route||i.year!==l.takenYear||!integer(i.serial)||i.serial<=0||i.serial>=b.nextIssue||i.source!==source||i.cash!==t.cash||i.principal!==t.principal||!money(i.openingCredits)||!money(i.closingCredits)||creditMoney(i.openingCredits+i.cash)!==creditMoney(i.closingCredits)||l.loanId!==idFor(s.id,i.route,i.serial))return;
 }else{
   // Actual pre-10.13 issuance formats; all terms still bind to the authored source.
   const prefix=source==='emergency-war-bond'?'warbond_'+l.takenYear+'_':'loan_'+l.offerId+'_'+l.takenYear+'_';
   if(!l.loanId.startsWith(prefix)||!/^\d+$/.test(l.loanId.slice(prefix.length))||l.restructure!==undefined&&!hasBook)return;
 }
 return {...l,source,originalPrincipal:t.principal,lenderName:t.lender,title:t.title};
}
/** Malformed records are retained separately for recovery, never treated as
 * financial rights or silently converted into valid notes. */
export function readCreditDebt(raw:DebtAndCreditSinkState|undefined,s:CharacterState):DebtAndCreditSinkState{
 const d=debtShape(raw),hasBook=raw?.creditBook!==undefined,b=validBook(raw?.creditBook,s)?raw!.creditBook!:emptyCreditBook(s);
 const quarantine:unknown[]=[...(d.quarantinedLoans??[])],rows=Array.isArray(raw?.activeLoans)?raw!.activeLoans:[];
 if(raw?.activeLoans!==undefined&&!Array.isArray(raw.activeLoans))quarantine.push({reason:'Malformed note list',record:raw.activeLoans});
 if(hasBook&&!validBook(raw?.creditBook,s)){quarantine.push({creditBook:raw?.creditBook});quarantine.push(...rows);return {...d,activeLoans:[],creditBook:b,quarantinedLoans:quarantine};}
 const count=new Map<string,number>(),serials=new Map<number,number>();for(const l of rows)if(l&&typeof l.loanId==='string'){count.set(l.loanId,(count.get(l.loanId)??0)+1);if(l.issuance&&integer(l.issuance.serial))serials.set(l.issuance.serial,(serials.get(l.issuance.serial)??0)+1);}
 const activeLoans:ActiveLoanRecord[]=[];
 for(const l of rows){
   const normalized=l&&count.get(l.loanId)===1&&(!l.issuance||serials.get(l.issuance.serial)===1)?readLoan(l,s,b,hasBook):undefined;
   if(normalized&&activeLoans.length<3)activeLoans.push(normalized);else quarantine.push(l);
 }
 // Do not silently erase nonzero canonical outstanding principal when latest transaction
 // unambiguously owns the current book, regardless of unrelated personal cash changes.
 const latest=[b.lastAction,b.lastAnnual].filter((r):r is CreditReceipt=>!!r).sort((a,z)=>z.revision-a.revision)[0];
 if(latest&&latest.revision===b.revision&&creditMoney(latest.closingPrincipal)!==creditTotal(activeLoans)){
   // Preserve individually valid notes and their actual liabilities; quarantine
   // the contradictory aggregate transaction instead of deleting real debts.
   quarantine.push({creditBook:b,reason:'Outstanding principal differs from latest documented transaction'});
   const {lastAction:_,lastAnnual:__,...known}=b;
   return {...d,activeLoans,creditBook:{...known,reviewRequired:true},quarantinedLoans:quarantine};
 }
 return {...d,activeLoans,creditBook:b,...(quarantine.length?{quarantinedLoans:quarantine}:{})};
}
export function creditDebt(s:CharacterState):DebtAndCreditSinkState{return readCreditDebt(s.debtState,s);}
export function forkCreditDebt(before:CharacterState,after:CharacterState):DebtAndCreditSinkState{
 const d=creditDebt(before);return {...d,creditBook:{...d.creditBook!,route:creditRoute(after)}};
}
export function newCreditLoan(s:CharacterState,source:CreditSource,offerId:LoanOfferId,debt=creditDebt(s)):ActiveLoanRecord|undefined{
 const b=debt.creditBook!,t=termsFor(source,offerId);if(!t||debt.quarantinedLoans?.length||b.nextIssue>=1e9)return;
 const issue={owner:s.id,route:creditRoute(s),year:s.currentYear,serial:b.nextIssue,source,cash:t.cash,principal:t.principal,openingCredits:creditMoney(s.credits),closingCredits:creditMoney(s.credits+t.cash)};
 return {loanId:idFor(s.id,issue.route,issue.serial),offerId,lenderName:t.lender,title:t.title,source,originalPrincipal:t.principal,issuance:issue,principalRemaining:t.principal,annualInterestRate:t.annualRate,takenYear:s.currentYear,yearsElapsed:0,isSyndicate:t.syndicate,totalPaid:0};
}
export type CreditTransaction={kind:CreditReceipt['kind'];year:number;cashIn:number;cashOut:number;issued:number;paid:number;forgiven:number;loanIds:string[];interestDebited?:number};
export function recordCreditTransaction(s:CharacterState,before:DebtAndCreditSinkState,afterLoans:ActiveLoanRecord[],v:CreditTransaction):DebtAndCreditSinkState{
 const b=before.creditBook??emptyCreditBook(s),revision=b.revision+1;
 const receipt:CreditReceipt={kind:v.kind,owner:s.id,route:creditRoute(s),year:v.year,revision,openingCredits:creditMoney(s.credits),closingCredits:creditMoney(s.credits+v.cashIn-v.cashOut),openingPrincipal:creditTotal(before.activeLoans),closingPrincipal:creditTotal(afterLoans),issued:v.issued,paid:v.paid,forgiven:v.forgiven,cashIn:v.cashIn,cashOut:v.cashOut,loanIds:v.loanIds,...(v.interestDebited!==undefined?{interestDebited:v.interestDebited}:{})};
 const issuing=v.kind==='borrow'||v.kind==='war-bond';
 return {...before,activeLoans:afterLoans,creditBook:{...b,revision,nextIssue:b.nextIssue+Number(issuing),
 ...(issuing?{lastBorrowYear:v.year}:{}),...(v.kind==='war-bond'?{lastWarBondYear:v.year}:{}),...(v.kind==='restructure'?{lastRestructureYear:v.year}:{}),
 ...(v.kind==='annual'?{lastAnnual:receipt}:{lastAction:receipt})}};
}
