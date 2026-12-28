import type { CharacterState as Life, MilitarySquadmateRecord, RelationshipRecord } from '../types';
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
    serviceIdentity:{owner:s.id,slot:m.id,replacement:m.replacementNumber??0,tours:m.tours,trust:m.trust,status:m.status,lastPost:m.lastPost}};
  return {...s,relationships:prior?s.relationships.map(r=>r.id===id?person:r):[...s.relationships,person]};
}
export function syncServicePeople(s:Life):Life{
  if(s.sandboxRules?.challenge!=null||s.age<18)return s;
  let next=s;
  for(const m of s.militaryCombat?.squadmates??[])next=preserveServicePerson(next,m);
  return next;
}
