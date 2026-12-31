import { prependChronicle } from './chronicle/entries';
import { schools, turningPoints } from '../data/field_notes.json';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import type { CharacterState as Life, JobData, GameCatalog, RelationshipRecord } from './types';
import { identityFor } from './people/personality';
import { lifeDecisionBusy } from './lifeAvailability';
import { isJobAgeEligible } from './ageAndRoleGates';
import { planetIdentity } from './planetIdentity';

export type Apprenticeship = {
  school:string; year:number; used?:boolean;
  /** Absent on legacy enrollments; preserve their history but not invented contacts. */
  owner?:string; sourceAge?:number; sourcePlanet?:string;
  mentorId?:string; mentorKey?:string; rivalId?:string; rivalKey?:string;
  mode?:'local'|'correspondence';
};
export const schoolFor=(s:Life)=>schools.find(v=>v.id===s.apprenticeship?.school);
const ready=(s:Life)=>!lifeDecisionBusy(s);
function apprenticeshipBlock(s:Life,c:GameCatalog):string|undefined {
  if(s.apprenticeship) return 'Already enrolled in an apprenticeship.';
  if(s.age<12||s.age>15) return 'Apprenticeship enrollment is available at ages 12–15.';
  if(!ready(s)) return 'Resolve the current decision before beginning an apprenticeship.';
  const planet=c.planets.find(p=>p.id===s.currentPlanetId);
  if(!planet) return 'No current learning location is available.';
  if(planetIdentity(planet).isolated||(s.activeSieges??[]).some(v=>v.planetId===planet.id))return 'Ordinary apprenticeships are closed here; choose a guided project instead.';
}
export function schoolOptions(s:Life,c:GameCatalog) {
  if(apprenticeshipBlock(s,c)) return [];
  const temple=s.forceSensitive && c.eras.find(v=>v.id===s.eraId)?.activeFactions.includes('jedi_order');
  return schools.filter(v=>v.id!=='enclave'||temple);
}
function note(s:Life,title:string,body:string): Life {
  return {...s,chronicle:prependChronicle({id:makeUniqueChronicleId('notes',s.currentYear,s.chronicle,s.age),age:s.age,
    year:s.currentYear,title,body,type:'life' as const}, s.chronicle)};
}
const mentorId=(s:Pick<Life,'id'>,id:string)=>'school/'+id+'/'+s.id+'/mentor';
const rivalId=(s:Pick<Life,'id'>,id:string)=>'school/'+id+'/'+s.id+'/peer';

export function readApprenticeship(raw:unknown,s:Pick<Life,'id'|'age'|'currentYear'>):Apprenticeship|undefined{
  if(!raw||typeof raw!=='object')return;
  const r=raw as Apprenticeship;
  if(!schools.some(v=>v.id===r.school)||!Number.isSafeInteger(r.year)||r.year>s.currentYear||s.age<12||
    (r.used!==undefined&&typeof r.used!=='boolean'))return;
  const basic:Apprenticeship={school:r.school,year:r.year,used:r.used};
  // Older releases did not bind contact and location provenance. Keep the
  // historical enrollment, but cannot infer its reference from a display name.
  if(r.owner===undefined&&r.sourceAge===undefined&&r.sourcePlanet===undefined&&r.mentorId===undefined&&r.rivalId===undefined&&r.mode===undefined) return basic;
  if(r.owner!==s.id||typeof r.sourceAge!=='number'||!Number.isSafeInteger(r.sourceAge)||r.sourceAge<12||r.sourceAge>15||r.sourceAge>s.age||
    typeof r.sourcePlanet!=='string'||!r.sourcePlanet||r.mentorId!==mentorId(s,r.school)||r.rivalId!==rivalId(s,r.school)||
    typeof r.mentorKey!=='string'||!r.mentorKey||typeof r.rivalKey!=='string'||!r.rivalKey||!['local','correspondence'].includes(r.mode??''))return;
  return {...basic,owner:r.owner,sourceAge:r.sourceAge,sourcePlanet:r.sourcePlanet,mentorId:r.mentorId,mentorKey:r.mentorKey,rivalId:r.rivalId,rivalKey:r.rivalKey,mode:r.mode};
}
function exactContact(s:Life,id:string|undefined,key:string|undefined):RelationshipRecord|undefined {
  if(!id||!key)return;
  const matches=s.relationships.filter(r=>r.id===id);
  if(matches.length!==1||identityFor(matches[0]).key!==key)return;
  return matches[0];
}
function actualReference(s:Life) {
  const a=readApprenticeship(s.apprenticeship,s), school=schoolFor(s);
  if(!a||a.owner!==s.id||!school)return;
  const mentor=exactContact(s,a.mentorId,a.mentorKey),rival=exactContact(s,a.rivalId,a.rivalKey);
  return {a,school,mentor,rival};
}
export function apprenticeshipStatus(s:Life,c:GameCatalog) {
  const a=readApprenticeship(s.apprenticeship,s), school=schoolFor(s), source=actualReference(s);
  const mentor=source?.mentor,rival=source?.rival,used=a?.used===true;
  const referenceReady=!!source&&!!mentor&&mentor.alive!==false&&!mentor.detained&&!used&&s.age>=16&&s.alive&&!s.prison&&
    (mentor.sharedLife?.owner!==s.id||!mentor.sharedLife.estranged);
  const reason=!a?apprenticeshipBlock(s,c):
    used?'Reference already redeemed.':
    !source?'Legacy enrollment; reference source unavailable.':
    !mentor?'Recorded mentor no longer available.':
    mentor.alive===false||mentor.detained||(mentor.sharedLife?.owner===s.id&&mentor.sharedLife.estranged)?'Recorded mentor is unavailable to recommend you.':
    s.age<16?'A matching lawful entry-level appointment can use the reference after age 16.':
    !s.alive||s.prison?'Reference unavailable in this state.':undefined;
  return {school:school?.title,mentor,rival,eligible:!a&&!reason&&hasActionPoints(s),referenceReady,used,reason:reason??(!a&&!hasActionPoints(s)?'Need 1 AP.':undefined),sourcePlanet:a?.sourcePlanet,mode:a?.mode};
}
export function study(s:Life,c:GameCatalog,id:string): Life {
  const school=schoolOptions(s,c).find(v=>v.id===id);
  if(!school || !ready(s)) return s;
  const planet=c.planets.find(p=>p.id===s.currentPlanetId)!;
  const mid=mentorId(s,id),rid=rivalId(s,id);
  // If a stale ID is already present, don't charge, replace or manufacture a second actor.
  if(s.relationships.some(r=>r.id===mid||r.id===rid))return s;
  const ap=spendActionPoint(s,'field_notes:study:'+id);
  if(!ap.allowed) return s;
  const mode=id==='enclave'&&!planet.available_services.includes('jedi_temple')?'correspondence' as const:'local' as const;
  const mentor:RelationshipRecord={id:mid,name:school.mentor,role:'School mentor',species:'Human',age:38,affinity:60,
    occupation:school.trade+' instructor',alive:true,currentPlanetId:planet.id,currentHomeworld:planet.name};
  const rival:RelationshipRecord={id:rid,name:school.rival,role:'Childhood rival',species:s.speciesName,speciesId:s.speciesId,age:s.age,affinity:35,
    occupation:'Student',alive:true,currentPlanetId:planet.id,currentHomeworld:planet.name};
  mentor.personality=identityFor(mentor);rival.personality=identityFor(rival);
  const a:Apprenticeship={school:id,year:s.currentYear,owner:s.id,sourceAge:s.age,sourcePlanet:planet.id,mentorId:mid,mentorKey:mentor.personality.key,
    rivalId:rid,rivalKey:rival.personality.key,mode};
  return note({...ap.state,apprenticeship:a,relationships:[...s.relationships,mentor,rival]},school.title,
    (mode==='correspondence'?'Guided correspondence on ':'Supervised study on ')+planet.name+'. '+school.mentor+' became your recorded mentor; '+school.rival+
    ' is a fellow learner. A later lawful matching job may use an eligible mentor reference, not a guaranteed appointment.');
}
// Called only after standard age, faction, training and Force gates succeeded.
// Identity and availability are revalidated; no fabricated interview or rival.
export function redeemReference(s:Life,job:JobData): Life {
  const source=actualReference(s);
  if(!source||s.age<16||!s.alive||s.prison||s.currentJobId!==job.id||!isJobAgeEligible(s.age,job)||source.a.used||job.rankTier>2||job.rankTier<1||
    (source.school.id==='enclave' ? !s.forceSensitive||job.faction!=='jedi_order' : !new RegExp(source.school.pattern,'i').test(job.title))) return s;
  const mentor=source.mentor;
  if(!mentor||mentor.alive===false||mentor.detained||(mentor.sharedLife?.owner===s.id&&mentor.sharedLife.estranged))return s;
  const gain=Math.min(10,Math.max(0,100-(s.promotionMerit??0)));
  if(!gain)return s;
  return note({...s,apprenticeship:{...source.a,used:true},promotionMerit:(s.promotionMerit??0)+gain},
    'An earned apprenticeship reference',mentor.name+' recommended your documented training. +'+gain+' merit on your matching appointment. No other person was assigned to this job.');
}
export function turningPoint(s:Life) {
  if(s.age<16 || s.prison || !s.alive) return;
  return turningPoints.find(v=>v.year===s.currentYear && !s.fieldHistory?.some(h=>h.id===v.id));
}
export function respond(s:Life,choice:'aid'|'record'):Life {
  const point=turningPoint(s);
  if(!point || !ready(s) || (choice!=='aid' && choice!=='record') || (choice==='aid' && s.credits<250)) return s;
  const aid=choice==='aid';
  const ap=spendActionPoint(s,'field_notes:respond:'+point.id+':'+choice);
  if(!ap.allowed) return s;
  return note({...ap.state,credits:s.credits-(aid?250:0),
    galactic_heat:Math.min(100,s.galactic_heat+(aid?0:5)),
    fieldHistory:[...(s.fieldHistory??[]),{id:point.id,choice,year:s.currentYear}]},point.title,point[choice]+'.');
}
export function followUp(s:Life):Life {
  const entry=s.fieldHistory?.find(v=>v.year+1===s.currentYear && !v.closed);
  const point=turningPoints.find(v=>v.id===entry?.id);
  if(!entry || !point || !s.alive) return s;
  const aid=entry.choice==='aid';
  return note({...s,fieldHistory:s.fieldHistory!.map(v=>v===entry?{...v,closed:true}:v),
    stats:{...s.stats,morale:Math.min(100,s.stats.morale+(aid?10:0))},
    promotionMerit: Math.min(100,(s.promotionMerit??0)+(aid?0:6))},
    point.title+' · One year later',point.next+(aid?' +10 morale.':' Your paper trail earns +6 merit.'));
}
export function restoreHistory(raw:Life['fieldHistory']){
  return Array.isArray(raw)?raw.filter(v=>v && turningPoints.some(p=>p.id===v.id && p.year===v.year)
    && (v.choice==='aid'||v.choice==='record')).slice(-turningPoints.length):undefined;
}
