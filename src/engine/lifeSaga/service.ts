import type { CharacterState as Life, GameCatalog, MilitarySquadmateRecord, RelationshipRecord } from '../types';
import { getJobById } from '../catalogIndex';
import { getJobArchetype } from '../careerCategories';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { clamp } from '../enginePrimitives';

// A combat slot is not a person. Replacement number plus the owner's ID
// prevents a new officer in the same slot from impersonating a lost veteran.
export function servicePersonId(s:Life,m:MilitarySquadmateRecord):string {
  return 'service-person/'+s.id+'/'+m.id+'/'+(m.replacementNumber??0);
}
export function preserveServicePerson(s:Life,m:MilitarySquadmateRecord):Life {
  if(s.sandboxRules?.challenge!=null||s.age<18||(!m.tours&&m.status!=='kia'))return s;
  const id=servicePersonId(s,m), prior=s.relationships.find(r=>r.id===id);
  const person:RelationshipRecord={...prior,id,name:m.name,role:'Service comrade',species:m.species,
    age:prior?.age??Math.max(18,s.age+2),affinity:prior?clamp(prior.affinity+(m.trust-(prior.serviceIdentity?.trust??m.trust)),0,100):clamp(Math.round(m.trust),0,100),alive:m.status==='kia'?false:prior?.alive!==false,
    detained:m.status==='captured'?true:prior?.serviceIdentity?.status==='captured'?false:prior?.detained,
    currentPlanetId:prior?.currentPlanetId??s.currentPlanetId,occupation:prior?.occupation??m.role,
    ...(m.status==='kia'?{deceasedYear:m.kiaYear??s.currentYear,causeOfDeath:'Lost during service',autonomousLife:prior?.autonomousLife?{...prior.autonomousLife,invitation:undefined}:undefined}:{}),
    serviceIdentity:{owner:s.id,slot:m.id,replacement:m.replacementNumber??0,tours:m.tours,trust:m.trust,status:m.status,lastPost:m.lastPost,metYear:prior?.serviceIdentity?.metYear??s.currentYear,factionId:prior?.serviceIdentity?.factionId??(prior?prior.autonomousLife?.factionId:s.factionId)}};
  return {...s,relationships:prior?s.relationships.map(r=>r.id===id?person:r):[...s.relationships,person]};
}
export function syncServicePeople(s:Life):Life{
  if(s.sandboxRules?.challenge!=null||s.age<18)return s;
  let next=s;
  for(const m of s.militaryCombat?.squadmates??[])next=preserveServicePerson(next,m);
  return next;
}

/** Only an actual currently serving player and matching ready/wounded roster
 * slot keep this specific person on active duty. An old roster or a replacement
 * must not prevent a former comrade from living an independent life. */
export function activeServiceComrade(s:Life,c:GameCatalog,r:RelationshipRecord):boolean {
 const i=r.serviceIdentity;if(!i||i.owner!==s.id||r.alive===false||r.detained||i.status==='kia'||i.status==='captured'||i.status==='deserted'||i.status==='defected')return false;
 const job=getJobById(c,s.currentJobId);
 if(!job||!isJobAgeEligible(s.age,job)||!['military_combat','pilot_navy'].includes(getJobArchetype(job))||s.retirement)return false;
 return (s.militaryCombat?.squadmates??[]).some(m=>m.id===i.slot&&(m.replacementNumber??0)===i.replacement&&['ready','wounded'].includes(m.status));
}
