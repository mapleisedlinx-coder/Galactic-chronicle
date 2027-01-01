// Actual low-resource adult launches, signed notes/receipts, stale guard and
// seasoned restructuring. Surviving eligible denominator reported separately.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,migrateCharacterState,resolveEventChoice,getEventById,applyForJob,getAvailableJobOperations,executeJobOperation} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../src/engine/replay/index.ts';
import {getLoanOffersForCharacter,quoteTakeLoan,quoteRepayLoan,takeLoan,repayLoan,getCreditRecovery} from '../src/engine/creditSinks.ts';
import {getBankruptcyQuote,fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
const modes=['casual','standard','hard','survival'],eras=['reign_of_empire','old_republic','new_republic'];
const cents=n=>Math.round(n*100),oldRandom=Math.random,oldNow=Date.now;let now=1711130000000;Date.now=()=>now++;
let issued=0,paid=0,stale=0,annual=0,immediateDenied=0,restructured=0,recovered=0,protectedCount=0;
const rows=[];
function exactCredit(a,b,r){
 assert.ok(r);assert.equal(r.owner,a.id);assert.equal(cents(r.openingCredits),cents(a.credits));assert.equal(cents(r.closingCredits),cents(b.credits));
 assert.equal(cents(r.openingCredits)+cents(r.cashIn)-cents(r.cashOut),cents(r.closingCredits));
 assert.equal(cents(r.openingPrincipal)+cents(r.issued)-cents(r.paid)-cents(r.forgiven),cents(r.closingPrincipal));
}
function exactAnnual(a,b){
 const r=b.lastBudget?.receipt;assert.ok(r);assert.equal(r.ownerId,a.id);assert.equal(r.year,b.currentYear);assert.equal(cents(r.openingCredits),cents(a.credits));assert.equal(cents(r.closingCredits),cents(b.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((n,l)=>n+cents(l.amount),0),cents(r.closingCredits));annual++;
 const d=getCreditRecovery(b),cr=d.lastAnnual;
 if(cr?.year===b.currentYear){assert.equal(cr.owner,b.id);assert.equal(cents(cr.openingPrincipal)+cents(cr.issued)-cents(cr.paid)-cents(cr.forgiven),cents(cr.closingPrincipal));assert.equal(cents(cr.closingPrincipal),cents(d.principal));}
 return r;
}
function settle(s,c,rng){
 for(let i=0;i<10&&s.alive;i++){
  if(s.pendingTurningPoint){const p=s.pendingTurningPoint,z=resolveTurningPointChoice(s,p.choices[0].id,c);if(z.state===s)break;s=z.state;continue;}
  if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}
  if(s.pendingEventId){const ev=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent,choices=[...(ev?.choices??[])].sort((a,b)=>Number(/decline|avoid|observe|stay|continue/i.test(b.id))-Number(/decline|avoid|observe|stay|continue/i.test(a.id)));let changed=false;
   for(const ch of choices){const r=resolveEventChoice(s,ch.id,c,rng);if(r.success||!r.state.pendingEventId){s=r.state;changed=true;break;}}if(changed)continue;}
  break;
 }
 return s;
}
function borrow(s,offer){
 const q=quoteTakeLoan(s,offer.offer.id);assert.ok(q.eligible,q.reason);
 const x=takeLoan(s,offer.offer.id,q);assert.ok(x.success,x.message);const n=x.state,d=getCreditRecovery(n);exactCredit(s,n,d.lastAction);issued++;
 const repeat=takeLoan(n,offer.offer.id,q);assert.equal(repeat.success,false);assert.equal(repeat.state,n);stale++;
 return {state:n,id:d.loans.at(-1).loanId,quote:q};
}
try{
 for(const [i,[era,mode]] of eras.flatMap(e=>modes.map(m=>[e,m])).entries()){
  const c=buildCatalogForEra(era),seed=113100+i,rng=makeSeededRng(seed);Math.random=makeSeededRng(197113100+i);
  const life=era==='reign_of_empire'?createCharacter(c,buildReplayLaunchOptions('survivor',987+i,mode)):createCharacter(c,{name:'Low-resource ordinary '+i,eraId:era,startingAge:18,homeworld:'Coruscant',speciesId:'human',factionId:'independent_civilian',sandboxRules:{difficulty:mode}},rng);
  let s=life;const offer=getLoanOffersForCharacter(s).find(o=>o.eligible&&!o.offer.isSyndicate);
  if(!offer){rows.push({era,mode,seed,eligible:false,reason:getLoanOffersForCharacter(s).map(o=>o.reasons)});continue;}
  // Actual first issuance, exact voluntary pay, stale old quote rejected even
  // if another same-offer note is validly opened later under a new serial.
  const first=borrow(s,offer),paidQuote=quoteRepayLoan(first.state,first.id,'full');assert.ok(paidQuote.eligible,paidQuote.reason);
  const repaid=repayLoan(first.state,first.id,'full',paidQuote);assert.ok(repaid.success,repaid.message);exactCredit(first.state,repaid.state,getCreditRecovery(repaid.state).lastAction);paid++;
  assert.equal(cents(repaid.state.credits),cents(s.credits));assert.equal(getCreditRecovery(repaid.state).principal,0);
  const staleBorrow=takeLoan(repaid.state,offer.offer.id,first.quote);assert.equal(staleBorrow.success,false);assert.equal(staleBorrow.state,repaid.state);stale++;
  let secondOffer=getLoanOffersForCharacter(repaid.state).find(o=>o.eligible&&o.offer.id===offer.offer.id);
  if(secondOffer){const second=borrow(repaid.state,secondOffer);assert.notEqual(first.id,second.id);const old=repayLoan(second.state,first.id,'full',paidQuote);assert.equal(old.success,false);assert.equal(old.state,second.state);stale++;s=second.state;}
  else s=first.state; // independent genuine issuance branch, no extra cash from round trip.
  const immediate=getBankruptcyQuote(s,c);assert.equal(immediate.allowed,false,'same-year financed default denied');
  assert.equal(fileGalacticBankruptcy(s,immediate,c).ok,false);immediateDenied++;
  // Actual low-income passage: no new borrowing, no synthetic debt/balance.
  const initialLoan=getCreditRecovery(s).principal;let seasoned=0,performed=false,reason=null;
  for(let t=0;t<8&&s.alive;t++){
   s=settle(s,c,rng);if(!s.alive)break;
   const q=getBankruptcyQuote(s,c);
   if(q.allowed){
    const b=s,res=fileGalacticBankruptcy(s,q,c);assert.ok(res.ok,res.message);s=res.state;performed=true;restructured++;
    exactCredit(b,s,getCreditRecovery(s).lastAction);
    assert.equal(s.credits,q.closingCredits);assert.ok(s.credits<=b.credits);assert.ok(q.remainingPrincipal>0&&q.forgiven>0);
    assert.equal(cents(q.totalDebt),cents(q.cashContribution)+cents(q.forgiven)+cents(q.remainingPrincipal));
    const duplicate=fileGalacticBankruptcy(s,q,c);assert.equal(duplicate.ok,false);assert.equal(duplicate.state,s);stale++;
    const loaded=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(loaded);assert.equal(loaded.credits,s.credits);assert.equal(getCreditRecovery(loaded).principal,getCreditRecovery(s).principal);s=loaded;break;
   }
   reason=q.reason;if(s.pendingTransitionId||s.pendingEventId||s.pendingTurningPoint||s.pendingCareerMilestoneId||s.frontier?.pendingTransit||s.worldStory?.pendingArrival)break;
   const forecast=getAnnualEconomyBreakdown(s,c,true);const n=ageUpYear(s,c,rng);if(n===s)break;exactAnnual(s,n);s=n;seasoned++;
   if(getCreditRecovery(s).principal>0&&s.credits>=0&&s.credits<getCreditRecovery(s).protectedReserve)protectedCount++;
  }
  const beforeRecovery=s.credits,startPrincipal=getCreditRecovery(s).principal;
  // Once eligible, actual lawful work and ordinary collection / voluntary payment.
  for(let t=0;t<8&&s.alive&&getCreditRecovery(s).principal>0;t++){
   s=settle(s,c,rng);if(!s.alive)break;
   if(s.pendingTransitionId||s.pendingEventId||s.pendingTurningPoint||s.pendingCareerMilestoneId||s.frontier?.pendingTransit||s.worldStory?.pendingArrival)break;
   if(!s.currentJobId){const job=c.jobs.filter(j=>j.rankTier===1&&j.faction==='independent_civilian'&&checkJobEligibility(s,j,c).eligible).sort((a,b)=>b.salary-a.salary)[0];if(job){const hire=applyForJob(s,job.id,c);if(hire.success)s=hire.state;}}
   for(let k=0;k<2&&s.actionsRemaining>0;k++){const op=getAvailableJobOperations(s,c).find(o=>o.riskTier==='routine');if(!op)break;const r=executeJobOperation(s,op.id,c,rng);if(!r.success)break;s=r.state;}
   for(const note of getCreditRecovery(s).loans){const q=quoteRepayLoan(s,note.loanId,'quarter');if(q.eligible&&q.closingCredits>=getCreditRecovery(s).protectedReserve){const b=s,p=repayLoan(s,note.loanId,'quarter',q);assert.ok(p.success);s=p.state;exactCredit(b,s,getCreditRecovery(s).lastAction);paid++;}}
   const n=ageUpYear(s,c,rng);if(n===s)break;exactAnnual(s,n);s=n;
  }
  if(getCreditRecovery(s).principal===0)recovered++;
  rows.push({era,mode,seed,eligible:true,initialLoan,seasoned,performed,restructureReason:performed?null:reason,beforeRecovery,startPrincipal,closing:s.credits,closingPrincipal:getCreditRecovery(s).principal,alive:s.alive});
 }
 // Separate controlled initial liquidity stress (only cash is overridden).
 // Genuine actual note, three annuals, actual partial workouts in each mode.
 const stress=[];
 for(const [i,mode] of modes.entries()){
  const c=buildCatalogForEra('old_republic');Math.random=makeSeededRng(197113001+i);
  let s={...createCharacter(c,{name:'Controlled low liquidity '+mode,eraId:'old_republic',startingYear:-3675,startingAge:28,homeworld:'Coruscant',speciesId:'human',factionId:'independent_civilian',sandboxRules:{difficulty:mode}},makeSeededRng(113001)),credits:0};
  const a=takeLoan(s,'igbc_citizen_loan',quoteTakeLoan(s,'igbc_citizen_loan'));assert.ok(a.success,a.message);exactCredit(s,a.state,getCreditRecovery(a.state).lastAction);s=a.state;
  for(let j=0;j<3;j++){const n=ageUpYear(s,c,()=>.97);assert.equal(n.currentYear,s.currentYear+1);exactAnnual(s,n);s=n;}
  assert.equal(getCreditRecovery(s).principal,5000);assert.ok(s.credits<0);const q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason);
  assert.equal(q.remainingPrincipal,{casual:2000,standard:2500,hard:3250,survival:3750}[mode]);const result=fileGalacticBankruptcy(s,q,c);assert.ok(result.ok,result.message);assert.equal(result.state.credits,s.credits);exactCredit(s,result.state,getCreditRecovery(result.state).lastAction);
  const loaded=migrateCharacterState(JSON.parse(JSON.stringify(result.state)),false);assert.ok(loaded);assert.equal(getCreditRecovery(loaded).principal,q.remainingPrincipal);assert.equal(getCreditRecovery(loaded).restructured,1);
  const d=fileGalacticBankruptcy(loaded,q,c);assert.equal(d.ok,false);assert.equal(d.state,loaded);
  stress.push({mode,openingSignedBalance:s.credits,forgiven:q.forgiven,remaining:q.remainingPrincipal,closingBalance:loaded.credits,actualYears:3});
 }
 assert.ok(issued>=4&&immediateDenied>=4&&stale>=4&&annual>0);
 // Emit real denominators, not a claim every start necessarily recovers.
 console.log(JSON.stringify({profiles:rows.length,eligible:rows.filter(x=>x.eligible).length,issued,paid,stale,annual,immediateDenied,restructured,recovered,protected:protectedCount,stress,rows}));
}finally{Date.now=oldNow;Math.random=oldRandom;}
