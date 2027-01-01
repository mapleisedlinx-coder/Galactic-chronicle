import type {CharacterState as Life,GameCatalog,JobData} from './types';
import type {Employer} from './careerNetwork';
import {getRequiredPlanetsForJob} from './jobLocation';
import {getJobArchetype} from './careerCategories';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
import {isJobAgeEligible} from './ageAndRoleGates';
import {isScenarioCurrentJob} from './sovereignScenario/model';
import {getBusinessTierFromJobId} from './businessCareer';

export type CareerStation={job:JobData;employer:Employer;historyIndex:number;startedYear:number};
/** A pure employer identity: display name and player location do not confer a posting. */
export function canonicalCareerEmployerKey(job:JobData,planetId:string):Omit<Employer,'name'>{
 const specialty=getMeritSpecialty(job,getJobArchetype(job));
 return {id:[job.faction,planetId,...(job.civilianInstitution?[job.civilianInstitution.lineId]:[]),specialty].join('/'),planetId,factionId:job.faction,specialty,civilianLineId:job.civilianInstitution?.lineId};
}
/** The caller supplies the resolved current job from its catalog. All active
 * station checks are shared with low-level minigame and high-level career views. */
export function verifiedCareerStation(s:Life,c:GameCatalog,job:JobData|undefined):CareerStation|undefined{
 const n=s.careerNetwork;
 if(!n||n.owner!==s.id||!Array.isArray(n.records)||!n.serviceReceipts||typeof n.serviceReceipts!=='object')return;
 const employer=n.active;
 if(!job||job.id!==s.currentJobId||!employer||!s.alive||!isJobAgeEligible(s.age,job)||!job.era.includes(s.eraId)||!c.planets.some(p=>p.id===employer.planetId)||
  (job.requirements.species?.length&&!job.requirements.species.includes(s.speciesId))||(job.requirements.originId&&job.requirements.originId!==s.originId)||((job.requirements.force.requiredSensitive||job.requirements.force_sensitivity)&&!s.forceSensitive))return;
 const required=getRequiredPlanetsForJob(job,c);if(required.length&&!required.some(p=>p.id===employer.planetId))return;
 const rows=s.careerHistory.map((h,i)=>({h,i})).filter(x=>x.h.endYear==null);
 const row=rows[0];
 if(rows.length!==1||!row||row.h.jobId!==job.id||row.h.title!==job.title||row.h.factionId!==job.faction||row.h.rankTier!==job.rankTier||
  !Number.isSafeInteger(row.h.startYear)||row.h.startYear>s.currentYear||!Number.isSafeInteger(n.assignedYear)||n.assignedYear!>s.currentYear||n.assignedYear!<s.currentYear-s.age)return;
 const expected=canonicalCareerEmployerKey(job,employer.planetId);
 if(expected.id!==employer.id||expected.specialty!==employer.specialty||expected.factionId!==employer.factionId||expected.civilianLineId!==employer.civilianLineId)return;
 return {job,employer,historyIndex:row.i,startedYear:row.h.startYear};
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
