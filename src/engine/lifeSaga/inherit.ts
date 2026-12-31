import type { CharacterState as Life, RelationshipRecord, JobData } from '../types';
import type { Story } from '../lifeStories';
import { clamp } from '../enginePrimitives';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { professionFor } from '../lifePath';
import { careerJourneys, type Profession } from './catalog';
import type { InheritedStory, ThreadChoice, ContactSnapshot, CareerJourney } from './model';
import { readMilestoneArchive, archivedMomentKey } from '../chronicle/milestoneArchive';
import { careerArcBook } from '../careerArcs/state';
import { careerArcDefinitionsById } from '../careerArcs/definitions';
import { enabled, book, blank, note, contact, bond, stats, snapshot } from './state';

/** Source-bound recollections: no money, rank, entitlement or new contact is minted. */
export function legacyMemoryCandidates(parent:Life): {key:string;record:InheritedStory}[] {
  const base={parent:parent.name,generation:parent.generation??1,source:'memory' as const,inheritedYear:parent.currentYear};
  const milestones=readMilestoneArchive(parent.milestoneArchive,parent.id,parent.currentYear,parent.age)?.entries??[];
  const entries:{key:string;record:InheritedStory&{originYear:number;originAge:number}}[]=milestones.map(e=>{
    const key='memory/'+encodeURIComponent(archivedMomentKey(e));
    return {key,record:{...base,id:parent.id+'/'+key,title:e.title,fact:e.body,outcome:'Recorded in the original life archive.',originYear:e.year,originAge:e.age}};
  });
  for(const arc of careerArcBook(parent).arcs.filter(a=>!!a.closedReason)){
    const r=arc.receipts.at(-1); if(!r)continue;
    const key='memory/arc/'+encodeURIComponent(arc.id);
    if(entries.some(e=>e.key===key))continue;
    const person=parent.relationships.find(x=>x.id===(r.personId??arc.origin.personId));
    entries.push({key,record:{...base,id:parent.id+'/'+key,title:careerArcDefinitionsById.get(arc.defId)?.title??arc.origin.jobTitle,fact:r.summary,outcome:'Recorded career outcome: '+r.outcome,originYear:r.year,originAge:r.age,contact:person?snapshot(person):undefined}});
  }
  return entries.sort((a,b)=>b.record.originYear-a.record.originYear||a.key.localeCompare(b.key));
}
export function chooseSagaBequest(s:Life,id:string):Life {
  if(!enabled(s)||s.age<18)return s;
  const b=book(s);
  if(!legacyMemoryCandidates(s).some(e=>e.key===id)&&!b.threads.some(t=>t.id===id&&t.chapters.length)&&!Object.entries(b.careers).some(([p,j])=>id==='career/'+p&&j?.chapters.length))return s;
  const bequests=b.bequests??[];
  return {...s,storySaga:{...b,bequests:bequests.includes(id)?bequests.filter(v=>v!==id):[...bequests.slice(-2),id]}};
}
function snapshotLatest(parent:Life,r:ContactSnapshot|undefined) {
  const actual=parent.relationships.find(p=>p.id===r?.id);
  return actual?snapshot(actual):r;
}
export function previewStoryBequests(parent:Life,year=parent.currentYear):InheritedStory[] {
  if(parent.sandboxRules?.challenge!=null)return [];
  const b=book(parent);
  const candidates:({key:string;record:InheritedStory;value:number})[]=[];
  for(const t of b.threads){
    if(!t.chapters.length)continue;
    candidates.push({key:t.id,value:(t.closed?3:5)+t.chapters.length,record:{id:parent.id+'/'+t.id,parent:parent.name,generation:parent.generation??1,source:t.source,title:t.title,fact:t.fact,outcome:t.chapters.at(-1)!.text,contact:snapshotLatest(parent,t.contact),inheritedYear:year}});
  }
  for(const [profession,j] of Object.entries(b.careers) as [Profession,CareerJourney][]){
    if(!j.chapters.length)continue;
    const r=parent.relationships.find(x=>x.id===j.mentorId),d=careerJourneys[profession];
    candidates.push({key:'career/'+profession,value:j.chapters.length+(j.credential?2:0),record:{
      id:parent.id+'/career/'+profession,parent:parent.name,generation:parent.generation??1,source:'career',profession,title:d.credential+' · '+j.jobTitle,fact:parent.name+' worked in '+j.jobTitle+'.',
      outcome:j.chapters.at(-1)!.text+(j.scar?' Earlier failure: '+j.scar:''),contact:r?snapshot(r):undefined,inheritedYear:year}});
  }
  for(const entry of legacyMemoryCandidates(parent).filter(e=>b.bequests?.includes(e.key))) candidates.push({...entry,value:10});
  for(const old of b.inheritance.filter(x=>!x.resolved&&x.source!=='memory')){
    candidates.push({key:old.id,value:4,record:{...old,contact:snapshotLatest(parent,old.contact),inheritedYear:year}});
  }
  candidates.sort((a,bv)=>Number((b.bequests??[]).includes(bv.key))-Number((b.bequests??[]).includes(a.key)) || bv.value-a.value || a.key.localeCompare(bv.key));
  const used=new Set<string>();
  return candidates.flatMap(({record})=>{if(used.has(record.id))return [];used.add(record.id);return [record];}).slice(0,b.bequests?.length?3:4);
}
export function inheritStorySaga(parent:Life,heir:Life,child:RelationshipRecord):Life {
  if(heir.sandboxRules?.challenge!=null)return heir;
  const candidates=previewStoryBequests(parent,heir.currentYear);
  if(!candidates.length)return heir;
  let next=heir;
  const records:InheritedStory[]=[];
  for(const record of candidates){
    let r=record.contact;
    if(r?.id===child.id)r=undefined;
    if(r){
      const actual=parent.relationships.find(p=>p.id===r!.id);
      const existing=next.relationships.find(p=>[r!.id,'coparent_'+r!.id,'sibling_'+r!.id].includes(p.id));
      if(existing){
        if(actual?.alive===false)next={...next,relationships:next.relationships.map(p=>p.id===existing.id?{...p,alive:false,deceasedYear:actual.deceasedYear,causeOfDeath:actual.causeOfDeath}:p)};
        r={...r,id:existing.id,alive:actual?.alive===false?false:existing.alive!==false};
      }
      else {
        // Copy identity and independent NPC career/family facts only, never
        // the parent's romantic role, married flag, promises or pending mail.
        const person:RelationshipRecord={id:r.id,name:r.name,species:r.species,role:r.alive?'Family acquaintance':'Family memory',age:r.age,
          affinity:clamp(Math.round(r.affinity*.65),20,70),alive:r.alive,detained:r.detained,currentPlanetId:r.planet,occupation:r.occupation,
          ...(actual?.autonomousLife?{autonomousLife:{...actual.autonomousLife,invitation:undefined}}:{}),
          ...(actual?.serviceIdentity?{serviceIdentity:actual.serviceIdentity}:{}),
          ...(actual?.alive===false?{deceasedYear:actual.deceasedYear,causeOfDeath:actual.causeOfDeath}:{}),
        };
        next=contact(next,person);r=snapshot(person);
      }
    }
    records.push({...record,contact:r});
  }
  return note({...next,storySaga:{...blank(heir.id),inheritance:records}},'The stories you inherit',records.length+' chapters from '+parent.name+' follow your new life. Relationships and memories remain; your own career and decisions begin anew.');
}
export function answerInheritedStory(s:Life,id:string,choice:ThreadChoice|'seek'):Life {
  if(!enabled(s)||s.age<6||!['reach','stand','leave','seek'].includes(choice))return s;
  const b=book(s), t=b.inheritance.find(x=>x.id===id&&!x.resolved);
  if(!t||(choice==='seek'&&t.source!=='memory'))return s;
  const r=s.relationships.find(x=>x.id===t.contact?.id), alive=r?.alive!==false&&!!r&&!r.detained;
  if(t.source==='memory'){
    if(choice==='seek'&&!alive)return s;
    const text=choice==='seek'?'You decided to look for '+r!.name+'. Any meeting must follow the normal travel and relationship rules.':choice==='reach'?'You honored this recorded moment.':choice==='stand'?'You chose a different path while respecting the record.':'You kept the memory without taking on its obligations.';
    return note({...s,storySaga:{...b,inheritance:b.inheritance.map(x=>x.id===id?{...x,resolved:choice,resolvedYear:s.currentYear}:x)}},'A choice inherited · '+t.title,text);
  }
  let next=s;
  if(alive&&choice==='reach')next=bond(next,r!.id,7);
  if(alive&&choice==='stand')next=bond(next,r!.id,2);
  next=stats(next,{morale:choice==='reach'?3:1});
  const legacyReference=t.source==='career'&&t.profession&&choice==='reach'&&!b.legacyReference?t.profession:b.legacyReference;
  const text=choice==='reach'?(alive?'You continued the connection with '+r!.name+'.':'You honored the recorded memory without reviving the past.')+(legacyReference!==b.legacyReference?' A family reference can help with your first matching job.':''):choice==='stand'?'You took the lesson but chose to build your own reputation.':'You preserved the story privately, without taking on its obligations.';
  return note({...next,storySaga:{...b,legacyReference,inheritance:b.inheritance.map(x=>x.id===id?{...x,resolved:choice,resolvedYear:s.currentYear}:x)}},
    'A choice inherited · '+t.title,text);
}
export function inheritedSagaStories(s:Life):Story[] {
  if(!enabled(s)||s.age<6)return [];
  return book(s).inheritance.filter(t=>!t.resolved).map(t=>({id:'saga-heir-'+t.id,title:'From '+t.parent+' · '+t.title,text:t.fact+' '+t.outcome,
    priority:2,choices:[
      ...(t.source==='memory'&&s.relationships.some(r=>r.id===t.contact?.id&&r.alive!==false&&!r.detained)?[{id:'seek',label:'Seek the remembered person',detail:'Record an intention; use People and normal visit/travel rules to meet them.',run:()=>answerInheritedStory(s,t.id,'seek')}]:[]),
      {id:'reach',label:'Honor the story and carry its lesson',detail:(t.source==='memory'?'Free · read-only memory, no reward':'Free · strengthen a living connection or remember a loss')+(t.source==='career'?' · potential matching career reference':''),run:()=>answerInheritedStory(s,t.id,'reach')},
      {id:'stand',label:'Build your own version of the story',detail:'Free · preserve the past without repeating it',run:()=>answerInheritedStory(s,t.id,'stand')},
      {id:'leave',label:'Keep the record private',detail:'Free · no new obligations',run:()=>answerInheritedStory(s,t.id,'leave')},
    ]}));
}
// Called only after the normal job application succeeds. No job eligibility
// bypass, no money, only a matching professional reference once per heir.
export function useInheritedCareerReference(s:Life,job:JobData):Life {
  const b=book(s);
  if(s.sandboxRules?.challenge!=null||s.age<16||!isJobAgeEligible(s.age,job)||job.rankTier>2||!b.legacyReference||b.legacyReferenceUsed||professionFor(job)!==b.legacyReference)return s;
  const gain=Math.max(0,Math.min(5,100-(s.promotionMerit??0)));if(!gain)return s;
  return note({...s,promotionMerit:(s.promotionMerit??0)+gain,storySaga:{...b,legacyReferenceUsed:true}},'A family name at the interview','The family archive gave your application context. +'+gain+' promotion merit on your matching role.','career');
}
