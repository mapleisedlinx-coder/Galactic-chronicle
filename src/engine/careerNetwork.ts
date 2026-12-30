import { activeServiceComrade } from './lifeSaga/service';
import { credentialReadiness } from './professionMastery';
import type { CharacterState as Life, GameCatalog, JobData } from './types';
import { getJobById } from './catalogIndex';
import { getJobArchetype } from './careerCategories';
import { getMeritSpecialty, getMeritAssignments, type MeritSpecialty } from './simulation/jobMeritProfiles';
import { getBusinessTierFromJobId } from './businessEmpire';
import { isJobAgeEligible } from './ageAndRoleGates';
import { lifeDecisionBusy } from './lifeAvailability';
import { closeCurrentCareerEntry, clamp } from './enginePrimitives';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { planetEconomy } from './regions';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import type { Story } from './lifeStories';
import { recordPersonInteraction } from './people/personality';

const institutions:Record<MeritSpecialty,string> = {
 infantry:'Ground Service Command',recon:'Survey Corps',navy:'Fleet Personnel Office',pilot:'Flight Operations',racing:'Racing Association',
 logistics:'Freight Cooperative',engineering:'Systems Workshop',droids:'Droid Service Cooperative',forging:'Craft Guild',
 medicine:'Care Network',research:'Research Institute',agriculture:'Growers Cooperative',salvage:'Recovery Cooperative',
 media:'HoloNet Bureau',hospitality:'Hospitality Guild',finance:'Exchange Office',trade:'Merchants Cooperative',
 governance:'Civic Administration',diplomacy:'Delegation Office',intelligence:'Assessment Office',justice:'Records Tribunal',
 force:'Training Enclave',jedi:'Jedi Enclave',sith:'Sith Academy',relic:'Heritage Archive',bounty:'Guild Chapter',
 smuggling:'Independent Freight Circle',syndicate:'Commercial Circle',mandalorian:'Clan Chapter',service:'Service Cooperative'
};
export interface Employer { id:string; name:string; planetId:string; factionId:string; specialty:MeritSpecialty; civilianLineId?:string }
export type InterviewApproach='practical'|'references';
export interface CareerInterview { jobId:string; year:number; employer:Employer; approach:InterviewApproach; merit:number; detail:string; used?:boolean }
export interface CareerNetwork {
 owner:string; active?:Employer; assignedYear?:number; interview?:CareerInterview;
 records:string[]; lastCareerStoryYear?:number; lastServiceYear?:number; serviceReceipts:Record<string,number>; notice?:{jobId:string;year:number};
}
const initial=(s:Life):CareerNetwork=>({owner:s.id,records:[],serviceReceipts:{}});
export function careerNetwork(s:Life):CareerNetwork {
 const n=s.careerNetwork;
 if(!n||n.owner!==s.id||!Array.isArray(n.records)||!n.serviceReceipts||typeof n.serviceReceipts!=='object')return initial(s);
 return n;
}
const specialtyFor=(job:JobData)=>getMeritSpecialty(job,getJobArchetype(job));
const available=(s:Life)=>s.age>=18&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
export function employerFor(s:Life,c:GameCatalog,job:JobData,continuing=false):Employer {
 const specialty=specialtyFor(job); const n=careerNetwork(s);
 const prior=n.active;
 if(continuing&&prior&&prior.specialty===specialty&&prior.factionId===job.faction&&prior.civilianLineId===job.civilianInstitution?.lineId)return prior;
 const planet=c.planets.find(p=>p.id===s.currentPlanetId)?.name??'Local';
 const faction=c.factions.find(f=>f.id===job.faction)?.shortName??'Independent';
 return {id:[job.faction,s.currentPlanetId,...(job.civilianInstitution?[job.civilianInstitution.lineId]:[]),specialty].join('/'),planetId:s.currentPlanetId,factionId:job.faction,specialty,civilianLineId:job.civilianInstitution?.lineId,
 name:job.civilianInstitution ? job.civilianInstitution.employerName+' · '+planet : (getBusinessTierFromJobId(job.id)&&s.businessEmpire?.companyName)||((job.faction==='independent_civilian'?planet:faction+' · '+planet)+' '+institutions[specialty])};
}
/** Adopt the real appointment into the network, including automatic postings,
 * promotions and scripted hires which bypass the job registry application. */
export function syncCareerNetwork(s:Life,c:GameCatalog):Life {
 if(s.age<18||!s.alive||s.sandboxRules?.challenge!=null)return s;
 const n=careerNetwork(s), job=getJobById(c,s.currentJobId);
 if(!job||!isJobAgeEligible(s.age,job))return clearCareerAppointment(s);
 const employer=employerFor(s,c,job,true);
 if(n.active?.id===employer.id){
   if(!available(s))return s;
   const risk=layoffRisk(s,c,job,employer);
   if(!risk)return n.notice?{...s,careerNetwork:{...n,notice:undefined}}:s;
   // The institution really cuts a post only after a two-year notice and
   // continuing adverse local conditions; protecting rank/credentials.
   if(n.notice?.jobId===job.id&&s.currentYear-n.notice.year>=2&&(s.promotionMerit??0)<20){
     const closed=closeEmployment(s,job,employer,Math.round(job.salary*.15));
     return {...closed,careerNetwork:{...n,active:undefined,assignedYear:undefined,notice:undefined,lastCareerStoryYear:s.currentYear,records:[...n.records,'Position abolished following two years of documented local downturn.'].slice(-50)}};
   }
   if(n.notice?.jobId===job.id)return s;
   return addNote({...s,careerNetwork:{...n,notice:{jobId:job.id,year:s.currentYear}}},'Employment at risk · '+job.title,
     employer.name+' reported persistent pressure from '+(risk.label??'a downturn')+'. A position review is available in My Life; two years of unresolved low-merit decline can abolish the position.');
 }
 return {...s,relationships:scopeRelations(s,employer.id),workplace:s.workplace&&n.active&&n.active.id!==employer.id?{...s.workplace,salaryBonusPct:0}:s.workplace,careerNetwork:{...n,active:employer,assignedYear:s.currentYear,notice:undefined,
 records:[...n.records,employer.name+' confirmed the appointment as '+job.title+'.'].slice(-50)}};
}
const formerRoles:Record<string,string>={Boss:'Former supervisor',Coworker:'Former coworker',Rival:'Former workplace rival'};
const activeRoles=Object.fromEntries(Object.entries(formerRoles).map(([active,former])=>[former,active]));
/** Cancel only the employer-specific compensation and roster appointment, not
 * earned credentials or shared memories. A later hire cannot revive old pay. */
export function clearCareerAppointment(s:Life):Life {
 const n=careerNetwork(s);
 if(!n.active&&!n.notice&&!(s.workplace?.salaryBonusPct))return s;
 return {...s,relationships:scopeRelations(s,undefined),workplace:s.workplace?{...s.workplace,salaryBonusPct:0}:s.workplace,
  careerNetwork:{...n,active:undefined,assignedYear:undefined,notice:undefined}};
}
function scopeRelations(s:Life,employerId:string|undefined){
 return s.relationships.map(r=>{
   if(!r.workplaceEmployer)return r;
   const role=r.workplaceEmployer===employerId?(activeRoles[r.role]??r.role):(formerRoles[r.role]??r.role);
   return role===r.role?r:{...r,role};
 });
}
export function activeEmployer(s:Life,c:GameCatalog):Employer|undefined {
 const job=getJobById(c,s.currentJobId); if(!job)return;
 return employerFor(s,c,job,true);
}
function interviewReference(s:Life,job:JobData){
 const p=s.relationships.find(r=>r.alive!==false&&!r.detained&&r.affinity>=65&&r.occupation&&(
 (r.occupation.toLowerCase().includes(job.title.toLowerCase())&&job.title.length>5)||
 r.workplaceEmployer?.endsWith('/'+specialtyFor(job))));
 return p;
}
export function interviewBrief(s:Life,c:GameCatalog,job:JobData,approach:InterviewApproach){
 const employer=employerFor(s,c,job); const assignment=getMeritAssignments(job,s.age,getJobArchetype(job))[0];
 const v=assignment.stat==='forceLevel'?s.forceLevel:s.stats[assignment.stat as 'intellect'|'combat'|'charisma'];
 const ref=interviewReference(s,job);
 const credential=credentialReadiness(s,job);
 const score=(approach==='practical'?(v??0):Math.max(s.stats.charisma,ref?75:0))+credential;
 const merit=score>=65?6:score>=40?3:1;
 return {employer,merit,detail:(approach==='practical'?assignment.title+'. '+assignment.subtitle:
 (ref?'Discuss your actual work with '+ref.name+'.':'Explain your own work record and motivation; no invented referral.'))+(credential?' Matching professional qualification: +'+credential+' interview readiness.':'')};
}
export function savePreparedInterview(s:Life,c:GameCatalog,job:JobData,approach:InterviewApproach):Life{
 if(!available(s)||!isJobAgeEligible(s.age,job)||!['practical','references'].includes(approach))return s;
 const n=careerNetwork(s); if(n.interview?.year===s.currentYear)return s;
 const b=interviewBrief(s,c,job,approach);
 return {...s,careerNetwork:{...n,interview:{...b,jobId:job.id,approach,year:s.currentYear}}};
}
/** Only a successfully settled appointment may consume preparation. No fictional
 * employer can override the real age/species/faction eligibility or release quote. */
export function recordCareerHire(before:Life,after:Life,c:GameCatalog,job:JobData):Life{
 if(before.age<18||before.sandboxRules?.challenge!=null)return after;
 const n=careerNetwork(before);
 const employer=employerFor(after,c,job);
 const prep=!n.interview?.used&&n.interview?.year===before.currentYear&&n.interview.jobId===job.id&&n.interview.employer?.id===employer.id?n.interview:undefined;
 // Business owners employ themselves; no contract interview bonus.
 const bonus=getBusinessTierFromJobId(job.id)?0:prep?Math.min(prep.merit,interviewBrief(before,c,job,prep.approach).merit):0;
 const text=employer.name+' confirmed '+job.title+(prep&&bonus?' after a '+prep.approach+' interview; +'+bonus+' initial merit.':'.');
 return {...after,relationships:scopeRelations(after,employer.id),promotionMerit:clamp((after.promotionMerit??0)+bonus,0,100),
 workplace:after.workplace&&(!before.currentJobId||!n.active||n.active.id!==employer.id)?{...after.workplace,salaryBonusPct:0}:after.workplace,
 careerNetwork:{...n,active:employer,assignedYear:after.currentYear,notice:undefined,interview:prep?{...prep,used:true}:n.interview,
 records:[...n.records,text].slice(-50)},
 chronicle:after.chronicle.map((e,i)=>i===0&&e.type==='career'?{...e,body:e.body+' '+text}:e)};
}
function addNote(s:Life,title:string,body:string):Life{
 return {...s,chronicle:prependChronicle(makeChronicle(s,'careerNetwork','career',title,body),s.chronicle)};
}
function changeBond(s:Life,id:string,delta:number,action?:string,text?:string){return {...s,relationships:s.relationships.map(r=>r.id===id?(action&&text?recordPersonInteraction(s,{...r,affinity:clamp(r.affinity+delta,0,100)},action,text):{...r,affinity:clamp(r.affinity+delta,0,100)}):r)};}
function eligibleJob(s:Life,c:GameCatalog){
 const job=getJobById(c,s.currentJobId);
 return available(s)&&job&&isJobAgeEligible(s.age,job)&&!getBusinessTierFromJobId(job.id)?job:undefined;
}
const civilLayoff=(s:Life,job:JobData)=>!getBusinessTierFromJobId(job.id)&&(job.faction==='independent_civilian'||Boolean(job.civilianInstitution))&&(!s.serviceObligation||s.serviceObligation.status==='released')&&!s.electionState?.heldOffice&&['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(job));
function layoffRisk(s:Life,c:GameCatalog,job:JobData,employer:Employer){
 const economy=planetEconomy(s,c,employer.planetId);
 return civilLayoff(s,job)&&s.yearsInCurrentJob>=2&&economy.pay<=-12&&economy.business<=-15?economy:undefined;
}
function closeEmployment(s:Life,job:JobData,employer:Employer,severance:number){
 const credits=s.credits+severance;
 return addNote({...clearCareerAppointment(s),relationships:scopeRelations(s,undefined),currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,pendingPromotionOffer:null,
 careerHistory:closeCurrentCareerEntry(s.careerHistory,s.currentYear),credits,peakCredits:Math.max(s.peakCredits,credits),
 stats:{...s.stats,morale:clamp(s.stats.morale-5,0,100)}},'Position abolished · '+job.title,employer.name+' closed your position. Received '+severance+' credits of severance; your qualifications and rank history remain.');
}
type WorkChoice='review'|'severance'|'mentor'|'rival'|'pass';
function workplaceScene(s:Life,c:GameCatalog,choice?:WorkChoice,expectedJob?:string,expectedYear?:number):Story[]|Life{
 const job=eligibleJob(s,c), n=careerNetwork(s), employer=activeEmployer(s,c);
 if(!job||!employer||!n.active||n.lastCareerStoryYear===s.currentYear||s.yearsInCurrentJob<2)return choice?s:[];
 const downturn=layoffRisk(s,c,job,employer);
 if(!downturn&&(s.currentYear-(n.assignedYear??s.currentYear))%4!==2)return choice?s:[];
 const contacts=s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.workplaceEmployer===employer.id);
 const mentor=contacts.find(r=>r.role==='Boss'||r.role==='Professional mentor');
 const rival=contacts.find(r=>r.role==='Rival');
 const assignment=getMeritAssignments(job,s.age,getJobArchetype(job))[1];
 const stat=assignment.stat==='forceLevel'?s.forceLevel:s.stats[assignment.stat as 'intellect'|'combat'|'charisma'];
 const credential=credentialReadiness(s,job);
 const readiness=Math.round(credential+(stat??0)+Math.min(10,s.yearsInCurrentJob)+Math.min(10,(s.promotionMerit??0)/10)+(mentor&&mentor.affinity>=60?8:0));
 const threshold=downturn?70:55;
 const severance=Math.round(job.salary*.15);
 const qualificationNote=credential?' · +'+credential+' qualification readiness':'';
 const title=downturn?'Position review · '+employer.name:'An opportunity at '+employer.name;
 const update=(next:Life,summary:string)=>({...next,careerNetwork:{...n,active:next.currentJobId?n.active:undefined,assignedYear:next.currentJobId?n.assignedYear:undefined,notice:undefined,lastCareerStoryYear:s.currentYear,records:[...n.records,summary].slice(-50)}});
 if(choice){
   if(expectedJob!==job.id||expectedYear!==s.currentYear)return s;
   let next=s;
   if(downturn){
     if(choice==='severance')return update(closeEmployment(s,job,employer,severance),'Accepted severance from '+employer.name);
     if(choice!=='review')return s;
     if(readiness<threshold)return update(closeEmployment(s,job,employer,severance),'Position review failed at '+employer.name);
     next=addNote({...s,promotionMerit:clamp((s.promotionMerit??0)+5,0,100)},title,'Your documented record secured continued employment.');
   }else{
     if(choice==='mentor'||choice==='rival'){
       if(!hasActionPoints(s)||(choice==='mentor'&&!mentor)||(choice==='rival'&&!rival))return s;
       const ap=spendActionPoint(s,'career-network-'+choice);if(!ap.allowed)return s;
       const partner=choice==='mentor'?mentor!:rival!;
       next=changeBond(ap.state,partner.id,choice==='mentor'?6:4,choice==='mentor'?'support':'repair','You worked with '+partner.name+' at '+employer.name+' on '+assignment.title+'.');
       next={...next,promotionMerit:clamp((next.promotionMerit??0)+(readiness>=threshold?8:3),0,100)};
       next=addNote(next,title,'You worked with '+partner.name+' on '+assignment.title.toLowerCase()+'. Your supervisor recorded the result.');
     }else if(choice==='pass')next=addNote(s,title,'You kept your ordinary assignment rather than taking on additional responsibilities.');
     else return s;
   }
   return update(next,title);
 }
 if(!downturn&&!mentor&&!rival)return [];
 const respond=(k:WorkChoice)=>()=>workplaceScene(s,c,k,job.id,s.currentYear) as Life;
 return [{id:'career-network-'+job.id+'-'+s.currentYear,title,text:downturn?
   (downturn.label??'A local downturn')+' affected demand on '+(c.planets.find(p=>p.id===employer.planetId)?.name??'your employer’s world')+'. The employer is reviewing your actual performance, not your faction.':
   employer.name+' has a new assignment for you: '+assignment.title+'. '+assignment.subtitle+(s.currentPlanetId!==employer.planetId?' You will discuss the assignment by HoloNet with your old team.':''),
   priority:downturn?1:3,choices:downturn?[
   {id:'review',label:'Defend your position with your record',detail:'Free · readiness '+readiness+'/'+threshold+qualificationNote+' · '+(readiness>=threshold?'retain job, +5 merit':'position ends, +'+severance+' cr severance, −5 morale'),run:respond('review')},
   {id:'severance',label:'Accept the offered separation',detail:'Free · lose job · '+severance+' cr severance · −5 morale',run:respond('severance')}]:
   [...(mentor?[{id:'mentor',label:'Ask '+mentor.name+' to guide the assignment',detail:'1 AP · '+(readiness>=threshold?8:3)+' merit · +6 bond'+qualificationNote,lock:hasActionPoints(s)?undefined:'Need 1 AP',run:respond('mentor')}]:[]),
   ...(rival?[{id:'rival',label:'Invite '+rival.name+' to share the work',detail:'1 AP · '+(readiness>=threshold?8:3)+' merit · +4 bond'+qualificationNote,lock:hasActionPoints(s)?undefined:'Need 1 AP',run:respond('rival')}]:[]),
   {id:'pass',label:'Keep your usual assignment',detail:'Free · no promotion reward',run:respond('pass')}]}];
}

function formerComrade(s:Life,c:GameCatalog){
 const n=careerNetwork(s);
 return s.relationships.filter(r=>r.serviceIdentity?.owner===s.id&&r.serviceIdentity.tours>0&&r.alive!==false&&!r.detained&&
 !activeServiceComrade(s,c,r)&&Number.isSafeInteger(r.serviceIdentity.metYear)&&
 s.currentYear-(r.serviceIdentity.metYear??s.currentYear)>=3&&s.currentYear-(n.serviceReceipts[r.id]??(r.serviceIdentity.metYear??s.currentYear))>=4)
 .sort((a,b)=>(n.serviceReceipts[a.id]??a.serviceIdentity!.metYear!)-(n.serviceReceipts[b.id]??b.serviceIdentity!.metYear!))[0];
}
function comradeStory(s:Life,c:GameCatalog):Story[]{
 if(!available(s))return [];
 const n=careerNetwork(s),r=formerComrade(s,c);if(!r||n.lastServiceYear===s.currentYear)return [];
 const enemy=!!r.autonomousLife&&Boolean(c.factions.find(f=>f.id===s.factionId)?.rivals.includes(r.autonomousLife.factionId));
 const label=enemy?'Across opposing flags':r.affinity<35?'An old service rivalry':r.affinity>=60?'A friend from your service years':'An old service acquaintance';
 const office=s.electionState?.heldOffice;
 const canEndorse=!enemy&&r.affinity>=60&&!!office&&r.autonomousLife?.factionId===office.factionId&&['civic','service'].includes(r.autonomousLife.track);
 const answer=(choice:'reconnect'|'boundary'|'leave'|'endorse')=>{
   if(!available(s)||formerComrade(s,c)?.id!==r.id||n.lastServiceYear===s.currentYear)return s;
   const delta=choice==='endorse'?4:choice==='reconnect'?(enemy?3:8):choice==='boundary'?-3:0;
   if(choice==='endorse'&&!canEndorse)return s;
   const note=choice==='endorse'?'Your former comrade publicly endorsed your current office, explaining your actual shared service record.':choice==='reconnect'?'You exchanged personal news and remembered the old unit. No allegiance or classified information was exchanged.':choice==='boundary'?'You acknowledged shared tours but kept professional boundaries.':'You left the old message unanswered.';
   const next=changeBond(s,r.id,delta,choice==='reconnect'?'repair':choice==='endorse'?'support':undefined,note);
   if(choice==='endorse'&&office&&next.electionState)next.electionState={...next.electionState,heldOffice:{...office,approvalRating:clamp(office.approvalRating+3,0,100)}};
   return addNote({...next,careerNetwork:{...n,lastServiceYear:s.currentYear,serviceReceipts:{...n.serviceReceipts,[r.id]:s.currentYear}}},label+' · '+r.name,note);
 };
 return [{id:'service-reunion-'+r.id+'-'+s.currentYear,title:label+' · '+r.name,
 text:r.name+' served '+r.serviceIdentity!.tours+' tour(s) with you. '+(r.occupation?'Now working as '+r.occupation+'. ':'')+(enemy?'Their current allegiance is opposed to yours. ':r.affinity<35?'Your old differences remain unresolved. ':'')+'They sent a message through the personal HoloNet.',priority:2,choices:[
 {id:'reconnect',label:'Reconnect privately',detail:'Free · +'+(enemy?3:8)+' bond · no faction change',run:()=>answer('reconnect')},
 ...(canEndorse?[{id:'endorse',label:'Accept their public endorsement',detail:'Free · +3 current office approval · +4 bond',run:()=>answer('endorse')}]:[]),
 {id:'boundary',label:'Keep the relationship professional',detail:'Free · −3 bond',run:()=>answer('boundary')},
 {id:'leave',label:'Do not answer',detail:'Free · no resource change',run:()=>answer('leave')}]}];
}
export function careerNetworkStories(s:Life,c:GameCatalog):Story[]{return [...workplaceScene(s,c) as Story[],...comradeStory(s,c)];}
