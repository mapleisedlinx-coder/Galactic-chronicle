import type { CharacterState, GameCatalog, RelationshipRecord } from './types';
import {verifiedAutonomousPosting} from './people/autonomousPosting';

/** Use the contact's own real posting, never the player's job or allegiance. */
export function contactPortrait(state:CharacterState,catalog:GameCatalog,contact:RelationshipRecord) {
  const age=contact.age??(contact.isChild?0:/parent|mother|father|guardian/i.test(contact.role)?state.age+25:state.age);
  const life=contact.autonomousLife;
  const current=verifiedAutonomousPosting(state,catalog,contact);
  const factionId=life?.factionId??contact.serviceIdentity?.factionId??'independent_civilian';
  return {
    id:contact.id,name:contact.name,speciesId:contact.speciesId??contact.species,gender:contact.gender,
    age,factionId,eraId:state.eraId,currentYear:state.currentYear,
    job:current,currentJobId:current?.id,jobTitle:current?.title??contact.occupation,
    rankTier:current?.rankTier,forceSensitive:contact.forceSensitive,
    alive:contact.alive,incarcerated:contact.detained,
  };
}
