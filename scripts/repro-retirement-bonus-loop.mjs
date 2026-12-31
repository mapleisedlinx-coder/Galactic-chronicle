// Targeted economic cohorts. Run with node --import tsx scripts/check-economy-lifetimes.mjs
// --start=0 --count=300 [--out=/tmp/economy.json]. Exact ranges are independently shardable.
import {REAL_ESTATE_LISTINGS,quotePropertyAction,executePropertyAction,ensureRealEstateState,annualPropertyQuote} from '../src/engine/realEstateHousehold.ts';
import {quoteEducationEnrollment,enrollEducation,studyEducationYear} from '../src/engine/simulation/education.ts';
import {migrateCharacterState} from '../src/engine/simulation/saveGame.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,applyForJob,getJobsForEra} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
import {dismissPendingElectionResolution} from '../src/engine/elections.ts';
import {socialLock} from '../src/engine/closeTies.ts';
import {adoptFoundling,ADOPTION_COST} from '../src/engine/dynasty/parenthood.ts';
import {checkRetirementEligibility,retireFromCareer,endRetirement} from '../src/engine/simulation/retirement.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {getLoanOffersForCharacter,takeLoan,repayLoan,ensureDebtState} from '../src/engine/creditSinks.ts';
import {fileGalacticBankruptcy} from '../src/engine/personal/finances.ts';
import {familyBudgetQuote,setHouseholdPlan} from '../src/engine/lifePath.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {getJobById} from '../src/engine/catalogIndex.ts';
import {trainOnce} from '../src/engine/training.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',300)),out=arg('out',null),journal=arg('journal',null),difficulty=arg('difficulty','mixed');
assert.ok(['mixed','casual','standard','hard','survival'].includes(difficulty),'valid difficulty');
assert.ok(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0);
const cohorts=['low-credit','retirement','household'];
const diffs=['casual','standard','hard','survival'];
const evidence={loans:0,repay:0,leases:0,buys:0,terminations:0,staleDenials:0,education:0,study:0,roundtrips:0,anomalies:[],outcomes:[]};
const catalogs=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
const yearsByEra=new Map(BASE_CATALOG.eras.map(e=>[e.id,e.costOfLivingBase??1200]));
const cents=x=>Math.round(x*100);
const money=x=>Number(x.toFixed(2));
const debt=s=>ensureDebtState(s).activeLoans.reduce((sum,l)=>sum+l.principalRemaining,0);
const nativeRandom=Math.random,nativeNow=Date.now;
function assertReceipt(receipt,s,year,closing,label){
 assert.ok(receipt,label+' missing receipt');
 assert.equal(receipt.ownerId,s.id,label+' owner');
 assert.equal(receipt.year,year,label+' year');
 assert.equal(cents(receipt.openingCredits),cents(s.credits),label+' opening');
 assert.ok(Number.isFinite(receipt.closingCredits),label+' finite closing');
 assert.equal(cents(receipt.closingCredits),cents(closing),label+' closing');
 assert.ok(Array.isArray(receipt.lines),label+' lines');
 assert.ok(typeof receipt.revised==='boolean');
 const sum=receipt.lines.reduce((n,l)=>{
  assert.equal(l.owner,'household',label+' owner type');assert.equal(l.year,year,label+' line year');
  assert.ok(l.sourceId&&l.reason&&Number.isFinite(l.amount),label+' line provenance');
  return n+cents(l.amount);
 },0);
 assert.equal(sum,cents(receipt.closingCredits)-cents(receipt.openingCredits),label+' exact cents reconciliation');
 return sum;
}
function settlePending(state,c,rng,label){
 let s=state;
 if(s.pendingTransitionId){
  const tr=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);
  assert.ok(tr,label+' unknown transition');
  const tc=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
  const route=getTransitionOutcomeForCharacter(tr,s,tc).choices[0];assert.ok(route,label+' route');
  s=resolveEraTransition(s,route.id,tc,rng).state;c=catalogs.get(s.eraId);
 }
 if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
 if(s.pendingTurningPoint){const p=s.pendingTurningPoint;s=resolveTurningPointChoice(s,p.choices[0].id,c).state;assert.ok(!s.pendingTurningPoint,label+' turning-point lock');}
 if(s.pendingCareerMilestoneId){const m=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);assert.ok(m,label+' unknown milestone');s=resolveCareerMilestone(s,m.choices[0].id,c).state;}
 for(let j=0;s.alive&&s.pendingEventId&&j<10;j++){
  const event=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
  assert.ok(event,label+' unknown event '+s.pendingEventId);
  let resolved=false;
  // Prefer neutral choices by title; otherwise try every actual allowed choice.
  const choices=[...event.choices].sort((a,b)=>Number(/decline|avoid|stay|observe|ignore|leave|refuse/i.test(b.id))-Number(/decline|avoid|stay|observe|ignore|leave|refuse/i.test(a.id)));
  for(const choice of choices){
   const r=resolveEventChoice(s,choice.id,c,rng);
   if(r.success||!r.state.pendingEventId){s=r.state;resolved=true;break;}
  }
  if(!resolved&&s.age<18){
   const r=resolveEventChoice(s,'age_safe_observe',c,rng);if(r.success){s=r.state;resolved=true;}
  }
  assert.ok(resolved,label+' blocked '+event.id);
 }
 if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
 if(s.worldStory?.pendingArrival&&s.alive&&!s.prison){
  for(const choice of getWorldArrivalView(s,c)?.choices??[]){const a=resolveCurrentWorldArrivalChoice(s,choice.id,c,rng);if(a.success){s=a.state;break;}}
 }
 return s;
}
const summary={policyVersion:2,difficulty,base:'run against current working tree; no synthetic jobs, retirement, child records or loans',start,count,completed:0,cohorts:Object.fromEntries(cohorts.map(c=>[c,{started:0,completed:0,adultReached:0,syntheticCashExposures:0,goalsReached:0,negativeYears:0,negativeLives:0,years:0,forecastChecks:0,receiptChecks:0,revisedYears:0,earningsYears:0,employmentLives:0,loanLives:0,loanRepayments:0,loanClearedWithoutBankruptcy:0,bankruptcies:0,overdraftRecovered:0,netDebtRecovered:0,openingNegativeYears:0,pensionYears:0,pensionTotal:0,adoptions:0,householdYears:0,householdSpending:0,housingYears:0,downsizing:0,sourceTotals:{},finalBalances:[],finalDebts:[],purchasingPower:[],reachAges:[],eraStarts:{},finalAges:[]}]))};
const rows=[];
try{
for(let i=start;i<start+count;i++){
 const cohort=cohorts[i%3],era=BASE_CATALOG.eras[Math.floor(i/4)%BASE_CATALOG.eras.length],mode=diffs[i%4],tot=summary.cohorts[cohort];
 const rng=makeSeededRng(29777600+i);Math.random=rng;let time=1700000000000+i*1000000;Date.now=()=>time++;
 const initialCatalog=catalogs.get(era.id);
 let s=createCharacter(initialCatalog,{name:'Economy '+i,eraId:era.id,speciesId:'human',startingAge:28,forceSensitive:false,factionId:'independent_civilian',sandboxRules:{difficulty:mode}},rng);
 const record={case:i,mode,cohort,startEra:era.id,adultReached:false,syntheticCash:null,employed:false,negativeYears:0,overdraftRecovered:false,netDebtRecovered:false,openingNegativeYears:0,loanOpened:false,loanRepayments:0,loanClearedWithoutBankruptcy:false,bankruptcy:false,pensionYears:0,pensionTotal:0,retiredAge:null,adoptedAge:null,parentAge:null,householdYears:0,householdSpending:0,housingYears:0,downsizing:0,revisedYears:0,years:0,forecastChecks:0,receiptChecks:0,earningsYears:0,minBalance:s.credits,goalsReached:false,goalAge:null};
 tot.started++;tot.eraStarts[era.id]=(tot.eraStarts[era.id]??0)+1;
 let interrupted=0,negativeRun=0;
 while(s.alive&&s.age<84){
  const label='case '+i+' '+cohort+' age '+s.age+' '+s.eraId;
  s=settlePending(s,catalogs.get(s.eraId),rng,label);
  if(!s.alive)break;
  const c=catalogs.get(s.eraId);
  if(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.pendingTurningPoint||s.electionState?.pendingResolution){assert.ok(++interrupted<20,label+' repeated interruption');continue;}interrupted=0;
  if(s.age>=18&&!record.adultReached){
   record.adultReached=true;
   // Controlled liquidity stress injection (not an earned organic outcome).
   // No new entitlement, job, retirement, child, loan or asset is injected.
   if(i%10===0){record.syntheticCash={age:s.age,before:s.credits,after:-741.25};s={...s,credits:-741.25};record.minBalance=Math.min(record.minBalance,s.credits);}
  }
  if(s.age>=18&&!s.prison){
   if(!s.retirement&&!s.currentJobId&&!socialLock(s)){
    const available=[...getJobsForEra(c,s.eraId,s.factionId,s),...getJobsForEra(c,s.eraId,'independent_civilian',s)]
      .filter(j=>j.rankTier===1)
      .sort((a,b)=>(a.riskLevel?.annualFatalityChance??0)-(b.riskLevel?.annualFatalityChance??0)||b.salary-a.salary||a.id.localeCompare(b.id));
    for(const job of available){
     if(!checkJobEligibility(s,job,c).eligible)continue;
     const hired=applyForJob(s,job.id,c);if(hired.success){s=hired.state;break;}
    }
    if(!s.currentJobId&&s.actionsRemaining>0){const t=trainOnce(s,c,'intellect',rng,0);if(t.step)s=t.state;}
   }
   if(s.currentJobId)record.employed=true;
   if(!s.retirement&&checkRetirementEligibility(s,c).eligible){
    const original=s;const r=retireFromCareer(s,c);assert.ok(r.success,label+' retirement eligibility');s=r.state;record.retiredAge=s.age;
    const steps=[{year:r.state.currentYear,age:r.state.age,service:checkRetirementEligibility(original,c).totalYearsServed,before:original.credits,after:r.state.credits,bonus:r.retirementBonus,pension:r.annualPension}];
    for(let i=0;i<4;i++){
      const resumed=endRetirement(s);const started=retireFromCareer(resumed,c);
      assert.ok(started.success,'same-year retire permitted');
      steps.push({year:started.state.currentYear,age:started.state.age,service:checkRetirementEligibility(resumed,c).totalYearsServed,before:resumed.credits,after:started.state.credits,bonus:started.retirementBonus,pension:started.annualPension,apBefore:resumed.actionsRemaining,apAfter:started.state.actionsRemaining});
      s=started.state;
    }
    console.log(JSON.stringify({label,job:original.currentJobId,steps},null,2));process.exit(0);
   }
   if(true){
    // One legal adoption, if childhood survives and the household can afford the documented fee.
    if(record.adoptedAge===null&&!socialLock(s)&&s.age>=22&&s.age<55&&s.credits>=ADOPTION_COST&&s.actionsRemaining>0&&!s.relationships.some(r=>r.isChild&&r.alive!==false)){
     const before=s,r=adoptFoundling(s,c,'Household child',rng);
     if(r.success){s=r.state;assert.equal(cents(s.credits),cents(before.credits-ADOPTION_COST));record.adoptedAge=s.age;}
    }
    if(familyBudgetQuote(s).children.length){
     if(record.parentAge===null)record.parentAge=s.age;
     if(!familyBudgetQuote(s).plan)s=setHouseholdPlan(s,'essentials');
     // Lease only with sufficient cushion; downsizing when liquidity is strained.
     if((s.housingTierId??'spacer_berth')==='spacer_berth'&&s.credits>=6000){const r=selectHousingTier(s,'sector_apartment',c);if(r.success)s=r.state;}
    }
   }
   if((s.housingTierId??'spacer_berth')!=='spacer_berth'&&s.credits<1000){
    const before=s,r=selectHousingTier(s,'spacer_berth',c);
    if(r.success){s=r.state;assert.equal(getHousingTierById(s.housingTierId).annualCost,0);assert.ok(s.credits>=before.credits);record.downsizing++;}
   }
   if(true){
    // Every second stress case attempts a real, legal low-principal non-syndicate loan once.
    if(!record.loanOpened&&s.credits<5000&&s.age>=18){
     const offer=getLoanOffersForCharacter(s).filter(o=>o.eligible&&!o.offer.isSyndicate).sort((a,b)=>a.offer.principal-b.offer.principal)[0];
     if(offer){const b=s,r=takeLoan(s,offer.offer.id);if(r.success){s=r.state;assert.equal(cents(s.credits-b.credits),cents(offer.offer.principal));record.loanOpened=true;evidence.loans++;}}
    }
    const beforeDebt=debt(s);
    for(const loan of ensureDebtState(s).activeLoans){
     if(s.credits>=loan.principalRemaining+1200){
      const r=repayLoan(s,loan.loanId,'full');if(r.success){s=r.state;record.loanRepayments++;evidence.repay++;}
     }else if(s.credits>=Math.ceil(loan.principalRemaining/4)+1500){
      const r=repayLoan(s,loan.loanId,'quarter');if(r.success){s=r.state;record.loanRepayments++;evidence.repay++;}
     }
    }
    if(record.loanOpened&&beforeDebt>0&&debt(s)===0&&!record.bankruptcy)record.loanClearedWithoutBankruptcy=true;
    if(negativeRun>=4&&!record.bankruptcy&&s.credits<0){
     const r=fileGalacticBankruptcy(s);if(r.ok){s=r.state;record.bankruptcy=true;}
    }
   }
  }

  if (!s.prison&&s.age%2===0) {
    const re=ensureRealEstateState(s);
    const kind=!record.leaseEver?'lease':!record.buyEver?'buy':null;
    if(kind&&s.credits>=5000){
      const q=REAL_ESTATE_LISTINGS.map(l=>quotePropertyAction(s,kind,l.id)).filter(q=>q.eligible&&q.cost+2500<=s.credits).sort((a,b)=>a.cost-b.cost)[0];
      if(q){
        const before=s,r=executePropertyAction(s,q);assert.ok(r.success,label+' property execute');
        s=r.state;assert.equal(cents(s.credits-before.credits),-cents(q.cost),label+' property exact debit');
        if(kind==='lease'){record.leaseEver=true;evidence.leases++;}else{record.buyEver=true;evidence.buys++;}
        const stale=executePropertyAction(s,q);if(!stale.success)evidence.staleDenials++;
        else evidence.anomalies.push({label,kind:'replay property quote succeeded',q});
      }
    }
    if(s.age>=40&&!record.saleEver&&re.properties.length){
      const target=re.properties[0];const q=quotePropertyAction(s,'sell',target.id);
      if(q.eligible){const before=s,r=executePropertyAction(s,q);assert.ok(r.success,label+' sale');
      s=r.state;assert.equal(cents(s.credits-before.credits),cents(q.proceeds-q.cost));record.saleEver=true;evidence.terminations++;}
    }
    if(s.age<50&&!record.schoolEver&&!s.activeEducation){
      for(const program of (c.life.educationPrograms??c.educationPrograms??[])){
        const q=quoteEducationEnrollment(s,program.id,c);
        if(!q.eligible)continue;
        const r=enrollEducation(s,program.id,c);if(r.success){s=r.state;record.schoolEver=true;evidence.education++;break;}
      }
    }
    if(s.activeEducation&&s.actionsRemaining>0){const r=studyEducationYear(s,c);if(r.success){s=r.state;evidence.study++;}}
  }
  if(s.age%7===0){
    const restored=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);
    assert.ok(restored,label+' restore valid');assert.equal(restored.credits,s.credits,label+' exact imported balance');
    assert.deepEqual(ensureRealEstateState(restored).properties,ensureRealEstateState(s).properties,label+' imported deed');
    assert.deepEqual(ensureDebtState(restored).activeLoans,ensureDebtState(s).activeLoans,label+' imported debts');
    s=restored;evidence.roundtrips++;
  }
  if(s.currentJobId)record.employed=true;
  const forecast=getAnnualEconomyBreakdown(s,c,true);
  assertReceipt(forecast.receipt,s,s.currentYear+1,forecast.receipt.closingCredits,label+' forecast');record.forecastChecks++;
  assert.equal(cents(forecast.net),cents(forecast.receipt.closingCredits)-cents(s.credits),label+' forecast net');
  const quote=familyBudgetQuote(s),before=s;if(s.credits<0)record.openingNegativeYears++;
  const next=ageUpYear(s,c,rng);
  assert.equal(next.age,s.age+1,label+' annual advancement');
  assert.equal(next.currentYear,s.currentYear+1,label+' calendar');
  assert.ok(next.age<=next.lifespanMax&&Object.values(next.stats).every(Number.isFinite),label+' finite life');
  const receipt=next.lastBudget?.receipt;
  const sum=assertReceipt(receipt,s,next.currentYear,next.credits,label+' actual');
  assert.equal(cents(next.lastBudget.actual),sum,label+' budget.actual');record.receiptChecks++;
  // Same-source comparison is sufficient for unchanged quote; changed source attribution can net to zero.
  if(!receipt.revised)assert.equal(cents(forecast.receipt.closingCredits),cents(receipt.closingCredits),label+' unchanged forecast');
  if(receipt.revised)record.revisedYears++;
  let pension=0,household=0,housing=0,earnings=0;
  for(const l of receipt.lines){
   tot.sourceTotals[l.sourceId]=money((tot.sourceTotals[l.sourceId]??0)+l.amount);
   if(l.sourceId==='pension')pension+=l.amount;
   if(l.sourceId==='salary'||l.sourceId==='wages')earnings+=l.amount;
   if(/child-care|household|custody|childcare|family-support|family-care/i.test(l.sourceId)&&l.amount<0)household-=l.amount;
   if(l.sourceId==='housing-rent'&&l.amount<0)housing-=l.amount;
  }
  if(pension>0){record.pensionYears++;record.pensionTotal+=pension;}
  if(earnings>0)record.earningsYears++;
  if(household>0&&quote.children.length){record.householdYears++;record.householdSpending+=household;}
  if(housing>0)record.housingYears++;
  if(next.credits<0){record.negativeYears++;negativeRun++;}else negativeRun=0;
  if(record.syntheticCash&&!record.overdraftRecovered&&next.credits>=0){record.overdraftRecovered=true;record.goalAge=next.age;}
  if(record.syntheticCash&&next.credits-debt(next)>=0)record.netDebtRecovered=true;
  if(cohort==='retirement'&&record.retiredAge!==null&&pension>0&&record.goalAge===null)record.goalAge=next.age;
  if(cohort==='household'&&record.parentAge!==null&&household>0&&record.goalAge===null)record.goalAge=next.age;
  record.minBalance=Math.min(record.minBalance,before.credits,next.credits);
  record.years++;s=next;
 }
 record.goalsReached=record.goalAge!==null;record.finalAge=s.age;record.finalEra=s.eraId;record.finalBalance=money(s.credits);record.finalDebt=money(debt(s));record.purchasingPower=money(s.credits/(yearsByEra.get(s.eraId)||1200));
 record.minBalance=money(record.minBalance);record.pensionTotal=money(record.pensionTotal);record.householdSpending=money(record.householdSpending);
 rows.push(record);if(journal)fs.appendFileSync(journal,JSON.stringify(record)+'\n');summary.completed++;tot.completed++;
 for(const [key,value] of Object.entries({
  adultReached:Number(record.adultReached),syntheticCashExposures:Number(!!record.syntheticCash),goalsReached:Number(record.goalsReached),negativeYears:record.negativeYears,negativeLives:Number(record.negativeYears>0),years:record.years,forecastChecks:record.forecastChecks,receiptChecks:record.receiptChecks,revisedYears:record.revisedYears,earningsYears:record.earningsYears,employmentLives:Number(record.employed),loanLives:Number(record.loanOpened),loanRepayments:record.loanRepayments,loanClearedWithoutBankruptcy:Number(record.loanClearedWithoutBankruptcy),bankruptcies:Number(record.bankruptcy),overdraftRecovered:Number(record.overdraftRecovered),netDebtRecovered:Number(record.netDebtRecovered),openingNegativeYears:record.openingNegativeYears,pensionYears:record.pensionYears,pensionTotal:record.pensionTotal,adoptions:Number(record.adoptedAge!==null),householdYears:record.householdYears,householdSpending:record.householdSpending,housingYears:record.housingYears,downsizing:record.downsizing
 }))tot[key]=money(tot[key]+value);
 tot.finalBalances.push(record.finalBalance);tot.finalDebts.push(record.finalDebt);tot.purchasingPower.push(record.purchasingPower);tot.finalAges.push(record.finalAge);if(record.goalAge!==null)tot.reachAges.push(record.goalAge);
 if((i-start+1)%10===0)console.error('Completed '+(i-start+1)+'/'+count+' from '+start);
}
}finally{Math.random=nativeRandom;Date.now=nativeNow;}
assert.equal(summary.completed,count);
const pct=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*p)]:null;
for(const t of Object.values(summary.cohorts)){
 t.distributions=Object.fromEntries(['finalBalances','finalDebts','purchasingPower','finalAges','reachAges'].map(k=>[k,{p10:pct(t[k],.1),median:pct(t[k],.5),p90:pct(t[k],.9)}]));
}
const report={summary,rows,evidence};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({summary,evidence},null,2));
