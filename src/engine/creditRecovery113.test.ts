import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState,applyForJob} from './engine';
import {creditDebt,creditTotal,forkCreditDebt} from './creditBook';
import {takeLoan,repayLoan,quoteTakeLoan,quoteRepayLoan,getCreditRecovery,quoteDebtCollections} from './creditSinks';
import {getBankruptcyQuote,fileGalacticBankruptcy} from './creditRestructure';
import {issueEmergencyWarBond,buildPreYearLedger} from './preYearLedger';
import {buyMarketAsset,getMarketPrice} from './simulation/markets';
import {buyOrLeaseProperty,REAL_ESTATE_LISTINGS} from './realEstateHousehold';
import {getBusinessTierFromJobId,quoteBusinessTransfer,transferBusinessCapital} from './businessEmpire';
import {checkJobEligibility} from './simulation/employment';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import type {CharacterState} from './types';
const c=buildCatalogForEra('old_republic');
type Mode='casual'|'standard'|'hard'|'survival';
function fresh(mode:Mode='standard',credits=0):CharacterState{
 // Explicit signed liquidity stress, no fabricated job or loan record.
 return {...createCharacter(c,{name:'Credit recovery test',eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{difficulty:mode}},makeSeededRng(113001)),credits};
}
function seasoned(mode:Mode='standard'){
 const a=takeLoan(fresh(mode),'igbc_citizen_loan');assert.ok(a.success,a.message);let s=a.state;
 for(let j=0;j<3;j++){const n=ageUpYear(s,c,()=>.97);assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.pendingEventId,null);assert.equal(n.pendingTransitionId,null);s=n;}
 assert.equal(creditTotal(creditDebt(s).activeLoans),5000);assert.equal(s.debtState!.activeLoans[0].yearsElapsed,3);assert.ok(s.credits<0);return s;
}
function reconcile(s:CharacterState,kind:'lastAction'|'lastAnnual'='lastAction'){
 const r=s.debtState!.creditBook![kind]!;assert.ok(r);
 assert.equal(r.openingCredits+r.cashIn-r.cashOut,r.closingCredits);
 assert.equal(r.openingPrincipal+r.issued-r.paid-r.forgiven,r.closingPrincipal);
 assert.equal(r.closingPrincipal,creditTotal(s.debtState!.activeLoans));
 return r;
}
test('fresh credit never becomes free bankruptcy cash; stale note identity and all current mandatory decisions reject',()=>{
 const s=fresh(),q=quoteTakeLoan(s,'igbc_citizen_loan');assert.ok(q.eligible);
 const a=takeLoan(s,'igbc_citizen_loan',q);assert.ok(a.success);assert.equal(a.state.credits,5000);reconcile(a.state);
 assert.equal(getBankruptcyQuote(a.state,c).allowed,false);assert.equal(fileGalacticBankruptcy(a.state,undefined,c).state,a.state);
 assert.equal(takeLoan(a.state,'igbc_citizen_loan',q).state,a.state);
 const id=a.state.debtState!.activeLoans[0].loanId,p=quoteRepayLoan(a.state,id,'full');
 const paid=repayLoan(a.state,id,'full',p);assert.ok(paid.success);assert.equal(paid.state.credits,0);reconcile(paid.state);
 const b=takeLoan(paid.state,'igbc_citizen_loan');assert.ok(b.success);assert.notEqual(b.state.debtState!.activeLoans[0].loanId,id);
 assert.equal(repayLoan(b.state,id,'full',p).state,b.state);assert.equal(takeLoan(paid.state,'igbc_citizen_loan',q).state,paid.state);
 const quarter=quoteRepayLoan(b.state,b.state.debtState!.activeLoans[0].loanId,'quarter');
 const part=repayLoan(b.state,quarter.loanId!,'quarter',quarter);assert.ok(part.success);
 assert.equal(repayLoan(part.state,quarter.loanId!,'quarter',quarter).state,part.state);
 for(const busy of [{...b.state,pendingEventId:'mandatory'},{...b.state,pendingTransitionId:'mandatory'}, {...b.state,pendingCareerMilestoneId:'mandatory'}]){
  assert.equal(takeLoan(busy,'hutt_syndicate_tab').state,busy);assert.equal(repayLoan(busy,busy.debtState!.activeLoans[0].loanId,'full').state,busy);assert.equal(fileGalacticBankruptcy(busy,undefined,c).state,busy);assert.equal(issueEmergencyWarBond(busy,c).state,busy);
 }
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(part.state)),false)!;assert.ok(loaded);
 assert.deepEqual(loaded.debtState!.creditBook,part.state.debtState!.creditBook);
 assert.deepEqual(loaded.debtState!.activeLoans,part.state.debtState!.activeLoans);
 const foreign={...part.state,id:'foreign'};
 assert.equal(takeLoan(foreign,'hutt_syndicate_tab').state,foreign);
});
test('all four difficulty modes use three actual annual years, preserve overdrafts, and partially restructure genuine regulated notes',()=>{
 for(const mode of ['casual','standard','hard','survival'] as const){
  let s=seasoned(mode);const q=getBankruptcyQuote(s,c),expected={casual:2000,standard:2500,hard:3250,survival:3750}[mode];
  assert.ok(q.allowed,q.reason??'');assert.equal(q.eligiblePrincipal,5000);assert.equal(q.cashContribution,0);assert.equal(q.remainingPrincipal,expected);assert.equal(q.forgiven,5000-expected);
  const invalid={...q,forgiven:5000};assert.equal(fileGalacticBankruptcy(s,invalid,c).state,s);
  const r=fileGalacticBankruptcy(s,q,c);assert.ok(r.ok,r.message);assert.equal(r.state.credits,s.credits);assert.equal(creditTotal(r.state.debtState!.activeLoans),expected);
  const receipt=reconcile(r.state);assert.equal(receipt.forgiven,5000-expected);assert.equal(receipt.cashOut,0);
  assert.equal(fileGalacticBankruptcy(r.state,q,c).state,r.state);assert.equal(getBankruptcyQuote(r.state,c).allowed,false);
  const plan=r.state.debtState!.activeLoans[0].restructure!;
  assert.equal(plan.graceUntil,s.currentYear+2);assert.ok(plan.annualRate<=.12);
  s=migrateCharacterState(JSON.parse(JSON.stringify(r.state)),false)!;assert.ok(s);assert.equal(s.debtState!.activeLoans[0].principalRemaining,expected);assert.deepEqual(s.debtState!.creditBook,r.state.debtState!.creditBook);
  assert.equal(quoteDebtCollections(s,s.currentYear+1,s.age+1,false,10000).principal,0);
  const forecast=getAnnualEconomyBreakdown(s,c,true).receipt;assert.equal(forecast.lines.some(l=>l.sourceId==='debt-principal'),false);
  const aged=ageUpYear(s,c,()=>.97);assert.equal(aged.currentYear,s.currentYear+1);assert.equal(aged.debtState!.activeLoans[0].principalRemaining,expected);
  const annual=reconcile(aged,'lastAnnual');assert.equal(annual.paid,0);assert.ok(annual.interestDebited!>0);
  const available=q.protectedReserve+100;
  assert.equal(quoteDebtCollections(aged,plan.graceUntil+1,aged.age+2,false,available).principal,100);
 }
});
test('emergency war bond exact terms, genuine legacy migration, stale and duplicate denial, fork route identity',()=>{
 const s=fresh('standard',250),q=buildPreYearLedger(s,c).warBond.quote;
 assert.ok(q.eligible,q.reason);const a=issueEmergencyWarBond(s,c,q);
 assert.ok(a.success,a.message);assert.equal(a.state.credits,1750);const note=a.state.debtState!.activeLoans[0];
 assert.equal(note.source,'emergency-war-bond');assert.equal(note.originalPrincipal,1800);assert.equal(note.annualInterestRate,.06);const receipt=reconcile(a.state);assert.equal(receipt.cashIn,1500);assert.equal(receipt.issued,1800);
 assert.equal(issueEmergencyWarBond(a.state,c,q).state,a.state);
 // Recreate exact historical format of this actual authored source.
 const legacy=structuredClone(a.state);delete legacy.debtState!.creditBook;
 const old=legacy.debtState!.activeLoans[0];old.loanId='warbond_'+old.takenYear+'_1';delete old.issuance;delete old.source;delete old.originalPrincipal;
 const loaded=migrateCharacterState(legacy,false)!;assert.ok(loaded);assert.equal(loaded.debtState!.activeLoans[0].source,'emergency-war-bond');assert.equal(loaded.debtState!.activeLoans[0].principalRemaining,1800);
 const branch={...a.state,timeline:{...a.state.timeline!,id:'credit-branch'}} as CharacterState;branch.debtState=forkCreditDebt(a.state,branch);
 assert.equal(creditDebt(branch).activeLoans[0].loanId,note.loanId);
 const original=quoteTakeLoan(a.state,'igbc_citizen_loan');assert.equal(takeLoan(branch,'igbc_citizen_loan',original).state,branch);
 const b=takeLoan(branch,'igbc_citizen_loan');assert.ok(b.success);assert.ok(b.state.debtState!.activeLoans[1].loanId.includes('credit-branch'));assert.notEqual(b.state.debtState!.activeLoans[1].loanId,note.loanId);
});
test('liquid holdings, non-primary deeds, fresh and cartel notes cannot be erased or seized by restructuring',()=>{
 const s=seasoned(),cash={...s,credits:5500};assert.equal(getBankruptcyQuote(cash,c).allowed,false);
 const security=c.life.galacticMarket!.find(x=>getMarketPrice(s,x)<=6000)!,shares=Math.floor(6000/getMarketPrice(s,security));
 assert.ok(shares>0);
 // Controlled cash endowment only; actual security purchase produces real owned holdings.
 const held=buyMarketAsset({...s,credits:6000},security.id,shares,c);assert.ok(held.success);
 const q=getBankruptcyQuote(held.state,c);assert.equal(q.allowed,false);assert.ok(q.liquidAssets>0);assert.equal(fileGalacticBankruptcy(held.state,q,c).state,held.state);
 const listings=[...REAL_ESTATE_LISTINGS].sort((a,b)=>a.purchasePrice-b.purchasePrice);
 let estate={...s,credits:listings[0].purchasePrice+listings[1].purchasePrice};
 const one=buyOrLeaseProperty(estate,listings[0].id,'owned');assert.ok(one.success);const two=buyOrLeaseProperty(one.state,listings[1].id,'owned');assert.ok(two.success);estate=two.state;
 const estateQuote=getBankruptcyQuote(estate,c);assert.ok(estateQuote.liquidAssets>0);const before=JSON.stringify(estate.realEstate);assert.equal(JSON.stringify(fileGalacticBankruptcy(estate,estateQuote,c).state.realEstate),before);
 const freshNote=takeLoan(s,'hutt_syndicate_tab');assert.ok(freshNote.success);
 assert.equal(getBankruptcyQuote(freshNote.state,c).allowed,false);
 const wrong=structuredClone(s);wrong.debtState!.activeLoans[0].annualInterestRate=.01;
 const restored=migrateCharacterState(wrong,false)!;assert.ok(restored);assert.ok(getCreditRecovery(restored).quarantined>0);assert.equal(takeLoan(restored,'hutt_syndicate_tab').state,restored);
});

test('actual returnable private charter capital counts, while operating/public funds are not a repayment source',()=>{
 const s={...seasoned(),credits:7000};
 const job=c.jobs.find(j=>getBusinessTierFromJobId(j.id)===1&&checkJobEligibility(s,j,c).eligible);assert.ok(job);
 const hire=applyForJob(s,job.id,c);assert.ok(hire.success,hire.message);
 const contribution=quoteBusinessTransfer(hire.state,c,'contribute',6000);assert.ok(contribution.eligible,contribution.reason);
 const funded=transferBusinessCapital(hire.state,c,'contribute',6000,contribution);assert.ok(funded.success);
 const current=funded.state,returnable=quoteBusinessTransfer(current,c,'return-capital',1);
 assert.ok(returnable.eligible,returnable.reason);
 const q=getBankruptcyQuote(current,c);assert.equal(q.liquidAssets,returnable.maxAmount);assert.equal(q.allowed,false);
 assert.equal(fileGalacticBankruptcy(current,q,c).state,current);
});
test('aged mixed cartel and regulated notes restructure only the actual regulated liability; malformed record cannot erase the other',()=>{
 const a=takeLoan(fresh(),'igbc_citizen_loan');assert.ok(a.success);
 const b=takeLoan(a.state,'hutt_syndicate_tab');assert.ok(b.success);
 let s=b.state;for(let i=0;i<3;i++){const n=ageUpYear(s,c,()=>.97);assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.pendingEventId,null);s=n;}
 // Controlled severe insolvency after three real years; both actual contracts remain.
 s={...s,credits:-741.25};
 const cartel=s.debtState!.activeLoans.find(l=>l.isSyndicate)!;
 const ordinary=s.debtState!.activeLoans.find(l=>!l.isSyndicate)!;
 assert.ok(cartel&&ordinary);
 const q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason??'');assert.equal(q.plans.length,1);assert.equal(q.plans[0].loanId,ordinary.loanId);
 const r=fileGalacticBankruptcy(s,q,c);assert.ok(r.ok,r.message);assert.equal(r.state.credits,s.credits);assert.deepEqual(r.state.debtState!.activeLoans.find(l=>l.loanId===cartel.loanId),cartel);reconcile(r.state);
 const malformed=structuredClone(s);malformed.debtState!.activeLoans.find(l=>l.loanId===cartel.loanId)!.annualInterestRate=.01;
 const restored=migrateCharacterState(malformed,false)!;assert.ok(restored);assert.equal(restored.debtState!.activeLoans.length,1);assert.equal(restored.debtState!.activeLoans[0].loanId,ordinary.loanId);
 assert.ok(getCreditRecovery(restored).quarantined>0);assert.equal(takeLoan(restored,'coronet_merchant_note').state,restored);
 const repay=repayLoan({...restored,credits:ordinary.principalRemaining},ordinary.loanId,'full');assert.ok(repay.success,repay.message);assert.equal(repay.state.debtState!.activeLoans.length,0);
});
