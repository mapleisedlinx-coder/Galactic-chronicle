import {canonicalCareerEmployerKey,verifiedCareerStation,verifiedOpenCareerRow,careerAttendanceForJob,type CareerStation} from './careerStationCore';
import {getRequiredPlanetsForJob} from './jobLocation';
import {catalogForCharacter} from './governance/registry';
import {difficultyPolicy} from './difficulty';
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
import { identityFor,personalBoundaryFor,recordPersonInteraction } from './people/personality';
import { familyReferralCandidates, validFamilyReferral, familyReferralRedeemed, readFamilyReferralReceipt, FAMILY_REFERRAL_AP_KEY, type FamilyReferralTicket, type FamilyReferralReceipt } from './familyReferral';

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
export type InterviewApproach='practical'|'references'|'family';
export interface CareerInterview { jobId:string; year:number; employer:Employer; approach:InterviewApproach; merit:number; detail:string; used?:boolean; familyReferral?:FamilyReferralTicket }
export interface CareerNetwork {
 owner:string; active?:Employer; assignedYear?:number; interview?:CareerInterview;
 familyReferralUsed?:boolean; familyReferralReceipt?:FamilyReferralReceipt;
 records:string[]; lastCareerStoryYear?:number; lastServiceYear?:number; serviceReceipts:Record<string,number>; notice?:CareerDisruptionNotice; lastDisruption?:CareerDisruptionReceipt;
}
export interface CareerDisruptionNotice {jobId:string;year:number;owner?:string;route?:string;employerId?:string;planetId?:string;historyIndex?:number;startedYear?:number;causeId?:string;lastYear?:number;observedYears?:number;severe?:boolean;difficulty?:import('./difficulty').LifeDifficulty}
export interface CareerDisruptionReceipt {owner:string;route:string;year:number;causeId:string;jobId:string;employerId:string;planetId:string;historyIndex:number;startedYear:number;severance:number;outcome:'closed'}
const route=(s:Life)=>s.timeline?.id??s.id;
const initial=(s:Life):CareerNetwork=>({owner:s.id,records:[],serviceReceipts:{}});
export function careerNetwork(s:Life):CareerNetwork {
 const n=s.careerNetwork;
 if(!n||n.owner!==s.id||!Array.isArray(n.records)||!n.serviceReceipts||typeof n.serviceReceipts!=='object')return familyReferralRedeemed(s)?{...initial(s),familyReferralUsed:true,familyReferralReceipt:readFamilyReferralReceipt(s,n?.familyReferralReceipt)}:initial(s);
 return n;
}
const specialtyFor=(job:JobData)=>getMeritSpecialty(job,getJobArchetype(job));
const available=(s:Life)=>s.age>=18&&!lifeDecisionBusy(s)&&!s.pendingProceduralEvent&&s.sandboxRules?.challenge==null;
export function employerFor(s:Life,c:GameCatalog,job:JobData,continuing=false):Employer {
 const specialty=specialtyFor(job); const n=careerNetwork(s);
 const prior=n.active;
 if(continuing&&prior&&prior.specialty===specialty&&prior.factionId===job.faction&&prior.civilianLineId===job.civilianInstitution?.lineId){
  const required=getRequiredPlanetsForJob(job,c);
  if(!required.length||required.some(p=>p.id===prior.planetId))return prior;
 }
 const planet=c.planets.find(p=>p.id===s.currentPlanetId)?.name??'Local';
 const faction=c.factions.find(f=>f.id===job.faction)?.shortName??'Independent';
 return {...canonicalCareerEmployerKey(job,s.currentPlanetId),
 name:job.civilianInstitution ? job.civilianInstitution.employerName+' · '+planet : (getBusinessTierFromJobId(job.id)&&s.businessEmpire?.companyName)||((job.faction==='independent_civilian'?planet:faction+' · '+planet)+' '+institutions[specialty])};
}
/** Adopt the real appointment into the network, including automatic postings,
 * promotions and scripted hires which bypass the job registry application. */
export function syncCareerNetwork(s:Life,c:GameCatalog):Life {
 if(s.age<18||!s.alive||s.sandboxRules?.challenge!=null)return s;
 const n=careerNetwork(s), job=getJobById(c,s.currentJobId),row=verifiedOpenCareerRow(s,job);
 if(!job||!row)return clearCareerAppointment(s);
 const required=getRequiredPlanetsForJob(job,c),currentAllowed=!required.length||required.some(p=>p.id===s.currentPlanetId),priorAllowed=required.some(p=>p.id===n.active?.planetId);
 // Confirm a legacy appointment only from its exact open history; do not adopt
 // a visitor's location after known travel when the employer has no fixed site.
 const travelled=(s.expansionState?.travelHistory??[]).some(v=>v.year>=row.startedYear&&v.mode!=='birth'&&v.mode!=='stationed'&&!!v.fromPlanetId);
 if(!n.active&&travelled&&required.length!==1)return s;
 if(!currentAllowed&&!priorAllowed&&!(required.length===1&&!n.active))return clearCareerAppointment(s);
 const stationState=!n.active&&required.length===1?{...s,currentPlanetId:required[0].id}:!currentAllowed&&priorAllowed?{...s,currentPlanetId:n.active!.planetId}:s;
 if(!c.planets.some(p=>p.id===stationState.currentPlanetId))return s;
 const employer=employerFor(stationState,c,job,true);
 if(n.active?.id===employer.id){
   if(!available(s))return s;
   const risk=layoffRisk(s,c,job,employer);
   if(!risk)return n.notice?{...s,careerNetwork:{...n,notice:undefined}}:s;
   const station=actualCareerStation(s,c),cause=risk.cause;
   if(!station||!cause)return n.notice?{...s,careerNetwork:{...n,notice:undefined}}:s;
   const prior=n.notice,policy=difficultyPolicy(s),severe=cause.severity>=35;
   const same=prior?.owner===s.id&&prior.route===route(s)&&prior.jobId===job.id&&prior.employerId===employer.id&&
     prior.planetId===employer.planetId&&prior.historyIndex===station.historyIndex&&prior.startedYear===station.startedYear&&prior.causeId===cause.id&&prior.severe===severe&&prior.difficulty===policy.mode&&
     Number.isSafeInteger(prior.observedYears)&&prior.observedYears!>=1&&prior.observedYears!<=100&&Number.isSafeInteger(prior.year)&&prior.year>=station.startedYear&&(cause.startedYear===undefined||prior.year>=cause.startedYear)&&prior.lastYear!-prior.year+1===prior.observedYears&&(prior.lastYear===s.currentYear-1||prior.lastYear===s.currentYear);
   if(same&&prior.lastYear===s.currentYear)return s;
   const notice:CareerDisruptionNotice={owner:s.id,route:route(s),jobId:job.id,employerId:employer.id,planetId:employer.planetId,
     historyIndex:station.historyIndex,startedYear:station.startedYear,causeId:cause.id,year:same?prior.year:s.currentYear,
     lastYear:s.currentYear,observedYears:same?prior.observedYears!+1:1,severe,difficulty:policy.mode};
   const threshold=policy.demanding?2:policy.mode==='casual'?4:3;
   // Only repeated eligible observations of the same actual source and posting
   // can close an ordinary civilian position. A new incident starts a new notice.
   if(severe&&notice.observedYears!>=threshold&&(s.promotionMerit??0)<20){
     const severance=Math.round(job.salary*.15),closed=closeEmployment(s,job,employer,severance);
     const lastDisruption:CareerDisruptionReceipt={owner:s.id,route:route(s),year:s.currentYear,causeId:cause.id,jobId:job.id,employerId:employer.id,planetId:employer.planetId,historyIndex:station.historyIndex,startedYear:station.startedYear,severance,outcome:'closed'};
     return {...closed,careerNetwork:{...n,active:undefined,assignedYear:undefined,notice:undefined,lastDisruption,lastCareerStoryYear:s.currentYear,records:[...n.records,'Position abolished following '+notice.observedYears+' documented observations of '+cause.id+'.'].slice(-50)}};
   }
   const next={...s,careerNetwork:{...n,notice}};
   if(same)return next;
   return addNote(next,'Employment at risk · '+job.title,
     employer.name+' reported pressure from '+(risk.label??'a local disruption')+'. A position review is available; '+(severe?threshold+' consecutive eligible observations of this same severe cause with unresolved low merit may end this posting.':'This ordinary disruption is not sufficient to automatically close the posting.'));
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
/** Only a documented active history row and canonical employer identify a station.
 * A visit abroad never creates a new employment station. */
export function actualCareerStation(s:Life,raw:GameCatalog):CareerStation|undefined {
 const c=catalogForCharacter(raw,s),job=getJobById(c,s.currentJobId);
 return verifiedCareerStation(s,c,job);
}
/** Current physical station and documented employment are separate. A
 * regular employee who spends the annual boundary away keeps the appointment,
 * but receives no ordinary salary/service year until actually back on site.
 * Existing owner compensation and special public/service arrangements retain
 * their own accounting. No unverified legacy or projected travel creates work. */
export function careerAttendance(s:Life,raw:GameCatalog,destinationId=s.currentPlanetId){
 const c=catalogForCharacter(raw,s),job=getJobById(c,s.currentJobId);
 return careerAttendanceForJob(s,c,job,destinationId);
}
/** An employer link is historical identity, not proof that a colleague is
 * currently present or willing. Physical work and team choices use this list. */
export function localCareerContacts(s:Life,c:GameCatalog,station=actualCareerStation(s,c)){
 if(!station||s.currentPlanetId!==station.employer.planetId)return [];
 const ids=new Map<string,number>(),keys=new Map<string,number>();
 for(const r of s.relationships){const key=identityFor(r).key;ids.set(r.id,(ids.get(r.id)??0)+1);keys.set(key,(keys.get(key)??0)+1);}
 return s.relationships.filter(r=>r.id!==s.id&&r.alive!==false&&!r.detained&&(r.age??0)>=18&&r.currentPlanetId===station.employer.planetId&&
   (r.workplaceEmployer===station.employer.id&&/^(Boss|Coworker|Rival|Professional mentor)$/i.test(r.role)||r.role==='Service comrade'&&activeServiceComrade(s,c,r))&&
   ids.get(r.id)===1&&keys.get(identityFor(r).key)===1&&!(r.sharedLife?.owner===s.id&&r.sharedLife.estranged)&&!personalBoundaryFor(s,r)).sort((a,b)=>b.affinity-a.affinity||a.id.localeCompare(b.id));
}
export function activeEmployer(s:Life,c:GameCatalog):Employer|undefined {
 const job=getJobById(c,s.currentJobId); if(!job)return;
 const employer=employerFor(s,c,job,true),required=getRequiredPlanetsForJob(job,c);
 return !required.length||required.some(p=>p.id===employer.planetId)?employer:undefined;
}
function interviewReference(s:Life,job:JobData){
 const p=s.relationships.find(r=>r.alive!==false&&!r.detained&&r.affinity>=65&&r.occupation&&(
 (r.occupation.toLowerCase().includes(job.title.toLowerCase())&&job.title.length>5)||
 r.workplaceEmployer?.endsWith('/'+specialtyFor(job))));
 return p;
}
export function interviewBrief(s:Life,c:GameCatalog,job:JobData,approach:InterviewApproach){
 const employer=employerFor(s,c,job);
 if(approach==='family'){
  const referral=(s.annualApLedger?.actionUsage?.[FAMILY_REFERRAL_AP_KEY]??0)===0?familyReferralCandidates(s,c,job)[0]:undefined;
  return {employer,merit:referral?.ticket.merit??0,detail:referral?referral.person.name+' has documented local '+referral.person.autonomousLife!.track+' career experience. Only one accepted family recommendation per lifetime. '+(s.sandboxRules?.unlimitedActions?'':'Spent AP is not refunded if it expires. ')+'Acceptance costs '+referral.ticket.affinityCost+' relationship affinity. It cannot qualify or promote you.': 'No qualified, trusted local adult relative can make this recommendation.',familyReferral:referral?.ticket};
 }
 const assignment=getMeritAssignments(job,s.age,getJobArchetype(job))[0];
 const v=assignment.stat==='forceLevel'?s.forceLevel:s.stats[assignment.stat as 'intellect'|'combat'|'charisma'];
 const ref=interviewReference(s,job);
 const credential=credentialReadiness(s,job);
 const score=(approach==='practical'?(v??0):Math.max(s.stats.charisma,ref?75:0))+credential;
 const merit=score>=65?6:score>=40?3:1;
 return {employer,merit,detail:(approach==='practical'?assignment.title+'. '+assignment.subtitle:
 (ref?'Discuss your actual work with '+ref.name+'.':'Explain your own work record and motivation; no invented referral.'))+(credential?' Matching professional qualification: +'+credential+' interview readiness.':'')};
}
export function preparedInterviewDetail(s:Life,c:GameCatalog,job:JobData):string {
 const interview=careerNetwork(s).interview;
 if(!interview||interview.jobId!==job.id||interview.used)return 'Interview preparation used this year. You can still apply as usual.';
 if(interview.approach==='family'&&!validFamilyReferral(s,c,job,interview.familyReferral))return 'The family recommendation is no longer valid. You can still apply without it.';
 return 'Your interview is prepared for this post; the merit bonus follows lawful acceptance.';
}
export function savePreparedInterview(s:Life,c:GameCatalog,job:JobData,approach:InterviewApproach):Life{
 if(!available(s)||!isJobAgeEligible(s.age,job)||s.currentJobId===job.id||!['practical','references','family'].includes(approach))return s;
 const n=careerNetwork(s); if(n.interview?.year===s.currentYear)return s;
 const b=interviewBrief(s,c,job,approach);
 if(approach==='family'){
   if(!b.familyReferral||!hasActionPoints(s)||(s.annualApLedger?.actionUsage?.[FAMILY_REFERRAL_AP_KEY]??0)!==0)return s;
   const spent=spendActionPoint(s,FAMILY_REFERRAL_AP_KEY);if(!spent.allowed)return s;
   return {...spent.state,careerNetwork:{...n,interview:{...b,jobId:job.id,approach,year:s.currentYear}}};
 }
 return {...s,careerNetwork:{...n,interview:{...b,jobId:job.id,approach,year:s.currentYear}}};
}
/** Only a successfully settled appointment may consume preparation. No fictional
 * employer can override the real age/species/faction eligibility or release quote. */
export function recordCareerHire(before:Life,after:Life,c:GameCatalog,job:JobData):Life{
 if(before.age<18||before.sandboxRules?.challenge!=null)return after;
 const n=careerNetwork(before);
 const employer=employerFor(after,c,job);
 const prep=!n.interview?.used&&n.interview?.year===before.currentYear&&n.interview.jobId===job.id&&n.interview.employer?.id===employer.id?n.interview:undefined;
 // Family recommendation must still match the actual source and applicant.
 const family=prep?.approach==='family'&&before.id===after.id&&before.currentYear===after.currentYear&&before.currentJobId!==job.id&&after.currentJobId===job.id?
  validFamilyReferral(before,c,job,prep.familyReferral):undefined;
 // Business owners employ themselves; no contract interview bonus.
 const bonus=getBusinessTierFromJobId(job.id)?0:family?family.ticket.merit:prep&&['practical','references'].includes(prep.approach)&&Number.isFinite(prep.merit)?clamp(Math.min(prep.merit,interviewBrief(before,c,job,prep.approach).merit),0,6):0;
 const text=employer.name+' confirmed '+job.title+(family?' after '+family.person.name+' made a family recommendation; +'+bonus+' initial merit; −'+family.ticket.affinityCost+' relationship affinity.':prep&&bonus?' after a '+prep.approach+' interview; +'+bonus+' initial merit.':'.');
 const bonded=family&&bonus?{...after,relationships:after.relationships.map(r=>r.id===family.person.id?recordPersonInteraction(after,{...r,affinity:clamp(r.affinity-family.ticket.affinityCost,0,100)},'boundary',family.person.name+' vouched for your application and asked that you prove yourself.'):r)}:after;
 return {...bonded,relationships:scopeRelations(bonded,employer.id),promotionMerit:clamp((after.promotionMerit??0)+bonus,0,100),
 workplace:after.workplace&&(!before.currentJobId||!n.active||n.active.id!==employer.id)?{...after.workplace,salaryBonusPct:0}:after.workplace,
 careerNetwork:{...n,active:employer,assignedYear:after.currentYear,notice:undefined,interview:prep?{...prep,used:true}:n.interview,
 ...(family&&bonus?{familyReferralUsed:true,familyReferralReceipt:{owner:before.id,year:before.currentYear,jobId:job.id,contactId:family.person.id,merit:bonus}}:{}),
 records:[...n.records,text].slice(-50)},
 chronicle:after.chronicle.map((e,i)=>i===0&&e.type==='career'?{...e,body:e.body+' '+text}:e)};
}
/** A service institution's actual assignment creates an employer without a
 * private interview, bonus, rank or invented travel. The service resolver has
 * already verified the obligation and selected its lawful site. */
export function recordAssignedServiceAppointment(s:Life,c:GameCatalog,job:JobData,planetId:string):Life{
 const o=s.serviceObligation,row=verifiedOpenCareerRow(s,job),site=c.planets.find(p=>p.id===planetId);
 if(!o||o.status!=='active'||s.factionId!==o.factionId||job.faction!==o.factionId||!row||!site||!Number.isSafeInteger(o.assignedYear)||o.assignedYear!>s.currentYear||o.assignedYear!>row.startedYear)return s;
 const required=getRequiredPlanetsForJob(job,c);if(required.length&&!required.some(p=>p.id===planetId))return s;
 const n=careerNetwork(s),employer=employerFor({...s,currentPlanetId:planetId},c,job);
 const next={...s,relationships:scopeRelations(s,employer.id),workplace:s.workplace&&n.active?.id!==employer.id?{...s.workplace,salaryBonusPct:0}:s.workplace,
  careerNetwork:{...n,active:employer,assignedYear:row.startedYear,notice:undefined,records:[...n.records,employer.name+' recorded the institutional assignment as '+job.title+'.'].slice(-50)}};
 return verifiedCareerStation(next,c,job)?next:s;
}
// A real promotion adopts its legal posting without moving an unbound lawful station.
export function recordCareerPromotion(before:Life,after:Life,c:GameCatalog,job:JobData):Life {
 if(after.age<18||!after.alive||after.sandboxRules?.challenge!=null||before.id!==after.id||before.currentYear!==after.currentYear||after.currentJobId!==job.id)return after;
 const n=careerNetwork(after),prior=actualCareerStation(before,c),required=getRequiredPlanetsForJob(job,c);
 const priorPlanet=prior?.employer.planetId,station=priorPlanet&&(!required.length||required.some(p=>p.id===priorPlanet))?priorPlanet:after.currentPlanetId;
 if(required.length&&!required.some(p=>p.id===station))return after;
 const employer=employerFor({...after,currentPlanetId:station},c,job,!!prior),same=prior?.employer.id===employer.id;
 return {...after,relationships:scopeRelations(after,employer.id),workplace:after.workplace&&!same?{...after.workplace,salaryBonusPct:0}:after.workplace,
  careerNetwork:{...n,active:employer,assignedYear:after.currentYear,notice:undefined,records:[...n.records,employer.name+' confirmed the promotion to '+job.title+'.'].slice(-50)}};
}
/** A historical transition settles a new local appointment, never a promotion or a remote reassignment. */
export function recordCareerTransition(before:Life,after:Life,c:GameCatalog,job?:JobData):Life {
 if(before.id!==after.id||before.currentYear!==after.currentYear||before.eraId===after.eraId)return after;
 if(after.sandboxRules?.challenge!=null)return after;
 if(!after.alive||after.age<18||!job||after.currentJobId!==job.id||job.id.startsWith('elected_')||
   !job.era.includes(after.eraId)||!c.planets.some(p=>p.id===after.currentPlanetId))return clearCareerAppointment(after);
 const rows=after.careerHistory.filter(r=>r.endYear==null);
 if(rows.length!==1||rows[0].jobId!==job.id||rows[0].title!==job.title||rows[0].factionId!==job.faction||
   rows[0].rankTier!==job.rankTier||rows[0].startYear!==after.currentYear)return clearCareerAppointment(after);
 const required=getRequiredPlanetsForJob(job,c);
 if((job.requirements.planetIds?.length&&!job.requirements.planetIds.includes(after.currentPlanetId))||
   (required.length&&!required.some(p=>p.id===after.currentPlanetId)))return clearCareerAppointment(after);
 const n=careerNetwork(after),employer=employerFor(after,c,job),same=n.active?.id===employer.id;
 return {...after,relationships:scopeRelations(after,employer.id),workplace:after.workplace&&!same?{...after.workplace,salaryBonusPct:0}:after.workplace,
   careerNetwork:{...n,active:employer,assignedYear:after.currentYear,notice:undefined,records:[...n.records,employer.name+' confirmed the new-era appointment as '+job.title+'.'].slice(-50)}};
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
 return civilLayoff(s,job)&&actualCareerStation(s,c)&&economy.cause&&s.yearsInCurrentJob>=2&&economy.pay<=-12&&economy.business<=-15?economy:undefined;
}
function closeEmployment(s:Life,job:JobData,employer:Employer,severance:number){
 const credits=s.credits+severance;
 return addNote({...clearCareerAppointment(s),relationships:scopeRelations(s,undefined),currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,
 careerHistory:closeCurrentCareerEntry(s.careerHistory,s.currentYear),credits,peakCredits:Math.max(s.peakCredits,credits),
 stats:{...s.stats,morale:clamp(s.stats.morale-5,0,100)}},'Position abolished · '+job.title,employer.name+' closed your position. Received '+severance+' credits of severance; your qualifications and rank history remain.');
}
type WorkChoice='review'|'severance'|'mentor'|'rival'|'pass';
function workplaceScene(s:Life,c:GameCatalog,choice?:WorkChoice,expectedTicket?:string):Story[]|Life{
 const job=eligibleJob(s,c), n=careerNetwork(s), employer=activeEmployer(s,c);
 if(!job||!employer||!n.active||n.lastCareerStoryYear===s.currentYear||s.yearsInCurrentJob<2)return choice?s:[];
 const attendance=careerAttendance(s,c);
 const downturn=layoffRisk(s,c,job,employer);
 if(attendance.unpaidAway&&!downturn)return choice?s:[];
 if(!downturn&&(s.currentYear-(n.assignedYear??s.currentYear))%4!==2)return choice?s:[];
 const contacts=s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.workplaceEmployer===employer.id&&r.currentPlanetId===employer.planetId);
 const mentor=contacts.find(r=>r.role==='Boss'||r.role==='Professional mentor');
 const rival=contacts.find(r=>r.role==='Rival');
 const assignment=getMeritAssignments(job,s.age,getJobArchetype(job))[1];
 const stat=assignment.stat==='forceLevel'?s.forceLevel:s.stats[assignment.stat as 'intellect'|'combat'|'charisma'];
 const credential=credentialReadiness(s,job);
 const readiness=Math.round(credential+(stat??0)+Math.min(10,s.yearsInCurrentJob)+Math.min(10,(s.promotionMerit??0)/10)+(mentor&&mentor.affinity>=60?8:0));
 const threshold=downturn?70:55;
 const severance=Math.round(job.salary*.15);
 const station=actualCareerStation(s,c);
 const notice=n.notice;
 const offeredSeverance=!!station&&!!downturn?.cause&&downturn.cause.severity>=35&&notice?.owner===s.id&&notice.route===route(s)&&notice.employerId===employer.id&&notice.historyIndex===station.historyIndex&&notice.startedYear===station.startedYear&&notice.causeId===downturn.cause.id&&notice.severe===true&&notice.difficulty===difficultyPolicy(s).mode;
 const decisionTicket=JSON.stringify([s.id,route(s),s.currentYear,job.id,employer.id,s.currentPlanetId,attendance.unpaidAway,station?.historyIndex,station?.startedYear,downturn?.cause?.id,offeredSeverance,readiness,threshold,mentor?.id,rival?.id]);
 const qualificationNote=credential?' · +'+credential+' qualification readiness':'';
 const title=downturn?'Position review · '+employer.name:'An opportunity at '+employer.name;
 const update=(next:Life,summary:string)=>({...next,careerNetwork:{...n,active:next.currentJobId?n.active:undefined,assignedYear:next.currentJobId?n.assignedYear:undefined,notice:undefined,lastCareerStoryYear:s.currentYear,records:[...n.records,summary].slice(-50)}});
 if(choice){
   if(expectedTicket!==decisionTicket)return s;
   let next=s;
   if(downturn){
     if(choice==='severance'){
       const st=actualCareerStation(s,c),cause=downturn.cause;if(!st||!cause||!offeredSeverance)return s;
       const closed=update(closeEmployment(s,job,employer,severance),'Accepted severance from '+employer.name);
       return {...closed,careerNetwork:{...closed.careerNetwork!,lastDisruption:{owner:s.id,route:route(s),year:s.currentYear,causeId:cause.id,jobId:job.id,employerId:employer.id,planetId:employer.planetId,historyIndex:st.historyIndex,startedYear:st.startedYear,severance,outcome:'closed'}}};
     }
     if(choice==='pass')return {...s,careerNetwork:{...n,lastCareerStoryYear:s.currentYear}};
     if(choice!=='review')return s;
     if(readiness<threshold)return addNote({...s,careerNetwork:{...n,lastCareerStoryYear:s.currentYear}},title,'The review did not meet the documented readiness threshold. Your posting remains at risk; actual work and later recovery still matter.');
     next=addNote({...s,promotionMerit:clamp((s.promotionMerit??0)+(attendance.unpaidAway?0:5),0,100)},title,'Your documented record secured continued employment.'+(attendance.unpaidAway?' This remote review does not count as work at your posting.':''));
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
 const respond=(k:WorkChoice)=>(latest=s)=>workplaceScene(latest,c,k,decisionTicket) as Life;
 return [{id:'career-network-'+job.id+'-'+s.currentYear,title,text:downturn?
   (downturn.label??'A local downturn')+' affected demand on '+(c.planets.find(p=>p.id===employer.planetId)?.name??'your employer’s world')+'. The employer is reviewing your actual performance, not your faction.':
   employer.name+' has a new assignment for you: '+assignment.title+'. '+assignment.subtitle+(s.currentPlanetId!==employer.planetId?' You will discuss the assignment by HoloNet with your old team.':''),
   priority:downturn?1:3,choices:downturn?[
   {id:'review',label:'Defend your position with your record',detail:'Free · readiness '+readiness+'/'+threshold+qualificationNote+' · '+(readiness>=threshold?(attendance.unpaidAway?'retain job, no work merit from correspondence':'retain job, +5 merit'):'review unresolved; posting remains at risk'),run:respond('review')},
   {id:'severance',label:'Accept the documented separation offer',detail:'Free · lose job · '+severance+' cr severance · −5 morale',lock:offeredSeverance?undefined:'No verified severe disruption and active separation notice.',run:respond('severance')},
   {id:'pass',label:attendance.unpaidAway?'Keep appointment while away':'Keep working this year',detail:'No cost; the actual local notice remains.',run:respond('pass')}]:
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
