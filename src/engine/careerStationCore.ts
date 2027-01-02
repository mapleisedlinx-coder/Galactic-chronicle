import type {CharacterState as Life,GameCatalog,JobData} from './types';
import type {Employer,CareerNetwork} from './careerNetwork';
import {getRequiredPlanetsForJob} from './jobLocation';
import {getJobArchetype} from './careerCategories';
import {getMeritSpecialty,type MeritSpecialty} from './simulation/jobMeritProfiles';
import {isJobAgeEligible} from './ageAndRoleGates';
import {isScenarioCurrentJob} from './sovereignScenario/model';
import {getBusinessTierFromJobId} from './businessCareer';
import {heldOfficeJurisdictionLock} from './elections/jurisdiction';

export type CareerStation={job:JobData;employer:Employer;historyIndex:number;startedYear:number};
/** A pure employer identity: display name and player location do not confer a posting. */
export function canonicalCareerEmployerKey(job:JobData,planetId:string):Omit<Employer,'name'>{
 const specialty=getMeritSpecialty(job,getJobArchetype(job));
 return {id:[job.faction,planetId,...(job.civilianInstitution?[job.civilianInstitution.lineId]:[]),specialty].join('/'),planetId,factionId:job.faction,specialty,civilianLineId:job.civilianInstitution?.lineId};
}
/** The caller supplies the resolved current job from its catalog. All active
 * station checks are shared with low-level minigame and high-level career views. */
/** Exact current appointment history, before checking its physical employer. */
export function verifiedOpenCareerRow(s:Life,job:JobData|undefined):{historyIndex:number;startedYear:number}|undefined{
 if(!job||job.id!==s.currentJobId||!s.alive||!isJobAgeEligible(s.age,job)||!job.era.includes(s.eraId)||
  (job.requirements.species?.length&&!job.requirements.species.includes(s.speciesId))||(job.requirements.originId&&job.requirements.originId!==s.originId)||((job.requirements.force.requiredSensitive||job.requirements.force_sensitivity)&&!s.forceSensitive))return;
 const rows=s.careerHistory.map((h,i)=>({h,i})).filter(x=>x.h.endYear==null);
 const row=rows[0];
 if(rows.length!==1||!row||row.h.jobId!==job.id||row.h.title!==job.title||row.h.factionId!==job.faction||row.h.rankTier!==job.rankTier||
  !Number.isSafeInteger(row.h.startYear)||row.h.startYear>s.currentYear)return;
 return {historyIndex:row.i,startedYear:row.h.startYear};
}
export function verifiedCareerStation(s:Life,c:GameCatalog,job:JobData|undefined):CareerStation|undefined{
 const n=s.careerNetwork;
 if(!n||n.owner!==s.id||!Array.isArray(n.records)||!n.serviceReceipts||typeof n.serviceReceipts!=='object')return;
 const employer=n.active,row=verifiedOpenCareerRow(s,job);
 if(!job||!row||!employer||!c.planets.some(p=>p.id===employer.planetId)||!Number.isSafeInteger(n.assignedYear)||n.assignedYear!>s.currentYear||n.assignedYear!<s.currentYear-s.age)return;
 const required=getRequiredPlanetsForJob(job,c);if(required.length&&!required.some(p=>p.id===employer.planetId))return;
 const expected=canonicalCareerEmployerKey(job,employer.planetId);
 if(expected.id!==employer.id||expected.specialty!==employer.specialty||expected.factionId!==employer.factionId||expected.civilianLineId!==employer.civilianLineId)return;
 return {job,employer,...row};
}
/** This low-level rule cannot call the catalog index: the already resolved job
 * is supplied by each caller. No state or destination is changed by a quote. */
export function careerAttendanceForJob(s:Life,c:GameCatalog,job:JobData|undefined,destinationId=s.currentPlanetId){
 const station=verifiedCareerStation(s,c,job);
 const here=!!station&&station.employer.planetId===destinationId;
 const role=station?.job;
 const physical=!!role&&s.age>=18&&s.sandboxRules?.challenge==null&&!s.retirement&&!isScenarioCurrentJob(s)&&!s.electionState?.heldOffice&&
   (!s.serviceObligation||s.serviceObligation.status==='released')&&!role.serviceGroup&&!getBusinessTierFromJobId(role.id)&&
   !role.requirements.force.requiredSensitive&&!role.requirements.force_sensitivity&&
   (role.faction==='independent_civilian'||!!role.civilianInstitution)&&['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(role));
 const unpaidAway=physical&&!here;
 const name=station&&c.planets.find(p=>p.id===station.employer.planetId)?.name;
 return {station,here,unpaidAway,dutyLock:unpaidAway?'Return to your documented workplace on '+(name??station!.employer.planetId)+' to perform duties. Ordinary wages and service years are paused while away.':undefined};
}

/** Ordinary adult payroll/service requires the actual open role. Historical
 * valid career history remains sufficient even when a legacy employer has yet
 * to be recovered; real owner, elected and scenario records keep their own
 * source-specific accounting. A title alone is not an institution. */
export function careerPayrollSupported(s:Life,c:GameCatalog,job:JobData|undefined):boolean{
 if(!job||job.id!==s.currentJobId||s.age<18||s.sandboxRules?.challenge!=null)return true;
 if(verifiedOpenCareerRow(s,job)||isScenarioCurrentJob(s))return true;
 const office=s.electionState?.heldOffice;
 if(office?.inductedAsJob&&office.linkedJobId===job.id&&job.id.startsWith('elected_')&&!heldOfficeJurisdictionLock(s,c,office))return true;
 const company=s.businessEmpire;
 return getBusinessTierFromJobId(job.id)>0&&!!company&&!!company.companyName&&Number.isSafeInteger(company.foundedYear)&&company.foundedYear<=s.currentYear&&
  company.peakTier>=getBusinessTierFromJobId(job.id)&&Array.isArray(company.branches)&&company.branches.some(b=>b.isHeadquarters&&c.planets.some(p=>p.id===b.planetId));
}

const institutions:Record<MeritSpecialty,string> = {
 infantry:'Ground Service Command',recon:'Survey Corps',navy:'Fleet Personnel Office',pilot:'Flight Operations',racing:'Racing Association',
 logistics:'Freight Cooperative',engineering:'Systems Workshop',droids:'Droid Service Cooperative',forging:'Craft Guild',
 medicine:'Care Network',research:'Research Institute',agriculture:'Growers Cooperative',salvage:'Recovery Cooperative',
 media:'HoloNet Bureau',hospitality:'Hospitality Guild',finance:'Exchange Office',trade:'Merchants Cooperative',
 governance:'Civic Administration',diplomacy:'Delegation Office',intelligence:'Assessment Office',justice:'Records Tribunal',
 force:'Training Enclave',jedi:'Jedi Enclave',sith:'Sith Academy',relic:'Heritage Archive',bounty:'Guild Chapter',
 smuggling:'Independent Freight Circle',syndicate:'Commercial Circle',mandalorian:'Clan Chapter',service:'Service Cooperative'
};
export function canonicalCareerEmployer(s:Life,c:GameCatalog,job:JobData,planetId:string):Employer{
 const key=canonicalCareerEmployerKey(job,planetId);
 const planet=c.planets.find(p=>p.id===planetId)?.name??'Local',faction=c.factions.find(f=>f.id===job.faction)?.shortName??'Independent';
 return {...key,name:job.civilianInstitution?job.civilianInstitution.employerName+' · '+planet:(getBusinessTierFromJobId(job.id)&&s.businessEmpire?.companyName)||((job.faction==='independent_civilian'?planet:faction+' · '+planet)+' '+institutions[key.specialty])};
}
const formerRoles:Record<string,string>={Boss:'Former supervisor',Coworker:'Former coworker',Rival:'Former workplace rival'};
const activeRoles=Object.fromEntries(Object.entries(formerRoles).map(([active,former])=>[former,active]));
export function scopeCareerRelationships(s:Life,employerId:string|undefined){
 return s.relationships.map(r=>{
   if(!r.workplaceEmployer)return r;
   const role=r.workplaceEmployer===employerId?(activeRoles[r.role]??r.role):(formerRoles[r.role]??r.role);
   return role===r.role?r:{...r,role};
 });
}
export function recordAssignedServiceAppointment(s:Life,c:GameCatalog,job:JobData,planetId:string):Life{
 const o=s.serviceObligation,row=verifiedOpenCareerRow(s,job),site=c.planets.find(p=>p.id===planetId);
 if(!o||o.status!=='active'||s.factionId!==o.factionId||job.faction!==o.factionId||!row||!site||!Number.isSafeInteger(o.assignedYear)||o.assignedYear!>s.currentYear||o.assignedYear!>row.startedYear)return s;
 const required=getRequiredPlanetsForJob(job,c);if(required.length&&!required.some(p=>p.id===planetId))return s;
 const raw=s.careerNetwork;
 const n:CareerNetwork=raw&&raw.owner===s.id&&Array.isArray(raw.records)&&raw.serviceReceipts&&typeof raw.serviceReceipts==='object'?raw:
   {owner:s.id,records:[],serviceReceipts:{},...(raw?.owner===s.id&&(raw.familyReferralUsed||raw.familyReferralReceipt?.owner===s.id)?{familyReferralUsed:true}:{})};
 const employer=canonicalCareerEmployer(s,c,job,planetId);
 const next={...s,relationships:scopeCareerRelationships(s,employer.id),workplace:s.workplace&&n.active?.id!==employer.id?{...s.workplace,salaryBonusPct:0}:s.workplace,
  careerNetwork:{...n,active:employer,assignedYear:row.startedYear,notice:undefined,records:[...n.records,employer.name+' recorded the institutional assignment as '+job.title+'.'].slice(-50)}};
 return verifiedCareerStation(next,c,job)?next:s;
}
