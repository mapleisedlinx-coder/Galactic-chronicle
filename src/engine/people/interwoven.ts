import {simulationIdentityKey} from '../replay/model';
import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from '../types';
import type { Story } from '../lifeStories';
import { autonomyPolicies,interwovenBook,interwovenRoute,chapterId,INTERWOVEN_LIMIT,type AutonomyPolicy,type RelationshipChapter,type RelationshipTheme,type InterwovenChoice } from './interwovenModel';
import { identityFor,bondFor,recordPersonInteraction,socialRoll,personalBoundaryFor,rememberPersonalBoundary,personalDialogueAgeCompatible,repairNeedsSpace } from './personality';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { historyFor,isParent,isFormer,isPartner } from '../sharedLife';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import { formatGalacticYear } from '../enginePrimitives';

type Template={title:string;accept:string;listen:string;reflection:string;action:string;ap:number;result:string;callback:string};
export const interwovenTemplates:Record<RelationshipTheme,Template>={
 'relocation-advice':{title:'Finding their feet',accept:'Offer advice about settling in',listen:'Ask how the move is going',reflection:'Security and autonomy',action:'encourage',ap:1,result:'You offered advice without making the relocation decision for them.',callback:'They remember that you offered perspective without deciding where they should live.'},
 'breakup-boundaries':{title:'A chapter apart',accept:'Agree on respectful boundaries',listen:'Hear their side without reopening the relationship',reflection:'Autonomy and care',action:'boundary',ap:0,result:'You made space for separate lives. No romantic commitment was made.',callback:'They remember that you respected their right to move on.'},
 'saying-no':{title:'Room to say no',accept:'Explain a limit kindly',listen:'Ask what they need before committing',reflection:'Autonomy and duty',action:'boundary',ap:0,result:'You explained what you can offer, without promising work, money or attendance.',callback:'They remember that your honest limits did not end the connection.'},
 'creative-project':{title:'An idea worth sharing',accept:'Spend time exchanging creative ideas',listen:'Ask to hear more about their idea',reflection:'Curiosity and belonging',action:'encourage',ap:1,result:'You shared ideas, not a finished work or guaranteed income.',callback:'They remember comparing ideas. Any finished work remains theirs to make.'},
 'long-distance':{title:'Across the stars',accept:'Write a thoughtful personal letter',listen:'Send a short reply',reflection:'Belonging and independence',action:'listen',ap:1,result:'You kept in touch by correspondence; neither of you travelled.',callback:'They remember your reply from another world. The distance did not erase the shared moment.'},
 'mentor-graduation':{title:'Taking the next step',accept:'Reflect on what they learned',listen:'Celebrate the work already done',reflection:'Curiosity and duty',action:'encourage',ap:1,result:'You acknowledged their actual training or work milestone; no new qualification was awarded.',callback:'They remember being encouraged to choose their own next steps.'},
 'caregiver-support':{title:'Time for care',accept:'Make time to listen to their concerns',listen:'Ask how the family is doing',reflection:'Duty and belonging',action:'support',ap:1,result:'You gave your time and attention; no new dependent or financial obligation was created.',callback:'They remember having someone who listened during family responsibilities.'},
 'reconciliation':{title:'What was left unsaid',accept:'Acknowledge hurt and try to rebuild trust',listen:'Hear their perspective without promises',reflection:'Fairness and belonging',action:'repair',ap:1,result:'You acknowledged the strain without erasing it or obligating them to forgive.',callback:'They remember your willingness to address a difficult moment, without pretending it never happened.'},
 'retirement-friendship':{title:'After the working years',accept:'Share a reflection on the years behind them',listen:'Ask what matters to them now',reflection:'Duty and curiosity',action:'listen',ap:1,result:'You listened to their own plans after retirement; neither job nor salary changed.',callback:'They remember that your connection was not limited to their working life.'},
 'amicable-ending':{title:'Parting on good terms',accept:'Leave this chapter respectfully',listen:'Acknowledge how the connection has changed',reflection:'Autonomy and fairness',action:'boundary',ap:0,result:'You closed this conversation on good terms, without changing family, work or legal status.',callback:'They remember that you left that chapter without demanding more from either of you.'},
};
const canTalk=(s:Life,r:Person)=>r.alive!==false&&!r.detained&&!historyFor(s,r).estranged&&Number.isFinite(r.age)&&(r.age??0)>=8&&!!r.currentPlanetId&&r.affinity>=25;
const adult=(s:Life,r:Person)=>s.age>=18&&(r.age??0)>=18;
const ageCompatible=personalDialogueAgeCompatible;
const recent=(s:Life,r:Person,kind:string)=>r.autonomousLife?.contactId===r.id?r.autonomousLife.history.find(m=>m.kind===kind&&m.year<=s.currentYear&&s.currentYear-m.year<=4):undefined;
type Source={theme:RelationshipTheme;fact:string;sourceYear:number;priority:number};
function sources(s:Life,r:Person):Source[]{
 const age=r.age??0,b=bondFor(s,r),id=identityFor(r),profile=r.autonomousLife?.contactId===r.id?r.autonomousLife:undefined;
 const isFamily=isParent(r)||r.isChild||isPartner(r)||/sibling|brother|sister|grandchild/i.test(r.role);
 const arr:Source[]=[];
 const add=(theme:RelationshipTheme,fact:string,sourceYear=s.currentYear,priority=2)=>arr.push({theme,fact:fact.slice(0,420),sourceYear,priority});
 if(!canTalk(s,r)||!ageCompatible(s,r)||personalBoundaryFor(s,r)||b.lastConversationYear===s.currentYear)return arr;
 const move=recent(s,r,'move');if(move&&adult(s,r))add('relocation-advice',move.text,move.year,5);
 if(adult(s,r)&&isFormer(r))add('breakup-boundaries',r.name+' is recorded as '+r.role+'.',s.currentYear,5);
 if(r.affinity>=40&&s.age>=12)add('saying-no',r.name+' is a known '+r.role.toLowerCase()+(id.values.includes('freedom')?' who values personal freedom.':'.'),s.currentYear,1);
 if(s.age>=12&&age>=12&&r.affinity>=45&&(id.goal==='creativity'||profile?.track==='creative')&&r.currentPlanetId===s.currentPlanetId)
  add('creative-project',r.name+' has a creative direction and lives on this world.',s.currentYear,3);
 if(r.currentPlanetId!==s.currentPlanetId&&r.affinity>=40)add('long-distance',r.name+' is currently on a different world.',s.currentYear,3);
 const career=recent(s,r,'career');
 if(s.age>=12&&age>=16&&career&&(/mentor|teacher|apprentice|student/i.test(r.role)||r.lifePathFocus||profile&&profile.careerStep>=2))
  add('mentor-graduation',career.text,career.year,4);
 if(adult(s,r)&&(isFamily||!!profile?.children)&&r.affinity>=45)
  add('caregiver-support',r.name+(profile&&profile.children>0?' has '+profile.children+' '+(profile.children===1?'child':'children')+' in their own family.':' is part of your family circle.'),s.currentYear,3);
 if(b.grievance>=12||b.trust<38)add('reconciliation','Your actual bond has '+b.trust+' trust and '+b.grievance+' grievance.',s.currentYear,5);
 if(adult(s,r)&&profile?.careerStep===-1&&r.affinity>=40){const retired=recent(s,r,'retirement');add('retirement-friendship',retired?.text??r.name+' is retired.',retired?.year??s.currentYear,4);}
 if(adult(s,r)&&!isFamily&&(isFormer(r)||r.affinity<45||b.grievance>=20)&&r.affinity>=25)
  add('amicable-ending','Your recorded connection is '+r.role+' with '+r.affinity+' affinity.',s.currentYear,3);
 return arr;
}
function makeRecord(s:Life,r:Person,v:Source):RelationshipChapter{
 const data:Omit<RelationshipChapter,'id'>={owner:s.id,route:interwovenRoute(s),year:s.currentYear,sourceYear:v.sourceYear,contactId:r.id,contactName:r.name,identityKey:identityFor(r).key,
  role:r.role,playerPlanet:s.currentPlanetId,contactPlanet:r.currentPlanetId!,mode:r.currentPlanetId===s.currentPlanetId?'in person':'correspondence',theme:v.theme,fact:v.fact,status:'offered'};
 return {...data,id:chapterId(data)};
}
const actualPerson=(s:Life,record:RelationshipChapter)=>s.relationships.filter(r=>r.id===record.contactId).length===1&&s.relationships.filter(r=>identityFor(r).key===record.identityKey).length===1?s.relationships.find(r=>r.id===record.contactId&&identityFor(r).key===record.identityKey):undefined;
const routeValid=(s:Life,record:RelationshipChapter,r:Person)=>record.playerPlanet===s.currentPlanetId&&record.contactPlanet===r.currentPlanetId&&record.role===r.role;
function candidate(s:Life,c:GameCatalog,records:RelationshipChapter[]):RelationshipChapter|undefined{
 if(s.age<8||!s.alive||s.prison||s.sandboxRules?.challenge!=null)return;
 const worlds=new Set(c.planets.map(p=>p.id));if(!worlds.has(s.currentPlanetId))return;
 const idCount=new Map<string,number>(),keyCount=new Map<string,number>();
 for(const r of s.relationships){idCount.set(r.id,(idCount.get(r.id)??0)+1);const k=identityFor(r).key;keyCount.set(k,(keyCount.get(k)??0)+1);}
 const old=records.filter(r=>r.status!=='ignored'&&r.status!=='expired'),safe=s.relationships.filter(r=>canTalk(s,r)&&worlds.has(r.currentPlanetId!)&&idCount.get(r.id)===1&&keyCount.get(identityFor(r).key)===1);
 const options=safe.flatMap(r=>sources(s,r).filter(v=>!old.some(a=>a.contactId===r.id&&a.theme===v.theme&&s.currentYear-a.year<8)&&!records.some(a=>a.contactId===r.id&&s.currentYear-a.year<3)).map(v=>({r,v})));
 options.sort((a,b)=>((b.v.priority+socialRoll(b.r.id,s.currentYear,b.v.theme)*4)-(a.v.priority+socialRoll(a.r.id,s.currentYear,a.v.theme)*4))||a.r.id.localeCompare(b.r.id)||a.v.theme.localeCompare(b.v.theme));
 const first=options[0];return first?makeRecord(s,first.r,first.v):undefined;
}
function withRecords(s:Life,records:RelationshipChapter[],year=s.currentYear):Life{
 const book=interwovenBook(s);return {...s,interwoven:{...book,lastYear:year,records:records.slice(0,INTERWOVEN_LIMIT)}};
}
export function setAutonomyPolicy(s:Life,policy:AutonomyPolicy):Life{
 if(!autonomyPolicies.includes(policy)||!s.alive||s.sandboxRules?.challenge!=null)return s;
 const book=interwovenBook(s);if(book.policy===policy)return s;
 // Existing facts and accepted promises remain. Only unresponded proposals are dismissed.
 const records=policy==='minimal'?book.records.map(r=>r.status==='offered'?{...r,status:'ignored' as const,closureYear:s.currentYear,outcome:'Dismissed when you reduced future optional notices.'}:r):book.records;
 return {...s,interwoven:{...book,policy,records}};
}
export function tickInterwoven(before:Life,s:Life,c:GameCatalog):Life{
 if(s.id!==before.id||s.currentYear<=before.currentYear||s.sandboxRules?.challenge!=null)return s;
 const book=interwovenBook(s);if(book.lastYear>=s.currentYear)return s;
 const entries:ReturnType<typeof makeChronicle>[]=[];
 let changed=false;
 const records=book.records.map(r=>{
  if(r.status==='offered'&&r.year<s.currentYear){changed=true;return {...r,status:'ignored' as const,closureYear:s.currentYear,outcome:'The invitation passed without a reply. Nothing was owed.'};}
  if(r.status!=='accepted')return r;
  const person=actualPerson(s,r);
  if(s.alive&&person&&person.alive!==false&&s.currentYear-r.year<2)return r;
  if(lifeDecisionBusy(s)||!person||person.alive===false||person.detained||historyFor(s,person).estranged||!canTalk(s,person)||!c.planets.some(p=>p.id===person.currentPlanetId)||!c.planets.some(p=>p.id===s.currentPlanetId)){
   if(s.alive&&person&&person.alive!==false&&s.currentYear-r.year<4)return r;
   changed=true;return {...r,status:'expired' as const,closureYear:s.currentYear,callback:'The connection is kept in the archive. No later conversation was assumed.'};
  }
  // Accepted choices return as an actual optional personal remembrance, not a promotion, forced trip or romance.
  const mode=person.currentPlanetId===s.currentPlanetId?'The actual contact remains local. ':'The actual contact now lives on another world. ';
  const callback=mode+'A remembered decision with '+person.name+' from '+formatGalacticYear(r.year)+'. '+(r.choice==='accept'?r.response==='space-requested'?'They asked for space rather than accepting reconciliation.':interwovenTemplates[r.theme].callback:'They remember that you listened without making a commitment.')+' This is a remembrance of the recorded choice, not a new visit, reply or obligation.';
  entries.push({...makeChronicle(s,'interwoven-'+r.contactId,'milestone',person.name+' · A shared chapter remembered',callback),id:'interwoven-return/'+r.id+'/'+s.currentYear});
  changed=true;return {...r,status:'completed' as const,closureYear:s.currentYear,callback};
 });
 const next=lifeDecisionBusy(s)||book.policy==='minimal'||book.policy==='gentle'&&socialRoll(s.replay?simulationIdentityKey(s):interwovenRoute(s),s.currentYear,'interwoven-gentle')>=.4?undefined:candidate(s,c,records);
 if(next){records.unshift(next);changed=true;}
 if(!changed&&!s.interwoven)return s;
 const updated=withRecords(s,records);
 return {...updated,chronicle:entries.length?prependChronicle(entries,s.chronicle):s.chronicle};
}
export function interwovenRecords(s:Life,person?:Person){
 const records=interwovenBook(s).records;
 return person?records.filter(r=>r.contactId===person.id&&r.identityKey===identityFor(person).key):records;
}
export function activeInterwoven(s:Life,c:GameCatalog){
 if(lifeDecisionBusy(s)||s.sandboxRules?.challenge!=null||s.age<8||interwovenBook(s).policy==='minimal')return;
 const record=interwovenRecords(s).find(r=>r.status==='offered'&&r.year===s.currentYear);if(!record)return;
 const person=actualPerson(s,record);
 if(!person||!canTalk(s,person)||!routeValid(s,record,person)||!c.planets.some(p=>p.id===record.contactPlanet)||!c.planets.some(p=>p.id===record.playerPlanet))return;
 // Recompute lawful source from the currently actual relationship. A stale role, move, bond or source never resolves.
 if(!sources(s,person).some(v=>makeRecord(s,person,v).id===record.id))return;
 const t=interwovenTemplates[record.theme];
 const where=record.mode==='in person'?'On the same world':'By correspondence from '+(c.planets.find(p=>p.id===record.contactPlanet)?.name??record.contactPlanet);
 const choice=(id:InterwovenChoice,label:string,ap:number,detail:string)=>({id,label,ap,detail,lock:ap&&!hasActionPoints(s,ap)?'Needs '+ap+' AP':undefined});
 return {record,person,title:person.name+' · '+t.title,text:where+'. '+record.fact+' '+t.reflection+' are at stake; they remain free to choose their own path.',
  choices:[choice('accept',t.accept,record.theme==='reconciliation'&&repairNeedsSpace(s,person)?0:t.ap,record.theme==='reconciliation'&&repairNeedsSpace(s,person)?'Free · They are not ready to reconcile; acknowledge their request for space.':(t.ap?t.ap+' AP':'Free')+' · '+t.result),choice('listen',t.listen,0,'Free · Listen without making a promise.'),choice('decline','Decline respectfully',0,'Free · No obligation or effect.')]};
}
export function resolveInterwoven(s:Life,c:GameCatalog,id:string,choice:InterwovenChoice):Life{
 const invite=activeInterwoven(s,c);if(!invite||invite.record.id!==id)return s;
 const option=invite.choices.find(x=>x.id===choice);if(!option||option.lock)return s;
 const {record,person}=invite,t=interwovenTemplates[record.theme];
 let n=s;
 if(option.ap){const paid=spendActionPoint(s,'people-interwoven:'+record.theme,option.ap);if(!paid.allowed)return s;n=paid.state;}
 const before=bondFor(s,person);
 const refused=choice==='accept'&&record.theme==='reconciliation'&&repairNeedsSpace(s,person);
 const boundary=choice==='accept'&&t.action==='boundary';
 const outcome=refused?person.name+' declined reconciliation for now and asked for personal space. You accepted their decision.':choice==='decline'?'You declined respectfully; no obligation was made.':choice==='listen'?'You listened to '+person.name+' without making a promise.':t.result;
 let changed=choice==='decline'?person:refused||boundary?rememberPersonalBoundary(s,person,refused?'contact':'player',outcome):recordPersonInteraction(s,{...person,affinity:clamp(person.affinity+(choice==='listen'?1:3),0,100)},choice==='listen'?'listen':t.action,outcome);
 if(choice!=='decline')changed={...changed,personalBond:{...bondFor(s,changed),lastConversationYear:s.currentYear}};
 const after=bondFor(s,changed),trustDelta=after.trust-before.trust,grievanceDelta=after.grievance-before.grievance;
 const result:RelationshipChapter={...record,status:choice==='decline'?'declined':'accepted',choice,answerYear:s.currentYear,closureYear:choice==='decline'?s.currentYear:undefined,...(refused?{response:'space-requested' as const}:boundary?{response:'space-respected' as const}:{}),outcome,trustDelta,grievanceDelta};
 const updated=withRecords({...n,relationships:n.relationships.map(r=>r.id===person.id?changed:r)},interwovenRecords(s).map(r=>r.id===record.id?result:r));
 return {...updated,chronicle:prependChronicle(makeChronicle(updated,'interwoven-response','life',invite.title,outcome+' Trust '+(trustDelta>=0?'+':'')+trustDelta+' · grievance '+(grievanceDelta>=0?'+':'')+grievanceDelta+'.'),updated.chronicle)};
}
export function interwovenStories(s:Life,c:GameCatalog):Story[]{
 const i=activeInterwoven(s,c);return i?[{id:i.record.id,title:i.title,text:i.text,priority:2,locationId:i.record.contactPlanet,
  choices:i.choices.map(o=>({id:o.id,label:o.label,detail:o.detail,lock:o.lock,run:(latest=s)=>resolveInterwoven(latest,c,i.record.id,o.id)}))}]:[];
}
