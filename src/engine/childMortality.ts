import type {CharacterState,GameCatalog,RelationshipRecord} from './types';
import type {DramaticTurningPointRecord,TurningPointChoice} from './dramaticPacing';
import {lifeDecisionBusy} from './lifeAvailability';
import {identityFor,socialHash,bondFor} from './people/personality';
import {makeChronicle,prependChronicle} from './chronicle/entries';
import {anchorDecision} from './people/decisionAnchors';

export type ChildMortality='difficulty-default'|'reduced'|'off';
export const CHILD_MORTALITY_OPTIONS=[{id:'difficulty-default',label:'Difficulty default'},{id:'reduced',label:'Reduced'},{id:'off',label:'Off'}] as const;
export const validChildMortality=(x:unknown):x is ChildMortality=>CHILD_MORTALITY_OPTIONS.some(o=>o.id===x);
export const getChildMortality=(s:Pick<CharacterState,'sandboxRules'>):ChildMortality=>validChildMortality(s.sandboxRules?.childMortality)?s.sandboxRules!.childMortality!:'difficulty-default';
export const childMortalityChangeBlock=(s:CharacterState):string|null=>!s.alive?'This life has ended.':s.replay||s.activeScenario||s.sandboxRules?.challenge!=null||s.sandboxRules?.ironman?'Replay, challenge, scenario and ironman rules are pinned.':lifeDecisionBusy(s)||s.pendingProceduralEvent?'Resolve the current decision before changing childhood mortality.':null;
export function setChildMortality(s:CharacterState,value:unknown){const lock=childMortalityChangeBlock(s);if(lock||!validChildMortality(value))return {state:s,success:false,message:lock??'Choose a valid child mortality setting.'};
 return {state:{...s,sandboxRules:{...s.sandboxRules,childMortality:value}},success:true,message:'Child mortality setting updated. Existing injuries and historical outcomes are unchanged.'};}
export type ChildHazardKind='annual-accident'|'annual-occupation'|'annual-lifespan'|'authored-event'|'legacy-event'|'era-transition'|'youth-risk';
export type ChildHazard={kind:ChildHazardKind;sourceId:string;label:string;hazardAge:number};
export type GuardianRescueRecord=ChildHazard&{version:1;id:string;owner:string;route:string;era:string;year:number;age:number;planetId:string;mode:ChildMortality;guardianId?:string;guardianKey?:string;evidenceId:string;clinicAvailable:boolean};
export type GuardianRescueReceipt={id:string;owner:string;route:string;year:number;planetId:string;sourceId:string;kind:ChildHazardKind;choice:'stabilize'|'treat'|'wait';payer:'none'|'household'|'guardian';payerId?:string;guardianId?:string;guardianKey?:string;amount:number;payerBefore?:number;payerAfter?:number;healthBefore:number;healthAfter:number;alive:boolean;mode:ChildMortality};
const kinds:ChildHazardKind[]=['annual-accident','annual-occupation','annual-lifespan','authored-event','legacy-event','era-transition','youth-risk'];
const route=(s:CharacterState)=>s.timeline?.id??s.id;
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=240;
const guardianRole=(r:RelationshipRecord)=>['Parent','Guardian','Mother','Father'].includes(r.role);
const available=(s:CharacterState,r:RelationshipRecord)=>!s.prison&&guardianRole(r)&&r.alive!==false&&!r.detained&&!r.isChild&&(r.age??0)>=18&&r.affinity>=20&&r.currentPlanetId===s.currentPlanetId&&(!r.sharedLife||r.sharedLife.owner!==s.id||!r.sharedLife.estranged)&&(r.personalBond?.grievance??0)<=95&&s.relationships.filter(x=>x.id===r.id).length===1&&s.relationships.filter(x=>identityFor(x).key===identityFor(r).key).length===1;
function guardian(s:CharacterState,r?:GuardianRescueRecord){
 if(r){
  if(!r.guardianId||!r.guardianKey)return;
  return s.relationships.find(p=>p.id===r.guardianId&&identityFor(p).key===r.guardianKey&&available(s,p));
 }
 return s.relationships.filter(p=>available(s,p)).sort((a,b)=>b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
}
const idFor=(s:CharacterState,h:ChildHazard)=>'guardian/'+JSON.stringify([s.id,route(s),s.eraId,s.currentYear,s.age,s.currentPlanetId,h.kind,h.sourceId,h.hazardAge]);
export function childHazardAt(age:number){return Number.isSafeInteger(age)&&age>=0&&age<18;}
export function readGuardianRescue(raw:unknown,s:CharacterState):GuardianRescueRecord|undefined{
 if(!raw||typeof raw!=='object')return;const r=raw as GuardianRescueRecord;
 if(r.version!==1||r.owner!==s.id||r.route!==route(s)||r.year!==s.currentYear||r.age!==s.age||r.era!==s.eraId||r.planetId!==s.currentPlanetId||!s.alive||
 !childHazardAt(r.hazardAge)||!(r.hazardAge===s.age||r.hazardAge+1===s.age&&r.kind.startsWith('annual-'))||!kinds.includes(r.kind)||!text(r.sourceId)||!text(r.label)||!validChildMortality(r.mode)||r.mode!==getChildMortality(s)||typeof r.clinicAvailable!=='boolean'||!text(r.evidenceId)||r.id!==idFor(s,r)||(Array.isArray(s.guardianRescueReceipts)&&s.guardianRescueReceipts.some(v=>v.id===r.id))||
 !s.chronicle.some(e=>e.id===r.evidenceId&&e.year===r.year&&e.age===r.age&&e.type==='warning'&&e.title==='Childhood danger · guardian response required')||
 (!!r.guardianId!==!!r.guardianKey)||r.guardianId!==undefined&&!text(r.guardianId)||r.guardianKey!==undefined&&!text(r.guardianKey))return;
 return {version:1,id:r.id,owner:r.owner,route:r.route,era:r.era,year:r.year,age:r.age,planetId:r.planetId,mode:r.mode,kind:r.kind,sourceId:r.sourceId,label:r.label,hazardAge:r.hazardAge,evidenceId:r.evidenceId,clinicAvailable:r.clinicAvailable,guardianId:r.guardianId,guardianKey:r.guardianKey};
}
function riskyPct(s:CharacterState,r:GuardianRescueRecord){
 if(r.mode==='off')return 0;
 const base=s.sandboxRules?.difficulty==='survival'?25:s.sandboxRules?.difficulty==='hard'?15:s.sandboxRules?.difficulty==='casual'?4:8;
 return r.mode==='reduced'?Math.max(1,Math.floor(base*.35)):base;
}
type Offer={kind:'stabilize'|'treat'|'wait';choice:TurningPointChoice;cost:number;payer:'none'|'household'|'guardian';payerId?:string;hp:number;risk:number;morale:number};
const TREAT_COST=250;
function offers(s:CharacterState,r:GuardianRescueRecord,c?:GameCatalog):Offer[]{
 const g=guardian(s,r),name=g?.name,clinic=!s.prison&&(c?!!c.planets.find(p=>p.id===s.currentPlanetId)?.available_services?.includes('medical_bay'):r.clinicAvailable);
 const risk=riskyPct(s,r);
 const actor=g?encodeURIComponent(g.id)+'/'+encodeURIComponent(identityFor(g).key):'neutral',ticket=encodeURIComponent(r.id);
 const a:Offer[]=[{kind:'stabilize',choice:{id:'stabilize/'+actor+'/'+ticket,label:name?'Let '+name+' stabilize you':'Emergency shelter and stabilization',stance:'Safe · no charge',description:name?'Your existing caregiver supports immediate rest and basic emergency care.':'No available guardian is recorded. Stabilize safely without claiming a named caregiver or clinic.',consequenceHint:'Survive · low health and longer recovery · 0 cr / 0 AP',tone:'measured'},cost:0,payer:'none',hp:22,risk:0,morale:-8}];
 const savings=g?.autonomousLife;
 const guardianFunds=!!g&&savings?.contactId===g.id&&Number.isFinite(savings.savings)&&savings.savings>=TREAT_COST;
 const householdFunds=!!g&&s.credits>=TREAT_COST||r.hazardAge>=16&&s.credits>=TREAT_COST;
 if(clinic&&(guardianFunds||householdFunds)){
  const payer=guardianFunds?'guardian':'household',payerName=guardianFunds?name+"’s documented savings":'household funds';
  a.push({kind:'treat',choice:{id:'treat/'+payer+'/'+actor+'/'+ticket,label:'Use the actual local medical bay',stance:'Treatment · 250 cr',description:'Arrange documented local treatment using '+payerName+'.',consequenceHint:'Survive · stronger initial recovery · 250 cr / 0 AP',tone:'light'},cost:TREAT_COST,payer,payerId:guardianFunds?g!.id:undefined,hp:55,risk:0,morale:-2});
 }
 a.push({kind:'wait',choice:{id:'wait/'+actor+'/'+risk+'/'+ticket,label:'Wait for the danger to pass',stance:risk?'Risky · no charge':'More difficult recovery · no charge',description:'Avoid a paid intervention, but accept more prolonged weakness and strain.',consequenceHint:(risk?'Disclosed '+risk+'% fatal risk':'Survive under Child Mortality Off')+' · very low health · 0 cr / 0 AP',tone:'bold'},cost:0,payer:'none',hp:10,risk,morale:-12});
 return a;
}
export function guardianTurningPoint(s:CharacterState,r:GuardianRescueRecord,c?:GameCatalog):DramaticTurningPointRecord {
 const g=guardian(s,r);
 return {id:r.id,kind:'guardian_rescue',triggeredYear:r.year,triggeredAge:r.age,eyebrow:'CHILDHOOD · EMERGENCY CARE',title:'A dangerous moment in childhood',stakesLine:'Choose actual safe help before time advances.',narrative:r.label+'. '+(g?g.name+' is an available adult caregiver.':'No local available adult guardian is recorded.'),sceneKey:'guardian_rescue',accentColor:'#71C6B2',subjectId:g?.id,subjectName:g?.name,choices:offers(s,r,c).map(o=>o.choice)};
}
/** Record the actual already evaluated hazard once. No new fee, random draw or second annual step. */
export function queueGuardianRescue(s:CharacterState,h:ChildHazard,c:GameCatalog):CharacterState {
 if(!childHazardAt(h.hazardAge)||s.guardianRescue||!s.alive||(Array.isArray(s.guardianRescueReceipts)&&s.guardianRescueReceipts.some(v=>v.id===idFor(s,h))))return s;
 const g=guardian(s),entry=makeChronicle(s,'guardian-hazard','warning','Childhood danger · guardian response required',h.label);
 const r:GuardianRescueRecord={...h,version:1,id:idFor(s,h),owner:s.id,route:route(s),era:s.eraId,year:s.currentYear,age:s.age,planetId:s.currentPlanetId,mode:getChildMortality(s),guardianId:g?.id,guardianKey:g?identityFor(g).key:undefined,evidenceId:entry.id,clinicAvailable:!!c.planets.find(p=>p.id===s.currentPlanetId)?.available_services?.includes('medical_bay')};
 const next={...s,guardianRescue:r,alive:true,causeOfDeath:null,stats:{...s.stats,health:Math.max(1,Math.min(15,s.stats.health))},chronicle:prependChronicle(entry,s.chronicle)};
 return {...next,pendingTurningPoint:guardianTurningPoint(next,r,c)};
}
/** A migrated corrupt or foreign rescue cannot create death, income, or an endless modal. */
export function restoreGuardianRescue(s:CharacterState,c?:GameCatalog):CharacterState{
 const raw=s.guardianRescue,r=readGuardianRescue(raw,s);
 if(r)return {...s,guardianRescue:r,pendingTurningPoint:guardianTurningPoint(s,r,c)};
 if(raw||s.pendingTurningPoint?.kind==='guardian_rescue')return {...s,guardianRescue:undefined,pendingTurningPoint:s.pendingTurningPoint?.kind==='guardian_rescue'?null:s.pendingTurningPoint,...(s.alive&&s.age<18&&s.stats.health<1?{stats:{...s.stats,health:1}}:{})};
 return s;
}
export function resolveGuardianRescue(s:CharacterState,id:string,c:GameCatalog):{state:CharacterState;summary:string}{
 const r=readGuardianRescue(s.guardianRescue,s);
 if(!r||s.pendingTurningPoint?.kind!=='guardian_rescue'||s.pendingTurningPoint.id!==r.id)return {state:s,summary:'That childhood danger is no longer active.'};
 // Emergency care is tied to this era and year; settle it before other mandatory decisions.
 // A surviving child keeps every other pending event for the same year.
 const o=offers(s,r,c).find(v=>v.choice.id===id);if(!o)return {state:s,summary:'That care option is no longer available. Review the current guardian and funds.'};
 const outcomeKey=JSON.stringify([s.replay?.seed??s.id,r.era,r.year,r.hazardAge,r.kind,r.sourceId]);
 const died=o.risk>0&&(socialHash(outcomeKey+'/guardian-outcome')%100)<o.risk;
 const afterHealth=died?0:Math.max(s.stats.health,o.hp), beforeHealth=s.stats.health;
 const g=guardian(s,r);
 const relationships=s.relationships.map(p=>{
  if(!g||p.id!==g.id)return p;
  const next={...p,affinity:Math.min(100,p.affinity+(o.kind==='wait'?0:2)),...(o.payer==='guardian'&&p.autonomousLife?{autonomousLife:{...p.autonomousLife,savings:p.autonomousLife.savings-o.cost}}:{})};
  // A chosen successful intervention can be remembered later, without a new
  // trust/stat reward or an invented caregiver. Infant care remains in its
  // actual receipt; ordinary conversation anchors start at the existing age6 gate.
  if(died||o.kind==='wait'||s.age<6)return next;
  const b=bondFor(s,p),prior=b.anchors??[];
  const detail=p.name+' helped you through the recorded childhood emergency: '+r.label+(o.kind==='treat'?'. Treatment was arranged.':'. You chose stabilization.');
  const anchors=anchorDecision(s,p,'support',detail,prior);
  if(anchors.length===prior.length&&anchors.every((a,i)=>a===prior[i]))return next;
  return {...next,personalBond:{...b,contactId:p.id,identityKey:identityFor(p).key,anchors:anchors.map(a=>a.year===s.currentYear&&a.kind==='support'?{...a,sourceId:r.id}:a)}};
 });
 const cause=died?'Perished after delayed emergency care: '+r.label:null;
 const summary=died?'The disclosed emergency risk occurred. '+cause:o.payer==='guardian'?(g!.name+' used '+o.cost+' cr of documented savings for treatment.'):'Emergency care completed'+(o.cost?' for '+o.cost+' cr from the household':' without a fee')+'.';
 const payerBefore=o.payer==='household'?s.credits:o.payer==='guardian'?g!.autonomousLife!.savings:undefined;
 const receipt:GuardianRescueReceipt={id:r.id,owner:s.id,route:route(s),year:s.currentYear,planetId:s.currentPlanetId,kind:r.kind,sourceId:r.sourceId,choice:o.kind,payer:o.payer,payerId:o.payerId,...(g&&o.kind!=='wait'&&!died?{guardianId:g.id,guardianKey:identityFor(g).key}:{}),amount:o.cost,...(payerBefore!==undefined?{payerBefore,payerAfter:payerBefore-o.cost}:{}),healthBefore:beforeHealth,healthAfter:afterHealth,alive:!died,mode:r.mode};
 const next={...s,guardianRescue:undefined,pendingTurningPoint:null,guardianRescueReceipts:[receipt,...readGuardianReceipts(s.guardianRescueReceipts,s)].slice(0,32),relationships,credits:s.credits-(o.payer==='household'?o.cost:0),alive:!died,causeOfDeath:cause,...(died?{pendingTransitionId:null,pendingCareerMilestoneId:null,pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null}:{}),stats:{...s.stats,health:afterHealth,morale:Math.max(0,s.stats.morale+o.morale)}};
 return {state:{...next,chronicle:prependChronicle(makeChronicle(next,'guardian-rescue',died?'death':'warning',died?'Childhood danger · care failed':'Childhood danger · care settled',summary),next.chronicle)},summary};
}
export function forkGuardianRescue(before:CharacterState,after:CharacterState,c?:GameCatalog):CharacterState{
 const r=readGuardianRescue(before.guardianRescue,before);if(!r)return after;
 const next={...after,guardianRescue:{...r,owner:after.id,route:route(after),id:idFor(after,r)}};
 return {...next,pendingTurningPoint:guardianTurningPoint(next,next.guardianRescue,c)};
}

export function readGuardianReceipts(raw:unknown,s:CharacterState):GuardianRescueReceipt[]{
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>();
 return raw.slice(0,64).filter((x):x is GuardianRescueReceipt=>!!x&&typeof x.id==='string'&&x.id.length<=1800&&x.owner===s.id&&text(x.route)&&Number.isSafeInteger(x.year)&&x.year<=s.currentYear&&text(x.planetId)&&text(x.sourceId)&&kinds.includes(x.kind)&&['stabilize','treat','wait'].includes(x.choice)&&['none','household','guardian'].includes(x.payer)&&x.amount===(x.choice==='treat'?250:0)&&(x.choice==='treat'?x.payer!=='none':x.payer==='none')&&Number.isFinite(x.healthBefore)&&x.healthBefore>=1&&x.healthBefore<=100&&Number.isFinite(x.healthAfter)&&x.healthAfter>=0&&x.healthAfter<=100&&typeof x.alive==='boolean'&&((x.healthAfter>0)===x.alive)&&validChildMortality(x.mode)&&(!x.payerId||text(x.payerId))&&((x.guardianId===undefined&&x.guardianKey===undefined)||(text(x.guardianId)&&text(x.guardianKey)&&x.alive&&x.choice!=='wait'))&&(x.payer==='none'?x.payerBefore===undefined&&x.payerAfter===undefined:Number.isFinite(x.payerBefore)&&Number.isFinite(x.payerAfter)&&Math.round((Number(x.payerBefore)-Number(x.payerAfter))*100)===x.amount*100)&&!seen.has(x.id)&&!!seen.add(x.id)).slice(0,32).map(x=>({id:x.id,owner:x.owner,route:x.route,year:x.year,planetId:x.planetId,sourceId:x.sourceId,kind:x.kind,choice:x.choice,payer:x.payer,payerId:x.payerId,...(x.guardianId?{guardianId:x.guardianId,guardianKey:x.guardianKey}:{}),amount:x.amount,payerBefore:x.payerBefore,payerAfter:x.payerAfter,healthBefore:x.healthBefore,healthAfter:x.healthAfter,alive:x.alive,mode:x.mode}));
}
