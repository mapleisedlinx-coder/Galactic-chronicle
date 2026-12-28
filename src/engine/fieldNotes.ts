import { prependChronicle } from './chronicle/entries';
import { schools, turningPoints } from '../data/field_notes.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import type { CharacterState as Life, JobData, GameCatalog } from './types';
export type Apprenticeship = {school:string; year:number; used?:boolean};
export const schoolFor=(s:Life)=>schools.find(v=>v.id===s.apprenticeship?.school);
export function schoolOptions(s:Life,c:GameCatalog) {
  if(!s.alive || s.prison || s.age<12 || s.age>15 || s.apprenticeship) return [];
  const temple=s.forceSensitive && c.eras.find(v=>v.id===s.eraId)?.activeFactions.includes('jedi_order');
  return schools.filter(v=>v.id!=='enclave'||temple);
}
function note(s:Life,title:string,body:string): Life {
  return {...s,chronicle:prependChronicle({id:makeUniqueChronicleId('notes',s.currentYear,s.chronicle,s.age),age:s.age,
    year:s.currentYear,title,body,type:'life' as const}, s.chronicle)};
}
const ready=(s:Life)=>s.alive && !s.prison && !s.pendingEventId && !s.pendingTransitionId &&
  !s.pendingPromotionOffer && !s.pendingCareerMilestoneId && !s.worldStory?.pendingArrival &&
  !s.electionState?.pendingResolution;
export function study(s:Life,c:GameCatalog,id:string): Life {
  const school=schoolOptions(s,c).find(v=>v.id===id);
  if(!school || !ready(s)) return s;
  const ap=spendActionPoint(s,'field_notes:study:'+id);
  if(!ap.allowed) return s;
  const people=[{id:'school/'+id,name:school.rival,role:'Childhood rival',species:'Human',age:s.age,affinity:35,occupation:'Student',alive:true},{id:'school/'+id+'/mentor',name:school.mentor,role:'School mentor',species:'Human',age:38,affinity:60,occupation:school.trade+' instructor',alive:true}];
  return note({...ap.state,apprenticeship:{school:id,year:s.currentYear},relationships:[...s.relationships,...people.filter(r=>!s.relationships.some(v=>v.id===r.id))]},
    school.title,school.mentor+' will write you a reference. '+school.rival+' is aiming for the same first job.');
}
// Only called after the standard age, faction, training and Force gates succeeded.
export function redeemReference(s:Life,job:JobData): Life {
  const school=schoolFor(s);
  if(!school || s.age<16 || s.apprenticeship?.used || job.rankTier>2 || job.rankTier<1 ||
    (school.id==='enclave' ? job.faction!=='jedi_order' : !new RegExp(school.pattern,'i').test(job.title))) return s;
  const rival='school/'+school.id;
  const connection={id:rival,name:school.rival,role:'Childhood rival',species:'Human',
    age:s.age,affinity:35,occupation:job.title};
  return note({...s,apprenticeship:{...s.apprenticeship!,used:true},
    relationships:s.relationships.some(v=>v.id===rival)?s.relationships:[...s.relationships,connection],
    promotionMerit:Math.min(100,(s.promotionMerit??0)+10)},'Two applicants, one reference',
    school.mentor+' vouched for you. '+school.rival+' waited outside the interview. “Save me a seat when you make captain.” +10 merit, up to the cap.');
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
