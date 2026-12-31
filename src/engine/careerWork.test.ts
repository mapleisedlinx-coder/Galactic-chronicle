import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {ageUpYear,applyForJob,createCharacter,executeJobOperation,getAvailableJobOperations,getAnnualEconomyBreakdown,migrateCharacterState,checkJobEligibility,adoptFoundling} from './engine';
import {careerWorkView,resolveCareerWork,workSchedulePayFactor,tickCareerWork} from './careerWork';
import {getBonusApStatus} from './actionPoints';
import {meetWorkplaceTeam,ensureWorkplaceState,getPromotionReviewSummary} from './workplaceStories';
import {yearAgenda} from './yearAgenda';
import type {CharacterState,GameCatalog} from './types';

function base(c:GameCatalog,mode:'casual'|'standard'|'hard'|'survival'='standard',age=30){
 const s=createCharacter(c,{name:'Work QA',startingAge:age,eraId:c.eras.find(e=>e.id===c.jobs[0].era[0])!.id,factionId:'independent_civilian',speciesId:'human'},makeSeededRng(841));
 return {...s,credits:10000,stats:{health:100,morale:90,intellect:100,combat:80,charisma:100},factionRep:{...s.factionRep,independent_civilian:100},sandboxRules:{...s.sandboxRules,difficulty:mode},pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,pendingPromotionOffer:null} as CharacterState;
}
function hire(c:GameCatalog,mode:'casual'|'standard'|'hard'|'survival'='standard',age=30){
 const s=base(c,mode,age);
 for(const job of c.jobs.filter(j=>j.rankTier===1&&j.faction==='independent_civilian')){
  if(!checkJobEligibility(s,job,c).eligible)continue;
  const r=applyForJob(s,job.id,c);
  if(r.success&&careerWorkView(r.state,c))return {s:r.state,job};
 }
 throw Error('No lawful civilian flexible job in '+s.eraId);
}
function act(s:CharacterState,c:GameCatalog,id:string){
 const v=careerWorkView(s,c);assert.ok(v);const choice=v.choices.find(x=>x.id===id);assert.ok(choice,JSON.stringify(v));assert.equal(choice.lock,undefined);
 return resolveCareerWork(s,c,v.ticket,id);
}
function settle(s:CharacterState,c:GameCatalog){
 return ageUpYear(s,c,()=>.97);
}
function clear(s:CharacterState):CharacterState {
 return {...s,pendingEventId:null,pendingTurningPoint:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,pendingCareerMilestoneId:null};
}
function checkPaid(s:CharacterState,c:GameCatalog){
 const quote=getAnnualEconomyBreakdown(s,c,true).salary;
 const end=settle(s,c);
 const paid=end.lastBudget?.receipt?.lines.find(l=>l.sourceId==='salary')?.amount??0;
 assert.equal(paid,quote);return {end,paid};
}
test('all 15 eras and four difficulty modes: actual paid schedule, time grant, tamper/stale guards',t=>{
 let paid=0,granted=0;
 for(const era of BASE_CATALOG.eras)for(const mode of ['casual','standard','hard','survival'] as const){
   const c=buildCatalogForEra(era.id),{s,job}=hire(c,mode);
   const v=careerWorkView(s,c)!;const full=getAnnualEconomyBreakdown(s,c,true).salary;
   const reduced=act(s,c,'reduced');
   assert.equal(reduced.credits,s.credits);assert.equal(reduced.actionsRemaining,s.actionsRemaining);
   assert.equal(workSchedulePayFactor(reduced,job.id,c),.6);assert.equal(workSchedulePayFactor(reduced,'wrong',c),1);
   assert.ok(Math.abs(getAnnualEconomyBreakdown(reduced,c,true).salary-full*.6)<=1);
   assert.equal(resolveCareerWork(reduced,c,v.ticket,'pause'),reduced);
   assert.equal(resolveCareerWork(reduced,c,careerWorkView(reduced,c)!.ticket,'full'),reduced);
   const copy=migrateCharacterState(JSON.parse(JSON.stringify(reduced)))!;
   assert.equal(workSchedulePayFactor(copy,job.id,c),.6);
   const other={...copy,id:'different-owner'};assert.equal(workSchedulePayFactor(other,job.id,c),1);
   const {end,paid:amount}=checkPaid(copy,c);
   paid+=amount;const review=end.careerWork?.reviews.at(-1);
   assert.ok(review,era.id+'/'+mode+' '+JSON.stringify({work:end.careerWork,job:end.currentJobId,network:end.careerNetwork}));
   assert.equal(review.paidSalary,amount);assert.equal(review.status,'warning'); assert.equal(review.bonusAp,1);
   assert.ok(getBonusApStatus(end).used>=1);granted+=review.bonusAp;
   assert.equal(tickCareerWork(copy,end,c,amount),end,'cannot settle same review twice');
   assert.equal(workSchedulePayFactor({...copy,age:17},job.id,c),1);
 }
 t.diagnostic('60 genuine jobs, '+paid+' signed paid wages, '+granted+' earned time grants');
});
test('Hard and Survival separate documented missed work, actual duty recovers probation and rehire is lawful',()=>{
 for(const mode of ['hard','survival'] as const){
  const c=buildCatalogForEra('old_republic'),{s,job}=hire(c,mode);
  const one=clear(settle(s,c));assert.equal(one.careerWork?.reviews.at(-1)?.status,'warning');
  const two=clear(settle(one,c));assert.equal(two.careerWork?.reviews.at(-1)?.status,'probation');
  const operation=getAvailableJobOperations(two,c).find(o=>o.riskTier==='routine')!;
  assert.ok(operation);const action=executeJobOperation(two,operation.id,c,()=>0);
  assert.ok(action.success&&action.passed,action.message);
  const recovered=clear(settle(action.state,c));
  assert.equal(recovered.careerWork?.reviews.at(-1)?.status,'good');
  assert.equal(recovered.currentJobId,job.id);
  const three=clear(settle(two,c));assert.equal(three.careerWork?.reviews.at(-1)?.status,'dismissed');
  assert.equal(three.currentJobId,null);assert.ok(three.careerHistory.at(-1)?.endYear);
  assert.equal(three.apexPromotionProof,undefined);
  assert.ok(checkJobEligibility(three,job,c).reasons.some(r=>r.includes('performance separation')));
  const forged={...two,apexPromotionProof:{owner:two.id,jobId:job.id,startedYear:two.careerHistory.at(-1)!.startYear,outcomes:[{id:'forged-work',kind:'field' as const,year:two.currentYear,substantial:true}]}};
  assert.equal(clear(settle(forged,c)).careerWork?.reviews.at(-1)?.status,'dismissed');
  const four=clear(settle(three,c));
  assert.equal(four.currentJobId,null);
  const five=clear(settle(four,c));
  assert.equal(checkJobEligibility(five,job,c).eligible,true,checkJobEligibility(five,job,c).reasons.join('; '));
  const reentered=act(five,c,'reenter');
  assert.equal(reentered.currentJobId,job.id);assert.equal(careerWorkView(reentered,c)?.status,'unreviewed');
 }
});
test('voluntary pause actually ends service, no wages and no AP mint or auto reappointment',()=>{
 const c=buildCatalogForEra('clone_wars'),{s,job}=hire(c);
 const paused=act(s,c,'pause');assert.equal(paused.currentJobId,null);assert.equal(paused.credits,s.credits);
 assert.equal(paused.careerHistory.at(-1)?.endYear,s.currentYear);
 assert.equal(careerWorkView(paused,c)?.schedule,'paused');
 assert.ok(careerWorkView(paused,c)?.choices[0].lock);
 assert.equal(getAnnualEconomyBreakdown(paused,c,true).salary,0);
 const end=clear(settle(paused,c));assert.equal(end.currentJobId,null);assert.equal(end.careerHistory.at(-1)?.yearsServed,0);
 const reentered=act(end,c,'reenter');assert.equal(reentered.currentJobId,job.id);
 assert.equal(reentered.careerHistory.length,s.careerHistory.length+1);
 assert.equal(careerWorkView(reentered,c)?.schedule,'full');
});
test('active event blocks resolution, protected roles and invalid route/appointment cannot reduce salary',()=>{
 const c=buildCatalogForEra('clone_wars'),{s,job}=hire(c);
 const v=careerWorkView(s,c)!;
 const busy={...s,pendingEventId:'example'};assert.equal(resolveCareerWork(busy,c,v.ticket,'reduced'),busy);
 const reduced=act(s,c,'reduced');
 const changed={...reduced,currentPlanetId:c.planets.find(p=>p.id!==s.currentPlanetId)!.id};
 assert.equal(workSchedulePayFactor(changed,job.id,c),1);assert.equal(careerWorkView(changed,c),undefined);
 const fork={...reduced,timeline:{...reduced.timeline!,id:'another-branch'}};
 assert.equal(workSchedulePayFactor(fork,job.id,c),1);
 for(const protectedJob of c.jobs.filter(j=>/business_owner|youngling|senator|stormtrooper/i.test(j.id)).slice(0,20)){
   assert.equal(workSchedulePayFactor({...reduced,currentJobId:protectedJob.id},protectedJob.id,c),1);
 }
 const invalid={...reduced,careerWork:{...reduced.careerWork!,appointment:{...reduced.careerWork!.appointment,historyIndex:-1}}};
 const migrated=migrateCharacterState(JSON.parse(JSON.stringify(invalid)))!;assert.equal(migrated.careerWork,undefined);
});

test('all eight work scenes have actual source-conditioned alternatives through the ordinary year agenda',()=>{
 const c=buildCatalogForEra('old_republic'),{s}=hire(c);
 const stepWork=(life:CharacterState)=>{
   const op=getAvailableJobOperations(life,c).find(o=>o.riskTier==='routine')!;
   const work=executeJobOperation(life,op.id,c,()=>0);assert.ok(work.success&&work.passed);
   return clear(settle(work.state,c));
 };
 const first=stepWork(s);
 const team=meetWorkplaceTeam(first,c);assert.ok(team.success);
 const kept=stepWork(stepWork(stepWork(first)));
 const partnership=meetWorkplaceTeam(kept,c);assert.ok(partnership.success);
 const adoption=adoptFoundling(s,c,undefined,()=>.42);assert.ok(adoption.success,adoption.message);
 const parent=stepWork(adoption.state);
 const child=parent.relationships.find(r=>r.isChild)!;assert.ok(child);
 // Actual service years, not an out-of-range startingAge fixture.
 let senior=first;for(let i=0;i<29;i++)senior=stepWork(senior);
 const examples:[CharacterState,RegExp][]=[
   [s,/first shifts/i],
   [first,/reconsidering/i],
   [{...s,credits:-1},/sustainable shift/i],
   [team.state,/learning with/i],
   [partnership.state,/sharing the workload/i],
   [parent,/work around/i],
   [clear(settle(s,c)),/documented performance review/i],
   [senior,/different rhythm/i],
 ];
 for(const [state,label] of examples){
   const v=careerWorkView(state,c)!;assert.ok(v);assert.match(v.title,label,JSON.stringify(v));
   const story=yearAgenda(state,c).find(m=>m.story?.id.startsWith('career-work/'))?.story;assert.ok(story);
   assert.equal(story.title,v.title);
   const no=story.choices.find(x=>x.id==='decline')!;assert.ok(no&&!no.lock);
   const reduced=story.choices.find(x=>x.id==='reduced')!;assert.ok(reduced&&!reduced.lock);
   const declined=no.run(state),accepted=reduced.run(state);
   assert.equal(declined.credits,state.credits);assert.equal(accepted.credits,state.credits);
   assert.equal(declined.actionsRemaining,state.actionsRemaining);assert.equal(accepted.actionsRemaining,state.actionsRemaining);
   assert.equal(careerWorkView(accepted,c)?.schedule,'reduced');
   assert.equal(careerWorkView(declined,c)?.schedule,'full');
 }
 const v=careerWorkView(team.state,c)!;
 const talk=v.choices.find(o=>o.id==='discuss')!;assert.ok(talk&&!talk.lock);
 const actor=team.state.relationships.find(r=>r.role==='Boss'&&talk.label.includes(r.name))!;assert.ok(actor);
 const moved={...team.state,relationships:team.state.relationships.map(r=>r.id===actor.id?{...r,currentPlanetId:c.planets.find(p=>p.id!==r.currentPlanetId)!.id}:r)};
 assert.equal(resolveCareerWork(moved,c,v.ticket,talk.id),moved);
 const spoken=resolveCareerWork(team.state,c,v.ticket,talk.id);
 assert.equal(spoken.actionsRemaining,team.state.actionsRemaining-1);assert.equal(spoken.credits,team.state.credits);
 assert.equal(resolveCareerWork(spoken,c,v.ticket,talk.id),spoken);
});
test('negotiated workplace wage supplement also scales with real reduced hours',()=>{
 const c=buildCatalogForEra('old_republic'),{s,job}=hire(c);
 const worker={...s,workplace:{...ensureWorkplaceState(s),salaryBonusPct:20}};
 const reduced=act(worker,c,'reduced');
 const fullReview=getPromotionReviewSummary(worker,c),reducedReview=getPromotionReviewSummary(reduced,c);
 assert.ok(Math.abs(reducedReview.effectiveSalary-fullReview.effectiveSalary*.6)<=1);
 const end=settle(reduced,c);
 const bonus=end.lastBudget?.receipt?.lines.find(l=>l.sourceId==='workplace')?.amount;
 assert.equal(bonus,Math.round(job.salary*.2*.6));
});
