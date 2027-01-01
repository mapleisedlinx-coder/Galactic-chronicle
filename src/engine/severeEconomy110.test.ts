import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState,applyForJob,getAvailableJobOperations,executeJobOperation,getMinigamesForJob,applyMinigameOutcome,checkPromotionEligibility,promoteCharacter} from './engine';
import {creditDebt,creditMoney,creditRecoveryPolicy,quoteOverdraftInterest} from './creditBook';
import {getCreditRecovery,takeLoan,getLoanOffersForCharacter} from './creditSinks';
import {fileGalacticBankruptcy,getBankruptcyQuote} from './creditRestructure';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {buyOrLeaseProperty,sellOrTerminateProperty,propertySaleProceeds} from './realEstateHousehold';
import {deferPromotionReminder} from './simulation/promotionOffer';
import type {CharacterState} from './types';

const c=buildCatalogForEra('old_republic');
const modes=['casual','standard','hard','survival'] as const;
type Mode=typeof modes[number];
const cents=(n:number)=>Math.round(n*100);
const OLD_EXTREME_SIGNED_CASH=-23681979; // frozen 10.11 terminal case13606, not an organic current-version replay
function deterministic<T>(run:()=>T):T{
 const random=Math.random,now=Date.now;let logical=1711101001000;
 Math.random=makeSeededRng(197113001);Date.now=()=>logical++;
 try{return run();}finally{Math.random=random;Date.now=now;}
}
function fresh(mode:Mode,credits:number):CharacterState{
 const s=createCharacter(c,{name:'Severe recovery witness',eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{difficulty:mode}},makeSeededRng(113001));
 // Disclosed controlled liquidity checkpoint; no invented appointment, loan, deed, or repayment.
 return {...s,credits,peakCredits:Math.max(s.peakCredits,credits)};
}
function creditReceipt(before:CharacterState,after:CharacterState){
 const r=after.debtState!.creditBook!.lastAction!;
 assert.equal(r.owner,before.id);assert.equal(cents(r.openingCredits),cents(before.credits));assert.equal(cents(r.closingCredits),cents(after.credits));
 assert.equal(cents(r.openingCredits)+cents(r.cashIn)-cents(r.cashOut)+cents(r.overdraftDischarged??0),cents(r.closingCredits));
 assert.equal(cents(r.openingPrincipal)+cents(r.issued)-cents(r.paid)-cents(r.forgiven),cents(r.closingPrincipal));
 assert.equal(cents(r.closingPrincipal),cents(getCreditRecovery(after).principal));
 return r;
}
function ready(s:CharacterState):CharacterState{
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 assert.ok(s.alive&&!s.pendingEventId&&!s.pendingTransitionId&&!s.pendingCareerMilestoneId&&!s.pendingTurningPoint,'current ordinary annual is unobstructed; no pending decisions are discarded');
 return s;
}
function annual(s:CharacterState):CharacterState{
 s=ready(s);
 const forecast=getAnnualEconomyBreakdown(s,c,true).receipt;
 const n=ageUpYear(s,c,()=>.97),r=n.lastBudget!.receipt!;
 assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.age,s.age+1);assert.equal(n.id,s.id);assert.ok(n.alive);
 assert.equal(r.ownerId,s.id);assert.equal(r.year,n.currentYear);assert.equal(cents(r.openingCredits),cents(s.credits));assert.equal(cents(r.closingCredits),cents(n.credits));
 assert.equal(cents(r.openingCredits)+r.lines.reduce((sum,l)=>sum+cents(l.amount),0),cents(r.closingCredits));
 assert.equal(cents(forecast.lines.find(l=>l.sourceId==='debt-interest')?.amount??0),cents(r.lines.find(l=>l.sourceId==='debt-interest')?.amount??0));
 assert.ok(n.peakCredits>=Math.max(s.peakCredits,s.credits,n.credits));
 const note=n.debtState?.creditBook?.lastAnnual;
 if(note?.year===n.currentYear){
  assert.equal(note.owner,n.id);
  assert.equal(cents(note.openingPrincipal)+cents(note.issued)-cents(note.paid)-cents(note.forgiven),cents(note.closingPrincipal));
  assert.equal(cents(note.closingPrincipal),cents(getCreditRecovery(n).principal));
 }
 return ready(n);
}
function buy(s:CharacterState):CharacterState{
 const p=buyOrLeaseProperty(s,'outer_rim_hab_unit','owned');assert.ok(p.success,p.message);assert.ok(p.state.credits<s.credits);return p.state;
}
function hire(s:CharacterState):CharacterState{
 const h=applyForJob(s,'or_ind_med_orderly',c);assert.ok(h.success,h.message);assert.ok(h.state.currentJobId);return h.state;
}
function workYear(s:CharacterState):{state:CharacterState;operations:number;earned:number}{
 s=ready(s);let operations=0,earned=0;
 for(const op of getAvailableJobOperations(s,c)){
  if(!s.actionsRemaining)break;
  const before=s,done=executeJobOperation(s,op.id,c,()=>.01);
  if(!done.success)continue;
  s=done.state;operations++;earned+=s.credits-before.credits;
  assert.ok(s.actionsRemaining<=before.actionsRemaining);assert.ok(s.peakCredits>=Math.max(before.peakCredits,s.credits));
 }
 const job=c.jobs.find(j=>j.id===s.currentJobId);
 if(job&&s.actionsRemaining>0){
  const game=getMinigamesForJob(job,c)[0];
  if(game){const before=s,result=applyMinigameOutcome(s,{mode:'job',id:game.id,title:game.title,won:true,score:96},c,()=>.01);if(result.success){s=result.state;earned+=s.credits-before.credits;}}
 }
 const option=checkPromotionEligibility(s,c).options.find(o=>o.eligible);
 if(option){const promoted=promoteCharacter(s,c,option.targetJob.id);if(promoted.success)s=promoted.state;}
 s=annual(s);assert.ok(s.lastBudget!.receipt!.lines.some(l=>l.sourceId==='salary'&&l.amount>0));
 return {state:s,operations,earned};
}
function reload(s:CharacterState):CharacterState{
 const n=migrateCharacterState(JSON.parse(JSON.stringify(s)),false)!;assert.ok(n);assert.equal(n.id,s.id);assert.equal(n.credits,s.credits);assert.equal(n.peakCredits,s.peakCredits);
 assert.equal(getCreditRecovery(n).principal,getCreditRecovery(s).principal);
 assert.equal(getCreditRecovery(n).overdraftCoveredRemaining,getCreditRecovery(s).overdraftCoveredRemaining);
 return n;
}
test('current severe mixed debt/deed/work policy is bounded and strategically recoverable in all four modes',t=>{
 for(const mode of modes)deterministic(()=>{
  let s=buy(buy(fresh(mode,25000)));
  const primary=s.realEstate!.primaryPropertyId;assert.ok(primary);
  const spare=s.realEstate!.properties.find(p=>p.id!==primary)!;assert.ok(spare);
  const borrowed=takeLoan(s,'igbc_citizen_loan');assert.ok(borrowed.success,borrowed.message);creditReceipt(s,borrowed.state);
  // Start the stress cohort with actual owned deeds and an actual issued note.
  s={...borrowed.state,credits:-12000};
  for(let i=0;i<3;i++)s=annual(s);
  assert.ok(s.credits<0);assert.equal(getCreditRecovery(s).overdraftSeasonedYears,3);assert.equal(getCreditRecovery(s).principal,5000);
  const oldQuote=getBankruptcyQuote(s,c);
  assert.equal(cents(oldQuote.liquidAssets),cents(propertySaleProceeds(s.realEstate!.properties.find(p=>p.id===spare.id)!)));
  const sale=sellOrTerminateProperty(s,spare.id);assert.ok(sale.success,sale.message);
  assert.equal(cents(sale.state.credits-s.credits),cents(oldQuote.liquidAssets));assert.equal(sale.state.realEstate!.primaryPropertyId,primary);
  assert.equal(sale.state.realEstate!.properties.some(p=>p.id===spare.id),false);
  assert.equal(fileGalacticBankruptcy(sale.state,oldQuote,c).state,sale.state,'sale invalidates stale filing quote');
  s=sale.state;const q=getBankruptcyQuote(s,c);assert.ok(q.allowed,q.reason??'');assert.equal(q.liquidAssets,0);
  const filing=fileGalacticBankruptcy(s,q,c);assert.ok(filing.ok,filing.message);const receipt=creditReceipt(s,filing.state);
  assert.equal(receipt.cashIn,0);assert.equal(receipt.cashOut,0);assert.ok(receipt.forgiven>0);assert.ok(receipt.overdraftDischarged!>0);
  assert.ok(filing.state.credits<0);assert.equal(filing.state.credits,creditMoney(s.credits+q.overdraftDischarged));assert.equal(filing.state.realEstate!.primaryPropertyId,primary);
  assert.equal(fileGalacticBankruptcy(filing.state,q,c).state,filing.state);
  assert.equal(getLoanOffersForCharacter(filing.state).find(o=>o.offer.id==='coronet_merchant_note')!.eligible,false);
  const filed=filing.state.credits;s=hire(reload(filing.state));let operations=0,earned=0;
  for(let years=0;years<8&&s.credits<0;years++){const y=workYear(s);s=y.state;operations+=y.operations;earned+=y.earned;}
  assert.ok(operations>0&&earned>0,'actual work, not a cash injection');assert.ok(s.credits>filed,'bounded active recovery must improve signed balance');
  assert.equal(s.realEstate!.primaryPropertyId,primary);assert.ok(getCreditRecovery(s).principal<=q.remainingPrincipal);
  s=reload(s);t.diagnostic(mode+': actual sale '+oldQuote.liquidAssets+'; filed '+filed+'; work operations '+operations+'; earned '+earned+'; closing '+s.credits+'; remaining note '+getCreditRecovery(s).principal);
 });
});
test('actual worst historical signed opening is protected but not erased, with a second lawful review only after the cooldown',t=>{
 for(const mode of modes)deterministic(()=>{
  let s=fresh(mode,OLD_EXTREME_SIGNED_CASH);
  for(let i=0;i<3;i++)s=annual(s);
  const pre=s,quote=getBankruptcyQuote(s,c);assert.ok(quote.allowed,quote.reason??'');
  assert.equal(quote.eligibleOverdraft,-OLD_EXTREME_SIGNED_CASH);
  assert.equal(quote.overdraftDischarged,creditMoney(-OLD_EXTREME_SIGNED_CASH*creditRecoveryPolicy(mode).forgive));
  const filing=fileGalacticBankruptcy(s,quote,c);assert.ok(filing.ok,filing.message);
  const receipt=creditReceipt(s,filing.state);assert.equal(receipt.cashIn,0);assert.equal(receipt.cashOut,0);assert.equal(receipt.openingPrincipal,0);assert.equal(receipt.closingPrincipal,0);
  assert.ok(filing.state.credits<0);assert.equal(filing.state.credits,creditMoney(s.credits+quote.overdraftDischarged));
  const first=filing.state,plan=quote.overdraftPlan!;assert.ok(plan.protectedOverdraft>0);
  assert.equal(quoteOverdraftInterest(first,first.credits,first.currentYear+1,100000,99999999),0);
  assert.equal(quoteOverdraftInterest(first,first.credits,first.currentYear+3,100000,99999999),creditRecoveryPolicy(mode).overdraftCap);
  assert.equal(quoteOverdraftInterest(first,first.credits,first.currentYear+3,100,99999999),25);
  assert.equal(quoteOverdraftInterest(first,first.credits,first.currentYear+3,0,99999999),0);
  s=hire(reload(first));let operations=0,earned=0;
  for(let i=1;i<=6;i++){
   const y=workYear(s);s=y.state;operations+=y.operations;earned+=y.earned;
   assert.equal(getCreditRecovery(s).principal,0);assert.ok(s.credits<0,'bounded recovery does not magically erase extreme debt');
   if(i<5)assert.equal(getBankruptcyQuote(s,c).allowed,false);
  }
  assert.ok(operations>0&&earned>0);
  const later=getBankruptcyQuote(s,c);assert.ok(later.allowed,later.reason??'');assert.ok(later.overdraftDischarged>0);
  const second=fileGalacticBankruptcy(s,later,c);assert.ok(second.ok,second.message);creditReceipt(s,second.state);
  assert.ok(second.state.credits<0);assert.ok(second.state.credits>first.credits,'second verified filing and actual work improve the signed legacy shortfall over a bounded window');
  assert.equal(getBankruptcyQuote(second.state,c).allowed,false);assert.equal(getCreditRecovery(reload(second.state)).overdraftSeasonedYears,0);
  t.diagnostic(mode+': controlled opening '+OLD_EXTREME_SIGNED_CASH+'; three actual annuals '+pre.credits+'; first filed '+first.credits+'; six actual working years '+s.credits+'; second filed '+second.state.credits+'; actual operations '+operations+'; earned '+earned);
 });
});
test('actual deed sale records its intermediate positive wallet peak before same-year repurchase and annual settlement',()=>{
 deterministic(()=>{
  let s=buy(buy(fresh('standard',25000)));
  const primary=s.realEstate!.primaryPropertyId;assert.ok(primary);
  const spare=s.realEstate!.properties.find(p=>p.id!==primary)!;assert.ok(spare);
  // Disclosed later wallet checkpoint on genuinely purchased property; sale itself and subsequent spend are actual.
  s={...s,credits:24000,peakCredits:25000};
  const proceeds=propertySaleProceeds(spare);assert.ok(proceeds>1000);
  const sale=sellOrTerminateProperty(s,spare.id);assert.ok(sale.success,sale.message);
  const high=s.credits+proceeds;assert.ok(high>s.peakCredits);assert.equal(sale.state.credits,high);assert.equal(sale.state.peakCredits,high);
  assert.equal(sale.state.realEstate!.primaryPropertyId,primary);
  assert.equal(sellOrTerminateProperty(sale.state,spare.id).state,sale.state);
  const repurchase=buy(sale.state);assert.ok(repurchase.credits<high);assert.equal(repurchase.peakCredits,high);assert.equal(repurchase.currentYear,s.currentYear);
  const after=annual(repurchase);assert.ok(after.peakCredits>=high);assert.ok(reload(after).peakCredits>=high);
  const priorHigh=sellOrTerminateProperty({...s,peakCredits:90000},spare.id);assert.equal(priorHigh.state.peakCredits,90000);
  const signed=sellOrTerminateProperty({...s,credits:-12000},spare.id);assert.ok(signed.success);assert.equal(signed.state.credits,-12000+proceeds);assert.ok(signed.state.credits<0);assert.equal(signed.state.peakCredits,s.peakCredits);
 });
});
