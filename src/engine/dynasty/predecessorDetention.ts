import type {CharacterState,RelationshipRecord} from '../types';
type Scope=Pick<CharacterState,'parentEntryId'|'currentYear'|'handoffReceipt'>;
type Detention=NonNullable<RelationshipRecord['predecessorDetention']>;
/** Only the actual early-handoff predecessor can carry a dated sentence. */
export function readPredecessorDetention(r:RelationshipRecord,s:Scope):Detention|undefined{
 const d=r.predecessorDetention,h=s.handoffReceipt;
 if(!d||!h||h.mode!=='early'||d.parentId!==s.parentEntryId||d.parentId!==h.parentId||r.id!=='parent_'+d.parentId||r.role!=='Parent'||
  !Number.isSafeInteger(d.handoffYear)||d.handoffYear!==h.year||d.handoffYear>s.currentYear||!Number.isSafeInteger(d.releaseYear)||d.releaseYear<=d.handoffYear)return;
 return {parentId:d.parentId,handoffYear:d.handoffYear,releaseYear:d.releaseYear};
}
export function activePredecessorDetention(r:RelationshipRecord,s:Scope):Detention|undefined{
 const term=readPredecessorDetention(r,s);
 return term&&s.currentYear<term.releaseYear?term:undefined;
}
