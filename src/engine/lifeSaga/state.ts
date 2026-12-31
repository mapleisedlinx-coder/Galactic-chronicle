import type { CharacterState as Life, RelationshipRecord, StatModifiers } from '../types';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { lifeDecisionBusy } from '../lifeAvailability';
import { applyScaledStatMods } from '../statGrowth';
import { clamp } from '../enginePrimitives';
import { careerJourneys, sourceNames } from './catalog';
import type { StorySaga, ContactSnapshot } from './model';

export const enabled=(s:Life)=>!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
export const blank=(owner:string):StorySaga=>({owner,careers:{},threads:[],inheritance:[]});
export const book=(s:Life):StorySaga=>s.storySaga?.owner===s.id?s.storySaga:blank(s.id);
export function note(s:Life,title:string,text:string,type:'life'|'career'='life'):Life {
  return {...s,chronicle:prependChronicle(makeChronicle(s,'storySaga',type,title,text),s.chronicle)};
}
export function stats(s:Life,mods:StatModifiers):Life {
  const v=applyScaledStatMods(s,mods);return {...s,stats:v.stats,statProgress:v.statProgress,forceLevel:v.forceLevel};
}
export function bond(s:Life,id:string|undefined,change:number):Life {
  if(!id)return s;
  return {...s,relationships:s.relationships.map(r=>r.id===id&&r.alive!==false?{...r,affinity:clamp(r.affinity+change,0,100)}:r)};
}
export function snapshot(r:RelationshipRecord):ContactSnapshot {
  return {id:r.id,name:r.name,species:r.species,age:r.age,affinity:r.affinity,alive:r.alive!==false,detained:r.detained,planet:r.currentPlanetId,occupation:r.occupation};
}
export function contact(s:Life,r:RelationshipRecord):Life {
  return s.relationships.some(x=>x.id===r.id)?s:{...s,relationships:[...s.relationships,r]};
}
export function readStorySaga(raw:StorySaga|undefined,owner:string,year:number):StorySaga|undefined {
  if(!raw||raw.owner!==owner||typeof raw!=='object')return;
  const validYear=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)<=year;
  const validContact=(r:ContactSnapshot|undefined)=>!r||(typeof r.id==='string'&&typeof r.name==='string'&&typeof r.species==='string'&&Number.isFinite(r.affinity)&&typeof r.alive==='boolean');
  const careers:StorySaga['careers']={};
  for(const [key,v] of Object.entries(raw.careers??{})) {
    if(!v||!Object.hasOwn(careerJourneys,key)||v.profession!==key||typeof v.jobId!=='string'||typeof v.jobTitle!=='string'||typeof v.mentorId!=='string'||!validYear(v.firstYear)||!Number.isSafeInteger(v.reviewDue)||!Array.isArray(v.chapters))continue;
    careers[v.profession]={...v,chapters:v.chapters.filter(c=>c&&validYear(c.year)&&Number.isSafeInteger(c.age)&&typeof c.text==='string'&&['training','review','recovery','senior','retirement'].includes(c.stage)&&['success','failure','recorded'].includes(c.outcome)).slice(0,8)};
  }
  const threads=Array.isArray(raw.threads)?raw.threads.filter(t=>t&&typeof t.id==='string'&&Object.hasOwn(sourceNames,t.source)&&typeof t.title==='string'&&typeof t.fact==='string'&&validYear(t.originYear)&&Number.isSafeInteger(t.dueYear)&&Number.isSafeInteger(t.minAge)&&validContact(t.contact)&&Array.isArray(t.chapters)).slice(0,5).map(t=>({...t,chapters:t.chapters.filter(c=>c&&validYear(c.year)&&typeof c.text==='string'&&['reach','stand','leave'].includes(c.choice)).slice(0,3)})):[];
  const inheritance=Array.isArray(raw.inheritance)?raw.inheritance.filter(t=>t&&typeof t.id==='string'&&typeof t.parent==='string'&&(t.source==='career'||t.source==='memory'||Object.hasOwn(sourceNames,t.source))&&typeof t.title==='string'&&typeof t.fact==='string'&&typeof t.outcome==='string'&&validYear(t.inheritedYear)&&validContact(t.contact)&&(!t.resolved||['reach','stand','leave','seek'].includes(t.resolved))&&(t.source!=='memory'||(validYear(t.originYear)&&Number.isSafeInteger(t.originAge)&&t.originAge!>=0&&t.originYear!<=t.inheritedYear))).slice(0,6):[];
  return {owner,careers,threads,inheritance,aspiration:raw.aspiration&&Object.hasOwn(careerJourneys,raw.aspiration)?raw.aspiration:undefined,aspirationYear:validYear(raw.aspirationYear)?raw.aspirationYear:undefined,legacyReference:raw.legacyReference&&Object.hasOwn(careerJourneys,raw.legacyReference)?raw.legacyReference:undefined,legacyReferenceUsed:raw.legacyReferenceUsed===true,bequests:Array.isArray(raw.bequests)?raw.bequests.filter(id=>typeof id==='string').slice(0,3):undefined};
}
