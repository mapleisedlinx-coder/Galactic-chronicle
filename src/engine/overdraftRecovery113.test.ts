import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState,applyForJob,getAvailableJobOperations,executeJobOperation,getMinigamesForJob,applyMinigameOutcome,checkPromotionEligibility,promoteCharacter} from './engine';
import {creditDebt,creditMoney,creditRecoveryPolicy,forkCreditDebt,quoteOverdraftInterest} from './creditBook';
import {getCreditRecovery,takeLoan,getLoanOffersForCharacter} from './creditSinks';
import {fileGalacticBankruptcy,getBankruptcyQuote} from './creditRestructure';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {buyMarketAsset,getMarketPrice} from './simulation/markets';
import type {CharacterState} from './types';
const c=buildCatalogForEra('old_republic');
type Mode='casual'|'standard'|'hard'|'survival';
function opening(mode:Mode,credits=-1500){
  // Explicit initial cash stress only. Annual settlements and all note
  // transactions below use the actual game engine.
  return {...createCharacter(c,{name:'Overdraft recovery',eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{difficulty:mode}},makeSeededRng(113001)),credits};
}
function year(s:CharacterState){
 const f=getAnnualEconomyBreakdown(s,c,true).receipt, n=ageUpYear(s,c,()=>.97),r=n.lastBudget!.receipt!;
 assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.pendingEventId,null);assert.equal(n.pendingTransitionId,null);
 assert.equal(r.openingCredits,s.credits);assert.equal(r.closingCredits,n.credits);assert.equal(creditMoney(r.lines.reduce((v,l)=>v+l.amount,0)),creditMoney(r.closingCredits-r.openingCredits));
 assert.equal(f.lines.find(l=>l.sourceId==='debt-interest')?.amount??0,r.lines.find(l=>l.sourceId==='debt-interest')?.amount??0);
 return n;
}
function seasoned(mode:Mode,credits=-1500){
 let s=opening(mode,credits);
 for(let i=0;i<3;i++){assert.equal(getBankruptcyQuote(s,c).allowed,false);s=year(s);}
 assert.equal(getCreditRecovery(s).overdraftSeasonedYears,3);
 return s;
}
test('four difficulty policies discharge only documented seasoned negative liability; no spendable payout or new principal',()=>{
 for(const mode of ['casual','standard','hard','survival'] as const){
  const s=seasoned(mode);
  const q=getBankruptcyQuote(s,c),p=q.overdraftPlan!;
  assert.ok(q.allowed,q.reason??'');assert.ok(p);assert.equal(q.totalDebt,0);assert.equal(q.totalLiability,-s.credits);
  assert.equal(q.eligibleOverdraft,1500);assert.equal(q.overdraftDischarged,creditMoney(1500*creditRecoveryPolicy(mode).forgive));
  const changed=fileGalacticBankruptcy(s,q,c);
  assert.ok(changed.ok,changed.message);assert.ok(changed.state.credits<0);assert.equal(changed.state.credits,creditMoney(s.credits+q.overdraftDischarged));
  const r=changed.state.debtState!.creditBook!.lastAction!;assert.equal(r.cashIn,0);assert.equal(r.cashOut,0);assert.equal(r.overdraftDischarged,q.overdraftDischarged);assert.equal(r.openingPrincipal,0);assert.equal(r.closingPrincipal,0);assert.equal(r.forgiven,0);assert.equal(r.closingCredits,r.openingCredits+r.overdraftDischarged!);
  assert.equal(getBankruptcyQuote(changed.state,c).allowed,false);assert.equal(fileGalacticBankruptcy(changed.state,q,c).state,changed.state);
  assert.equal(getLoanOffersForCharacter(changed.state).find(l=>l.offer.id==='coronet_merchant_note')!.eligible,false);
  const loaded=migrateCharacterState(JSON.parse(JSON.stringify(changed.state)),false)!;assert.ok(loaded);assert.deepEqual(creditDebt(loaded).overdraft,changed.state.debtState!.overdraft);assert.equal(loaded.credits,changed.state.credits);
  assert.equal(getCreditRecovery(loaded).overdraftCoveredRemaining,p.protectedOverdraft);
  assert.equal(quoteOverdraftInterest(loaded,loaded.credits,loaded.currentYear+1,10000,9000),0);
  assert.equal(quoteOverdraftInterest(loaded,loaded.credits,loaded.currentYear+3,100,9000),Math.min(25,Math.round(p.protectedOverdraft*p.annualRate),p.annualInterestCap));
  assert.equal(quoteOverdraftInterest(loaded,loaded.credits,loaded.currentYear+3,-100,9000),0);
  const next=year(loaded);assert.equal(next.lastBudget!.receipt!.lines.find(l=>l.sourceId==='debt-interest')?.amount??0,0);
  assert.ok(getCreditRecovery(next).overdraftPlan);assert.ok(getCreditRecovery(next).overdraftCoveredRemaining<=p.protectedOverdraft);
 }
});
test('extreme real negative opening relief retains signed liability; protected interest does not consume scarce income',()=>{
 let s=seasoned('survival',-1638449);
 const q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason??'');assert.equal(q.eligibleOverdraft,1638449);
 const n=fileGalacticBankruptcy(s,q,c).state;
 assert.ok(n.credits<0);assert.ok(n.credits>s.credits);assert.equal(getCreditRecovery(n).principal,0);
  assert.ok(q.overdraftPlan);assert.equal(quoteOverdraftInterest(n,n.credits,n.currentYear+1,100000,99999999),0);
 assert.equal(quoteOverdraftInterest(n,n.credits,n.currentYear+3,1000,99999999),250);
 assert.equal(quoteOverdraftInterest(n,n.credits,n.currentYear+3,100000,99999999),450);
 assert.equal(quoteOverdraftInterest(n,n.credits-10000,n.currentYear+3,100000,99999999),1950);
 s=year(n);assert.equal(s.lastBudget!.receipt!.lines.find(l=>l.sourceId==='debt-interest')?.amount??0,0);
});
test('fresh spending, actual means, stale tickets, mandatory decision and imported evidence fail closed; branch preserves proof but not stale ticket',()=>{
 const s=seasoned('standard'),q=getBankruptcyQuote(s,c);assert.ok(q.allowed);
 const more={...s,credits:s.credits-10000};const newQuote=getBankruptcyQuote(more,c);
 assert.equal(newQuote.eligibleOverdraft,q.eligibleOverdraft);assert.equal(newQuote.overdraftDischarged,q.overdraftDischarged);assert.equal(newQuote.overdraftPlan!.protectedOverdraft,q.overdraftPlan!.protectedOverdraft);assert.equal(fileGalacticBankruptcy(more,q,c).state,more);
 const busy={...s,pendingEventId:'mandatory'};assert.equal(fileGalacticBankruptcy(busy,q,c).state,busy);
 const solvent={...s,credits:100};assert.equal(getBankruptcyQuote(solvent,c).allowed,false);
 const legacy=structuredClone(s);delete legacy.debtState!.overdraft;
 const loaded=migrateCharacterState(legacy,false)!;assert.equal(loaded.credits,s.credits);assert.equal(getBankruptcyQuote(loaded,c).allowed,false);
 const counterfeit=structuredClone(s);counterfeit.debtState!.overdraft!.years[2].closing=-999999;
 const rejected=migrateCharacterState(counterfeit,false)!;assert.equal(rejected.credits,s.credits);assert.equal(getBankruptcyQuote(rejected,c).allowed,false);
 const branch={...s,timeline:{...s.timeline!,id:'overdraft-other-branch'}} as CharacterState;branch.debtState=forkCreditDebt(s,branch);
 assert.equal(getCreditRecovery(branch).overdraftSeasonedYears,3);assert.equal(getBankruptcyQuote(branch,c).allowed,true);assert.equal(fileGalacticBankruptcy(branch,q,c).state,branch);
});
test('mixed genuine regulated note and signed overdraft discharge preserve separate source math',()=>{
 let s=opening('survival',-10000);const loan=takeLoan(s,'igbc_citizen_loan');assert.ok(loan.success);s=loan.state;
 for(let i=0;i<3;i++)s=year(s);
 const q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason??'');assert.equal(q.totalDebt,5000);assert.ok(q.overdraftDischarged>0);assert.equal(q.forgiven,1250);
 const a=fileGalacticBankruptcy(s,q,c);assert.ok(a.ok,a.message);
 const r=a.state.debtState!.creditBook!.lastAction!;assert.equal(r.closingPrincipal,3750);assert.equal(r.forgiven,1250);assert.equal(r.cashIn,0);assert.equal(r.cashOut,0);assert.equal(r.closingCredits,creditMoney(r.openingCredits+r.overdraftDischarged!));assert.equal(a.state.credits,r.closingCredits);
 const d=creditDebt(migrateCharacterState(JSON.parse(JSON.stringify(a.state)),false)!);assert.equal(d.activeLoans.length,1);assert.equal(d.activeLoans[0].principalRemaining,3750);assert.ok(d.overdraft?.plan);
});

test('Survival recovery from ordinary zero opening via actual work, lawful advancement and signed settlement',t=>{
 const oldRandom=Math.random,oldClock=Date.now;let logical=1700113001000;Math.random=makeSeededRng(197113001);Date.now=()=>logical++;
 try{let s=opening('survival',0);
 for(let i=0;i<4;i++)s=year(s);
 assert.ok(s.credits<0);assert.equal(getCreditRecovery(s).principal,0);
 const q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason??'');assert.ok(q.overdraftDischarged>0);
 const signedOpening=s.credits;s=fileGalacticBankruptcy(s,q,c).state;assert.equal(s.credits,signedOpening+q.overdraftDischarged);
 const hired=applyForJob(s,'or_ind_med_orderly',c);assert.ok(hired.success,hired.message);s=hired.state;
 let earned=0,worked=0,promoted=false;
 for(let i=0;i<10&&s.credits<0;i++){
  for(const op of getAvailableJobOperations(s,c)){if(!s.actionsRemaining)break;const before=s.credits,r=executeJobOperation(s,op.id,c,()=>.01);if(r.success){assert.ok(r.passed);s=r.state;earned+=s.credits-before;worked++;}}
  const job=c.jobs.find(j=>j.id===s.currentJobId)!;
  if(job&&s.actionsRemaining>0){const game=getMinigamesForJob(job,c)[0];if(game){const before=s.credits,r=applyMinigameOutcome(s,{mode:'job',id:game.id,title:game.title,won:true,score:96},c,()=>.01);if(r.success){s=r.state;earned+=s.credits-before;}}}
  const option=checkPromotionEligibility(s,c).options.find(o=>o.eligible);
  if(option){const result=promoteCharacter(s,c,option.targetJob.id);if(result.success){s=result.state;promoted=true;}}
  const previous=s;
  s=year(s);assert.equal(s.alive,true);assert.equal(getCreditRecovery(s).principal,0);
  assert.ok(s.lastBudget!.receipt!.lines.some(l=>l.sourceId==='salary'&&l.amount>0));
  if(previous.debtState!.overdraft!.coveredRemaining)assert.ok(getCreditRecovery(s).overdraftCoveredRemaining<=previous.debtState!.overdraft!.coveredRemaining);
 }
 assert.ok(worked>=10);assert.ok(earned>10000);assert.ok(promoted);assert.equal(s.currentJobId,'or_ind_med_orderly_b2');
 assert.ok(s.credits>=0);assert.equal(getCreditRecovery(s).overdraftCoveredRemaining,0);assert.equal(getCreditRecovery(s).overdraftPlan?.closedYear,s.currentYear);
 assert.equal(getBankruptcyQuote(s,c).allowed,false);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(s)),false)!;assert.equal(loaded.credits,s.credits);assert.equal(getCreditRecovery(loaded).overdraftPlan?.closedYear,s.currentYear);
 t.diagnostic('Actual Survival recovery: zero opening, four annual deficits to '+signedOpening+', documented partial discharge '+q.overdraftDischarged+', '+worked+' genuine work operations, earned work credits '+earned+', actual medical promotion, terminal recovered cash '+s.credits+' age '+s.age);
 }finally{Math.random=oldRandom;Date.now=oldClock;}
});

test('actual saleable market holdings prevent discharge of otherwise seasoned signed overdraft without seizure',()=>{
 let s=opening('standard',40000);
 const security=c.life.galacticMarket!.slice().sort((a,b)=>a.dividendYield-b.dividendYield)[0],price=getMarketPrice(s,security);
 const held=buyMarketAsset(s,security.id,Math.floor(40000/price),c);
 assert.ok(held.success,held.message);
 // Explicit signed cash stress only after the actual paid asset purchase.
 s={...held.state,credits:-1500};
 for(let i=0;i<3;i++)s=year(s);
 const q=getBankruptcyQuote(s,c);
 assert.equal(getCreditRecovery(s).overdraftSeasonedYears,3);assert.ok(q.eligibleOverdraft>0);assert.ok(q.liquidAssets>=q.totalLiability);
 assert.equal(q.allowed,false);assert.equal(fileGalacticBankruptcy(s,q,c).state,s);
 assert.ok((s.portfolio?.[security.id]?.shares??0)>0);
});
test('underage closing receipt cannot become one of three adult overdraft years on import',()=>{
 let s={...createCharacter(c,{name:'Age eligibility',eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:17,sandboxRules:{difficulty:'survival'}},makeSeededRng(113001)),credits:-1500};
 s=year(s);assert.equal(s.age,18);assert.equal(getCreditRecovery(s).overdraftSeasonedYears,0);
 const minor=s.lastBudget!.receipt!;
 s=year(s);s=year(s);assert.equal(s.age,20);assert.equal(getCreditRecovery(s).overdraftSeasonedYears,2);assert.equal(getBankruptcyQuote(s,c).allowed,false);
 const forged=structuredClone(s);forged.debtState!.overdraft!.years.unshift({year:minor.year,age:18,opening:minor.openingCredits,closing:minor.closingCredits});
 const restored=migrateCharacterState(forged,false)!;
 assert.equal(restored.credits,s.credits);assert.equal(getBankruptcyQuote(restored,c).allowed,false);
});
test('a later insolvency review requires the full five-year wait and new actual negative annual proof',()=>{
 let s=seasoned('survival',-100000),q=getBankruptcyQuote(s,c);assert.ok(q.allowed);
 s=fileGalacticBankruptcy(s,q,c).state;const firstYear=s.currentYear;
 for(let i=1;i<=5;i++){
  s=year(s);
  if(i<5)assert.equal(getBankruptcyQuote(s,c).allowed,false);
 }
 assert.equal(s.currentYear,firstYear+5);assert.equal(getCreditRecovery(s).overdraftSeasonedYears,3);
 q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason??'');assert.ok(q.overdraftDischarged>0);
 const applied=fileGalacticBankruptcy(s,q,c);assert.ok(applied.ok);assert.ok(applied.state.credits<0);assert.equal(applied.state.credits,s.credits+q.overdraftDischarged);
 assert.equal(getCreditRecovery(applied.state).overdraftSeasonedYears,0);assert.equal(applied.state.debtState!.creditBook!.lastRestructureYear,s.currentYear);
});
