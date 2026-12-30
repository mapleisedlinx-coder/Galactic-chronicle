import type { CharacterState, RelationshipRecord } from '../types';

/** Shared living-spouse & romance-eligibility predicates */
export function isLivingSpouseRelationship(rel: RelationshipRecord): boolean {
  if (rel.alive === false || isKinIneligibleForRomance(rel)) return false;
  if (/\bformer\b/i.test(rel.role) && !rel.married) return false;
  return Boolean(rel.married) || /^\s*(spouse|husband|wife)\s*$/i.test(rel.role);
}

// Older adult contact records sometimes omit age.
export function isAdultCompanion(rel: RelationshipRecord): boolean {
  return rel.alive !== false && !rel.detained && (rel.age ?? 18) >= 18 &&
    !/^droid$/i.test(rel.species);
}

export function isKinIneligibleForRomance(rel: RelationshipRecord): boolean {
  return Boolean(
    rel.isChild ||
      rel.isInLaw ||
      /\b(child|grandchild|grandparent|grandmother|grandfather|son|daughter|heir|parent|mother|father|guardian|sibling|brother|sister|cousin|in-law)\b/i.test(
        rel.role
      )
  );
}

export function getActiveLivingSpouse(state: CharacterState): RelationshipRecord | null {
  return (state.relationships ?? []).find(isLivingSpouseRelationship) ?? null;
}

/** Known off-world contacts can communicate; physical scenes require a shared world.
 * Unknown legacy locations are not treated as proof of a different planet. */
export function isRemoteContact(state: CharacterState, contact: RelationshipRecord): boolean {
  return Boolean(state.currentPlanetId && contact.currentPlanetId && state.currentPlanetId !== contact.currentPlanetId);
}
export function physicalMeetingLock(state: CharacterState, contact: RelationshipRecord): string {
  return isRemoteContact(state,contact) ? contact.name+' is on '+(contact.currentHomeworld??contact.currentPlanetId)+'. Meet on the same world first.' : '';
}
