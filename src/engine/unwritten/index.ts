import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from '../types';
import type { Story } from '../lifeStories';
import { lifeDecisionBusy } from '../lifeAvailability';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { recordPersonInteraction } from '../people/personality';
import { clampInteger as clamp } from '../limits';
import { getJobById } from '../catalogIndex';
import {verifiedAutonomousPosting} from '../people/autonomousPosting';
import {documentedContactAffiliation} from '../contactLives';
import { getJobArchetype } from '../careerCategories';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { isParent,isPartner } from '../sharedLife';
import { tickInstitutionStewards, institutionPosts } from './institutions';
import { unwrittenBook, type LivingEcho, type EchoChoice, type UnwrittenBook } from './model';
export { unwrittenBook, readUnwrittenBook } from './model';
export { institutionPosts, activeSteward, stewardProjectBonus } from './institutions';

const live=(p:Person|undefined)=>!!p&&p.alive!==false&&!p.detained;
const log=(s:Life,title:string,body:string)=>({...s,chronicle:prependChronicle(makeChronicle(s,'unwritten','life',title,body),s.chronicle)});
function capture(s:Life,b:UnwrittenBook):Pick<UnwrittenBook,"echoes"|"recordedIds">{
 const rows=[...b.echoes],ids=new Set([...(b.recordedIds??[]),...rows.map(e=>e.id)]),people=new Set(rows.filter(e=>!e.closed).map(e=>e.personId));
 // Prefer durable school/conflict anchors over routine support. A person can
 // have one unresolved story at a time, regardless of how often you interact.
 for(const p of s.relationships){
  if(people.has(p.id)||p.id===s.id||p.personalBond?.owner!==s.id)continue;
  const a=[...(p.personalBond.anchors??[])].filter(a=>!a.sourceId&&a.id===p.id+'/'+a.kind+'/'+a.year&&!ids.has(s.id+'/'+a.id)) // source-linked guardian care already has its own factual short callback

    .sort((x,y)=>Number(y.kind==='school'||y.kind==='conflict')-Number(x.kind==='school'||x.kind==='conflict')||x.year-y.year)[0];
  if(!a)continue;
  // Completed chapters remain forever in the ledger within its bounded size.
  // Do not immediately reopen the same relationship with another small action.
  if(rows.some(e=>e.personId===p.id&&e.lastYear!=null&&s.currentYear-e.lastYear<5))continue;
  const echo:LivingEcho={id:s.id+'/'+a.id,owner:s.id,personId:p.id,personName:p.name,kind:a.kind,source:a.text,originYear:a.year,originAge:a.age,
    dueYear:a.year+(a.kind==='school'?12:a.kind==='conflict'?6:8),chapter:0};
  rows.push(echo);ids.add(echo.id);people.add(p.id);
 }
 // Existing authored threads run their own early callbacks; only pick up a
 // completed archive years later, avoiding duplicate versions of one scene.
 for(const t of s.storySaga?.threads??[]){
  const p=s.relationships.find(r=>r.id===t.contact?.id);
  const last=t.chapters.at(-1),id=s.id+'/saga/'+t.id;
  if(!t.closed||!last||!p||ids.has(id)||people.has(p.id))continue;
  if(rows.some(x=>x.personId===p.id&&x.lastYear!=null&&s.currentYear-x.lastYear<5))continue;
  rows.push({id,owner:s.id,personId:p.id,personName:p.name,kind:'saga',source:(t.fact+' '+last.text).slice(0,650),originYear:t.originYear,originAge:t.originAge,dueYear:last.year+10,chapter:0});
  ids.add(id);people.add(p.id);
 }
 rows.sort((a,d)=>Number(!!a.closed)-Number(!!d.closed)||(a.closed&&d.closed?(d.lastYear??d.originYear)-(a.lastYear??a.originYear):a.dueYear-d.dueYear)||a.id.localeCompare(d.id));
 return {echoes:rows.slice(0,32),recordedIds:[...ids].slice(-512)};
}
export function tickUnwrittenPaths(before:Life,s:Life,c:GameCatalog):Life{
 if(!s.alive||s.id!==before.id||s.currentYear<=before.currentYear||s.sandboxRules?.challenge!=null)return s;
 let b=unwrittenBook(s);if(b.lastYear>=s.currentYear)return s;
 b={...b,lastYear:s.currentYear,...capture(s,b)};
 const result=tickInstitutionStewards(s,c,b);
 return {...result.state,unwrittenPaths:result.book};
}
function context(s:Life,c:GameCatalog,e:LivingEcho){
 const p=s.relationships.find(x=>x.id===e.personId);
 const faction=p?documentedContactAffiliation(s,c,p):undefined;
 const opposing=!!faction&&faction!==s.factionId&&c.factions.find(f=>f.id===s.factionId)?.rivals.includes(faction)===true;
 const job=getJobById(c,s.currentJobId);
 const posting=p?verifiedAutonomousPosting(s,c,p):undefined;
 const byTrack:Record<string,string[]>={trade:['artisan_merchant'],technical:['civilian_tech'],civic:['politics_intel'],care:['medical_science'],creative:['artisan_merchant']};
 const counterpart=!!p&&live(p)&&(p.age??0)>=18&&!!job&&isJobAgeEligible(s.age,job)&&
  (p.autonomousLife?.posting?!!posting&&getJobArchetype(job)===getJobArchetype(posting):!!p.autonomousLife&&p.autonomousLife.contactId===p.id&&p.autonomousLife.careerStep>=2&&!!byTrack[p.autonomousLife.track]?.includes(getJobArchetype(job)));
 const steward=live(p)?institutionPosts(s).find(x=>x.person.id===p!.id):undefined;
 const place=c.planets.find(x=>x.id===p?.currentPlanetId)?.name;
 return {p,faction,opposing,counterpart,steward,place,job};
}
function allowed(s:Life,e:LivingEcho){
 return s.age>=18&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null&&!e.closed&&(e.chapter===0||e.chapter===1)&&e.owner===s.id&&s.currentYear>=e.dueYear&&unwrittenBook(s).lastResponseYear!==s.currentYear;
}
function prose(s:Life,c:GameCatalog,e:LivingEcho){
 const {p,opposing,steward,place,faction}=context(s,c,e);
 const near=!!p&&p.currentPlanetId===s.currentPlanetId;
 const past=e.inheritedFrom?'The family record describes a decision made by '+e.inheritedFrom+'.':'You made a decision '+Math.max(0,s.currentYear-e.originYear)+' years ago, and its record survived.';
 const current=!p?e.personName+' is no longer in your circle. The written record is all that remains.':p.alive===false?p.name+' has passed away. Their memory survives without pretending they returned.':p.detained?p.name+' is currently detained; you can preserve the record without contacting them.':
  p.name+' '+(near?'has a message for you here':'sent a HoloNet message'+(place?' from '+place:''))+'. '+(p.occupation?'Their life led to work as '+p.occupation+'. ':'')+
  (opposing?'Their current allegiance is '+(c.factions.find(f=>f.id===faction)?.name??'a rival faction')+', opposed to yours. Neither side has to surrender its convictions. ':'')+
  (steward?'They now help run a local institution, shaped by their own career. ':'');
 return past+' '+e.source+' '+current+(e.lastChoice?' Your previous response remains on record: '+e.result:'');
}
const signed=(x:number)=>x>=0?'+'+x:String(x);
export function echoQuote(s:Life,c:GameCatalog,e:LivingEcho,choice:EchoChoice){
 const {p,opposing,counterpart,steward}=context(s,c,e);
 const reachable=live(p);
 const available=reachable&&!(p?.sharedLife?.owner===s.id&&p.sharedLife.estranged);
 const change=choice==='renew'&&available?(opposing?5:8):choice==='boundary'&&available?2:0;
 const gain=choice==='renew'&&available&&counterpart&&!opposing?Math.max(0,Math.min(5,100-(s.promotionMerit??0))):0;
 const project=choice==='renew'&&available&&!opposing&&steward&&steward.post.planet===s.currentPlanetId?s.settlements?.worlds[steward.post.planet]?.project:undefined;
 const progress=project&&project.kind===steward?.post.kind?Math.max(0,Math.min(6,99-project.progress)):0;
 const label=choice==='renew'?(available?(opposing?'Reconnect without changing allegiance':'Renew the connection'):'Honor the record without making contact'):choice==='boundary'?(available?'Keep your own boundaries':'Preserve your perspective'):'Leave the record private';
 const detail='Free · '+(available&&choice!=='archive'?signed(change)+' bond':'No contact')+(gain?' · '+gain+' matching career merit':'')+(progress>0?' · '+progress+' community project progress':'');
 return {label,detail,available,change,gain,progress,steward,p};
}
export function answerLivingEcho(s:Life,c:GameCatalog,id:string,year:number,chapter:number,choice:EchoChoice):Life{
 if(year!==s.currentYear||!(['renew','boundary','archive'] as const).includes(choice))return s;
 const b=unwrittenBook(s),e=b.echoes.find(x=>x.id===id);
 if(!e||e.chapter!==chapter||!allowed(s,e))return s;
 const q=echoQuote(s,c,e,choice);let n=s;
 let result=choice==='archive'?'The record remained private.':choice==='boundary'?'You kept your own perspective without rewriting the earlier choice.':'You honored the shared past without pretending an unavailable person had returned.';
 if(q.available&&q.p&&choice!=='archive'){
  const changed=recordPersonInteraction(s,{...q.p,affinity:clamp(q.p.affinity+q.change,0,100)},choice==='renew'?'listen':'boundary',
    choice==='renew'?'You acknowledged the history shared with '+q.p.name+'.':'You respected the different paths taken by you and '+q.p.name+'.');
  n={...n,relationships:n.relationships.map(r=>r.id===changed.id?changed:r),promotionMerit:(n.promotionMerit??0)+q.gain};
  result=choice==='renew'?'You renewed a real connection with '+q.p.name+'.':'You kept an honest boundary with '+q.p.name+'.';
  if(q.gain)result+=' Their matching career experience helped you reflect on your own work. '+q.gain+' merit.';
  if(q.progress>0&&q.steward&&n.settlements){const key=q.steward.post.planet,r=n.settlements.worlds[key];if(r?.project){n={...n,settlements:{...n.settlements,worlds:{...n.settlements.worlds,[key]:{...r,project:{...r.project,progress:r.project.progress+q.progress}}}}};result+=' They rallied their own colleagues to contribute '+q.progress+' project progress; no personal funds were used.';}}
 }
 const closed=e.chapter===1||choice==='archive';
 const changed:LivingEcho={...e,chapter:closed?2:1,closed,dueYear:closed?year:year+12,lastYear:year,lastChoice:choice,result:result.slice(0,600)};
 n={...n,unwrittenPaths:{...b,lastResponseYear:year,echoes:b.echoes.map(x=>x.id===id?changed:x)}};
 return log(n,(e.inheritedFrom?'Inherited consequence':'Unwritten path')+' · '+e.personName,result);
}
export function unwrittenStories(s:Life,c:GameCatalog):Story[]{
 const e=unwrittenBook(s).echoes.filter(x=>allowed(s,x)).sort((a,b)=>Number(!!b.inheritedFrom)-Number(!!a.inheritedFrom)||a.dueYear-b.dueYear||a.id.localeCompare(b.id))[0];
 if(!e)return [];
 const {p,opposing}=context(s,c,e);
 return [{id:'unwritten-'+e.id+'-'+e.chapter,title:(e.inheritedFrom?'The family record':'Years later')+' · '+(p?.name??e.personName)+(opposing?' · Divided loyalties':''),text:prose(s,c,e),priority:2,category:e.inheritedFrom?'home':e.kind==='school'?'education':'relationships',locationId:p?.currentPlanetId,choices:(['renew','boundary','archive'] as EchoChoice[]).map(id=>{const q=echoQuote(s,c,e,id);return {id,label:q.label,detail:q.detail,run:()=>answerLivingEcho(s,c,e.id,s.currentYear,e.chapter,id)};})}];
}
/** Carry up to two significant, real records into the next generation.
 * No parent marriage, ongoing offer, authority or job is inherited. */
export function inheritUnwritten(parent:Life,heir:Life,childId:string):Life{
 if(heir.sandboxRules?.challenge!=null)return heir;
 const prior=unwrittenBook(parent);const old={...prior,...capture(parent,prior)};
 let next=heir;const echoes:LivingEcho[]=[];
 const options=[...old.echoes].filter(e=>e.personId!==childId)
  .sort((a,b)=>Number(!!a.closed)-Number(!!b.closed)||Number(b.kind==='school'||b.kind==='conflict')-Number(a.kind==='school'||a.kind==='conflict')||a.originYear-b.originYear);
 const taken=new Set<string>();
 for(const e of options){
  if(echoes.length>=2)break;if(taken.has(e.personId))continue;taken.add(e.personId);
  const actual=parent.relationships.find(r=>r.id===e.personId);
  let contact=next.relationships.find(r=>[e.personId,'coparent_'+e.personId,'sibling_'+e.personId].includes(r.id));
  if(actual&&!contact&&!isPartner(actual)){
   contact={id:actual.id,name:actual.name,role:actual.isChild?'Sibling':isParent(actual)?'Grandparent':'Family acquaintance',species:actual.species,speciesId:actual.speciesId,gender:actual.gender,age:actual.age,affinity:clamp(actual.affinity*.6,20,65),alive:actual.alive,deceasedYear:actual.deceasedYear,causeOfDeath:actual.causeOfDeath,detained:actual.detained,currentPlanetId:actual.currentPlanetId,currentHomeworld:actual.currentHomeworld,occupation:actual.occupation,personality:actual.personality,forceSensitive:actual.forceSensitive,serviceIdentity:actual.serviceIdentity,
    autonomousLife:actual.autonomousLife?{...actual.autonomousLife,invitation:undefined}:undefined};
   next={...next,relationships:[...next.relationships,contact]};
  }
  echoes.push({...e,id:heir.id+'/inherit/'+e.id.slice(-300),personId:contact?.id??e.personId,owner:heir.id,inheritedFrom:e.inheritedFrom??parent.name,
    dueYear:heir.currentYear+Math.max(1,18-heir.age),chapter:0,closed:false,lastChoice:undefined,lastYear:undefined,result:undefined});
 }
 const b:UnwrittenBook={owner:heir.id,lastYear:heir.currentYear,echoes,stewards:old.stewards.filter(st=>next.relationships.some(r=>r.id===st.personId&&r.alive!==false)),reports:old.reports};
 return {...next,unwrittenPaths:b};
}
