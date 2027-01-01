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
import {resolveTransitionContinuationJob} from '../../src/engine/simulation/eraTransitions.ts';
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
import {isGarCloneJob,serviceJobGroup} from '../../src/engine/serviceJobCatalog.ts';
import {enforceAttributeHardCaps,getEffectiveAttributeCap} from '../../src/engine/statGrowth.ts';
const catalogs=new Map(),getCatalog=era=>{if(!catalogs.has(era))catalogs.set(era,buildCatalogForEra(era));return catalogs.get(era);};
const cents=n=>Math.round(n*100);
const proofCount=s=>readApexProof(s)?.outcomes?.length??0;
const safeSort=(a,b)=>Number(/avoid|decline|observe|continue|remain|neutral|defer|safe/i.test(b.id))-Number(/avoid|decline|observe|continue|remain|neutral|defer|safe/i.test(a.id));
function settleOne(s,c,rng,neutralPrelude=null){
 if(s.pendingTransitionId){
  const t=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);if(!t)return {state:s,reason:'missing-transition'};
  const tc=buildCatalogForEra(t.from_era,jobsForEra(t.to_era)),choices=getTransitionOutcomeForCharacter(t,s,tc).choices;
  const offered=neutralPrelude?choices.filter(ch=>t.id===neutralPrelude.transitionId&&ch.id===neutralPrelude.choiceId&&ch.new_faction_id==='independent_civilian'&&ch.new_job_id==null):choices;
  for(const ch of [...offered].sort(safeSort)){
   const mapping=resolveTransitionContinuationJob(s,ch.new_job_id,ch.new_faction_id,tc,undefined,t.to_era);
   const r=resolveEraTransition(s,ch.id,tc,rng);
   if(r.success&&r.state!==s&&!r.state.pendingTransitionId)return {state:r.state,action:'era:'+ch.id,mapping:{transitionId:t.id,choiceId:ch.id,fromEra:t.from_era,toEra:t.to_era,expectedJobId:mapping.job?.id??null,eligible:mapping.eligible,matchedFromCareer:mapping.matchedFromCareer,preservedTenureYears:mapping.preservedTenureYears,preservedPromotionMerit:mapping.preservedPromotionMerit,actualNextEra:r.state.eraId}};
  }
  return {state:s,reason:neutralPrelude?'older-neutral-transition-unavailable':'transition-unresolved'};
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
  for(const ch of [...(ev?.choices??[])].sort(safeSort)){
   const eventId=ev.id,organicTarget=eventId.startsWith('living_career_promo__')&&['lp_promo_accept','lp_promo_negotiate'].includes(ch.id)?decodeURIComponent(eventId.split('__')[1]??''):null;
   const r=resolveEventChoice(s,ch.id,c,rng);
   if(r.success||!r.state.pendingEventId)return {state:r.state,action:'event:'+ch.id,eventId,organicTarget};
  }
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
export function qualifyControlledEntry(s,j,prior){
 // Qualification fixture, once before actual entry; no synthetic proof,
 // work years, treasury, elected office or reward. Explicitly logged.
 const min=j.requirements.minStats??{},stat={...s.stats};
 for(const k of ['health','intellect','combat','charisma'])stat[k]=Math.min(100,Math.max(stat[k]??0,min[k]??0,k==='health'?85:Math.min(92,55+j.rankTier*2)));
 const f=j.requirements.force,force=f?.requiredSensitive;
 const allowed=f?.allowedAlignment??[],tag=allowed.includes('neutral')?'neutral':allowed.includes('light')?'light':allowed.includes('dark')?'dark':null;
 const old={stats:s.stats,forceLevel:s.forceLevel,forceAlignment:s.forceAlignment,factionRep:s.factionRep[j.faction],credits:s.credits};
 const rep=Math.min(100,Math.max(s.factionRep[j.faction]??0,j.requirements.minFactionRep??j.requirements.reputation??0,75));
 let n={...s,stats:stat,factionRep:{...s.factionRep,[j.faction]:rep},credits:Math.max(s.credits,3000),...(force?{forceLevel:Math.max(s.forceLevel,f.minForceLevel??0,Math.min(95,45+j.rankTier*3)),forceAlignment:tag==='light'?75:tag==='dark'?-75:0}:{})};
 const snapshot=x=>({stats:{...x.stats},forceLevel:x.forceLevel,forceAlignment:x.forceAlignment,factionRep:x.factionRep[j.faction],credits:x.credits});
 const requested=snapshot(n),keys=['intellect','combat','charisma','forceLevel'],effectiveCaps=Object.fromEntries(keys.map(k=>[k,getEffectiveAttributeCap(n,k)]));
 n=enforceAttributeHardCaps(n);
 const after=snapshot(n),value=(v,k)=>k==='forceLevel'?v.forceLevel:v.stats[k];
 const capLimited=keys.filter(k=>value(after,k)<value(requested,k));
 const fixture={controlled:true,qualificationBefore:old,qualificationRequested:requested,qualificationAfter:after,effectiveCaps,capLimited,forceSensitive:n.forceSensitive,priorHistory:null};
 if(prior){
  assert.equal(n.careerHistory.length,0,'no fake coexisting historical career');
  const h={jobId:j.id,title:j.title,factionId:j.faction,rankTier:j.rankTier,startYear:n.currentYear,endYear:n.currentYear,yearsServed:0,source:'audit-controlled-prerequisite'};
  n={...n,careerHistory:[h]};
  fixture.priorHistory=h;
 }
 return {state:n,fixture};
}
function pathTo(c,root,target,allowed=()=>true){
 const todo=[[root]],visited=new Set();
 while(todo.length){const p=todo.shift(),last=p.at(-1);if(last.id===target.id)return p;if(visited.has(last.id))continue;visited.add(last.id);
  for(const id of getBranchTargetIds(last,c)){const j=getJobById(c,id);if(j&&j.rankTier>=last.rankTier&&allowed(j))todo.push([...p,j]);}
 }
 return null;
}
/** Assigned-service higher ranks must follow their actual legal T1 ladder,
 * never use the synthetic prior-history rehire fixture. */
export function servicePredecessorPath(c,target){
 const group=serviceJobGroup(target);if(!group||target.rankTier<=1)return null;
 const member=j=>serviceJobGroup(j)===group&&j.faction===target.faction;
 return c.jobs.filter(j=>member(j)&&j.rankTier===1).map(j=>pathTo(c,j,target,member)).find(Boolean)??null;
}
/** Only the two authored neutral crossings which explicitly assign no new
 * job are supported. The prior life must actually age and resolve that choice. */
export function olderNeutralPreludePlan(row,c,target){
 if(row.minimumAge<=30||target.requirements.originId||serviceJobGroup(target)||getBusinessTierFromJobId(target.id)>1)return null;
 const choices={trans_3959_bby_star_forge:'jcw_def_neutral',trans_22_bby_geonosis:'geo_def_stay'};
 const t=TRANSITIONS.find(t=>t.to_era===row.eraId&&choices[t.id]);if(!t)return null;
 const era=BASE_CATALOG.eras.find(e=>e.id===t.from_era),startYear=t.trigger_year-(row.minimumAge-30);
 if(!era||startYear<era.startYear||startYear>era.endYear||row.minimumAge-30>20)return null;
 const neutral=t.faction_outcomes.independent_civilian?.choices??t.faction_outcomes.default?.choices??[];
 if(!neutral.some(ch=>ch.id===choices[t.id]&&ch.new_faction_id==='independent_civilian'&&ch.new_job_id==null))return null;
 return {sourceEra:t.from_era,targetEra:t.to_era,transitionId:t.id,choiceId:choices[t.id],startYear,startAge:30,targetYear:t.trigger_year,targetAge:row.minimumAge};
}
function makeLife(row,j,c,rng,attemptIndex,prelude=null){
 const era=BASE_CATALOG.eras.find(e=>e.id===row.eraId),originEra=prelude?BASE_CATALOG.eras.find(e=>e.id===prelude.sourceEra):era,required=isGarCloneJob(j)?['clone']:j.requirements.species??[];
 const pools=era.speciesPool.filter(s=>(!required.length||required.includes(s.id))&&s.lifespanMax>row.minimumAge&&originEra.speciesPool.some(x=>x.id===s.id&&x.lifespanMax>row.minimumAge)&&(!j.requirements.force.requiredSensitive||s.id!=='droid'));
 const ordered=[...pools].sort((a,b)=>Number(b.id==='human')-Number(a.id==='human')||a.id.localeCompare(b.id));
 const sites=getRequiredPlanetsForJob(j,c),legalSites=sites.length?sites:[null];
 const variants=ordered.flatMap(species=>legalSites.map(site=>({species,site})));
 if(!variants.length)return {reason:'no-valid-species-in-era'};
 const selected=variants[attemptIndex%variants.length],species=selected.species,home=selected.site?.name,age=prelude?prelude.startAge:Math.min(30,row.minimumAge);
 const origin=j.requirements.originId??(species.id==='clone'?'clone_barrack_ward':undefined);
 const s=createCharacter(prelude?getCatalog(originEra.id):c,{name:'Audit row '+row.index+' attempt '+attemptIndex,eraId:originEra.id,startingYear:prelude?prelude.startYear:era.startYear,startingAge:age,speciesId:species.id,factionId:prelude?'independent_civilian':j.faction,homeworld:home,originId:origin,forceSensitive:!!j.requirements.force.requiredSensitive,sandboxRules:{difficulty:'standard'}},rng);
 if(s.speciesId!==species.id)return {reason:'creation-species-mismatch'};
 return {state:s,fixture:{candidateIndex:attemptIndex,variantCount:variants.length,requestedSpecies:species.id,requestedSite:selected.site?.id??null,species:s.speciesId,initialAge:s.age,requestedMinimumAge:row.minimumAge,world:s.currentPlanetId,faction:s.factionId,origin:s.originId,initialYear:s.currentYear,lifeSpan:[s.lifespanMin,s.lifespanMax],...(prelude?{initialEra:s.eraId,owner:s.id}: {})}};
}
function receipt(before,after){
 assert.equal(after.currentYear,before.currentYear+1,'annual advances year once');assert.equal(after.age,before.age+1,'annual advances age once');assert.equal(after.id,before.id,'owner unchanged');
 const r=after.lastBudget?.receipt;assert.ok(r,'actual annual receipt absent');assert.equal(r.year,after.currentYear);assert.equal(r.ownerId,after.id);
 assert.equal(cents(r.openingCredits),cents(before.credits));assert.equal(cents(r.closingCredits),cents(after.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((v,l)=>v+cents(l.amount),0),cents(r.closingCredits));
 return {receipt:r,year:r.year,opening:r.openingCredits,closing:r.closingCredits,salary:r.lines.filter(l=>l.sourceId==='salary').reduce((v,l)=>v+l.amount,0),pension:r.lines.filter(l=>l.sourceId==='pension').reduce((v,l)=>v+l.amount,0),net:r.closingCredits-r.openingCredits};
}
// Open-row index and exact source identity, not title/rank coincidence.
export function captureAppointment(s,c){
 if(!s?.currentJobId)return {valid:false,reason:'no-current-appointment'};
 const job=getJobById(c,s.currentJobId,s),open=s.careerHistory.map((h,i)=>({h,i})).filter(x=>x.h.endYear==null);
 if(!job||!job.era.includes(s.eraId)||open.length!==1)return {valid:false,reason:'missing-or-ambiguous-open-role'};
 const {h,i}=open[0];
 if(h.source==='audit-controlled-prerequisite'||h.jobId!==job.id||h.title!==job.title||h.factionId!==job.faction||h.rankTier!==job.rankTier||
    !Number.isSafeInteger(h.startYear)||h.startYear>s.currentYear||!Number.isSafeInteger(h.yearsServed)||h.yearsServed<0||s.age<getJobMinimumAge(job))
  return {valid:false,reason:'invalid-open-role-provenance'};
 const station=s.age>=18?actualCareerStation(s,c):null;
 const validStation=s.age<18||!!station&&station.historyIndex===i&&station.startedYear===h.startYear;
 return {valid:validStation,structural:true,...(validStation?{}:{reason:'adult-station-unverified'}),key:JSON.stringify([s.id,i,h.startYear,job.id]),owner:s.id,historyIndex:i,startYear:h.startYear,jobId:job.id,rank:job.rankTier,faction:job.faction,era:s.eraId,year:s.currentYear,age:s.age,
  stationKind:s.age<18?'lawful-youth':validStation?'verified-adult':'pending-adult-sync',employerId:validStation?station?.employer.id??null:null,siteId:validStation?station?.employer.planetId??null:null,history:{...h}};
}
function exactRow(s,a){const h=s.careerHistory[a.historyIndex];return h&&h.jobId===a.jobId&&h.startYear===a.startYear&&h.factionId===a.faction&&h.rankTier===a.rank&&h.source!=='audit-controlled-prerequisite'?h:null;}
function terminalReason(s,kind){
 if(!s.alive)return 'death';if(s.retirement)return 'retirement';
 if(!s.currentJobId){const review=s.careerWork?.lastReview??s.careerWork?.reviews?.at(-1);return review?.status==='dismissed'?'performance-dismissal':kind.startsWith('era:')?'era-closure':kind.startsWith('event:')?'event-closure':'appointment-closure';}
 return null;
}
function legalLink(from,after,c){
 const j=getJobById(c,from.jobId),next=getJobById(c,after.jobId);
 if(!j||!next||!getBranchTargetIds(j,c).includes(next.id)||!after.history.promoted)return null;
 const authored=j.promotionPath.branchJobIds?.includes(next.id)?'branch':j.promotionPath.nextJobId===next.id?'next':j.promotion_paths?.includes(next.id)?'legacy':null;
 return authored?{kind:'canonical-promotion',fromJob:j.id,toJob:next.id,sourceLink:authored,fromEra:from.era,toEra:after.era,fromTier:j.rankTier,toTier:next.rankTier}:null;
}
export const attemptSeedFor=(seed,i)=>(seed+Math.imul(i,0x9e3779b9))>>>0;
export async function runAttempt(row,{watchdog,onFailure,attemptIndex,useOlderPrelude=false}){
 let s,entry=null,active=null;
 const attemptSeed=attemptSeedFor(row.seed,attemptIndex),now0=Date.now,rng0=Math.random,started=performance.now(),rng=makeSeededRng(attemptSeed);
 let clock=1700000000000+row.index*10000000+attemptIndex*1000000;Date.now=()=>clock++;Math.random=makeSeededRng((attemptSeed^0xa54ff53a)>>>0);
 const out={schemaVersion:2,index:row.index,seed:row.seed,attemptIndex,attemptSeed,source:row.source,eraId:row.eraId,jobId:row.jobId,tier:row.tier,difficulty:'standard',startClass:row.startClass,status:null,reason:null,actualEntry:false,firstAppointmentEnd:null,careerEnd:null,controlledFixture:null,preEntryYears:0,actualYears:0,annualReceipts:0,actualSalary:0,actualPension:0,entryCredits:null,finalCredits:null,operations:0,successfulOperations:0,duties:0,successfulDuties:0,actualPromotions:[],preEntryPromotions:[],deniedPassiveApex:0,verifiedStationYears:0,youthAssignmentYears:0,missingStationYears:0,careerTransitions:[],careerChain:[],stationChanges:[],unsupportedAuthoredLinks:[],lastBlockedPromotionReasons:[],terminalReceipt:null,preEntryReceipt:null,entrySettlement:null};
 let finalReceipt=null,preEntryReceipt=null,terminal=null,pendingContinuation=null,sameYearMutations=0;
 const finish=(status,reason)=>{
  out.status=status;out.reason=reason;out.finalAge=s?.age??null;out.finalYear=s?.currentYear??null;out.finalEra=s?.eraId??null;out.finalJob=s?.currentJobId??null;out.finalCredits=s?.credits??null;out.alive=s?.alive??null;out.owner=s?.id??null;out.terminalReceipt=finalReceipt;out.preEntryReceipt=preEntryReceipt;
  out.pendingContinuation=pendingContinuation;out.elapsedMs=Math.round(performance.now()-started);return out;
 };
 const recordEntry=(a)=>{
  if(entry||!a.valid||a.jobId!==row.jobId||a.era!==row.eraId||a.rank!==row.tier||a.faction!==row.faction)return;
  entry=a;out.actualEntry=true;out.entry={...a,openingCredits:s.credits};out.entryCredits=s.credits;out.careerChain.push({appointment:a,end:null,continuation:null});
 };
 function endActive(reason,before,after,kind,continuation=null,unverified=false){
  const h=exactRow(after,active),death=!after.alive;
  // Death is a factual end even if the deceased save retains the last open
  // role; every *other* counted closure must have its exact source row closed.
  if(!h||(!death&&(!Number.isSafeInteger(h.endYear)||h.endYear<active.startYear||h.endYear>after.currentYear))){
   terminal={status:'blocked',reason:'source-history-closure-unverified:'+kind};return;
  }
  const closure={key:active.key,jobId:active.jobId,owner:active.owner,historyIndex:active.historyIndex,startYear:active.startYear,year:death?after.currentYear:h.endYear,age:after.age,reason,action:kind,closedHistory:{...h},deathEvidence:death?after.causeOfDeath??'actual-alive-false':null,openingCredits:before.credits,closingCredits:after.credits,actualCashDelta:after.credits-before.credits};
  if(entry){
   const segment=out.careerChain.at(-1);assert.equal(segment.appointment.key,active.key);segment.end=closure;segment.continuation=continuation;
   if(active.key===entry.key)out.firstAppointmentEnd=closure;
  }
  if(!entry&&out.controlledFixture?.servicePredecessor)out.controlledFixture.servicePredecessor.closed.push({appointment:active,end:closure,continuation});
  if(unverified){terminal={status:'blocked',reason:'unverified-successor-or-closure-scope:'+kind};return;}
  if(!continuation){
   if(entry){out.careerEnd=closure;terminal={status:'career-ended',reason};}
   else terminal={status:'entry-ineligible',reason:'controlled-predecessor-ended:'+reason};
  }
 }
 function observe(before,after,kind,meta={}){
  assert.equal(after.id,before.id,'owner invariant across mutation');
  assert.ok(Number.isFinite(before.credits)&&Number.isFinite(after.credits));
  if(!active)return;
  if(after.currentYear===before.currentYear){if(++sameYearMutations>40){terminal={status:'blocked',reason:'same-year-mutation-watchdog'};return;}}
  else sameYearMutations=0;
  const reason=terminalReason(after,kind);
  if(pendingContinuation){
   if(reason){terminal={status:'blocked',reason:'mapped-successor-ended-before-verified-station:'+reason};return;}
   const next=captureAppointment(after,getCatalog(after.eraId));
   if(!next.structural||next.key!==active.key){terminal={status:'blocked',reason:'mapped-successor-changed-before-station-verification'};return;}
   if(next.valid){
    out.stationChanges.push({key:next.key,year:after.currentYear,from:'pending-adult-sync',to:'verified-adult',employerId:next.employerId,siteId:next.siteId,actualAnnual:kind==='annual'});
    active=next;if(entry)out.careerChain.push({appointment:next,end:null,continuation:null});else recordEntry(next);
    pendingContinuation=null;return;
   }
   if(kind==='annual'){terminal={status:'blocked',reason:'mapped-adult-station-unverified-after-real-annual'};return;}
   active=next;return;
  }
  if(reason){endActive(reason,before,after,kind);return;}
  const next=captureAppointment(after,getCatalog(after.eraId));
  if(!next.structural){
   const h=exactRow(after,active);
   if(h?.endYear!==null&&h?.endYear!==undefined)endActive('unverified-reassignment',before,after,kind,null,true);
   else {out.missingStationYears++;terminal={status:'blocked',reason:'active-appointment-scope:'+next.reason};}
   return;
  }
  if(next.key===active.key){
   if(!next.valid){out.missingStationYears++;terminal={status:'blocked',reason:'same-appointment-adult-station-unverified'};return;}
   if(next.era!==active.era||next.employerId!==active.employerId||next.siteId!==active.siteId||next.stationKind!==active.stationKind){
    const adulthood=active.stationKind==='lawful-youth'&&next.stationKind==='verified-adult'&&before.age<18&&after.age>=18&&next.era===active.era;
    if(!adulthood){terminal={status:'blocked',reason:'same-history-station-or-era-changed-without-documented-closure'};return;}
    out.stationChanges.push({key:active.key,year:after.currentYear,from:active.stationKind,to:next.stationKind,employerId:next.employerId,siteId:next.siteId});
   }
   active=next;return;
  }
  let continuation=null;
  if(kind==='promotion'||kind==='annual'||(kind.startsWith('event:lp_promo_')&&meta.organicTarget===next.jobId)){
   const link=legalLink(active,next,getCatalog(active.era));if(link)continuation={...link,toKey:next.key,...(meta.organicTarget?{organicEventId:meta.eventId,organicTarget:meta.organicTarget}:{})};
  }else if(kind.startsWith('era:')&&meta.mapping?.eligible&&meta.mapping.matchedFromCareer&&meta.mapping.expectedJobId===next.jobId&&meta.mapping.toEra===next.era&&meta.mapping.actualNextEra===next.era){
   continuation={kind:'documented-era-mapping',...meta.mapping,fromJob:active.jobId,toJob:next.jobId,toKey:next.key};
  }
  const reasonName=continuation?.kind??(next.jobId===active.jobId?'same-id-rehire':kind.startsWith('era:')?'era-transition':kind.startsWith('event:')?'event-reassignment':kind==='annual'?'annual-reassignment':'appointment-reassignment');
  out.careerTransitions.push({year:after.currentYear,fromKey:active.key,toKey:next.key,from:active.jobId,to:next.jobId,reason:reasonName,continuation:continuation??null,successorStationVerified:next.valid});
  endActive(reasonName,before,after,kind,continuation);
  if(terminal)return;
  active=next;
  // A canonical promotion/era mapping can open a new role whose workplace
  // sync occurs only during the actual next annual. No field work, target
  // entry credit or verified chain segment until that real station exists.
  if(!next.valid){pendingContinuation={appointment:next,continuation,startedYear:after.currentYear};out.missingStationYears++;return;}
  if(entry)out.careerChain.push({appointment:next,end:null,continuation:null});
  else recordEntry(next);
 }
 const stopped=()=>terminal?finish(terminal.status,terminal.reason):null;
 try{
  let c=getCatalog(row.eraId),target=getJobById(c,row.jobId);assert.ok(target&&target.rankTier===row.tier&&target.faction===row.faction);
  const businessTarget=getBusinessTierFromJobId(target.id)>1,serviceTarget=!!serviceJobGroup(target)&&target.rankTier>1;
  const businessPath=businessTarget?c.jobs.filter(j=>getBusinessTierFromJobId(j.id)===1&&j.faction===target.faction).map(j=>pathTo(c,j,target)).find(Boolean):null;
  const servicePath=serviceTarget?servicePredecessorPath(c,target):null;
  if(businessTarget&&!businessPath)return finish('entry-ineligible','controlled-business-target-path-unavailable');
  if(serviceTarget&&!servicePath)return finish('entry-ineligible','controlled-service-target-path-unavailable');
  const predecessorPath=businessPath??servicePath,startJob=predecessorPath?.[0]??target,prelude=useOlderPrelude?olderNeutralPreludePlan(row,c,target):null;
  if(useOlderPrelude&&!prelude)return finish('entry-ineligible','controlled-older-prelude-unavailable');
  const created=makeLife({...row,minimumAge:getJobMinimumAge(startJob)},startJob,c,rng,attemptIndex,prelude);
  if(!created.state)return finish('entry-ineligible',prelude?'controlled-older-prelude-creation:'+created.reason:created.reason);
  s=created.state;out.controlledFixture={creation:created.fixture,qualification:null,...(servicePath?{servicePredecessor:{group:serviceJobGroup(target),rootJobId:startJob.id,targetJobId:target.id,pathIds:servicePath.map(j=>j.id),rootAppointment:null,closed:[]}}:{}),...(prelude?{olderPrelude:{plan:prelude,owner:s.id,annuals:[],decisions:[],arrival:null}}:{})};let preYears=0,preInterrupt=0;
  if(prelude){
   const trace=out.controlledFixture.olderPrelude;
   if(s.eraId!==prelude.sourceEra||s.age!==prelude.startAge||s.currentYear!==prelude.startYear||s.factionId!=='independent_civilian')return finish('entry-ineligible','controlled-older-prelude-creation-mismatch');
   let guard=0;
   while(s.alive&&s.eraId===prelude.sourceEra&&guard++<240){
    const prior=s,pc=getCatalog(s.eraId),d=settleOne(s,pc,rng,prelude);
    if(d.state!==s){s=d.state;assert.equal(s.id,prior.id);assert.equal(s.age,prior.age);assert.equal(s.currentYear,prior.currentYear);
     trace.decisions.push({year:s.currentYear,age:s.age,owner:s.id,action:d.action,fromEra:prior.eraId,toEra:s.eraId,alive:s.alive});
     if(d.mapping?.transitionId===prelude.transitionId){trace.arrival={owner:s.id,year:s.currentYear,age:s.age,era:s.eraId,faction:s.factionId,jobId:s.currentJobId,history:s.careerHistory.map(h=>({...h})),choiceId:d.mapping.choiceId,alive:s.alive};break;}
     continue;
    }
    if(d.reason)return finish('entry-ineligible','controlled-older-prelude-unresolved:'+d.reason);
    if(s.currentYear>=prelude.targetYear||trace.annuals.length>=20)return finish('entry-ineligible','controlled-older-prelude-calendar-window');
    const next=ageUpYear(s,pc,rng);if(next===s)return finish('entry-ineligible','controlled-older-prelude-annual-blocked');
    const rec=receipt(s,next);s=next;preEntryReceipt=rec;out.preEntryYears++;
    trace.annuals.push({year:s.currentYear,age:s.age,owner:s.id,opening:rec.opening,closing:rec.closing,net:rec.net,lineCount:rec.receipt.lines.length});
   }
   if(!s.alive)return finish('entry-ineligible','controlled-older-prelude-death');
   if(!trace.arrival||s.eraId!==prelude.targetEra||s.currentYear!==prelude.targetYear||s.age!==prelude.targetAge||s.factionId!=='independent_civilian'||s.currentJobId!==null)return finish('entry-ineligible','controlled-older-prelude-unattained');
   c=getCatalog(s.eraId);
  }
  while(s.alive&&s.age<getJobMinimumAge(startJob)&&s.eraId===row.eraId&&preYears<20){
   const d=settleOne(s,c,rng);if(d.state!==s){s=d.state;if(++preInterrupt>24)return finish('blocked','pre-entry-repeated-decision');continue;}if(d.reason)return finish('blocked',d.reason);
   const n=ageUpYear(s,c,rng);if(n===s)return finish('blocked','pre-entry-year-blocked');preEntryReceipt=receipt(s,n);s=n;preYears++;out.preEntryYears++;preInterrupt=0;
   if(s.pendingTransitionId){const z=settleOne(s,getCatalog(s.eraId),rng);s=z.state;if(s.eraId!==row.eraId)return finish('entry-ineligible','controlled-era-transition-before-minimum-age');}
  }
  if(!s.alive)return finish('entry-ineligible','controlled-pre-entry-death');
  if(s.age<getJobMinimumAge(startJob)||s.eraId!==row.eraId)return finish('entry-ineligible','controlled-age-era-window');
  for(let tries=0;tries<16;tries++){const x=settleOne(s,c,rng);if(x.state!==s){s=x.state;continue;}if(x.reason)return finish('blocked',x.reason);break;}
  if(!s.alive||s.eraId!==row.eraId)return finish('entry-ineligible','controlled-source-era-ended-before-hire');
  if(s.currentJobId&&s.currentJobId!==startJob.id)return finish('entry-ineligible','controlled-pre-entry-event-appointment-conflict');
  if(!s.currentJobId){
   if(s.careerHistory.length&&startJob.rankTier>1&&!predecessorPath&&!prelude)return finish('entry-ineligible','controlled-preexisting-history-conflict');
   const q=qualifyControlledEntry(s,startJob,startJob.rankTier>1&&!predecessorPath&&!prelude);s=q.state;out.controlledFixture.qualification=q.fixture;
   const before=s,hired=applyExact(s,startJob,c);
   if(!hired.success){out.entryReasons=hired.reasons;const capped=new Set(q.fixture.capLimited.map(k=>k==='forceLevel'?'force_level':'stat_'+k));out.controlledCapGaps=hired.reasons.filter(g=>capped.has(g.id));return finish('entry-ineligible',prelude?'controlled-older-prelude-entry-check':out.controlledCapGaps.length&&out.controlledCapGaps.length===hired.reasons.length?'controlled-personal-cap-qualification':'controlled-canonical-entry-check');}
   s=hired.state;out.entrySettlement={jobId:startJob.id,year:s.currentYear,owner:s.id,beforeCredits:before.credits,afterCredits:s.credits,actualDelta:s.credits-before.credits,controlledInduced:true,interpretation:'actual engine signing/charter settlement from controlled qualified entry; not organically earned wealth'};
  }
  active=captureAppointment(s,c);if(!active.valid||active.jobId!==startJob.id)return finish('entry-ineligible','controlled-entry-provenance:'+active.reason);
  if(servicePath){
   // The actual service root can be assigned at creation rather than hired;
   // controlled starting qualification is still explicit, never work proof.
   if(!out.controlledFixture.qualification){const q=qualifyControlledEntry(s,startJob,false);s=q.state;out.controlledFixture.qualification=q.fixture;}
   out.controlledFixture.servicePredecessor.rootAppointment=active;
  }
  recordEntry(active);let interruptions=0,totalYears=0;
  while(totalYears<watchdog){
   c=getCatalog(s.eraId);
   if(!s.alive||s.retirement||!s.currentJobId){terminal={status:entry?'blocked':'entry-ineligible',reason:'terminal-unobserved-mutation'};return stopped();}
   const prior=s,d=settleOne(s,c,rng);
   if(d.state!==s){s=d.state;assert.equal(s.currentYear,prior.currentYear,'decision not additional year');observe(prior,s,d.action??'decision',d);if(terminal)return stopped();if(++interruptions>24)return finish('blocked','repeated-mandatory-decisions');continue;}
   if(d.reason)return finish('blocked',d.reason);
   interruptions=0;
   const job=getJobById(c,s.currentJobId,s);if(!job)return finish('blocked','active-job-missing-catalog');
   if(pendingContinuation){
    const b=s,n=ageUpYear(s,c,rng);if(n===s)return finish('blocked','mapped-station-sync-annual-blocked');
    const rec=receipt(b,n);s=n;totalYears++;if(entry){finalReceipt=rec;out.actualYears++;out.annualReceipts++;out.actualSalary+=rec.salary;out.actualPension+=rec.pension;}else{preEntryReceipt=rec;out.preEntryYears++;}
    observe(b,s,'annual');if(terminal)return stopped();continue;
   }
   const checked=captureAppointment(s,c);if(!checked.valid||checked.key!==active.key)return finish('blocked','active-scope-lost-before-work');
   if(s.age<18)out.youthAssignmentYears++;else out.verifiedStationYears++;
   if(!lifeDecisionBusy(s)){
    const authored=new Set([...(job.promotionPath.branchJobIds??[]),...(job.promotion_paths??[]),job.promotionPath.nextJobId].filter(Boolean));
    const allowed=new Set(getBranchTargetIds(job,c));
    for(const id of authored)if(!allowed.has(id)&&!out.unsupportedAuthoredLinks.some(x=>x.from===job.id&&x.to===id))out.unsupportedAuthoredLinks.push({from:job.id,to:id,era:s.eraId,reason:'authored-link-not-offered-by-current-canonical-engine'});
    const options=checkPromotionEligibility(s,c).options.filter(o=>allowed.has(o.targetJob.id));
    if(options.some(o=>o.targetJob.rankTier>=15&&!getApexPromotionGate(s,o.targetJob.rankTier).met))out.deniedPassiveApex++;
    for(let attempt=0;attempt<3&&s.alive&&s.actionsRemaining>0&&!lifeDecisionBusy(s);attempt++){
     const proofs=readApexProof(s)?.outcomes??[],ops=getAvailableJobOperations(s,c).filter(o=>!proofs.some(p=>p.id===o.id&&p.year===s.currentYear));
     const ready=ops.filter(o=>!o.statCheck||evaluateStatCheck(s,o.statCheck,c).current>=o.statCheck.threshold-8);
     const op=ready.find(o=>o.riskTier!=='routine'&&!proofs.some(p=>p.id===o.id))??ready.find(o=>!proofs.some(p=>p.id===o.id))??ready[0];
     if(op){const b=s,r=executeJobOperation(s,op.id,c,rng);if(r.success){s=r.state;assert.ok(s.actionsRemaining<=b.actionsRemaining);out.operations++;out.successfulOperations+=Number(r.passed);observe(b,s,'operation:'+op.id);if(terminal)return stopped();continue;}}
     const duty=getMinigamesForJob(job,c).filter(m=>checkJobMinigameEligibility(s,m,c).eligible&&!proofs.some(p=>p.id===m.id&&p.year===s.currentYear)).find(m=>!proofs.some(p=>p.id===m.id));
     if(!duty)break;
     const skill=duty.primaryStat==='forceLevel'?s.forceLevel:s.stats[duty.primaryStat]??40,score=Math.min(100,Math.max(0,Math.round(skill*.75+10+rng()*28))),won=score>=65;
     const b=s,r=applyMinigameOutcome(s,{mode:'job',id:duty.id,title:duty.title,won,score},c,rng);if(!r.success)break;s=r.state;out.duties++;out.successfulDuties+=Number(won);observe(b,s,'duty:'+duty.id);if(terminal)return stopped();
    }
    let opts=checkPromotionEligibility(s,c).options.filter(o=>allowed.has(o.targetJob.id));
    if(!entry&&predecessorPath){const idx=predecessorPath.findIndex(j=>j.id===job.id);if(idx<0||idx===predecessorPath.length-1)return finish('entry-ineligible',servicePath?'controlled-service-predecessor-left-target-path':'controlled-business-predecessor-left-target-path');opts=opts.filter(o=>o.targetJob.id===predecessorPath[idx+1].id);}
    const choice=opts.find(o=>o.eligible);
    if(choice){
     const gate=choice.targetJob.rankTier>=15?getApexPromotionGate(s,choice.targetJob.rankTier):getEarnedCareerPromotionGate(s,choice.targetJob.rankTier);
     if(choice.targetJob.rankTier>=15)assert.ok(gate.met,'actual earned apex gate');
     const stance=choice.rewardPreview?.dilemma?.choices?.find(x=>x.isDefault)??choice.rewardPreview?.dilemma?.choices?.[0],before=s,startedTarget=!!entry;
     const p=promoteCharacter(s,c,choice.targetJob.id,stance?.id);assert.ok(p.success,p.message);s=p.state;assert.equal(s.currentJobId,choice.targetJob.id);
     const note={year:s.currentYear,from:job.id,to:s.currentJobId,fromTier:job.rankTier,toTier:choice.targetJob.rankTier,cashDelta:s.credits-before.credits,proof:proofSnapshot(before),gateMet:gate.met,authoredNonAdjacent:choice.targetJob.rankTier!==job.rankTier+1,controlledCareer:true};
     (startedTarget?out.actualPromotions:out.preEntryPromotions).push(note);observe(before,s,'promotion');if(terminal)return stopped();continue;
    }
    out.lastBlockedPromotionReasons=opts.flatMap(o=>o.reasons).slice(0,20);
    if(opts.length&&s.age>=18&&s.actionsRemaining>0&&s.credits>5000&&opts[0].reasons.some(x=>/travel|location|planet/i.test(x))){
     const site=getRequiredPlanetsForJob(opts[0].targetJob,c).find(p=>p.id!==s.currentPlanetId);
     if(site){const b=s,tr=travelToPlanet(s,site.id,c,rng);if(tr.success){s=tr.state;observe(b,s,'actual-promotion-site-travel');if(terminal)return stopped();continue;}}
    }
    if(entry&&checkRetirementEligibility(s,c).eligible&&(out.actualYears>=5&&(opts.length===0||s.age>=60)||s.age>=Math.max(65,s.lifespanMin-5))){
     const b=s,p=retireFromCareer(s,c);assert.ok(p.success,p.message);s=p.state;observe(b,s,'retirement');if(out.careerEnd){out.careerEnd.pension=p.annualPension;out.careerEnd.bonus=p.retirementBonus;}return stopped()??finish('blocked','retirement-without-verified-closure');
    }
   }
   const b=s,n=ageUpYear(s,c,rng);if(n===s)return finish('blocked','annual-no-advance');
   const rec=receipt(b,n);s=n;totalYears++;if(entry){finalReceipt=rec;out.actualYears++;out.annualReceipts++;out.actualSalary+=rec.salary;out.actualPension+=rec.pension;}else{preEntryReceipt=rec;out.preEntryYears++;}
   assert.ok(Number.isFinite(s.credits)&&s.actionsRemaining>=0&&s.actionsRemaining<=Math.max(0,s.maxActionsPerYear??s.actionsRemaining)+10,'annual bounded state');
   observe(b,s,'annual');if(terminal)return stopped();
   if(totalYears%10===0){const m=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(m&&m.id===s.id&&m.credits===s.credits&&m.currentYear===s.currentYear);const ma=captureAppointment(m,getCatalog(m.eraId));assert.ok(ma.valid&&ma.key===active.key&&ma.employerId===active.employerId&&ma.siteId===active.siteId,'roundtrip exact assignment identity');}
  }
  return finish('censored','watchdog-years');
 }catch(error){out.error=String(error?.stack??error);try{onFailure({row,attemptIndex,state:s,error:out.error});}catch{}return finish('error','invariant-or-runtime-error');}
 finally{Date.now=now0;Math.random=rng0;}
}
export async function runCareer(row,{watchdog=280,onFailure=()=>{}}={}){
 const attempts=[];let result;
 for(let attemptIndex=0;attemptIndex<3;attemptIndex++){
  const useOlderPrelude=attemptIndex>0&&attempts.some(a=>['controlled-era-transition-before-minimum-age','controlled-age-era-window'].includes(a.reason))&&!!olderNeutralPreludePlan(row,getCatalog(row.eraId),getJobById(getCatalog(row.eraId),row.jobId));
  result=await runAttempt(row,{watchdog,onFailure,attemptIndex,useOlderPrelude});
  attempts.push({attemptIndex,attemptSeed:result.attemptSeed,owner:result.owner,actualEntry:result.actualEntry,status:result.status,reason:result.reason,setup:result.controlledFixture,entryReasons:result.entryReasons??[],controlledCapGaps:result.controlledCapGaps??[],preEntryYears:result.preEntryYears,entrySettlement:result.entrySettlement,unsupportedAuthoredLinks:result.unsupportedAuthoredLinks});
  // Only controlled qualification/setup failure can retry independently. No
  // re-rolling actual entry, end, engine error, invariant failure or watchdog.
  if(result.actualEntry||result.status!=='entry-ineligible'||result.reason==='no-valid-species-in-era')break;
 }
 return {...result,attempts,attemptCount:attempts.length,entryClassification:result.actualEntry?(result.controlledFixture?.qualification?.priorHistory?'controlled-higher-rank-rehire':'controlled-qualification-actual-hire-or-progression'):result.reason==='no-valid-species-in-era'?'intrinsic-catalog-incompatible':result.reason==='controlled-personal-cap-qualification'?'bounded-personal-cap-qualification':result.reason.startsWith('controlled-older-prelude-')?'bounded-older-prelude-unattained':result.status==='entry-ineligible'?'bounded-controlled-attempts-not-entered':'unverified'};
}
