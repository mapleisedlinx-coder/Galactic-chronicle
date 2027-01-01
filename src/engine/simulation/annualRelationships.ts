import type { CharacterState, ChronicleEntry, EraData, GameCatalog, RelationshipRecord } from '../types';
import { formatGalacticYear, isChildRelationship, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import {activePredecessorDetention} from '../dynasty/predecessorDetention';

/** Log bereavements in contact order, before rivals and the final yearly tally. */
export function ageRelationships(
  state: CharacterState, era: EraData, alive: boolean, chronicle: ChronicleEntry[], rng: RngFn, catalog?: GameCatalog
) {
  const nextYear = state.currentYear + 1;
  const nextAge = state.age + 1;
  let inheritance = 0;
  const agedRelationships: RelationshipRecord[] = state.relationships.map((rel) => {
    if (rel.alive === false) {
      return rel;
    }
    if (typeof rel.age === 'number') {
      const nextRelAge = rel.age + 1;
      // A child is a living independent person, not an immortal successor.
      // Check their actual species (including eras that have since ended).
      if (isChildRelationship(rel)) {
        const allSpecies = catalog ? [era,...catalog.eras].flatMap(e=>e.speciesPool) : era.speciesPool;
        const species = allSpecies.find(s=>s.id===rel.speciesId) ??
          allSpecies.find(s=>s.name.toLowerCase()===rel.species?.toLowerCase());
        if (species && nextRelAge >= species.lifespanMax) {
          chronicle.unshift({
            id:makeLogId('child_pass',nextYear,nextAge,chronicle.length+1),
            year:nextYear,age:nextAge,type:'life',title:rel.name+' Passed Away',
            body:rel.name+' reached the end of their species’ lifespan, aged '+nextRelAge+'. Their family record remains.'
          });
          return {...rel,age:nextRelAge,alive:false,deceasedYear:nextYear,causeOfDeath:'Passed peacefully of old age'};
        }
      }
      const isParentOrGuardian = rel.role === 'Parent' || rel.role === 'Guardian';
      if (isParentOrGuardian && alive) {
        const parentSpeciesSpan =
          era.speciesPool.find((s) => s.id === (rel.speciesId ?? state.speciesId))?.lifespanMax ??
          state.lifespanMax ??
          88;
        const pastElderlyThreshold = nextRelAge >= Math.max(76, parentSpeciesSpan - 4);
        const oldAgePassChance =
          nextRelAge >= parentSpeciesSpan + 8 ? 1 : pastElderlyThreshold ? 0.24 : 0;
        if (oldAgePassChance > 0 && rng() < oldAgePassChance) {
          const keepsakeCredits =
            rel.affinity >= 55
              ? rel.careerTier === 'elite'
                ? 1400
                : rel.careerTier === 'established'
                  ? 750
                  : 350
              : 0;
          if (keepsakeCredits > 0) {
            inheritance += keepsakeCredits;
          }
          chronicle.unshift({
            id: makeLogId('parent_pass', nextYear, nextAge, chronicle.length + 1),
            year: nextYear,
            age: nextAge,
            type: 'life',
            title: `${rel.relationTitle ?? rel.role} ${rel.name} Passed Away`,
            body: `${rel.name}${
              rel.occupation ? ` (${rel.occupation})` : ''
            } passed peacefully of old age at Age ${nextRelAge} in ${formatGalacticYear(
              nextYear
            )}.${
              keepsakeCredits > 0
                ? ` You inherited a family keepsake worth ${keepsakeCredits.toLocaleString()} credits.`
                : ''
            }`,
          });
          return {
            ...rel,
            age: nextRelAge,
            alive: false,
            deceasedYear: nextYear,
            causeOfDeath: 'Passed peacefully of old age',
          };
        }
      }
      const term=activePredecessorDetention(rel,state);
      if(term&&nextYear>=term.releaseYear){
        chronicle.unshift({id:makeLogId('predecessor_release',nextYear,nextAge,chronicle.length+1),
          year:nextYear,age:nextAge,type:'life',title:rel.name+' Completed Their Recorded Sentence',
          body:rel.name+' completed the remaining detention term recorded at the family handoff. They are no longer detained.'});
        return {...rel,age:nextRelAge,detained:false,detentionReason:undefined,bailCost:undefined};
      }
      return { ...rel, age: nextRelAge };
    }
    if (isChildRelationship(rel)) {
      return { ...rel, isChild: true, age: 1 };
    }
    return rel;
  });

  return { agedRelationships, inheritance };
}
