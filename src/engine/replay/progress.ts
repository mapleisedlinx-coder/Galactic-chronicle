import type {CharacterState} from '../types';
import {readApexProof} from '../governance/apexProof';
import {registeredResidenceId,readSettlementBook} from '../settlements/model';
import {ensureDebtState} from '../creditSinks';
import {historyFor} from '../sharedLife';
import {hasPendingRoutineDecision} from '../lifeAvailability';
import {replayRun,replayTemplate,replayMode,type ReplayRun,type ReplayReflection} from './model';

export function replayReserve(s:CharacterState){
 const loanPrincipal=ensureDebtState(s).activeLoans.reduce((sum,l)=>sum+l.principalRemaining,0);
 return {cash:s.credits,loanPrincipal,net:s.credits-loanPrincipal};
}
function workYears(s:CharacterState,r:ReplayRun,jobId?:string){
 return s.careerHistory.filter(h=>h.startYear>=r.startedYear&&(!jobId||h.jobId===jobId)&&h.source!=='sovereign-scenario').reduce((sum,h)=>sum+h.yearsServed,0);
}
function met(s:CharacterState,r:ReplayRun,id:string):string|undefined{
 const years=s.currentYear-r.startedYear,proof=readApexProof(s);
 switch(r.templateId){
  case 'worker':{const served=s.careerHistory.find(h=>h.startYear>=r.startedYear&&h.yearsServed>=2);return id==='serve'&&served?'career/'+served.jobId+'/'+served.startYear:id==='duty'&&proof?.outcomes[0]?'work/'+proof.outcomes[0].id:undefined;}
  case 'caregiver':{const child=s.relationships.find(p=>p.id===r.setupChildId&&p.isChild&&p.alive!==false);
   return years>=3&&!!child&&(child.age??0)>=(r.setupChildAge??0)+3&&(id==='reserve'?s.alive&&replayReserve(s).net>=500:id==='care'&&child.affinity>=70)?'child/'+child.id+'/'+s.currentYear:undefined;}
  case 'scholar':{const served=s.careerHistory.find(h=>h.startYear>=r.startedYear&&h.yearsServed>=1);return id==='diploma'&&(s.completedEducationIds??[]).includes('edu_sector_diploma')?'education/edu_sector_diploma':id==='first_work'&&served?'career/'+served.jobId+'/'+served.startYear:undefined;}
  case 'exile':return id==='survive'?s.alive&&years>=3?'survival/'+s.currentYear:undefined:id==='settle'&&registeredResidenceId(s)===s.currentPlanetId&&s.currentPlanetId!==s.birthPlanetId?'residence/'+s.currentPlanetId:undefined;
  case 'survivor':return id==='survive'?s.alive&&years>=5?'survival/'+s.currentYear:undefined:id==='recover'&&s.alive&&!s.prison&&replayReserve(s).net>=750?'household-net-reserve/'+s.currentYear:undefined;
  case 'explorer':{const records=Object.values(s.worldStory?.worldRecords??{}),complete=records.find(w=>w.storyCompleted);return id==='worlds'&&records.filter(w=>w.visits>0).length>=3?'actual-world-visits/'+s.currentYear:id==='story'&&complete?'local-story/'+complete.planetId:undefined;}
 }
}
export function tickReplayProgress(s:CharacterState):CharacterState{
 const r=replayRun(s);if(!r||replayMode(r)!=='active')return s;
 const t=replayTemplate(r.templateId)!;
 const evidence=[...(r.goalEvidence??[])];
 const newly=t.goals.flatMap(g=>{
   if(r.completedGoalIds.includes(g.id))return [];
   const sourceId=met(s,r,g.id);return sourceId?[{id:g.id,year:s.currentYear,sourceId}]:[];
 });
 if(!newly.length)return s;
 const ids=t.goals.filter(g=>r.completedGoalIds.includes(g.id)||newly.some(e=>e.id===g.id)).map(g=>g.id);
 return {...s,replay:{...r,completedGoalIds:ids,goalEvidence:[...evidence,...newly].slice(0,2),...(ids.length===t.goals.length&&t.goals.length?{completedYear:s.currentYear}:{})}};
}

type OutcomeFact={sourceId:string;summary:string};
const source=(sourceId:string,summary:string):OutcomeFact=>({sourceId,summary});
function endpointFact(s:CharacterState,r:ReplayRun,id:string):OutcomeFact|undefined{
 const a=r.anchors,years=s.currentYear-r.startedYear;
 if(!a||years<0)return;
 const child=a.childId?s.relationships.find(p=>p.id===a.childId&&p.isChild&&p.alive!==false):undefined;
 const contact=a.contactId?s.relationships.find(p=>p.id===a.contactId&&p.alive!==false):undefined;
 const reserve=replayReserve(s).net,worked=workYears(s,r),residence=registeredResidenceId(s)??s.settlements?.residence.planet??s.birthPlanetId;
 const proof=readApexProof(s),duty=proof?.outcomes.find(o=>o.year>=r.startedYear);
 switch(r.templateId){
  case 'journey_caregiving':
   if(!child||years<2||(child.age??0)<(a.childAge??0)+2||child.affinity<70)return;
   if(id==='work_and_care'&&worked>=1&&reserve>=500)return source('child/'+child.id+'/employment/'+s.currentYear,`You cared for ${child.name} for ${years} years, with affinity ${child.affinity}, ${worked} actual working years and ${reserve.toLocaleString()} cr net reserve.`);
   if(id==='home_and_care'&&!s.currentJobId)return source('child/'+child.id+'/home/'+s.currentYear,`You cared for ${child.name} for ${years} years, with affinity ${child.affinity}; no appointment is currently held.`);
   break;
  case 'journey_newcomer':
   if(worked<1)return;
   if(id==='home_roots'&&residence===a.home&&s.currentPlanetId===a.home&&contact&&contact.affinity>=70)return source('contact/'+contact.id+'/home/'+a.home,`You stayed at your original home, maintained ${contact.name}'s bond (affinity ${contact.affinity}), and worked ${worked} actual years.`);
   if(id==='new_roots'&&registeredResidenceId(s)&&residence!==a.home&&residence===s.currentPlanetId&&s.currentJobId&&s.yearsInCurrentJob>=1)return source('residence/'+residence+'/job/'+s.currentJobId,`You registered and lived at ${residence} with ${s.yearsInCurrentJob} actual years in the current appointment.`);
   break;
  case 'journey_artisan':
   if(!s.currentJobId||!duty||s.yearsInCurrentJob<1)return;
   if((id==='same_craft'&&s.currentJobId===a.jobId)||(id==='new_trade'&&s.currentJobId!==a.jobId))return source('work/'+s.currentJobId+'/'+duty.id,`You served ${s.yearsInCurrentJob} year(s) in the current appointment and completed recorded work ${duty.id}.`);
   break;
  case 'journey_displaced':
   if(!child||!a.causeId||years<3||(child.age??0)<(a.childAge??0)+3||child.currentPlanetId!==residence)return;
   if(id==='rebuild_here'&&residence===a.home&&reserve>=500)return source(a.causeId+'/home/'+a.home,`Your household remained at its home through ${years} years with ${child.name} and ${reserve.toLocaleString()} cr net reserve.`);
   if(id==='rebuild_elsewhere'&&registeredResidenceId(s)&&residence!==a.home&&s.currentPlanetId===residence)return source(a.causeId+'/residence/'+residence,`You and ${child.name} survived ${years} years and actually share the newly registered residence on ${residence}.`);
   break;
  case 'journey_kin':{
   if(!contact||a.affinity===undefined)return;
   const history=historyFor(s,contact),argument=history.mail.argue;
   if(argument?.answered===undefined)return;
   if(id==='repair_bond'&&argument.argumentChoice===0&&!history.estranged&&contact.affinity>=Math.min(100,a.affinity+10))return source('contact/'+contact.id+'/argument/'+argument.answered,`You addressed the actual disagreement; ${contact.name}'s affinity changed from ${a.affinity} to ${contact.affinity}.`);
   if(id==='separate_lives'&&years>=2&&(argument.argumentChoice===1||argument.argumentChoice===2))return source('contact/'+contact.id+'/boundary/'+argument.answered,`You acknowledged or set a boundary after the disagreement. ${contact.name} remains a real family member; remaining strain is not erased.`);
   break;
  }
  case 'journey_retiree':{
   if(worked<2)return;
   if(id==='quiet_retirement'&&s.retirement&&s.retirement.retiredYear>=r.startedYear&&!s.currentJobId)return source('retirement/'+s.retirement.retiredYear,`You completed ${worked} actual working years and retired lawfully in ${s.retirement.retiredYear}.`);
   const book=readSettlementBook(s.settlements);
   const service=book?.projectReceipts?.find(x=>x.owner===s.id&&x.year>=r.startedYear&&['volunteer','fund','staff','coordinate'].includes(x.action));
   if(id==='community_service'&&service)return source('project/'+service.planet+'/'+service.kind+'/'+service.started+'/'+service.year+'/'+service.action,`You served ${worked} actual working years and made a documented ${service.action} contribution to the ${service.kind} project.`);
   break;
  }
 }
}
const scope=(r:ReplayRun,s:CharacterState,id:string,sourceId:string|null)=>JSON.stringify([r.owner,r.route,s.currentYear,r.templateId,r.definitionVersion??1,id,sourceId]);
function versioned(r:ReplayRun):ReplayRun{
 return {...r,version:2,launchSeed:r.launchSeed??r.seed,definitionVersion:r.definitionVersion??1,catalogVersion:r.catalogVersion??'legacy-10.9',childMortality:r.childMortality??'difficulty-default',mode:replayMode(r)};
}
export function replayView(s:CharacterState){
 const r=replayRun(s);if(!r)return;
 const t=replayTemplate(r.templateId)!,status=replayMode(r);
 const active=status==='active',blocked=!s.alive||s.prison||hasPendingRoutineDecision(s);
 const goals=status==='free'?[]:t.goals.map(g=>{
  const historicalCompleted=r.completedGoalIds.includes(g.id),current=!!met(s,r,g.id);
  return {...g,completed:historicalCompleted||current,historicalCompleted,current};
 });
 const endpoints=(t.endpoints??[]).map(e=>{
  const fact=endpointFact(s,r,e.id),available=!!fact&&active&&!blocked;
  const reason=available?null:!active?'This journey is already concluded.':blocked?'Finish the current required decision first.':e.detail;
  return {...e,available,reason,ticket:available?scope(r,s,e.id,JSON.stringify([fact!.sourceId,fact!.summary])):undefined};
 });
 const abandonLocked=status==='free'||!s.alive||(t.kind==='ruler'&&s.sovereignScenario?.endedYear===undefined);
 return {templateId:t.id,title:t.title,description:t.description,seed:r.seed,launchSeed:r.launchSeed??r.seed,difficulty:r.difficulty,startedAge:r.startedAge,startedYear:r.startedYear,
  definitionVersion:r.definitionVersion??1,catalogVersion:r.catalogVersion??'legacy-10.9',childMortality:r.childMortality??'difficulty-default',situation:r.situation,status,goals,endpoints,
  completed:status==='reflected'||goals.length>0&&goals.every(g=>g.completed),completedYear:r.completedYear,reflection:r.reflection,currentReserve:replayReserve(s),abandonTicket:abandonLocked?undefined:scope(r,s,'abandon',JSON.stringify([status,r.completedGoalIds,r.reflection?.id]))};
}
/** Reflection records only actual existing facts. No AP, credits, authority or
 * global rewards; an old option cannot reflect a changed life or year. */
export function reflectReplayJourney(s:CharacterState,id:string,ticket?:string):{state:CharacterState;success:boolean;message:string}{
 const r=replayRun(s),view=replayView(s),entry=view?.endpoints.find(e=>e.id===id);
 if(!r||!entry?.available||!ticket||entry.ticket!==ticket)return {state:s,success:false,message:'Review the current factual journey outcome before reflecting.'};
 const fact=endpointFact(s,r,id)!;
 const reflection:ReplayReflection={id,label:entry.label,summary:fact.summary,sourceId:fact.sourceId,year:s.currentYear,owner:s.id,route:r.route};
 return {state:{...s,replay:{...versioned(r),mode:'reflected',reflection}},success:true,message:'Journey reflected. Continue freely with this life; no reward or rank granted.'};
}
export function abandonReplayJourney(s:CharacterState,ticket?:string):{state:CharacterState;success:boolean;message:string}{
 const r=replayRun(s),view=replayView(s);
 if(!r||!ticket||view?.abandonTicket!==ticket)return {state:s,success:false,message:'Review the current journey or lawfully leave office first.'};
 const reflection:ReplayReflection=r.reflection??{id:'abandoned',label:'A different path',summary:'Optional goals were set aside. '+r.completedGoalIds.length+' historical goals were recorded; the life remains independent.',year:s.currentYear,owner:s.id,route:r.route};
 return {state:{...s,replay:{...versioned(r),mode:'free',reflection}},success:true,message:'Journey goals set aside. Continue this isolated life freely.'};
}
