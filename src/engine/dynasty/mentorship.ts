import { prependChronicle } from '../chronicle/entries';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { getCurrentPlanet } from '../catalogIndex';
import { clamp, isChildRelationship, makeLogId } from '../enginePrimitives';
import { identityFor,personalBoundaryFor,bondFor } from '../people/personality';
import { historyFor } from '../sharedLife';
import { lifeDecisionBusy } from '../lifeAvailability';
import { documentedHouseholdHome } from '../propertyIntegrity';
import { quoteHouseholdPassage } from '../simulation/passengerQuote';
import { readChildCustody } from '../familyRealism';
import { applyScaledStatMods } from '../statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  HeirMentorshipFocus,
  StatModifiers,RelationshipRecord,
} from '../types';

function actualChild(s:CharacterState,id:string):RelationshipRecord|undefined{
 const matches=s.relationships.filter(r=>r.id===id),r=matches.length===1?matches[0]:undefined;
 return r&&isChildRelationship(r)&&r.alive!==false&&!r.detained&&Number.isSafeInteger(r.age)&&(r.age??-1)>=0&&s.relationships.filter(p=>identityFor(p).key===identityFor(r).key).length===1?r:undefined;
}
export function mentorDynastyChildLock(s:CharacterState,id:string,c:GameCatalog,focus?:HeirMentorshipFocus):string{
 if(s.age<18)return 'Adult guardians may teach heir mentorship.';
 if(lifeDecisionBusy(s)||s.pendingProceduralEvent)return 'Finish current decisions or travel first.';
 const child=actualChild(s,id);
 if(!child)return 'Actual available child not confirmed.';
 if((child.age??0)<6)return 'Heir mentorship starts at age 6.';
 if(!child.currentPlanetId||child.currentPlanetId!==s.currentPlanetId||!c.planets.some(p=>p.id===child.currentPlanetId))return 'Meet the child on the same known world first.';
 if(historyFor(s,child).estranged||personalBoundaryFor(s,child)||(child.age??0)>=18&&child.affinity<45)return 'Respect their current personal space.';
 if(child.lastMentoredYear===s.currentYear)return child.name+' already completed a mentorship session this year.';
 if(focus==='force'&&!child.forceSensitive&&!s.forceSensitive)return 'Force Attunement requires either parent or child to be Force-sensitive.';
 if(!hasActionPoints(s))return 'Need 1 AP.';
 return '';
}
/**
 * Focused dynasty heir mentorship (Combat Drills, Diplomatic Tutoring, or Force Attunement)
 * that strengthens the child's affinity, starting inherited stats, and aptitude caps upon Continue as Child.
 */
export function mentorDynastyChild(
  state: CharacterState,
  childId: string,
  focus: HeirMentorshipFocus,
  _catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if(!['combat','diplomacy','force'].includes(focus))return {state,success:false,message:'Unknown mentorship focus.'};
  const lock=mentorDynastyChildLock(state,childId,_catalog,focus);
  if(lock)return {state,success:false,message:lock};
  const child=actualChild(state,childId)!;
  const apSpend=spendActionPoint(state,'dynasty:mentor:'+focus);
  if(!apSpend.allowed)return {state,success:false,message:apSpend.message};

  const prevBonuses = child.mentorStatBonuses ?? {};
  const nextBonuses = { ...prevBonuses };
  const parentMods: StatModifiers = { morale: 4 };
  let focusTitle = '';
  let childGainText = '';

  if (focus === 'combat') {
    nextBonuses.combat = clamp((prevBonuses.combat ?? 0) + 4, 0, 28);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 1, 0, 28);
    parentMods.combat = 2;
    focusTitle = 'Combat & Tactical Drills';
    childGainText = '+4 Inherited Combat, +1 Intellect';
  } else if (focus === 'diplomacy') {
    nextBonuses.charisma = clamp((prevBonuses.charisma ?? 0) + 4, 0, 28);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 2, 0, 28);
    parentMods.charisma = 2;
    focusTitle = 'Statecraft & Galactic Lore';
    childGainText = '+4 Inherited Charisma, +2 Intellect';
  } else {
    nextBonuses.forceLevel = clamp((prevBonuses.forceLevel ?? 0) + 5, 0, 30);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 2, 0, 28);
    parentMods.forceLevel = state.forceSensitive ? 2 : 0;
    parentMods.intellect = 1;
    focusTitle = 'Force Attunement Meditation';
    childGainText = '+5 Inherited Force, +2 Intellect';
  }

  const vitals = applyScaledStatMods(state, parentMods);
  const nextRelationships = state.relationships.map((r) => {
    if (r.id !== childId) return r;
    return {
      ...r,
      affinity: clamp(r.affinity + 12, 0, 100),
      mentorshipPoints: (r.mentorshipPoints ?? 0) + 1,
      mentorStatBonuses: nextBonuses,
      lastMentoredYear: state.currentYear,
      forceSensitive: focus === 'force' ? true : r.forceSensitive,
    };
  });

  const entry: ChronicleEntry = {
    id: makeLogId('mentor', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Mentored Heir ${child.name} (${focusTitle})`,
    body: `Guided ${child.name} through ${focusTitle}, raising their affinity (+12) and strengthening their dynasty readiness (${childGainText}, +2 Aptitude Cap).`,
  };

  return {
    success: true,
    message: `Mentored ${child.name} (${childGainText}, +12 Affinity).`,
    state: {
      ...apSpend.state,
      relationships: nextRelationships,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      forceLevel: vitals.forceLevel,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function quoteChildRelocation(s:CharacterState,childId:string,c:GameCatalog){
 const child=actualChild(s,childId),targetPlanet=getCurrentPlanet(s,c);
 const fail=(reason:string)=>({eligible:false,reason,cost:0,signature:'',origin:child?.currentPlanetId,destination:targetPlanet?.id});
 if(s.age<18||lifeDecisionBusy(s)||s.pendingProceduralEvent)return fail('Finish current choices; an adult parent is required.');
 if(!child||(child.age??18)>=18)return fail('Only an actual available minor may be reunited with their parent.');
 const custody=child.custody&&readChildCustody(child.custody,s.currentYear);
 if(child.custody&&(!custody||custody.plan!=='primary'||child.coParentId&&child.coParentId!==custody.coParentId))return fail('Review the custody agreement before moving this child.');
 if(!targetPlanet||targetPlanet.id!==documentedHouseholdHome(s))return fail('Return to your registered home before arranging reunification.');
 if(!child.currentPlanetId||!c.planets.some(p=>p.id===child.currentPlanetId))return fail('Their actual current world is not confirmed.');
 if(child.currentPlanetId===targetPlanet.id)return fail('They are already on your homeworld.');
 const coId=custody?.coParentId??child.coParentId,co=coId?s.relationships.find(r=>r.id===coId):undefined;
 if(coId&&(!co||s.relationships.filter(r=>r.id===coId).length!==1||s.relationships.filter(r=>identityFor(r).key===identityFor(co).key).length!==1))return fail('The recorded co-parent is not confirmed; review care first.');
 if(co?.alive!==false&&co&&!co.detained&&!custody&&(historyFor(s,co).estranged||personalBoundaryFor(s,co)||co.affinity<45||bondFor(s,co).trust<55))return fail('The co-parent has not agreed to change the household.');
 const passage=quoteHouseholdPassage(s,c,child.currentPlanetId,targetPlanet.id);
 if(passage.lock)return fail(passage.lock);
 if(!Number.isFinite(s.credits)||s.credits<passage.fare)return fail('Need '+passage.fare+' cr for escorted commercial passage.');
 const signature=JSON.stringify([s.id,s.timeline?.id??s.id,s.currentYear,s.eraId,s.credits,targetPlanet.id,child.id,identityFor(child).key,child.age,child.currentPlanetId,child.custody??null,child.coParentId??null,co?[co.id,identityFor(co).key,co.alive,co.detained,co.affinity,bondFor(s,co).trust,personalBoundaryFor(s,co)?.untilYear]:null,passage]);
 return {eligible:true,reason:'',cost:passage.fare,signature,origin:child.currentPlanetId,destination:targetPlanet.id};
}
/** A child rejoins actual registered home through quoted escorted commercial passage.
 * Birthplace, custody and unrelated persons do not transfer. */
export function relocateChildToParentPlanet(state:CharacterState,childId:string,catalog:GameCatalog,expectedSignature?:string):{state:CharacterState;success:boolean;message:string}{
 const quote=quoteChildRelocation(state,childId,catalog);
 if(!quote.eligible||expectedSignature!==undefined&&expectedSignature!==quote.signature)return {state,success:false,message:quote.reason||'The passage terms changed; review the current quote.'};
 const child=actualChild(state,childId)!,planet=getCurrentPlanet(state,catalog)!;
 const message='Arranged escorted commercial passage ('+quote.cost+' cr) for '+child.name+' to '+planet.name+'. Their birthplace and custody record are unchanged.';
 const entry:ChronicleEntry={id:makeLogId('relocate',state.currentYear,state.age,state.chronicle.length+1),year:state.currentYear,age:state.age,type:'life',title:'Brought '+child.name+' to '+planet.name,body:message};
 return {success:true,message,state:{...state,credits:state.credits-quote.cost,relationships:state.relationships.map(r=>r===child?{...r,currentPlanetId:planet.id,currentHomeworld:planet.name}:r),chronicle:prependChronicle(entry,state.chronicle)}};
}
