import type {CharacterState as Life, GameCatalog,JobData,RelationshipRecord} from '../types';
import type {Story} from '../lifeStories';
import {catalogForCharacter} from '../governance/registry';
import {isJobAgeEligible} from '../ageAndRoleGates';
import {getJobById,getMinigamesForJob} from '../catalogIndex';
import {getJobArchetype} from '../careerCategories';
import {getBusinessTierFromJobId} from '../businessEmpire';
import {careerNetwork, employerFor, clearCareerAppointment} from '../careerNetwork';
import {careerArcTimeline} from '../careerArcs/context';
import {careerArcBook} from '../careerArcs/state';
import {readApexProof} from '../governance/apexProof';
import {getMeritAssignments} from '../simulation/jobMeritProfiles';
import {getAvailableJobOperations} from '../simulation/jobOperations';
import {lifeDecisionBusy} from '../lifeAvailability';
import {difficultyPolicy} from '../difficulty';
import {getRequiredPlanetsForJob} from '../jobLocation';
import {applyForJob,checkJobEligibility,resignFromJob} from '../simulation/employment';
import {checkRetirementEligibility,retireFromCareer} from '../simulation/retirement';
import {grantBonusActionPoints,hasActionPoints,spendActionPoint} from '../actionPoints';
import {recordPersonInteraction,identityFor} from '../people/personality';
import {clamp,closeCurrentCareerEntry} from '../enginePrimitives';
import {makeChronicle,prependChronicle} from '../chronicle/entries';
import {careerWorkBook,sameWorkAppointment,type CareerWorkBook,type WorkAppointment,type WorkReview,type WorkSchedule,type WorkReviewStatus} from './model';
export {readCareerWork} from './model';
import {careerProjectStories} from './project';
export {careerProjectView,resolveCareerProject,careerProjectBook} from './project';

const wageFactor=.6;
const playable=(s:Life)=>s.age>=18&&!lifeDecisionBusy(s)&&!s.pendingProceduralEvent&&s.sandboxRules?.challenge==null&&!s.retirement;
const ordinary=(s:Life,job:JobData)=>job.rankTier>=1&&job.rankTier<=5&&!getBusinessTierFromJobId(job.id)&&
  (job.faction==='independent_civilian'||!!job.civilianInstitution)&&!job.serviceGroup&&(!s.serviceObligation||s.serviceObligation.status==='released')&&
  !s.electionState?.heldOffice&&!job.requirements.force.requiredSensitive&&!job.requirements.force_sensitivity&&
  ['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(job));
type Context={c:GameCatalog;job:JobData;appointment:WorkAppointment;employerName:string};
function context(s:Life,raw:GameCatalog):Context|undefined {
  if(s.age<18||!s.alive||s.prison||s.retirement||s.sandboxRules?.challenge!=null||!s.currentJobId)return;
  const c=catalogForCharacter(raw,s),job=getJobById(c,s.currentJobId);
  if(!job||!ordinary(s,job)||!isJobAgeEligible(s.age,job)||!job.era.includes(s.eraId)||
    (job.requirements.species?.length&&!job.requirements.species.includes(s.speciesId))||
    (job.requirements.originId&&job.requirements.originId!==s.originId))return;
  const open=s.careerHistory.map((h,i)=>({h,i})).filter(x=>x.h.endYear==null);
  const row=open[0],n=careerNetwork(s),employer=n.active;
  if(open.length!==1||!row||row.h.jobId!==job.id||row.h.rankTier!==job.rankTier||row.h.title!==job.title||
    row.h.factionId!==job.faction||!Number.isSafeInteger(row.h.startYear)||!employer||!Number.isSafeInteger(n.assignedYear)||
    n.assignedYear!<s.currentYear-s.age||n.assignedYear!>s.currentYear)return;
  // A commuting/remote post has its own canonical station. The arrangement does not
  // follow a transferred employee across worlds or automatically create a remote job.
  const expected=employerFor({...s,currentPlanetId:employer.planetId},c,job,false);
  if(expected.id!==employer.id||expected.specialty!==employer.specialty||expected.factionId!==employer.factionId||expected.civilianLineId!==employer.civilianLineId||employer.planetId!==s.currentPlanetId||!c.planets.some(p=>p.id===employer.planetId))return;
  const places=getRequiredPlanetsForJob(job,c);
  if(places.length&&!places.some(p=>p.id===employer.planetId))return;
  return {c,job,employerName:expected.name,appointment:{jobId:job.id,employerId:employer.id,historyIndex:row.i,
    startYear:row.h.startYear,assignedYear:n.assignedYear!,route:careerArcTimeline(s),planetId:employer.planetId}};
}
function currentBook(s:Life,ctx:Context):CareerWorkBook {
  const b=careerWorkBook(s);
  return b&&!b.separation&&sameWorkAppointment(b.appointment,ctx.appointment)?b:
    {owner:s.id,version:1,appointment:ctx.appointment,schedule:'full',reviews:[]};
}
export function workSchedulePayFactor(s:Life,payJobId:string|null|undefined,c:GameCatalog):number {
  if(!s.careerWork||!payJobId||payJobId!==s.currentJobId)return 1;
  const ctx=context(s,c);
  return ctx&&currentBook(s,ctx).schedule==='reduced'?wageFactor:1;
}
export interface CareerWorkChoice {id:string;label:string;detail:string;lock?:string}
export interface CareerWorkView {
  jobTitle:string;employerName:string;schedule:WorkSchedule;payFactor:number;status:WorkReviewStatus;
  lastReview?:WorkReview;title:string;text:string;ticket:string;choices:CareerWorkChoice[];
}
type Theme='entry'|'caregiving'|'strain'|'partnership'|'mentoring'|'recovery'|'pivot'|'retirement';
function people(s:Life,ctx:Context){
  const actors=s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.id!==s.id&&
    s.relationships.filter(x=>x.id===r.id||identityFor(x).key===identityFor(r).key).length===1&&
    r.currentPlanetId===s.currentPlanetId);
  const contact=(role:RegExp)=>actors.find(r=>r.workplaceEmployer===ctx.appointment.employerId&&(r.age??0)>=18&&role.test(r.role));
  return {mentor:contact(/^(Boss|Professional mentor)$/i),rival:contact(/^Rival$/i),colleague:contact(/^Coworker$/i),
    child:actors.find(r=>r.isChild&&(r.age??99)<18)};
}
function storyContext(s:Life,ctx:Context,b:CareerWorkBook):{theme:Theme;title:string;text:string;person?:RelationshipRecord}{
  const p=people(s,ctx),review=b.reviews.at(-1),role=ctx.job.title;
  const duties=getMeritAssignments(ctx.job,s.age,getJobArchetype(ctx.job));
  if(review?.status==='warning'||review?.status==='probation')return {theme:'recovery',title:'A documented performance review',text:'Your last year lacked successful assigned work. '+(p.rival?p.rival.name+' can discuss the record, but not waive it. ':'')+'Complete an actual duty or successful career chapter this year to recover.',person:p.rival??p.mentor};
  if(checkRetirementEligibility(s,ctx.c).eligible)return {theme:'retirement',title:'A different rhythm after work',text:'You meet the existing retirement requirements. Retire through the actual pension calculation, keep the job, or reduce hours.'};
  if(p.child)return {theme:'caregiving',title:'Work around '+p.child.name+'’s needs',text:'Your actual dependent is still growing up. Reduce paid hours for time together or keep your present schedule.',person:p.child};
  if(s.credits<0||s.stats.health<50||s.stats.morale<45)return {theme:'strain',title:'A sustainable shift',text:(s.credits<0?'Your household has a negative cash balance. Keeping full hours may protect your budget. ':'Your current health or morale is strained. ')+'A reduced schedule trades 40% of wages for a little time after the next paid year.'};
  if(s.currentYear===ctx.appointment.startYear)return {theme:'entry',title:'The first shifts as '+role,text:'Your actual appointment at '+ctx.employerName+' starts with '+duties[0]?.title.toLowerCase()+'. Set your working hours or continue the current arrangement.'};
  if(p.mentor&&s.yearsInCurrentJob<4)return {theme:'mentoring',title:'Learning with '+p.mentor.name,text:'Talk about your actual remit and next duty. Advice alone does not count as successful work.',person:p.mentor};
  if(p.colleague)return {theme:'partnership',title:'Sharing the workload with '+p.colleague.name,text:'Coordinate your schedules with your real colleague. This changes a relationship, not your qualification or pay.',person:p.colleague};
  return {theme:'pivot',title:'Reconsidering '+role,text:'Your role’s next real duty is '+duties[0]?.title.toLowerCase()+'. Keep the appointment, change the schedule, or take a genuine break and later reapply.'};
}
const locked=(s:Life)=>!hasActionPoints(s)?'Needs 1 AP':undefined;
const ticket=(s:Life,b:CareerWorkBook,theme:string,person?:RelationshipRecord)=>JSON.stringify([s.id,s.currentYear,b.appointment,b.schedule,b.changedYear,b.lastSceneYear,b.separation,theme,person?.id,person&&identityFor(person).key]);
export function careerWorkView(s:Life,c:GameCatalog):CareerWorkView|undefined{
  const ctx=context(s,c);
  if(!ctx){
    const b=careerWorkBook(s);
    if(!b?.separation||s.currentJobId||!playable(s))return;
    const actual=catalogForCharacter(c,s),job=getJobById(actual,b.appointment.jobId);
    if(!job||!ordinary(s,job))return;
    const reasons=checkJobEligibility(s,job,actual).reasons;
    return {jobTitle:job.title,employerName:'Previous appointment',schedule:'paused',payFactor:0,status:b.reviews.at(-1)?.status??'unreviewed',
      lastReview:b.reviews.at(-1),title:'Returning after time away',text:'This appointment actually ended. No wages or rank accumulate while away; returning requires the ordinary employment checks.',
      ticket:ticket(s,b,'reentry'),choices:[{id:'reenter',label:'Reapply for '+job.title,detail:'Ordinary hiring rules; no guaranteed appointment or restored merit.',lock:reasons[0]}]};
  }
  const b=currentBook(s,ctx),story=storyContext(s,ctx,b),status=b.reviews.at(-1)?.status??'unreviewed';
  const gate=!playable(s)?'Resolve the current decision first.':b.changedYear===s.currentYear?'Working hours already changed this year.':undefined;
  const choices:CareerWorkChoice[]=[b.schedule==='reduced'?
    {id:'full',label:'Return to full-time hours',detail:'100% canonical annual wages; no new schedule bonus.',lock:gate}:
    {id:'reduced',label:'Request reduced hours',detail:'60% canonical annual wages; up to +1 AP only after a real paid year (shared bonus cap).',lock:gate},
    {id:'pause',label:'Leave this job for a career break',detail:'Actual employment ends. No wage, service or rank accrual while away; normal reapplication required.',lock:gate}];
  if(story.theme==='retirement')choices.push({id:'retire',label:'Retire through the pension system',detail:'Use the existing eligibility and payout; no new bonus.',lock:gate});
  if(story.person&&(story.person.age??0)>=6)choices.push({id:'discuss',label:'Talk with '+story.person.name,detail:'1 AP · small genuine relationship interaction, not job proof.',lock:b.lastSceneYear===s.currentYear?'Already discussed this year.':!playable(s)?'Resolve the current decision first.':locked(s)});
  choices.push({id:'decline',label:'Leave the arrangement unchanged',detail:'No cost or new proof.',lock:b.lastSceneYear===s.currentYear||!playable(s)?'Not available now.':undefined});
  return {jobTitle:ctx.job.title,employerName:ctx.employerName,schedule:b.schedule,payFactor:b.schedule==='reduced'?wageFactor:1,status,lastReview:b.reviews.at(-1),
    title:story.title,text:story.text,ticket:ticket(s,b,story.theme,story.person),choices};
}
const note=(s:Life,title:string,body:string):Life=>({...s,chronicle:prependChronicle(makeChronicle(s,'careerWork','career',title,body),s.chronicle)});
export function resolveCareerWork(s:Life,c:GameCatalog,expected:string,id:string):Life{
  const v=careerWorkView(s,c),choice=v?.choices.find(x=>x.id===id);
  if(!v||v.ticket!==expected||!choice||choice.lock||!playable(s))return s;
  const ctx=context(s,c);
  if(!ctx){
    const b=careerWorkBook(s);
    if(id!=='reenter'||!b)return s;
    return applyForJob(s,b.appointment.jobId,c).state;
  }
  const b=currentBook(s,ctx), story=storyContext(s,ctx,b);
  if(id==='retire')return retireFromCareer(s,ctx.c).state;
  if(id==='pause'){
    const end=resignFromJob(s,ctx.c);
    return end.currentJobId?s:note({...end,careerWork:{...b,schedule:'paused',changedYear:s.currentYear,lastSceneYear:s.currentYear,separation:'voluntary'}},'Career break','You closed the actual appointment at '+ctx.employerName+'. You can apply again under the ordinary eligibility rules.');
  }
  if(id==='reduced'||id==='full')return note({...s,careerWork:{...b,schedule:id,changedYear:s.currentYear,lastSceneYear:s.currentYear}},'Work schedule changed',choice.detail);
  if(id==='discuss'&&story.person&&(story.person.age??0)>=6){
    const paid=spendActionPoint(s,'career-work-discussion',1);
    if(!paid.allowed)return s;
    return note({...paid.state,careerWork:{...b,lastSceneYear:s.currentYear},relationships:paid.state.relationships.map(r=>r.id===story.person!.id?
      recordPersonInteraction(s,{...r,affinity:clamp(r.affinity+Math.round(3*paid.multiplier),0,100)},'support','Discussed responsibilities and time at '+ctx.employerName+'.'):r)},'A conversation about work','Discussed real responsibilities with '+story.person.name+'. No duty or qualification was awarded.');
  }
  if(id==='decline')return {...s,careerWork:{...b,lastSceneYear:s.currentYear}};
  return s;
}
export function careerWorkStories(s:Life,c:GameCatalog):Story[]{
  const v=careerWorkView(s,c),projects=careerProjectStories(s,c);
  if(!v||!playable(s)||careerWorkBook(s)?.lastSceneYear===s.currentYear)return projects;
  return [{id:'career-work/'+s.currentYear,title:v.title,text:v.text,priority:v.status==='warning'||v.status==='probation'?1:3,choices:v.choices.map(x=>({...x,run:(latest=s)=>resolveCareerWork(latest,c,v.ticket,x.id)}))},...projects];
}
/** Only the completed paid appointment year can create a review or time credit. */
export function tickCareerWork(before:Life,end:Life,c:GameCatalog,paidSalary:number):Life{
  if(!end.alive||end.prison||end.currentYear!==before.currentYear+1||!before.currentJobId||before.currentJobId!==end.currentJobId||!Number.isSafeInteger(paidSalary)||paidSalary<=0)return end;
  const a=context(before,c),z=context(end,c);
  if(!a||!z||!sameWorkAppointment(a.appointment,z.appointment))return end;
  const b=currentBook(before,a);
  const existing=careerWorkBook(end);
  if(existing&&sameWorkAppointment(existing.appointment,a.appointment)&&existing.reviews.some(r=>r.year===end.currentYear))return end;
  if(b.reviews.some(r=>r.year===end.currentYear)||!getMeritAssignments(a.job,before.age,getJobArchetype(a.job)).length)return end;
  // A pending decision or detention can remove a real opportunity for the whole
  // year; review is skipped, rather than mistaking legal inability for poor work.
  if(!playable(before)||before.maxActionsPerYear<=0)return end;
  const ops=getAvailableJobOperations(before,a.c);
  if(!ops.some(o=>o.riskTier==='routine'))return end;
  const fieldIds=new Set(ops.map(o=>o.id)),dutyIds=new Set(getMinigamesForJob(a.job,a.c).map(m=>m.id));
  const proof=readApexProof(before)?.outcomes.filter(o=>o.year===before.currentYear&&
    (o.kind==='field'&&fieldIds.has(o.id)||o.kind==='duty'&&dutyIds.has(o.id)))??[];
  const arcs=careerArcBook(before).arcs.filter(r=>r.origin.jobId===a.job.id&&r.origin.employerId===a.appointment.employerId&&
    r.origin.timeline===a.appointment.route&&r.origin.historyIndex===a.appointment.historyIndex&&r.origin.assignedYear===a.appointment.assignedYear)
    .flatMap(r=>r.receipts.filter(x=>x.year===before.currentYear&&x.ap>0&&['success','recovered'].includes(x.outcome)).map(x=>r.id+'/'+x.choice));
  const proofCount=Math.min(32,new Set([...proof.map(o=>o.kind+'/'+o.id),...arcs]).size),successful=proofCount>0;
  const last=b.reviews.at(-1);
  let streak=0;
  for(let i=b.reviews.length-1;i>=0;i--){const r=b.reviews[i];if(r.successful||r.year!==before.currentYear-streak)break;streak++;}
  const p=difficultyPolicy(before);
  const status:WorkReviewStatus=successful?'good':streak===0?'warning':p.demanding&&streak>=2?'dismissed':'probation';
  const grant=b.schedule==='reduced'?grantBonusActionPoints(end,1,'Completed reduced-hours year'):undefined;
  const review:WorkReview={year:end.currentYear,successful,proofCount,status,paidSalary,bonusAp:grant?.granted??0};
  let result:Life={...(grant?.state??end),careerWork:{...b,reviews:[...b.reviews,review].slice(-12)}};
  if(status==='dismissed'){
    // No fake lower appointment or severance. Close the real appointment only;
    // prior earnings, qualifications and previously held ranks remain history.
    result=clearCareerAppointment({...result,currentJobId:null,careerHistory:closeCurrentCareerEntry(result.careerHistory,result.currentYear),
      yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,politicalPromotionBoost:0,
      careerWork:{...result.careerWork!,schedule:'paused',changedYear:result.currentYear,separation:'dismissed'}});
    return note(result,'Performance separation · '+a.job.title,'Three consecutive documented eligible years lacked successful work. Your current appointment ended; prior credentials remain. Reapplication follows the normal employment rules and review interval.');
  }
  if(status!==last?.status||grant?.granted)return note(result,status==='good'?'Performance review accepted':status==='warning'?'Performance warning':'Performance probation',
    (successful?proofCount+' current-appointment work receipt(s) accepted.':'No successful current-year assigned work recorded. Complete a real duty or successful career chapter next year.')+
    (grant?.granted?' Completed reduced-hours pay of '+paidSalary+' cr; +1 AP under the existing bonus cap.':''));
  return result;
}
