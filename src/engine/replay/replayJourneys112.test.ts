import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra,MILESTONES,TRANSITIONS,jobsForEra} from '../testCatalog';
import {JOURNEY_TEMPLATES,buildReplayLaunchOptions,replayStartPreview,describeReplayStart,replayView,reflectReplayJourney,abandonReplayJourney} from './index';
import {replayRun,isReplayLife} from './model';
import {createCharacter,ageUpYear,applyForJob,checkJobEligibility,getEventById,resolveEventChoice,resolveEraTransition,getTransitionOutcomeForCharacter,resolveCareerMilestone,quoteCurrentVoyage,interactWithRelationship,getAvailableJobOperations,executeJobOperation} from '../engine';
import {deferPromotionReminder} from '../simulation/promotionOffer';
import {resolveTurningPointChoice} from '../dramaticPacing';
import {dismissPendingElectionResolution} from '../elections';
import {boardQuotedVoyage} from '../frontier/hyperspace';
import {resolveCurrentWorldArrivalChoice} from '../worldStory/arrivals';
import {settlementView,actSettlement} from '../settlements';
import {retireFromCareer} from '../simulation/retirement';
import {answerPersonalMail,personalMail} from '../personalMail';
import {importGameStateFromJson} from '../simulation/saveGame';
import {exportCharacterSaveJson} from '../saves/slots';
import {getBusinessTierFromJobId} from '../businessEmpire';
import type {CharacterState as Life,GameCatalog} from '../types';
const cats=new Map<string,GameCatalog>();
const catalog=(id:string)=>{if(!cats.has(id))cats.set(id,buildCatalogForEra(id));return cats.get(id)!};
function settle(s:Life):Life{
 for(let i=0;i<20&&s.alive;i++){
  const c=catalog(s.eraId),before=s;
  if(s.pendingTransitionId){const tr=TRANSITIONS.find(x=>x.id===s.pendingTransitionId)!;const tc=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));const q=getTransitionOutcomeForCharacter(tr,s,tc).choices[0];s=resolveEraTransition(s,q.id,tc,()=>.99).state;}
  else if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
  else if(s.pendingTurningPoint){for(const q of s.pendingTurningPoint.choices){const r=resolveTurningPointChoice(s,q.id,c);if(r.state!==s){assert.equal(r.state.currentYear,s.currentYear);assert.ok(r.summary);s=r.state;break;}}}
  else if(s.pendingCareerMilestoneId){const m=MILESTONES.find(x=>x.id===s.pendingCareerMilestoneId)!;for(const q of m.choices){const r=resolveCareerMilestone(s,q.id,c);if(r.success){s=r.state;break;}}}
  else if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;for(const q of e?.choices??[]){const r=resolveEventChoice(s,q.id,c,()=>.99);if(r.success||!r.state.pendingEventId){s=r.state;break;}}}
  else if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
  else if(s.worldStory?.pendingArrival)s=resolveCurrentWorldArrivalChoice(s,'arrival_continue',c).state;
  else break;
  if(s===before)break;
 }
 return s;
}
function hire(s:Life,different=false){
 const c=catalog(s.eraId);
 if(s.currentJobId&&!different)return s;
 const q=c.jobs.find(j=>j.id!==s.currentJobId&&j.rankTier===1&&j.faction==='independent_civilian'&&!getBusinessTierFromJobId(j.id)&&checkJobEligibility(s,j,c).eligible);
 assert.ok(q,'A real legal rank1 civilian job must exist');
 const r=applyForJob(s,q.id,c);assert.ok(r.success,r.message);return r.state;
}
function advance(s:Life,n=1){
 for(let i=0;i<n;i++){s=settle(s);assert.ok(s.alive);const r=ageUpYear(s,catalog(s.eraId),()=>.99);assert.equal(r.currentYear,s.currentYear+1,'actual annual advance');s=settle(r);}
 assert.ok(s.alive);return s;
}
function bondChild(s:Life){
 const child=s.relationships.find(x=>x.id===s.replay?.anchors?.childId)!;
 assert.ok(child?.alive!==false);
 if(child.affinity>=70)return s;
 const r=interactWithRelationship(s,child.id,'mentor_child',()=>0);
 assert.ok(r.success,r.message);return r.state;
}
function move(s:Life,dest:string,household=false){
 const c=catalog(s.eraId),q=quoteCurrentVoyage(s,dest,c);assert.ok(q.allowed&&q.ticket,q.reason??'');
 const b=boardQuotedVoyage(s,q.ticket,c,()=>.99);assert.ok(b.success&&!b.triggeredEncounter,b.message);
 s=settle(b.state);const v=settlementView(s,c)!;const act=v.choices.find(x=>x.ticket.action===(household?'household':'settle')&&!x.lock);
 assert.ok(act,'Actual registered household option: '+v.choices.map(x=>x.ticket.action+':'+x.lock).join('; '));
 const next=actSettlement(s,c,act.ticket);assert.notEqual(next,s);assert.equal(s.credits-next.credits,act.credits);return next;
}
function duty(s:Life){
 const c=catalog(s.eraId),q=getAvailableJobOperations(s,c).find(x=>x.riskTier==='routine');
 assert.ok(q);const r=executeJobOperation(s,q.id,c,()=>0);assert.ok(r.success&&r.passed,r.message);return r.state;
}
function project(s:Life){
 const c=catalog(s.eraId);
 // The home may be under a genuine siege. Do not fabricate public access:
 // use a lawful trip to another open civic programme if needed.
 for(const destination of [s.currentPlanetId,'coruscant','corellia','chandrila']){
  if(destination!==s.currentPlanetId){
   const ticket=quoteCurrentVoyage(s,destination,c);
   if(!ticket.allowed||!ticket.ticket)continue;
   const boarded=boardQuotedVoyage(s,ticket.ticket,c,()=>.99);
   if(!boarded.success||boarded.triggeredEncounter)continue;
   s=settle(boarded.state);
  }
  let v=settlementView(s,c)!;
  const start=v.choices.find(x=>x.ticket.action==='start'&&!x.lock);
  if(start){const n=actSettlement(s,c,start.ticket);assert.notEqual(n,s);s=n;v=settlementView(s,c)!;}
  let q=v.choices.find(x=>['volunteer','fund','staff'].includes(x.ticket.action)&&!x.lock);
  if(!q&&start){s=advance(s);v=settlementView(s,c)!;q=v.choices.find(x=>['volunteer','fund','staff'].includes(x.ticket.action)&&!x.lock);}
  if(q){const n=actSettlement(s,c,q.ticket);assert.notEqual(n,s);return n;}
 }
 assert.fail('No actual open community project contribution');
}
const seed=112045;
test('all six new journeys are actual setup paths with all four declared difficulty/guardian policies and preview fingerprints',()=>{
 for(const t of JOURNEY_TEMPLATES)for(const [i,difficulty] of (['casual','standard','hard','survival'] as const).entries()){
  const c=catalog(t.eraId),policy=i%2?'reduced':'difficulty-default',opts=buildReplayLaunchOptions(t.id,seed,difficulty,undefined,{childMortality:policy})!;
  const preview=replayStartPreview(t.id,seed,difficulty,c,undefined,{childMortality:policy});assert.ok(preview.ok,t.id+' '+(!preview.ok?preview.error:''));
  const s=createCharacter(c,opts);assert.equal(s.age,t.startingAge);assert.equal(s.currentYear,t.startingYear);assert.ok(replayRun(s)?.version===2);assert.equal(replayRun(s)?.childMortality,policy);
  assert.equal(describeReplayStart(s,c)?.fingerprint,preview.preview.fingerprint);assert.ok(s.replay?.anchors);
  const view=replayView(s)!;assert.equal(view.endpoints.length,2);assert.equal(view.endpoints.some(e=>e.available),false);
 }
});

test('each of the six journeys reaches two materially distinct factual endings through actual commands',()=>{
 for(const t of JOURNEY_TEMPLATES){
  const c=catalog(t.eraId),options=buildReplayLaunchOptions(t.id,seed,'standard')!;
  for(const [i,e] of t.endpoints!.entries()){
   let s=settle(createCharacter(c,options));assert.ok(s.alive);let started=s;
   if(t.id==='journey_caregiving'){
    if(i===0)s=hire(s);
    s=bondChild(s);s=advance(s);s=bondChild(s);s=advance(s);s=bondChild(s);
   }else if(t.id==='journey_newcomer'){
    if(i===1)s=move(s,'naboo');
    s=hire(s);s=advance(s);
    if(i===0){const person=s.relationships.find(p=>p.id===s.replay?.anchors?.contactId)!;if(person.affinity<70){const r=interactWithRelationship(s,person.id,'deep_talk',()=>0);assert.ok(r.success);s=r.state;}}
   }else if(t.id==='journey_artisan'){
    if(i===1)s=hire(s,true);
    s=duty(s);s=advance(s);
   }else if(t.id==='journey_displaced'){
    if(i===1)s=move(s,'naboo',true);
    s=hire(s);s=advance(s,3);
   }else if(t.id==='journey_kin'){
    s=advance(s);
    const mail=personalMail(s,catalog(s.eraId)).find(m=>m.topic==='argue'&&m.person.id===s.replay?.anchors?.contactId);
    assert.ok(mail,'Actual argument letter');
    const reply=answerPersonalMail(s,mail.key,i===0?0:1,catalog(s.eraId));assert.ok(reply);s=reply.state;
    if(i===0){const contact=s.relationships.find(p=>p.id===s.replay?.anchors?.contactId)!;
      if(contact.affinity<Math.min(100,(s.replay?.anchors?.affinity??0)+10)){const r=interactWithRelationship(s,contact.id,'deep_talk',()=>0);assert.ok(r.success,r.message);s=r.state;}}
    if(i===1)s=advance(s);
   }else if(t.id==='journey_retiree'){
    s=advance(s,2);
    if(i===0){const retired=retireFromCareer(s,catalog(s.eraId));assert.ok(retired.success,retired.message);s=retired.state;}
    else s=project(s);
   }
   s=settle(s);
   const view=replayView(s);assert.ok(view,t.id+'/'+e.id+' replay metadata invalid '+JSON.stringify({replay:s.replay,age:s.age,year:s.currentYear,rules:s.sandboxRules,id:s.id,route:s.timeline?.id}));const endpoint=view.endpoints.find(x=>x.id===e.id)!;
   assert.ok(endpoint.available&&endpoint.ticket,t.id+'/'+e.id+': '+JSON.stringify({age:s.age,credits:s.credits,job:s.currentJobId,tenure:s.yearsInCurrentJob,anchors:s.replay?.anchors,goals:view.endpoints,relations:s.relationships.map(r=>({id:r.id,affinity:r.affinity,planet:r.currentPlanetId,age:r.age,alive:r.alive}))}));
   const reflected=reflectReplayJourney(s,e.id,endpoint.ticket);assert.ok(reflected.success,reflected.message);
   assert.equal(reflected.state.credits,s.credits);assert.equal(reflected.state.actionsRemaining,s.actionsRemaining);assert.equal(reflected.state.currentJobId,s.currentJobId);assert.equal(reflected.state.replay?.reflection?.id,e.id);
   assert.equal(reflectReplayJourney(reflected.state,e.id,endpoint.ticket).state,reflected.state);
   assert.equal(reflectReplayJourney(started,e.id,endpoint.ticket).state,started);
   const saved=importGameStateFromJson(exportCharacterSaveJson(reflected.state));assert.ok(saved.success&&saved.state,saved.message);
   assert.equal(replayView(saved.state)?.status,'reflected');assert.equal(saved.state.replay?.reflection?.id,e.id);assert.ok(isReplayLife(saved.state));
   const free=abandonReplayJourney(saved.state,replayView(saved.state)?.abandonTicket);
   assert.ok(free.success&&isReplayLife(free.state));assert.equal(replayView(free.state)?.status,'free');assert.equal(free.state.replay?.reflection?.id,e.id);
  }
 }
});
