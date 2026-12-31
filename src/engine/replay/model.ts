import type { CharacterState, CharacterOriginId } from '../types';
import type { LifeDifficulty } from '../difficulty';
export const REPLAY_TEMPLATE_IDS=['worker','caregiver','scholar','exile','survivor','explorer'] as const;
export type ReplayTemplateId=typeof REPLAY_TEMPLATE_IDS[number];
export interface ReplayLaunch {templateId:ReplayTemplateId;seed:number;difficulty:LifeDifficulty}
export interface ReplayRun extends ReplayLaunch {
  version:1;owner:string;route:string;startedAge:number;startedYear:number;completedGoalIds:string[];completedYear?:number;setupChildId?:string;setupChildAge?:number;
}
export interface ReplayTemplate {
  id:ReplayTemplateId;title:string;description:string;eraId:string;homeworld:string;startingYear:number;startingAge:number;
  originId:CharacterOriginId;startingCredits:number;setup:string;goals:readonly {id:string;label:string}[];
}
export const REPLAY_TEMPLATES:readonly ReplayTemplate[]=[
  {id:'worker',title:'An ordinary working life',description:'Build a modest livelihood through actual work rather than rank alone.',eraId:'old_republic',homeworld:'Coruscant',startingYear:-3675,startingAge:18,originId:'droidsmith_apprentice',startingCredits:1800,setup:'A lawful entry-level technical appointment; 1,800 cr starting reserve.',goals:[{id:'serve',label:'Serve two actual years in a career'},{id:'duty',label:'Complete a successful assigned duty'}]},
  {id:'caregiver',title:'A household to care for',description:'Make time and money for a real dependent while the galaxy carries on.',eraId:'new_republic',homeworld:'Naboo',startingYear:8,startingAge:26,originId:'frontier_homesteader',startingCredits:3500,setup:'Pay the ordinary 800 cr adoption cost and 1 AP; begin with the actual adopted child.',goals:[{id:'care',label:'Raise the child for three years with a strong bond'},{id:'reserve',label:'Keep a 500 cr household reserve after three years'}]},
  {id:'scholar',title:'The ambitious scholar',description:'Earn a qualification through attendance and time, not an automatic credential.',eraId:'high_republic',homeworld:'Coruscant',startingYear:-205,startingAge:16,originId:'academy_prodigy',startingCredits:1200,setup:'Pay normal tuition and 1 AP to enroll in the two-year Sector Diploma; no degree awarded.',goals:[{id:'diploma',label:'Complete the Sector Secondary Academy Diploma'},{id:'first_work',label:'Complete a real year of employment'}]},
  {id:'exile',title:'A home beyond exile',description:'Leave a war-torn homeworld by ordinary passage; decide where to build a new life.',eraId:'mandalorian_wars',homeworld:'Taris',startingYear:-3973,startingAge:19,originId:'war_refugee_cell',startingCredits:3000,setup:'Actual commercial passage from Taris to Dantooine, with fare and possible customs costs.',goals:[{id:'settle',label:'Register a real residence away from your birth world'},{id:'survive',label:'Survive three years after leaving home'}]},
  {id:'survivor',title:'Surviving the lean years',description:'A small reserve, ordinary civilian freedoms, and no guarantee of prosperity.',eraId:'reign_of_empire',homeworld:'Tatooine',startingYear:-17,startingAge:18,originId:'war_refugee_cell',startingCredits:300,setup:'Start with 300 cr and no job or ship granted.',goals:[{id:'survive',label:'Survive five years'},{id:'recover',label:'Recover to 750 cr while free from detention'}]},
  {id:'explorer',title:'The open hyperlanes',description:'Discover different worlds through lawful travel, without a gifted starship.',eraId:'new_jedi_order',homeworld:'Corellia',startingYear:38,startingAge:20,originId:'frontier_homesteader',startingCredits:2500,setup:'Start with 2,500 cr and no ship or appointment granted.',goals:[{id:'worlds',label:'Visit three actual worlds'},{id:'story',label:'Complete one local world story'}]},
];
export const replayTemplate=(id:unknown)=>REPLAY_TEMPLATES.find(t=>t.id===id);
export const validSeed=(seed:unknown):seed is number=>typeof seed==='number'&&Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff;
export const validReplayDifficulty=(mode:unknown):mode is LifeDifficulty=>typeof mode==='string'&&['casual','standard','hard','survival'].includes(mode);
export function readReplayLaunch(raw:unknown):ReplayLaunch|undefined{
 if(!raw||typeof raw!=='object')return;
 const r=raw as ReplayLaunch,t=replayTemplate(r.templateId);
 if(!t||!validSeed(r.seed)||!validReplayDifficulty(r.difficulty))return;
 return {templateId:t.id,seed:r.seed,difficulty:r.difficulty};
}
/** Reject invalid present metadata rather than converting a replay into ordinary global progress. */
export function readReplayRun(raw:unknown,s:Pick<CharacterState,'id'|'age'|'currentYear'|'sandboxRules'|'timeline'>):ReplayRun|undefined{
 const r=raw as ReplayRun|undefined,l=readReplayLaunch(raw);
 if(!r||!l||r.version!==1||r.owner!==s.id||r.route!==(s.timeline?.id??s.id)||s.sandboxRules?.difficulty!==r.difficulty||
  !Number.isSafeInteger(r.startedAge)||r.startedAge<0||r.startedAge>s.age||
  !Number.isSafeInteger(r.startedYear)||r.startedYear>s.currentYear||s.age-r.startedAge!==s.currentYear-r.startedYear||
  !Array.isArray(r.completedGoalIds)||r.completedGoalIds.length>2)return;
 if(r.setupChildId!==undefined||r.setupChildAge!==undefined){
  if(r.templateId!=="caregiver"||typeof r.setupChildId!=="string"||!r.setupChildId.length||r.setupChildId.length>500||!Number.isInteger(r.setupChildAge)||r.setupChildAge!<0||r.setupChildAge!>5)return;
 }
 const t=replayTemplate(l.templateId)!;
 if(r.completedGoalIds.some(id=>typeof id!=='string'||!t.goals.some(g=>g.id===id))||new Set(r.completedGoalIds).size!==r.completedGoalIds.length)return;
 if(r.completedYear!==undefined&&(!Number.isSafeInteger(r.completedYear)||r.completedYear<r.startedYear||r.completedYear>s.currentYear||r.completedGoalIds.length!==t.goals.length))return;
 return {...l,version:1,owner:s.id,route:r.route,startedAge:r.startedAge,startedYear:r.startedYear,completedGoalIds:[...r.completedGoalIds],...(r.completedYear===undefined?{}:{completedYear:r.completedYear}),...(r.setupChildId?{setupChildId:r.setupChildId,setupChildAge:r.setupChildAge}:{})};
}
/** Present-but-invalid replay metadata is still isolated from global rewards. */
export const isReplayLife=(s:Pick<CharacterState,'replay'>)=>s.replay!=null;
export const replayRun=(s:CharacterState)=>readReplayRun(s.replay,s);
export function replayHash(value:string):number{
 let n=2166136261;for(const ch of value)n=Math.imul(n^ch.charCodeAt(0),16777619);return n>>>0;
}
export function replaySeeded(seed:number){
 let n=seed>>>0;return ()=>(n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296;
}
/** Owner IDs remain unique; only randomness uses this stable seed namespace. */
export function simulationIdentityKey(s:CharacterState):string{
 const r=replayRun(s);return r?'replay:'+r.templateId+':'+r.seed:s.id;
}
export function replayAnnualRng(s:CharacterState){
 const r=replayRun(s);return r?replaySeeded(replayHash(simulationIdentityKey(s)+'/annual/'+s.currentYear)):Math.random;
}
export function replayActionRng(s:CharacterState,salt:string){
 const r=replayRun(s);return r?replaySeeded(replayHash(simulationIdentityKey(s)+'/action/'+s.currentYear+'/'+s.actionsRemaining+'/'+salt)):Math.random;
}
let replayOwnerCounter=0;
export function uniqueReplayOwner():string {
 replayOwnerCounter++;
 return "char_replay_"+Date.now()+"_"+(globalThis.crypto?.randomUUID?.()??(Math.random().toString(36).slice(2)+"_"+replayOwnerCounter));
}
export function successorReplay(parent:CharacterState,child:CharacterState):ReplayRun|undefined{
 const r=replayRun(parent);if(!r)return;
 return {...r,owner:child.id,route:child.timeline?.id??child.id,seed:replayHash(simulationIdentityKey(parent)+'/heir/'+child.generation+'/'+child.currentYear+'/'+child.age),startedAge:child.age,startedYear:child.currentYear,completedGoalIds:[],completedYear:undefined,setupChildId:undefined,setupChildAge:undefined};
}
