import { getJobById } from '../catalogIndex';
import { getJobArchetype } from '../careerCategories';
import { getMeritSpecialty } from '../simulation/jobMeritProfiles';
import { activeEmployer,careerNetwork } from '../careerNetwork';
import { catalogForCharacter } from '../governance/registry';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { isGarCloneJob } from '../serviceJobCatalog';
import { lifeDecisionBusy } from '../lifeAvailability';
import { activeServiceComrade } from '../lifeSaga/service';
import { professionFor } from '../lifePath';
import type { CharacterState,GameCatalog,JobData,RelationshipRecord } from '../types';
import type { CareerArcBand,CareerArcOrigin } from './model';

export const careerArcBands = [
  { max:2, name:'Foundation', scope:'Supervised individual work; report findings, not binding decisions.', threshold:35 },
  { max:5, name:'Specialist', scope:'Own your assigned case and document its outcome.', threshold:48 },
  { max:9, name:'Team leadership', scope:'Coordinate colleagues within your actual assignment; no new command authority is granted.', threshold:58 },
  { max:13, name:'Regional stewardship', scope:'Review institutional outcomes and recommend resource priorities; commitments remain with the authorized institution.', threshold:68 },
  { max:20, name:'Strategic mastery', scope:'Defend professional standards and mentor within your existing authority; no independent policy or funds are granted.', threshold:78 },
] as const;

export function careerArcBand(tier:number):CareerArcBand {
  return (tier<=2?0:tier<=5?1:tier<=9?2:tier<=13?3:4);
}
/** The same founder can exist in different Butterfly branches or alternate eras. */
export function careerArcTimeline(s:CharacterState):string {
  const alt=s.galacticState?.activeAlternateEra;
  return JSON.stringify([s.timeline?.id??s.id,s.eraId,alt?.id??null,alt?.divergedYear??null,alt?.rulingFactionId??null,s.factionId]);
}
export const arcPlayable=(s:CharacterState)=>s.age>=18&&!lifeDecisionBusy(s)&&!s.pendingProceduralEvent&&s.sandboxRules?.challenge==null;
function historyIndex(s:CharacterState,jobId:string):number {
  for(let i=s.careerHistory.length-1;i>=0;i--)if(s.careerHistory[i].jobId===jobId&&s.careerHistory[i].endYear==null)return i;
  return -1;
}
export interface CareerArcContext {
  state:CharacterState; catalog:GameCatalog; job:JobData; origin:CareerArcOrigin; contact?:RelationshipRecord;
}
function validContact(s:CharacterState,c:GameCatalog,r:RelationshipRecord,employerId:string,job:JobData):boolean {
  if(r.id===s.id || r.alive===false || r.detained || (r.age??0)<18 || (r.sharedLife?.owner===s.id&&r.sharedLife.estranged))return false;
  if(r.workplaceEmployer===employerId && /^(Boss|Coworker|Rival|Professional mentor)$/i.test(r.role))return true;
  return ['military_combat','pilot_navy'].includes(getJobArchetype(job))&&activeServiceComrade(s,c,r);
}
export function careerArcContext(s:CharacterState,c:GameCatalog,personId?:string):CareerArcContext|undefined {
  if(!arcPlayable(s)||s.retirement||!s.currentJobId)return;
  const catalog=catalogForCharacter(c,s);
  const job=getJobById(catalog,s.currentJobId);
  if(!job||!isJobAgeEligible(s.age,job)||!job.era.includes(s.eraId)||!Number.isFinite(job.rankTier)||job.rankTier<0||job.rankTier>20)return;
  if(job.faction!==s.factionId&&job.faction!=='independent_civilian'&&!job.civilianInstitution)return;
  const index=historyIndex(s,job.id);
  if(index<0&&s.careerHistory.some(entry=>entry.endYear==null))return;
  const currentHistory=index>=0?s.careerHistory[index]:undefined;
  if(currentHistory&&(currentHistory.factionId!==job.faction||currentHistory.rankTier!==job.rankTier||currentHistory.title!==job.title||currentHistory.startYear>s.currentYear))return;
  const req=job.requirements;
  if((isGarCloneJob(job)&&s.speciesId!=='clone')||(req.species?.length&&!req.species.includes(s.speciesId))||
     (req.originId&&req.originId!==s.originId)||((req.force.requiredSensitive||req.force_sensitivity)&&!s.forceSensitive))return;
  const network=careerNetwork(s),employer=network.active,actual=activeEmployer(s,catalog);
  if(!employer||!actual||actual.id!==employer.id||!Number.isSafeInteger(network.assignedYear)||network.assignedYear!>s.currentYear||
    ![employer.id,employer.name,employer.planetId,employer.factionId].every(v=>typeof v==='string'&&v.length>0&&v.length<=500))return;
  const specialty=getMeritSpecialty(job,getJobArchetype(job));
  if(employer.specialty!==specialty||employer.factionId!==job.faction||employer.civilianLineId!==job.civilianInstitution?.lineId)return;
  const contact = personId ? s.relationships.find(r=>r.id===personId&&validContact(s,catalog,r,employer.id,job))
    : s.relationships.filter(r=>validContact(s,catalog,r,employer.id,job))
      .sort((a,b)=>b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
  const origin:CareerArcOrigin={
    year:s.currentYear,age:s.age,jobId:job.id,jobTitle:job.title,jobFaction:job.faction,
    employerId:employer.id,employerName:employer.name,assignedYear:network.assignedYear!,
    profession:professionFor(job),specialty,band:careerArcBand(job.rankTier),
    era:s.eraId,faction:s.factionId,planet:employer.planetId,timeline:careerArcTimeline(s),
    historyIndex:index,
    ...(contact?{personId:contact.id,personName:contact.name,personRole:contact.role}:{}),
  };
  return {state:s,catalog,job,origin,contact};
}
/** Promotions may continue an appointment; a departure/re-hire does not. */
export function sameArcAppointment(s:CharacterState,current:CareerArcContext|undefined,origin:CareerArcOrigin):boolean {
  if(!current)return false;
  const now=current.origin;
  if(now.timeline!==origin.timeline||now.employerId!==origin.employerId||now.assignedYear!==origin.assignedYear||
    now.profession!==origin.profession||now.specialty!==origin.specialty||now.jobFaction!==origin.jobFaction)return false;
  if(origin.historyIndex>=0) {
    if(now.historyIndex<origin.historyIndex)return false;
    const first=s.careerHistory[origin.historyIndex];
    if(first?.jobId!==origin.jobId)return false;
    if(s.careerHistory.slice(origin.historyIndex+1,now.historyIndex+1).some(entry=>entry.promoted!==true))return false;
  } else if(now.jobId!==origin.jobId) {
    // Older saves without the opening history record cannot prove continuous promotion.
    return false;
  }
  return true;
}
