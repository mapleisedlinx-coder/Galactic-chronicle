import type {CharacterState as Life, GameCatalog, JobData, RelationshipRecord as Person} from './types';
import {getJobArchetype} from './careerCategories';
import {getMeritSpecialty, type MeritSpecialty} from './simulation/jobMeritProfiles';
import {difficultyPolicy} from './difficulty';
import {identityFor} from './people/personality';
import {isLivingSpouseRelationship} from './personal/relationships';
import type {ContactTrack} from './contactLives';
import {lifeDecisionBusy} from './lifeAvailability';

export interface FamilyReferralTicket {
 owner:string; route:string; year:number; eraId:string; planetId:string; factionId:string; jobId:string;
 priorJobId:string|null; priorAppointment:string; contactId:string; identityKey:string;
 careerFactYear:number; occupation:string; track:ContactTrack; merit:number; affinityCost:number;
}
export interface FamilyReferralReceipt {owner:string; year:number; jobId:string; contactId:string; merit:number}
const civilian:Partial<Record<ContactTrack,readonly MeritSpecialty[]>>={
 technical:['engineering','droids','forging','salvage'], trade:['trade','logistics','finance','agriculture','hospitality'],
 care:['medicine','research'], creative:['media'],
};
const closeKin=(r:Person)=>r.isChild||['Child','Son','Daughter','Parent','Guardian','Mother','Father','Sibling','Brother','Sister','Grandparent','Grandmother','Grandfather','Grandchild'].includes(r.role)||isLivingSpouseRelationship(r);
const priorAppointment=(s:Life)=>JSON.stringify([s.currentJobId,s.yearsInCurrentJob,s.careerNetwork?.active?.id,s.careerHistory.map(h=>[h.jobId,h.startYear,h.endYear])]);
const terms=(s:Life)=>({casual:{merit:8,affinityCost:3},standard:{merit:7,affinityCost:4},hard:{merit:7,affinityCost:5},survival:{merit:6,affinityCost:6}}[difficultyPolicy(s).mode]);
/** Existing autonomous career records, not a prestigious family name or inferred employer. */
export function familyReferralCandidates(s:Life,c:GameCatalog,job:JobData):{person:Person;ticket:FamilyReferralTicket}[]{
 if(s.age<18||lifeDecisionBusy(s)||s.pendingProceduralEvent||s.sandboxRules?.challenge!=null||
   s.careerNetwork?.owner===s.id&&s.careerNetwork.familyReferralUsed===true||
   s.currentJobId===job.id||job.rankTier>2||job.rankTier<1||
   !job.era.includes(s.eraId)||!c.planets.some(p=>p.id===s.currentPlanetId)||
   !(job.faction==='independent_civilian'||job.civilianInstitution)||
   !['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(job)))return [];
 const specialty=getMeritSpecialty(job,getJobArchetype(job));
 const out:{person:Person;ticket:FamilyReferralTicket}[]=[];
 for(const person of s.relationships){
  const p=person.autonomousLife,b=person.personalBond,identityKey=identityFor(person).key;
  if(!closeKin(person)||person.alive!==true||person.detained||person.sharedLife?.estranged||
    !Number.isInteger(person.age)||(person.age??0)<18||person.currentPlanetId!==s.currentPlanetId||
    !Number.isFinite(person.affinity)||person.affinity<80||!p||p.contactId!==person.id||p.lastYear!==s.currentYear||
    !Number.isSafeInteger(p.careerStep)||p.careerStep<2||p.careerStep>4||!Number.isSafeInteger(p.yearsInRole)||p.yearsInRole<2||
    !(civilian[p.track]?.includes(specialty))||!person.occupation||p.posting||!(p.income>0)||
    !b||b.owner!==s.id||b.contactId!==person.id||b.identityKey!==identityKey||b.trust<78||b.grievance>20||
    !Number.isFinite(b.trust)||!Number.isFinite(b.grievance)||!Number.isSafeInteger(b.lastMeaningfulYear)||b.lastMeaningfulYear>s.currentYear||
    !Array.isArray(b.memory)||!b.memory.some(m=>Number.isSafeInteger(m.year)&&m.year<=s.currentYear&&m.year>=s.currentYear-8&&!!m.kind&&!!m.text)||
    s.relationships.filter(r=>r.id===person.id).length!==1||s.relationships.filter(r=>identityFor(r).key===identityKey).length!==1)continue;
  const fact=Array.isArray(p.history)&&p.history.find(h=>h.kind==='career'&&Number.isSafeInteger(h.year)&&
    h.year>=s.currentYear-p.yearsInRole-1&&h.year<=s.currentYear-2&&typeof h.text==='string'&&
    (h.text.endsWith(' earned a new position as '+person.occupation+'.')||h.text.endsWith(' is now working as '+person.occupation+'.')));
  if(!fact)continue;
  out.push({person,ticket:{owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,eraId:s.eraId,planetId:s.currentPlanetId,
   factionId:s.factionId,jobId:job.id,priorJobId:s.currentJobId,priorAppointment:priorAppointment(s),
   contactId:person.id,identityKey,careerFactYear:fact.year,occupation:person.occupation,track:p.track,...terms(s)}});
 }
 return out.sort((a,b)=>b.person.affinity-a.person.affinity||a.person.id.localeCompare(b.person.id));
}
export function validFamilyReferral(s:Life,c:GameCatalog,job:JobData,ticket:FamilyReferralTicket|undefined){
 if(!ticket)return undefined;
 return familyReferralCandidates(s,c,job).find(x=>Object.keys(x.ticket).every(k=>x.ticket[k as keyof FamilyReferralTicket]===ticket[k as keyof FamilyReferralTicket]));
}
