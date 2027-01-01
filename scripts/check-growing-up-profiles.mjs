// Targeted economic cohorts. Run with node --import tsx scripts/check-economy-lifetimes.mjs
// --start=0 --count=300 [--out=/tmp/economy.json]. Exact ranges are independently shardable.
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
import {fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
import {familyBudgetQuote,setHouseholdPlan} from '../src/engine/lifePath.ts';
import {selectHousingTier,getHousingTierById} from '../src/engine/everydayLife.ts';
import {checkJobEligibility} from '../src/engine/simulation/employment.ts';
import {getJobById} from '../src/engine/catalogIndex.ts';
import {trainOnce} from '../src/engine/training.ts';
const arg=(key,def)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
const start=Number(arg('start',0)),count=Number(arg('count',240)),out=arg('out',null),journal=arg('journal',null),difficulty=arg('difficulty','standard');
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

import {enrollEducation} from '../src/engine/engine.ts';
import * as education from '../src/engine/simulation/education.ts';
import {chooseSchoolFocus,chooseGraduation,schoolFocuses} from '../src/engine/lifePath.ts';
import {schoolOptions,study} from '../src/engine/fieldNotes.ts';
import {getJobMinimumAge} from '../src/engine/ageAndRoleGates.ts';
import {lifeDecisionBusy} from '../src/engine/lifeAvailability.ts';
import {tuitionQuote} from '../src/engine/sharedLife.ts';
const formative=fs.existsSync('src/engine/people/formative.ts')?await import('../src/engine/people/formative.ts'):null;
const modes=['casual','standard','hard','survival'],stages=[0,6,12,16],policies=['active','quiet','interrupt'];
const rows=[];
const summary={start,count,completed:0,windowTargetAge:23,receiptPairs:0,graduates:0,firstJobs:0,quiet:0,enrolled:0,interrupted:0,resumed:0,juvenileLocks:0,earlyDeaths:0,stageChoices:0,formativeOffered:0,formativeCompleted:0,formativeDeclined:0,formativeIgnored:0,recalls:0};
const applied=(r)=>r?.state??r;
for(let i=start;i<start+count;i++){
 const cell=Math.floor(i/4),mode=modes[i%4],era=BASE_CATALOG.eras[Math.floor(cell/4)%15],age=stages[cell%4],policy=policies[(Math.floor(cell/4)+cell%4)%3];
 const rng=makeSeededRng(107000+cell);Math.random=rng;let now=1701000000000+cell*100000;Date.now=()=>now++;
 let s=createCharacter(catalogs.get(era.id),{name:'Youth QA '+cell,eraId:era.id,speciesId:'human',factionId:'independent_civilian',forceSensitive:cell%2===0,startingAge:age,sandboxRules:{difficulty:mode}},rng);
 const record={case:i,cell,era:era.id,age,mode,policy,years:0,receiptPairs:0,firstJob:null,school:false,apprentice:false,enrolled:false,pause:false,resume:false,graduate:null,blockedJobs:0,stageChoices:0,paid:0,financialStress:null,formativeOffered:0,formativeCompleted:0,formativeDeclined:0,formativeIgnored:0,recalls:0,themes:{},finalAge:null,alive:null};
 const existingDegrees=new Set(s.completedEducationIds??[]);
 let stalls=0;
 while(s.alive&&s.age<23){
  const label='case '+i+' age '+s.age;
  s=settlePending(s,catalogs.get(s.eraId),rng,label);
  if(!s.alive)break;
  const c=catalogs.get(s.eraId);
  if(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.pendingTurningPoint||s.electionState?.pendingResolution){assert.ok(++stalls<20,label+' repeated interruption');continue;}stalls=0;
  if(!lifeDecisionBusy(s)&&policy!=='quiet'){
    if(s.age>=6&&s.age<=15&&!record.school){const next=chooseSchoolFocus(s,Object.keys(schoolFocuses)[cell%4],c);if(next!==s){s=next;record.school=true;record.stageChoices++;}}
    if(s.age>=12&&s.age<=15&&!record.apprentice){const opt=schoolOptions(s,c)[0];if(opt){const next=study(s,c,opt.id);if(next!==s){s=next;record.apprentice=true;record.stageChoices++;}}}
    if(s.age>=16&&s.age<=17)s=chooseGraduation(s,policy==='interrupt'?'reference':'scholarship');
    if(s.age>=16&&!record.enrolled&&!s.activeEducation){
      const p=c.life.educationPrograms?.filter(v=>s.age>=v.minAge&&!v.requiresForceSensitive&&!s.completedEducationIds?.includes(v.id)).sort((a,b)=>a.cost-b.cost)[0];
      if(p){const q=typeof education.quoteEducationEnrollment==='function'?education.quoteEducationEnrollment(s,p.id,c):tuitionQuote(s,p.cost),before=s,r=enrollEducation(s,p.id,c);if(r.success){s=r.state;record.enrolled=true;record.program=p.id;record.enrollAge=s.age;record.paid=money(before.credits-s.credits);assert.equal(record.paid,q.cost,label+' quoted tuition');if(q.apCost!==undefined)assert.equal(before.actionsRemaining-s.actionsRemaining,s.sandboxRules?.unlimitedActions?0:q.apCost,label+' quoted AP');record.stageChoices++;}}
    }
    // Adapter for interruption/re-entry, exact APIs supplied by education branch before final run.
    if(policy==='interrupt'&&s.activeEducation&&!record.pause&&s.age>=record.enrollAge&&typeof education.setEducationPaused==='function'){const r=education.setEducationPaused(s,true,c);if(r.success){assert.equal(r.state.credits,s.credits);s=r.state;record.pause=true;record.pauseAge=s.age;}}
    if(policy==='interrupt'&&record.pause&&!record.resume&&s.age>record.pauseAge&&typeof education.setEducationPaused==='function'){const r=education.setEducationPaused(s,false,c);if(r.success){assert.equal(r.state.credits,s.credits);s=r.state;record.resume=true;}}
    if(s.activeEducation&&typeof education.getEducationStatus==='function'&&typeof education.studyEducationYear==='function'){
      const status=education.getEducationStatus(s,c);if(status?.studyRequired&&!status.studiedThisYear&&!status.studyBlock&&!status.paused){const r=education.studyEducationYear(s,c);if(r.success){assert.equal(r.state.credits,s.credits,label+' paid once');assert.equal(s.actionsRemaining-r.state.actionsRemaining,s.sandboxRules?.unlimitedActions?0:1,label+' study AP');s=r.state;}}
    }
  }
  if(formative){const inv=formative.activeFormative(s,c);if(inv){
   record.formativeOffered++;assert.ok(s.relationships.some(r=>r.id===inv.actor.id&&r.alive!==false),label+' actual actor');assert.equal(inv.record.owner,s.id);
   assert.equal(formative.resolveFormative(s,c,inv.id+'/stale','engage'),s,label+' stale invitation');
   if(policy!=='quiet'||s.age%4===0){const opt=inv.choices.find(v=>v.id===(policy==='quiet'?'decline':policy==='interrupt'?'reflect':'engage')&&!v.lock)??inv.choices.find(v=>v.id==='reflect'&&!v.lock);if(opt){
    const before=s,next=formative.resolveFormative(s,c,inv.id,opt.id);assert.notEqual(next,s,label+' available option');assert.equal(next.credits,before.credits,label+' no income from story');assert.equal(next.promotionMerit,before.promotionMerit,label+' no merit from story');assert.equal(before.actionsRemaining-next.actionsRemaining,before.sandboxRules?.unlimitedActions?0:opt.ap,label+' quoted story AP');assert.equal(formative.resolveFormative(next,c,inv.id,opt.id),next,label+' no replay');s=next;
    if(inv.phase==='recall')record.recalls++;else if(opt.id==='decline')record.formativeDeclined++;else record.formativeCompleted++;record.themes[inv.record.theme]=(record.themes[inv.record.theme]??0)+1;
   }}
  }}
  if(s.age>=16&&!lifeDecisionBusy(s)&&!s.currentJobId){
    const jobs=getJobsForEra(c,s.eraId,s.factionId,s).filter(j=>j.rankTier===1&&getJobMinimumAge(j)<=s.age).sort((a,b)=>a.riskLevel.annualFatalityChance-b.riskLevel.annualFatalityChance||b.salary-a.salary||a.id.localeCompare(b.id));
    for(const job of jobs.slice(0,30)){const old=s,r=applyForJob(s,job.id,c);if(r.success){s=r.state;record.firstJob??={id:job.id,age:s.age,minAge:getJobMinimumAge(job)};assert.equal(s.currentJobId,job.id);break;}assert.equal(r.state,old);record.blockedJobs++;}
    if(!s.currentJobId&&s.actionsRemaining>0&&policy!=='quiet'){const r=trainOnce(s,c,'intellect',rng,0);if(r.step)s=r.state;}
  }
  if(policy==='interrupt'&&s.age===18&&!record.financialStress){record.financialStress={before:s.credits,after:-1500,controlled:true};s={...s,credits:-1500};}
  const forecast=getAnnualEconomyBreakdown(s,c,true);assertReceipt(forecast.receipt,s,s.currentYear+1,forecast.receipt.closingCredits,label+' quote');
  const before=s,studyBefore=typeof education.getEducationStatus==='function'?education.getEducationStatus(s,c):null,n=ageUpYear(s,c,rng);assert.equal(n.age,s.age+1,label+' ageup');assertReceipt(n.lastBudget?.receipt,before,n.currentYear,n.credits,label+' actual');
  if(studyBefore?.paused&&n.activeEducation)assert.equal(n.activeEducation.yearsRemaining,before.activeEducation.yearsRemaining,label+' paused study remains unchanged');
  for(const id of n.completedEducationIds??[]){if(!existingDegrees.has(id)){assert.equal(id,record.program,label+' only actual enrollment grants degree');existingDegrees.add(id);record.graduate=n.age;}}
  if(n.age<18){assert.equal(n.lastBudget.receipt.lines.some(l=>l.sourceId.startsWith('difficulty-')&&l.sourceId.includes('contribution')),false,label+' minor contribution');}
  assert.ok(new Set(n.completedEducationIds??[]).size===(n.completedEducationIds??[]).length,label+' duplicate credential');
  s=n;record.years++;record.receiptPairs++;
 }
 if(formative){const rec=formative.formativeRecords(s);assert.equal(new Set(rec.map(r=>r.year)).size,rec.length,'one formative record per year');record.formativeIgnored=rec.filter(r=>r.status==='ignored').length;assert.ok(rec.every(r=>r.owner===s.id&&r.age<=17),'bounded source record');}
 record.finalAge=s.age;record.alive=s.alive;record.finalCredits=s.credits;
 summary.completed++;summary.receiptPairs+=record.receiptPairs;summary.graduates+=Number(record.graduate!==null);summary.firstJobs+=Number(!!record.firstJob);summary.quiet+=Number(policy==='quiet');summary.enrolled+=Number(record.enrolled);summary.interrupted+=Number(record.pause);summary.resumed+=Number(record.resume);summary.earlyDeaths+=Number(!record.alive&&record.finalAge<23);summary.stageChoices+=record.stageChoices;for(const key of ['formativeOffered','formativeCompleted','formativeDeclined','formativeIgnored','recalls'])summary[key]+=record[key];rows.push(record);
 if(journal)fs.appendFileSync(journal,JSON.stringify(record)+'\n');
 if(summary.completed%10===0)console.error('Completed '+summary.completed+'/'+count+' from '+start);
}
Math.random=nativeRandom;Date.now=nativeNow;
const report={summary,rows};if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(summary,null,2));
