import type {CharacterState as Life,GameCatalog,RelationshipRecord as Person} from '../types';
import {isPartner,historyFor} from '../sharedLife';
import {identityFor,bondFor,personalBoundaryFor} from '../people/personality';
import {isChildRelationship} from '../enginePrimitives';
import {readChildCustody} from '../familyRealism';
import {verifiedAutonomousPosting} from '../people/autonomousPosting';
import {activeServiceComrade} from '../lifeSaga/service';
import {quoteHouseholdPassage} from '../simulation/passengerQuote';

const child=(r:Person)=>isChildRelationship(r);
const minor=(r:Person)=>child(r)&&Number.isSafeInteger(r.age)&&(r.age??-1)>=0&&(r.age??18)<18;
const alive=(r:Person)=>r.alive!==false&&!r.detained;
const unique=(s:Life,r:Person)=>s.relationships.filter(p=>p.id===r.id).length===1&&s.relationships.filter(p=>identityFor(p).key===identityFor(r).key).length===1;
const partnerWilling=(s:Life,r:Person)=>!historyFor(s,r).estranged&&!personalBoundaryFor(s,r)&&r.affinity>=45&&bondFor(s,r).trust>=55&&bondFor(s,r).grievance<=35;
const coParent=(s:Life,r:Person,origin:string)=>{
 const id=r.custody?.coParentId??r.coParentId;
 if(!id||r.custody&&r.coParentId&&r.custody.coParentId!==r.coParentId)return;
 return s.relationships.find(p=>p.id===id&&p.id!==r.id&&alive(p)&&unique(s,p)&&!child(p)&&(p.age??0)>=18&&p.currentPlanetId===origin);
};
export type HouseholdMoveMember={person:Person;identityKey:string;eligible:boolean;reason:string;fare:number;required:boolean;passage?:ReturnType<typeof quoteHouseholdPassage>};
/** No transfer by naming a person. The actual available household, consent,
 * custody and commercial passage must still match at confirmation. */
export function householdMovePlan(s:Life,c:GameCatalog,origin:string,destination:string,selection?:string[]){
 const candidates=s.relationships.filter(r=>isPartner(r)||['Spouse','Partner','Husband','Wife'].includes(r.role)||child(r)).sort((a,b)=>a.id.localeCompare(b.id));
 const rows:HouseholdMoveMember[]=candidates.map(person=>{
  const identityKey=identityFor(person).key;
  let reason='';
  const custody=person.custody&&readChildCustody(person.custody,s.currentYear);
  if(!person.id||person.id.length>400||!identityKey||identityKey.length>400||!unique(s,person))reason='Ambiguous contact identity; no transfer.';
  else if(!alive(person))reason='Contact unavailable.';
  else if(person.currentPlanetId!==origin)reason=person.currentPlanetId===destination?'Already on this world; no passage needed.':'Not at the registered origin; no transfer.';
  else if(!Number.isFinite(person.age))reason='Age unconfirmed.';
  else if(child(person)){
   if(!minor(person))reason='Adult children choose their own home.';
   else if(person.custody&&!custody||custody&&person.coParentId&&custody.coParentId!==person.coParentId)reason='Custody requires review.';
   else if(custody&&custody.plan!=='primary')reason='Existing shared or co-parent custody remains in place.';
   else {
    const linked=person.coParentId?s.relationships.find(x=>x.id===person.coParentId&&unique(s,x)&&!child(x)&&(x.age??0)>=18):undefined;
    if(!custody&&person.coParentId&&!linked)reason='Recorded co-parent not confirmed; review care first.';
    else if(!custody&&linked&&alive(linked)&&!partnerWilling(s,linked))reason='Co-parent has declined a change of household; review care together.';
   }
  }else if((person.age??0)<18)reason='Adult household agreement required.';
  else if(!partnerWilling(s,person))reason='Declines the move for now; personal boundaries and trust matter.';
  else if(activeServiceComrade(s,c,person)||verifiedAutonomousPosting(s,c,person))reason='Their current service posting remains here; they cannot transfer it through your move.';
  const passage=!reason&&origin!==destination?quoteHouseholdPassage(s,c,origin,destination):undefined;
  if(passage?.lock)reason=passage.lock;
  return {person,identityKey,eligible:!reason,reason,fare:!reason?passage?.fare??0:0,required:false,passage};
 });
 const eligible=new Set(rows.filter(r=>r.eligible).map(r=>r.person.id));
 const selected=selection===undefined?[...eligible]:[...new Set(selection)].sort();
 const invalid=selection!==undefined&&(selected.length!==selection.length||selected.some(id=>!eligible.has(id)));
 const selectedSet=new Set(selected.filter(id=>eligible.has(id)));
 const safety=(ids:Set<string>,mark=false)=>{
  for(const row of rows){
   const r=row.person;
   if(r.alive===false||!child(r)||r.currentPlanetId!==origin||r.age!==undefined&&!minor(r))continue;
   if(!Number.isFinite(r.age)||!unique(s,r))return 'Care for '+r.name+' requires review before changing residence.';
   if(r.detained)continue; // No invented civilian relocation from detention.
   if(ids.has(r.id))continue;
   const custody=r.custody&&readChildCustody(r.custody,s.currentYear);
   if(r.custody&&(!custody||r.coParentId&&custody.coParentId!==r.coParentId))return 'Review the custody record for '+r.name+' before changing residence.';
   const co=coParent(s,r,origin);
   const canStay=!!co&&!ids.has(co.id)&&(!custody||custody.plan!=='primary');
   if(!canStay){
    if(mark)row.required=true;
    return 'Arrange lawful care for '+r.name+' before leaving the registered home.';
   }
  }
  return '';
 };
 // A required dependent cannot be omitted. Mark all, not merely the first blocker.
 for(const row of rows){
  const r=row.person;if(!minor(r)||!alive(r)||r.currentPlanetId!==origin)continue;
  const custody=r.custody&&readChildCustody(r.custody,s.currentYear),co=coParent(s,r,origin);
  row.required=!!(custody?.plan==='primary'||!co||selectedSet.has(co.id));
 }
 const members=rows.filter(r=>selectedSet.has(r.person.id)&&r.eligible).map(r=>r.person);
 const fare=rows.filter(r=>selectedSet.has(r.person.id)&&r.eligible).reduce((n,r)=>n+r.fare,0);
 return {rows,members,selectedMemberIds:[...selectedSet].sort(),fare,soloLock:safety(new Set()),householdLock:invalid?'Selected household members changed; review the current consent and fare.':!members.length?'Select at least one available family member.':safety(selectedSet,true)};
}
