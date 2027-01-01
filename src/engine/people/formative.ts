import {simulationIdentityKey} from '../replay/model';
import type { CharacterState as Life,GameCatalog,RelationshipRecord as Person } from '../types';
import type { Story } from '../lifeStories';
import { formativeBook,formativeId,formativeRoute,formativeStage,FORMATIVE_LIMIT,readChildInterest,type FormativeChoice,type FormativeRecord,type FormativeTheme,type FormativeValue,type YouthInterest } from './formativeModel';
import { identityFor,recordPersonInteraction,socialRoll,bondFor } from './personality';
import { historyFor,isParent } from '../sharedLife';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { isChildRelationship,formatGalacticYear } from '../enginePrimitives';
import { getJobById } from '../catalogIndex';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { clampRange as clamp } from '../limits';
import { planetIdentity } from '../planetIdentity';
export { formativeStage } from './formativeModel';

type Template={title:string;prompt:string;engage:string;reflect:string;value:FormativeValue;alternative:FormativeValue;ap:number};
export const formativeTemplates:Record<FormativeTheme,Template>={
 'safe-routine':{title:'A familiar routine',prompt:'A real caregiver is here. Early security comes through ordinary care, not decisions about money or travel.',engage:'Caregiver makes time for a familiar routine',reflect:'Caregiver keeps the day quiet',value:'security',alternative:'care',ap:0},
 'caregiver-play':{title:'Time to play',prompt:'A caregiver can share safe play or let the child rest. The grown-up guides the moment.',engage:'Caregiver shares a quiet game',reflect:'Caregiver makes space for rest',value:'belonging',alternative:'security',ap:0},
 'first-curiosity':{title:'A small discovery',prompt:'A familiar caregiver notices a chance for an age-appropriate shared discovery.',engage:'Caregiver points out something new',reflect:'Caregiver stays with the familiar',value:'curiosity',alternative:'security',ap:0},
 'home-learning':{title:'Learning close to home',prompt:'A real caregiver or mentor can help explore an interest without requiring a school, tuition or journey.',engage:'Practise a skill together',reflect:'Ask a question about their own experience',value:'curiosity',alternative:'care',ap:1},
 'school-project':{title:'An idea for school',prompt:'A familiar pupil or teacher is available to compare ideas. This is a shared learning moment, not a formal qualification.',engage:'Spend time on an idea together',reflect:'Listen to their approach',value:'curiosity',alternative:'belonging',ap:1},
 'peer-kindness':{title:'A place for a friend',prompt:'A known young peer is part of this year. Friendship can grow without agreeing about everything.',engage:'Make time for a shared activity',reflect:'Hear what they enjoy',value:'belonging',alternative:'care',ap:1},
 'peer-boundary':{title:'A choice of your own',prompt:'Your shared interests can differ. You do not need to accept a peer’s expectations to keep the connection.',engage:'Express a different preference respectfully',reflect:'Listen without committing',value:'independence',alternative:'belonging',ap:0},
 'supervised-craft':{title:'Practice under guidance',prompt:'An available caregiver or mentor can supervise age-appropriate learning. Nothing here licenses adult work.',engage:'Use time for supervised practice',reflect:'Ask about an ordinary day in their life',value:'duty',alternative:'curiosity',ap:1},
 'interest-discovery':{title:'A direction of your own',prompt:'A familiar contact can talk about what matters to you, without choosing your studies or profession for you.',engage:'Describe an interest you want to explore',reflect:'Ask how they chose their own interests',value:'independence',alternative:'curiosity',ap:1},
 'first-work-balance':{title:'First job, first balance',prompt:'You already have an age-eligible appointment. Consider work, wellbeing and the life you want alongside it.',engage:'Discuss a sustainable way to balance the role',reflect:'Ask how they manage their own responsibilities',value:'duty',alternative:'care',ap:1},
 'future-plan':{title:'Looking toward adulthood',prompt:'Prepare for adult life with a real person who knows you. Advice is not an application, a credential or a commitment.',engage:'Outline what you would like to try next',reflect:'Ask about their path and keep your options open',value:'independence',alternative:'curiosity',ap:1},
 'own-budget':{title:'Making a first plan',prompt:'Talk with an available caregiver about ordinary living costs. No loan, expenditure or property change is authorized.',engage:'Discuss a plan for saving and essentials',reflect:'Ask what helped them manage a household',value:'security',alternative:'duty',ap:0},
 'distance-letter':{title:'A familiar voice far away',prompt:'A known peer now lives on another world. You can remain in contact without travelling.',engage:'Write a considered message',reflect:'Send a short note',value:'belonging',alternative:'independence',ap:1},
};
const available=(s:Life,r:Person)=>r.alive!==false&&!r.detained&&!historyFor(s,r).estranged&&Number.isFinite(r.age)&&r.affinity>=20&&!!r.currentPlanetId;
const same=(s:Life,r:Person)=>r.currentPlanetId===s.currentPlanetId;
const adultGuardian=(s:Life,r:Person)=>isParent(r)&&(r.age??0)>=18&&same(s,r);
const mentor=(s:Life,r:Person)=>(r.age??0)>=18&&same(s,r)&&(/teacher|mentor|tutor|guardian/i.test(r.role)||adultGuardian(s,r));
const teacher=(s:Life,r:Person)=>(r.age??0)>=18&&same(s,r)&&/teacher|mentor|tutor/i.test(r.role);
const peer=(s:Life,r:Person)=>(r.age??0)>=6&&(r.age??0)<=Math.max(17,s.age+2)&&Math.abs((r.age??0)-s.age)<=5&&!isParent(r)&&!r.isChild&&!/sibling|brother|sister/i.test(r.role);
const isCoWorker=(r:Person)=>/colleague|coworker|supervisor|comrade|mentor/i.test(r.role);
const canUse=(s:Life)=>!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
function uniqueContacts(s:Life){
 const ids=new Map<string,number>(),keys=new Map<string,number>();for(const r of s.relationships){ids.set(r.id,(ids.get(r.id)??0)+1);const k=identityFor(r).key;keys.set(k,(keys.get(k)??0)+1);}
 return s.relationships.filter(r=>ids.get(r.id)===1&&keys.get(identityFor(r).key)===1&&available(s,r));
}
function actualActor(s:Life,r:FormativeRecord){return uniqueContacts(s).find(x=>x.id===r.actorId&&identityFor(x).key===r.actorKey);}
type Candidate={theme:FormativeTheme;actor:Person;source:string;rank:number};
function options(s:Life,c:GameCatalog):Candidate[]{
 if(!canUse(s)||!formativeStage(s))return [];
 const planet=c.planets.find(v=>v.id===s.currentPlanetId);if(!planet)return [];
 const worlds=new Set(c.planets.map(p=>p.id));
 const people=uniqueContacts(s).filter(r=>worlds.has(r.currentPlanetId!));
 const guards=people.filter(r=>adultGuardian(s,r)),advisers=people.filter(r=>mentor(s,r)),teachers=people.filter(r=>teacher(s,r)),peers=people.filter(r=>peer(s,r));
 const cap:Candidate[]=[];
 const add=(theme:FormativeTheme,rs:Person[],source:string,rank=1)=>{for(const actor of rs)cap.push({theme,actor,source,rank});};
 if(s.age<=5){add('safe-routine',guards,'actual caregiver');add('caregiver-play',guards,'actual caregiver');add('first-curiosity',guards,'actual caregiver');}
 else if(s.age<=11){add('home-learning',advisers,'known caregiver or mentor');add('school-project',[...teachers,...peers.filter(r=>same(s,r)&&/school|classmate|student/i.test(r.role))],planetIdentity(planet).school,2);add('peer-kindness',peers.filter(r=>same(s,r)),'known young peer',2);}
 else if(s.age<=15){add('peer-boundary',peers.filter(r=>same(s,r)),'known young peer',2);add('supervised-craft',advisers,'actual mentor or caregiver');add('interest-discovery',[...advisers,...peers.filter(r=>same(s,r))],s.lifePath?.focus?'Recorded school focus: '+s.lifePath.focus:'Known relationship; no course enrollment',1);}
 else {
  const job=getJobById(c,s.currentJobId,s);if(job&&isJobAgeEligible(s.age,job))add('first-work-balance',people.filter(r=>same(s,r)&&(mentor(s,r)||isCoWorker(r))),job.title,3);
  add('future-plan',[...advisers,...peers.filter(r=>same(s,r))],'Adulthood preparation without a commitment');
  add('own-budget',guards,'Known family caregiver and current household');
  add('distance-letter',peers.filter(r=>!same(s,r)),'Actual separate world',2);
 }
 return cap;
}
function makeRecord(s:Life,candidate:Candidate):FormativeRecord{
 const r=candidate.actor,stage=formativeStage(s)!;
 const body:Omit<FormativeRecord,'id'>={owner:s.id,route:formativeRoute(s),year:s.currentYear,age:s.age,stage:stage.id,theme:candidate.theme,planetId:s.currentPlanetId,actorId:r.id,actorKey:identityFor(r).key,actorName:r.name,actorRole:r.role,actorPlanet:r.currentPlanetId!,source:candidate.source,status:'offered'};
 return {...body,id:formativeId(body)};
}
export function formativeRecords(s:Life){return formativeBook(s).records;}
export function formativeValues(s:Life){
 const counts=new Map<FormativeValue,number>();for(const r of formativeRecords(s))if(r.status==='completed'&&r.value)counts.set(r.value,(counts.get(r.value)??0)+1);
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([value,count])=>({value,count}));
}
export function formativeSummary(s:Life){
 const records=formativeRecords(s),stage=formativeStage(s);
 return {stage,completed:records.filter(r=>r.status==='completed').length,ignored:records.filter(r=>r.status==='ignored').length,values:formativeValues(s),last:records.find(r=>r.status==='completed')};
}
function choose(s:Life,c:GameCatalog){
 const records=formativeRecords(s);if(records.some(r=>r.year===s.currentYear))return;
 const candidates=options(s,c).filter(v=>!records.some(r=>r.theme===v.theme&&s.currentYear-r.year<2));
 candidates.sort((a,b)=>(b.rank+socialRoll(simulationIdentityKey(s)+'/'+b.actor.id,s.currentYear,b.theme)*3)-(a.rank+socialRoll(simulationIdentityKey(s)+'/'+a.actor.id,s.currentYear,a.theme)*3)||a.actor.id.localeCompare(b.actor.id)||a.theme.localeCompare(b.theme));
 return candidates[0]?makeRecord(s,candidates[0]):undefined;
}
export function activeFormative(s:Life,c:GameCatalog){
 if(!canUse(s))return;
 let r=choose(s,c),phase:'chapter'|'recall'='chapter',actor:Person|undefined;
 if(s.age>=18&&!formativeRecords(s).some(r=>r.recall?.year===s.currentYear)){
  r=formativeRecords(s).filter(v=>{if(v.status!=='completed'||v.recall||s.currentYear-v.year<2)return false;const person=actualActor(s,v);return !!person&&c.planets.some(p=>p.id===person.currentPlanetId);}).sort((a,b)=>b.year-a.year)[0];phase='recall';
 }
 if(!r)return;
 actor=actualActor(s,r);if(!actor||!c.planets.some(p=>p.id===s.currentPlanetId)||!c.planets.some(p=>p.id===actor!.currentPlanetId))return;
 const t=formativeTemplates[r.theme],sameWorld=actor.currentPlanetId===s.currentPlanetId;
 const id=phase==='chapter'?r.id:'school-formative-recall/'+r.id+'/'+s.currentYear+'/'+encodeURIComponent(actor.currentPlanetId??'')+'/'+encodeURIComponent(s.currentPlanetId??'');
 const title=phase==='recall'?'A childhood moment remembered · '+actor.name:t.title;
 const text=phase==='recall'?(sameWorld?'In a conversation together, ':'By correspondence, ')+actor.name+' recalls the actual '+formatGalacticYear(r.year)+' moment (age '+r.age+'): '+r.outcome:
  (sameWorld?'On this world, ':'By correspondence, ')+actor.name+' · '+actor.role+'. '+t.prompt;
 const ap=phase==='recall'?1:t.ap;
 const choice=(id:FormativeChoice,label:string,ap:number,detail:string)=>({id,label,ap,detail,lock:ap&&!hasActionPoints(s,ap)?'Needs '+ap+' AP':undefined});
 return {id,record:r,phase,title,text,actor,choices:[
  choice('engage',phase==='recall'?'Make time to remember what changed':t.engage,ap,(ap?ap+' AP':'Free')+' · '+(phase==='recall'?'Reflect on the actual earlier decision.':'A personal memory and shared time.')),
  choice('reflect',phase==='recall'?'Acknowledge the memory':t.reflect,0,'Free · No new commitment.'),
  choice('decline',phase==='recall'?'Leave the memory in the past':s.age<=5?'Caregiver lets this moment pass':'Decline, keep your year quiet',0,'Free · No penalty or obligation.')
 ]};
}
function save(s:Life,records:FormativeRecord[],year=s.currentYear):Life{
 return {...s,formative:{owner:s.id,route:formativeRoute(s),lastYear:year,records:records.sort((a,b)=>b.year-a.year).slice(0,FORMATIVE_LIMIT)}};
}
export function resolveFormative(s:Life,c:GameCatalog,id:string,choice:FormativeChoice):Life{
 const invite=activeFormative(s,c);if(!invite||invite.id!==id)return s;
 const option=invite.choices.find(v=>v.id===choice);if(!option||option.lock)return s;
 const r=invite.record,t=formativeTemplates[r.theme],actor=invite.actor;
 let n=s;if(option.ap){const paid=spendActionPoint(s,'growing-up:'+r.theme,option.ap);if(!paid.allowed)return s;n=paid.state;}
 const value=choice==='engage'?t.value:t.alternative;
 const outcome=choice==='decline'?'You chose a quiet year or left the memory where it was. No obligation was made.':invite.phase==='recall'?'You returned to an actual childhood memory with '+actor.name+' without changing the past.':(r.age<=5?actor.name+' guided an early-care moment: ':actor.name+' shared this moment with you: ')+option.label+'. '+(r.age<=5?'A remembered part of early care.':'Your choice reflected '+value+'.');
 const before=bondFor(s,actor);
 const changed=choice==='decline'?actor:recordPersonInteraction(s,{...actor,affinity:clamp(actor.affinity+(choice==='engage'?2:1),0,100)},choice==='engage'?'support':'listen',outcome);
 const trust=bondFor(s,changed).trust-before.trust;
 const old=formativeRecords(s),records=invite.phase==='recall'?old.map(v=>v.id===r.id?{...v,recall:{year:s.currentYear,status:choice==='decline'?'declined' as const:'responded' as const,text:outcome}}:v):
 [{...r,status:choice==='decline'?'declined' as const:'completed' as const,choice,value:choice==='decline'?undefined:value,outcome},...old];
 n=save({...n,relationships:n.relationships.map(p=>p.id===actor.id?changed:p)},records);
 return {...n,chronicle:prependChronicle(makeChronicle(n,'growing-up','milestone',invite.title,outcome+' Trust '+(trust>=0?'+':'')+trust+'. Source year '+formatGalacticYear(r.year)+' · '+r.actorName+' · '+r.planetId+'.'),n.chronicle)};
}
export function formativeStories(s:Life,c:GameCatalog):Story[]{
 const a=activeFormative(s,c);return a?[{id:a.id,title:a.title,text:a.text,priority:a.phase==='recall'?1:2,category:a.phase==='recall'?'relationships':'education',...(a.phase==='recall'?{payoff:{sourceId:a.record.id,dueYear:Math.max(a.record.year+2,s.currentYear-(s.age-18))}}:{}),locationId:a.actor.currentPlanetId,choices:a.choices.map(o=>({id:o.id,label:o.label,detail:o.detail,lock:o.lock,run:(latest=s)=>resolveFormative(latest,c,a.id,o.id)}))}]:[];
}
const childFocus=(r:Person,year:number):YouthInterest=>{
 const p=identityFor(r),preferred:Record<typeof p.goal,YouthInterest>={mastery:'science',stability:'craft',belonging:'service',service:'service',discovery:'discovery',independence:'discovery',creativity:'craft',reconciliation:'service'};
 return socialRoll(p.key,year,'own-interest')<.78?preferred[p.goal]:(['science','service','craft','discovery'] as const)[Math.floor(socialRoll(p.key,year,'own-interest-alternative')*4)];
};
/** NPC children's actual interests persist independently of the parent's plan. They are interests, not grades, qualifications or player income. */
function tickChildInterests(s:Life):Life{
 let changed=false;
 const relationships=s.relationships.map(r=>{
  if(!isChildRelationship(r)||r.alive===false||r.detained||(r.age??0)<6||(r.age??0)>17)return r;
  const p=identityFor(r),old=readChildInterest(r.ownYouthInterest,r,s.currentYear);
  if(old&&((r.age??0)<12||old.age>=12))return r;
  changed=true;return {...r,personality:p,ownYouthInterest:{contactId:r.id,identityKey:p.key,year:s.currentYear,age:r.age!,focus:childFocus(r,s.currentYear),previous:old?.focus}};
 });
 return changed?{...s,relationships}:s;
}
export function tickFormative(before:Life,s:Life,c:GameCatalog):Life{
 if(before.id!==s.id||s.currentYear<=before.currentYear||s.sandboxRules?.challenge!=null)return s;
 let n=tickChildInterests(s),records=formativeRecords(n),changed=false;
 const prior=activeFormative(before,c);
 if(prior?.phase==='chapter'&&!records.some(r=>r.year===prior.record.year)){
  records=[{...prior.record,status:'ignored',outcome:'The year passed without choosing this optional moment.'},...records];changed=true;
 }
 // Unreachable historical actors remain factual records, not invented adult interactions.
 if(prior?.phase==='recall'&&records.some(r=>r.id===prior.record.id&&!r.recall)){
  records=records.map(r=>r.id===prior.record.id?{...r,recall:{year:before.currentYear,status:'archived',text:'The opportunity passed quietly. The original childhood record remains.'}}:r);changed=true;
 }
 const actorInKnownWorld=(r:FormativeRecord)=>{const person=actualActor(s,r);return !!person&&c.planets.some(p=>p.id===person.currentPlanetId);};
 if(s.age>=18){records=records.map(r=>r.status==='completed'&&!r.recall&&(!s.alive||!actorInKnownWorld(r))?(changed=true,{...r,recall:{year:s.currentYear,status:'archived' as const,text:'The actual contact is unavailable; the childhood record remains without an invented response.'}}):r);}
 return changed?save(n,records):n;
}
