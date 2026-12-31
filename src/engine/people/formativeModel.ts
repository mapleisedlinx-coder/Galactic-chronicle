import type { CharacterState as Life,RelationshipRecord as Person } from '../types';

export const formativeStages=[
 {id:'early',label:'Early years',minAge:0,maxAge:5},
 {id:'school',label:'School years',minAge:6,maxAge:11},
 {id:'teen',label:'Growing independence',minAge:12,maxAge:15},
 {id:'first-work',label:'Preparing for adulthood',minAge:16,maxAge:17},
] as const;
export type FormativeStage=typeof formativeStages[number]['id'];
export const formativeThemes=['safe-routine','caregiver-play','first-curiosity','home-learning','school-project','peer-kindness','peer-boundary','supervised-craft','interest-discovery','first-work-balance','future-plan','own-budget','distance-letter'] as const;
export type FormativeTheme=typeof formativeThemes[number];
const themeStage:Record<FormativeTheme,FormativeStage>={'safe-routine':'early','caregiver-play':'early','first-curiosity':'early','home-learning':'school','school-project':'school','peer-kindness':'school','peer-boundary':'teen','supervised-craft':'teen','interest-discovery':'teen','first-work-balance':'first-work','future-plan':'first-work','own-budget':'first-work','distance-letter':'first-work'};
export type FormativeValue='care'|'curiosity'|'belonging'|'independence'|'duty'|'security';
export type FormativeChoice='engage'|'reflect'|'decline';
export type FormativeRecord={
 id:string;owner:string;route:string;year:number;age:number;stage:FormativeStage;theme:FormativeTheme;planetId:string;actorId:string;actorKey:string;actorName:string;actorRole:string;actorPlanet:string;source:string;
 status:'offered'|'completed'|'declined'|'ignored';choice?:FormativeChoice;value?:FormativeValue;outcome?:string;recall?:{year:number;status:'responded'|'declined'|'archived';text:string};
};
export type FormativeBook={owner:string;route:string;lastYear:number;records:FormativeRecord[]};
export const FORMATIVE_LIMIT=32;
export const formativeRoute=(s:Life)=>s.timeline?.id??s.id;
export const formativeStage=(s:Pick<Life,'age'>)=>formativeStages.find(x=>s.age>=x.minAge&&s.age<=x.maxAge);
const encode=(v:string|number)=>encodeURIComponent(String(v).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD'));
export const formativeId=(r:Pick<FormativeRecord,'owner'|'route'|'year'|'age'|'theme'|'planetId'|'actorId'|'actorKey'|'actorRole'|'actorPlanet'|'source'>)=>
 'school-formative/'+[r.owner,r.route,r.year,r.age,r.theme,r.planetId,r.actorId,r.actorKey,r.actorRole,r.actorPlanet,r.source].map(encode).join('/');
const validString=(v:unknown,max=400):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const validYear=(v:unknown,year:number):v is number=>Number.isSafeInteger(v)&&Math.abs(v as number)<1000000&&(v as number)<=year;
const values=['care','curiosity','belonging','independence','duty','security'];
export function readFormativeBook(raw:FormativeBook|undefined,s:Life):FormativeBook|undefined{
 if(!raw||raw.owner!==s.id||raw.route!==formativeRoute(s)||!validYear(raw.lastYear,s.currentYear)||!Array.isArray(raw.records))return;
 const records:FormativeRecord[]=[],seen=new Set<number>();
 for(const r of raw.records.slice(0,FORMATIVE_LIMIT)){
  if(!r||r.owner!==s.id||r.route!==raw.route||!validYear(r.year,s.currentYear)||seen.has(r.year)||!Number.isInteger(r.age)||r.age>s.age||formativeStage({age:r.age})?.id!==r.stage||
   !formativeThemes.includes(r.theme)||themeStage[r.theme]!==r.stage||![r.planetId,r.actorId,r.actorKey,r.actorName,r.actorRole,r.actorPlanet,r.source].every(v=>validString(v))||
   r.id!==formativeId(r)||!['completed','declined','ignored'].includes(r.status)||
   (r.status==='completed'&&(!['engage','reflect'].includes(r.choice??'')||!values.includes(r.value??'')||!validString(r.outcome,800)))||
   (r.status==='declined'&&(r.choice!=='decline'||r.value!==undefined))||(r.status==='ignored'&&(r.choice!==undefined||r.value!==undefined))||
   (r.outcome!==undefined&&!validString(r.outcome,800))||
   (r.recall&&(!validYear(r.recall.year,s.currentYear)||r.recall.year<r.year||s.age<18||!['responded','declined','archived'].includes(r.recall.status)||!validString(r.recall.text,800))))continue;
  seen.add(r.year);records.push({id:r.id,owner:r.owner,route:r.route,year:r.year,age:r.age,stage:r.stage,theme:r.theme,planetId:r.planetId,actorId:r.actorId,actorKey:r.actorKey,actorName:r.actorName,actorRole:r.actorRole,actorPlanet:r.actorPlanet,source:r.source,status:r.status,choice:r.choice,value:r.value,outcome:r.outcome,recall:r.recall});
 }
 return {owner:s.id,route:raw.route,lastYear:raw.lastYear,records:records.sort((a,b)=>b.year-a.year)};
}
export function formativeBook(s:Life):FormativeBook{
 return readFormativeBook(s.formative,s)??{owner:s.id,route:formativeRoute(s),lastYear:s.currentYear-1,records:[]};
}
export function forkFormative(before:Life,fork:Life):FormativeBook|undefined{
 const b=readFormativeBook(before.formative,before);if(!b)return;
 const route=formativeRoute(fork);
 return {...b,route,records:b.records.map(r=>{const next={...r,route};return {...next,id:formativeId(next)};})};
}
export type YouthInterest='science'|'service'|'craft'|'discovery';
export type ChildInterest={contactId:string;identityKey:string;year:number;age:number;focus:YouthInterest;previous?:YouthInterest};
export function readChildInterest(raw:ChildInterest|undefined,r:Person,year:number):ChildInterest|undefined{
 if(!raw||raw.contactId!==r.id||raw.identityKey!==(r.personality?.key??'person/'+r.id)||!validYear(raw.year,year)||!Number.isInteger(raw.age)||raw.age<6||raw.age>17||raw.age>(r.age??0)||
 !['science','service','craft','discovery'].includes(raw.focus)||(raw.previous!==undefined&&!['science','service','craft','discovery'].includes(raw.previous)))return;
 return {contactId:raw.contactId,identityKey:raw.identityKey,year:raw.year,age:raw.age,focus:raw.focus,previous:raw.previous};
}
