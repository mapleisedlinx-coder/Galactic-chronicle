// Independent 10.8 focused accounting contracts on explicitly controlled
// fixtures. All appointments/owner transfers/actions use public entry APIs;
// mature firm and economic shock fixtures are not earned full-life claims.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,getAnnualEconomyBreakdown,ageUpYear,getJobsForEra,migrateCharacterState,resignFromJob,continueAsChild} from '../src/engine/engine.ts';
import * as E from '../src/engine/businessEmpire.ts';
import {treasuryOf,treasuryNet,quoteCompanyOperations,applyCompanyOperations} from '../src/engine/businessTreasury.ts';
import {hardAnnualContributionBreakdown} from '../src/engine/difficulty.ts';
import {activateWorld} from '../src/engine/livingWorld.ts';
import {opening} from '../src/engine/regions.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {quoteBusinessExit} from '../src/engine/businessExit.ts';
import {adoptFoundling} from '../src/engine/dynasty/parenthood.ts';
import {calculateChildInheritance} from '../src/engine/dynasty/estate.ts';
const c=buildCatalogForEra('old_republic'),rows=[];
const cents=x=>Math.round(x*100);
const total=(r,key)=>r.lines.reduce((a,l)=>a+cents(l[key]??0),0);
const source=(r,id)=>r.lines.filter(l=>l.sourceId===id).reduce((a,l)=>a+l.amount,0);
function reconciled(r){
 assert.ok(r&&Array.isArray(r.lines));
 assert.equal(cents(r.openingCash)+total(r,'cashDelta'),cents(r.closingCash));
 assert.equal(cents(r.openingArrears)+total(r,'arrearsDelta'),cents(r.closingArrears));
 assert.ok(r.closingCash>=0&&r.closingArrears>=0);
 return total(r,'householdDelta');
}
let checks=0;
const no=(r,s)=>{assert.equal(r.success,false);assert.deepEqual(r.state,s);checks++};
for(const difficulty of ['casual','standard','hard','survival']){
 const seed=makeSeededRng(108808),base={...createCharacter(c,{name:'Enterprise QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',startingAge:30,sandboxRules:{difficulty}},seed),credits:50000,actionsRemaining:8};
 const t1=getJobsForEra(c,base.eraId).find(x=>E.getBusinessTierFromJobId(x.id)===1);
 const founder=applyForJob(base,t1.id,c);assert.ok(founder.success);
 const s=founder.state,empty=treasuryOf(s.businessEmpire);assert.equal(empty.cash,0);assert.equal(empty.arrears,0);
 const before=JSON.stringify(s),q=E.quoteBusinessTransfer(s,c,'contribute',1200);assert.ok(q.eligible,q.reason);
 const transfer=E.transferBusinessCapital(s,c,'contribute',1200,q);assert.ok(transfer.success,transfer.message);const a=transfer.state,book=treasuryOf(a.businessEmpire);
 assert.equal(JSON.stringify(s),before);assert.equal(a.credits,s.credits-1200);assert.equal(a.actionsRemaining,s.actionsRemaining-q.apCost);assert.equal(book.cash,empty.cash+1200);assert.equal(reconciled(book.lastAction),-120000);checks++;
 for(const bad of [{...s,alive:false},{...s,actionsRemaining:0},{...s,pendingEventId:'qa-pending'},{...s,id:'another-owner'},{...s,currentYear:s.currentYear+1},{...s,age:10}]){
  no(E.transferBusinessCapital(bad,c,'contribute',1200,q),bad);
 }
 no(E.transferBusinessCapital(s,c,'contribute',1200,{...q,amount:1201}),s);
 no(E.transferBusinessCapital(a,c,'contribute',1200,q),a);
 const initialReturn=E.quoteBusinessTransfer(a,c,'return-capital',1);
 if(initialReturn.eligible){const returned=E.transferBusinessCapital(a,c,'return-capital',1,initialReturn);assert.ok(returned.success);assert.equal(returned.state.credits,a.credits+1);assert.equal(treasuryOf(returned.state.businessEmpire).cash,book.cash-1);assert.equal(reconciled(treasuryOf(returned.state.businessEmpire).lastAction),100);checks++;}
 const saved=migrateCharacterState(JSON.parse(JSON.stringify(a)));assert.ok(saved);assert.deepEqual(treasuryOf(saved.businessEmpire),book);checks++;
 // Neither invalid quote nor zero-AP mutation is allowed to move a single credit.
 const malformed={...a,businessEmpire:{...a.businessEmpire,treasury:{...book,charterId:'foreign'}}};
 const rejected=migrateCharacterState(JSON.parse(JSON.stringify(malformed)));
 if(rejected?.businessEmpire)assert.equal(treasuryOf(rejected.businessEmpire).cash,0);
 checks++;
 // Test precise corporate accounting separately from life events with a negative
 // external operating shock and actual documented reserve.
 const outsidePayroll=quoteCompanyOperations(a.businessEmpire,a.currentYear+1,{revenue:100,ownerWageRevenue:100,operatingCost:100,managementTarget:500,ownerPayFactor:1,ownerActive:false,canDistribute:true,dividendRate:.55,equityPct:100});
 assert.equal(outsidePayroll.closingCash,700);assert.equal(outsidePayroll.closingArrears,0);assert.equal(outsidePayroll.ownerCompensation,0);assert.equal(reconciled(outsidePayroll),0);checks++;
 const flat=quoteCompanyOperations(a.businessEmpire,a.currentYear+1,{revenue:100,ownerWageRevenue:100,operatingCost:100,managementTarget:0,ownerPayFactor:1,ownerActive:true,canDistribute:false,dividendRate:.25,equityPct:100});
 const flatClosed=applyCompanyOperations(a.businessEmpire,flat);assert.equal(treasuryOf(flatClosed).cash,book.cash);
 const past={...flat,year:flat.year-1};assert.equal(applyCompanyOperations(flatClosed,past),flatClosed);checks++;
 const loss=quoteCompanyOperations(a.businessEmpire,a.currentYear+1,{revenue:100,ownerWageRevenue:100,operatingCost:2400,managementTarget:0,ownerPayFactor:1,ownerActive:true,canDistribute:true,dividendRate:.55,equityPct:100});
 assert.equal(reconciled(loss),0);assert.equal(loss.closingCash,0);assert.equal(loss.closingArrears,1100);assert.equal(loss.ownerCompensation,0);assert.equal(loss.ownerDividend,0);checks++;
 const closed=applyCompanyOperations(a.businessEmpire,loss);assert.equal(treasuryNet(closed),-1100);assert.equal(applyCompanyOperations(closed,loss),closed);checks++;
 const lossState={...a,age:a.age+1,currentYear:loss.year,actionsRemaining:8,businessEmpire:closed};
 const reserveQuote=E.quoteBusinessTransfer(lossState,c,'contribute',1500),fund=E.transferBusinessCapital(lossState,c,'contribute',1500,reserveQuote);assert.ok(fund.success,reserveQuote.reason);
 const repayQuote=E.quoteBusinessTransfer(fund.state,c,'pay-arrears',1100);assert.ok(repayQuote.eligible,repayQuote.reason);
 const repay=E.transferBusinessCapital(fund.state,c,'pay-arrears',1100,repayQuote);assert.ok(repay.success);const paidArrears=treasuryOf(repay.state.businessEmpire);
 assert.equal(repay.state.credits,fund.state.credits);assert.equal(paidArrears.cash,400);assert.equal(paidArrears.arrears,0);assert.equal(reconciled(paidArrears.lastAction),0);checks++;
 const recovered=quoteCompanyOperations(closed,a.currentYear+2,{revenue:3000,ownerWageRevenue:3000,operatingCost:800,managementTarget:250,ownerPayFactor:1,ownerActive:true,canDistribute:true,dividendRate:.25,equityPct:100});
 assert.equal(recovered.closingArrears,0);assert.equal(recovered.arrearsPaid,1100);assert.ok(recovered.ownerCompensation<=250);assert.equal(reconciled(recovered),cents(recovered.ownerCompensation+recovered.ownerDividend));checks++;
 // Real annual founder snapshot and household closing books; no outside company
 // cash is counted as personal income unless actually disbursed.
 const forecast=E.computeBusinessEmpireSnapshot(a,c),annual=forecast.operatingReceipt;assert.ok(annual);assert.equal(reconciled(annual),cents(annual.ownerCompensation+annual.ownerDividend));
 const household=getAnnualEconomyBreakdown(a,c,true).receipt;
 assert.equal(cents(source(household,'salary')),cents(annual.ownerCompensation));assert.equal(cents(source(household,'business-dividend')),cents(annual.ownerDividend));
 const aged=ageUpYear(a,c,()=>.97);assert.equal(aged.age,a.age+1);const settled=treasuryOf(aged.businessEmpire).lastAnnual;assert.ok(settled);reconciled(settled);
 assert.equal(cents(source(aged.lastBudget.receipt,'salary')),cents(settled.ownerCompensation));assert.equal(cents(source(aged.lastBudget.receipt,'business-dividend')),cents(settled.ownerDividend));checks++;
 // The actual contribution and annual reserve must survive a designated living
 // transfer. Child record comes from real adoption, not invented relationship.
 const withAdoption=adoptFoundling({...a,actionsRemaining:8},c,'Heir QA',seed);
 assert.ok(withAdoption.success,withAdoption.message);
 const parent=withAdoption.state,child=parent.relationships.find(r=>r.isChild&&r.alive!==false);assert.ok(child);
 const designated={...parent,designatedHeirId:child.id};
 const expected=calculateChildInheritance(designated,false,child.id);
 const heir=continueAsChild(designated,child.id,c,seed);assert.ok(heir.success,heir.message);
 assert.equal(heir.state.credits,expected.creditsShare);
 // Minors may inherit a holding, not an appointment or the right to manage it.
 assert.equal(heir.state.currentJobId,null);assert.equal(treasuryOf(heir.state.businessEmpire).cash,book.cash);assert.equal(treasuryOf(heir.state.businessEmpire).arrears,book.arrears);
 const denied=E.quoteBusinessTransfer(heir.state,c,'return-capital',10);assert.equal(denied.eligible,false);checks++;
 // Real tender reserves working capital at bid; delivery occurs in a later
 // actual year. Explicit Tier2 fixture tests contract, not organic promotion.
 const t2=getJobsForEra(c,base.eraId).find(x=>E.getBusinessTierFromJobId(x.id)===2);
 const tier2=E.syncBusinessEmpireOnJobChange({...a,currentJobId:t2.id,actionsRemaining:8},c);
 const initialBid=E.getBusinessGovernmentContractPreview(tier2,c);assert.equal(initialBid.phase,'bid');assert.ok(initialBid.canFulfill,initialBid.lockedReason);
 for(const bad of [{...tier2,pendingEventId:'qa-pending'},{...tier2,actionsRemaining:0},{...tier2,alive:false},{...tier2,id:'foreign-tender-owner'},{...tier2,currentPlanetId:'foreign-planet'}])no(E.runBusinessGovernmentContract(bad,c,initialBid),bad);
 no(E.runBusinessGovernmentContract(tier2,c,{...initialBid,payout:initialBid.payout+1}),tier2);
 const bid=E.runBusinessGovernmentContract(tier2,c,initialBid);assert.ok(bid.success,bid.message);const bidBook=treasuryOf(bid.state.businessEmpire);assert.equal(bid.state.credits,tier2.credits);assert.equal(bidBook.cash,treasuryOf(tier2.businessEmpire).cash-initialBid.cost);assert.equal(reconciled(bidBook.lastAction),0);assert.equal(bid.state.promotionMerit,tier2.promotionMerit??0);
 const tooEarly=E.getBusinessGovernmentContractPreview(bid.state,c);assert.equal(tooEarly.phase,'delivery');assert.equal(tooEarly.canFulfill,false);no(E.runBusinessGovernmentContract(bid.state,c,tooEarly),bid.state);
 // Calendar-only fixture isolates delivery contract from unrelated succession,
 // scenario, and event logic; actual annual close separately covered above.
 const due={...bid.state,age:bid.state.age+1,currentYear:bid.state.currentYear+1,actionsRemaining:8};
 const delivery=E.getBusinessGovernmentContractPreview(due,c);assert.equal(delivery.phase,'delivery');assert.ok(delivery.canFulfill,delivery.lockedReason);
 const paid=E.runBusinessGovernmentContract(due,c,delivery);assert.ok(paid.success,paid.message);assert.equal(paid.state.credits,due.credits);assert.equal(treasuryOf(paid.state.businessEmpire).cash,bidBook.cash+delivery.payout);assert.equal(reconciled(treasuryOf(paid.state.businessEmpire).lastAction),0);assert.equal(treasuryOf(paid.state.businessEmpire).tender,undefined);no(E.runBusinessGovernmentContract(paid.state,c,delivery),paid.state);checks++;
 // Sale includes documented reserve, not a duplicate cash credit after company exit.
 const exit=quoteBusinessExit(a,c,'resignation'),sold=resignFromJob(a,c);
 assert.ok(exit);assert.equal(sold.businessEmpire,undefined);assert.equal(cents(sold.credits-a.credits),cents(exit.netProceeds));checks++;
 // Controlled mature legacy portfolio must now pay the appropriate personal
 // high-income contribution in demanding modes; this is not a company treasury.
 const world=activateWorld({...base,id:'world-fixture-'+difficulty,credits:50000});
 const portfolio={...world,world:{...world.world,land:{[world.currentPlanetId]:5},role:0,rank:2,firms:[{kind:0,staff:8,product:4,sites:4,crisis:false,lastProfit:0}]}};
 const fq=getAnnualEconomyBreakdown(portfolio,c,true).receipt,actual=ageUpYear(portfolio,c,()=>.97).lastBudget.receipt;
 const tax=-source(fq,'difficulty-passive-contribution')||0,actualTax=-source(actual,'difficulty-passive-contribution')||0;
 assert.equal(tax,hardAnnualContributionBreakdown(portfolio,0,0,source(fq,'world-income'),portfolio.age+1,false).passive);
 assert.equal(actualTax,hardAnnualContributionBreakdown(portfolio,0,0,source(actual,'world-income'),portfolio.age+1,false).passive);
 if(difficulty==='hard'||difficulty==='survival')assert.ok(tax>0,'realized legacy income must not bypass demanding contribution');
 else assert.equal(tax,0);checks++;
 rows.push({difficulty,companyAnnual:{cash:annual.closingCash,arrears:annual.closingArrears,ownerCompensation:annual.ownerCompensation,ownerDividend:annual.ownerDividend},loss:loss.closingArrears,recovered:recovered.closingArrears,worldForecast:source(fq,'world-income'),worldActual:source(actual,'world-income'),passiveContribution:tax,actualPassiveContribution:actualTax,exit:exit.netProceeds});
}
console.log(JSON.stringify({checks,rows},null,2));if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({checks,rows},null,2)+'\n');
