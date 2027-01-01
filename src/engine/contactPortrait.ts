import type { CharacterState, GameCatalog, RelationshipRecord } from './types';
import { getJobById } from './catalogIndex';
import {getRequiredPlanetsForJob} from './jobLocation';
import { isJobAgeEligible } from './ageAndRoleGates';

/** Use the contact's own real posting, never the player's job or allegiance. */
export function contactPortrait(state:CharacterState,catalog:GameCatalog,contact:RelationshipRecord) {
  const age=contact.age??(contact.isChild?0:/parent|mother|father|guardian/i.test(contact.role)?state.age+25:state.age);
  const life=contact.autonomousLife;
  const posting=life?.posting;
  const posted=posting&&getJobById(catalog,posting.id);
  const worlds=posted?getRequiredPlanetsForJob(posted,catalog):[];
  const current=contact.alive!==false&&!contact.detained&&life?.contactId===contact.id&&posted&&!posting?.training&&posted.era.includes(state.eraId)&&posted.faction===posting?.faction&&posted.faction===life.factionId&&
    !!contact.currentPlanetId&&catalog.planets.some(p=>p.id===contact.currentPlanetId)&&(!worlds.length||worlds.some(p=>p.id===contact.currentPlanetId))&&
    isJobAgeEligible(age,posted)&&contact.occupation===posted.title?posted:undefined;
  const factionId=life?.factionId??contact.serviceIdentity?.factionId??'independent_civilian';
  return {
    id:contact.id,name:contact.name,speciesId:contact.speciesId??contact.species,gender:contact.gender,
    age,factionId,eraId:state.eraId,currentYear:state.currentYear,
    job:current,currentJobId:current?.id,jobTitle:current?.title??contact.occupation,
    rankTier:current?.rankTier,forceSensitive:contact.forceSensitive,
    alive:contact.alive,incarcerated:contact.detained,
  };
}
