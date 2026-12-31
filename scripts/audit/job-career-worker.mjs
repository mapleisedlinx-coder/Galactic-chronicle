// Actual career-through-end engine runner. Audit only, never shipped.
// Controlled synthetic prerequisites are recorded separately from actual hire,
// actual annual/appointment history and actual terminal result.
import assert from 'node:assert/strict';
import {BASE_CATALOG} from '../../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES} from '../../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,applyForJob,getAvailableJobOperations,executeJobOperation,applyMinigameOutcome,resolveEventChoice,getEventById,getTransitionOutcomeForCharacter,resolveEraTransition,resolveCareerMilestone,migrateCharacterState} from '../../src/engine/engine.ts';
import {checkJobEligibility,buildJobRequirementChecklist,getDirectJobBandDilemma} from '../../src/engine/simulation/employment.ts';
import {getBranchTargetIds,checkPromotionEligibility,promoteCharacter} from '../../src/engine/simulation/promotions.ts';
import {getJobById,getMinigamesForJob,checkJobMinigameEligibility,evaluateStatCheck} from '../../src/engine/catalogIndex.ts';
import {getRequiredPlanetsForJob} from '../../src/engine/jobLocation.ts';
import {getJobMinimumAge} from '../../src/engine/ageAndRoleGates.ts';
import {getJobArchetype} from '../../src/engine/careerCategories.ts';
import {resolvePromotionTrack} from '../../src/engine/simulation/promotionTracks.ts';
import {getApexPromotionGate,getEarnedCareerPromotionGate,readApexProof} from '../../src/engine/governance/apexProof.ts';
import {getBusinessTierFromJobId} from '../../src/engine/businessEmpire.ts';
import {checkRetirementEligibility,retireFromCareer} from '../../src/engine/simulation/retirement.ts';
import {resolveTurningPointChoice} from '../../src/engine/dramaticPacing.ts';
import {getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from '../../src/engine/frontier/hyperspace.ts';
import {getWorldArrivalView,resolveWorldArrivalChoice} from '../../src/engine/worldStory/arrivals.ts';
import {deferPromotionReminder} from '../../src/engine/simulation/promotionOffer.ts';
import {dismissPendingElectionResolution} from '../../src/engine/elections.ts';
import {lifeDecisionBusy} from '../../src/engine/lifeAvailability.ts';
import {travelToPlanet,getTravelCost} from '../../src/engine/simulation/travel.ts';
import {actualCareerStation} from '../../src/engine/careerNetwork.ts';
import {isGarCloneJob} from '../../src/engine/serviceJobCatalog.ts';
const catalogs=new Map(),getCatalog=era=>{if(!catalogs.has(era))catalogs.set(era,buildCatalogForEra(era));return catalogs.get(era);};
const cents=n=>Math.round(n*100);
const proofCount=s=>readApexProof(s)?.outcomes?.length??0;
const safeSort=(a,b)=>Number(/avoid|decline|observe|continue|remain|neutral|defer|safe/i.test(b.id))-Number(/avoid|decline|observe|continue|remain|neutral|defer|safe/i.test(a.id));
function settleOne(s,c,rng){
 if(s.pendingTransitionId){
  const t=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);if(!t)return {state:s,reason:'missing-transition'};
  const tc=buildCatalogForEra(t.from_era,jobsForEra(t.to_era)),choices=getTransitionOutcomeForCharacter(t,s,tc).choices;
  for(const ch of [...choices].sort(safeSort)){const r=resolveEraTransition(s,ch.id,tc,rng);if(r.state!==s&&!r.state.pendingTransitionId)return {state:r.state,action:'era:'+ch.id};}
  return {state:s,reason:'transition-unresolved'};
 }
 if(s.electionState?.pendingResolution)return {state:dismissPendingElectionResolution(s),action:'election-receipt'};
 if(s.pendingTurningPoint){
  for(const ch of [...s.pendingTurningPoint.choices].sort(safeSort)){const r=resolveTurningPointChoice(s,ch.id,c);if(r.state!==s&&!r.state.pendingTurningPoint)return {state:r.state,action:'turning:'+ch.id};}
  return {state:s,reason:'turning-unresolved'};
 }
 if(s.pendingCareerMilestoneId){
  const m=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);
  for(const ch of m?.choices??[]){const r=resolveCareerMilestone(s,ch.id,c);if(r.state!==s&&!r.state.pendingCareerMilestoneId)return {state:r.state,action:'milestone:'+ch.id};}
  return {state:s,reason:'milestone-unresolved'};
 }
 if(s.pendingEventId){
  const ev=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
  for(const ch of [...(ev?.choices??[])].sort(safeSort)){const r=resolveEventChoice(s,ch.id,c,rng);if(r.success||!r.state.pendingEventId)return {state:r.state,action:'event:'+ch.id};}
  if(s.age<18){const r=resolveEventChoice(s,'age_safe_observe',c,rng);if(r.success)return {state:r.state,action:'guardian-observe'};}
  return {state:s,reason:'event-unresolved:'+s.pendingEventId};
 }
 if(s.pendingPromotionOffer)return {state:deferPromotionReminder(s),action:'promotion-reminder'};
 if(s.frontier?.pendingTransit){
  for(const ch of getActiveHyperspaceEncounterView(s,c)?.choices??[]){const r=resolveHyperspaceEncounter(s,ch.ticket,c,rng);if(r.success)return {state:r.state,action:'transit:'+ch.id};}
  return {state:s,reason:'transit-unresolved'};
 }
 if(s.worldStory?.pendingArrival){
  for(const ch of [...(getWorldArrivalView(s,c)?.choices??[])].sort(safeSort)){const r=resolveWorldArrivalChoice(s,ch.ticket,c,rng);if(r.success)return {state:r.state,action:'arrival:'+ch.id};}
  return {state:s,reason:'arrival-unresolved'};
 }
 return {state:s,action:null};
}
function proofSnapshot(s){const p=readApexProof(s);return p?{owner:p.owner,jobId:p.jobId,outcomes:p.outcomes.map(x=>({id:x.id,kind:x.kind,year:x.year,substantive:x.substantive}))}:null;}
function applyExact(s,j,c){
 const check=buildJobRequirementChecklist(s,j,c),denied=check.filter(x=>!x.met).map(x=>({id:x.id,label:x.label,gap:x.gapText}));
 if(denied.length)return {state:s,success:false,reasons:denied};
 const d=getDirectJobBandDilemma(s,j.id,c)?.dilemma;
 const stance=d?.choices.find(x=>x.isDefault)??d?.choices[0];
 const r=applyForJob(s,j.id,c,stance?.id);
 return {...r,reasons:r.success?[]:[{id:'resolver',gap:r.message}]};
}
function qualified(s,j,prior){
 // Qualification fixture, once before actual entry; no synthetic proof,
 // work years, treasury, elected office or reward. Explicitly logged.
 const min=j.requirements.minStats??{},stat={...s.stats};
 for(const k of ['health','intellect','combat','charisma'])stat[k]=Math.min(100,Math.max(stat[k]??0,min[k]??0,k==='health'?85:Math.min(92,55+j.rankTier*2)));
 const f=j.requirements.force,force=f?.requiredSensitive;
 const allowed=f?.allowedAlignment??[],tag=allowed.includes('neutral')?'neutral':allowed.includes('light')?'light':allowed.includes('dark')?'dark':null;
 const old={stats:s.stats,forceLevel:s.forceLevel,forceAlignment:s.forceAlignment,factionRep:s.factionRep[j.faction],credits:s.credits};
 const rep=Math.min(100,Math.max(s.factionRep[j.faction]??0,j.requirements.minFactionRep??j.requirements.reputation??0,75));
 let n={...s,stats:stat,factionRep:{...s.factionRep,[j.faction]:rep},credits:Math.max(s.credits,3000),...(force?{forceLevel:Math.max(s.forceLevel,f.minForceLevel??0,Math.min(95,45+j.rankTier*3)),forceAlignment:tag==='light'?75:tag==='dark'?-75:0}:{})};
 const fixture={controlled:true,qualificationBefore:old,qualificationAfter:{stats:n.stats,forceLevel:n.forceLevel,forceAlignment:n.forceAlignment,factionRep:n.factionRep[j.faction],credits:n.credits},priorHistory:null};
 if(prior){
  assert.equal(n.careerHistory.length,0,'no fake coexisting historical career');
  const h={jobId:j.id,title:j.title,factionId:j.faction,rankTier:j.rankTier,startYear:n.currentYear,endYear:n.currentYear,yearsServed:0,source:'audit-controlled-prerequisite'};
  n={...n,careerHistory:[h]};
  fixture.priorHistory=h;
 }
 return {state:n,fixture};
}
function pathTo(c,root,target){
 const todo=[[root]],visited=new Set();
 while(todo.length){const p=todo.shift(),last=p.at(-1);if(last.id===target.id)return p;if(visited.has(last.id))continue;visited.add(last.id);
  for(const id of getBranchTargetIds(last,c)){const j=getJobById(c,id);if(j&&j.rankTier===last.rankTier+1)todo.push([...p,j]);}
 }
 return null;
}
function makeLife(row,j,c,rng){
 const era=BASE_CATALOG.eras.find(e=>e.id===row.eraId),required=isGarCloneJob(j)?['clone']:j.requirements.species??[];
 const pools=era.speciesPool.filter(s=>(!required.length||required.includes(s.id))&&s.lifespanMax>row.minimumAge&&(!j.requirements.force.requiredSensitive||s.id!=='droid'));
 const species=pools.find(x=>x.id==='human')??pools[0];if(!species)return {reason:'no-valid-species-in-era'};
 const sites=getRequiredPlanetsForJob(j,c),home=sites[0]?.name,age=Math.min(30,row.minimumAge);
 const origin=j.requirements.originId??(species.id==='clone'?'clone_barrack_ward':undefined);
 const s=createCharacter(c,{name:'Audit row '+row.index,eraId:row.eraId,startingYear:era.startYear,startingAge:age,speciesId:species.id,factionId:j.faction,homeworld:home,originId:origin,forceSensitive:!!j.requirements.force.requiredSensitive,sandboxRules:{difficulty:'standard'}},rng);
 if(s.speciesId!==species.id)return {reason:'creation-species-mismatch'};
 return {state:s,fixture:{species:s.speciesId,initialAge:s.age,requestedMinimumAge:row.minimumAge,world:s.currentPlanetId,faction:s.factionId,origin:s.originId,initialYear:s.currentYear,lifeSpan:[s.lifespanMin,s.lifespanMax]}};
}
function receipt(before,after){
 assert.equal(after.currentYear,before.currentYear+1,'annual advances year once');assert.equal(after.age,before.age+1,'annual advances age once');assert.equal(after.id,before.id,'owner unchanged');
 const r=after.lastBudget?.receipt;assert.ok(r,'actual annual receipt absent');assert.equal(r.year,after.currentYear);assert.equal(r.ownerId,after.id);
 assert.equal(cents(r.openingCredits),cents(before.credits));assert.equal(cents(r.closingCredits),cents(after.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((v,l)=>v+cents(l.amount),0),cents(r.closingCredits));
 return {receipt:r,year:r.year,opening:r.openingCredits,closing:r.closingCredits,salary:r.lines.filter(l=>l.sourceId==='salary').reduce((v,l)=>v+l.amount,0),pension:r.lines.filter(l=>l.sourceId==='pension').reduce((v,l)=>v+l.amount,0),net:r.closingCredits-r.openingCredits};
}
function endReason(s){if(!s.alive)return 'death';if(s.retirement)return 'retirement';if(!s.currentJobId)return s.careerWork?.status==='dismissed'?'performance-dismissal':'appointment-closure';return null;}
function currentRow(s,id,year){return s.careerHistory.findLast(h=>h.jobId===id&&h.startYear===year&&h.source!=='audit-controlled-prerequisite');}
export async function runCareer(row,{watchdog=280,onFailure=()=>{}}={}){
 let s,entry=null;const now0=Date.now,rng0=Math.random,started=performance.now(),rng=makeSeededRng(row.seed);let clock=1700000000000+row.index*10000000;Date.now=()=>clock++;Math.random=makeSeededRng((row.seed^0xa54ff53a)>>>0);
 const out={index:row.index,seed:row.seed,source:row.source,eraId:row.eraId,jobId:row.jobId,tier:row.tier,difficulty:'standard',startClass:row.startClass,status:null,reason:null,actualEntry:false,firstAppointmentEnd:null,careerEnd:null,controlledFixture:null,preEntryYears:0,actualYears:0,annualReceipts:0,actualSalary:0,actualPension:0,entryCredits:null,finalCredits:null,operations:0,successfulOperations:0,duties:0,successfulDuties:0,actualPromotions:[],preEntryPromotions:[],deniedPassiveApex:0,verifiedStationYears:0,youthAssignmentYears:0,missingStationYears:0,careerTransitions:[],lastBlockedPromotionReasons:[],terminalReceipt:null};
 let finalReceipt=null;
 const finish=(status,reason)=>{out.status=status;out.reason=reason;out.finalAge=s?.age??null;out.finalYear=s?.currentYear??null;out.finalEra=s?.eraId??null;out.finalJob=s?.currentJobId??null;out.finalCredits=s?.credits??null;out.alive=s?.alive??null;out.owner=s?.id??null;out.terminalReceipt=finalReceipt;
  if(s&&entry){const original=currentRow(s,row.jobId,entry.year);out.firstAppointmentEnd=out.firstAppointmentEnd??(original?.endYear!==null&&original?.endYear!==undefined?{year:original.endYear,reason:out.careerEnd?.reason??'recorded-closure'}:!s.alive?{year:s.currentYear,reason:'death'}:null);}
  out.elapsedMs=Math.round(performance.now()-started);return out;};
 try{
  let c=getCatalog(row.eraId),target=getJobById(c,row.jobId);
  assert.ok(target&&target.rankTier===row.tier&&target.faction===row.faction);
  const businessTarget=getBusinessTierFromJobId(target.id)>1;
  const businessPath=businessTarget?c.jobs.filter(j=>getBusinessTierFromJobId(j.id)===1&&j.faction===target.faction).map(j=>pathTo(c,j,target)).find(Boolean):null;
  if(businessTarget&&!businessPath)return finish('entry-ineligible','no-canonical-business-predecessor-path');
  // No synthetic company: actually start its T1 path. Non-business higher-rank
  // cases use one explicit same-role zero-service prior appointment fixture.
  const startJob=businessPath?.[0]??target,created=makeLife({...row,minimumAge:getJobMinimumAge(startJob)},startJob,c,rng);
  if(!created.state)return finish('entry-ineligible',created.reason);
  s=created.state;out.controlledFixture={creation:created.fixture,qualification:null};
  let preYears=0;
  while(s.alive&&s.age<getJobMinimumAge(startJob)&&s.eraId===row.eraId&&preYears<20){
   const settled=settleOne(s,c,rng);if(settled.state!==s){s=settled.state;continue;}if(settled.reason)return finish('blocked',settled.reason);
   const n=ageUpYear(s,c,rng);if(n===s)return finish('blocked','pre-entry-year-blocked');finalReceipt=receipt(s,n);s=n;preYears++;out.preEntryYears++;
   if(s.eraId!==row.eraId||s.pendingTransitionId){const z=settleOne(s,getCatalog(s.eraId),rng);s=z.state;if(s.eraId!==row.eraId)return finish('entry-ineligible','era-transition-before-minimum-age');}
  }
  if(!s.alive)return finish('entry-ineligible','actual-pre-entry-death');
  if(s.age<getJobMinimumAge(startJob)||s.eraId!==row.eraId)return finish('entry-ineligible','age-era-window');
  for(let tries=0;tries<12;tries++){const x=settleOne(s,c,rng);if(x.state!==s){s=x.state;continue;}if(x.reason)return finish('blocked',x.reason);break;}
  if(!s.alive||s.eraId!==row.eraId)return finish('entry-ineligible','actual-source-era-ended-before-hire');
  if(s.currentJobId&&s.currentJobId!==startJob.id)return finish('entry-ineligible','pre-entry-event-appointment-conflict');
  if(!s.currentJobId){
   const prior=startJob.rankTier>1&&!businessTarget;
   const q=qualified(s,startJob,prior);s=q.state;out.controlledFixture.qualification=q.fixture;
   const hired=applyExact(s,startJob,c);if(!hired.success){out.entryReasons=hired.reasons;return finish('entry-ineligible','canonical-entry-check');}s=hired.state;
  }
  assert.equal(s.currentJobId,startJob.id);assert.ok(s.careerHistory.some(h=>h.jobId===startJob.id&&h.endYear===null&&h.source!=='audit-controlled-prerequisite'),'actual hire record');
  const recordEntry=()=>{if(entry||s.currentJobId!==target.id)return;entry={year:s.currentYear,age:s.age,jobId:s.currentJobId,owner:s.id,history:currentRow(s,target.id,s.currentYear)};assert.ok(entry.history&&entry.history.endYear===null);out.actualEntry=true;out.entry={...entry,station:actualCareerStation(s,getCatalog(s.eraId))?.employer??null};out.entryCredits=s.credits;};
  recordEntry();let interruptions=0,totalYears=0;
  while(totalYears<watchdog){
   c=getCatalog(s.eraId);
   const prior=s,priorJob=getJobById(c,s.currentJobId,s);
   const d=settleOne(s,c,rng);
   if(d.state!==s){s=d.state;assert.equal(s.currentYear,prior.currentYear,'decision not additional year');interruptions++;if(interruptions>24)return finish('blocked','repeated-mandatory-decisions');}
   else if(d.reason)return finish('blocked',d.reason);
   if(!s.alive||s.retirement||!s.currentJobId){
    const reason=endReason(s);if(!entry)return finish('entry-ineligible','predecessor-career-ended:'+reason);out.careerEnd={reason,year:s.currentYear,age:s.age,jobId:prior.currentJobId};return finish('career-ended',reason);
   }
   if(s.currentJobId!==prior.currentJobId){
    const nextJob=getJobById(getCatalog(s.eraId),s.currentJobId,s);
    const lawfulSameCareer=priorJob&&nextJob&&getJobArchetype(priorJob)===getJobArchetype(nextJob)&&resolvePromotionTrack(priorJob)===resolvePromotionTrack(nextJob);
    const reason=d.action?.startsWith('era:')?'era-transition':'event-reassignment';
    out.careerTransitions.push({year:s.currentYear,from:prior.currentJobId,to:s.currentJobId,reason,continuation:!!lawfulSameCareer});
    if(entry&&!out.firstAppointmentEnd&&prior.currentJobId===row.jobId)out.firstAppointmentEnd={year:s.currentYear,reason};
    if(!lawfulSameCareer){if(!entry)return finish('entry-ineligible','predecessor-reassigned');out.careerEnd={reason,year:s.currentYear,age:s.age,jobId:prior.currentJobId};return finish('career-ended',reason);}
   }
   recordEntry();
   if(d.state!==prior)continue;
   interruptions=0;c=getCatalog(s.eraId);
   const job=getJobById(c,s.currentJobId,s);if(!job)return finish('blocked','active-job-missing-catalog');
   // Annual work policy uses actual distinct available operations; duty-score
   // fallback is seeded headless skill simulation, never forced success.
   const station=actualCareerStation(s,c),workSourceValid=s.age<18||!!station;
   if(s.age<18)out.youthAssignmentYears++;else if(station)out.verifiedStationYears++;else out.missingStationYears++;
   // Canonical youth jobs have no adult employer record by design. Adults
   // with missing employer provenance may age through actual consequences but
   // are not given fabricated field work. Report the observed missing scope.
   if(!lifeDecisionBusy(s)&&workSourceValid){
    const options=checkPromotionEligibility(s,c).options.filter(o=>o.targetJob.rankTier===job.rankTier+1);
    if(options.some(o=>o.targetJob.rankTier>=15&&!getApexPromotionGate(s,o.targetJob.rankTier).met))out.deniedPassiveApex++;
    for(let attempt=0;attempt<3&&s.alive&&s.actionsRemaining>0&&!lifeDecisionBusy(s);attempt++){
     const proofs=readApexProof(s)?.outcomes??[];
     const ops=getAvailableJobOperations(s,c).filter(o=>!proofs.some(p=>p.id===o.id&&p.year===s.currentYear));
     const available=ops.filter(o=>!o.statCheck||evaluateStatCheck(s,o.statCheck,c).current>=o.statCheck.threshold-8);
     const op=available.find(o=>o.riskTier!=='routine'&&!proofs.some(p=>p.id===o.id))??available.find(o=>!proofs.some(p=>p.id===o.id))??available[0];
     if(op){const b=s,r=executeJobOperation(s,op.id,c,rng);if(r.success){s=r.state;assert.ok(s.actionsRemaining<=b.actionsRemaining);assert.equal(s.id,b.id);out.operations++;out.successfulOperations+=Number(r.passed);continue;}}
     const duty=getMinigamesForJob(job,c).filter(m=>checkJobMinigameEligibility(s,m,c).eligible&&!proofs.some(p=>p.id===m.id&&p.year===s.currentYear)).find(m=>!proofs.some(p=>p.id===m.id));
     if(!duty)break;
     const skill=duty.primaryStat==='forceLevel'?s.forceLevel:s.stats[duty.primaryStat]??40;
     const score=Math.min(100,Math.max(0,Math.round(skill*.75+10+rng()*28))),won=score>=65;
     const r=applyMinigameOutcome(s,{mode:'job',id:duty.id,title:duty.title,won,score},c,rng);if(!r.success)break;
     s=r.state;out.duties++;out.successfulDuties+=Number(won);
    }
    if(!s.alive)continue;
    const promotion=checkPromotionEligibility(s,c);
    let opts=promotion.options.filter(o=>o.targetJob.rankTier===job.rankTier+1);
    if(!entry&&businessPath){const idx=businessPath.findIndex(j=>j.id===job.id);if(idx<0||idx===businessPath.length-1)return finish('entry-ineligible','business-predecessor-left-target-path');opts=opts.filter(o=>o.targetJob.id===businessPath[idx+1].id);}
    const chosen=opts.find(o=>o.eligible);
    if(chosen){
     const gate=chosen.targetJob.rankTier>=15?getApexPromotionGate(s,chosen.targetJob.rankTier):getEarnedCareerPromotionGate(s,chosen.targetJob.rankTier);
     if(chosen.targetJob.rankTier>=15)assert.ok(gate.met,'actual earned apex gate');
     const stance=chosen.rewardPreview?.dilemma?.choices?.find(x=>x.isDefault)??chosen.rewardPreview?.dilemma?.choices?.[0];
     const before=s,p=promoteCharacter(s,c,chosen.targetJob.id,stance?.id);assert.ok(p.success,'eligible promotion failed '+p.message);s=p.state;
     const note={year:s.currentYear,from:job.id,to:s.currentJobId,fromTier:job.rankTier,toTier:chosen.targetJob.rankTier,cashDelta:s.credits-before.credits,proof:proofSnapshot(before),gateMet:gate.met};
     assert.equal(note.toTier,note.fromTier+1);assert.equal(s.currentJobId,chosen.targetJob.id);
     (entry?out.actualPromotions:out.preEntryPromotions).push(note);
     if(entry&&!out.firstAppointmentEnd&&job.id===row.jobId)out.firstAppointmentEnd={year:s.currentYear,reason:'promotion',to:s.currentJobId};
     recordEntry();continue;
    }
    out.lastBlockedPromotionReasons=opts.flatMap(o=>o.reasons).slice(0,20);
    // If there is an otherwise plausible adjacent location-bound promotion,
    // attempt the actual travel API, no location/state teleport.
    if(opts.length&&s.age>=18&&s.actionsRemaining>0&&s.credits>5000&&opts[0].reasons.some(x=>/travel|location|planet/i.test(x))){
     const site=getRequiredPlanetsForJob(opts[0].targetJob,c).find(p=>p.id!==s.currentPlanetId);
     if(site){const tr=travelToPlanet(s,site.id,c,rng);if(tr.success){s=tr.state;continue;}}
    }
    // Actual retirement; do not immediately retire because a controlled prior
    // row exists. Require 5 real target-career years unless at natural old age.
    if(entry&&checkRetirementEligibility(s,c).eligible&&(out.actualYears>=5&&(opts.length===0||s.age>=60)||s.age>=Math.max(65,s.lifespanMin-5))){
     const beforeRetirement=s,p=retireFromCareer(s,c);assert.ok(p.success,p.message);s=p.state;out.careerEnd={reason:'retirement',year:s.currentYear,age:s.age,jobId:job.id,pension:p.annualPension,bonus:p.retirementBonus,openingCredits:beforeRetirement.credits,closingCredits:s.credits,actualCashDelta:s.credits-beforeRetirement.credits};return finish('career-ended','retirement');
    }
   }
   if(!lifeDecisionBusy(s)&&!workSourceValid&&entry&&out.actualYears>=5&&checkRetirementEligibility(s,c).eligible&&s.age>=60){
    const beforeRetirement=s,p=retireFromCareer(s,c);assert.ok(p.success,p.message);s=p.state;out.careerEnd={reason:'retirement',year:s.currentYear,age:s.age,jobId:job.id,pension:p.annualPension,bonus:p.retirementBonus,openingCredits:beforeRetirement.credits,closingCredits:s.credits,actualCashDelta:s.credits-beforeRetirement.credits};return finish('career-ended','retirement');
   }
   const b=s,n=ageUpYear(s,c,rng);if(n===s)return finish('blocked','annual-no-advance');
   finalReceipt=receipt(b,n);s=n;totalYears++;if(entry){out.actualYears++;out.annualReceipts++;out.actualSalary+=finalReceipt.salary;out.actualPension+=finalReceipt.pension;}else out.preEntryYears++;
   assert.ok(Number.isFinite(s.credits)&&s.actionsRemaining>=0&&s.actionsRemaining<=Math.max(0,s.maxActionsPerYear??s.actionsRemaining)+10,'annual bounded state');
   if(s.currentJobId!==b.currentJobId&&b.currentJobId){
    const after=getJobById(getCatalog(s.eraId),s.currentJobId,s),before=getJobById(c,b.currentJobId,b);
    if(entry&&!out.firstAppointmentEnd&&b.currentJobId===row.jobId)out.firstAppointmentEnd={year:s.currentYear,reason:after?'annual-reassignment':'annual-closure'};
    if(after&&before){
     const continuation=getBranchTargetIds(before,c).includes(after.id)&&after.rankTier===before.rankTier+1;
     out.careerTransitions.push({year:s.currentYear,from:b.currentJobId,to:s.currentJobId,reason:'annual-change',continuation});
     if(!continuation){if(!entry)return finish('entry-ineligible','predecessor-annual-reassignment');out.careerEnd={reason:'annual-reassignment',year:s.currentYear,age:s.age,jobId:b.currentJobId};return finish('career-ended','annual-reassignment');}
    }
   }
   if(!s.alive||s.retirement||!s.currentJobId){const reason=endReason(s);if(!entry)return finish('entry-ineligible','predecessor-ended:'+reason);out.careerEnd={reason,year:s.currentYear,age:s.age,jobId:b.currentJobId};return finish('career-ended',reason);}
   recordEntry();
   if(totalYears%10===0){const m=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(m&&m.id===s.id&&m.credits===s.credits&&m.currentYear===s.currentYear);/* Validate actual save, do not replace controlled fixture/history with a distinct migration policy. */}
  }
  return finish('censored','watchdog-years');
 }catch(error){
  out.error=String(error?.stack??error);try{onFailure({row,state:s,error:out.error});}catch{}
  return finish('error','invariant-or-runtime-error');
 }finally{Date.now=now0;Math.random=rng0;}
}
