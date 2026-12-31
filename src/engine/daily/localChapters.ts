import {simulationIdentityKey} from '../replay/model';
import type { CharacterState as Life, GameCatalog, RelationshipRecord, PlanetData } from '../types';
import type { InstitutionKind } from '../settlements/model';
import type { Story } from '../lifeStories';
import { lifeDecisionBusy } from '../lifeAvailability';
import { getPlanetaryLivingAlmanac, hashSeed } from './almanac';
import { planetEconomy } from '../regions';
import { localIdentityPolicy } from '../planetIdentity';
import { settlementView, actSettlement, settlementBook, institutionNames } from '../settlements';
import { hasActionPoints, spendActionPoint } from '../actionPoints';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { actionCostLabel } from '../actionCostLabel';
import { historyFor, isParent, isPartner, remember } from '../sharedLife';
import { recordPersonInteraction } from '../people/personality';

export const localChapterThemes = [
  'reading-room-repair','hobby-circle','harvest-gathering','promenade-restoration','memorial-record',
  'market','observation','coffeehouse-club','youth-mentoring','family-cooking','neighbor-relief','collective-performance',
] as const;
export type LocalChapterTheme = typeof localChapterThemes[number];
export type LocalChapterChoiceId = 'accept'|'fund'|'decline';
export type LocalChapterChoice = {id:LocalChapterChoiceId;label:string;detail:string;cost:number;apCost:number;lock?:string};
export type LocalChapterInvitation = {
 id:string;owner:string;year:number;eraId:string;planetId:string;controller:string;theme:LocalChapterTheme;
 title:string;text:string;contactId?:string;contactName?:string;cost:number;apCost:number;choices:LocalChapterChoice[];
 projectKind?:InstitutionKind;projectStarted?:number;
};
export type LocalChapterRecord = Omit<LocalChapterInvitation,'choices'> & {
 status:'accepted'|'declined'|'completed'|'expired';outcome?:string;closureYear?:number;choice?:LocalChapterChoiceId;startingImprovement?:number;
};
export type LocalChapterBook = {owner:string;records:LocalChapterRecord[]};
export const LOCAL_CHAPTER_LIMIT=48;
const yearValid=(v:unknown):v is number=>Number.isSafeInteger(v)&&Math.abs(v as number)<1000000;
const str=(v:unknown,limit=200):v is string=>typeof v==='string'&&v.length>0&&v.length<=limit;
const boundedMoney=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=100000;
const statuses=['accepted','declined','completed','expired'] as const;
const projects=['clinic','school','market','housing'] as const;

export function readLocalChapterBook(raw:LocalChapterBook|undefined,owner:string,maxYear:number):LocalChapterBook|undefined {
 if(!raw||raw.owner!==owner||!Array.isArray(raw.records))return;
 const seen=new Set<number>();const records:LocalChapterRecord[]=[];
 for(const r of raw.records.slice(0,LOCAL_CHAPTER_LIMIT)){
  if(!r||r.owner!==owner||!yearValid(r.year)||r.year>maxYear||seen.has(r.year)||!localChapterThemes.includes(r.theme)||!statuses.includes(r.status)||
   !str(r.id,1000)||!str(r.planetId)||!str(r.eraId)||!str(r.controller)||!str(r.title,240)||!str(r.text,900)||
   !boundedMoney(r.cost)||!boundedMoney(r.apCost)||r.apCost>1||
   (r.contactId!==undefined&&!str(r.contactId,400))||(r.contactName!==undefined&&!str(r.contactName,200))||
   (r.projectKind!==undefined&&(!projects.includes(r.projectKind)||!yearValid(r.projectStarted)||r.projectStarted>r.year))||
   (r.status==='accepted'?r.closureYear!==undefined:(!yearValid(r.closureYear)||r.closureYear<r.year||r.closureYear>maxYear))||
   (r.outcome!==undefined&&!str(r.outcome,1000)))continue;
  if(r.id!==invitationId(owner,r.year,r.eraId,r.planetId,r.controller,r.theme,r.contactId,r.projectKind,r.projectStarted))continue;
  if(r.status==='accepted'&&r.choice!=='accept'&&r.choice!=='fund')continue;
  seen.add(r.year);
  records.push({id:r.id,owner,year:r.year,eraId:r.eraId,planetId:r.planetId,controller:r.controller,theme:r.theme,title:r.title,text:r.text,
   contactId:r.contactId,contactName:r.contactName,cost:r.cost,apCost:r.apCost,projectKind:r.projectKind,projectStarted:r.projectStarted,
   status:r.status,closureYear:r.closureYear,outcome:r.outcome,choice:r.choice==='accept'||r.choice==='fund'||r.choice==='decline'?r.choice:undefined,
   startingImprovement:Number.isInteger(r.startingImprovement)&&Number(r.startingImprovement)>=0&&Number(r.startingImprovement)<=3?r.startingImprovement:undefined});
 }
 return {owner,records:records.sort((a,b)=>b.year-a.year)};
}
export function getLocalChapterRecords(s:Life):LocalChapterRecord[] {
 return readLocalChapterBook(s.localChapters,s.id,s.currentYear)?.records??[];
}
function saveRecords(s:Life,records:LocalChapterRecord[]):Life{
 return {...s,localChapters:{owner:s.id,records:records.slice(0,LOCAL_CHAPTER_LIMIT)}};
}
const localContacts=(s:Life,p:PlanetData)=>s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.currentPlanetId===p.id&&!historyFor(s,r).estranged&&str(r.id,400)&&str(r.name,200));
const isFamily=(r:RelationshipRecord)=>isParent(r)||isPartner(r)||r.isChild||['Sibling','Brother','Sister','Family'].includes(r.role);
function invitationId(owner:string,year:number,eraId:string,planetId:string,controller:string,theme:LocalChapterTheme,contactId?:string,projectKind?:InstitutionKind,projectStarted?:number){
 return 'local-chapter/'+[owner,year,eraId,planetId,controller,theme,contactId??'',projectKind??'',projectStarted??''].map(v=>encodeURIComponent(String(v))).join('/');
}
const titleMap:Record<LocalChapterTheme,string>={
 'reading-room-repair':'A reading-room repair','hobby-circle':'A local hobby circle','harvest-gathering':'A seasonal gathering',
 'promenade-restoration':'Restore a shared space','memorial-record':'Record a local memory','market':'A morning at the market','observation':'A quiet observation',
 'coffeehouse-club':'A coffeehouse conversation','youth-mentoring':'Share a skill','family-cooking':'Cook together','neighbor-relief':'A neighbor relief effort',
 'collective-performance':'A community performance',
};
type Option = {theme:LocalChapterTheme;text:string;contact?:RelationshipRecord;cost:number;apCost:number;projectKind?:InstitutionKind;projectStarted?:number;choices?:LocalChapterChoice[]};
function defaultChoice(s:Life,o:Option):LocalChapterChoice {
 return {id:'accept',label:'Take part',detail:actionCostLabel(s,o.apCost,o.cost)+' · A personal memory, no cash reward.',cost:o.cost,apCost:o.apCost,
  lock:o.cost>0&&s.credits<o.cost?'Not enough household credits.':o.apCost>0&&!hasActionPoints(s)?'Need one available action point.':undefined};
}

/** One optional invitation in an unresolved year, produced solely from actual current facts. */
export function getLocalChapterInvitation(s:Life,c:GameCatalog):LocalChapterInvitation|null {
 if(lifeDecisionBusy(s)||s.sandboxRules?.challenge!=null||s.age<6||getLocalChapterRecords(s).some(r=>r.year===s.currentYear))return null;
 const p=c.planets.find(v=>v.id===s.currentPlanetId);
 if(!p||!c.eras.some(era=>era.id===s.eraId))return null;
 const q=planetEconomy(s,c,p.id),policy=localIdentityPolicy(s,p,q.controller);
 if(policy.siege||policy.permitLock)return null;
 if(policy.restricted&&q.severity>=10&&['urban','trade','scholarly','forest','ocean','industrial'].includes(policy.profile.kind))return null;
 const profile=policy.profile,almanac=getPlanetaryLivingAlmanac(s,c);
 const contacts=localContacts(s,p).sort((a,b)=>a.id.localeCompare(b.id));
 const seed=hashSeed([simulationIdentityKey(s),s.currentYear,p.id,s.eraId,'local-chapter'].join('/'));
 const pick=(items:RelationshipRecord[])=>items.length?items[seed%items.length]:undefined;
 const adult=s.age>=18,guardian=pick(contacts.filter(r=>(r.age??0)>=18&&isParent(r)));
 // No fictional supervisor: minors must have an actual available parent/guardian or recorded adult mentor.
 const supervisor=guardian??pick(contacts.filter(r=>(r.age??0)>=18&&/teacher|mentor|guardian/i.test(r.role)));
 if(!adult&&!supervisor)return null;
 const adultContact=pick(contacts.filter(r=>(r.age??0)>=18&&!r.isChild));
 const companion=adult?adultContact:supervisor;
 const family=adult?pick(contacts.filter(isFamily)):supervisor;
 const options:Option[]=[];
 const add=(theme:LocalChapterTheme,text:string,contact=companion,cost=0,apCost=1)=>options.push({theme,text,contact,cost,apCost});
 const together=companion?' with '+companion.name:'';
 const field=profile.isolated;
 // At real remote stations, never imply an imaginary market, municipality or public programme.
 if(field){
  add('observation','Keep a field observation at your actual station on '+p.name+together+'. '+profile.custom);
  if(adult&&adultContact)add('memorial-record','Compare your own field memories with '+adultContact.name+' at the station. No claim of a public archive.',adultContact);
 }else{
  const v=settlementView(s,c,p.id);
  const project=v?.record.project;
  if(adult&&project){
   const participant=v?.institutions.find(i=>i.kind===project.kind)?.contact;
   const actual=participant&&contacts.find(r=>r.id===participant.id);
   const theme:LocalChapterTheme=project.kind==='school'?'reading-room-repair':project.kind==='housing'?'promenade-restoration':project.kind==='clinic'?'neighbor-relief':'market';
   const volunteer=v?.choices.find(o=>o.ticket.action==='volunteer'&&o.ticket.kind===project.kind);
   const fund=v?.choices.find(o=>o.ticket.action==='fund'&&o.ticket.kind===project.kind);
   if(actual&&volunteer&&fund&&(!volunteer.lock||!fund.lock)){
    const choices:LocalChapterChoice[]=[
     {id:'accept',label:'Volunteer a work shift',detail:volunteer.detail,cost:volunteer.credits,apCost:volunteer.ap,lock:volunteer.lock||undefined},
     {id:'fund',label:'Contribute supplies instead',detail:fund.detail,cost:fund.credits,apCost:fund.ap,lock:fund.lock||undefined},
    ];
    options.push({theme,text:actual.name+' is attached to the local '+institutionNames[project.kind].project.toLowerCase()+' project on '+p.name+'. Actual progress '+project.progress+'/100. Offer time or a limited contribution; the project must still complete in later years.',contact:actual,cost:volunteer.credits,apCost:volunteer.ap,projectKind:project.kind,projectStarted:project.started,choices});
   }
  }
  const festival=almanac.activeFestival;
  if(festival&&(p.id!=='pasaana'||festival.id==='pasaana_festival_ancestors')){
   if(['farming','forest','desert'].includes(profile.kind))
    add('harvest-gathering','The scheduled '+festival.name+' is taking place on '+p.name+together+'. Join a family-friendly gathering while it is actually on the calendar.');
   else add('collective-performance','Take part in a small performance at the scheduled '+festival.name+' on '+p.name+together+'.');
  }
  if(companion)add('hobby-circle','Share a modest pastime with '+companion.name+' on '+p.name+'. '+profile.custom);
  if(adult&&adultContact&&['urban','trade','scholarly','industrial'].includes(profile.kind)&&p.available_services.includes('cantina'))
   add('coffeehouse-club','Take an ordinary conversation break with '+adultContact.name+' in the local hospitality district. No drink purchase required.',adultContact);
  if(['urban','trade','farming','industrial','frontier','desert'].includes(profile.kind)&&(!adult||adultContact||profile.kind!=='frontier'))
   add('market','Observe local goods and prices at '+p.name+'\'s market'+together+'. '+profile.industry+'.');
  if(adultContact&&adult&&['scholarly','forest','urban','industrial'].includes(profile.kind))
   add('memorial-record','Record something you and '+adultContact.name+' actually remember about your time on '+p.name+'. No new historical event is invented.',adultContact);
  if(adult&&family)add('family-cooking','Prepare an ordinary household meal with '+family.name+' at your current location.',family,0,0);
  if(!adult&&supervisor)add('youth-mentoring','Take part in supervised learning with '+supervisor.name+'. '+profile.lesson+'.',supervisor,0,1);
  if(adult){
   const youth=pick(contacts.filter(r=>(r.age??99)>=6&&(r.age??99)<18&&(r.isChild||['Sibling','Student','Apprentice'].includes(r.role))));
   if(youth)add('youth-mentoring','Share a simple everyday skill with '+youth.name+' in a familiar local setting.',youth);
  }
  if(adultContact&&adult&&['urban','scholarly','trade'].includes(profile.kind))
   add('collective-performance','Rehearse a small informal piece with '+adultContact.name+' on '+p.name+'. This is an ordinary meeting, not a scheduled festival.',adultContact);
  add('observation','Notice an ordinary detail of '+p.name+' — '+almanac.streetSight+'. '+profile.custom);
 }
 const prior=getLocalChapterRecords(s);
 const selectable=options.filter(o=>!prior.some(r=>r.theme===o.theme&&r.planetId===p.id&&s.currentYear-r.year<3&&r.status!=='expired'));
 if(!selectable.length)return null;
 // Ensure real scheduled festivities and ongoing projects surface rather than being swamped by generic pastimes.
 const specialized=selectable.filter(o=>o.projectKind||o.text.startsWith('The scheduled ')||o.text.startsWith('Take part in a small performance at the scheduled '));
 const option=(specialized.length?specialized:selectable)[seed%(specialized.length||selectable.length)];
 const id=invitationId(s.id,s.currentYear,s.eraId,p.id,q.controller,option.theme,option.contact?.id,option.projectKind,option.projectStarted);
 const choices=[...(option.choices??[defaultChoice(s,option)]),{id:'decline' as const,label:'Not this year',detail:'Free · No penalty or commitment.',cost:0,apCost:0}];
 return {id,owner:s.id,year:s.currentYear,eraId:s.eraId,planetId:p.id,controller:q.controller,theme:option.theme,title:titleMap[option.theme]+' · '+p.name,text:option.text,
  contactId:option.contact?.id,contactName:option.contact?.name,cost:option.cost,apCost:option.apCost,choices,projectKind:option.projectKind,projectStarted:option.projectStarted};
}
function recordOf(i:LocalChapterInvitation):Omit<LocalChapterRecord,'status'>{const {choices:_,...record}=i;return record;}
function log(s:Life,title:string,text:string):Life{
 return {...s,chronicle:prependChronicle(makeChronicle(s,'local-chapter','life',title,text),s.chronicle)};
}
export function resolveLocalChapterInvitation(s:Life,c:GameCatalog,id:string,choice:LocalChapterChoiceId):{state:Life;success:boolean;message:string}{
 const i=getLocalChapterInvitation(s,c);
 if(!i||i.id!==id)return {state:s,success:false,message:'This local invitation is no longer available here or this year.'};
 const option=i.choices.find(o=>o.id===choice);
 if(!option||option.lock)return {state:s,success:false,message:option?.lock??'Unavailable local choice.'};
 const records=getLocalChapterRecords(s);
 if(choice==='decline'){
  const outcome='You chose to leave the invitation unanswered by participation. No resources or relationship standing changed.';
  return {state:log(saveRecords(s,[{...recordOf(i),status:'declined',choice,closureYear:s.currentYear,outcome,cost:0,apCost:0},...records]),'Local chapter declined · '+i.title,outcome),success:true,message:outcome};
 }
 let next=s;
 let startingImprovement:number|undefined;
 if(i.projectKind){
  const v=settlementView(s,c,i.planetId);
  if(v?.record.project?.kind!==i.projectKind||v.record.project.started!==i.projectStarted)return {state:s,success:false,message:'The shared project changed.'};
  startingImprovement=v.record.improvements[i.projectKind];
  const action=choice==='fund'?'fund':'volunteer';
  const selected=v.choices.find(o=>o.ticket.action===action&&o.ticket.kind===i.projectKind);
  if(!selected||selected.lock||selected.credits!==option.cost||selected.ap!==option.apCost)return {state:s,success:false,message:'Project contributions changed; review the new offer.'};
  next=actSettlement(s,c,selected.ticket);
  if(next===s)return {state:s,success:false,message:'Project contribution did not settle.'};
 }else{
  if(option.cost>0&&s.credits<option.cost)return {state:s,success:false,message:'Not enough household credits.'};
  if(option.apCost){const spent=spendActionPoint(s,'local-chapter:'+i.theme,option.apCost);if(!spent.allowed)return {state:s,success:false,message:spent.message};next=spent.state;}
  next={...next,credits:next.credits-option.cost};
  const applied=applyScaledStatMods(next,{morale:2});next={...next,stats:applied.stats,forceLevel:applied.forceLevel,statProgress:applied.statProgress,annualStatGains:applied.annualStatGains};
  if(i.contactId)next={...next,relationships:next.relationships.map(r=>r.id===i.contactId?recordPersonInteraction(next,remember(next,{...r,affinity:Math.min(100,r.affinity+2)},'Shared a local chapter on '+i.planetId+'.'),'shared','Shared an ordinary local experience.'):r)};
 }
 const outcome=i.projectKind?'Your contribution settled. The actual project will be followed until opening, cancellation or expiry.':'You took part in the local activity'+(i.contactName?' with '+i.contactName:'')+'.';
 const recorded:LocalChapterRecord={...recordOf(i),status:'accepted',choice,cost:option.cost,apCost:option.apCost,startingImprovement,outcome};
 return {state:log(saveRecords(next,[recorded,...records]),'Local chapter joined · '+i.title,outcome+' '+actionCostLabel(s,option.apCost,option.cost)+'.'),success:true,message:outcome};
}
export function tickLocalChapters(before:Life,s:Life,c:GameCatalog):Life {
 if(before.id!==s.id||s.currentYear<=before.currentYear||s.sandboxRules?.challenge!=null)return s;
 let records=getLocalChapterRecords(s),changed=false;
 if(!records.some(r=>r.year===before.currentYear)){
  const missed=getLocalChapterInvitation(before,c);
  if(missed){records=[{...recordOf(missed),status:'expired',closureYear:s.currentYear,cost:0,apCost:0,outcome:'The invitation elapsed without a commitment.'},...records];changed=true;}
 }
 let next=s;
 records=records.map(r=>{
  if(r.status!=='accepted'||r.year>=s.currentYear)return r;
  const p=c.planets.find(p=>p.id===r.planetId);
  const current=settlementBook(s,c).worlds[r.planetId],prior=settlementBook(before,c).worlds[r.planetId];
  const person=s.relationships.find(x=>x.id===r.contactId&&x.alive!==false&&!x.detained&&x.currentPlanetId===r.planetId&&!historyFor(s,x).estranged);
  const here=s.currentPlanetId===r.planetId;
  let outcome:string|undefined,status:'completed'|'expired'='completed';
  if(!s.alive){
   status='expired';outcome='This personal chapter ended with the life. Earlier participation remains archived; no new contact or visit is claimed.';
  }else if(r.projectKind){
   const matchedPrior=prior?.project?.kind===r.projectKind&&prior.project.started===r.projectStarted;
   const completion=matchedPrior&&current&&current.improvements[r.projectKind]>(r.startingImprovement??0)&&settlementBook(s,c).reports.some(x=>x.planet===r.planetId&&x.kind==='completed'&&x.year===s.currentYear);
   if(completion){
    outcome=(person?person.name+' sent an update from ':'A local bulletin reported the opening on ')+(p?.name??r.planetId)+': '+institutionNames[r.projectKind].project+' actually opened after community work.'+(here&&!s.prison?' The local record confirms the opening; attendance is not assumed.':' You received news remotely; no visit was recorded.');
   }else if(!current?.project||current.project.kind!==r.projectKind||current.project.started!==r.projectStarted||s.currentYear-r.year>=8||!s.alive){
    status='expired';outcome='Your earlier contribution remains recorded, but this project could not be confirmed as completed before its follow-up ended. No fictional opening or visit was recorded.';
   }else return r;
  }else{
   outcome=here?'Your earlier local experience on '+(p?.name??r.planetId)+' became part of your personal history.':'The local chapter ended after you left '+(p?.name??r.planetId)+'. The memory remains; no return visit is implied.';
  }
  changed=true;
  next=log(next,'Local chapter '+(status==='completed'?'closed':'ended')+' · '+r.title,outcome);
  return {...r,status,closureYear:s.currentYear,outcome};
 });
 return changed?saveRecords(next,records):s;
}
export function localChapterStories(s:Life,c:GameCatalog):Story[]{
 const i=getLocalChapterInvitation(s,c);if(!i)return[];
 return [{id:i.id,title:i.title,text:i.text,priority:4,locationId:i.planetId,choices:i.choices.map(o=>({id:o.id,label:o.label,detail:actionCostLabel(s,o.apCost,o.cost)+' · '+o.detail,lock:o.lock,run:()=>resolveLocalChapterInvitation(s,c,i.id,o.id).state}))}];
}
