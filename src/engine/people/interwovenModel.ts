import type { CharacterState as Life } from '../types';

export const relationshipThemes = ['relocation-advice','breakup-boundaries','saying-no','creative-project','long-distance','mentor-graduation','caregiver-support','reconciliation','retirement-friendship','amicable-ending'] as const;
export type RelationshipTheme = typeof relationshipThemes[number];
export const autonomyPolicies=['standard','gentle','minimal'] as const;
export type AutonomyPolicy=typeof autonomyPolicies[number];
export type InterwovenChoice='accept'|'listen'|'decline';
export type RelationshipChapter = {
 id:string;owner:string;route:string;year:number;sourceYear:number;contactId:string;contactName:string;identityKey:string;role:string;
 playerPlanet:string;contactPlanet:string;theme:RelationshipTheme;mode:'in person'|'correspondence';fact:string;
 status:'offered'|'accepted'|'declined'|'completed'|'expired'|'ignored';choice?:InterwovenChoice;
 response?:'space-requested'|'space-respected';
 answerYear?:number;closureYear?:number;outcome?:string;callback?:string;trustDelta?:number;grievanceDelta?:number;
};
export type InterwovenBook={owner:string;route:string;policy:AutonomyPolicy;lastYear:number;records:RelationshipChapter[]};
export const INTERWOVEN_LIMIT=48;
export const interwovenRoute=(s:Life)=>s.timeline?.id??s.id;
const validString=(v:unknown,max=400):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const validYear=(v:unknown,year:number):v is number=>Number.isSafeInteger(v)&&Math.abs(v as number)<1000000&&(v as number)<=year;
const safeEncode=(v:string|number)=>encodeURIComponent(String(v).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD'));
export const chapterId=(r:Pick<RelationshipChapter,'owner'|'route'|'year'|'sourceYear'|'contactId'|'identityKey'|'role'|'playerPlanet'|'contactPlanet'|'theme'|'fact'>)=>
 'people-interwoven/'+[r.owner,r.route,r.year,r.sourceYear,r.contactId,r.identityKey,r.role,r.playerPlanet,r.contactPlanet,r.theme,r.fact].map(safeEncode).join('/');
export function readInterwovenBook(raw:InterwovenBook|undefined,s:Life):InterwovenBook|undefined {
 if(!raw||raw.owner!==s.id||raw.route!==interwovenRoute(s)||!autonomyPolicies.includes(raw.policy)||!validYear(raw.lastYear,s.currentYear)||!Array.isArray(raw.records))return;
 const records:RelationshipChapter[]=[],seen=new Set<string>(),years=new Set<number>();
 for(const r of raw.records.slice(0,INTERWOVEN_LIMIT)){
  if(!r||r.owner!==s.id||r.route!==raw.route||!validYear(r.year,s.currentYear)||!validYear(r.sourceYear,r.year)||years.has(r.year)||!relationshipThemes.includes(r.theme)||
   ![r.contactId,r.contactName,r.identityKey,r.role,r.playerPlanet,r.contactPlanet].every(x=>validString(x))||!validString(r.fact,420)||
   r.id!==chapterId(r)||seen.has(r.id)||r.mode!==(r.playerPlanet===r.contactPlanet?'in person':'correspondence')||
   !['offered','accepted','declined','completed','expired','ignored'].includes(r.status)||
   (r.status==='offered'&&(r.choice!==undefined||r.answerYear!==undefined||r.closureYear!==undefined))||
   (r.status==='accepted'&&(r.choice!=='accept'&&r.choice!=='listen'||r.closureYear!==undefined))||
   (r.status==='declined'&&r.choice!=='decline')||(r.status==='completed'&&!['accept','listen'].includes(r.choice??''))||
   (r.status==='ignored'&&r.choice!==undefined)||
   (r.choice!==undefined&&(!['accept','listen','decline'].includes(r.choice)||r.answerYear!==r.year))||
   (r.choice===undefined&&r.answerYear!==undefined)||
   (['declined','completed','expired','ignored'].includes(r.status)&&(!validYear(r.closureYear,s.currentYear)||r.closureYear<r.year))||
   (r.response!==undefined&&(!['space-requested','space-respected'].includes(r.response)||r.choice!=='accept'||r.response==='space-requested'&&r.theme!=='reconciliation'||r.response==='space-respected'&&!['breakup-boundaries','saying-no','amicable-ending'].includes(r.theme)))||
   (r.outcome!==undefined&&!validString(r.outcome,800))||(r.callback!==undefined&&!validString(r.callback,800))||
   (r.trustDelta!==undefined&&(!Number.isInteger(r.trustDelta)||Math.abs(r.trustDelta)>100))||
   (r.grievanceDelta!==undefined&&(!Number.isInteger(r.grievanceDelta)||Math.abs(r.grievanceDelta)>100)))continue;
  seen.add(r.id);years.add(r.year);
  records.push({id:r.id,owner:r.owner,route:r.route,year:r.year,sourceYear:r.sourceYear,contactId:r.contactId,contactName:r.contactName,identityKey:r.identityKey,role:r.role,
   playerPlanet:r.playerPlanet,contactPlanet:r.contactPlanet,theme:r.theme,mode:r.mode,fact:r.fact,status:r.status,choice:r.choice,answerYear:r.answerYear,
   closureYear:r.closureYear,response:r.response,outcome:r.outcome,callback:r.callback,trustDelta:r.trustDelta,grievanceDelta:r.grievanceDelta});
 }
 return {owner:s.id,route:raw.route,policy:raw.policy,lastYear:raw.lastYear,records:records.sort((a,b)=>b.year-a.year)};
}
export function interwovenBook(s:Life):InterwovenBook{
 return readInterwovenBook(s.interwoven,s)??{owner:s.id,route:interwovenRoute(s),policy:'standard',lastYear:s.currentYear-1,records:[]};
}
export const autonomyPolicy=(s:Life)=>s.interwoven?.owner===s.id&&s.interwoven.route===interwovenRoute(s)&&autonomyPolicies.includes(s.interwoven.policy)?s.interwoven.policy:'standard';
/** Fork only the checkpoint's actual history, with fresh route-bound IDs. */
export function forkInterwoven(before:Life,fork:Life):InterwovenBook|undefined{
 const book=readInterwovenBook(before.interwoven,before);
 if(!book)return;
 const route=interwovenRoute(fork);
 return {...book,route,records:book.records.map(r=>{const next={...r,route};return {...next,id:chapterId(next)};})};
}
