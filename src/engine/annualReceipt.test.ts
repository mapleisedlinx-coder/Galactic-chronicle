import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra,makeSeededRng } from './testCatalog';
import { ageUpYear,applyForJob,createCharacter,getAnnualEconomyBreakdown,migrateCharacterState,quoteHousingTierChange,selectHousingTier,takeLoan,repayLoan } from './engine';
import { creditPrecision, receiptTotal } from './annualReceipt';
import type { CharacterState,GameCatalog,AnnualHouseholdReceipt } from './types';

function life(c:GameCatalog,eraId:string,age=35,credits=-4000,seed=1):CharacterState {
 const s=createCharacter(c,{name:'Household QA',eraId,startingAge:age,speciesId:'human',factionId:'independent_civilian'},makeSeededRng(seed));
 return {...s,credits,housingTierId:'sector_apartment',relationships:[],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null};
}
function reconcile(r:AnnualHouseholdReceipt,s:CharacterState,end?:CharacterState) {
 assert.equal(r.ownerId,s.id);
 assert.equal(r.openingCredits,creditPrecision(s.credits));
 assert.equal(r.closingCredits,creditPrecision(r.openingCredits+receiptTotal(r.lines)));
 assert.ok(r.lines.every(line=>line.year===r.year&&line.owner==='household'&&line.sourceId.length&&line.reason.length&&Number.isFinite(line.amount)));
 if(end){assert.equal(r.year,end.currentYear);assert.equal(r.closingCredits,creditPrecision(end.credits),JSON.stringify(r.lines));}
}
test('negative opening balance stays negative and free housing recovery preserves debt; no fictitious rent savings or cash',()=>{
 const c=buildCatalogForEra('clone_wars'),s=life(c,'clone_wars');
 const original=JSON.stringify(s),forecast=getAnnualEconomyBreakdown(s,c,true);
 reconcile(forecast.receipt,s);
 assert.equal(JSON.stringify(s),original);
 assert.ok(forecast.receipt.lines.find(line=>line.sourceId==='housing-rent')!.amount<0);
 assert.ok(forecast.receipt.lines.find(line=>line.sourceId==='debt-interest')!.amount<0);
 const quote=quoteHousingTierChange(s,'spacer_berth',c);
 assert.ok(quote.eligible&&quote.deposit===0&&quote.projectedAnnualHousing===0);
 const move=selectHousingTier(s,'spacer_berth',c);assert.ok(move.success);assert.equal(move.state.credits,s.credits);
 const aged=ageUpYear(move.state,c,()=>.94);
 assert.ok(aged.credits<0);
 reconcile(aged.lastBudget!.receipt!,move.state,aged);
 assert.equal(aged.lastBudget!.receipt!.lines.some(line=>line.sourceId==='housing-rent'),false);
 const reload=migrateCharacterState(JSON.parse(JSON.stringify(aged)))!;
 assert.deepEqual(reload.lastBudget?.receipt,aged.lastBudget?.receipt);
 const tampered={...aged,lastBudget:{...aged.lastBudget!,receipt:{...aged.lastBudget!.receipt!,ownerId:'another-owner'}}};
 assert.equal(migrateCharacterState(JSON.parse(JSON.stringify(tampered)))?.lastBudget?.receipt,undefined);
 const badAmount={...aged,lastBudget:{...aged.lastBudget!,receipt:{...aged.lastBudget!.receipt!,closingCredits:100}}};
 assert.equal(migrateCharacterState(JSON.parse(JSON.stringify(badAmount)))?.lastBudget?.receipt,undefined);
});
test('documented lender principal and interest have distinct signed receipt sources and repayment cannot repeat',()=>{
 const c=buildCatalogForEra('old_republic'),opening=life(c,'old_republic',35,25000);
 const loan=takeLoan({...opening,factionRep:{...opening.factionRep,independent_civilian:55}},'igbc_citizen_loan');
 assert.ok(loan.success,loan.message);
 const active=loan.state.debtState!.activeLoans[0];
 // Actual two annual years on the same note, not impossible elapsed counters.
 let state=loan.state;
 for(let i=0;i<2;i++){const n=ageUpYear(state,c,()=>.94);assert.equal(n.currentYear,state.currentYear+1);assert.equal(n.pendingEventId,null);assert.equal(n.pendingTransitionId,null);state=n;}
 const forecast=getAnnualEconomyBreakdown(state,c,true).receipt;
 assert.equal(forecast.lines.find(l=>l.sourceId==='debt-principal')?.amount,-1250);
 assert.equal(forecast.lines.find(l=>l.sourceId==='debt-interest')?.amount,-600);
 const end=ageUpYear(state,c,()=>.94),receipt=end.lastBudget!.receipt!;
 reconcile(receipt,state,end);
 assert.equal(receipt.lines.find(l=>l.sourceId==='debt-principal')?.amount,-1250);
 assert.equal(receipt.lines.find(l=>l.sourceId==='debt-interest')?.amount,-600);
 assert.equal(end.debtState?.activeLoans[0]?.principalRemaining,3750);
 const paid=repayLoan({...end,credits:20000},active.loanId,'full');
 assert.ok(paid.success);assert.equal(paid.state.credits,16250);
 assert.equal(repayLoan(paid.state,active.loanId,'full').success,false);
});
test('300 targeted ages/credits across all 15 eras: forecast and actual reconcile, including lawful employment and debt',t=>{
 let turns=0,negative=0,wage=0,retired=0,revised=0;
 for(const era of BASE_CATALOG.eras){
  const c=buildCatalogForEra(era.id);
  for(let i=0;i<20;i++){
   const age=i%4===0?65:i%4===1?34:i%4===2?18:12;
   let s=life(c,era.id,age,i%2===0?-4500:1200,i+2);
   if(i%4===1){
    const job=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&!j.requirements.force?.requiredSensitive&&(j.requirements.minAge??18)<=34);
    if(job){const hire=applyForJob({...s,stats:{health:80,morale:80,intellect:80,combat:80,charisma:80},factionRep:{...s.factionRep,independent_civilian:80}},job.id,c);if(hire.success)s=hire.state;}
   }
   if(i%4===0){s={...s,retirement:{retiredYear:s.currentYear-2,retiredAge:63,formerJobTitle:"Former worker",formerFactionId:"independent_civilian",formerRankTier:4,totalYearsServed:20,annualPension:2000}};retired++;}
   const before=JSON.stringify(s),forecast=getAnnualEconomyBreakdown(s,c,true);
   assert.equal(JSON.stringify(s),before);reconcile(forecast.receipt,s);
   const end=ageUpYear(s,c,makeSeededRng(1234+i));
   assert.equal(end.currentYear,s.currentYear+1);
   const actual=end.lastBudget?.receipt;assert.ok(actual,`${era.id}/${i}`);reconcile(actual,s,end);
   assert.equal(creditPrecision(end.lastBudget!.actual),receiptTotal(actual.lines));
   if(s.credits<0)negative++;
   if(actual.lines.some(line=>line.sourceId==='salary'))wage++;
   if(actual.revised)revised++;
   turns++;
  }
 }
 assert.equal(turns,300);assert.equal(negative,150);assert.ok(wage>0);assert.equal(retired,75);
 t.diagnostic(`Reconciled ${turns} one-year targeted lives, ${negative} negative openings, ${wage} with wages, ${retired} senior retirement fixtures, ${revised} revised forecasts.`);
});
