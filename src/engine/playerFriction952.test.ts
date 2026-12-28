import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, applyForJob, getAnnualEconomyBreakdown, ageUpYear,
  computeBusinessEmpireSnapshot, getBusinessTierFromJobId, syncBusinessEmpireOnJobChange,
  getAvailableJobOperations, executeJobOperation } from './engine';
import { runQuickWorkOrStudy, runQuickSocialSpark } from './simulation/livingPulse';
import { getActionRepeatPreview, scaleRewardByMultiplier } from './actionPoints';
import type { CharacterState } from './types';
const era=BASE_CATALOG.eras.find(e=>e.id==='age_of_rebellion')!;
const c=buildCatalogForEra(era.id);
const getRole=(tier:number)=>c.jobs.find(j=>getBusinessTierFromJobId(j.id)===tier)!;
function founder():CharacterState{
  const s=createCharacter(c,{name:'Polish test',eraId:era.id,speciesId:era.speciesPool[0].id,
    startingAge:30,factionId:'independent_civilian',homeworld:'Coruscant'},()=>.42);
  const result=applyForJob({...s,age:30,currentPlanetId:'coruscant',credits:50000,actionsRemaining:8,maxActionsPerYear:8},getRole(1).id,c);
  assert.ok(result.success,result.message);return result.state;
}
test('owner compensation is funded from company receipts, already expensed before dividends, and matches household forecast',()=>{
  const solo=founder();
  for(const s of [solo,syncBusinessEmpireOnJobChange({...solo,currentJobId:getRole(4).id},c),{...solo,galactic_heat:95}]){
    const firm=computeBusinessEmpireSnapshot(s,c);
    assert.ok(firm.annualOwnerCompensation<=firm.managementCompensationTarget);
    assert.ok(firm.annualOwnerCompensation<=firm.annualOperatingCost);
    assert.equal(firm.annualOwnerCompensation,firm.annualManagementCompensation);
    assert.equal(firm.annualNetProfit-firm.annualOperatingLoss,firm.annualRevenue-firm.annualOperatingCost);
    assert.ok(firm.annualDividend<=firm.annualNetProfit);
    assert.equal(getAnnualEconomyBreakdown(s,c,true).salary,firm.annualOwnerCompensation);
  }
  const aged=ageUpYear(solo,c,()=>.95);
  assert.equal(aged.lastBudget?.expected,aged.lastBudget?.recurring);
  const inactive={...solo,currentJobId:null};
  assert.equal(computeBusinessEmpireSnapshot(inactive,c).annualOwnerCompensation,0);
  assert.equal(getAnnualEconomyBreakdown(inactive,c,true).salary,0);
});
test('Quick Work shares the current career routine and repeat AP ledger, with exact diminishing rewards',()=>{
  let s=founder();
  const op=getAvailableJobOperations(s,c).find(x=>x.riskTier==='routine')!;
  const direct=executeJobOperation(s,op.id,c,()=>0);
  const first=runQuickWorkOrStudy(s,c,()=>0);
  assert.ok(first.success);assert.equal(first.state.credits,direct.state.credits);
  assert.equal(first.state.promotionMerit,direct.state.promotionMerit);
  assert.equal(first.state.actionsRemaining,s.actionsRemaining-1);
  assert.match(first.message,/Solo Founder|Solo Counter/);assert.doesNotMatch(first.message,/Boss impressed/);
  for(const pct of [65,35,15]){
    const base=pct===65?first.state:s;
    const preview=getActionRepeatPreview(base,'job_op:'+op.id);assert.equal(preview.pct,pct);
    const r=runQuickWorkOrStudy(base,c,()=>0);
    assert.equal(r.state.credits-base.credits,scaleRewardByMultiplier(op.creditReward,preview.multiplier));
    assert.equal(r.state.promotionMerit!-(base.promotionMerit??0),scaleRewardByMultiplier(op.meritReward,preview.multiplier));
    s=r.state;
  }
  const blocked={...s,actionsRemaining:0};
  assert.equal(runQuickWorkOrStudy(blocked,c).state,blocked);
});
test('Social Spark records the actual visited world instead of birthplace',()=>{
  const s={...founder(),currentPlanetId:'naboo',relationships:[]};
  const r=runQuickSocialSpark(s,c,()=>.1);
  assert.ok(r.success);const newContact=r.state.relationships.at(-1)!;
  assert.equal(newContact.currentPlanetId,'naboo');assert.equal(newContact.currentHomeworld,'Naboo');
  assert.match(newContact.loreBio??'',/Naboo/);
});

test('known remote contacts receive a HoloNet call rather than a fabricated physical visit',()=>{
  const s={...founder(),currentPlanetId:'naboo',relationships:[{id:'offworld',name:'Lyra',role:'Friend',species:'Human',age:30,affinity:50,alive:true,currentPlanetId:'coruscant'}]};
  const r=runQuickSocialSpark(s,c,()=>.5,'offworld');
  assert.ok(r.success);assert.equal(r.state.actionsRemaining,s.actionsRemaining-1);
  const friend=r.state.relationships[0];assert.equal(friend.currentPlanetId,'coruscant');
  assert.equal(friend.closeTie,undefined);
  assert.equal(friend.affinity,58);
  assert.match(r.message,/HoloNet.*Coruscant/);
  assert.doesNotMatch(r.message,/ferry|spent time/);
});
