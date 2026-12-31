import type { CharacterState, CharacterOriginId } from '../types';
import type { LifeDifficulty } from '../difficulty';
import type {ChildMortality} from '../childMortality';
import {getChildMortality} from '../childMortality';
export const REPLAY_TEMPLATE_IDS=['worker','caregiver','scholar','exile','survivor','explorer'] as const;
export const JOURNEY_TEMPLATE_IDS=['journey_caregiving','journey_newcomer','journey_artisan','journey_displaced','journey_kin','journey_retiree'] as const;
export const RULER_TEMPLATE_IDS=['sovereign_emperor','sovereign_chancellor'] as const;
export type ReplayTemplateId=typeof REPLAY_TEMPLATE_IDS[number]|typeof JOURNEY_TEMPLATE_IDS[number]|typeof RULER_TEMPLATE_IDS[number];
export type ReplaySituation='established'|'fragile'|'inherited-crisis';
export type ReplaySettings={childMortality?:ChildMortality;situation?:ReplaySituation};
export type ReplayLaunch=ReplaySettings&{templateId:ReplayTemplateId;seed:number;difficulty:LifeDifficulty;definitionVersion?:number;catalogVersion?:string};
export type ReplayMode='active'|'reflected'|'free';
export interface ReplayReflection {id:string;label:string;summary:string;year:number;owner:string;route:string;sourceId?:string}
export interface ReplayAnchors {childId?:string;childAge?:number;contactId?:string;affinity?:number;jobId?:string;home?:string;causeId?:string}
export interface ReplayGoalEvidence {id:string;year:number;sourceId:string}
export interface ReplayRun extends ReplayLaunch {
 version:1|2;owner:string;route:string;startedAge:number;startedYear:number;completedGoalIds:string[];completedYear?:number;setupChildId?:string;setupChildAge?:number;
 launchSeed?:number;mode?:ReplayMode;anchors?:ReplayAnchors;reflection?:ReplayReflection;goalEvidence?:ReplayGoalEvidence[];
}
export interface ReplayTemplate {
  id:ReplayTemplateId;title:string;description:string;eraId:string;homeworld:string;startingYear:number;startingAge:number;
  originId:CharacterOriginId;startingCredits:number;setup:string;goals:readonly {id:string;label:string}[];
  factionId?:string;definitionVersion?:number;kind?:'journey'|'ruler';endpoints?:readonly {id:string;label:string;detail:string}[];
}
export const REPLAY_TEMPLATES:readonly ReplayTemplate[]=[
  {id:'worker',title:'An ordinary working life',description:'Build a modest livelihood through actual work rather than rank alone.',eraId:'old_republic',homeworld:'Coruscant',startingYear:-3675,startingAge:18,originId:'droidsmith_apprentice',startingCredits:1800,setup:'A lawful entry-level technical appointment; 1,800 cr starting reserve.',goals:[{id:'serve',label:'Serve two actual years in a career'},{id:'duty',label:'Complete a successful assigned duty'}]},
  {id:'caregiver',title:'A household to care for',description:'Make time and money for a real dependent while the galaxy carries on.',eraId:'new_republic',homeworld:'Naboo',startingYear:8,startingAge:26,originId:'frontier_homesteader',startingCredits:3500,setup:'Pay the ordinary 800 cr adoption cost and 1 AP; begin with the actual adopted child.',goals:[{id:'care',label:'Raise the child for three years with a strong bond'},{id:'reserve',label:'Keep a 500 cr household reserve after three years'}]},
  {id:'scholar',title:'The ambitious scholar',description:'Earn a qualification through attendance and time, not an automatic credential.',eraId:'high_republic',homeworld:'Coruscant',startingYear:-205,startingAge:16,originId:'academy_prodigy',startingCredits:1200,setup:'Pay normal tuition and 1 AP to enroll in the two-year Sector Diploma; no degree awarded.',goals:[{id:'diploma',label:'Complete the Sector Secondary Academy Diploma'},{id:'first_work',label:'Complete a real year of employment'}]},
  {id:'exile',definitionVersion:2,title:'A home beyond exile',description:'Leave a war-torn homeworld by ordinary passage; decide where to build a new life.',eraId:'mandalorian_wars',homeworld:'Taris',startingYear:-3973,startingAge:19,originId:'war_refugee_cell',startingCredits:3000,setup:'Actual commercial passage from Taris to Dantooine, with fare and possible customs costs.',goals:[{id:'settle',label:'Register a real residence away from your birth world'},{id:'survive',label:'Survive three years after leaving home'}]},
  {id:'survivor',title:'Surviving the lean years',description:'A small reserve, ordinary civilian freedoms, and no guarantee of prosperity.',eraId:'reign_of_empire',homeworld:'Tatooine',startingYear:-17,startingAge:18,originId:'war_refugee_cell',startingCredits:300,setup:'Start with 300 cr and no job or ship granted.',goals:[{id:'survive',label:'Survive five years'},{id:'recover',label:'Recover to 750 cr while free from detention'}]},
  {id:'explorer',title:'The open hyperlanes',description:'Discover different worlds through lawful travel, without a gifted starship.',eraId:'new_jedi_order',homeworld:'Corellia',startingYear:38,startingAge:20,originId:'frontier_homesteader',startingCredits:2500,setup:'Start with 2,500 cr and no ship or appointment granted.',goals:[{id:'worlds',label:'Visit three actual worlds'},{id:'story',label:'Complete one local world story'}]},
];
export const JOURNEY_TEMPLATES:readonly ReplayTemplate[]=[
 {id:'journey_caregiving',kind:'journey',title:'The choices of a caregiver',description:'Earn a living or make time to care for a real dependent.',eraId:'new_republic',homeworld:'Naboo',startingYear:8,startingAge:26,originId:'frontier_homesteader',startingCredits:3500,setup:'Adopt a real child for the ordinary 800 cr and 1 AP. No spouse, career or money is gifted.',goals:[],endpoints:[{id:'work_and_care',label:'Work and family',detail:'Two years of care, a living child with a strong bond, an actual year of employment and at least 500 cr net reserve.'},{id:'home_and_care',label:'A home-focused life',detail:'Two years of care, a living child with a strong bond, and no current appointment. Work may be left lawfully.'}]},
 {id:'journey_newcomer',kind:'journey',title:'A newcomer or familiar roots',description:'Stay near family or build a livelihood on another world.',eraId:'old_republic',homeworld:'Coruscant',startingYear:-3675,startingAge:22,originId:'frontier_homesteader',startingCredits:3000,setup:'Start with your actual family contacts, birth residence and a modest reserve; no ship or appointment.',goals:[],endpoints:[{id:'home_roots',label:'Familiar roots',detail:'Remain registered at your birthworld, sustain an existing family bond and complete a real year of employment.'},{id:'new_roots',label:'A place of your own',detail:'Register a new lawful residence, actually live there and work a year in an appointment.'}]},
 {id:'journey_artisan',kind:'journey',title:'An artisan at a crossroads',description:'Develop a craft through real duty or take a lawful lateral path.',eraId:'old_republic',homeworld:'Coruscant',startingYear:-3675,startingAge:20,originId:'droidsmith_apprentice',startingCredits:2400,setup:'Earn a lawful entry-level technical appointment through the ordinary job resolver.',goals:[],endpoints:[{id:'same_craft',label:'Master your own craft',detail:'Serve a real year and complete a successful duty in your original appointment.'},{id:'new_trade',label:'A different trade',detail:'Lawfully change appointment and complete a real year and successful work in the new role.'}]},
 {id:'journey_displaced',kind:'journey',title:'Keeping a family safe',description:'Respond to a real regional blockade and choose whether to rebuild locally or leave.',eraId:'clone_wars',homeworld:'Coruscant',startingYear:-22,startingAge:27,originId:'war_refugee_cell',startingCredits:6000,setup:'A real active Living Galaxy regional disruption and an actual adopted dependent; normal adoption cost/AP.',goals:[],endpoints:[{id:'rebuild_here',label:'Rebuild at home',detail:'Keep the child at the documented residence, survive three years and reach 500 cr net reserve while staying.'},{id:'rebuild_elsewhere',label:'Rebuild elsewhere',detail:'Register a different residence, actually move the child there under the household rules, and survive three years.'}]},
 {id:'journey_kin',kind:'journey',title:'What remains between us',description:'A real family disagreement: repair the bond or choose separate lives without forced reconciliation.',eraId:'new_republic',homeworld:'Naboo',startingYear:8,startingAge:23,originId:'frontier_homesteader',startingCredits:2800,setup:'Begin after a real argument with an existing family contact, using the ordinary action and its effects.',goals:[],endpoints:[{id:'repair_bond',label:'Rebuild the bond',detail:'Acknowledge the disagreement through later real interaction and restore at least 10 affinity from the strained baseline.'},{id:'separate_lives',label:'Independent lives',detail:'After two years, choose to keep a respectful distance; the actual family member and any remaining strain are retained.'}]},
 {id:'journey_retiree',kind:'journey',title:'The next chapter of work',description:'An older civilian begins a real modest appointment, then chooses earned service or retirement.',eraId:'new_republic',homeworld:'Naboo',startingYear:8,startingAge:58,originId:'frontier_homesteader',startingCredits:3000,setup:'Begin with a genuine entry-level appointment at age58, no synthetic former career or pension.',goals:[],endpoints:[{id:'quiet_retirement',label:'Earn a quiet retirement',detail:'Serve at least two actual years and retire lawfully.'},{id:'community_service',label:'Keep serving the community',detail:'Serve at least two years and record a real local community project contribution.'}]},
];
export const RULER_TEMPLATES:readonly ReplayTemplate[]=[
 {id:'sovereign_emperor',kind:'ruler',title:'Emperor of the Empire',description:'Start in an actual scenario appointment; finite governing authority rather than a promotion shortcut.',eraId:'reign_of_empire',homeworld:'Coruscant',startingYear:-14,startingAge:45,factionId:'galactic_empire',originId:'frontier_homesteader',startingCredits:3000,setup:'Adult Imperial scenario appointment, separate finite institutional treasury and actual authority scope.',goals:[]},
 {id:'sovereign_chancellor',kind:'ruler',title:'Chancellor of the New Republic',description:'Begin immediately in a lawful scenario office with distinct jurisdiction and governing constraints.',eraId:'new_republic',homeworld:'Coruscant',startingYear:5,startingAge:36,factionId:'new_republic',originId:'frontier_homesteader',startingCredits:3000,setup:'Adult New Republic scenario appointment, separate finite institutional treasury and actual authority scope.',goals:[]},
];
export const ALL_REPLAY_TEMPLATES:readonly ReplayTemplate[]=[...REPLAY_TEMPLATES,...JOURNEY_TEMPLATES,...RULER_TEMPLATES];
export const replayTemplate=(id:unknown)=>ALL_REPLAY_TEMPLATES.find(t=>t.id===id);
export const REPLAY_CATALOG_VERSION='10.12.0';
const validChildMortality=(value:unknown):value is ChildMortality=>value==='difficulty-default'||value==='reduced'||value==='off';
const validSituation=(value:unknown):value is ReplaySituation=>value==='established'||value==='fragile'||value==='inherited-crisis';
const text=(x:unknown,max=500):x is string=>typeof x==='string'&&x.length>0&&x.length<=max;
export const validSeed=(seed:unknown):seed is number=>typeof seed==='number'&&Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff;
export const validReplayDifficulty=(mode:unknown):mode is LifeDifficulty=>typeof mode==='string'&&['casual','standard','hard','survival'].includes(mode);
export function readReplayLaunch(raw:unknown):ReplayLaunch|undefined{
 if(!raw||typeof raw!=='object')return;
 const r=raw as ReplayLaunch,t=replayTemplate(r.templateId);
 if(!t||!validSeed(r.seed)||!validReplayDifficulty(r.difficulty)||
   (r.childMortality!==undefined&&!validChildMortality(r.childMortality))||
   (r.definitionVersion!==undefined&&(!Number.isInteger(r.definitionVersion)||r.definitionVersion<1||r.definitionVersion>(t.definitionVersion??1)))||
   (r.catalogVersion!==undefined&&!text(r.catalogVersion,80))||
   (t.kind==='ruler'?(r.situation!==undefined&&!validSituation(r.situation)):r.situation!==undefined))return;
 return {templateId:t.id,seed:r.seed,difficulty:r.difficulty,...(r.childMortality===undefined?{}:{childMortality:r.childMortality}),
 ...(r.definitionVersion===undefined?{}:{definitionVersion:r.definitionVersion}),...(r.catalogVersion===undefined?{}:{catalogVersion:r.catalogVersion}),
 ...(t.kind==='ruler'?{situation:r.situation??'established'}:{})};
}
/** Reject invalid present metadata rather than converting a replay into ordinary global progress. */
export function readReplayRun(raw:unknown,s:Pick<CharacterState,'id'|'age'|'currentYear'|'sandboxRules'|'timeline'>):ReplayRun|undefined{
 const r=raw as ReplayRun|undefined,l=readReplayLaunch(raw);
 if(!r||!l||(r.version!==1&&r.version!==2)||r.owner!==s.id||r.route!==(s.timeline?.id??s.id)||s.sandboxRules?.difficulty!==r.difficulty||
   getChildMortality(s)!==(r.childMortality??'difficulty-default')||
  !Number.isSafeInteger(r.startedAge)||r.startedAge<0||r.startedAge>s.age||
  !Number.isSafeInteger(r.startedYear)||r.startedYear>s.currentYear||s.age-r.startedAge!==s.currentYear-r.startedYear||
  !Array.isArray(r.completedGoalIds)||r.completedGoalIds.length>2)return;
 const t=replayTemplate(l.templateId)!;
 if(t.kind&&r.version!==2)return;
 if(r.version===2&&(!validSeed(r.launchSeed)||!r.definitionVersion||!r.catalogVersion||!validChildMortality(r.childMortality)||!['active','reflected','free'].includes(String(r.mode))))return;
 if(r.mode!==undefined&&!['active','reflected','free'].includes(r.mode))return;
 if(r.setupChildId!==undefined||r.setupChildAge!==undefined){
  if(!['caregiver','journey_caregiving','journey_displaced'].includes(r.templateId)||!text(r.setupChildId)||!Number.isInteger(r.setupChildAge)||r.setupChildAge!<0||r.setupChildAge!>5)return;
 }
 if(r.completedGoalIds.some(id=>typeof id!=='string'||!t.goals.some(g=>g.id===id))||new Set(r.completedGoalIds).size!==r.completedGoalIds.length)return;
 if(r.completedYear!==undefined&&(!Number.isSafeInteger(r.completedYear)||r.completedYear<r.startedYear||r.completedYear>s.currentYear||r.completedGoalIds.length!==t.goals.length||!t.goals.length))return;
 const anchors=r.anchors;
 if(anchors!==undefined&&(!anchors||typeof anchors!=='object'||Array.isArray(anchors)||Object.keys(anchors).some(k=>!['childId','childAge','contactId','affinity','jobId','home','causeId'].includes(k))||
   ['childId','contactId','jobId','home','causeId'].some(k=>anchors[k as keyof ReplayAnchors]!==undefined&&!text(anchors[k as keyof ReplayAnchors]))||
   (anchors.childAge!==undefined&&(!Number.isInteger(anchors.childAge)||anchors.childAge<0||anchors.childAge>5))||
   (anchors.affinity!==undefined&&(!Number.isFinite(anchors.affinity)||anchors.affinity<0||anchors.affinity>100))))return;
 const reflection=r.reflection;
 if(reflection!==undefined&&(!reflection||!text(reflection.id,150)||!text(reflection.label,180)||!text(reflection.summary,500)||!text(reflection.owner)||!text(reflection.route)||!Number.isSafeInteger(reflection.year)||(reflection.owner===s.id&&reflection.year>s.currentYear)||(reflection.sourceId!==undefined&&!text(reflection.sourceId))))return;
 if(r.mode==='reflected'&&!reflection)return;
 const evidence=r.goalEvidence;
 if(evidence!==undefined&&(!Array.isArray(evidence)||evidence.length>2||evidence.some(e=>!e||!r.completedGoalIds.includes(e.id)||!text(e.sourceId)||!Number.isSafeInteger(e.year)||e.year<r.startedYear||e.year>s.currentYear)||new Set(evidence.map(e=>e.id)).size!==evidence.length))return;
 return {...l,version:r.version,owner:s.id,route:r.route,startedAge:r.startedAge,startedYear:r.startedYear,completedGoalIds:[...r.completedGoalIds],...(r.completedYear===undefined?{}:{completedYear:r.completedYear}),...(r.setupChildId?{setupChildId:r.setupChildId,setupChildAge:r.setupChildAge}:{}),...(r.launchSeed===undefined?{}:{launchSeed:r.launchSeed}),...(r.mode?{mode:r.mode}:{}),...(anchors?{anchors:{...anchors}}:{}),...(reflection?{reflection:{...reflection}}:{}),...(evidence?{goalEvidence:evidence.map(e=>({...e}))}:{})};
}
export function replayMode(r:ReplayRun):ReplayMode{
 const t=replayTemplate(r.templateId);
 return r.mode??(t&&(r.startedAge!==t.startingAge||r.startedYear!==t.startingYear)?'free':'active');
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
 const r=replayRun(s);return r?'replay:'+r.templateId+':'+r.seed+(r.situation?':'+r.situation:''):s.id;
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
 const reflection=r.reflection??{id:'founder-handoff',label:'Founder journey concluded',summary:'The founder handed on an independent life. Recorded optional goals: '+r.completedGoalIds.length+'. No inherited journey is required.',year:parent.currentYear,owner:parent.id,route:r.route};
 return {...r,version:2,definitionVersion:r.definitionVersion??1,catalogVersion:r.catalogVersion??'legacy-10.9',childMortality:r.childMortality??'difficulty-default',launchSeed:r.launchSeed??r.seed,mode:'free',reflection,owner:child.id,route:child.timeline?.id??child.id,seed:replayHash(simulationIdentityKey(parent)+'/heir/'+child.generation+'/'+child.currentYear+'/'+child.age),startedAge:child.age,startedYear:child.currentYear,completedGoalIds:[],completedYear:undefined,setupChildId:undefined,setupChildAge:undefined,anchors:undefined,goalEvidence:undefined};
}
