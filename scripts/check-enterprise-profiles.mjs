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
import {fileGalacticBankruptcy} from '../src/engine/creditRestructure.ts';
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

import {activateWorld} from '../src/engine/livingWorld.ts';
import {worldMenu} from '../src/engine/worldActions.ts';
import * as enterprise from '../src/engine/businessEmpire.ts';
import {computeBusinessEmpireSnapshot,getBusinessTierFromJobId,runBusinessExpansionDrive,hireBusinessStaff,getBusinessGovernmentContractPreview,runBusinessGovernmentContract} from '../src/engine/businessEmpire.ts';
import {getAvailableJobOperations,executeJobOperation,getPromotionOptions,promoteCharacter} from '../src/engine/engine.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
import {readApexProof} from '../src/engine/governance/apexProof.ts';
import {lifeDecisionBusy} from '../src/engine/lifeAvailability.ts';
import {professionFor} from '../src/engine/lifePath.ts';
const modes=['casual','standard','hard','survival'],routes=['solo-enterprise','community-service','legacy-portfolio'];
const rows=[];let checks=0;
const source=(r,id)=>r.lines.filter(l=>l.sourceId===id).reduce((n,l)=>n+l.amount,0);
const eligible=(s,c,j)=>checkJobEligibility(s,j,c).eligible;
function assertOperatingReceipt(r,label){
 assert.ok(r&&Array.isArray(r.lines),label+' operating receipt');
 for(const k of ['openingCash','closingCash','openingArrears','closingArrears'])assert.ok(Number.isFinite(r[k])&&r[k]>=0,label+' finite signed books '+k);
 assert.equal(cents(r.openingCash)+r.lines.reduce((n,l)=>n+cents(l.cashDelta),0),cents(r.closingCash),label+' reserve reconciliation');
 assert.equal(cents(r.openingArrears)+r.lines.reduce((n,l)=>n+cents(l.arrearsDelta),0),cents(r.closingArrears),label+' arrears reconciliation');
 return r.lines.reduce((n,l)=>n+cents(l.householdDelta),0);
}
for(let i=start;i<start+count;i++){
 const cell=Math.floor(i/4),mode=modes[i%4],era=BASE_CATALOG.eras[Math.floor(cell/3)%15],route=routes[cell%3];
 const rng=makeSeededRng(108000+cell);Math.random=rng;let now=1701500000000+cell*100000;Date.now=()=>now++;
 let s=createCharacter(catalogs.get(era.id),{name:'Enterprise QA '+cell,eraId:era.id,speciesId:'human',factionId:'independent_civilian',forceSensitive:false,startingAge:25,sandboxRules:{difficulty:mode}},rng);
 if(route==='legacy-portfolio'&&!s.world)s=activateWorld(s);
 const record={case:i,mode,route,startEra:era.id,startingCredits:s.credits,firstJobAge:null,firstJob:null,businessFounded:false,legacyFirm:false,years:0,operatingLossYears:0,operatingLossTotal:0,ownerWages:0,companyDividends:0,worldIncome:0,passiveContribution:0,unassessedWorldYears:0,communityShifts:0,civicStaff:0,civicCoordinates:0,civicPublicSpent:0,civicPersonalSpent:0,civicReceipts:0,dutyPassed:0,promotions:0,maxTier:0,legacyActions:0,companyActions:0,capitalContributions:0,capitalReturned:0,enterpriseAnnualReceipts:0,forecastEnterpriseReceipts:0,exactEnterpriseMatches:0,enterpriseActionReceipts:0,companyCashEnd:0,companyArrearsEnd:0,tenders:0,tenderBids:0,tenderDeliveries:0,finalCash:null,finalDebt:null,finalEra:null,alive:null,revised:0};
 let interrupted=0;
 while(s.alive&&s.age<40){
  const label='case '+i+' '+route+' '+mode+' age '+s.age;
  s=settlePending(s,catalogs.get(s.eraId),rng,label);
  if(!s.alive)break;let c=catalogs.get(s.eraId);
  if(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.pendingTurningPoint||s.electionState?.pendingResolution){assert.ok(++interrupted<20,label);continue;}interrupted=0;
  if(!s.prison&&!lifeDecisionBusy(s)){
   if(!s.currentJobId){
    let candidates=getJobsForEra(c,s.eraId,'independent_civilian',s).filter(j=>j.rankTier===1);
    if(route==='solo-enterprise')candidates=candidates.filter(j=>getBusinessTierFromJobId(j.id)===1);
    else candidates=candidates.filter(j=>!getBusinessTierFromJobId(j.id)).sort((a,b)=>Number(professionFor(b)==='civic')*Number(route==='community-service')-Number(professionFor(a)==='civic')*Number(route==='community-service')||(a.riskLevel?.annualFatalityChance??0)-(b.riskLevel?.annualFatalityChance??0)||b.salary-a.salary);
    for(const j of candidates){if(!eligible(s,c,j))continue;const r=applyForJob(s,j.id,c);if(r.success){s=r.state;record.firstJobAge??=s.age;record.firstJob??=j.id;break;}}
   }
   const job=getJobById(c,s.currentJobId);
   if(job)record.maxTier=Math.max(record.maxTier,job.rankTier);
   if(route==='solo-enterprise'&&s.businessEmpire){
    record.businessFounded=true;
    // Real owner capital transfers only; retain a 2k household buffer.
    if(enterprise.quoteBusinessTransfer&&s.actionsRemaining>1&&s.credits>=3500&&(s.businessEmpire.treasury?.cash??0)<1500){
     const amount=Math.min(1500,Math.floor(s.credits-2000));const q=enterprise.quoteBusinessTransfer(s,c,'contribute',amount);
     if(q.eligible){const before=s,r=enterprise.transferBusinessCapital(s,c,'contribute',amount,q);assert.ok(r.success);s=r.state;assert.equal(cents(before.credits-s.credits),cents(amount));assert.equal(s.actionsRemaining,before.actionsRemaining-q.apCost);const book=s.businessEmpire.treasury;assert.equal(cents(book.cash-(before.businessEmpire.treasury?.cash??0)),cents(amount));const receipt=book.lastAction;assert.equal(assertOperatingReceipt(receipt,label+' capital contribution'),-cents(amount));record.enterpriseActionReceipts++;record.capitalContributions+=amount;}
    }
    if(s.actionsRemaining&&s.credits>=2500){const r=hireBusinessStaff(s,c);if(r.success){s=r.state;record.companyActions++;if(s.businessEmpire?.treasury?.lastAction){assertOperatingReceipt(s.businessEmpire.treasury.lastAction,label+' staff expense');record.enterpriseActionReceipts++;}}}
    if(s.actionsRemaining&&s.credits>=1500){const r=runBusinessExpansionDrive(s,c);if(r.success){s=r.state;record.companyActions++;if(s.businessEmpire?.treasury?.lastAction){assertOperatingReceipt(s.businessEmpire.treasury.lastAction,label+' expansion expense');record.enterpriseActionReceipts++;}}}
    if(s.actionsRemaining&&getBusinessGovernmentContractPreview(s,c).canFulfill){const q=getBusinessGovernmentContractPreview(s,c),before=s,r=runBusinessGovernmentContract(s,c,q);if(r.success){s=r.state;if(q.phase){assert.equal(s.credits,before.credits);const book=s.businessEmpire.treasury;assert.equal(cents(book.cash-(before.businessEmpire.treasury?.cash??0)),cents(q.phase==='bid'?-q.cost:q.payout));assert.equal(assertOperatingReceipt(book.lastAction,label+' tender'),0);record.enterpriseActionReceipts++;record[q.phase==='bid'?'tenderBids':'tenderDeliveries']++;}else assert.equal(s.credits-before.credits,q.payout);record.tenders++;}}
   }
   if(route==='community-service'&&s.actionsRemaining>1){const v=settlementView(s,c),q=['staff','coordinate','volunteer','start'].map(action=>v?.choices.find(x=>x.ticket.action===action&&!x.lock)).find(Boolean);if(q){const before=s,n=actSettlement(s,c,q.ticket);if(n!==before){assert.equal(n.credits,before.credits-q.credits);assert.equal(n.actionsRemaining,before.actionsRemaining-q.ap);record.communityShifts++;s=n;
     const current=settlementView(s,c),receipt=current?.book.projectReceipts?.[0];
     if(receipt&&receipt.year===s.currentYear&&receipt.owner===s.id&&receipt.action===q.ticket.action){assert.equal(receipt.planet,s.currentPlanetId);assert.equal(receipt.era,s.eraId);assert.equal(receipt.ap,q.ap);assert.equal(receipt.publicBefore-receipt.publicSpent,receipt.publicAfter);assert.equal(receipt.personalCredits,q.credits);record.civicPublicSpent+=receipt.publicSpent;record.civicPersonalSpent+=q.credits;record.civicReceipts++;
      if(q.ticket.action==='staff'||q.ticket.action==='coordinate'){assert.equal(receipt.jobId,before.currentJobId);assert.ok(receipt.employerId);record[q.ticket.action==='staff'?'civicStaff':'civicCoordinates']++;}
     }
     const budget=current?.record.project?.budget;if(budget)assert.equal(budget.initial+budget.allocated-budget.spent,budget.balance,label+' public project account');
    }}}
   if(route==='legacy-portfolio'&&s.actionsRemaining>1){
    const m=worldMenu(s,c,'Work'),q=m.options.find(o=>!o.locked&&o.id===(s.world?.firms.length?'land':'firm0')&&s.credits>=o.cost+1000);
    if(q){const r=m.perform(q.id);if(r.success){s=r.state;record.legacyActions++;}}
    record.legacyFirm||=!!s.world?.firms.length;
   }
   if(s.currentJobId&&s.actionsRemaining>0){let used=new Set();
    for(let n=0;n<2&&s.actionsRemaining>0;n++){const ops=getAvailableJobOperations(s,c);const op=ops.find(o=>!used.has(o.id));if(!op)break;used.add(op.id);const r=executeJobOperation(s,op.id,c,rng);if(r.success){s=r.state;if(r.passed)record.dutyPassed++;}}
    const target=getPromotionOptions(s,c).find(o=>o.eligible&&o.targetJob.rankTier>(job?.rankTier??0));
    if(target){const r=promoteCharacter(s,c,target.targetJob.id);if(r.success){s=r.state;record.promotions++;}}
   }
  }
  // Explicit promotion may open a real career milestone in this year.
  s=settlePending(s,c,rng,label);if(!s.alive)break;c=catalogs.get(s.eraId);
  if(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.pendingTurningPoint||s.electionState?.pendingResolution){assert.ok(++interrupted<20,label+' post-action decision');continue;}
  let operatingQuote;
  if(s.businessEmpire){const snap=computeBusinessEmpireSnapshot(s,c);assert.equal(snap.annualNetProfit-snap.annualOperatingLoss,snap.annualRevenue-snap.annualOperatingCost,label+' firm signed balance');if(snap.annualOperatingLoss){record.operatingLossYears++;record.operatingLossTotal+=snap.annualOperatingLoss;}
   if(snap.operatingReceipt){operatingQuote=snap.operatingReceipt;assert.equal(assertOperatingReceipt(operatingQuote,label+' forecast company'),cents(operatingQuote.ownerCompensation+operatingQuote.ownerDividend));record.forecastEnterpriseReceipts++;}
  }
  for(const p of Object.values(s.settlements?.worlds??{})){const b=p.project?.budget;if(b)assert.equal(b.initial+b.allocated-b.spent,b.balance,label+' opening public budget');}
  const q=getAnnualEconomyBreakdown(s,c,true);assertReceipt(q.receipt,s,s.currentYear+1,q.receipt.closingCredits,label+' forecast');
  const n=ageUpYear(s,c,rng);assert.equal(n.age,s.age+1,label);assert.equal(n.currentYear,s.currentYear+1,label);
  const r=n.lastBudget?.receipt;const net=assertReceipt(r,s,n.currentYear,n.credits,label+' actual');assert.equal(cents(n.lastBudget.actual),net);checks++;
  if(!r.revised)assert.equal(cents(q.receipt.closingCredits),cents(r.closingCredits),label+' unchanged forecast');else record.revised++;
  for(const p of Object.values(n.settlements?.worlds??{})){const b=p.project?.budget;if(b)assert.equal(b.initial+b.allocated-b.spent,b.balance,label+' closing public budget');}
  const treasury=n.businessEmpire?.treasury,enterpriseReceipt=treasury?.lastAnnual;
  if(enterpriseReceipt&&enterpriseReceipt.year===n.currentYear){assert.equal(assertOperatingReceipt(enterpriseReceipt,label+' settled company'),cents(enterpriseReceipt.ownerCompensation+enterpriseReceipt.ownerDividend));assert.equal(cents(enterpriseReceipt.closingCash),cents(treasury.cash));assert.equal(cents(enterpriseReceipt.closingArrears),cents(treasury.arrears));record.enterpriseAnnualReceipts++;
   assert.equal(cents(source(r,'business-dividend')),cents(enterpriseReceipt.ownerDividend),label+' actual company distribution');
   if(getBusinessTierFromJobId(s.currentJobId)>0&&s.currentJobId===n.currentJobId)assert.equal(cents(source(r,'salary')),cents(enterpriseReceipt.ownerCompensation),label+' actual owner pay');
   if(operatingQuote&&JSON.stringify(operatingQuote)===JSON.stringify(enterpriseReceipt))record.exactEnterpriseMatches++;
  }
  if(s.businessEmpire){record.ownerWages+=source(r,'salary');record.companyDividends+=source(r,'business-dividend');}
  const w=source(r,'world-income'),p=-source(r,'difficulty-passive-contribution');record.worldIncome+=w;record.passiveContribution+=p;
  if(['hard','survival'].includes(mode)&&w>8000&&p===0)record.unassessedWorldYears++;
  record.years++;s=n;
 }
 record.companyCashEnd=s.businessEmpire?.treasury?.cash??0;record.companyArrearsEnd=s.businessEmpire?.treasury?.arrears??0;record.finalCash=s.credits;record.finalDebt=debt(s);record.finalEra=s.eraId;record.alive=s.alive;rows.push(record);
 if(journal)fs.appendFileSync(journal,JSON.stringify(record)+'\n');
}
Math.random=nativeRandom;Date.now=nativeNow;
const groups={};for(const mode of modes)for(const route of routes){const list=rows.filter(r=>r.mode===mode&&r.route===route);if(!list.length)continue;groups[mode+'/'+route]={profiles:list.length,firstJobs:list.filter(r=>r.firstJob!==null).length,businessFounders:list.filter(r=>r.businessFounded).length,legacyFirm:list.filter(r=>r.legacyFirm).length,dutyPassed:list.reduce((n,r)=>n+r.dutyPassed,0),communityShifts:list.reduce((n,r)=>n+r.communityShifts,0),legacyActions:list.reduce((n,r)=>n+r.legacyActions,0),tenders:list.reduce((n,r)=>n+r.tenders,0),operatingLossYears:list.reduce((n,r)=>n+r.operatingLossYears,0),unassessedWorldYears:list.reduce((n,r)=>n+r.unassessedWorldYears,0),medianCash:list.map(r=>r.finalCash).sort((a,b)=>a-b)[Math.floor(list.length/2)]};}
const report={start,count,checks,groups,rows};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
