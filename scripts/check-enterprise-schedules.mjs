// 10.8 matched adult economic windows; not complete lives. Run with node --import tsx scripts/check-enterprise-profiles.mjs
// --start=0 --count=180 [--out=/tmp/economy.json]. Exact ranges are independently shardable.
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
import {checkRetirementEligibility,retireFromCareer} from '../src/engine/simulation/retirement.ts';
import {getAnnualEconomyBreakdown} from '../src/engine/simulation/annualEconomy.ts';
import {getLoanOffersForCharacter,takeLoan,repayLoan,ensureDebtState} from '../src/engine/creditSinks.ts';
import {fileGalacticBankruptcy} from '../src/engine/personal/finances.ts';
import {familyBudgetQuote,setHouseholdPlan} from '../src/engine/lifePath.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {getJobById} from '../src/engine/catalogIndex.ts';
import {trainOnce} from '../src/engine/training.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',180)),out=arg('out',null),journal=arg('journal',null),difficulty=arg('difficulty','standard');
assert.ok(['casual','standard','hard','survival'].includes(difficulty),'valid difficulty');
assert.ok(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(count)&&count>0);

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

import {careerWorkView,resolveCareerWork} from '../src/engine/careerWork/index.ts';
import {getAvailableJobOperations,executeJobOperation,getRequiredPlanetsForJob} from '../src/engine/engine.ts';
import {professionFor} from '../src/engine/lifePath.ts';
import {getBusinessTierFromJobId} from '../src/engine/businessEmpire.ts';
const rows=[];let checks=0;
const source=(r,id)=>r.lines.filter(l=>l.sourceId===id).reduce((n,l)=>n+l.amount,0);
for(const [ei,e] of BASE_CATALOG.eras.entries()){
 const c=catalogs.get(e.id);
 const jobs=getJobsForEra(c,e.id,'independent_civilian').filter(j=>j.rankTier===1&&!getBusinessTierFromJobId(j.id)&&['technical','medical','research','commerce'].includes(professionFor(j))&&!j.requirements.originId&&!j.requirements.species?.length);
 for(const mode of ['standard','hard','survival'])for(const active of [false,true]){
  const rng=makeSeededRng(108900+ei),label=e.id+'/'+mode+'/'+active;Math.random=rng;
  let s;
  for(const job of jobs){
   const base=createCharacter(c,{name:'Schedule QA',eraId:e.id,speciesId:'human',factionId:'independent_civilian',startingAge:30,startingYear:e.startYear+1,sandboxRules:{difficulty:mode}},rng);
   const fixture={...base,credits:10000,actionsRemaining:6,currentPlanetId:getRequiredPlanetsForJob(job,c)[0]?.id??base.currentPlanetId,stats:{...base.stats,health:100,morale:100,intellect:100,charisma:100,combat:100},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,90]))};
   if(!checkJobEligibility(fixture,job,c).eligible)continue;
   const r=applyForJob(fixture,job.id,c);if(r.success&&careerWorkView(r.state,c)?.choices.some(q=>q.id==='reduced'&&!q.lock)){s=r.state;break;}
  }
  if(!s){rows.push({era:e.id,mode,active,available:false});continue;}
  const job=s.currentJobId,full=getAnnualEconomyBreakdown(s,c,true).salary,v=careerWorkView(s,c);
  const reduced=resolveCareerWork(s,c,v.ticket,'reduced');assert.notEqual(reduced,s,label);assert.equal(reduced.actionsRemaining,s.actionsRemaining);assert.equal(reduced.credits,s.credits);assert.equal(careerWorkView(reduced,c).payFactor,.6);
  assert.ok(Math.abs(getAnnualEconomyBreakdown(reduced,c,true).salary-full*.6)<=1,label);s=reduced;
  let reviews=[],duties=0,years=0,changeReason=null;
  for(let y=0;s.alive&&y<4;y++){
   s=settlePending(s,catalogs.get(s.eraId),rng,label);if(!s.alive)break;
   const current=catalogs.get(s.eraId);
   if(s.currentJobId!==job){changeReason=s.careerWork?.separation??'other appointment change';break;}
   if(active&&s.actionsRemaining>0){const ops=getAvailableJobOperations(s,current);for(const o of ops){const r=executeJobOperation(s,o.id,current,()=>0);if(r.success&&r.passed){s=r.state;duties++;break;}}}
   const a=ageUpYear(s,current,()=>.97);assert.equal(a.currentYear,s.currentYear+1,label);const r=a.careerWork?.reviews.at(-1);
   if(r?.year===a.currentYear){assert.equal(r.paidSalary,source(a.lastBudget.receipt,'salary'));assert.equal(r.successful,r.proofCount>0);assert.ok(r.bonusAp===0||r.bonusAp===1);if(active)assert.equal(r.successful,true,label+' actual successful assigned work');else assert.equal(r.successful,false,label+' no fabricated proof');reviews.push(r);checks++;}
   s=a;years++;
   if(s.careerWork?.separation==='dismissed'){assert.equal(s.currentJobId,null);const blocked=careerWorkView(s,current)?.choices.find(x=>x.id==='reenter');if(blocked)assert.ok(blocked.lock);changeReason='dismissed';break;}
  }
  if(!active&&mode!=='standard'&&reviews.length>=3)assert.equal(s.careerWork?.separation,'dismissed',label+' unpaid effort review');
  if(mode==='standard'||active)assert.notEqual(s.careerWork?.separation,'dismissed',label);
  rows.push({era:e.id,mode,active,available:true,job,years,duties,reviewCount:reviews.length,successful:reviews.filter(r=>r.successful).length,missed:reviews.filter(r=>!r.successful).length,bonusAp:reviews.reduce((n,r)=>n+r.bonusAp,0),changeReason,endingJob:s.currentJobId,endingCash:s.credits});
 }
}
Math.random=nativeRandom;Date.now=nativeNow;
const report={profiles:rows.length,available:rows.filter(r=>r.available).length,checks,actualPaidReviews:rows.reduce((n,r)=>n+(r.reviewCount??0),0),activeGood:rows.filter(r=>r.active).reduce((n,r)=>n+(r.successful??0),0),passiveDismissed:rows.filter(r=>!r.active&&r.changeReason==='dismissed').length,bonusAp:rows.reduce((n,r)=>n+(r.bonusAp??0),0),rows};
console.log(JSON.stringify({...report,rows:undefined}));if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
