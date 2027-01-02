import type {CharacterState as Life,GameCatalog,JobData} from '../types';
import type {Story} from '../lifeStories';
import {actualCareerStation} from '../careerNetwork';
import {catalogForCharacter} from '../governance/registry';
import {getJobArchetype,getJobById,getMinigamesForJob} from '../catalogIndex';
import {getMeritSpecialty} from '../simulation/jobMeritProfiles';
import {getAvailableJobOperations} from '../simulation/jobOperations';
import {getBusinessTierFromJobId} from '../businessCareer';
import {lifeDecisionBusy} from '../lifeAvailability';
import {belongsToService} from '../serviceObligations';
import {careerArcTimeline} from '../careerArcs/context';
import {readApexProof} from '../governance/apexProof';
import {readSettlementBook} from '../settlements/model';
import {freightManifestId} from '../freightManifest';
import {spendActionPoint} from '../actionPoints';
import {actionCostLabel} from '../actionCostLabel';
import {makeChronicle,prependChronicle} from '../chronicle/entries';
import {sameWorkAppointment,type WorkAppointment} from './model';
import {careerProjectBook,type CareerProjectKind,type CareerProjectRecord,type ProjectEvidence} from './projectModel';
export {careerProjectBook,readCareerProjects} from './projectModel';

const templates:Record<CareerProjectKind,{title:string;summary:string;first:string;review:string}>={
 clinical:{title:'Confidential clinical follow-up',summary:'Document your actual simulated care duty without inventing a named patient or an independent treatment outcome.',first:'Record the completed clinical duty',review:'Review the later care-quality evidence'},
 research:{title:'Repeatable evidence study',summary:'Keep the actual completed observation or instrument-duty record; distinguish verified work from an unconfirmed discovery.',first:'Record the initial research evidence',review:'Review the later independent evidence'},
 technical:{title:'Repair and quality validation',summary:'Record a real completed diagnostic or fabrication assignment, then validate a distinct later duty. No new equipment or installation is invented.',first:'Record the completed quality check',review:'Review the later validation'},
 commerce:{title:'Lawful delivery margin review',summary:'Document your actual current role duty, then review a real paid personal cargo delivery from this worksite. This is not an employer contract, wage or budget.',first:'Record a completed commercial duty',review:'Review the actual paid delivery margin'},
 community:{title:'Local community service follow-up',summary:'Document a real local community-project contribution and later distinct professional duty. No office, public funding or community outcome is awarded by the review.',first:'Record the actual community contribution',review:'Review the later service evidence'},
 service:{title:'Assigned service accountability',summary:'Document an actual earned duty under the recorded service obligation, then review a distinct later duty. No fabricated personnel, command or independent discharge.',first:'Record a completed assigned duty',review:'Review the later service record'},
};
type Context={c:GameCatalog;job:JobData;record:Omit<CareerProjectRecord,'openedYear'>;planetName:string;lock?:string};
function context(s:Life,raw:GameCatalog):Context|undefined{
 if(!s.alive||s.age<18||s.retirement||s.sandboxRules?.challenge!=null)return;
 const c=catalogForCharacter(raw,s),job=getJobById(c,s.currentJobId),station=actualCareerStation(s,c);
 if(!job||!station||job.id!==station.job.id||job.rankTier<1||job.rankTier>5||getBusinessTierFromJobId(job.id)||s.electionState?.heldOffice)return;
 if(job.faction!==s.factionId&&job.faction!=='independent_civilian'&&!job.civilianInstitution)return;
 const specialty=getMeritSpecialty(job,getJobArchetype(job));
 const protectedService=s.serviceObligation?.status==='active'&&belongsToService(s.serviceObligation,job,c);
 let kind:CareerProjectKind|undefined;
 if(protectedService)kind='service';
 else if((!s.serviceObligation||s.serviceObligation.status==='released')&&(job.faction==='independent_civilian'||job.civilianInstitution)&&!job.serviceGroup&&!job.requirements.force.requiredSensitive&&!job.requirements.force_sensitivity){
  if(specialty==='medicine')kind='clinical';
  else if(specialty==='research')kind='research';
  else if(['engineering','droids','forging'].includes(specialty))kind='technical';
  else if(['logistics','trade'].includes(specialty))kind='commerce';
  else if(['governance','hospitality','agriculture'].includes(specialty))kind='community';
 }
 if(!kind)return;
 const planetName=c.planets.find(p=>p.id===station.employer.planetId)?.name;if(!planetName)return;
 const a:WorkAppointment={jobId:job.id,employerId:station.employer.id,historyIndex:station.historyIndex,startYear:station.startedYear,
  assignedYear:s.careerNetwork!.assignedYear!,route:careerArcTimeline(s),planetId:station.employer.planetId};
 const lock=lifeDecisionBusy(s)||s.pendingProceduralEvent?'Resolve the current decision first.':s.currentPlanetId!==a.planetId?'Return to the documented workplace on '+planetName+' first.':undefined;
 return {c,job,planetName,lock,record:{kind,appointment:a,jobTitle:job.title,jobFaction:job.faction,rankTier:job.rankTier,specialty,employerName:station.employer.name}};
}
function duty(s:Life,ctx:Context,p:CareerProjectRecord,after?:ProjectEvidence):ProjectEvidence|undefined{
 const ops=new Map(getAvailableJobOperations(s,ctx.c).map(o=>[o.id,o.title]));
 const games=new Map(getMinigamesForJob(ctx.job,ctx.c).map(o=>[o.id,o.title]));
 const proof=readApexProof(s,ctx.c,ctx.job)?.outcomes??[];
 for(const r of proof){
  if(r.year!==s.currentYear||r.year<p.openedYear||after&&(r.year<=after.year||r.id===after.sourceId)||!['field','duty'].includes(r.kind))continue;
  const title=(r.kind==='field'?ops:games).get(r.id);if(!title)continue;
  return {kind:r.kind as 'field'|'duty',sourceId:r.id,year:r.year,title};
 }
}
function community(s:Life,p:CareerProjectRecord):ProjectEvidence|undefined{
 const book=readSettlementBook(s.settlements);if(!book||book.owner!==s.id||book.year>s.currentYear)return;
 const r=book.projectReceipts?.find(v=>v.owner===s.id&&v.era===s.eraId&&v.planet===p.appointment.planetId&&v.year===s.currentYear&&v.year>=p.openedYear&&v.progressAfter>v.progressBefore&&
  (v.ap>0||v.apWaived===true||v.personalCredits>0)&&(!v.employerId||v.employerId===p.appointment.employerId&&v.jobId===p.appointment.jobId));
 if(!r)return;
 return {kind:'community',sourceId:JSON.stringify([r.planet,r.kind,r.started,r.year,r.action]),year:r.year,title:r.kind+' community contribution · progress '+r.progressBefore+' → '+r.progressAfter};
}
function freight(s:Life,ctx:Context,p:CareerProjectRecord,first:ProjectEvidence):ProjectEvidence|undefined{
 const safe=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=100_000_000;
 const route=s.timeline?.id??s.id;
 for(const r of s.winds?.reports??[]){
  const d=r.delivery;
  if(r.action!=='delivered'||r.owner!==s.id||r.route!==route||!d||d.mode==='relief'||!['fixed','open'].includes(d.mode)||
   r.year!==s.currentYear||r.year<=first.year||d.dispatchYear<p.openedYear||d.dispatchYear>=r.year||!Number.isSafeInteger(d.dispatchYear)||d.from!==p.appointment.planetId||
   !ctx.c.planets.some(v=>v.id===d.from)||!ctx.c.planets.some(v=>v.id===d.to)||d.from===d.to||
   !['bacta_vials','doonium_plates','coaxium_hyperfuel','aurodium_bullion'].includes(d.item)||
   ![d.cost,d.paidNow,d.heldBasis,d.gross].every(safe)||d.paidNow<=0||d.paidNow+d.heldBasis!==d.cost||d.margin!==d.gross-d.cost||r.amount!==d.gross)continue;
  const expected=freightManifestId(s,{year:d.dispatchYear,from:d.from,to:d.to,item:d.item,mode:d.mode});
  if(r.shipmentId!==expected)continue;
  return {kind:'freight',sourceId:expected,year:r.year,title:ctx.c.planets.find(v=>v.id===d.from)!.name+' → '+ctx.c.planets.find(v=>v.id===d.to)!.name+' · actual paid '+d.gross+' cr; cost basis '+d.cost+' cr; margin '+(d.margin>=0?'+':'')+d.margin+' cr',gross:d.gross,cost:d.cost,margin:d.margin};
 }
}
type Choice={id:'start'|'record'|'review'|'close';label:string;detail:string;lock?:string};
export type CareerProjectView={title:string;text:string;kind:CareerProjectKind;stage:'offer'|'active'|'review'|'completed'|'closed';appointmentTitle:string;employerName:string;planetName:string;scope:string;evidence:string[];choices:Choice[];ticket:string};
const scope='Optional appointment account only. Existing paid duties retain their original rewards; this adds no merit, credentials, rank, wages or authority.';
function candidate(s:Life,c:GameCatalog){
 const ctx=context(s,c),b=careerProjectBook(s);
 const p=ctx?b.projects.find(v=>sameWorkAppointment(v.appointment,ctx.record.appointment)):b.projects[0];
 if(!ctx&&!p)return;
 const kind=ctx?.record.kind??p!.kind,template=templates[kind],record=p??{...ctx!.record,openedYear:s.currentYear};
 const same=!!ctx&&sameWorkAppointment(record.appointment,ctx.record.appointment)&&record.kind===ctx.record.kind&&record.specialty===ctx.record.specialty&&record.rankTier===ctx.record.rankTier&&record.jobTitle===ctx.record.jobTitle&&record.jobFaction===ctx.record.jobFaction;
 const stage:CareerProjectView['stage']=record.review?'completed':record.closedYear!==undefined||!same?'closed':!p?'offer':!p.first?'active':'review';
 const lock=ctx?.lock;
 const source=ctx&&!lock&&p&&!p.review&&p.closedYear===undefined?(p.first?kind==='commerce'?freight(s,ctx,p,p.first):duty(s,ctx,p,p.first):kind==='community'?community(s,p):duty(s,ctx,p)):undefined;
 const reviewPay=stage==='review'&&source&&!lock?spendActionPoint(s,'career-project-review',1):undefined;
 const choices:Choice[]=stage==='offer'?[{id:'start',label:'Open this optional work account',detail:'0 AP · no change to pay or promotion proof',lock}]:
  stage==='active'?[{id:'record',label:template.first,detail:source?.title??(kind==='community'?'Complete an actual local community-project contribution.':'Complete an actual successful role operation or duty.'),lock:lock??(!source?'No matching actual source yet.':undefined)},{id:'close',label:'Archive without review',detail:'0 AP · preserve existing evidence only',lock}]:
  stage==='review'?[{id:'review',label:template.review,detail:actionCostLabel(s,1,0)+' · '+(source?.title??(kind==='commerce'?'A later actual paid cargo delivery from this worksite is required.':'A distinct successful role duty in a later year is required.')),lock:lock??(!source?'No matching later-year evidence yet.':reviewPay&&!reviewPay.allowed?reviewPay.message:undefined)},{id:'close',label:'Archive without review',detail:'0 AP · no extra reward',lock}]:[];
 const evidence=[p?.first&&'Initial · '+p.first.year+' · '+p.first.title,p?.review&&'Reviewed · '+p.review.source.year+' · '+p.review.source.title].filter((v):v is string=>!!v);
 const ticket=JSON.stringify([s.id,s.currentYear,record,stage,source,lock,choices,s.annualApLedger?.actionUsage?.['career-project-review']??0]);
 const view:CareerProjectView={title:template.title,text:template.summary,kind,stage,appointmentTitle:record.jobTitle,employerName:record.employerName,planetName:ctx?.planetName??c.planets.find(x=>x.id===record.appointment.planetId)?.name??'Earlier recorded station',scope,evidence,choices,ticket};
 return {view,source,record,b,p};
}
export const careerProjectView=(s:Life,c:GameCatalog):CareerProjectView|undefined=>candidate(s,c)?.view;
export function resolveCareerProject(s:Life,c:GameCatalog,ticket:string,id:string):Life{
 const q=candidate(s,c),choice=q?.view.choices.find(x=>x.id===id);if(!q||q.view.ticket!==ticket||!choice||choice.lock)return s;
 const {record,b,p,source}=q;let next=s,r=record,title='',body='';
 if(id==='start'&&!p){title='Work account opened';body='Opened '+q.view.title+' for the actual '+r.jobTitle+' appointment. No reward or authority awarded.';}
 else if(id==='record'&&source&&!r.first){r={...r,first:source};title='Work evidence documented';body=source.title+'. Underlying work had its ordinary outcome; no new reward.';}
 else if(id==='review'&&source&&r.first){const pay=spendActionPoint(s,'career-project-review',1);if(!pay.allowed)return s;next=pay.state;r={...r,review:{year:s.currentYear,ap:pay.spentCost,source}};title='Work account reviewed';body=source.title+'. Reviewed the earlier evidence and this distinct later outcome. No new merit, pay, qualification or promotion.';}
 else if(id==='close'){r={...r,closedYear:s.currentYear};title='Work account archived';body='Kept the recorded evidence without further obligations or rewards.';}
 else return s;
 const projects=[r,...b.projects.filter(x=>x!==p).map(x=>id==='start'&&!x.review&&x.closedYear===undefined?{...x,closedYear:s.currentYear}:x)].slice(0,12);
 return {...next,careerProject:{...b,projects},chronicle:prependChronicle(makeChronicle(next,'career-project','career',title,body),next.chronicle)};
}
export function careerProjectStories(s:Life,c:GameCatalog):Story[]{
 const v=careerProjectView(s,c);if(!v||v.stage==='offer'||!v.choices.some(x=>!x.lock&&x.id!=='close'))return [];
 return [{id:'career-project/'+v.kind,title:v.title,text:v.text,priority:3,choices:v.choices.map(x=>({...x,run:(latest=s)=>resolveCareerProject(latest,c,v.ticket,x.id)}))}];
}
