import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, applyForJob, resignFromJob, retireFromCareer, getBusinessEmpireAnnualDividend, getBusinessTierFromJobId, syncBusinessEmpireOnJobChange, checkJobEligibility } from './engine';
import { quoteBusinessExit, settleBusinessCareerExit } from './businessExit';
import { incarcerateCharacter } from './prisonAndCrime';
import type { CharacterState, OwnedVenueRecord } from './types';

const era=BASE_CATALOG.eras.find(e=>e.id==='age_of_rebellion')!;
const c=buildCatalogForEra(era.id);
const jobs=c.jobs.filter(j=>j.era.includes(era.id));
const solo=jobs.find(j=>getBusinessTierFromJobId(j.id)===1)!;
const tier4=jobs.find(j=>getBusinessTierFromJobId(j.id)===4)!;
const makeBase=()=>({...createCharacter(c,{name:'Exit Test',eraId:era.id,speciesId:era.speciesPool[0].id,
  factionId:'independent_civilian',startingAge:30,sandboxRules:{difficulty:'standard',startingAge:30}},()=>.42),
  age:32,credits:100000,peakCredits:100000,currentPlanetId:'coruscant',actionsRemaining:5});
const founder=()=>{const r=applyForJob(makeBase(),solo.id,c);assert.equal(r.success,true,r.message);return r.state;};
function mature():CharacterState {
  const s=founder();
  return {...s,currentYear:s.currentYear+5,age:s.age+5,yearsInCurrentJob:5};
}
function otherJob(s:CharacterState) {
  const job=jobs.find(j=>!getBusinessTierFromJobId(j.id)&&j.rankTier===1&&checkJobEligibility(s,j,c).eligible);
  assert.ok(job);return job;
}
const personal:OwnedVenueRecord={id:'personal',name:'Personal tavern',typeId:'spaceport_cantina',planet:'Naboo',
  planetId:'naboo',baseAnnualProfit:1150,securityTier:1,operatingPolicy:'legitimate'};
test('Changing careers sells the firm at quoted net value and retains personal assets',()=>{
  const s=mature();
  const corporate:OwnedVenueRecord={...personal,id:'corp',planet:'Coruscant',planetId:'coruscant',companyOwned:true};
  const state={...s,promotionMerit:92,ownedVenues:[personal,corporate],debtState:{activeLoans:[{loanId:'1',offerId:'igbc_citizen_loan' as const,lenderName:'Bank',title:'Personal loan',principalRemaining:2000,annualInterestRate:.05,takenYear:s.currentYear,yearsElapsed:0,isSyndicate:false,totalPaid:0}],totalSectorTaxPaid:0,totalDebtInterestPaid:0,totalCreditsLostToSinks:0}};
  const q=quoteBusinessExit(state,c)!;
  assert.ok(q.netProceeds>0);assert.equal(q.venues,1);
  const r=applyForJob(state,otherJob(state).id,c);
  assert.ok(r.success,r.message);
  assert.equal(r.state.credits,state.credits+q.netProceeds);
  assert.equal(r.state.businessEmpire,undefined);
  assert.equal(r.state.promotionMerit,0);
  assert.equal(getBusinessEmpireAnnualDividend(r.state,c),0);
  assert.deepEqual(r.state.ownedVenues,[personal]);
  assert.deepEqual(r.state.debtState,state.debtState);
  assert.match(r.state.chronicle[0].title,/Sold/);
  assert.equal(settleBusinessCareerExit(state,r.state,c),r.state);
});
test('Ineligible job offers leave the business untouched; promotions retain the company',()=>{
  const s=mature();
  const bad=applyForJob(s,'invalid_career',c);
  assert.equal(bad.success,false);assert.equal(bad.state,s);
  const promoted=syncBusinessEmpireOnJobChange({...s,currentJobId:tier4.id},c);
  assert.equal(promoted.businessEmpire?.foundedYear,s.businessEmpire?.foundedYear);
  assert.equal(settleBusinessCareerExit(s,promoted,c),promoted);
});
test('Founder stake, brokerage, distressed sale and recurring earnings determine the offer',()=>{
  const s=mature();
  const full=quoteBusinessExit(s,c)!;
  const partial=quoteBusinessExit({...s,businessEmpire:{...s.businessEmpire!,founderEquityPct:70}},c)!;
  assert.equal(partial.grossProceeds,Math.round(full.marketValue*.7));
  assert.equal(partial.transactionCosts,Math.round(partial.grossProceeds*.05));
  assert.equal(partial.netProceeds,partial.grossProceeds-partial.transactionCosts);
  const forced=quoteBusinessExit(s,c,'forced exit')!;
  assert.ok(forced.netProceeds<full.netProceeds);
});
test('Fresh company has no free goodwill payout, and a new firm must start at Tier 1',()=>{
  let s=founder();
  const original=s.credits;
  for(let i=0;i<5;i++){
    const q=quoteBusinessExit(s,c,'resignation')!;assert.equal(q.netProceeds,0);
    s=resignFromJob(s,c);assert.equal(s.businessEmpire,undefined);assert.equal(s.credits,original);
    const reopened=applyForJob({...s,highestRankTier:20},solo.id,c);
    assert.equal(reopened.success,true);s=reopened.state;
    assert.equal(s.businessEmpire?.peakTier,1);
    assert.equal(checkJobEligibility(s,tier4,c).eligible,false);
  }
  const unemployed=resignFromJob(s,c);
  assert.equal(checkJobEligibility({...unemployed,highestRankTier:20},tier4,c).eligible,false);
});
test('Retiring or losing career to incarceration settles exactly once, while death retains estate company',()=>{
  const s={...mature(),age:70};
  const retirement=retireFromCareer(s,c);
  assert.equal(retirement.success,true);
  assert.equal(retirement.state.businessEmpire,undefined);
  assert.equal(retirement.state.credits,s.credits+retirement.retirementBonus+quoteBusinessExit(s,c,'retirement')!.netProceeds);
  const incarcerated=incarcerateCharacter(s,2,'Test',c);
  assert.equal(incarcerated.businessEmpire,undefined);
  assert.equal(incarcerated.credits,s.credits+quoteBusinessExit(s,c,'forced exit')!.netProceeds);
  const dead={...s,alive:false,currentJobId:null};
  assert.equal(settleBusinessCareerExit(s,dead,c),dead);
});
test('A validated 16-year-old solo founder can sell, but a young child cannot trigger a sale',()=>{
  const s=founder();
  assert.ok(quoteBusinessExit({...s,age:16},c));
  const child={...s,age:2}, after={...child,currentJobId:null};
  assert.equal(quoteBusinessExit(child,c),null);
  assert.equal(settleBusinessCareerExit(child,after,c),after);
});
